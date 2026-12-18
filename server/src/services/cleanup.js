import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { Activity, AiMessage, AiUsage, Report, Submission, Version } from '../models/index.js';
import { dropRoom } from './collab.js';

export async function deleteProject(project) {
  const filter = { project: project._id };
  await Promise.all([Version.deleteMany(filter), AiMessage.deleteMany(filter), Report.deleteMany(filter), project.deleteOne()]);
  dropRoom(project._id);
}

export async function deleteAccount(user) {
  for (const project of await Project.find({ owner: user._id })) await deleteProject(project);
  await Project.updateMany({ collaborators: user._id }, { $pull: { collaborators: user._id } });
  await Promise.all([
    Activity.deleteMany({ user: user._id }),
    AiMessage.deleteMany({ user: user._id }),
    AiUsage.deleteMany({ user: user._id }),
    Submission.deleteMany({ user: user._id }),
    Report.deleteMany({ reporter: user._id }),
    User.deleteOne({ _id: user._id }),
  ]);
}
