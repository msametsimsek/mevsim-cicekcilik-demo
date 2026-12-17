// First-party preference only; not a tracking ID and never contains order or account data.
export const CONSENT_KEY = 'mevsim-cookie-preferences-v1';
export const CONSENT_VERSION = 1;
export const CONSENT_DAYS = 180;
export const CONSENT_TTL = CONSENT_DAYS * 24 * 60 * 60 * 1000;
export type CookiePreference = { version: number; externalMap: boolean; decidedAt: number };
export function parsePreference(raw: string | null, now = Date.now()): CookiePreference | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (data?.version !== CONSENT_VERSION || typeof data.externalMap !== 'boolean' ||
        typeof data.decidedAt !== 'number' || !Number.isFinite(data.decidedAt) ||
        data.decidedAt > now || now - data.decidedAt >= CONSENT_TTL) return null;
    return { version: CONSENT_VERSION, externalMap: data.externalMap, decidedAt: data.decidedAt };
  } catch { return null; }
}
export function makePreference(externalMap: boolean, now = Date.now()): CookiePreference {
  return { version: CONSENT_VERSION, externalMap, decidedAt: now };
}
export function readPreference() {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    const value = parsePreference(raw);
    if (raw && !value) localStorage.removeItem(CONSENT_KEY);
    return value;
  } catch { return null; }
}
export function writePreference(value: CookiePreference) {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify(value)); } catch { /* current page memory remains active */ }
}
