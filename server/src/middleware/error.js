import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const notFound = () => {
  throw new HttpError(404, 'Not found');
};

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof z.ZodError) {
    const issue = err.issues[0];
    const field = issue.path.join('.');
    return res.status(400).json({ error: field ? `${field}: ${issue.message}` : issue.message });
  }
  if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
  if (err.name === 'VersionError') return res.status(409).json({ error: 'This item changed while you were saving. Try again.' });
  if (err.code === 11000) return res.status(409).json({ error: 'That already exists' });
  const status = err.status || err.statusCode || 500;
  if (status >= 500 && !(err instanceof HttpError)) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Something went wrong on the server' : err.message });
}
