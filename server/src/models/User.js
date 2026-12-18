import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: String,
    googleId: String,
    avatar: { type: String, default: '' },
    bio: { type: String, default: '', maxlength: 300 },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    blocked: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    resetTokenHash: String,
    resetExpires: Date,
    folders: [String],
    completedLessons: [String],
    completedChallenges: [String],
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function toPublic() {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    avatar: this.avatar,
    bio: this.bio,
    role: this.role,
    hasPassword: Boolean(this.passwordHash),
    folders: this.folders,
    completedLessons: this.completedLessons,
    completedChallenges: this.completedChallenges,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model('User', userSchema);
