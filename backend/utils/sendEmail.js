import nodemailer from 'nodemailer';

const sendEmail = async ({ to, subject, text, html }) => {
  // Dev convenience: no SMTP configured -> print the email instead of sending
  if (!process.env.SMTP_HOST && process.env.NODE_ENV === 'development') {
    console.log(`[DEV EMAIL] To: ${to}\nSubject: ${subject}\n${text}`);
    return;
  }

  const port = Number(process.env.SMTP_PORT) || 587;
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = implicit TLS, 587 = STARTTLS
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });

  await transporter.sendMail({ from: process.env.EMAIL_FROM, to, subject, text, html });
};

export default sendEmail;