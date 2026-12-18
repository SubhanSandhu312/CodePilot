import nodemailer from 'nodemailer';
import { config } from '../config.js';

export async function sendPasswordReset(email, link) {
  if (!config.smtpUrl) {
    if (config.production) console.error('Password reset requested but SMTP_URL is not set');
    else console.log(`Password reset link for ${email}: ${link}`);
    return;
  }
  await nodemailer.createTransport(config.smtpUrl).sendMail({
    from: config.mailFrom,
    to: email,
    subject: 'Reset your CodePilot password',
    text: `Open this link within one hour to set a new password:\n\n${link}\n\nIf you did not ask for this, ignore this message.`,
  });
}
