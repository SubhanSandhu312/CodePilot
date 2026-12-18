import 'dotenv/config';
import { randomBytes } from 'node:crypto';

const production = process.env.NODE_ENV === 'production';

if (production && (process.env.JWT_SECRET || '').length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in production');
}

export const config = {
  production,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/codepilot',
  // Without a secret in development, sessions end when the server restarts.
  jwtSecret: process.env.JWT_SECRET || randomBytes(32).toString('hex'),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  ai: {
    provider: process.env.AI_PROVIDER || 'gemini',
    key: process.env.AI_API_KEY || '',
    model: process.env.AI_MODEL || '',
    baseUrl: process.env.AI_BASE_URL || '',
    // Used only when the service above fails.
    backup: {
      provider: process.env.AI_BACKUP_PROVIDER || 'gemini',
      key: process.env.AI_BACKUP_API_KEY || '',
      model: process.env.AI_BACKUP_MODEL || '',
      baseUrl: process.env.AI_BACKUP_BASE_URL || '',
    },
  },
  smtpUrl: process.env.SMTP_URL || '',
  mailFrom: process.env.MAIL_FROM || 'CodePilot <no-reply@codepilot.local>',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
};
