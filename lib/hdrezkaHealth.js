// What went wrong when HDRezka (or the Cinemar player behind it) did not answer, in terms the
// site can act on. Pure functions: used by the API route and by its tests.

/** Cloudflare "Just a moment" / bot-check pages and similar walls in front of the source. */
const CHALLENGE_MARKERS = /just a moment|challenge-platform|verify you are human|attention required/i;

/**
 * @param {{ status?: number, mitigated?: string|null, body?: string, timedOut?: boolean }} r
 * @returns {{ ok: boolean, reason?: 'challenge'|'blocked'|'moved'|'unavailable'|'timeout' }}
 */
export function classifyUpstream({ status = 0, mitigated = null, body = '', timedOut = false } = {}) {
  if (timedOut) return { ok: false, reason: 'timeout' };
  if (mitigated === 'challenge' || CHALLENGE_MARKERS.test(String(body).slice(0, 4000))) return { ok: false, reason: 'challenge' };
  if (status >= 200 && status < 300) return { ok: true };
  if (status === 401 || status === 403 || status === 429 || status === 451) return { ok: false, reason: 'blocked' };
  if (status === 404 || status === 410 || (status >= 300 && status < 400)) return { ok: false, reason: 'moved' };
  return { ok: false, reason: 'unavailable' };
}

const MESSAGES = {
  challenge: 'HDRezka закрыл доступ защитой от ботов',
  blocked: 'HDRezka не пускает наш сервер',
  moved: 'Страница сериала на HDRezka изменилась или удалена',
  timeout: 'HDRezka слишком долго не отвечает',
  unavailable: 'HDRezka сейчас недоступен',
  parse: 'HDRezka изменил страницу, плеер не найден'
};

export const reasonMessage = (reason) => MESSAGES[reason] || MESSAGES.unavailable;

/** Failure that already happened: kept briefly so a crowd of viewers does not hammer a closed door. */
export class UpstreamError extends Error {
  constructor(reason, detail = '') {
    super(`${reason}${detail ? `: ${detail}` : ''}`);
    this.name = 'UpstreamError';
    this.reason = reason;
  }
}
