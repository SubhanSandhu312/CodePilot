import { z } from 'zod';

export const MAX_FILES = 40;
export const MAX_FILE_CHARS = 200_000;
export const MAX_TOTAL_CHARS = 1_000_000;

export const fileName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^(?!.*\.\.)[A-Za-z0-9_\-. ]+(\/[A-Za-z0-9_\-. ]+)*\.(html|css|js|json|md|txt|svg)$/i,
    'use a name such as page.html, css/style.css or app.js');

export const fileList = z
  .array(z.object({ name: fileName, content: z.string().max(MAX_FILE_CHARS) }))
  .max(MAX_FILES)
  .refine((files) => new Set(files.map((f) => f.name.toLowerCase())).size === files.length, 'file names must be unique')
  .refine((files) => files.reduce((n, f) => n + f.content.length, 0) <= MAX_TOTAL_CHARS, 'project is too large');
