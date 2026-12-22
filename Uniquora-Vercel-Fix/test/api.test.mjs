import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDatabase } from '../src/db.mjs';
import { createApp } from '../src/app.mjs';
import { hashPassword, verifyPassword } from '../src/security.mjs';

test('password hashes use a salt and verify correctly', async () => {
  const a = await hashPassword('a long test password');
  const b = await hashPassword('a long test password');
  assert.notEqual(a, b);
  assert.equal(await verifyPassword('a long test password', a), true);
  assert.equal(await verifyPassword('wrong password', a), false);
});

test('discovery, accounts, tracking, review and teams', async (t) => {
  const db = await openDatabase(':memory:');
  const server = createApp(db);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => { server.closeAllConnections(); server.close(); db.close(); });
  async function api(path, body, cookie, origin) {
    const res = await fetch(base + '/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(cookie ? { Cookie: cookie } : {}), ...(origin ? { Origin: origin } : {})
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) })
    });
    return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie')?.split(';')[0] };
  }
  const home = await fetch(base);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /OpportunityHub/);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await fetch(base + '/src/security.mjs')).status, 404);
  const initial = await api('bootstrap');
  assert.ok(initial.data.opportunities.length >= 50);
  assert.ok(initial.data.opportunities.every(r => r.demo === 1 && r.verified === 0 && !r.url));
  assert.equal((await api('saved', { id: 'demo-1', saved: true })).status, 401);
  assert.equal((await api('auth/signup', { name: 'Test', email: 'bad', password: 'short' })).status, 400);
  assert.equal((await api('auth/signup', { name: 'Test', email: 'a@example.org', password: 'a long test password' }, null, 'https://evil.example')).status, 403);
  const signup = await api('auth/signup', { name: 'Test User', email: 'user@example.org', password: 'a long test password' });
  assert.equal(signup.status, 200);
  assert.match(signup.cookie, /^hub_session=/);
  const cookie = signup.cookie;
  assert.equal((await api('auth/signup', { name: 'Again', email: 'user@example.org', password: 'a long test password' })).status, 409);
  assert.equal((await api('auth/login', { email: 'user@example.org', password: 'wrong password' })).status, 401);
  assert.equal((await api('profile', { name: 'Test User', branch: 'Mechanical', graduation: '2027', interests: 'Robotics, CAD' }, cookie)).status, 200);
  assert.equal((await api('saved', { id: 'demo-1', saved: true }, cookie)).status, 200);
  assert.equal((await api('applications', { id: 'demo-1', stage: 'Applied', notes: 'Reference 123', reminder: true }, cookie)).status, 200);
  assert.equal((await api('applications', { id: 'demo-1', stage: 'Invented' }, cookie)).status, 400);
  let state = (await api('bootstrap', undefined, cookie)).data;
  assert.deepEqual(state.saved, ['demo-1']);
  assert.equal(state.applications[0].stage, 'Applied');
  assert.equal(state.user.branch, 'Mechanical');
  assert.equal(state.user.passwordHash, undefined);
  assert.equal((await api('review', { id: 'demo-1', action: 'approve' }, cookie)).status, 403);
  const listing = {
    title: 'Real submission', organization: 'Example organization', category: 'Competitions',
    domain: 'Robotics', location: 'Bengaluru', country: 'India', format: 'Online',
    deadline: '2099-12-31', fee: 0, reward: '', education: 'Undergraduate',
    teamSize: 'Individual', description: 'A source-backed submission for review.',
    funding: 'Not specified', url: 'https://example.org/event'
  };
  assert.equal((await api('opportunities', { ...listing, url: 'javascript:alert(1)' }, cookie)).status, 400);
  assert.equal((await api('opportunities', listing, cookie)).status, 200);
  assert.equal((await api('opportunities', listing, cookie)).status, 409);
  state = (await api('bootstrap', undefined, cookie)).data;
  assert.equal(state.listings[0].status, 'pending');
  assert.equal(state.opportunities.some(r => r.title === listing.title), false);
  await db.prepare("UPDATE users SET role='admin' WHERE email=?").run('user@example.org');
  const queue = (await api('bootstrap', undefined, cookie)).data.review;
  assert.equal(queue.length, 1);
  assert.equal((await api('review', { id: queue[0].id, action: 'approve', verified: true }, cookie)).status, 200);
  state = (await api('bootstrap', undefined, cookie)).data;
  assert.equal(state.opportunities.find(r => r.id === queue[0].id).verified, 1);
  assert.equal((await api('opportunities/update', { ...listing, id: queue[0].id, title: 'Revised submission' }, cookie)).status, 200);
  state = (await api('bootstrap', undefined, cookie)).data;
  assert.equal(state.opportunities.some(r => r.id === queue[0].id), false);
  assert.equal(state.review.find(r => r.id === queue[0].id).verified, 0);
  assert.equal((await api('review', { id: queue[0].id, action: 'approve' }, cookie)).status, 200);
  assert.equal((await api('import', { rows: [{ ...listing, title: 'Imported' }, { ...listing, title: 'Imported' }] }, cookie)).status, 409);
  assert.equal((await db.prepare("SELECT count(*) AS n FROM opportunities WHERE title='Imported'").get()).n, 0);
  assert.equal((await api('import', { rows: [{ ...listing, title: 'Imported' }] }, cookie)).status, 200);
  assert.equal((await api('teams', { name: 'Design team', description: 'Looking for collaborators', opportunityId: 'demo-1' }, cookie)).status, 200);
  const team = (await api('bootstrap', undefined, cookie)).data.teams[0];
  const second = await api('auth/signup', { name: 'Second User', email: 'second@example.org', password: 'a long test password' });
  assert.equal((await api('opportunities/update', { ...listing, id: queue[0].id }, second.cookie)).status, 404);
  assert.equal((await api('feeds/add', { label: 'Unauthorized', url: 'https://example.org/feed' }, second.cookie)).status, 403);
  assert.equal((await api('teams/request', { id: team.id }, second.cookie)).status, 200);
  assert.equal((await api('teams/decision', { id: team.id, userId: state.user.id, accept: true }, second.cookie)).status, 403);
  const req = (await api('bootstrap', undefined, cookie)).data.teams[0].requests[0];
  assert.equal((await api('teams/decision', { id: team.id, userId: req.userId, accept: true }, cookie)).status, 200);
  assert.equal((await api('bootstrap', undefined, second.cookie)).data.teams[0].members.length, 2);
  assert.equal((await api('admin/clear-samples', {}, cookie)).status, 200);
  assert.equal((await api('bootstrap', undefined, cookie)).data.opportunities.some(r => r.demo), false);
  assert.equal((await api('auth/logout', {}, cookie)).status, 200);
  assert.equal((await api('bootstrap', undefined, cookie)).data.user, null);
  const login = await api('auth/login', { email: 'user@example.org', password: 'a long test password' });
  assert.equal(login.status, 200);
});
