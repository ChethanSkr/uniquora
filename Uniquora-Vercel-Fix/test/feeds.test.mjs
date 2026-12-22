import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../src/db.mjs';
import { buildFeedService } from '../src/app.mjs';
import { allowedFeedUrl } from '../src/feeds.mjs';

test('authorized feed imports, deduplicates and requeues changed listings', async () => {
  const db = await openDatabase(':memory:', false);
  await db.prepare("INSERT INTO users (id,email,name,passwordHash,role,createdAt) VALUES (?,?,?,?,?,?)")
    .run('admin', 'admin@example.org', 'Admin', 'unused', 'admin', '2026-01-01');
  const entry = {
    id: 'stable-id', title: 'Example event', organization: 'Example org', category: 'Workshops',
    domain: 'Robotics', location: 'Online', country: 'India', format: 'Online',
    deadline: '2099-12-31', fee: 0, education: 'Undergraduate', description: 'Example description',
    url: 'https://example.org/event'
  };
  let content = { opportunities: [entry] };
  const service = buildFeedService(db, {
    allowedHosts: ['feeds.example.org'], fetchFeed: async () => content
  });
  assert.throws(() => allowedFeedUrl('http://feeds.example.org/data', ['feeds.example.org']));
  assert.throws(() => allowedFeedUrl('https://127.0.0.1/data', ['127.0.0.1']));
  await assert.rejects(() => service.add('Bad', 'https://other.example.org/data', 'admin'));
  const id = await service.add('Example source', 'https://feeds.example.org/data', 'admin');
  assert.deepEqual(await service.run(id), { imported: 1, updated: 0, skipped: 0 });
  await db.batch(["UPDATE opportunities SET status='published',verified=1"]);
  assert.deepEqual(await service.run(id), { imported: 0, updated: 0, skipped: 0 });
  content = { opportunities: [{ ...entry, title: 'Updated event' }, { title: 'Invalid' }] };
  assert.deepEqual(await service.run(id), { imported: 0, updated: 1, skipped: 1 });
  const row = await db.prepare('SELECT * FROM opportunities').get();
  assert.equal(row.title, 'Updated event');
  assert.equal(row.status, 'pending');
  assert.equal(row.verified, 0);
  assert.match((await service.list())[0].lastError, /skipped/);
  assert.equal(await service.remove(id), 1);
  assert.equal((await db.prepare('SELECT count(*) AS n FROM opportunities').get()).n, 1);
  db.close();
});
