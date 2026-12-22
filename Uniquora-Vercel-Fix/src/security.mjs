import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCallback);

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return salt + ':' + key.toString('hex');
}
export async function verifyPassword(password, encoded) {
  const [salt, hex] = (encoded || '').split(':');
  if (!salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = await scrypt(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export async function createSession(db, userId) {
  const token = randomBytes(32).toString('hex');
  await db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(tokenHash(token), userId, Date.now() + 14 * 86400000);
  return token;
}
export function sessionCookie(token, expired = false) {
  return 'hub_session=' + token + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + (expired ? 0 : 1209600)
    + (process.env.VERCEL === '1' || process.env.COOKIE_SECURE === '1' ? '; Secure' : '');
}
export async function currentUser(db, req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('hub_session='));
  const token = cookie?.slice('hub_session='.length);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return await db.prepare(`SELECT u.id,u.email,u.name,u.role,u.branch,u.graduation,u.interests
    FROM users u JOIN sessions s ON s.userId=u.id WHERE s.tokenHash=? AND s.expiresAt>?`)
    .get(tokenHash(token), Date.now()) || null;
}
export async function endSession(db, req) {
  const cookie = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('hub_session='));
  if (cookie) await db.prepare('DELETE FROM sessions WHERE tokenHash=?').run(tokenHash(cookie.slice(12)));
}
export const validEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
