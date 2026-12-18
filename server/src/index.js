import http from 'node:http';
import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { attachCollab, flushAll } from './services/collab.js';
import { seedChallenges } from './data/challenges.js';

await mongoose.connect(config.mongoUri);
await seedChallenges();

const server = http.createServer(createApp());
attachCollab(server);
server.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await flushAll();
    await mongoose.disconnect();
    process.exit(0);
  });
}
