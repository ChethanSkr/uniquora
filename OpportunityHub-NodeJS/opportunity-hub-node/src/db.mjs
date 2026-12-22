import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSeed } from './seed.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
export function openDatabase(path = process.env.DB_PATH || resolve(root, 'data', 'hub.sqlite'), seed = true) {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      passwordHash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user',
      branch TEXT NOT NULL DEFAULT '', graduation TEXT NOT NULL DEFAULT '',
      interests TEXT NOT NULL DEFAULT '', createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      tokenHash TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expiresAt INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS opportunities (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, organization TEXT NOT NULL,
      category TEXT NOT NULL, domain TEXT NOT NULL, location TEXT NOT NULL,
      country TEXT NOT NULL, format TEXT NOT NULL, deadline TEXT NOT NULL,
      fee REAL NOT NULL DEFAULT 0, reward TEXT NOT NULL DEFAULT '',
      education TEXT NOT NULL DEFAULT '', teamSize TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL, funding TEXT NOT NULL DEFAULT 'Not specified',
      url TEXT NOT NULL DEFAULT '', demo INTEGER NOT NULL DEFAULT 0,
      verified INTEGER NOT NULL DEFAULT 0, verifiedAt TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending', ownerId TEXT REFERENCES users(id),
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS opportunity_status_deadline ON opportunities(status, deadline);
    CREATE TABLE IF NOT EXISTS saved (
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunityId TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      PRIMARY KEY (userId, opportunityId)
    );
    CREATE TABLE IF NOT EXISTS applications (
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      opportunityId TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      stage TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', reminder INTEGER NOT NULL DEFAULT 1,
      updatedAt TEXT NOT NULL, PRIMARY KEY (userId, opportunityId)
    );
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY, ownerId TEXT NOT NULL REFERENCES users(id),
      name TEXT NOT NULL, description TEXT NOT NULL, opportunityId TEXT REFERENCES opportunities(id),
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS team_members (
      teamId TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (teamId, userId)
    );
    CREATE TABLE IF NOT EXISTS team_requests (
      teamId TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      userId TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'pending', PRIMARY KEY (teamId, userId)
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS feeds (
      id TEXT PRIMARY KEY, label TEXT NOT NULL, url TEXT NOT NULL UNIQUE,
      ownerId TEXT NOT NULL REFERENCES users(id), lastCheckedAt TEXT NOT NULL DEFAULT '',
      lastError TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS feed_items (
      feedId TEXT NOT NULL REFERENCES feeds(id) ON DELETE CASCADE, externalKey TEXT NOT NULL,
      opportunityId TEXT NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      fingerprint TEXT NOT NULL, PRIMARY KEY (feedId, externalKey)
    );
  `);
  if (seed && !db.prepare('SELECT value FROM settings WHERE key = ?').get('seed-v1')) {
    const insert = db.prepare(`INSERT OR IGNORE INTO opportunities
      (id,title,organization,category,domain,location,country,format,deadline,fee,reward,education,teamSize,description,funding,url,demo,verified,status,createdAt)
      VALUES (@id,@title,@organization,@category,@domain,@location,@country,@format,@deadline,@fee,@reward,@education,@teamSize,@description,@funding,@url,@demo,@verified,@status,@createdAt)`);
    db.exec('BEGIN');
    try {
      for (const record of makeSeed()) insert.run(record);
      db.prepare('INSERT INTO settings VALUES (?,?)').run('seed-v1', 'done');
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  return db;
}
