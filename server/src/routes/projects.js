import { Router } from 'express';
import { z } from 'zod';
import { Project } from '../models/Project.js';
import { Activity } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { editableProject, isOwner, ownedProject } from '../services/access.js';
import { fileList, fileName, MAX_FILE_CHARS } from '../services/files.js';
import { templates, templateFiles } from '../data/templates.js';
import { analyze } from '../services/analyze.js';
import { persist, syncRoom } from '../services/collab.js';
import { deleteProject } from '../services/cleanup.js';

const router = Router();
router.use(requireUser);

const fields = {
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300),
  folder: z.string().trim().max(40),
};

export function serialize(project, user, { withFiles = true } = {}) {
  const owner = isOwner(project, user);
  return {
    id: String(project._id),
    name: project.name,
    description: project.description,
    type: project.type,
    folder: owner ? project.folder : '',
    favorite: owner && project.favorite,
    visibility: project.visibility,
    isOwner: owner,
    shared: Boolean(project.editToken) || project.collaborators.length > 0,
    ...(owner && { viewToken: project.viewToken ?? null, editToken: project.editToken ?? null }),
    fileCount: project.files.length,
    ...(withFiles && { files: project.files.map((f) => ({ name: f.name, content: f.content })) }),
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    lastOpenedAt: project.lastOpenedAt,
  };
}

const log = (user, type, detail) => Activity.create({ user: user._id, type, detail });
const plain = (files) => files.map((f) => ({ name: f.name, content: f.content }));

router.get('/templates', (req, res) => res.json({ templates: templates.map(({ id, name, description }) => ({ id, name, description })) }));

router.get('/', async (req, res) => {
  const projects = await Project.find({ $or: [{ owner: req.user._id }, { collaborators: req.user._id }] }).sort({ updatedAt: -1 });
  res.json({ projects: projects.map((p) => serialize(p, req.user, { withFiles: false })) });
});

router.post('/', async (req, res) => {
  const body = z.object({
    name: fields.name,
    description: fields.description.default(''),
    folder: fields.folder.default(''),
    type: z.enum(templates.map((t) => t.id)).default('html'),
    files: fileList.optional(),
  }).parse(req.body);
  if ((await Project.countDocuments({ owner: req.user._id })) >= 100) throw new HttpError(400, 'Project limit reached (100)');
  const project = await Project.create({ ...body, owner: req.user._id, files: body.files ?? templateFiles(body.type, body.name) });
  await log(req.user, 'project.create', project.name);
  res.status(201).json({ project: serialize(project, req.user) });
});

router.get('/:id', async (req, res) => {
  await persist(req.params.id);
  const project = await editableProject(req.params.id, req.user);
  if (isOwner(project, req.user)) {
    project.lastOpenedAt = new Date();
    await Project.updateOne({ _id: project._id }, { lastOpenedAt: project.lastOpenedAt }, { timestamps: false });
  }
  res.json({ project: serialize(project, req.user) });
});

router.put('/:id', async (req, res) => {
  const body = z.object({
    name: fields.name.optional(),
    description: fields.description.optional(),
    folder: fields.folder.optional(),
    favorite: z.boolean().optional(),
    visibility: z.enum(['private', 'public']).optional(),
  }).parse(req.body);
  const project = await ownedProject(req.params.id, req.user);
  Object.assign(project, body);
  // Starring a project should not move it to the top of "last edited".
  await project.save({ timestamps: !(Object.keys(body).join() === 'favorite') });
  res.json({ project: serialize(project, req.user, { withFiles: false }) });
});

router.delete('/:id', async (req, res) => {
  const project = await ownedProject(req.params.id, req.user);
  await deleteProject(project);
  await log(req.user, 'project.delete', project.name);
  res.status(204).end();
});

router.post('/:id/duplicate', async (req, res) => {
  await persist(req.params.id);
  const source = await editableProject(req.params.id, req.user);
  const project = await Project.create({
    owner: req.user._id,
    name: `${source.name.slice(0, 73)} (copy)`,
    description: source.description,
    type: source.type,
    files: plain(source.files),
  });
  res.status(201).json({ project: serialize(project, req.user, { withFiles: false }) });
});

/** Saves file contents. With `replace`, the given list becomes the whole project. */
router.put('/:id/files', async (req, res) => {
  const body = z.object({ files: fileList, replace: z.boolean().default(false) }).parse(req.body);
  await persist(req.params.id);
  const project = await editableProject(req.params.id, req.user);
  if (body.replace) project.files = body.files;
  else {
    for (const incoming of body.files) {
      const file = project.files.find((f) => f.name === incoming.name);
      // A save that arrives after a delete or rename must not bring the file back.
      if (file) file.content = incoming.content;
    }
    project.markModified('files');
  }
  fileList.parse(plain(project.files));
  await project.save();
  await syncRoom(project);
  res.json({ savedAt: project.updatedAt });
});

async function changeFiles(req, change) {
  await persist(req.params.id);
  const project = await editableProject(req.params.id, req.user);
  change(project.files);
  fileList.parse(plain(project.files));
  await project.save();
  await syncRoom(project);
  return serialize(project, req.user);
}

const findFile = (files, name) => {
  const file = files.find((f) => f.name === name);
  if (!file) throw new HttpError(404, 'File not found');
  return file;
};
const assertFree = (files, name) => {
  if (files.some((f) => f.name.toLowerCase() === name.toLowerCase())) throw new HttpError(409, `${name} already exists`);
};

router.post('/:id/files', async (req, res) => {
  const body = z.object({ name: fileName, content: z.string().max(MAX_FILE_CHARS).default('') }).parse(req.body);
  res.status(201).json({ project: await changeFiles(req, (files) => { assertFree(files, body.name); files.push(body); }) });
});

router.patch('/:id/files', async (req, res) => {
  const body = z.object({ from: z.string(), to: fileName }).parse(req.body);
  res.json({
    project: await changeFiles(req, (files) => {
      const file = findFile(files, body.from);
      if (body.from.toLowerCase() !== body.to.toLowerCase()) assertFree(files, body.to);
      file.name = body.to;
    }),
  });
});

router.delete('/:id/files', async (req, res) => {
  const { name } = z.object({ name: z.string() }).parse(req.query);
  res.json({ project: await changeFiles(req, (files) => files.splice(files.indexOf(findFile(files, name)), 1)) });
});

router.get('/:id/health', async (req, res) => {
  await persist(req.params.id);
  const project = await editableProject(req.params.id, req.user);
  res.json(analyze(project.files));
});

router.post('/:id/leave', async (req, res) => {
  const project = await editableProject(req.params.id, req.user);
  if (isOwner(project, req.user)) throw new HttpError(400, 'Owners cannot leave their own project');
  project.collaborators.pull(req.user._id);
  await project.save();
  res.status(204).end();
});

export default router;
