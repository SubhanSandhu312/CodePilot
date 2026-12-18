import { Router } from 'express';
import { Project } from '../models/Project.js';
import { Activity, AiUsage, Version } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';
import { lessonIds } from '../data/lessons.js';

const router = Router();
router.use(requireUser);

const DAY = 24 * 60 * 60 * 1000;

router.get('/', async (req, res) => {
  const user = req.user._id;
  const since = new Date(Math.floor(Date.now() / DAY) * DAY - 13 * DAY);
  const [projects, aiCount, versions, activity, daily] = await Promise.all([
    Project.find({ owner: user }).select('name files visibility lastOpenedAt'),
    AiUsage.countDocuments({ user }),
    Version.countDocuments({ author: user }),
    Activity.find({ user }).sort({ _id: -1 }).limit(8),
    Activity.aggregate([
      { $match: { user, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
  ]);
  const files = projects.flatMap((p) => p.files);
  const stats = {
    projects: projects.length,
    files: files.length,
    lines: files.reduce((n, f) => n + (f.content ? f.content.split('\n').length : 0), 0),
    published: projects.filter((p) => p.visibility === 'public').length,
    aiRequests: aiCount,
    versions,
    lessons: req.user.completedLessons.length,
    totalLessons: lessonIds.size,
    challenges: req.user.completedChallenges.length,
  };
  const badges = [
    ['First project', 'Create a project', stats.projects >= 1],
    ['Builder', 'Create five projects', stats.projects >= 5],
    ['Publisher', 'Publish a project to the community', stats.published >= 1],
    ['Checkpoint', 'Save a version', stats.versions >= 1],
    ['Student', 'Finish a lesson', stats.lessons >= 1],
    ['Graduate', 'Finish every lesson', stats.lessons >= stats.totalLessons],
    ['Problem solver', 'Pass a challenge', stats.challenges >= 1],
    ['Champion', 'Pass five challenges', stats.challenges >= 5],
  ].map(([name, goal, earned]) => ({ name, goal, earned }));
  const counts = new Map(daily.map((d) => [d._id, d.count]));
  res.json({
    stats,
    badges,
    days: Array.from({ length: 14 }, (_, i) => {
      const date = new Date(since.getTime() + i * DAY).toISOString().slice(0, 10);
      return { date, count: counts.get(date) ?? 0 };
    }),
    recent: [...projects].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 4).map((p) => ({ id: String(p._id), name: p.name, lastOpenedAt: p.lastOpenedAt })),
    activity: activity.map((a) => ({ type: a.type, detail: a.detail, createdAt: a.createdAt })),
  });
});

export default router;
