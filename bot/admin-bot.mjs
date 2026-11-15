#!/usr/bin/env node
// DexterVerse admin bot: daily statistics report + on-demand stats in Telegram.
// No dependencies; Node 18+. Run on the same server as the site (reads its data dir).
//
//   pm2 start bot/admin-bot.mjs --name dexter-bot
//
// Config: environment variables or a `.env.bot` file in the project root.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------- config ----------
function loadEnvFile(file) {
  try {
    for (const line of fs.readFileSync(file, 'utf-8').split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (!m || line.trim().startsWith('#')) continue;
      const value = m[2].replace(/^["']|["']$/g, '');
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  } catch {}
}
loadEnvFile(path.join(ROOT, '.env.bot'));

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const ADMIN_IDS = new Set(
  (process.env.TELEGRAM_ADMIN_IDS || '').split(/[,\s]+/).map((s) => s.trim()).filter(Boolean)
);
const REPORT_TIME = process.env.REPORT_TIME || '00:05'; // KZ time, report for the previous day
const API_BASE = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/$/, '');
const CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || ''; // announcements are off until this is set
const SITE_URL = (process.env.SITE_URL || 'https://dexterverse.online').replace(/\/$/, '');

if (!TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN is not set (env or .env.bot). Exiting.');
  process.exit(1);
}
const [REPORT_H, REPORT_M] = REPORT_TIME.split(':').map(Number);
if (!(REPORT_H >= 0 && REPORT_H < 24 && REPORT_M >= 0 && REPORT_M < 60)) {
  console.error(`REPORT_TIME must be HH:MM, got "${REPORT_TIME}". Exiting.`);
  process.exit(1);
}

// Data dir must be resolved by lib/db.js the same way as for the site
process.chdir(ROOT);
const { buildDailyReport, buildTodayReport, buildWeekReport, kzToday, shiftDay } = await import('./report.mjs');
const { DATA_DIR } = await import('../lib/db.js');
const { pickNew, announcementText } = await import('./announce.mjs');

const STATE_FILE = path.join(DATA_DIR, 'bot_state.json');

function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8')); } catch { return {}; }
}
function writeState(patch) {
  const next = { ...readState(), ...patch };
  const tmp = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
  fs.renameSync(tmp, STATE_FILE);
  return next;
}

const log = (...a) => console.log(new Date().toISOString(), ...a);

// ---------- telegram api ----------
async function tg(method, params = {}, timeoutMs = 15000) {
  const res = await fetch(`${API_BASE}/bot${TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const data = await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }));
  if (!data.ok) {
    const err = new Error(`${method}: ${data.description || 'unknown error'}`);
    err.code = data.error_code;
    err.retryAfter = data.parameters?.retry_after;
    throw err;
  }
  return data.result;
}

const KEYBOARD = {
  inline_keyboard: [[
    { text: '🟢 Сегодня', callback_data: 'today' },
    { text: '📊 Вчера', callback_data: 'yesterday' },
    { text: '📅 Неделя', callback_data: 'week' }
  ]]
};

async function send(chatId, text, withKeyboard = true) {
  const params = { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (withKeyboard) params.reply_markup = KEYBOARD;
  try {
    return await tg('sendMessage', params);
  } catch (err) {
    if (err.retryAfter) {
      await new Promise((r) => setTimeout(r, (err.retryAfter + 1) * 1000));
      return tg('sendMessage', params);
    }
    throw err;
  }
}

function safeBuild(fn) {
  try {
    return fn();
  } catch (err) {
    log('report error:', err);
    return `⚠️ Не удалось собрать отчёт: <code>${String(err.message).replace(/[<>&]/g, '')}</code>`;
  }
}

function reportFor(kind) {
  if (kind === 'today') return safeBuild(() => buildTodayReport());
  if (kind === 'week') return safeBuild(() => buildWeekReport());
  return safeBuild(() => buildDailyReport(shiftDay(kzToday(), -1)));
}

const HELP = [
  '🤖 <b>DexterVerse — админ-бот</b>',
  '',
  `Каждый день в <b>${REPORT_TIME}</b> (Казахстан) присылаю итоги за прошедшие сутки.`,
  '',
  '/today — статистика за сегодня на текущий момент',
  '/yesterday — итоги за вчера',
  '/week — таблица за 7 дней',
  '/ratings — синхронизировать и показать оценки с IMDb',
  '/help — эта справка'
].join('\n');

// ---------- updates ----------
async function handleUpdate(u) {
  const msg = u.message;
  const cb = u.callback_query;
  const from = msg?.from || cb?.from;
  const chatId = msg?.chat?.id ?? cb?.message?.chat?.id;
  if (!from || chatId === undefined) return;

  const isAdmin = ADMIN_IDS.has(String(from.id));

  if (cb) {
    if (!isAdmin) {
      await tg('answerCallbackQuery', { callback_query_id: cb.id, text: '⛔ Доступ запрещён!', show_alert: true }).catch(() => {});
      return;
    }
    await tg('answerCallbackQuery', { callback_query_id: cb.id }).catch(() => {});
    await send(chatId, reportFor(cb.data));
    return;
  }

  if (!msg?.text) return;
  const cmd = msg.text.trim().split(/\s+/)[0].replace(/@.*$/, '').toLowerCase();

  if (!isAdmin) {
    if (msg.chat.type === 'private') {
      await send(chatId, '⛔ <b>Доступ запрещён.</b> Этот бот является закрытым инструментом аналитики только для владельца DexterVerse.', false);
    }
    log(`blocked unauthorized user ${from.id} (${from.username || 'no username'})`);
    return;
  }

  if (cmd === '/today' || cmd === '/stats') return void (await send(chatId, reportFor('today')));
  if (cmd === '/yesterday') return void (await send(chatId, reportFor('yesterday')));
  if (cmd === '/week') return void (await send(chatId, reportFor('week')));
  if (cmd === '/ratings' || cmd === '/sync_ratings') {
    await send(chatId, '⏳ <i>Синхронизирую оценки с IMDb...</i>');
    try {
      const res = await fetch(`${SITE_URL}/api/ratings?refresh=1`, { signal: AbortSignal.timeout(20000) });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Ошибка API');
      const r = json.ratings?.resurrection;
      const lines = [
        '⭐️ <b>Оценки IMDb успешно синхронизированы!</b>',
        '',
        `🎬 <b>Воскрешение (сериал):</b> ${r?.rating || '—'} (голосов: ${r?.voteCount ? Number(r.voteCount).toLocaleString('ru-RU') : '—'})`,
        `• 2 сезон, 1 серия: <b>${r?.episodes?.['2_1'] || '—'}</b>`,
        `• 2 сезон, 2 серия: <b>${r?.episodes?.['2_2'] || '—'}</b>`,
        `• 2 сезон, 3 серия: <b>${r?.episodes?.['2_3'] || '—'}</b>`,
        `• 2 сезон, 4 серия: <b>${r?.episodes?.['2_4'] || 'ещё нет'}</b>`,
        '',
        `🕒 <i>Обновлено: ${new Date(json.updatedAt).toLocaleTimeString('ru-RU')}</i>`
      ];
      return void (await send(chatId, lines.join('\n')));
    } catch (e) {
      return void (await send(chatId, `⚠️ Не удалось обновить оценки: ${e.message}`));
    }
  }
  await send(chatId, HELP);
}

let running = true;

async function pollLoop() {
  let offset = readState().offset || 0;
  let backoff = 1000;
  while (running) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] }, 60000);
      backoff = 1000;
      for (const u of updates) {
        offset = u.update_id + 1;
        try {
          await handleUpdate(u);
        } catch (err) {
          log('update error:', err.message);
        }
      }
      if (updates.length) writeState({ offset });
    } catch (err) {
      if (!running) break;
      if (err.code === 401) {
        log('Telegram rejected the token (401). Check TELEGRAM_BOT_TOKEN. Exiting.');
        process.exit(1);
      }
      if (err.code === 409) log('Another instance of this bot is polling (409). Retrying…');
      else log('poll error:', err.message);
      await new Promise((r) => setTimeout(r, backoff));
      backoff = Math.min(backoff * 2, 60000);
    }
  }
}

// ---------- daily scheduler ----------
function kzNowMinutes() {
  const d = new Date(Date.now() + 5 * 3600 * 1000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

let sending = false;
async function maybeSendDaily() {
  if (sending || ADMIN_IDS.size === 0) return;
  if (kzNowMinutes() < REPORT_H * 60 + REPORT_M) return;
  const day = shiftDay(kzToday(), -1);
  if (readState().lastDailyReport === day) return; // already sent (also survives restarts)

  sending = true;
  try {
    const text = safeBuild(() => buildDailyReport(day));
    let delivered = 0;
    for (const id of ADMIN_IDS) {
      try {
        await send(id, text);
        delivered++;
      } catch (err) {
        log(`daily report to ${id} failed:`, err.message);
      }
    }
    if (delivered > 0) {
      writeState({ lastDailyReport: day });
      log(`daily report for ${day} sent to ${delivered} admin(s)`);
    }
  } finally {
    sending = false;
  }
}

// ---------- new episode announcements ----------
let announcing = false;
async function maybeAnnounce() {
  if (!CHANNEL_ID || announcing) return;
  announcing = true;
  try {
    const res = await fetch(`${SITE_URL}/api/stream?action=released`, { signal: AbortSignal.timeout(15000) });
    const { episodes } = await res.json();
    if (!res.ok || !Array.isArray(episodes)) return;

    // First run: remember what is already out instead of announcing the whole show.
    if (!Array.isArray(readState().announced)) {
      if (episodes.length > 0) writeState({ announced: episodes.map((e) => e.id) });
      return;
    }
    for (const ep of pickNew(episodes, readState().announced)) {
      await tg('sendMessage', { chat_id: CHANNEL_ID, text: announcementText(ep), parse_mode: 'HTML' });
      writeState({ announced: [...readState().announced, ep.id] }); // a failed send stays unmarked and retries
      log(`announced episode ${ep.id}`);
    }
  } finally {
    announcing = false;
  }
}

// ---------- ratings sync ----------
let syncingRatings = false;
async function maybeSyncRatings() {
  if (syncingRatings) return;
  syncingRatings = true;
  try {
    const res = await fetch(`${SITE_URL}/api/ratings?refresh=1`, { signal: AbortSignal.timeout(20000) });
    if (res.ok) log('synced IMDb ratings');
  } catch (e) {
    log('sync ratings error:', e.message);
  } finally {
    syncingRatings = false;
  }
}

// ---------- start ----------
async function main() {
  const me = await tg('getMe');
  log(`started as @${me.username}; admins: ${[...ADMIN_IDS].join(', ') || 'none'}; daily report at ${REPORT_TIME} KZ; data: ${DATA_DIR}`);
  if (ADMIN_IDS.size === 0) {
    log('TELEGRAM_ADMIN_IDS is empty: send /start to the bot to learn your id, then add it to .env.bot and restart.');
  }

  await tg('setMyCommands', {
    commands: [
      { command: 'today', description: 'Статистика за сегодня' },
      { command: 'yesterday', description: 'Итоги за вчера' },
      { command: 'week', description: 'Последние 7 дней' },
      { command: 'ratings', description: 'Синхронизация оценок IMDb' },
      { command: 'help', description: 'Справка' }
    ]
  }).catch((err) => log('setMyCommands failed:', err.message));

  // First run: don't spam yesterday's report immediately unless explicitly wanted
  if (!readState().lastDailyReport && process.env.SEND_MISSED_REPORT !== '1') {
    const now = kzNowMinutes();
    if (now >= REPORT_H * 60 + REPORT_M) writeState({ lastDailyReport: shiftDay(kzToday(), -1) });
  }

  setInterval(() => { maybeSendDaily().catch((e) => log('scheduler error:', e.message)); }, 30000);
  maybeSendDaily().catch((e) => log('scheduler error:', e.message));
  setInterval(() => { maybeAnnounce().catch((e) => log('announce error:', e.message)); }, 5 * 60000);
  maybeAnnounce().catch((e) => log('announce error:', e.message));
  setInterval(() => { maybeSyncRatings().catch((e) => log('sync ratings error:', e.message)); }, 15 * 60000);
  maybeSyncRatings().catch((e) => log('sync ratings error:', e.message));
  await pollLoop();
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { running = false; log(`${sig}, stopping`); process.exit(0); });
}

main().catch((err) => {
  log('fatal:', err.message);
  process.exit(1);
});
