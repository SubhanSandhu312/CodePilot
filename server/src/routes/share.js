import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Report } from '../models/index.js';
import { optionalUser, requireUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { isOwner, ownedProject } from '../services/access.js';
import { dropRoom, persist } from '../services/collab.js';

const router = Router();

const plain = (files) => files.map((f) => ({ name: f.name, content: f.content }));
const publicView = (project) => ({
  id: String(project._id),
  name: project.name,
  description: project.description,
  author: project.owner?.name ?? 'Unknown',
  updatedAt: project.updatedAt,
  files: plain(project.files),
});

router.post('/projects/:id/share', requireUser, async (req, res) => {
  const { kind, enabled } = z.object({ kind: z.enum(['view', 'edit']), enabled: z.boolean() }).parse(req.body);
  await persist(req.params.id);
  const project = await ownedProject(req.params.id, req.user);
  const field = `${kind}Token`;
  if (enabled) project[field] ||= randomBytes(18).toString('base64url');
  else {
    project[field] = undefined;
    // Turning off the edit link also removes everyone who joined through it.
    if (kind === 'edit') project.collaborators = [];
  }
  await project.save();
  if (!enabled && kind === 'edit') dropRoom(project._id);
  res.json({ viewToken: project.viewToken ?? null, editToken: project.editToken ?? null });
});

const byToken = (token) => Project.findOne({ $or: [{ viewToken: token }, { editToken: token }] });

router.get('/share/:token', optionalUser, async (req, res) => {
  const found = await byToken(req.params.token).select('_id');
  if (!found) throw new HttpError(404, 'This link is no longer active');
  await persist(found._id);
  const project = await Project.findById(found._id).populate('owner', 'name');
  res.json({ project: publicView(project), canJoin: project.editToken === req.params.token });
});

router.post('/share/:token/join', requireUser, async (req, res) => {
  const project = await Project.findOne({ editToken: req.params.token });
  if (!project) throw new HttpError(404, 'This link is no longer active');
  if (!isOwner(project, req.user)) await Project.updateOne({ _id: project._id }, { $addToSet: { collaborators: req.user._id } });
  res.json({ id: String(project._id) });
});

router.get('/gallery', async (req, res) => {
  const q = String(req.query.q || '').slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const filter = { visibility: 'public', ...(q && { $or: [{ name: new RegExp(q, 'i') }, { description: new RegExp(q, 'i') }] }) };
  const projects = await Project.find(filter).sort({ updatedAt: -1 }).limit(60).populate('owner', 'name');
  res.json({ projects: projects.map(publicView) });
});

const publicProject = async (id) => {
  const project = await Project.findOne({ _id: id, visibility: 'public' }).populate('owner', 'name');
  if (!project) throw new HttpError(404, 'Project not found');
  return project;
};

router.get('/gallery/:id', async (req, res) => res.json({ project: publicView(await publicProject(req.params.id)) }));

router.post('/fork', requireUser, async (req, res) => {
  const { id, token } = z.object({ id: z.string().optional(), token: z.string().optional() }).parse(req.body);
  let source = null;
  if (token) source = await byToken(token);
  else if (id) source = await publicProject(id);
  if (!source) throw new HttpError(404, 'Project not found');
  const project = await Project.create({
    owner: req.user._id,
    name: source.name,
    description: source.description,
    type: source.type,
    files: plain(source.files),
  });
  res.status(201).json({ id: String(project._id) });
});

router.post('/gallery/:id/report', requireUser, async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().min(5).max(500) }).parse(req.body);
  const project = await publicProject(req.params.id);
  await Report.updateOne(
    { project: project._id, reporter: req.user._id, resolved: false },
    { $set: { reason } },
    { upsert: true },
  );
  res.status(201).json({ ok: true });
});

export default router;
