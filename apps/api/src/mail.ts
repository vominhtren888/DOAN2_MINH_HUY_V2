import nodemailer from 'nodemailer';

export const daCauHinhMail = () => Boolean(process.env.SMTP_HOST);

export async function guiMail(to: string, subject: string, text: string) {
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER;
  await nodemailer
    .createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: user ? { user, pass: process.env.SMTP_PASS } : undefined,
      connectionTimeout: 10_000,
      socketTimeout: 10_000,
    })
    .sendMail({ from: user, to, subject, text });
}
