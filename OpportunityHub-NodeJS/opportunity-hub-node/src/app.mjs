import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { categories } from './seed.mjs';
import { createFeedService } from './feeds.mjs';
import { hashPassword, verifyPassword, currentUser, createSession, sessionCookie, endSession, validEmail } from './security.mjs';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const stages = ['Planned', 'Applied', 'Shortlisted', 'Selected', 'Rejected', 'Completed'];
const formats = ['Online', 'Offline', 'Hybrid'];
const fundingTypes = ['Not specified', 'Fully funded', 'Partially funded', 'Unfunded'];
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const fail = (status, message) => { throw new HttpError(status, message); };
const clean = (v, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const required = (v, label, max = 200) => { const s = clean(v, max); if (!s) fail(400, label + ' is required.'); return s; };
const today = () => new Date().toISOString().slice(0, 10);
const validDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
function safeUrl(s) {
  try { const u = new URL(s); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password; }
  catch { return false; }
}
function json(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  if (!(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) fail(415, 'Use application/json.');
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (Buffer.byteLength(data) > 262144) fail(413, 'Request is too large.');
  }
  try { const value = JSON.parse(data || '{}'); if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(); return value; }
  catch { fail(400, 'Invalid JSON.'); }
}
function getOpportunity(db, id) {
  return db.prepare("SELECT * FROM opportunities WHERE id=? AND status='published'").get(clean(id, 100));
}
function requireUser(user) { if (!user) fail(401, 'Please sign in to continue.'); }
function requireAdmin(user) { requireUser(user); if (user.role !== 'admin') fail(403, 'Administrator access required.'); }

function prepareOpportunity(body, user) {
  const title = required(body.title, 'Title', 120);
  const organization = required(body.organization, 'Organization', 120);
  const category = clean(body.category, 60);
  if (!categories.includes(category)) fail(400, 'Choose a category.');
  const format = clean(body.format, 20);
  if (!formats.includes(format)) fail(400, 'Choose a format.');
  const deadline = clean(body.deadline, 10);
  if (!validDate(deadline) || deadline < today()) fail(400, 'Enter a valid current or future deadline.');
  const fee = Number(body.fee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 10000000) fail(400, 'Enter a valid fee in INR.');
  const officialUrl = required(body.url, 'Official application URL', 1000);
  if (!safeUrl(officialUrl)) fail(400, 'Enter a valid http or https application URL.');
  return {
    id: randomUUID(), title, organization, category, format, deadline, fee,
    domain: required(body.domain, 'Domain', 80), location: required(body.location, 'Location', 100),
    country: required(body.country, 'Country', 80), reward: clean(body.reward, 100),
    education: required(body.education, 'Eligibility', 100), teamSize: clean(body.teamSize, 80),
    description: required(body.description, 'Description', 4000),
    funding: fundingTypes.includes(body.funding) ? body.funding : 'Not specified', url: officialUrl,
    ownerId: user.id, createdAt: new Date().toISOString()
  };
}
function insertOpportunity(db, record) {
  const duplicate = db.prepare('SELECT id FROM opportunities WHERE url=? AND lower(title)=lower(?)').get(record.url, record.title);
  if (duplicate) fail(409, 'A listing with this title and source already exists.');

  db.prepare(`INSERT INTO opportunities
          (id,title,organization,category,domain,location,country,format,deadline,fee,reward,education,teamSize,description,funding,url,ownerId,createdAt)
          VALUES (@id,@title,@organization,@category,@domain,@location,@country,@format,@deadline,@fee,@reward,@education,@teamSize,@description,@funding,@url,@ownerId,@createdAt)`).run(record);
}

function updateOpportunity(db, id, record) {
  const duplicate = db.prepare('SELECT id FROM opportunities WHERE url=? AND lower(title)=lower(?) AND id<>?')
    .get(record.url, record.title, id);
  if (duplicate) fail(409, 'A listing with this title and source already exists.');
  db.prepare(`UPDATE opportunities SET title=@title,organization=@organization,category=@category,
    domain=@domain,location=@location,country=@country,format=@format,deadline=@deadline,fee=@fee,
    reward=@reward,education=@education,teamSize=@teamSize,description=@description,funding=@funding,
    url=@url,status='pending',verified=0,verifiedAt='' WHERE id=@id`)
    .run({ title: record.title, organization: record.organization, category: record.category, domain: record.domain,
      location: record.location, country: record.country, format: record.format, deadline: record.deadline,
      fee: record.fee, reward: record.reward, education: record.education, teamSize: record.teamSize,
      description: record.description, funding: record.funding, url: record.url, id });
}
export function buildFeedService(db, options = {}) {
  return createFeedService(db, { prepareOpportunity, insertOpportunity, updateOpportunity, ...options });
}

function bootstrap(db, user, feeds) {
  const opportunities = db.prepare("SELECT * FROM opportunities WHERE status='published' ORDER BY createdAt DESC, title").all();
  if (!user) return { opportunities, user: null, saved: [], applications: [], teams: [], listings: [], review: [] };
  const saved = db.prepare('SELECT opportunityId FROM saved WHERE userId=?').all(user.id).map(r => r.opportunityId);
  const applications = db.prepare('SELECT opportunityId,stage,notes,reminder,updatedAt FROM applications WHERE userId=?').all(user.id);
  const teams = db.prepare(`SELECT t.*,u.name AS ownerName FROM teams t JOIN users u ON u.id=t.ownerId ORDER BY t.createdAt DESC`).all().map(t => {
    const members = db.prepare('SELECT u.id,u.name FROM team_members m JOIN users u ON u.id=m.userId WHERE m.teamId=?').all(t.id);
    const myRequest = db.prepare('SELECT status FROM team_requests WHERE teamId=? AND userId=?').get(t.id, user.id)?.status || '';
    const requests = t.ownerId === user.id
      ? db.prepare("SELECT r.userId,u.name FROM team_requests r JOIN users u ON u.id=r.userId WHERE r.teamId=? AND r.status='pending'").all(t.id) : [];
    return { ...t, members, myRequest, requests };
  });
  const listings = db.prepare('SELECT * FROM opportunities WHERE ownerId=? ORDER BY createdAt DESC').all(user.id);
  const review = user.role === 'admin' ? db.prepare("SELECT * FROM opportunities WHERE status='pending' ORDER BY createdAt DESC").all() : [];
  return { opportunities, user, saved, applications, teams, listings, review,
    feeds: user.role === 'admin' ? feeds.list() : [], feedsConfigured: user.role === 'admin' && feeds.configured };
}

export function createApp(db, { feeds = buildFeedService(db) } = {}) {
  const attempts = new Map();
  function limitAuth(req) {
    const key = req.socket.remoteAddress || 'local';
    const now = Date.now();
    let bucket = attempts.get(key);
    if (!bucket || bucket.until < now) { bucket = { count: 0, until: now + 15 * 60000 }; attempts.set(key, bucket); }
    if (++bucket.count > 40) fail(429, 'Too many sign-in attempts. Try again in 15 minutes.');
    if (attempts.size > 10000) for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  }
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    try {
      const url = new URL(req.url, 'http://localhost');
      if (!url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.method !== 'HEAD') fail(405, 'Method not allowed.');
        const pathname = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
        const file = resolve(publicDir, '.' + pathname);
        if (!file.startsWith(resolve(publicDir) + sep) || !types[extname(file)]) fail(404, 'Not found.');
        let bytes;
        try { bytes = await readFile(file); } catch { fail(404, 'Not found.'); }
        res.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-cache' });
        return res.end(req.method === 'HEAD' ? undefined : bytes);
      }
      const user = currentUser(db, req);
      if (req.method === 'GET' && url.pathname === '/api/bootstrap') return json(res, 200, bootstrap(db, user, feeds));
      if (req.method !== 'POST') fail(405, 'Method not allowed.');
      // Browsers include Origin on these JSON mutations. Reject cross-origin requests.
      if (req.headers.origin) {
        let origin;
        try { origin = new URL(req.headers.origin); } catch { fail(403, 'Invalid origin.'); }
        if (origin.host !== req.headers.host) fail(403, 'Cross-origin request rejected.');
      }
      const body = await readJson(req);
      const route = url.pathname;
      if (route === '/api/auth/signup') {
        limitAuth(req);
        const name = required(body.name, 'Name', 80);
        const email = clean(body.email, 254).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!validEmail(email) || password.length < 10 || password.length > 128) fail(400, 'Use a valid email and a password of 10–128 characters.');
        if (db.prepare('SELECT id FROM users WHERE email=?').get(email)) fail(409, 'An account with this email already exists.');
        const passwordHash = await hashPassword(password);
        const id = randomUUID();
        try { db.prepare('INSERT INTO users (id,email,name,passwordHash,createdAt) VALUES (?,?,?,?,?)').run(id, email, name, passwordHash, new Date().toISOString()); }
        catch { fail(409, 'An account with this email already exists.'); }
        const token = createSession(db, id);
        return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(token) });
      }
      if (route === '/api/auth/login') {
        limitAuth(req);
        const email = clean(body.email, 254).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (password.length > 128) fail(400, 'Invalid email or password.');
        const record = db.prepare('SELECT id,passwordHash FROM users WHERE email=?').get(email);
        if (!record || !await verifyPassword(password, record.passwordHash)) fail(401, 'Invalid email or password.');
        endSession(db, req);
        return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(createSession(db, record.id)) });
      }
      if (route === '/api/auth/logout') {
        endSession(db, req);
        return json(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', true) });
      }
      requireUser(user);
      if (route === '/api/profile') {
        const name = required(body.name, 'Name', 80);
        db.prepare('UPDATE users SET name=?,branch=?,graduation=?,interests=? WHERE id=?')
          .run(name, clean(body.branch, 100), clean(body.graduation, 4), clean(body.interests, 300), user.id);
      } else if (route === '/api/saved') {
        const id = clean(body.id, 100);
        if (!getOpportunity(db, id)) fail(404, 'Opportunity not found.');
        if (body.saved === true) db.prepare('INSERT OR IGNORE INTO saved VALUES (?,?)').run(user.id, id);
        else db.prepare('DELETE FROM saved WHERE userId=? AND opportunityId=?').run(user.id, id);
      } else if (route === '/api/applications') {
        const id = clean(body.id, 100);
        if (!getOpportunity(db, id)) fail(404, 'Opportunity not found.');
        if (!stages.includes(body.stage)) fail(400, 'Invalid application stage.');
        db.prepare(`INSERT INTO applications VALUES (?,?,?,?,?,?)
          ON CONFLICT(userId,opportunityId) DO UPDATE SET stage=excluded.stage,notes=excluded.notes,reminder=excluded.reminder,updatedAt=excluded.updatedAt`)
          .run(user.id, id, body.stage, clean(body.notes, 2000), body.reminder === false ? 0 : 1, new Date().toISOString());
      } else if (route === '/api/applications/remove') {
        db.prepare('DELETE FROM applications WHERE userId=? AND opportunityId=?').run(user.id, clean(body.id, 100));
      } else if (route === '/api/opportunities') {
        insertOpportunity(db, prepareOpportunity(body, user));
      } else if (route === '/api/opportunities/update') {
        const id = clean(body.id, 100);
        const existing = db.prepare('SELECT * FROM opportunities WHERE id=? AND ownerId=? AND demo=0').get(id, user.id);
        if (!existing) fail(404, 'Your listing was not found.');
        const record = prepareOpportunity(body, user);
        updateOpportunity(db, id, record);
      } else if (route === '/api/import') {
        requireAdmin(user);
        if (!Array.isArray(body.rows) || !body.rows.length || body.rows.length > 50) fail(400, 'Import between 1 and 50 rows.');
        const records = body.rows.map(row => {
          if (!row || typeof row !== 'object' || Array.isArray(row)) fail(400, 'Invalid import row.');
          return prepareOpportunity(row, user);
        });
        db.exec('BEGIN');
        try {
          for (const record of records) insertOpportunity(db, record);
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      } else if (route === '/api/feeds/add') {
        requireAdmin(user);
        try { feeds.add(body.label, body.url, user.id); } catch (error) { fail(400, error.message); }
      } else if (route === '/api/feeds/run') {
        requireAdmin(user);
        try { return json(res, 200, await feeds.run(clean(body.id, 100))); }
        catch (error) { fail(400, error.message); }
      } else if (route === '/api/feeds/remove') {
        requireAdmin(user);
        let removed;
        try { removed = feeds.remove(clean(body.id, 100)); } catch (error) { fail(400, error.message); }
        if (!removed) fail(404, 'Feed not found.');
      } else if (route === '/api/admin/clear-samples') {
        requireAdmin(user);
        db.exec('BEGIN');
        try {
          db.exec('UPDATE teams SET opportunityId=NULL WHERE opportunityId IN (SELECT id FROM opportunities WHERE demo=1)');
          db.exec('DELETE FROM opportunities WHERE demo=1');
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      } else if (route === '/api/review') {
        requireAdmin(user);
        if (!['approve', 'reject'].includes(body.action)) fail(400, 'Invalid review action.');
        const status = body.action === 'approve' ? 'published' : 'rejected';
        const verified = status === 'published' && body.verified === true ? 1 : 0;
        const result = db.prepare("UPDATE opportunities SET status=?,verified=?,verifiedAt=? WHERE id=? AND status='pending'")
          .run(status, verified, verified ? new Date().toISOString() : '', clean(body.id, 100));
        if (!result.changes) fail(404, 'Pending submission not found.');
      } else if (route === '/api/teams') {
        const name = required(body.name, 'Team name', 100);
        const description = required(body.description, 'Team description', 1000);
        const id = randomUUID();
        const opportunityId = clean(body.opportunityId, 100) || null;
        if (opportunityId && !getOpportunity(db, opportunityId)) fail(404, 'Opportunity not found.');
        db.exec('BEGIN');
        try {
          db.prepare('INSERT INTO teams VALUES (?,?,?,?,?,?)').run(id, user.id, name, description, opportunityId, new Date().toISOString());
          db.prepare('INSERT INTO team_members VALUES (?,?)').run(id, user.id);
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      } else if (route === '/api/teams/request') {
        const id = clean(body.id, 100);
        const team = db.prepare('SELECT * FROM teams WHERE id=?').get(id);
        if (!team) fail(404, 'Team not found.');
        if (db.prepare('SELECT 1 FROM team_members WHERE teamId=? AND userId=?').get(id, user.id)) fail(409, 'Already a member.');
        db.prepare("INSERT INTO team_requests VALUES (?,?,'pending') ON CONFLICT(teamId,userId) DO UPDATE SET status='pending'").run(id, user.id);
      } else if (route === '/api/teams/decision') {
        const id = clean(body.id, 100), memberId = clean(body.userId, 100);
        const team = db.prepare('SELECT * FROM teams WHERE id=?').get(id);
        if (!team || team.ownerId !== user.id) fail(403, 'Only the team owner can review requests.');
        const request = db.prepare("SELECT 1 FROM team_requests WHERE teamId=? AND userId=? AND status='pending'").get(id, memberId);
        if (!request) fail(404, 'Request not found.');
        const accepted = body.accept === true;
        if (accepted) db.prepare('INSERT OR IGNORE INTO team_members VALUES (?,?)').run(id, memberId);
        db.prepare('UPDATE team_requests SET status=? WHERE teamId=? AND userId=?').run(accepted ? 'accepted' : 'rejected', id, memberId);
      } else fail(404, 'Endpoint not found.');
      return json(res, 200, { ok: true });
    } catch (error) {
      if (!error.status) console.error(error);
      if (!res.headersSent) json(res, error.status || 500, { error: error.status ? error.message : 'An unexpected error occurred.' });
      else res.end();
    }
  });
}
