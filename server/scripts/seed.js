// Creates demo accounts for local development. Never run this against a public server.
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../src/config.js';
import { User } from '../src/models/User.js';

if (config.production) {
  console.error('Refusing to create demo accounts in production');
  process.exit(1);
}

const accounts = [
  { name: 'Demo Student', email: 'student@codepilot.test', password: 'demo-pass-123', role: 'user' },
  { name: 'Demo Admin', email: 'admin@codepilot.test', password: 'demo-pass-123', role: 'admin' },
];

await mongoose.connect(config.mongoUri);
for (const { password, ...account } of accounts) {
  await User.updateOne({ email: account.email }, { $setOnInsert: { ...account, passwordHash: await bcrypt.hash(password, 12) } }, { upsert: true });
  console.log(`Ready: ${account.email} (${account.role})`);
}
await mongoose.disconnect();
