import { before, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Roadmap from '../models/Roadmap.js';
import Progress from '../models/Progress.js';

const dbName = 'skillpath_test_' + randomUUID().replaceAll('-', '');
const uri = 'mongodb://127.0.0.1:27019/' + dbName;
const password = 'Practice-account-123';
const client = 'http://localhost:5173';
let server, directory, base, learner, cookie, adminCookie;
let output = '';

async function request(path, { method = 'GET', body, session } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (session) headers.Cookie = session;
  const response = await fetch(base + path, {
    method, headers, body: JSON.stringify(body), signal: AbortSignal.timeout(10000)
  });
  const payload = await response.text();
  return { status: response.status, body: payload ? JSON.parse(payload) : null, headers: response.headers };
}
async function expectStatus(path, options, expected = 200) {
  const result = await request(path, options);
  assert.equal(result.status, expected, (options?.method ?? 'GET') + ' ' + path.split('/').slice(0, 3).join('/') + ' returned ' + result.status);
  return result;
}
const post = (path, body, session, status) => expectStatus(path, { method: 'POST', body, session }, status);
const get = (path, session = cookie) => expectStatus(path, { session });
async function seedAccount(email, role = 'user') {
  return User.create({ name: 'QA Learner', email, password, role, emailVerified: true });
}
async function signIn(email) {
  const result = await post('/auth/login', { email, password });
  const header = result.headers.get('set-cookie');
  assert.ok(header?.startsWith('jwt=') && header.includes('HttpOnly'), 'Expected an HTTP-only session cookie');
  return header.split(';')[0];
}
async function emailLink(route, start) {
  for (let i = 0; i < 100; i++) {
    const url = output.slice(start).match(/http:\/\/[^\s]+/g)?.find(value => new URL(value).pathname.startsWith('/' + route + '/'));
    if (url) {
      const link = new URL(url);
      assert.equal(link.origin, client);
      return link.pathname;
    }
    await pause(50);
  }
  assert.fail('Development email did not include the expected ' + route + ' link');
}
before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  directory = await mkdtemp(join(tmpdir(), 'skillpath-qa-'));
  server = fork(new URL('./local-server.mjs', import.meta.url), [], {
    cwd: directory, silent: true, execArgv: [],
    env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'development', MONGO_URI: uri,
           JWT_SECRET: randomUUID(), CLIENT_URL: client }
  });
  server.stdout.on('data', chunk => { output += chunk.toString(); });
  server.stderr.resume();
  const [message] = await Promise.race([
    once(server, 'message', { signal: AbortSignal.timeout(10000) }),
    once(server, 'exit').then(([code]) => { throw new Error('Local API exited with code ' + code); })
  ]);
  base = 'http://127.0.0.1:' + message.port + '/api';
  learner = await seedAccount('learner@example.test');
  await seedAccount('admin@example.test', 'admin');
  cookie = await signIn(learner.email);
  adminCookie = await signIn('admin@example.test');
});
after(async () => {
  try {
    if (server && server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, 'exit');
      server.kill();
      await stopped;
    }
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
      await mongoose.connection.dropDatabase();
    }
  } finally {
    await mongoose.disconnect();
    if (directory) await rm(directory, { recursive: true, force: true });
  }
});

async function roadmap() {
  const record = await Roadmap.create({
    user: learner._id, goal: 'Web development', level: 'beginner',
    steps: [1, 2, 3, 4].map(stepNumber => ({ stepNumber, title: 'Topic ' + stepNumber, description: 'Practice', duration: '1 day' }))
  });
  await Progress.create({ user: learner._id, roadmap: record._id });
  return record.id;
}
const mark = (id, stepNumber, completed = true) => expectStatus('/progress/step', {
  method: 'PUT', session: cookie, body: { roadmapId: id, stepNumber, completed }
});
const progress = async id => (await get('/progress/' + id)).body.progress;

test('API-01 | Health responds', async () => {
  assert.equal((await expectStatus('/health', {})).body.status, 'ok');
});
test('AUTH-01 | An anonymous visitor is asked to sign in', async () => {
  await expectStatus('/auth/me', {}, 401);
});
test('AUTH-02 | Registration, email verification and sign-in', async () => {
  const email = 'new@example.test';
  const start = output.length;
  await post('/auth/register', { name: 'New Learner', email, password }, undefined, 201);
  await post('/auth/login', { email, password }, undefined, 403);
  const link = await emailLink('verify-email', start);
  await post('/auth' + link, {});
  const session = await signIn(email);
  assert.equal((await get('/auth/me', session)).body.user.email, email);
});
test('AUTH-03 | A password reset replaces the old password', async () => {
  const email = 'reset@example.test';
  await seedAccount(email);
  const start = output.length;
  await post('/auth/forgot-password', { email });
  const link = await emailLink('reset-password', start);
  const replacement = 'Replacement-example-456';
  await post('/auth' + link, { password: replacement });
  await post('/auth/login', { email, password }, undefined, 401);
  const result = await post('/auth/login', { email, password: replacement });
  assert.equal(result.body.user.email, email);
  assert.ok(result.headers.get('set-cookie')?.startsWith('jwt='));
});
test('AUTH-04 | Logout instructs the browser to clear its cookie', async () => {
  const result = await post('/auth/logout', {}, cookie);
  const clearance = result.headers.get('set-cookie');
  assert.match(clearance, /^jwt=;/);
  assert.ok(/max-age=0/i.test(clearance) || Date.parse(clearance.match(/expires=([^;]+)/i)?.[1]) < Date.now());
});
test('GOAL-01 | Goal creation links its roadmap and initial progress', async () => {
  const result = await post('/profiles', { learningGoal: 'Web development', currentLevel: 'beginner', weeklyHours: 5 }, cookie, 201);
  const { profile, roadmap, progress: initial } = result.body;
  assert.equal(roadmap.profile, profile._id);
  assert.ok(roadmap.steps.length > 0);
  assert.equal(initial.roadmap, roadmap._id);
  assert.equal((await progress(roadmap._id)).percentComplete, 0);
  assert.ok((await get('/profiles')).body.profiles.some(item => item._id === profile._id));
});
test('PROG-01 | Completion, repeated completion and undo persist', async () => {
  const id = await roadmap();
  await mark(id, 1);
  await mark(id, 1);
  const first = await progress(id);
  assert.deepEqual(first.completedSteps, [1]);
  assert.equal(first.percentComplete, 25);
  await mark(id, 1, false);
  const undone = await progress(id);
  assert.deepEqual(undone.completedSteps, []);
  assert.equal(undone.percentComplete, 0);
});
test('PROG-02 | Each goal keeps its own progress', async () => {
  const a = await roadmap(), b = await roadmap();
  await mark(a, 2);
  assert.deepEqual((await progress(a)).completedSteps, [2]);
  assert.deepEqual((await progress(b)).completedSteps, []);
});
test('PROG-03 | SP-010 | Two simultaneous completions persist at 50 percent', async () => {
  for (let attempt = 0; attempt < 8; attempt++) {
    const id = await roadmap();
    await Promise.all([mark(id, 1), mark(id, 2)]);
    const saved = await progress(id);
    assert.deepEqual(saved.completedSteps.sort(), [1, 2]);
    assert.equal(saved.percentComplete, 50);
  }
});
test('PROG-04 | SP-015 | First completion starts a one-day streak', async () => {
  const id = await roadmap();
  await mark(id, 1);
  assert.equal((await progress(id)).streak, 1);
});
test('CHAT-01 | A conversation preserves the message and reply', async () => {
  const message = 'How should I practice CSS?';
  const { sessionId, reply } = (await post('/chat', { message }, cookie)).body;
  assert.ok(reply?.trim());
  const { session } = (await get('/chat/history/' + sessionId)).body;
  assert.deepEqual(session.messages.slice(-2).map(m => [m.role, m.content]), [['user', message], ['assistant', reply]]);
  assert.ok((await get('/chat/history')).body.sessions.some(s => s.sessionId === sessionId));
});
test('PROJ-01 | A saved project appears in the learner’s list', async () => {
  const idea = { title: 'Practice timer', description: 'A timer for focused study', difficulty: 'beginner' };
  const { project } = (await post('/projects/save', idea, cookie, 201)).body;
  assert.ok((await get('/projects/saved')).body.projects.some(p => p._id === project._id && p.title === idea.title));
});
test('PROJ-02 | SP-031 | Saving the same idea twice produces one bookmark', async () => {
  const idea = { title: 'QA flashcards', description: 'Practice vocabulary' };
  await post('/projects/save', idea, cookie, 201);
  const second = await request('/projects/save', { method: 'POST', body: idea, session: cookie });
  assert.ok([200, 201, 204, 409].includes(second.status));
  assert.equal((await get('/projects/saved')).body.projects.filter(p => p.title === idea.title).length, 1);
});
test('ADMIN-01 | Only the admin fixture can read admin statistics', async () => {
  await expectStatus('/admin/stats', { session: cookie }, 403);
  assert.ok((await get('/admin/stats', adminCookie)).body.stats.totalUsers >= 2);
});
const addResource = async title => (await post('/admin/resources', {
  title, url: 'https://developer.mozilla.org/', type: 'documentation', topic: 'Web', description: 'Original note'
}, adminCookie, 201)).body.resource;
test('RES-01 | Admin edits and removes a resource and learners see the changes', async () => {
  const item = await addResource('QA Web guide');
  const path = '/admin/resources/' + item._id;
  await expectStatus(path, { method: 'PUT', session: adminCookie, body: { title: 'QA Updated Guide' } });
  const query = '/resources?type=documentation&search=Updated';
  assert.ok((await get(query)).body.resources.some(r => r._id === item._id && r.title === 'QA Updated Guide'));
  assert.ok(!(await get('/resources?type=video')).body.resources.some(r => r._id === item._id));
  await expectStatus(path, { method: 'DELETE', session: adminCookie });
  assert.ok(!(await get(query)).body.resources.some(r => r._id === item._id));
});
test('RES-02 | SP-037 | Clearing a resource description persists', async () => {
  const item = await addResource('Editable QA description');
  await expectStatus('/admin/resources/' + item._id, { method: 'PUT', session: adminCookie, body: { description: '' } });
  const saved = (await get('/resources')).body.resources.find(r => r._id === item._id);
  assert.ok(saved);
  assert.equal(saved.description ?? '', '');
});
