import { Router } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { AiMessage, AiUsage } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';
import { aiLimit } from '../middleware/limit.js';
import { HttpError } from '../middleware/error.js';
import { editableProject } from '../services/access.js';
import { ACTIONS, complete, outputLimit, parseEdits, parseWebsite, systemFor } from '../services/ai.js';
import { fileList, fileName, MAX_FILE_CHARS } from '../services/files.js';

const router = Router();
router.use(requireUser);

const file = z.object({ name: z.string().max(80), content: z.string().max(200_000) });
const request = z.object({
  action: z.enum(Object.keys(ACTIONS)),
  code: z.string().max(60_000).default(''),
  language: z.string().max(20).default(''),
  question: z.string().max(4000).default(''),
  projectId: z.string().optional(),
  files: z.array(file).max(40).default([]),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(20_000) })).max(12).default([]),
});

const NEEDS_CODE = ['explain', 'fix', 'comment', 'optimize'];
const NEEDS_QUESTION = ['generate', 'chat', 'learn', 'website', 'edit'];
// An edit returns whole files, so the model must be shown whole files.
const EDIT_LIMIT = 60_000;

/* Asking the same question about the same code again costs nothing. Edits are not kept: "try again" must try again. */
const cache = new Map();
const CACHED = new Set(['explain', 'chat', 'hint', 'docs']);

async function answerFor(action, messages) {
  const key = CACHED.has(action) && createHash('sha256').update(JSON.stringify([action, messages])).digest('hex');
  const hit = key && cache.get(key);
  if (hit && Date.now() - hit.at < 600_000) return hit.text;
  const text = await complete(systemFor(action), messages, outputLimit(action));
  if (key) {
    cache.set(key, { text, at: Date.now() });
    if (cache.size > 100) cache.delete(cache.keys().next().value);
  }
  return text;
}

/* Trailing spaces and runs of blank lines carry no meaning but are still billed. */
const trim = (code) => code.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n');

function prompt({ question, code, language, files }) {
  const parts = [question];
  if (code) parts.push(`<code language="${language}">\n${trim(code)}\n</code>`);
  let budget = 60_000;
  for (const f of files) {
    const content = trim(f.content).slice(0, Math.max(budget, 0));
    budget -= content.length;
    if (content) parts.push(`<file name=${JSON.stringify(f.name)}>\n${content}\n</file>`);
  }
  return parts.filter(Boolean).join('\n\n');
}

router.post('/', aiLimit, async (req, res) => {
  const body = request.parse(req.body);
  if (NEEDS_CODE.includes(body.action) && !body.code.trim()) throw new HttpError(400, 'Open a file with some code first');
  if (NEEDS_QUESTION.includes(body.action) && !body.question.trim()) throw new HttpError(400, 'Type what you want first');
  if (body.action === 'edit' && body.files.reduce((n, f) => n + f.content.length, 0) > EDIT_LIMIT) {
    throw new HttpError(400, 'This project is too large for the AI to edit. Select some code and ask about it instead.');
  }
  const project = body.projectId ? await editableProject(body.projectId, req.user) : null;

  // The conversation sent to the model has to start with the user.
  const first = body.history.findIndex((m) => m.role === 'user');
  // Only the gist of older turns is worth paying for.
  const history = first < 0 ? [] : body.history.slice(first).map(({ role, content }) => ({ role, content: content.slice(0, 1500) }));
  const messages = [...history, { role: 'user', content: prompt(body) || 'Help me with this.' }];
  let answer = await answerFor(body.action, messages);
  let edits;
  if (body.action === 'edit') {
    const names = body.files.map((f) => f.name);
    edits = parseEdits(answer, names, body.files);
    // Code that did not arrive as file blocks cannot be applied, so ask once more.
    const unusable = edits.broken || (!edits.files.length && !edits.deletes.length && /```|<file\b|<change\b/.test(answer));
    if (unusable) {
      answer = await complete(systemFor(body.action), [...messages, { role: 'assistant', content: answer }, {
        role: 'user',
        content: 'That cannot be applied. Answer again, giving every changed file completely inside <file name="exact-file-name"> ... </file>.',
      }], outputLimit(body.action));
      edits = parseEdits(answer, names, body.files);
    }
    if (edits.broken) throw new HttpError(502, 'The AI answer was cut off or unreadable. Ask for a smaller change and try again.');
  }
  await AiUsage.create({ user: req.user._id, action: body.action });

  if (body.action === 'website') return res.json({ files: fileList.parse(parseWebsite(answer)) });
  let reply = { answer };
  let saved = answer;
  if (body.action === 'edit') {
    const { message, files, deletes } = edits;
    const changes = {
      files: files.filter((f) => fileName.safeParse(f.name).success && f.content.length <= MAX_FILE_CHARS),
      deletes: deletes.filter((name) => body.files.some((f) => f.name === name)),
    };
    const names = [...changes.files.map((f) => f.name), ...changes.deletes];
    reply = { answer: message || (names.length ? 'Here are the changes.' : 'No changes were proposed.'), changes };
    saved = names.length ? `${reply.answer}\n\n_Proposed changes to ${names.join(', ')}_` : reply.answer;
  }
  if (project) {
    const asked = body.question || `${body.action[0].toUpperCase()}${body.action.slice(1)} this code`;
    const base = { user: req.user._id, project: project._id };
    await AiMessage.create({ ...base, role: 'user', content: asked.slice(0, 20_000) });
    await AiMessage.create({ ...base, role: 'assistant', content: saved });
  }
  res.json(reply);
});

router.get('/history/:projectId', async (req, res) => {
  const project = await editableProject(req.params.projectId, req.user);
  const messages = await AiMessage.find({ project: project._id, user: req.user._id }).sort({ _id: -1 }).limit(40);
  res.json({ messages: messages.reverse().map((m) => ({ role: m.role, content: m.content })) });
});

router.delete('/history/:projectId', async (req, res) => {
  const project = await editableProject(req.params.projectId, req.user);
  await AiMessage.deleteMany({ project: project._id, user: req.user._id });
  res.status(204).end();
});

export default router;
