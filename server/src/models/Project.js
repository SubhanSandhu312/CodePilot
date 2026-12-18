import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  { name: { type: String, required: true }, content: { type: String, default: '' } },
  { _id: false },
);

const projectSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: '', maxlength: 300 },
    type: { type: String, default: 'blank' },
    folder: { type: String, default: '' },
    favorite: { type: Boolean, default: false },
    files: [fileSchema],
    visibility: { type: String, enum: ['private', 'public'], default: 'private' },
    viewToken: { type: String, index: true },
    editToken: { type: String, index: true },
    collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    lastOpenedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const Project = mongoose.model('Project', projectSchema);
