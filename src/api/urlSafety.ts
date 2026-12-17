// Only approved first-party/media service origins may load images automatically.
// Add a new origin only after verifying the provider, cookie use and data transfer.
const approvedMediaOrigins = new Set([
  'https://statik.megriva.com',
  'https://gateway.megriva.com',
  'https://www.corumcicekcim.com',
  'https://corumcicekcim.com',
]);
export function safeExternalUrl(value?: string | null): string | undefined {
  if (!value || typeof value !== 'string') return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* invalid */ }
}
export function safeMediaUrl(value?: string | null): string | undefined {
  const safe = safeExternalUrl(value);
  if (!safe) return;
  const origin = new URL(safe).origin;
  if (approvedMediaOrigins.has(origin) || (typeof location !== 'undefined' && origin === location.origin)) return safe;
}
