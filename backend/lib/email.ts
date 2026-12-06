import nodemailer from 'nodemailer';

export function emailIsConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASSWORD &&
    process.env.EMAIL_FROM
  );
}

export async function sendAccountEmail(to: string, subject: string, text: string) {
  if (!emailIsConfigured()) return false;
  const port = Number(process.env.SMTP_PORT);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
  });
  await transporter.sendMail({ from: process.env.EMAIL_FROM, to, subject, text });
  return true;
}
