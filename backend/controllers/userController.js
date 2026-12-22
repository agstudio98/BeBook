const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../middleware/asyncHandler');
const { logActivity } = require('./activityController');
const { OAuth2Client } = require('google-auth-library');
const crypto = require('crypto');
const { sendVerificationCode } = require('../services/emailService');

const GOOGLE_CLIENT_ID = '179075373398-m4luve9oitf58ldl8ldu1ff84mk993b2.apps.googleusercontent.com';
const ADMIN_EMAIL = 'agustinnicolasgallardorios@gmail.com';
const client = new OAuth2Client(GOOGLE_CLIENT_ID);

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
  const { password } = req.body;
  
  const user = await User.findOne({ email });

  if (user && (await user.matchPassword(password))) {
    if (!user.emailVerified) {
      res.status(403);
      throw new Error('Confirma tu correo antes de iniciar sesión');
    }
    if (email === ADMIN_EMAIL && !user.isAdmin) {
      user.isAdmin = true;
      await user.save();
    }
    res.json(formatUserResponse(user));
  } else {
    res.status(401);
    throw new Error('Email o contraseña inválidos');
  }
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
  
  if (req.body.password) {
    user.password = req.body.password;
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
  isAdmin: user.isAdmin,
  avatar: user.avatar,
  token: generateToken(user._id),
});

module.exports = { 
  authUser, registerUser, verifyEmail, getUserProfile, updateUserProfile,
  googleAuth, addPaymentMethod, updatePaymentMethod, deletePaymentMethod 
};
