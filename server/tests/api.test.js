import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import * as Y from 'yjs';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.AI_PROVIDER = 'gemini';
process.env.AI_API_KEY = '';
process.env.AI_MODEL = '';
process.env.AI_BASE_URL = '';
process.env.AI_BACKUP_API_KEY = '';
process.env.AI_BACKUP_PROVIDER = 'gemini';
process.env.AI_BACKUP_MODEL = '';
process.env.AI_BACKUP_BASE_URL = '';
process.env.SMTP_URL = '';
for (const role of ['PLANNER', 'CODER', 'REVIEWER', 'TUTOR']) process.env[`GEMINI_KEY_${role}`] = '';
process.env.OPENROUTER_API_KEY = '';
process.env.ADMIN_PASSWORD = 'admin123';

const { createApp } = await import('../src/app.js');
const { config } = await import('../src/config.js');
const { attachCollab } = await import('../src/services/collab.js');
const { seedChallenges, builtIn } = await import('../src/data/challenges.js');
const { User } = await import('../src/models/User.js');
const { analyze } = await import('../src/services/analyze.js');
const { templates, templateFiles } = await import('../src/data/templates.js');

const DB = 'mongodb://127.0.0.1:27017/codepilot_test';
const app = createApp();
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
let server;
let io;
let base;

const client = () => {
  const agent = request.agent(app);
  agent.set('x-requested-with', 'codepilot');
  return agent;
};
const signUp = async (name) => {
  const agent = client();
  const res = await agent.post('/api/auth/register').send({ name, email: `${name}@test.dev`, password: 'password123' }).expect(201);
  agent.user = res.body.user;
  agent.cookie = res.headers['set-cookie'][0].split(';')[0];
  return agent;
};

let alice;
let bob;
let project;

before(async () => {
  await mongoose.connect(DB);
  await mongoose.connection.dropDatabase();
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  await seedChallenges();
  server = http.createServer(app);
  io = attachCollab(server);
  await new Promise((done) => server.listen(0, done));
  base = `http://localhost:${server.address().port}`;
  alice = await signUp('alice');
  bob = await signUp('bobby');
});

after(async () => {
  await new Promise((done) => io.close(done));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('auth: validation, duplicate, wrong password, session, CSRF header', async () => {
  await client().post('/api/auth/register').send({ name: 'x', email: 'bad', password: '1' }).expect(400);
  await client().post('/api/auth/register').send({ name: 'Alice', email: 'ALICE@test.dev', password: 'password123' }).expect(409);
  await client().post('/api/auth/login').send({ email: 'alice@test.dev', password: 'nope-nope' }).expect(401);
  await request(app).post('/api/auth/login').send({ email: 'alice@test.dev', password: 'password123' }).expect(403);
  const me = await alice.get('/api/auth/me').expect(200);
  assert.equal(me.body.user.email, 'alice@test.dev');
  assert.equal(me.body.user.passwordHash, undefined);
  await client().get('/api/projects').expect(401);
});

test('password reset and change end old sessions', async () => {
  const carol = await signUp('carol');
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(line);
  await client().post('/api/auth/forgot').send({ email: 'carol@test.dev' }).expect(200);
  console.log = original;
  const token = lines.join(' ').match(/reset\/([0-9a-f]{64})/)[1];
  await client().post('/api/auth/reset').send({ token, password: 'new-password-1' }).expect(200);
  await client().post('/api/auth/reset').send({ token, password: 'new-password-2' }).expect(400);
  await carol.get('/api/projects').expect(401);
  await carol.post('/api/auth/login').send({ email: 'carol@test.dev', password: 'new-password-1' }).expect(200);
  await carol.put('/api/auth/password').send({ current: 'wrong', password: 'another-pass-1' }).expect(400);
  await carol.put('/api/auth/password').send({ current: 'new-password-1', password: 'another-pass-1' }).expect(200);
  await carol.get('/api/projects').expect(200);
  await carol.patch('/api/auth/me').send({ avatar: 'javascript:alert(1)' }).expect(400);
  await carol.delete('/api/auth/me').expect(204);
  assert.equal(await User.countDocuments({ email: 'carol@test.dev' }), 0);
});

test('projects: create, edit, isolation, files', async () => {
  const created = await alice.post('/api/projects').send({ name: 'Site <b>', type: 'html' }).expect(201);
  project = created.body.project;
  assert.deepEqual(project.files.map((f) => f.name), ['index.html', 'style.css', 'script.js']);
  assert.ok(project.files[0].content.includes('&lt;b&gt;'));
  await bob.get(`/api/projects/${project.id}`).expect(404);
  await bob.delete(`/api/projects/${project.id}`).expect(404);
  await alice.get('/api/projects/not-an-id').expect(404);
  await alice.put(`/api/projects/${project.id}`).send({ favorite: true, folder: 'Uni' }).expect(200);

  await alice.post(`/api/projects/${project.id}/files`).send({ name: '../evil.js' }).expect(400);
  await alice.post(`/api/projects/${project.id}/files`).send({ name: 'INDEX.html' }).expect(409);
  await alice.post(`/api/projects/${project.id}/files`).send({ name: 'js/extra.js', content: 'let a = 1;' }).expect(201);
  await alice.patch(`/api/projects/${project.id}/files`).send({ from: 'js/extra.js', to: 'js/util.js' }).expect(200);
  await alice.put(`/api/projects/${project.id}/files`).send({ files: [{ name: 'js/util.js', content: 'let a = 2;' }, { name: 'js/extra.js', content: 'stale' }] }).expect(200);
  let now = (await alice.get(`/api/projects/${project.id}`).expect(200)).body.project;
  assert.equal(now.files.find((f) => f.name === 'js/util.js').content, 'let a = 2;');
  assert.equal(now.files.some((f) => f.name === 'js/extra.js'), false);
  now = (await alice.delete(`/api/projects/${project.id}/files?name=js%2Futil.js`).expect(200)).body.project;
  assert.equal(now.files.length, 3);

  const copy = await alice.post(`/api/projects/${project.id}/duplicate`).expect(201);
  await alice.delete(`/api/projects/${copy.body.project.id}`).expect(204);
  const list = (await alice.get('/api/projects').expect(200)).body.projects;
  assert.equal(list.length, 1);
});

test('versions: save, restore, safety snapshot', async () => {
  const url = `/api/projects/${project.id}/versions`;
  const saved = await alice.post(url).send({ label: 'First' }).expect(201);
  await alice.put(`/api/projects/${project.id}/files`).send({ files: [{ name: 'style.css', content: 'body{}' }] }).expect(200);
  const restored = await alice.post(`${url}/${saved.body.id}/restore`).expect(200);
  assert.notEqual(restored.body.project.files.find((f) => f.name === 'style.css').content, 'body{}');
  const list = (await alice.get(url).expect(200)).body.versions;
  assert.equal(list.length, 2);
  assert.match(list[0].label, /^Before restoring/);
  await bob.get(url).expect(404);
});

test('sharing: view link, edit link, revoke, gallery, fork, report', async () => {
  const share = (kind, enabled) => alice.post(`/api/projects/${project.id}/share`).send({ kind, enabled }).expect(200);
  const view = (await share('view', true)).body.viewToken;
  const shared = await client().get(`/api/share/${view}`).expect(200);
  assert.equal(shared.body.canJoin, false);
  await bob.post(`/api/share/${view}/join`).expect(404);

  const edit = (await share('edit', true)).body.editToken;
  await bob.post(`/api/share/${edit}/join`).expect(200);
  const seen = await bob.get(`/api/projects/${project.id}`).expect(200);
  assert.equal(seen.body.project.isOwner, false);
  assert.equal(seen.body.project.editToken, undefined);
  await bob.delete(`/api/projects/${project.id}`).expect(403);
  await share('edit', false);
  await bob.get(`/api/projects/${project.id}`).expect(404);

  await client().get(`/api/gallery/${project.id}`).expect(404);
  await alice.put(`/api/projects/${project.id}`).send({ visibility: 'public' }).expect(200);
  const gallery = await client().get('/api/gallery?q=site').expect(200);
  assert.equal(gallery.body.projects.length, 1);
  await client().get('/api/gallery?q=(((').expect(200);
  await bob.post('/api/fork').send({ id: project.id }).expect(201);
  await bob.post(`/api/gallery/${project.id}/report`).send({ reason: 'Looks like spam' }).expect(201);
});

test('live collaboration syncs and persists', async () => {
  const edit = (await alice.post(`/api/projects/${project.id}/share`).send({ kind: 'edit', enabled: true })).body.editToken;
  await bob.post(`/api/share/${edit}/join`).expect(200);
  const open = async (cookie) => {
    const socket = connect(base, { extraHeaders: { cookie }, transports: ['websocket'] });
    await new Promise((done, fail) => { socket.on('connect', done); socket.on('connect_error', fail); });
    return socket;
  };
  const join = async (agent) => {
    const socket = await open(agent.cookie);
    const reply = await socket.emitWithAck('join', project.id);
    const doc = new Y.Doc();
    Y.applyUpdate(doc, new Uint8Array(reply.state));
    socket.on('doc:update', (u) => Y.applyUpdate(doc, new Uint8Array(u), 'remote'));
    doc.on('update', (u, origin) => origin !== 'remote' && socket.emit('doc:update', u));
    return { socket, doc };
  };
  const a = await join(alice);
  const b = await join(bob);
  a.doc.getMap('files').get('style.css').insert(0, '/* from alice */\n');
  await wait(300);
  assert.ok(b.doc.getMap('files').get('style.css').toString().startsWith('/* from alice */'));
  const read = await bob.get(`/api/projects/${project.id}`).expect(200);
  assert.ok(read.body.project.files.find((f) => f.name === 'style.css').content.startsWith('/* from alice */'));
  await bob.post(`/api/projects/${project.id}/files`).send({ name: 'new.js' }).expect(201);
  await wait(300);
  assert.ok(a.doc.getMap('files').has('new.js'));
  a.socket.close();
  b.socket.close();

  const outsider = await signUp('mallory');
  const socket = await open(outsider.cookie);
  assert.equal((await socket.emitWithAck('join', project.id)).error, 'No access');
  socket.close();
});

/** A fake Gemini that answers as each agent would. `coder` is a reply, or a function returning the next one. */
const team = (coder, seen = []) => async (url, options) => {
  const sent = JSON.parse(options.body);
  const system = sent.systemInstruction.parts[0].text;
  const role = /Planner agent/.test(system) ? 'planner' : /Reviewer agent/.test(system) ? 'reviewer' : /Tutor agent/.test(system) ? 'tutor' : 'coder';
  seen.push(role);
  const text = { planner: () => '{"goal":"Do it","steps":["one"]}', reviewer: () => '{"approved":true,"issues":[],"summary":"Looks right"}', tutor: () => 'Tutor note.', coder: () => (typeof coder === 'function' ? coder() : coder) }[role]();
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }));
};

test('AI: not configured, validation, answers, history, website', async () => {
  const body = { action: 'explain', code: 'let a = 1;', projectId: project.id };
  await alice.post('/api/ai').send(body).expect(503);
  await alice.post('/api/ai').send({ action: 'explain' }).expect(400);

  const originalFetch = globalThis.fetch;
  let reply = 'It declares a variable.';
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = JSON.parse(options.body);
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }));
  };
  config.ai.key = 'test-key';
  try {
    const res = await alice.post('/api/ai').send(body).expect(200);
    assert.equal(res.body.answer, reply);
    assert.ok(sent.contents[0].parts[0].text.includes('let a = 1;'));
    const history = await alice.get(`/api/ai/history/${project.id}`).expect(200);
    assert.equal(history.body.messages.length, 2);
    reply = '```json\n{"files":[{"name":"index.html","content":"<h1>x</h1>"}]}\n```';
    const site = await alice.post('/api/ai').send({ action: 'website', question: 'a page' }).expect(200);
    assert.equal(site.body.files[0].name, 'index.html');
    reply = 'sorry';
    await alice.post('/api/ai').send({ action: 'website', question: 'a page' }).expect(502);
  } finally {
    globalThis.fetch = originalFetch;
    config.ai.key = '';
  }
});

test('AI: edit answers become reviewable file changes', async () => {
  const originalFetch = globalThis.fetch;
  let reply = 'Made it red.\n<file name="style.css">\n\u0060\u0060\u0060css\np { color: red; }\n\u0060\u0060\u0060\n</file>\n<delete name="old.js"/>\n<delete name="ghost.js"/>';
  const seen = [];
  globalThis.fetch = team(() => reply, seen);
  config.ai.key = 'test-key';
  try {
    const body = { action: 'edit', question: 'make it red', files: [{ name: 'old.js', content: 'a' }] };
    const res = await alice.post('/api/ai').send(body).expect(200);
    assert.equal(res.body.answer, 'Tutor note.');
    assert.deepEqual(res.body.changes, { files: [{ name: 'style.css', content: 'p { color: red; }\n' }], deletes: ['old.js'] });
    assert.deepEqual(seen, ['planner', 'coder', 'reviewer', 'tutor']);
    assert.deepEqual(res.body.agents.trace.map((t) => t.agent), ['planner', 'coder', 'tester', 'reviewer', 'tutor']);
    assert.equal(res.body.agents.approved, true);
    reply = 'Done.\n<file name="a.js">\nlet half';
    await alice.post('/api/ai').send(body).expect(502);
    await alice.post('/api/ai').send({ ...body, files: [{ name: 'big.js', content: 'x'.repeat(60_001) }] }).expect(400);
  } finally {
    globalThis.fetch = originalFetch;
    config.ai.key = '';
  }
});

test('AI: coder and reviewer loop until the code passes', async () => {
  const originalFetch = globalThis.fetch;
  const drafts = [
    '<file name="a.js">\nlet = ;\n</file>', // fails the tester
    '<file name="a.js">\nconst a = 1;\n</file>', // passes the tester, fails the reviewer
    '<file name="a.js">\nconst a = 2;\n</file>', // approved
  ];
  const seen = [];
  let verdicts = 0;
  const fake = team(() => drafts.shift(), seen);
  globalThis.fetch = async (url, options) => {
    const system = JSON.parse(options.body).systemInstruction.parts[0].text;
    if (/Reviewer agent/.test(system) && verdicts++ === 0) {
      seen.push('reviewer');
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"approved":false,"issues":["a should be 2"],"summary":"no"}' }] } }] }));
    }
    return fake(url, options);
  };
  config.ai.key = 'test-key';
  try {
    const res = await alice.post('/api/ai').send({ action: 'edit', question: 'set a', files: [{ name: 'a.js', content: 'const a = 0;' }] }).expect(200);
    assert.deepEqual(res.body.changes.files, [{ name: 'a.js', content: 'const a = 2;\n' }]);
    assert.deepEqual(seen, ['planner', 'coder', 'coder', 'reviewer', 'coder', 'reviewer', 'tutor']);
    const [tester1, tester2] = res.body.agents.trace.filter((t) => t.agent === 'tester');
    assert.equal(tester1.status, 'issues');
    assert.match(tester1.note, /syntax error/);
    assert.equal(tester2.status, 'ok');
    assert.equal(res.body.agents.rounds, 3);
    assert.equal(res.body.agents.approved, true);
  } finally {
    globalThis.fetch = originalFetch;
    config.ai.key = '';
  }
});

test('AI: an agent falls back to other keys, then to OpenRouter', async () => {
  const originalFetch = globalThis.fetch;
  const hosts = [];
  const { keys, openrouter } = config.ai.agents;
  Object.assign(keys, { planner: 'plan-key', coder: 'code-key', reviewer: 'review-key', tutor: 'tutor-key' });
  Object.assign(openrouter, { key: 'or-key', model: 'free', baseUrl: 'https://openrouter.ai/api/v1' });
  const used = [];
  globalThis.fetch = async (url, options) => {
    hosts.push(new URL(url).host);
    const key = options.headers['x-goog-api-key'];
    used.push(key ?? 'openrouter');
    // Every Gemini key is rate limited except none: only OpenRouter answers.
    if (key) return new Response('quota', { status: 429 });
    return new Response(JSON.stringify({ choices: [{ message: { content: 'from openrouter' } }] }));
  };
  try {
    const res = await alice.post('/api/ai').send({ action: 'edit', question: 'x', files: [{ name: 'a.js', content: 'a' }] }).expect(200);
    assert.equal(res.body.answer, 'from openrouter');
    // The coder is the first agent to need a key after the planner failed over.
    assert.ok(used.includes('openrouter'));
    assert.equal(used.find((k) => k !== 'openrouter'), 'plan-key', 'the planner tries its own key first');
    assert.ok(['plan-key', 'code-key', 'review-key', 'tutor-key'].every((k) => used.includes(k)), 'all four Gemini keys were tried');
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(keys, { planner: '', coder: '', reviewer: '', tutor: '' });
    Object.assign(openrouter, { key: '' });
  }
});

test('AI: unnamed file blocks are placed, and unusable answers are retried', async () => {
  const originalFetch = globalThis.fetch;
  const replies = [
    'Colours.\n<file language="html"> <!DOCTYPE html>\n<p>1</p> </file> <file language="css"> p { color: blue; } </file>',
    'Here:\n\u0060\u0060\u0060css\np {}\n\u0060\u0060\u0060', 'Done.\n<file name="main.css">\np {}\n</file>',
  ];
  globalThis.fetch = team(() => replies.shift());
  config.ai.key = 'test-key';
  try {
    const body = { action: 'edit', question: 'colour it', files: [{ name: 'index.html', content: 'a' }, { name: 'main.css', content: 'b' }] };
    const first = await alice.post('/api/ai').send(body).expect(200);
    assert.deepEqual(first.body.changes.files, [{ name: 'index.html', content: '<!DOCTYPE html>\n<p>1</p>\n' }, { name: 'main.css', content: 'p { color: blue; }\n' }]);
    const second = await alice.post('/api/ai').send(body).expect(200);
    assert.equal(second.body.changes.files[0].name, 'main.css');
    assert.equal(replies.length, 0);
  } finally {
    globalThis.fetch = originalFetch;
    config.ai.key = '';
  }
});

test('AI: short change blocks are applied, repeats are served from cache', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const reply = 'Blue.\n<change name="a.css">\n<old>\ncolor: black;\n</old>\n<new>\n  color: blue;\n</new>\n</change>';
  const fake = team(reply);
  globalThis.fetch = async (url, options) => {
    calls++;
    return fake(url, options);
  };
  config.ai.key = 'test-key';
  try {
    const files = [{ name: 'a.css', content: 'p {\n  color: black;\n}\n' }];
    const res = await alice.post('/api/ai').send({ action: 'edit', question: 'blue', files }).expect(200);
    assert.deepEqual(res.body.changes.files, [{ name: 'a.css', content: 'p {\n  color: blue;\n}\n' }]);
    calls = 0;
    const ask = { action: 'explain', code: 'let cached = true;' };
    globalThis.fetch = async () => {
      calls++;
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'ok' }] } }] }));
    };
    await alice.post('/api/ai').send(ask).expect(200);
    await alice.post('/api/ai').send(ask).expect(200);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    config.ai.key = '';
  }
});

test('AI: the backup answers when the main service fails', async () => {
  const originalFetch = globalThis.fetch;
  const asked = [];
  let backupWorks = true;
  globalThis.fetch = async (url) => {
    asked.push(new URL(url).host);
    if (url.includes('openrouter.ai') || !backupWorks) throw new TypeError('terminated');
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'from backup' }] } }] }));
  };
  Object.assign(config.ai, { provider: 'openai', key: 'main', model: 'm', baseUrl: 'https://openrouter.ai/api/v1' });
  config.ai.backup.key = 'spare';
  try {
    const body = { action: 'explain', code: 'let spare = 1;' };
    const res = await alice.post('/api/ai').send(body).expect(200);
    assert.equal(res.body.answer, 'from backup');
    assert.deepEqual(asked, ['openrouter.ai', 'generativelanguage.googleapis.com']);
    asked.length = 0;
    backupWorks = false;
    body.code = 'let other = 2;';
    config.ai.backup.model = 'one,two';
    await alice.post('/api/ai').send(body).expect(502);
    assert.equal(asked.length, 4, 'main, both backup models, then main again');
    backupWorks = false;
    await alice.post('/api/ai').send(body).expect(502);
  } finally {
    globalThis.fetch = originalFetch;
    Object.assign(config.ai, { provider: 'gemini', key: '', model: '', baseUrl: '' });
    Object.assign(config.ai.backup, { key: '', model: '' });
  }
});

test('learning, challenges and dashboard', async () => {
  await alice.post('/api/learn/lessons/html-structure/complete').expect(200);
  await alice.post('/api/learn/lessons/nope/complete').expect(404);
  const list = (await alice.get('/api/learn/challenges').expect(200)).body.challenges;
  assert.equal(list.length, builtIn.length);
  await alice.post('/api/learn/challenges/reverse-string/submit').send({ code: 'x', results: [true] }).expect(400);
  const res = await alice.post('/api/learn/challenges/reverse-string/submit').send({ code: 'x', results: [true, true, true] }).expect(200);
  assert.equal(res.body.passed, true);
  const dash = (await alice.get('/api/dashboard').expect(200)).body;
  assert.equal(dash.stats.challenges, 1);
  assert.equal(dash.days.length, 14);
  assert.ok(dash.badges.find((b) => b.name === 'Publisher').earned);
});

test('built-in challenges are stored exactly as written', async () => {
  const { Challenge } = await import('../src/models/index.js');
  for (const source of builtIn) {
    const stored = await Challenge.findOne({ slug: source.slug }).lean();
    assert.deepEqual(stored.tests.map((t) => [t.args, t.expected, t.check]), source.tests.map((t) => [t.args, t.expected, t.check]), source.slug);
  }
});

test('admin portal needs the admin password and can moderate', async () => {
  // A normal account is not enough, and neither is a wrong password.
  await alice.get('/api/admin/overview').expect(401);
  const root = client();
  await root.get('/api/admin/overview').expect(401);
  await root.post('/api/admin/login').send({ password: 'wrong' }).expect(401);
  assert.equal((await root.get('/api/admin/session').expect(200)).body.admin, false);
  await root.post('/api/admin/login').send({ password: 'admin123' }).expect(200);
  assert.equal((await root.get('/api/admin/session').expect(200)).body.admin, true);
  await root.get('/api/admin/overview').expect(200);
  const keys = (await root.get('/api/admin/ai-keys').expect(200)).body;
  assert.deepEqual(keys.agents.map((a) => a.role), ['planner', 'coder', 'reviewer', 'tutor']);
  assert.ok(keys.agents.every((a) => !a.key || a.key.length < 15), 'keys are masked');
  await root.post('/api/admin/logout').expect(204);
  await root.get('/api/admin/overview').expect(401);
  await root.post('/api/admin/login').send({ password: 'admin123' }).expect(200);
  const reports = (await root.get('/api/admin/reports').expect(200)).body.reports;
  assert.equal(reports.length, 1);
  await root.patch(`/api/admin/reports/${reports[0].id}`).expect(200);
  await root.put('/api/admin/challenges/double-it').send({ title: 'Double it', difficulty: 'easy', kind: 'js', instructions: 'Return twice the number.', functionName: 'double', tests: [{ name: 'double(2)', args: [2], expected: 4 }] }).expect(200);
  await root.put('/api/admin/challenges/broken').send({ title: 'Broken', difficulty: 'easy', kind: 'js', instructions: 'Return nothing at all.', tests: [{ name: 'x' }] }).expect(400);
  await root.delete('/api/admin/challenges/double-it').expect(204);
  await root.patch(`/api/admin/users/${bob.user.id}`).send({ blocked: true }).expect(200);
  await bob.get('/api/projects').expect(401);
  await root.delete(`/api/admin/projects/${project.id}`).expect(204);
});

test('health analyzer and templates', () => {
  for (const template of templates.filter((t) => t.id !== 'blank')) {
    const result = analyze(templateFiles(template.id, 'Demo'));
    assert.equal(result.issues.filter((i) => i.level !== 'tip').length, 0, `${template.id}: ${JSON.stringify(result.issues)}`);
  }
  const bad = analyze([{ name: 'index.html', content: '<img src="a.png"><input><script src="x.js"></script>' }, { name: 'a.js', content: 'let = ;' }]);
  const titles = bad.issues.map((i) => i.title).join('|');
  for (const expected of ['alt text', 'label', 'Missing file "x.js"', 'Syntax error']) assert.ok(titles.includes(expected), expected);
  assert.ok(bad.score < 60);
});

test('review finds design, validation and bug problems without AI', () => {
  const { issues } = analyze([
    { name: 'index.html', content: '<!DOCTYPE html><html lang="en"><head><title>x</title><meta name="viewport" content="a"></head><body><h1>x</h1><a href="#">click here</a></body></html>' },
    { name: 'style.css', content: 'body { background: white; } button { background: #fefefe; color: #ccc; }' },
    { name: 'script.js', content: "const b = document.getElementById('missing'); b.value;" },
  ]);
  const found = issues.map((i) => i.category);
  for (const wanted of ['Colour', 'Navigation', 'Bugs', 'Naming', 'Validation']) assert.ok(found.includes(wanted), wanted);
});

test('tester agent finds broken code without a model', async () => {
  const { testFiles, readJson } = await import('../src/services/agents.js');
  const files = [
    { name: 'index.html', content: '<div><script src="missing.js"></script><link rel="stylesheet" href="style.css">' },
    { name: 'style.css', content: 'p { color: red;' },
    { name: 'app.js', content: 'let = ;' },
    { name: 'ok.js', content: 'const a = () => 1;' },
    { name: '../evil.js', content: 'x' },
  ];
  const issues = testFiles(files, new Set(files.map((f) => f.name)));
  for (const expected of [/missing\.js/, /1 <div> opened but 0 closed/, /CSS has 1/, /app\.js: JavaScript syntax error/, /not a valid file name/]) assert.ok(issues.some((i) => expected.test(i)), String(expected));
  assert.ok(!issues.some((i) => i.includes('ok.js')));
  assert.ok(!issues.some((i) => i.includes('style.css" points')));
  assert.deepEqual(readJson('Sure!\n```json\n{"approved":true}\n```'), { approved: true });
  assert.equal(readJson('no json here'), null);
});
