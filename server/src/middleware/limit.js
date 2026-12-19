import { rateLimit } from 'express-rate-limit';

const limiter = (windowMs, limit, message, keyGenerator) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    message: { error: message },
    ...(keyGenerator && { keyGenerator }),
  });

export const authLimit = limiter(15 * 60 * 1000, 30, 'Too many attempts. Try again in a few minutes.');
export const aiLimit = limiter(60 * 1000, 15, 'AI limit reached. Wait a minute and try again.', (req) => String(req.user._id));
export const adminLimit = limiter(15 * 60 * 1000, 10, 'Too many password attempts. Try again in 15 minutes.');
