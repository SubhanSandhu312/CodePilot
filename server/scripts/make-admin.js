import mongoose from 'mongoose';
import { config } from '../src/config.js';
import { User } from '../src/models/User.js';

const email = process.argv[2]?.toLowerCase();
if (!email) {
  console.error('Usage: npm run make-admin -w server -- you@example.com');
  process.exit(1);
}
await mongoose.connect(config.mongoUri);
const { matchedCount } = await User.updateOne({ email }, { role: 'admin' });
console.log(matchedCount ? `${email} is now an administrator` : `No account for ${email}. Register it first.`);
await mongoose.disconnect();
