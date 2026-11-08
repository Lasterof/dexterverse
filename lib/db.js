import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const PERSISTENT_VPS_DIR = '/var/www/dexterverse_data';
const LOCAL_DATA_DIR = path.join(process.cwd(), 'data');
export const DATA_DIR = process.env.DATA_DIR || 
  (fs.existsSync(PERSISTENT_VPS_DIR) ? PERSISTENT_VPS_DIR : 
  (fs.existsSync('/var/www/dexterverse') ? PERSISTENT_VPS_DIR : LOCAL_DATA_DIR));

const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const COMMENTS_FILE = path.join(DATA_DIR, 'comments.json');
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

const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const USERS_BAK_FILE = path.join(DATA_DIR, 'users.json.bak');
const SESSIONS_BAK_FILE = path.join(DATA_DIR, 'sessions.json.bak');

let memoryUsersCache = null;

// Safe atomic file writer
function atomicWriteFileSync(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    try { fs.mkdirSync(dir, { recursive: true }); } catch {}
  }
  const tempPath = `${filePath}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  try {
    fs.writeFileSync(tempPath, content, 'utf-8');
    fs.renameSync(tempPath, filePath);
  } catch (err) {
    try {
      fs.copyFileSync(tempPath, filePath);
      fs.unlinkSync(tempPath);
    } catch {
      fs.writeFileSync(filePath, content, 'utf-8');
    }
  } finally {
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch {}
    }
  }
}

function createBackup(sourcePath, backupBakPath) {
  try {
    if (!fs.existsSync(sourcePath)) return;
    const stats = fs.statSync(sourcePath);
    if (stats.size < 5) return;

    fs.copyFileSync(sourcePath, backupBakPath);

    if (!fs.existsSync(BACKUPS_DIR)) {
      try { fs.mkdirSync(BACKUPS_DIR, { recursive: true }); } catch {}
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    const snapshotFile = path.join(BACKUPS_DIR, `${path.basename(sourcePath, '.json')}_${dateStr}.json`);
    if (!fs.existsSync(snapshotFile)) {
      fs.copyFileSync(sourcePath, snapshotFile);
    }
  } catch (e) {
    console.error('Failed to create backup snapshot:', e);
  }
}

function ensureFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); } catch {}
  }

  if (!fs.existsSync(USERS_FILE)) {
    if (fs.existsSync(USERS_BAK_FILE)) {
      try {
        fs.copyFileSync(USERS_BAK_FILE, USERS_FILE);
      } catch {
        atomicWriteFileSync(USERS_FILE, JSON.stringify([], null, 2));
      }
    } else {
      atomicWriteFileSync(USERS_FILE, JSON.stringify([], null, 2));
    }
  }
  if (!fs.existsSync(SESSIONS_FILE)) {
    atomicWriteFileSync(SESSIONS_FILE, JSON.stringify({}, null, 2));
  }
  if (!fs.existsSync(COMMENTS_FILE)) {
    atomicWriteFileSync(COMMENTS_FILE, JSON.stringify({}, null, 2));
  }
}

export function getUsers() {
  ensureFiles();
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      if (raw && raw.trim().length > 1) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          memoryUsersCache = parsed;
          return parsed;
        }
      }
    }
  } catch (err) {
    console.warn('Error reading primary USERS_FILE:', err);
  }

  try {
    if (fs.existsSync(USERS_BAK_FILE)) {
      const raw = fs.readFileSync(USERS_BAK_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryUsersCache = parsed;
        try { atomicWriteFileSync(USERS_FILE, raw); } catch {}
        return parsed;
      }
    }
  } catch {}

  if (Array.isArray(memoryUsersCache) && memoryUsersCache.length > 0) {
    return memoryUsersCache;
  }

  return [];
}

export function saveUsers(users) {
  ensureFiles();
  if (!Array.isArray(users)) {
    console.error('saveUsers received non-array payload');
    return;
  }

  if (users.length === 0) {
    const existing = getUsers();
    if (existing && existing.length > 0) {
      console.error('CRITICAL: saveUsers blocked wipe attempt of existing user database!');
      return;
    }
  }

  createBackup(USERS_FILE, USERS_BAK_FILE);
  const jsonStr = JSON.stringify(users, null, 2);
  atomicWriteFileSync(USERS_FILE, jsonStr);
  memoryUsersCache = users;
}

function getSessions() {
  ensureFiles();
  try {
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return parsed;
  } catch {
    return {};
  }
}

function saveSessions(sessions) {
  ensureFiles();
  try {
    createBackup(SESSIONS_FILE, SESSIONS_BAK_FILE);
  } catch {}
  atomicWriteFileSync(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export const MAIN_ADMIN_EMAIL = 'ismagulshakarim0909@gmail.com';
export const ADMIN_EMAILS = [
  'ismagulshakarim0909@gmail.com',
  'sultan.zhumabek2003@gmail.com'
];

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
  const users = getUsers();
  const clean = email.trim().toLowerCase();
  const user = users.find(u => u.email.toLowerCase() === clean);
  return user ? enrichUserRole(user) : null;
}

export function findUserById(id) {
  if (!id) return null;
  const users = getUsers();
  const user = users.find(u => u.id === id);
  return user ? enrichUserRole(user) : null;
}

export function createUser({ email, password, name }) {
  ensureFiles();
  const users = getUsers();
  const cleanEmail = email.trim().toLowerCase();

  const existing = users.find(u => u.email.toLowerCase() === cleanEmail);
  if (existing) {
    throw new Error('Пользователь с такой почтой уже существует');
  }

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
    name: name?.trim() || cleanEmail.split('@')[0],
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

  users.push(newUser);
  saveUsers(users);

  const { salt: _, passwordHash: __, ...safeUser } = newUser;
  return safeUser;
}

const MAX_CODE_ATTEMPTS = 5;

export function verifyEmailCode(email, code) {
  const users = getUsers();
  const cleanEmail = email?.trim().toLowerCase();
  const cleanCode = String(code || '').trim();

  const user = users.find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    throw new Error('Пользователь не найден');
  }

  if (user.isVerified) {
    const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safeUser } = user;
    return safeUser;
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
      saveUsers(users);
      throw new Error('Слишком много неверных попыток. Запросите новый код.');
    }
    saveUsers(users);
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
  saveUsers(users);

  const { salt: _, passwordHash: __, ...safeUser } = user;
  return safeUser;
}

export function verifyEmailToken(email, token) {
  const users = getUsers();
  const cleanEmail = email?.trim().toLowerCase();
  const user = users.find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    throw new Error('Пользователь не найден');
  }

  if (user.isVerified) {
    const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safeUser } = user;
    return safeUser;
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
  saveUsers(users);

  const { salt: _, passwordHash: __, ...safeUser } = user;
  return safeUser;
}

export function generateNewVerificationCode(email) {
  const users = getUsers();
  const cleanEmail = email?.trim().toLowerCase();
  const user = users.find(u => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    throw new Error('Пользователь не найден');
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Date.now() + 15 * 60 * 1000;

  user.verificationCode = code;
  user.verificationToken = token;
  user.verificationExpires = expires;
  user.verificationAttempts = 0;
  saveUsers(users);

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

// Watch history gets one small file per user: it changes constantly, and users.json must not be rewritten for it.
const PROGRESS_DIR = path.join(DATA_DIR, 'progress');
const progressFile = (userId) => path.join(PROGRESS_DIR, `${String(userId).replace(/[^\w-]/g, '')}.json`);

export function getUserProgress(userId) {
  try {
    return JSON.parse(fs.readFileSync(progressFile(userId), 'utf-8')) || {};
  } catch {
    return {};
  }
}

export function saveUserProgress(userId, progress) {
  atomicWriteFileSync(progressFile(userId), JSON.stringify(progress));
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
// shortcut: every rotation adds the old token to sessions._revoked and never prunes it; prune by token exp if sessions.json grows large.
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
    const sessions = getSessions();
    sessions[token] = {
      userId,
      createdAt: issuedAt,
      expiresAt
    };
    saveSessions(sessions);
  } catch (err) {
    console.error('Failed to write session record:', err);
  }

  return token;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;

  try {
    const sessions = getSessions();
    if (sessions._revoked && sessions._revoked[token]) {
      return null;
    }
  } catch {}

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

  const sessions = getSessions();
  const session = sessions[token];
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
    const sessions = getSessions();
    if (sessions[token]) {
      delete sessions[token];
    }
    if (!sessions._revoked) {
      sessions._revoked = {};
    }
    sessions._revoked[token] = Date.now();
    saveSessions(sessions);
  } catch (e) {
    console.error('deleteSessionToken error:', e);
  }
}

export function getAllUsersForAdmin() {
  ensureFiles();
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
  ensureFiles();
  const users = getUsers();
  const target = users.find(u => u.id === userId);
  if (!target) throw new Error('Пользователь не найден');
  if (isMainAdmin(target)) {
    throw new Error('Главного администратора сайта нельзя удалить');
  }

  const filtered = users.filter(u => u.id !== userId);
  saveUsers(filtered);
  try { fs.rmSync(progressFile(userId), { force: true }); } catch {}

  const sessions = getSessions();
  let changed = false;
  Object.keys(sessions).forEach(tok => {
    if (sessions[tok]?.userId === userId) {
      delete sessions[tok];
      changed = true;
    }
  });
  if (changed) saveSessions(sessions);

  return true;
}

export function toggleUserVerifiedByAdmin(userId) {
  ensureFiles();
  const users = getUsers();
  const user = users.find(u => u.id === userId);
  if (!user) throw new Error('Пользователь не найден');
  user.isVerified = !user.isVerified;
  saveUsers(users);
  return user.isVerified;
}

export function toggleUserAdminByAdmin(userId, requesterUser) {
  ensureFiles();
  const users = getUsers();
  const target = users.find(u => u.id === userId);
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

  saveUsers(users);

  const enriched = enrichUserRole(target);
  const { salt: _, passwordHash: __, verificationCode: ___, verificationToken: ____, ...safe } = enriched;
  return { user: safe };
}
