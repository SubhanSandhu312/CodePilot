import { Project } from '../models/Project.js';
import { HttpError } from '../middleware/error.js';

export const isOwner = (project, user) => String(project.owner) === String(user._id);
export const canEdit = (project, user) =>
  isOwner(project, user) || project.collaborators.some((id) => String(id) === String(user._id));

export async function editableProject(id, user) {
  const project = await Project.findById(id);
  if (!project || !canEdit(project, user)) throw new HttpError(404, 'Project not found');
  return project;
}

export async function ownedProject(id, user) {
  const project = await editableProject(id, user);
  if (!isOwner(project, user)) throw new HttpError(403, 'Only the owner can do this');
  return project;
}
