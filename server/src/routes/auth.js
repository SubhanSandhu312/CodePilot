import { Router } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { COOKIE, optionalUser, requireUser, startSession } from '../middleware/auth.js';
import { authLimit } from '../middleware/limit.js';
import { HttpError } from '../middleware/error.js';
import { sendPasswordReset } from '../services/mailer.js';
import { deleteAccount } from '../services/cleanup.js';

const router = Router();
const email = z.email().max(120).transform((v) => v.toLowerCase());
const password = z.string().min(8, 'use at least 8 characters').max(72);
const name = z.string().trim().min(2).max(60);
const hash = (value) => createHash('sha256').update(value).digest('hex');

router.get('/config', (req, res) => res.json({ googleClientId: config.googleClientId, aiReady: Boolean(config.ai.key || config.ai.backup.key || Object.values(config.ai.agents.keys).some(Boolean) || config.ai.agents.openrouter.key) }));

router.post('/register', authLimit, async (req, res) => {
  const body = z.object({ name, email, password }).parse(req.body);
  if (await User.exists({ email: body.email })) throw new HttpError(409, 'An account with this e-mail already exists');
  const user = await User.create({ name: body.name, email: body.email, passwordHash: await bcrypt.hash(body.password, 12) });
  startSession(res, user, true);
  res.status(201).json({ user: user.toPublic() });
});

router.post('/login', authLimit, async (req, res) => {
  const body = z.object({ email, password: z.string().max(72), remember: z.boolean().default(false) }).parse(req.body);
  const user = await User.findOne({ email: body.email });
  const ok = user?.passwordHash && (await bcrypt.compare(body.password, user.passwordHash));
  if (!ok) throw new HttpError(401, 'Wrong e-mail or password');
  if (user.blocked) throw new HttpError(403, 'This account has been blocked');
  startSession(res, user, body.remember);
  res.json({ user: user.toPublic() });
});

router.post('/google', authLimit, async (req, res) => {
  if (!config.googleClientId) throw new HttpError(404, 'Google sign-in is not configured');
  const { credential } = z.object({ credential: z.string() }).parse(req.body);
  let profile;
  try {
    const ticket = await new OAuth2Client(config.googleClientId).verifyIdToken({ idToken: credential, audience: config.googleClientId });
    profile = ticket.getPayload();
  } catch {
    throw new HttpError(401, 'Google sign-in failed');
  }
  if (!profile.email_verified) throw new HttpError(401, 'Your Google e-mail is not verified');
  let user = await User.findOne({ email: profile.email.toLowerCase() });
  if (!user) user = await User.create({ name: (profile.name || profile.email).slice(0, 60), email: profile.email, googleId: profile.sub });
  else if (!user.googleId) {
    // The e-mail was never verified here, so drop any password set by whoever registered it.
    user.googleId = profile.sub;
    user.passwordHash = undefined;
    user.tokenVersion += 1;
    await user.save();
  }
  if (user.blocked) throw new HttpError(403, 'This account has been blocked');
  startSession(res, user, true);
  res.json({ user: user.toPublic() });
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.status(204).end();
});

router.get('/me', optionalUser, (req, res) => res.json({ user: req.user?.toPublic() ?? null }));

router.post('/forgot', authLimit, async (req, res) => {
  const body = z.object({ email }).parse(req.body);
  const user = await User.findOne({ email: body.email });
  if (user) {
    const token = randomBytes(32).toString('hex');
    user.resetTokenHash = hash(token);
    user.resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    await sendPasswordReset(user.email, `${config.clientUrl}/reset/${token}`);
  }
  // Same answer either way so addresses cannot be discovered.
  res.json({ message: 'If that account exists, a reset link has been sent.' });
});

router.post('/reset', authLimit, async (req, res) => {
  const body = z.object({ token: z.string().length(64), password }).parse(req.body);
  const user = await User.findOne({ resetTokenHash: hash(body.token), resetExpires: { $gt: new Date() } });
  if (!user) throw new HttpError(400, 'This reset link is invalid or has expired');
  user.passwordHash = await bcrypt.hash(body.password, 12);
  user.resetTokenHash = undefined;
  user.resetExpires = undefined;
  user.tokenVersion += 1;
  await user.save();
  res.json({ message: 'Password updated. You can log in now.' });
});

router.patch('/me', requireUser, async (req, res) => {
  const body = z.object({
    name: name.optional(),
    bio: z.string().max(300).optional(),
    avatar: z.union([z.literal(''), z.string().max(200_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/, 'unsupported image')]).optional(),
    folders: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  }).parse(req.body);
  Object.assign(req.user, body);
  if (body.folders) req.user.folders = [...new Set(body.folders)];
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.put('/password', requireUser, authLimit, async (req, res) => {
  const body = z.object({ current: z.string().max(72).default(''), password }).parse(req.body);
  if (req.user.passwordHash && !(await bcrypt.compare(body.current, req.user.passwordHash))) {
    throw new HttpError(400, 'Current password is wrong');
  }
  req.user.passwordHash = await bcrypt.hash(body.password, 12);
  req.user.tokenVersion += 1;
  await req.user.save();
  startSession(res, req.user, true);
  res.json({ user: req.user.toPublic() });
});

router.delete('/me', requireUser, async (req, res) => {
  await deleteAccount(req.user);
  res.clearCookie(COOKIE);
  res.status(204).end();
});

export default router;
