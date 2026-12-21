const nodemailer = require('nodemailer');

const sendVerificationCode = async (to, code) => {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_APP_PASSWORD, MAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_APP_PASSWORD) {
    throw new Error('El envío de correo no está configurado en el servidor');
  }
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_APP_PASSWORD },
  });
  await transporter.sendMail({
    from: MAIL_FROM || SMTP_USER,
    to,
    subject: 'Confirma tu correo en BeBook',
    text: `Tu código de verificación es ${code}. Vence en 10 minutos.`,
  });
};

module.exports = { sendVerificationCode };
