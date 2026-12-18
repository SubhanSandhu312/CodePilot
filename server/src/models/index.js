import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true, index: true });
const created = { timestamps: { createdAt: true, updatedAt: false } };

export const Version = model('Version', new Schema({
  project: ref('Project'),
  author: ref('User'),
  label: { type: String, required: true, maxlength: 120 },
  files: [{ _id: false, name: String, content: String }],
}, created));

export const Challenge = model('Challenge', new Schema({
  slug: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
  kind: { type: String, enum: ['js', 'dom'], required: true },
  instructions: { type: String, required: true },
  starter: { type: String, default: '' },
  functionName: String,
  tests: [{ _id: false, name: String, args: Schema.Types.Mixed, expected: Schema.Types.Mixed, check: String }],
// minimize:false keeps an expected answer of {} from being dropped.
}, { timestamps: true, minimize: false }));

export const Submission = model('Submission', new Schema({
  user: ref('User'),
  challenge: { type: String, required: true },
  code: { type: String, maxlength: 20000 },
  passed: Boolean,
  passedCount: Number,
  total: Number,
}, created));

export const Activity = model('Activity', new Schema({
  user: ref('User'),
  type: { type: String, required: true },
  detail: { type: String, default: '' },
}, created));

export const AiMessage = model('AiMessage', new Schema({
  user: ref('User'),
  project: ref('Project'),
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
}, created));

export const AiUsage = model('AiUsage', new Schema({
  user: ref('User'),
  action: { type: String, required: true },
}, created));

export const Report = model('Report', new Schema({
  project: ref('Project'),
  reporter: ref('User'),
  reason: { type: String, required: true, maxlength: 500 },
  resolved: { type: Boolean, default: false },
}, created));
