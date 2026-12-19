import http from 'node:http';
import dns from 'node:dns';
import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';
import { attachCollab, flushAll } from './services/collab.js';
import { seedChallenges } from './data/challenges.js';

try {
  await mongoose.connect(config.mongoUri);
} catch (error) {
  // Some networks and routers cannot look up the SRV record behind mongodb+srv:// links.
  if (!/querySrv|ECONNREFUSED|ETIMEOUT/.test(error.message) || !config.mongoUri.startsWith('mongodb+srv')) throw error;
  console.warn('Could not look up the database address, retrying with public DNS servers.');
  dns.setServers(['8.8.8.8', '1.1.1.1']);
  await mongoose.connect(config.mongoUri);
}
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
