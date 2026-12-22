import { randomUUID } from 'node:crypto';
import { openDatabase } from './db.mjs';
import { hashPassword, validEmail } from './security.mjs';
const email = (process.argv[2] || '').trim().toLowerCase();
if (!validEmail(email)) {
  console.error('Usage: npm run admin -- your@email.com');
  process.exit(1);
}
const db = await openDatabase();
const existing = await db.prepare('SELECT id FROM users WHERE email=?').get(email);
if (existing) {
  await db.prepare("UPDATE users SET role='admin' WHERE id=?").run(existing.id);
  console.log('Existing account promoted to administrator.');
} else {
  // Password is read without echo in a terminal.
  async function readPassword() {
    if (!process.stdin.isTTY) throw Error('Run this command in an interactive terminal.');
    process.stdout.write('New admin password (10–128 characters, hidden): ');
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8');
    return new Promise((resolve, reject) => {
      let value = '';
      const handle = (chunk) => {
        for (const ch of chunk) {
          if (ch === '\u0003') { cleanup(); reject(Error('Cancelled.')); return; }
          if (ch === '\r' || ch === '\n') { cleanup(); resolve(value); return; }
          if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
          else if (value.length < 128) value += ch;
        }
      };
      function cleanup() { process.stdin.off('data', handle); process.stdin.setRawMode(false); process.stdin.pause(); process.stdout.write('\n'); }
      process.stdin.on('data', handle);
    });
  }
  try {
    const password = await readPassword();
    if (password.length < 10) throw Error('Password must contain at least 10 characters.');
    await db.prepare('INSERT INTO users (id,email,name,passwordHash,role,createdAt) VALUES (?,?,?,?,?,?)')
      .run(randomUUID(), email, 'Administrator', await hashPassword(password), 'admin', new Date().toISOString());
    console.log('Administrator account created.');
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
db.close();
