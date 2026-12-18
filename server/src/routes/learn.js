import { Router } from 'express';
import { z } from 'zod';
import { Activity, Challenge, Submission } from '../models/index.js';
import { requireUser } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { lessonIds, topics } from '../data/lessons.js';

const router = Router();
router.use(requireUser);

router.get('/topics', (req, res) => res.json({ topics }));

router.post('/lessons/:id/complete', async (req, res) => {
  if (!lessonIds.has(req.params.id)) throw new HttpError(404, 'Lesson not found');
  if (!req.user.completedLessons.includes(req.params.id)) {
    req.user.completedLessons.push(req.params.id);
    await req.user.save();
    await Activity.create({ user: req.user._id, type: 'lesson.complete', detail: req.params.id });
  }
  res.json({ completedLessons: req.user.completedLessons });
});

router.get('/challenges', async (req, res) => {
  const list = await Challenge.find().select('slug title difficulty kind');
  const order = { easy: 0, medium: 1, hard: 2 };
  res.json({
    challenges: list
      .sort((a, b) => order[a.difficulty] - order[b.difficulty] || a.title.localeCompare(b.title))
      .map((c) => ({ slug: c.slug, title: c.title, difficulty: c.difficulty, kind: c.kind, done: req.user.completedChallenges.includes(c.slug) })),
  });
});

const find = async (slug) => {
  const challenge = await Challenge.findOne({ slug }).lean();
  if (!challenge) throw new HttpError(404, 'Challenge not found');
  return challenge;
};

router.get('/challenges/:slug', async (req, res) => {
  const challenge = await find(req.params.slug);
  const last = await Submission.findOne({ user: req.user._id, challenge: challenge.slug }).sort({ _id: -1 });
  res.json({ challenge, lastCode: last?.code ?? null, done: req.user.completedChallenges.includes(challenge.slug) });
});

// Tests run in the learner's browser (running untrusted code on the server is unsafe),
// so results are a learning aid and not proof for grading.
router.post('/challenges/:slug/submit', async (req, res) => {
  const challenge = await find(req.params.slug);
  const { code, results } = z.object({ code: z.string().max(20_000), results: z.array(z.boolean()).max(50) }).parse(req.body);
  if (results.length !== challenge.tests.length) throw new HttpError(400, 'Run every test before submitting');
  const passedCount = results.filter(Boolean).length;
  const passed = passedCount === results.length;
  await Submission.create({ user: req.user._id, challenge: challenge.slug, code, passed, passedCount, total: results.length });
  if (passed && !req.user.completedChallenges.includes(challenge.slug)) {
    req.user.completedChallenges.push(challenge.slug);
    await req.user.save();
    await Activity.create({ user: req.user._id, type: 'challenge.pass', detail: challenge.title });
  }
  res.json({ passed, passedCount, total: results.length });
});

export default router;
