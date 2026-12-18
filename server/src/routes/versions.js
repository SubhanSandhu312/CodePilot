import { Router } from 'express';
import { z } from 'zod';
import { Version } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { editableProject } from '../services/access.js';
import { persist, syncRoom } from '../services/collab.js';
import { serialize } from './projects.js';

const router = Router({ mergeParams: true });
router.use(requireUser);

const KEEP = 50;
const plain = (files) => files.map((f) => ({ name: f.name, content: f.content }));

async function snapshot(project, user, label) {
  const version = await Version.create({ project: project._id, author: user._id, label, files: plain(project.files) });
  const stale = await Version.find({ project: project._id }).sort({ _id: -1 }).skip(KEEP).select('_id');
  if (stale.length) await Version.deleteMany({ _id: { $in: stale.map((v) => v._id) } });
  return version;
}

const load = async (req) => {
  await persist(req.params.id);
  return editableProject(req.params.id, req.user);
};
const findVersion = async (project, id) => {
  const version = await Version.findOne({ _id: id, project: project._id });
  if (!version) throw new HttpError(404, 'Version not found');
  return version;
};

router.get('/', async (req, res) => {
  const project = await load(req);
  const versions = await Version.find({ project: project._id }).sort({ _id: -1 }).select('label createdAt author').populate('author', 'name');
  res.json({ versions: versions.map((v) => ({ id: String(v._id), label: v.label, createdAt: v.createdAt, author: v.author?.name ?? 'Deleted user' })) });
});

router.post('/', async (req, res) => {
  const { label } = z.object({ label: z.string().trim().min(1).max(120) }).parse(req.body);
  const version = await snapshot(await load(req), req.user, label);
  res.status(201).json({ id: String(version._id) });
});

router.get('/:versionId', async (req, res) => {
  const version = await findVersion(await load(req), req.params.versionId);
  res.json({ label: version.label, files: plain(version.files) });
});

router.post('/:versionId/restore', async (req, res) => {
  const project = await load(req);
  const version = await findVersion(project, req.params.versionId);
  await snapshot(project, req.user, `Before restoring "${version.label}"`.slice(0, 120));
  project.files = plain(version.files);
  await project.save();
  await syncRoom(project);
  res.json({ project: serialize(project, req.user) });
});

router.delete('/:versionId', async (req, res) => {
  const version = await findVersion(await load(req), req.params.versionId);
  await version.deleteOne();
  res.status(204).end();
});

export default router;
