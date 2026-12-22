const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../middleware/asyncHandler');
const { logActivity } = require('./activityController');
const { OAuth2Client } = require('google-auth-library');
const crypto = require('crypto');
const { sendVerificationCode } = require('../services/emailService');
const LoginAttempt = require('../models/LoginAttempt');
const { hashValue, verifyTurnstile, sendSms } = require('../services/securityService');

const GOOGLE_CLIENT_ID = '179075373398-m4luve9oitf58ldl8ldu1ff84mk993b2.apps.googleusercontent.com';
const ADMIN_EMAIL = 'agustinnicolasgallardorios@gmail.com';
const client = new OAuth2Client(GOOGLE_CLIENT_ID);
const sameHash = (left, right) => {
  if (!left || !right || left.length !== right.length) return false;
  return crypto.timingSafeEqual(Buffer.from(left), Buffer.from(right));
};
const validPhone = phone => /^\+[1-9]\d{7,14}$/.test(phone);
const validStrongPassword = password => typeof password === 'string' && password.length >= 10 && /[A-Z]/.test(password) && /\d/.test(password) && /[!@#$%^&*(),.?":{}|<>]/.test(password);
const genericResetMessage = 'Si la cuenta existe y tiene un celular verificado, recibirás un código por SMS.';

const loginAttemptKey = (email, ip) => hashValue(`${email.toLowerCase()}|${ip || 'unknown'}|${process.env.JWT_SECRET}`);

const increaseLoginAttempts = async key => LoginAttempt.findOneAndUpdate(
  { key },
  { $inc: { attempts: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + 15 * 60 * 1000) } },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);

/**
 * @desc    Auth user with Google
 */
const googleAuth = asyncHandler(async (req, res) => {
  const { credential } = req.body;
  const ticket = await client.verifyIdToken({
    idToken: credential,
    audience: GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();
  const { sub: googleId, email: rawEmail, name, picture: avatar, email_verified: emailVerified } = payload;
  if (!emailVerified || !rawEmail) {
    res.status(401);
    throw new Error('Google no confirmó la dirección de correo');
  }
  const email = rawEmail.toLowerCase();

  let user = await User.findOne({ email });

  if (user) {
    if (email === ADMIN_EMAIL && !user.isAdmin) {
      user.isAdmin = true;
    }
    if (!user.googleId) {
      user.googleId = googleId;
      user.emailVerified = true;
      if (!user.avatar) user.avatar = avatar;
    }
    if (user.isModified()) {
      await user.save();
    }
  } else {
    user = await User.create({ name, pseudonym: name, email, googleId, avatar, emailVerified: true, isAdmin: email === ADMIN_EMAIL });
  }

  res.json(formatUserResponse(user));
});

/**
 * @desc    Auth user & get token
 */
const authUser = asyncHandler(async (req, res) => {
  const email = req.body.email ? req.body.email.toLowerCase() : '';
  const { password, captchaToken } = req.body;
  const attemptKey = loginAttemptKey(email, req.ip);
  const currentAttempts = await LoginAttempt.findOne({ key: attemptKey });
  if ((currentAttempts?.attempts || 0) >= 3) {
    if (!captchaToken) return res.status(401).json({ message: 'Completá el captcha para continuar.', captchaRequired: true });
    let captchaIsValid = false;
    try { captchaIsValid = await verifyTurnstile(captchaToken, req.ip); }
    catch (error) { return res.status(503).json({ message: error.message }); }
    if (!captchaIsValid) return res.status(401).json({ message: 'El captcha venció o no es válido.', captchaRequired: true });
  }
  
  const user = await User.findOne({ email });

  if (user?.password && (await user.matchPassword(password))) {
    if (!user.emailVerified) {
      res.status(403);
      throw new Error('Confirma tu correo antes de iniciar sesión');
    }
    if (email === ADMIN_EMAIL && !user.isAdmin) {
      user.isAdmin = true;
      await user.save();
    }
    await LoginAttempt.deleteOne({ key: attemptKey });
    res.json(formatUserResponse(user));
  } else {
    const attempts = await increaseLoginAttempts(attemptKey);
    res.status(401);
    return res.json({ message: 'Email o contraseña inválidos', captchaRequired: attempts.attempts >= 3 });
  }
});

const sendPhoneVerificationCode = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+phoneVerificationCodeHash +phoneVerificationExpiresAt +phoneVerificationAttempts +phoneVerificationSentAt');
  if (!user || !validPhone(user.phone)) { res.status(400); throw new Error('Guardá un celular en formato internacional (+549...) antes de pedir el código.'); }
  if (user.phoneVerificationSentAt && Date.now() - user.phoneVerificationSentAt.getTime() < 60_000) { res.status(429); throw new Error('Esperá un minuto antes de pedir otro código.'); }
  const code = crypto.randomInt(100000, 1000000).toString();
  user.phoneVerificationCodeHash = hashValue(code);
  user.phoneVerificationExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  user.phoneVerificationSentAt = new Date();
  user.phoneVerificationAttempts = 0;
  await user.save();
  try { await sendSms(user.phone, `BeBook: tu código para verificar el celular es ${code}. Vence en 10 minutos.`); }
  catch (error) { user.phoneVerificationCodeHash = undefined; user.phoneVerificationExpiresAt = undefined; user.phoneVerificationSentAt = null; await user.save(); throw error; }
  res.json({ message: 'Enviamos un código al celular de la cuenta.' });
});

const verifyPhone = asyncHandler(async (req, res) => {
  const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
  const user = await User.findById(req.user._id).select('+phoneVerificationCodeHash +phoneVerificationExpiresAt +phoneVerificationAttempts');
  if (!user || !/^\d{6}$/.test(code) || !user.phoneVerificationCodeHash || user.phoneVerificationExpiresAt < new Date() || user.phoneVerificationAttempts >= 5) {
    res.status(400); throw new Error('El código venció o no es válido.');
  }
  if (!sameHash(hashValue(code), user.phoneVerificationCodeHash)) {
    user.phoneVerificationAttempts += 1; await user.save(); res.status(400); throw new Error('El código no coincide.');
  }
  const duplicate = await User.exists({ _id: { $ne: user._id }, phone: user.phone, phoneVerified: true });
  if (duplicate) { res.status(409); throw new Error('Ese celular ya está verificado en otra cuenta.'); }
  user.phoneVerified = true;
  user.phoneVerificationCodeHash = undefined;
  user.phoneVerificationExpiresAt = undefined;
  user.phoneVerificationSentAt = null;
  user.phoneVerificationAttempts = 0;
  await user.save();
  res.json({ message: 'Celular verificado.', phone: user.phone, phoneVerified: true });
});

const requestPasswordReset = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const requestLimit = await increaseLoginAttempts(loginAttemptKey('password-reset', req.ip));
  if (requestLimit.attempts > 3) return res.json({ message: genericResetMessage });
  const user = await User.findOne({ email, phoneVerified: true }).select('+passwordResetLastSentAt +passwordResetCodeHash +passwordResetExpiresAt +passwordResetAttempts');
  if (!user || !user.phone) return res.json({ message: genericResetMessage });
  if (user.passwordResetLastSentAt && Date.now() - user.passwordResetLastSentAt.getTime() < 60_000) return res.json({ message: genericResetMessage });
  const code = crypto.randomInt(100000, 1000000).toString();
  user.passwordResetCodeHash = hashValue(code);
  user.passwordResetExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  user.passwordResetAttempts = 0;
  user.passwordResetLastSentAt = new Date();
  await user.save();
  try { await sendSms(user.phone, `BeBook: tu código para cambiar la contraseña es ${code}. Vence en 10 minutos.`); }
  catch (error) { user.passwordResetCodeHash = undefined; user.passwordResetExpiresAt = undefined; await user.save(); console.error('Password reset SMS delivery failed:', error.message); }
  res.json({ message: genericResetMessage });
});

const verifyPasswordResetCode = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
  const user = await User.findOne({ email, phoneVerified: true }).select('+passwordResetCodeHash +passwordResetExpiresAt +passwordResetAttempts');
  if (!user || !/^\d{6}$/.test(code) || !user.passwordResetCodeHash || user.passwordResetExpiresAt < new Date() || user.passwordResetAttempts >= 5) {
    res.status(400); throw new Error('El código venció o no es válido.');
  }
  if (!sameHash(hashValue(code), user.passwordResetCodeHash)) {
    user.passwordResetAttempts += 1; await user.save(); res.status(400); throw new Error('El código no coincide.');
  }
  const resetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetCodeHash = undefined;
  user.passwordResetTokenHash = hashValue(resetToken);
  user.passwordResetTokenExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();
  res.json({ resetToken });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, password } = req.body;
  if (!validStrongPassword(password)) { res.status(400); throw new Error('La contraseña debe tener 10 caracteres, una mayúscula, un número y un símbolo.'); }
  const tokenHash = typeof resetToken === 'string' ? hashValue(resetToken) : '';
  const user = await User.findOne({ passwordResetTokenHash: tokenHash, passwordResetTokenExpiresAt: { $gt: new Date() } }).select('+passwordResetTokenHash +passwordResetTokenExpiresAt');
  if (!user) { res.status(400); throw new Error('La verificación venció. Solicitá un nuevo código.'); }
  user.password = password;
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = undefined;
  user.passwordResetTokenExpiresAt = undefined;
  user.passwordResetExpiresAt = undefined;
  user.passwordResetAttempts = 0;
  await user.save();
  res.json({ message: 'Contraseña actualizada. Ya podés iniciar sesión.' });
});

/**
 * @desc    Register a new user
 */
const registerUser = asyncHandler(async (req, res) => {
  const { name, password } = req.body;
  const email = req.body.email ? req.body.email.toLowerCase() : '';

  if (!/^\S+@\S+\.\S+$/.test(email) || !name?.trim() || typeof password !== 'string' || password.length < 10) {
    res.status(400);
    throw new Error('Ingresa un correo válido, nombre y contraseña de al menos 10 caracteres');
  }
  
  const userExists = await User.findOne({ email });

  if (userExists) {
    res.status(400);
    throw new Error('El usuario ya existe');
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const user = await User.create({
    name: name.trim(), pseudonym: typeof req.body.pseudonym === 'string' && req.body.pseudonym.trim() ? req.body.pseudonym.trim() : name.trim(), email, password, emailVerified: false,
    emailVerificationCodeHash: crypto.createHash('sha256').update(code).digest('hex'),
    emailVerificationExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    emailVerificationAttempts: 0,
  });
  try {
    await sendVerificationCode(email, code);
  } catch (error) {
    await User.deleteOne({ _id: user._id });
    throw error;
  }
  res.status(201).json({ message: 'Código enviado. Ingrésalo para confirmar tu cuenta.', requiresEmailVerification: true });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body.code === 'string' ? req.body.code.trim() : '';
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{6}$/.test(code)) {
    res.status(400);
    throw new Error('Correo o código inválido');
  }
  const user = await User.findOne({ email }).select('+emailVerificationCodeHash +emailVerificationExpiresAt +emailVerificationAttempts');
  if (!user || user.emailVerified || !user.emailVerificationCodeHash || user.emailVerificationExpiresAt < new Date() || user.emailVerificationAttempts >= 5) {
    res.status(400);
    throw new Error('El código venció o no es válido. Regístrate nuevamente para recibir otro.');
  }
  const submittedHash = crypto.createHash('sha256').update(code).digest('hex');
  if (submittedHash !== user.emailVerificationCodeHash) {
    user.emailVerificationAttempts += 1;
    await user.save();
    res.status(400);
    throw new Error('Código incorrecto');
  }
  user.emailVerified = true;
  user.emailVerificationCodeHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  await user.save();
  res.json({ message: 'Correo confirmado. Ya puedes iniciar sesión.' });
});

/**
 * @desc    Get user profile
 */
const getUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('Usuario no encontrado');
  }

  res.json({
    _id: user._id,
    name: user.name,
    pseudonym: user.pseudonym || user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    phone: user.phone || '',
    phoneVerified: Boolean(user.phoneVerified),
    avatar: user.avatar,
    readingStats: user.readingStats,
    subscription: user.subscription,
    paymentMethods: user.paymentMethods,
  });
});

/**
 * @desc    Update user profile
 */
const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('Usuario no encontrado');
  }

  user.name = req.body.name || user.name;
  if (typeof req.body.pseudonym === 'string') {
    const pseudonym = req.body.pseudonym.trim();
    if (pseudonym.length < 2 || pseudonym.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} '\u2019._-]*$/u.test(pseudonym)) {
      res.status(400);
      throw new Error('El seudónimo debe tener entre 2 y 40 caracteres válidos');
    }
    user.pseudonym = pseudonym;
  }
  user.avatar = req.body.avatar || user.avatar;
  if (typeof req.body.phone === 'string') {
    const phone = req.body.phone.trim();
    if (phone && !validPhone(phone)) { res.status(400); throw new Error('Ingresá el celular con formato internacional, por ejemplo +5493511234567.'); }
    if (phone !== user.phone) { user.phone = phone; user.phoneVerified = false; user.phoneVerificationCodeHash = undefined; user.phoneVerificationExpiresAt = undefined; }
  }
  
  if (req.body.password) {
    if (!validStrongPassword(req.body.password)) { res.status(400); throw new Error('La contraseña debe tener 10 caracteres, una mayúscula, un número y un símbolo.'); }
    user.password = req.body.password;
    user.passwordChangedAt = new Date();
  }
  
  if (req.body.subscription) {
    const oldPlan = user.subscription.plan;
    user.subscription = req.body.subscription;
    if (oldPlan !== user.subscription.plan) {
      await logActivity(user._id, 'SUBSCRIPTION_UPDATE', `Actualizaste tu suscripción al plan: ${user.subscription.plan}`, null, null, { plan: user.subscription.plan });
    }
  }

  const updatedUser = await user.save();
  res.json({
    ...formatUserResponse(updatedUser),
    readingStats: updatedUser.readingStats,
    subscription: updatedUser.subscription,
    phone: updatedUser.phone || '',
    phoneVerified: Boolean(updatedUser.phoneVerified),
    paymentMethods: updatedUser.paymentMethods,
  });
});

/**
 * @desc    Add payment method
 */
const addPaymentMethod = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('Usuario no encontrado');
  }

  const newMethod = req.body;
  if (user.paymentMethods.length === 0) {
    newMethod.isDefault = true;
  } else if (newMethod.isDefault) {
    user.paymentMethods.forEach(m => m.isDefault = false);
  }

  user.paymentMethods.push(newMethod);
  await user.save();
  res.status(201).json(user.paymentMethods);
});

/**
 * @desc    Update payment method
 */
const updatePaymentMethod = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('Usuario no encontrado');
  }

  const method = user.paymentMethods.find(m => m._id.toString() === req.params.id);
  if (!method) {
    res.status(404);
    throw new Error('Método de pago no encontrado');
  }

  Object.assign(method, req.body);

  if (req.body.isDefault) {
    user.paymentMethods.forEach(m => {
      if (m._id.toString() !== req.params.id) m.isDefault = false;
    });
  }

  await user.save();
  res.json(user.paymentMethods);
});

/**
 * @desc    Delete payment method
 */
const deletePaymentMethod = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error('Usuario no encontrado');
  }

  const methodIndex = user.paymentMethods.findIndex(m => m._id.toString() === req.params.id);
  if (methodIndex === -1) {
    res.status(404);
    throw new Error('Método de pago no encontrado');
  }

  const wasDefault = user.paymentMethods[methodIndex].isDefault;
  user.paymentMethods.splice(methodIndex, 1);

  if (wasDefault && user.paymentMethods.length > 0) {
    user.paymentMethods[0].isDefault = true;
  }

  await user.save();
  res.json(user.paymentMethods);
});

// Helpers
const formatUserResponse = (user) => ({
  _id: user._id,
  name: user.name,
  pseudonym: user.pseudonym || user.name,
  email: user.email,
  phone: user.phone || '',
  phoneVerified: Boolean(user.phoneVerified),
  isAdmin: user.isAdmin,
  avatar: user.avatar,
  token: generateToken(user._id),
});

module.exports = { 
  authUser, registerUser, verifyEmail, getUserProfile, updateUserProfile,
  googleAuth, addPaymentMethod, updatePaymentMethod, deletePaymentMethod,
  sendPhoneVerificationCode, verifyPhone, requestPasswordReset, verifyPasswordResetCode, resetPassword,
};
