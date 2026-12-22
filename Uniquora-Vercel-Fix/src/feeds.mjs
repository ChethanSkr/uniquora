import { randomUUID, createHash } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import https from 'node:https';

const blocked = new BlockList();
for (const [address, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
]) blocked.addSubnet(address, bits, 'ipv4');

export function allowedFeedUrl(value, allowedHosts) {
  let url;
  try { url = new URL(value); } catch { throw Error('Enter a valid HTTPS feed URL.'); }
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') ||
      isIP(url.hostname) || url.hostname.startsWith('[') || !allowedHosts.includes(url.hostname.toLowerCase())) {
    throw Error('The feed must use HTTPS on a host listed in FEED_ALLOWED_HOSTS.');
  }
  url.hash = '';
  return url;
}

// Only configured public IPv4 hosts are contacted. Pin the resolved address to
// prevent DNS rebinding, and reject redirects to keep the host restriction intact.
export async function fetchPublicFeed(url, allowedHosts) {
  const target = allowedFeedUrl(url, allowedHosts);
  const addresses = await lookup(target.hostname, { all: true, family: 4 });
  if (!addresses.length || addresses.some(x => blocked.check(x.address, 'ipv4'))) throw Error('Feed host must resolve to a public IPv4 address.');
  const address = addresses[0].address;
  return new Promise((resolve, reject) => {
    const req = https.get(target, {
      family: 4, autoSelectFamily: false,
      lookup: (_host, _options, callback) => callback(null, address, 4),
      headers: { Accept: 'application/json', 'User-Agent': 'OpportunityHub/1.0' }
    }, res => {
      if (res.statusCode !== 200) { res.resume(); reject(Error('Feed returned HTTP ' + res.statusCode + '.')); return; }
      let size = 0;
      const chunks = [];
      res.on('data', chunk => {
        size += chunk.length;
        if (size > 1048576) req.destroy(Error('Feed exceeds 1 MB.'));
        else chunks.push(chunk);
      });
      res.on('error', reject);
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
        catch { reject(Error('Feed must contain valid JSON.')); }
      });
    });
    const timer = setTimeout(() => req.destroy(Error('Feed request timed out.')), 15000);
    req.on('close', () => clearTimeout(timer));
    req.on('error', reject);
  });
}

export function createFeedService(db, { prepareOpportunity, insertOpportunity, updateOpportunity,
  allowedHosts = (process.env.FEED_ALLOWED_HOSTS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean),
  fetchFeed = fetchPublicFeed } = {}) {
  const running = new Set();
  async function list() { return await db.prepare('SELECT * FROM feeds ORDER BY label').all(); }
  async function add(label, url, ownerId) {
    const name = typeof label === 'string' ? label.trim().slice(0, 100) : '';
    if (!name) throw Error('Feed name is required.');
    if (typeof url !== 'string' || url.length > 1000) throw Error('Enter a valid feed URL.');
    const target = allowedFeedUrl(url, allowedHosts).href;
    if (await db.prepare('SELECT 1 FROM feeds WHERE url=?').get(target)) throw Error('This feed already exists.');
    const id = randomUUID();
    await db.prepare('INSERT INTO feeds (id,label,url,ownerId) VALUES (?,?,?,?)').run(id, name, target, ownerId);
    return id;
  }
  async function remove(id) {
    if (running.has(id)) throw Error('Wait for the feed to finish.');
    return (await db.prepare('DELETE FROM feeds WHERE id=?').run(id)).changes;
  }
  async function run(id) {
    const feed = await db.prepare('SELECT * FROM feeds WHERE id=?').get(id);
    if (!feed) throw Error('Feed not found.');
    if (running.has(id)) throw Error('Feed is already running.');
    running.add(id);
    const result = { imported: 0, updated: 0, skipped: 0 };
    try {
      const data = await fetchFeed(feed.url, allowedHosts);
      const rows = Array.isArray(data) ? data : data?.opportunities;
      if (!Array.isArray(rows) || rows.length > 100) throw Error('Feed must contain an array of at most 100 opportunities.');
      for (const row of rows) {
        try {
          if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Invalid row.');
          const key = String(row.id || row.url || '').slice(0, 1000);
          if (!key) throw Error('A stable id or application URL is required.');
          const record = prepareOpportunity(row, { id: feed.ownerId });
          const { id: _id, ownerId: _owner, createdAt: _created, ...content } = record;
          const fingerprint = createHash('sha256').update(JSON.stringify(content)).digest('hex');
          const previous = await db.prepare('SELECT * FROM feed_items WHERE feedId=? AND externalKey=?').get(id, key);
          if (previous?.fingerprint === fingerprint) continue;
          if (previous) {
            await db.batch([
              updateOpportunity(previous.opportunityId, record),
              { sql: 'UPDATE feed_items SET fingerprint=? WHERE feedId=? AND externalKey=?', args: [fingerprint, id, key] }
            ]);
          } else {
            await db.batch([
              insertOpportunity(record),
              { sql: 'INSERT INTO feed_items VALUES (?,?,?,?)', args: [id, key, record.id, fingerprint] }
            ]);
          }
          if (previous) result.updated++; else result.imported++;
        } catch { result.skipped++; }
      }
      const warning = result.skipped ? result.skipped + ' invalid or duplicate rows skipped.' : '';
      await db.prepare('UPDATE feeds SET lastCheckedAt=?,lastError=? WHERE id=?').run(new Date().toISOString(), warning, id);
      return result;
    } catch (error) {
      await db.prepare('UPDATE feeds SET lastCheckedAt=?,lastError=? WHERE id=?')
        .run(new Date().toISOString(), String(error.message).slice(0, 300), id);
      throw error;
    } finally { running.delete(id); }
  }
  async function runDue() {
    for (const feed of await list()) {
      if (!feed.lastCheckedAt || Date.now() - Date.parse(feed.lastCheckedAt) >= 6 * 3600000) {
        try { await run(feed.id); } catch { /* Status is recorded on the feed. */ }
      }
    }
  }
  return { list, add, remove, run, runDue, configured: allowedHosts.length > 0 };
}
