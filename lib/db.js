import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import Database from 'better-sqlite3';

const PERSISTENT_VPS_DIR = '/var/www/dexterverse_data';
const LOCAL_DATA_DIR = path.join(process.cwd(), 'data');
export const DATA_DIR = process.env.DATA_DIR || 
  (fs.existsSync(PERSISTENT_VPS_DIR) ? PERSISTENT_VPS_DIR : 
  (fs.existsSync('/var/www/dexterverse') ? PERSISTENT_VPS_DIR : LOCAL_DATA_DIR));

const AUTH_SECRET_FILE = path.join(DATA_DIR, '.auth_secret');

// Signing key for session tokens. Never hardcode it: take AUTH_SECRET from the
// environment, otherwise generate a random one once and keep it next to the data
// (outside the repo), so restarts don't log everyone out.
function loadAuthSecret() {
  if (process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32) {
    return process.env.AUTH_SECRET;
  }
  try {
    if (fs.existsSync(AUTH_SECRET_FILE)) {
      const stored = fs.readFileSync(AUTH_SECRET_FILE, 'utf-8').trim();
      if (stored.length >= 32) return stored;
    }
  } catch {}
  const generated = crypto.randomBytes(48).toString('hex');
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(AUTH_SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
  } catch (e) {
    console.error('Could not persist auth secret; sessions will reset on restart:', e);
  }
  return generated;
}
const SECRET_KEY = loadAuthSecret();

const DB_FILE = path.join(DATA_DIR, 'dexterverse.db');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const BACKUPS_KEPT = 14;
// Legacy tokens could live for years; anything revoked longer ago than this is long expired.
const REVOKED_KEEP_MS = 1000 * 60 * 60 * 24 * 400;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, created_at INTEGER, expires_at INTEGER);
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
  CREATE TABLE IF NOT EXISTS revoked_tokens (token TEXT PRIMARY KEY, revoked_at INTEGER);
  CREATE TABLE IF NOT EXISTS progress (user_id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS favorites (user_id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, series TEXT NOT NULL, data TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS reviews_series ON reviews(series);
  CREATE TABLE IF NOT EXISTS page_views (id INTEGER PRIMARY KEY, visited_at TEXT, data TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS page_views_time ON page_views(visited_at);
  CREATE TABLE IF NOT EXISTS excluded_ips (ip TEXT PRIMARY KEY);
`;

// First non-empty copy of an old JSON file. Throws if a damaged file has no usable copy:
// better a visible failure (retried on next start) than a site that starts with no accounts.
function readLegacyJson(name, fallback) {
  let broken = false;
  for (const file of [name, `${name}.bak`].map((f) => path.join(DATA_DIR, f))) {
    if (!fs.existsSync(file)) continue;
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
      if (parsed && Object.keys(parsed).length > 0) return parsed;
    } catch (e) {
      console.error(`Cannot read ${file}:`, e.message);
      broken = true;
    }
  }
  if (broken) throw new Error(`Cannot import ${name}: file is damaged`);
  return fallback;
}

// Runs once per database; the old JSON files are left on disk untouched as an archive.
function importLegacyData(conn) {
  conn.transaction(() => {
    if (conn.prepare("SELECT 1 FROM meta WHERE key = 'legacy_imported'").get()) return;

    const addUser = conn.prepare('INSERT INTO users (id, email, data) VALUES (?, ?, ?)');
    for (const u of readLegacyJson('users.json', [])) addUser.run(u.id, String(u.email).toLowerCase(), JSON.stringify(u));

    const { _revoked = {}, ...sessions } = readLegacyJson('sessions.json', {});
    const addSession = conn.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)');
    for (const [token, s] of Object.entries(sessions)) addSession.run(token, s.userId, s.createdAt ?? null, s.expiresAt ?? null);
    const addRevoked = conn.prepare('INSERT INTO revoked_tokens (token, revoked_at) VALUES (?, ?)');
    for (const [token, at] of Object.entries(_revoked)) addRevoked.run(token, at);

    const progressDir = path.join(DATA_DIR, 'progress');
    const addProgress = conn.prepare('INSERT INTO progress (user_id, data) VALUES (?, ?)');
    for (const f of fs.existsSync(progressDir) ? fs.readdirSync(progressDir) : []) {
      if (f.endsWith('.json')) addProgress.run(f.slice(0, -5), fs.readFileSync(path.join(progressDir, f), 'utf-8'));
    }

    // The JSON lists are newest-first; rows go in oldest-first so rowid follows time.
    const addReview = conn.prepare('INSERT INTO reviews (id, series, data) VALUES (?, ?, ?)');
    for (const [series, list] of Object.entries(readLegacyJson('reviews.json', {}))) {
      for (const r of [...list].reverse()) addReview.run(r.id, series, JSON.stringify(r));
    }
    const addView = conn.prepare('INSERT INTO page_views (visited_at, data) VALUES (?, ?)');
    for (const v of [...readLegacyJson('page_views.json', [])].reverse()) addView.run(v.visitedAt ?? null, JSON.stringify(v));

    conn.prepare("INSERT INTO meta (key, value) VALUES ('legacy_imported', ?)").run(new Date().toISOString());
  }).immediate();
}

let lastBackupDay = null;

// Dead rows only: sessions past their expiry, and revoked tokens older than the longest
// possible token life (after that the token's own `exp` already rejects it).
function pruneExpired(conn) {
  try {
    const now = Date.now();
    conn.prepare('DELETE FROM sessions WHERE expires_at IS NOT NULL AND expires_at < ?').run(now);
    conn.prepare('DELETE FROM revoked_tokens WHERE revoked_at < ?').run(now - REVOKED_KEEP_MS);
  } catch (e) {
    console.error('Session cleanup failed:', e.message);
  }
}

function dailyBackup(conn) {
  const day = new Date().toISOString().slice(0, 10);
  if (day === lastBackupDay) return;
  lastBackupDay = day;
  pruneExpired(conn);
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const file = path.join(BACKUPS_DIR, `dexterverse_${day}.db`);
    if (!fs.existsSync(file)) conn.prepare('VACUUM INTO ?').run(file);
    const snapshots = fs.readdirSync(BACKUPS_DIR).filter((f) => /^dexterverse_.*\.db$/.test(f)).sort();
    for (const old of snapshots.slice(0, -BACKUPS_KEPT)) fs.rmSync(path.join(BACKUPS_DIR, old), { force: true });
  } catch (e) {
    console.error('Daily database backup failed:', e.message);
  }
}

let db = null;

// Opened on first use, not on import: `next build` loads this module and must not touch live data.
// Never call it inside a transaction callback: the daily backup cannot run there.
export function getDb() {
  if (!db) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const conn = new Database(DB_FILE, { timeout: 5000 });
    try {
      conn.pragma('journal_mode = WAL');
      conn.exec(SCHEMA);
      importLegacyData(conn);
    } catch (e) {
      conn.close();
      throw e;
    }
    db = conn;
  }
  dailyBackup(db);
  return db;
}

const parseRow = (row) => (row ? JSON.parse(row.data) : null);
const rawUserByEmail = (email) => parseRow(getDb().prepare('SELECT data FROM users WHERE email = ?').get(String(email ?? '').trim().toLowerCase()));
const rawUserById = (id) => parseRow(getDb().prepare('SELECT data FROM users WHERE id = ?').get(id));

export function getUsers() {
  return getDb().prepare('SELECT data FROM users ORDER BY rowid').all().map(parseRow);
}

function saveUser(user) {
  getDb().prepare('UPDATE users SET email = ?, data = ? WHERE id = ?').run(user.email.toLowerCase(), JSON.stringify(user), user.id);
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

// Who is an admin. Set ADMIN_EMAILS (comma-separated) in the server environment to change the list
// without editing code; the built-in list is the fallback so an existing deployment keeps working.
const DEFAULT_ADMIN_EMAILS = [
  'ismagulshakarim0909@gmail.com',
  'sultan.zhumabek2003@gmail.com'
];
const envAdmins = String(process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
export const ADMIN_EMAILS = envAdmins.length > 0 ? envAdmins : DEFAULT_ADMIN_EMAILS;
export const MAIN_ADMIN_EMAIL = ADMIN_EMAILS[0];

export function isMainAdmin(user) {
  if (!user || !user.email) return false;
  return ADMIN_EMAILS.some(e => e.toLowerCase() === String(user.email).trim().toLowerCase());
}

export function isAdminUser(user) {
  if (!user || !user.email) return false;
  const cleanEmail = String(user.email).trim().toLowerCase();
  return isMainAdmin(user) || user.role === 'admin' || user.isAdmin === true;
}

function enrichUserRole(user) {
  if (!user) return user;
  const cleanEmail = String(user.email || '').trim().toLowerCase();
  const isAdmin = ADMIN_EMAILS.some(e => e.toLowerCase() === cleanEmail) || user.role === 'admin' || user.isAdmin === true;
  return {
    ...user,
    role: isAdmin ? 'admin' : (user.role || 'user'),
    isAdmin
  };
}

export function findUserByEmail(email) {
  if (!email) return null;
  const user = rawUserByEmail(email);
  return user ? enrichUserRole(user) : null;
}

export function findUserById(id) {
  if (!id) return null;
  const user = rawUserById(id);
  return user ? enrichUserRole(user) : null;
}

export function createUser({ email, password, name }) {
  const cleanEmail = String(email).trim().toLowerCase();

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const code = String(crypto.randomInt(100000, 1000000));
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Date.now() + 15 * 60 * 1000;

  // Admin role is granted by email, but only after the email is verified
  // (enrichUserRole + isVerified check at login), so nobody can claim an
  // admin address just by registering it first.
  const newUser = {
    id: 'usr_' + Date.now() + '_' + crypto.randomBytes(4).toString('hex'),
    email: cleanEmail,
    name: (name?.trim() || cleanEmail.split('@')[0]).slice(0, 60),
    salt,
    passwordHash,
    role: 'user',
    isAdmin: false,
    isVerified: false,
    verificationCode: code,
    verificationToken: token,
    verificationExpires: expires,
    verificationAttempts: 0,
    favorites: [],
    progress: [],
    createdAt: new Date().toISOString()
  };

  try {
    getDb().prepare('INSERT INTO users (id, email, data) VALUES (?, ?, ?)').run(newUser.id, cleanEmail, JSON.stringify(newUser));
  } catch (e) {
    if (String(e.code).startsWith('SQLITE_CONSTRAINT')) throw new Error('Пользователь с такой почтой уже существует');
    throw e;
  }

  const { salt: _, passwordHash: __, ...safeUser } = newUser;
  return safeUser;
}

const MAX_CODE_ATTEMPTS = 5;

export function verifyEmailCode(email, code) {
  const cleanCode = String(code || '').trim();

  const user = rawUserByEmail(email);
  if (!user) {
    throw new Error('Пользователь не найден');
  }

  // A verified account has nothing to confirm. Returning the user here would sign the caller in
  // without any proof: the routes create a session from whatever this function returns.
  if (user.isVerified) {
    throw new Error('Почта уже подтверждена. Войдите с паролем.');
  }

  if (!user.verificationCode) {
    throw new Error('Код недействителен. Запросите новый код.');
  }

  if (user.verificationCode !== cleanCode) {
    user.verificationAttempts = (user.verificationAttempts || 0) + 1;
    if (user.verificationAttempts >= MAX_CODE_ATTEMPTS) {
      // Burn the code: brute-forcing 6 digits must not be possible
      delete user.verificationCode;
      delete user.verificationToken;
      delete user.verificationExpires;
      user.verificationAttempts = 0;
      saveUser(user);
      throw new Error('Слишком много неверных попыток. Запросите новый код.');
    }
    saveUser(user);
    throw new Error('Неверный код подтверждения');
  }

  if (user.verificationExpires && Date.now() > user.verificationExpires) {
    throw new Error('Срок действия кода истёк. Запросите новый код.');
  }

  user.isVerified = true;
  delete user.verificationCode;
  delete user.verificationToken;
  delete user.verificationExpires;
  delete user.verificationAttempts;
  saveUser(user);

  const { salt: _, passwordHash: __, ...safeUser } = user;
  return safeUser;
}

export function verifyEmailToken(email, token) {
  const user = rawUserByEmail(email);
  if (!user) {
    throw new Error('Пользователь не найден');
  }

  // A verified account has nothing to confirm. Returning the user here would sign the caller in
  // without any proof: the routes create a session from whatever this function returns.
  if (user.isVerified) {
    throw new Error('Почта уже подтверждена. Войдите с паролем.');
  }

  if (!user.verificationToken || !token || !safeEqual(user.verificationToken, String(token))) {
    throw new Error('Недействительная ссылка подтверждения');
  }

  if (user.verificationExpires && Date.now() > user.verificationExpires) {
    throw new Error('Срок действия ссылки истёк. Запросите новый код.');
  }

  user.isVerified = true;
  delete user.verificationCode;
  delete user.verificationToken;
  delete user.verificationExpires;
  delete user.verificationAttempts;
  saveUser(user);

  const { salt: _, passwordHash: __, ...safeUser } = user;
  return safeUser;
}

export function generateNewVerificationCode(email) {
  const user = rawUserByEmail(email);
  if (!user) {
    throw new Error('Пользователь не найден');
  }
  if (user.isVerified) {
    throw new Error('Почта уже подтверждена');
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Date.now() + 15 * 60 * 1000;

  user.verificationCode = code;
  user.verificationToken = token;
  user.verificationExpires = expires;
  user.verificationAttempts = 0;
  saveUser(user);

  return { code, token, name: user.name };
}

export function verifyUser(email, password) {
  const cleanEmail = email?.trim().toLowerCase();
  const user = findUserByEmail(cleanEmail);
  if (!user || !user.salt || !user.passwordHash) return null;

  const hash = hashPassword(String(password), user.salt);
  if (safeEqual(hash, user.passwordHash)) {
    const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safeUser } = user;
    return safeUser;
  }
  return null;
}

export function getUserProgress(userId) {
  return parseRow(getDb().prepare('SELECT data FROM progress WHERE user_id = ?').get(String(userId))) || {};
}

export function saveUserProgress(userId, progress) {
  getDb().prepare('INSERT OR REPLACE INTO progress (user_id, data) VALUES (?, ?)').run(String(userId), JSON.stringify(progress));
}

export function getUserFavorites(userId) {
  return parseRow(getDb().prepare('SELECT data FROM favorites WHERE user_id = ?').get(String(userId))) || {};
}

export function saveUserFavorites(userId, favorites) {
  getDb().prepare('INSERT OR REPLACE INTO favorites (user_id, data) VALUES (?, ?)').run(String(userId), JSON.stringify(favorites));
}

export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 90;
const SESSION_RENEW_AFTER_MS = 1000 * 60 * 60 * 24 * 7;

// Cookie settings shared by every route that signs a user in.
export const SESSION_COOKIE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: SESSION_TTL_MS / 1000
};

// True when /api/auth/me should swap the token for a fresh one: legacy tokens
// (non-HMAC or the old 10-year expiry) and tokens older than a week. Active users
// stay signed in; a token unused for 90 days dies.
export function shouldRenewToken(token) {
  if (!token || !token.startsWith('dx_')) return true;
  try {
    const payloadStr = token.slice(3, token.indexOf('.'));
    const { exp } = JSON.parse(Buffer.from(payloadStr, 'base64url').toString('utf-8'));
    const left = (exp || Infinity) - Date.now();
    return left > SESSION_TTL_MS || left < SESSION_TTL_MS - SESSION_RENEW_AFTER_MS;
  } catch {
    return true;
  }
}

export function createSessionToken(userId) {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const issuedAt = Date.now();
  const salt = crypto.randomBytes(12).toString('hex');

  const payloadStr = Buffer.from(JSON.stringify({ uid: userId, exp: expiresAt, iat: issuedAt, s: salt })).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET_KEY).update(payloadStr).digest('base64url');
  const token = `dx_${payloadStr}.${signature}`;

  try {
    getDb().prepare('INSERT OR REPLACE INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(token, userId, issuedAt, expiresAt);
  } catch (err) {
    console.error('Failed to write session record:', err);
  }

  return token;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;

  if (getDb().prepare('SELECT 1 FROM revoked_tokens WHERE token = ?').get(token)) return null;

  if (token.startsWith('dx_')) {
    try {
      const rest = token.slice(3);
      const dotIndex = rest.indexOf('.');
      if (dotIndex !== -1) {
        const payloadStr = rest.slice(0, dotIndex);
        const signature = rest.slice(dotIndex + 1);

        const expectedSignature = crypto.createHmac('sha256', SECRET_KEY).update(payloadStr).digest('base64url');
        if (crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
          const payload = JSON.parse(Buffer.from(payloadStr, 'base64url').toString('utf-8'));
          if (payload && payload.uid && (!payload.exp || Date.now() < payload.exp)) {
            const user = findUserById(payload.uid);
            if (user) return user;
          }
        }
      }
    } catch (e) {
      console.warn('HMAC token parse error:', e);
    }
  }

  const session = getDb().prepare('SELECT user_id AS userId, expires_at AS expiresAt FROM sessions WHERE token = ?').get(token);
  if (!session) return null;

  if (session.expiresAt && Date.now() > session.expiresAt) {
    deleteSessionToken(token);
    return null;
  }

  return findUserById(session.userId);
}

export function getTokenFromRequest(request) {
  const cookieToken = request.cookies.get('dexterverse_session')?.value || request.cookies.get('kinonova_session')?.value;
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export function deleteSessionToken(token) {
  if (!token || typeof token !== 'string') return;
  try {
    const conn = getDb();
    conn.transaction(() => {
      conn.prepare('DELETE FROM sessions WHERE token = ?').run(token);
      conn.prepare('INSERT OR REPLACE INTO revoked_tokens (token, revoked_at) VALUES (?, ?)').run(token, Date.now());
    })();
  } catch (e) {
    console.error('deleteSessionToken error:', e);
  }
}

export function getAllUsersForAdmin() {
  const users = getUsers();
  return users.map(u => {
    const enriched = enrichUserRole(u);
    const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safe } = enriched;
    return {
      ...safe,
      favoritesCount: (safe.favorites || []).length,
      progressCount: (safe.progress || []).length,
      lastActive: safe.createdAt
    };
  });
}

export function deleteUserByAdmin(userId) {
  const target = rawUserById(userId);
  if (!target) throw new Error('Пользователь не найден');
  if (isMainAdmin(target)) {
    throw new Error('Главного администратора сайта нельзя удалить');
  }

  const conn = getDb();
  conn.transaction(() => {
    conn.prepare('DELETE FROM users WHERE id = ?').run(userId);
    conn.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    conn.prepare('DELETE FROM progress WHERE user_id = ?').run(userId);
    conn.prepare('DELETE FROM favorites WHERE user_id = ?').run(userId);
  })();

  return true;
}

export function toggleUserVerifiedByAdmin(userId) {
  const user = rawUserById(userId);
  if (!user) throw new Error('Пользователь не найден');
  user.isVerified = !user.isVerified;
  saveUser(user);
  return user.isVerified;
}

export function toggleUserAdminByAdmin(userId, requesterUser) {
  const target = rawUserById(userId);
  if (!target) throw new Error('Пользователь не найден');

  if (isMainAdmin(target)) {
    throw new Error('Роль главного администратора зафиксирована навсегда');
  }

  if (!requesterUser || !isAdminUser(requesterUser)) {
    throw new Error('У вас нет прав для изменения ролей пользователей');
  }

  const currentRole = target.role || 'user';
  const newRole = currentRole === 'admin' ? 'user' : 'admin';
  target.role = newRole;
  target.isAdmin = newRole === 'admin';

  saveUser(target);

  const enriched = enrichUserRole(target);
  const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safe } = enriched;
  return { user: safe };
}
