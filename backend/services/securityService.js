const crypto = require('crypto');

const hashValue = value => crypto.createHmac('sha256', process.env.JWT_SECRET).update(value).digest('hex');

const verifyTurnstile = async (token, remoteIp) => {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) throw new Error('El captcha no está configurado en el servidor.');
  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
  if (!response.ok) throw new Error('No se pudo validar el captcha.');
  const result = await response.json();
  return result.success === true;
};

const sendSms = async (to, message) => {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER } = process.env;
  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM_NUMBER) throw new Error('El envío de SMS no está configurado en el servidor.');
  const body = new URLSearchParams({ To: to, From: TWILIO_FROM_NUMBER, Body: message });
  const credentials = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64');
  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: 'POST', headers: { Authorization: `Basic ${credentials}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body,
  });
  if (!response.ok) throw new Error('No se pudo enviar el SMS. Verificá la configuración del proveedor.');
};

module.exports = { hashValue, verifyTurnstile, sendSms };
