import { makeSeed } from './seed.mjs';

// Local files and remote libSQL connections use the same SQL and parameter bindings.
const schema = `CREATE TABLE IF NOT EXISTS users (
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

    CREATE UNIQUE INDEX IF NOT EXISTS listing_source_title
      ON opportunities(url,lower(title)) WHERE url <> '';
`;
const seedSQL = `INSERT OR IGNORE INTO opportunities
      (id,title,organization,category,domain,location,country,format,deadline,fee,reward,education,teamSize,description,funding,url,demo,verified,status,createdAt)
      VALUES (@id,@title,@organization,@category,@domain,@location,@country,@format,@deadline,@fee,@reward,@education,@teamSize,@description,@funding,@url,@demo,@verified,@status,@createdAt)`;

export async function initialize(client, seed = true) {
  const db = {
    prepare(sql) {
      const statement = args => ({ sql, args: args.length === 1 && typeof args[0] === 'object' && args[0] !== null ? args[0] : args });
      return {
        async all(...args) { return (await client.execute(statement(args))).rows; },
        async get(...args) { return (await client.execute(statement(args))).rows[0]; },
        async run(...args) { return { changes: (await client.execute(statement(args))).rowsAffected }; }
      };
    },
    batch: statements => client.batch(statements, 'write'),
    close: () => client.close()
  };
  await db.batch(schema.split(';').map(x => x.trim()).filter(Boolean));
  if (seed && !await db.prepare("SELECT value FROM settings WHERE key='seed-v1'").get()) {
    await db.batch([
      ...makeSeed().map(args => ({ sql: seedSQL, args })),
      "INSERT OR IGNORE INTO settings VALUES ('seed-v1','done')"
    ]);
  }
  return db;
}

export async function openDatabase(path, seed = true) {
  // Explicit paths are used for isolated local tests even when cloud credentials exist.
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!path && (url || authToken)) {
    if (!url || !authToken || !/^(libsql|https):\/\//i.test(url)) throw Error('Set both TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for a hosted libSQL database.');
    const { createClient } = await import('@libsql/client/web');
    const endpoint = url.replace(/^libsql:/i, 'https:');
    return initialize(createClient({ url: endpoint, authToken }), seed);
  }
  if (!path && process.env.VERCEL === '1') return null;
  const { createClient } = await import('@libsql/client');
  const { mkdirSync } = await import('node:fs');
  const { dirname, resolve } = await import('node:path');
  const { pathToFileURL } = await import('node:url');
  path ||= process.env.DB_PATH || 'data/hub.sqlite';
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const file = path === ':memory:' ? 'file::memory:' : pathToFileURL(resolve(path)).href;
  return initialize(createClient({ url: file, concurrency: 1 }), seed);
}
