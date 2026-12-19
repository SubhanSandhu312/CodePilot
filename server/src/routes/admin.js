import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Activity, AiUsage, Challenge, Report, Submission } from '../models/index.js';
import { ADMIN_COOKIE, adminPasswordMatches, hasAdminSession, requireAdminPortal, startAdminSession } from '../middleware/auth.js';
import { adminLimit } from '../middleware/limit.js';
import { keyReport, pingKeys } from '../services/ai.js';
import { HttpError } from '../middleware/error.js';
import { deleteAccount, deleteProject } from '../services/cleanup.js';

const router = Router();

// The portal has its own password. It does not depend on a CodePilot account.
router.post('/login', adminLimit, (req, res) => {
  const { password } = z.object({ password: z.string().max(200) }).parse(req.body);
  if (!adminPasswordMatches(password)) throw new HttpError(401, 'Wrong admin password');
  startAdminSession(res);
  res.json({ ok: true });
});
router.post('/logout', (req, res) => {
  res.clearCookie(ADMIN_COOKIE, { path: '/api/admin' });
  res.status(204).end();
});
router.get('/session', (req, res) => res.json({ admin: hasAdminSession(req) }));

router.use(requireAdminPortal);

router.get('/ai-keys', (req, res) => res.json(keyReport()));
router.post('/ai-keys/test', async (req, res) => {
  const results = await pingKeys();
  res.json({ results, ...keyReport() });
});

router.get('/overview', async (req, res) => {
  const [users, projects, publicCount, submissions, ai, activity] = await Promise.all([
    User.countDocuments(),
    Project.countDocuments(),
    Project.countDocuments({ visibility: 'public' }),
    Submission.countDocuments(),
    AiUsage.aggregate([{ $group: { _id: '$action', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Activity.find().sort({ _id: -1 }).limit(20).populate('user', 'name'),
  ]);
  res.json({
    totals: { users, projects, public: publicCount, submissions, aiRequests: ai.reduce((n, a) => n + a.count, 0) },
    ai: ai.map((a) => ({ action: a._id, count: a.count })),
    activity: activity.map((a) => ({ user: a.user?.name ?? 'Deleted user', type: a.type, detail: a.detail, createdAt: a.createdAt })),
  });
});

router.get('/users', async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(200);
  res.json({ users: users.map((u) => ({ id: String(u._id), name: u.name, email: u.email, role: u.role, blocked: u.blocked, createdAt: u.createdAt })) });
});

const otherUser = async (req) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new HttpError(404, 'User not found');
  return user;
};

router.patch('/users/:id', async (req, res) => {
  const body = z.object({ role: z.enum(['user', 'admin']).optional(), blocked: z.boolean().optional() }).parse(req.body);
  const user = await otherUser(req);
  Object.assign(user, body);
  await user.save();
  res.json({ ok: true });
});

router.delete('/users/:id', async (req, res) => {
  await deleteAccount(await otherUser(req));
  res.status(204).end();
});

router.get('/projects', async (req, res) => {
  const projects = await Project.find({ visibility: 'public' }).sort({ updatedAt: -1 }).limit(200).populate('owner', 'name');
  res.json({ projects: projects.map((p) => ({ id: String(p._id), name: p.name, author: p.owner?.name ?? 'Unknown', updatedAt: p.updatedAt })) });
});

router.delete('/projects/:id', async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, visibility: 'public' });
  if (!project) throw new HttpError(404, 'Public project not found');
  await deleteProject(project);
  res.status(204).end();
});

router.get('/reports', async (req, res) => {
  const reports = await Report.find({ resolved: false }).sort({ _id: -1 }).populate('project', 'name').populate('reporter', 'name');
  res.json({ reports: reports.map((r) => ({ id: String(r._id), reason: r.reason, projectId: String(r.project?._id), project: r.project?.name, reporter: r.reporter?.name })) });
});

router.patch('/reports/:id', async (req, res) => {
  await Report.updateOne({ _id: req.params.id }, { resolved: true });
  res.json({ ok: true });
});

const challenge = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,50}$/, 'use lower-case letters, numbers and dashes'),
  title: z.string().trim().min(3).max(80),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  kind: z.enum(['js', 'dom']),
  instructions: z.string().trim().min(10).max(2000),
  starter: z.string().max(5000).default(''),
  functionName: z.string().regex(/^[A-Za-z_$][\w$]*$/).optional(),
  tests: z.array(z.object({
    name: z.string().min(1).max(120),
    args: z.array(z.any()).optional(),
    expected: z.any().optional(),
    check: z.string().max(1000).optional(),
  })).min(1).max(20),
}).superRefine((c, ctx) => {
  const ok = c.kind === 'js' ? c.functionName && c.tests.every((t) => t.args && t.expected !== undefined) : c.tests.every((t) => t.check);
  if (!ok) ctx.addIssue({ code: 'custom', message: c.kind === 'js' ? 'JavaScript challenges need functionName, and args and expected on every test' : 'Page challenges need a check on every test' });
});

router.get('/challenges', async (req, res) => res.json({ challenges: await Challenge.find().sort({ createdAt: 1 }).select('-_id -__v -createdAt -updatedAt').lean() }));

router.put('/challenges/:slug', async (req, res) => {
  const body = challenge.parse({ ...req.body, slug: req.params.slug });
  await Challenge.replaceOne({ slug: body.slug }, body, { upsert: true });
  res.json({ ok: true });
});

router.delete('/challenges/:slug', async (req, res) => {
  await Challenge.deleteOne({ slug: req.params.slug });
  res.status(204).end();
});

export default router;
