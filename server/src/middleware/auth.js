import { createHash, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { HttpError } from './error.js';

export const COOKIE = 'cp_session';
const MONTH = 30 * 24 * 60 * 60 * 1000;

export function startSession(res, user, remember) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion }, config.jwtSecret, {
    expiresIn: remember ? '30d' : '1d',
  });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.production,
    ...(remember && { maxAge: MONTH }),
  });
}

export async function userFromToken(token) {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(payload.sub);
    if (!user || user.blocked || user.tokenVersion !== payload.v) return null;
    return user;
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError) return null;
    throw err;
  }
}

export async function optionalUser(req, res, next) {
  req.user = await userFromToken(req.cookies[COOKIE]);
  next();
}

export async function requireUser(req, res, next) {
  req.user = await userFromToken(req.cookies[COOKIE]);
  if (!req.user) throw new HttpError(401, 'Please log in');
  next();
}

// A custom header cannot be set by a cross-site form, which blocks CSRF on the session cookie.
export function requireClientHeader(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('x-requested-with') !== 'codepilot') {
    throw new HttpError(403, 'Missing client header');
  }
  next();
}

/* ---------- Admin portal: its own password, separate from user accounts ---------- */

export const ADMIN_COOKIE = 'cp_admin';
const digest = (text) => createHash('sha256').update(String(text)).digest();

export const adminPasswordMatches = (password) => timingSafeEqual(digest(password), digest(config.adminPassword));

export function startAdminSession(res) {
  const token = jwt.sign({ portal: 'admin' }, config.jwtSecret, { expiresIn: '8h' });
  res.cookie(ADMIN_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: config.production, path: '/api/admin', maxAge: 8 * 60 * 60 * 1000 });
}

export const hasAdminSession = (req) => {
  try {
    return jwt.verify(req.cookies[ADMIN_COOKIE] ?? '', config.jwtSecret).portal === 'admin';
  } catch {
    return false;
  }
};

export function requireAdminPortal(req, res, next) {
  if (!hasAdminSession(req)) throw new HttpError(401, 'Enter the admin password');
  next();
}
