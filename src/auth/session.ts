import { authLogin, authDetail, authRefreshToken, authRevokeToken, authChangePassword } from '../api/generated/mevsim';
import type { LoggedDto, UserDto, LoginCommand, ChangePasswordCommand } from '../api/generated/models';
import { ApiError, unwrap } from '../api/response';

type Credentials = { accessToken: string; refreshToken: string; expiresAt: string };
type Session = Credentials & { user: UserDto };
const STORAGE_KEY = 'mevsim-admin-session-v1';
let current: Session | null = null;
let epoch = 0;
let refreshing: Promise<Session> | null = null;
let restoring: Promise<void> | null = null;
let notice = '';
const listeners = new Set<() => void>();
export const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
// Only per-tab sessionStorage; no password, user profile, order data or localStorage.
export const getUser = () => current?.user ?? null;
export const getNotice = () => notice;
export const isAdmin = (user: UserDto | null) => Array.isArray(user?.roles) && user.roles.includes('admin');
function credentials(data: unknown): Credentials {
  if (!data || typeof data !== 'object') throw new Error('Oturum yanıtı eksik veya geçersiz.');
  const d = data as Partial<Credentials>;
  if (typeof d.accessToken !== 'string' || !d.accessToken || typeof d.refreshToken !== 'string' || !d.refreshToken || typeof d.expiresAt !== 'string' || !Number.isFinite(Date.parse(d.expiresAt))) {
    throw new Error('Oturum yanıtı eksik veya geçersiz.');
  }
  return { accessToken: d.accessToken, refreshToken: d.refreshToken, expiresAt: d.expiresAt };
}
function readStored(): Credentials | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(STORAGE_KEY);
    return raw ? credentials(JSON.parse(raw)) : null;
  } catch { clearStored(); return null; }
}
function clearStored() {
  try { globalThis.sessionStorage?.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
}
function saveStored(value: Credentials) {
  try { globalThis.sessionStorage?.setItem(STORAGE_KEY, JSON.stringify(credentials(value))); } catch { /* fall back to memory */ }
}
function publish(value: Session | null, message = '') {
  current = value;
  notice = message;
  if (value) saveStored(value); else clearStored();
  listeners.forEach(listener => listener());
}
function invalidate(message = '') {
  epoch++;
  refreshing = null;
  restoring = null;
  publish(null, message);
}
function validateUser(user: UserDto | undefined): UserDto {
  if (!user || user.isActive === false || !Array.isArray(user.roles) || !user.roles.some(role => role === 'admin' || role === 'staff')) {
    throw new ApiError(403, 'Bu hesap yönetim paneline erişemez.');
  }
  return user;
}
function validateSession(data: LoggedDto): Session {
  return { ...credentials(data), user: validateUser(data.user) };
}
const requestOptions = (token?: string): RequestInit => ({
  headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  cache: 'no-store', credentials: 'omit', redirect: 'error',
  signal: AbortSignal.timeout(20000),
});
function assertEpoch(expected: number) {
  if (expected !== epoch) throw new ApiError(401, 'Oturum değişti. Lütfen tekrar giriş yapın.');
}
function requireTrue(data: unknown) {
  if (data !== true && data !== 'true') throw new Error('Sunucu işlemi onaylamadı.');
}
async function revokeBestEffort(value: Credentials) {
  try { await authRevokeToken({ refreshToken: value.refreshToken }, {...requestOptions(value.accessToken), keepalive: true}); } catch { /* best effort */ }
}
export async function login(command: LoginCommand) {
  const started = ++epoch;
  refreshing = null; restoring = null;
  publish(null);
  const response = unwrap(await authLogin(command, requestOptions()));
  const issued = credentials(response);
  try {
    validateUser(response.user);
    assertEpoch(started);
    const user = validateUser(unwrap(await authDetail(requestOptions(issued.accessToken))));
    assertEpoch(started);
    publish({ ...issued, user });
  } catch (error) {
    await revokeBestEffort(issued);
    throw error;
  }
}
/** On reload never trust stored tokens or roles without checking Auth/Detail server-side.
 * If expiry or 401 requires rotation, rotate only once and verify the new access token.
 */
export function restoreAdminSession(): Promise<void> {
  if (restoring) return restoring;
  if (current) return Promise.resolve();
  const stored = readStored();
  if (!stored) return Promise.resolve();
  const started = epoch;
  let token = stored;
  let rotated = false;
  const task = (async () => {
    try {
      if (Date.parse(token.expiresAt) > Date.now() + 30000) {
        const detail = await authDetail(requestOptions(token.accessToken));
        assertEpoch(started);
        if (Number(detail.status) !== 401) {
          publish({ ...token, user: validateUser(unwrap(detail)) });
          return;
        }
      }
      assertEpoch(started);
      const response = unwrap(await authRefreshToken({ refreshToken: token.refreshToken }, requestOptions()));
      token = credentials(response);
      rotated = true;
      assertEpoch(started);
      validateUser(response.user);
      const user = validateUser(unwrap(await authDetail(requestOptions(token.accessToken))));
      assertEpoch(started);
      publish({ ...token, user });
    } catch {
      if (started === epoch) invalidate('Oturum doğrulanamadı. Lütfen tekrar giriş yapın.');
      if (rotated) await revokeBestEffort(token);
    }
  })();
  restoring = task;
  void task.finally(() => { if (restoring === task) restoring = null; });
  return task;
}
function refresh(): Promise<Session> {
  if (refreshing) return refreshing;
  const previous = current;
  if (!previous) return Promise.reject(new ApiError(401, 'Oturumunuz sona erdi.'));
  const started = epoch;
  const task = (async () => {
    try {
      const next = validateSession(unwrap(await authRefreshToken({ refreshToken: previous.refreshToken }, requestOptions())));
      if (started === epoch) publish(next);
      return next;
    } catch (error) {
      if (started === epoch) invalidate('Oturum yenilenemedi. Lütfen tekrar giriş yapın.');
      throw error;
    }
  })();
  refreshing = task;
  const clear = () => { if (refreshing === task) refreshing = null; };
  void task.then(clear, clear);
  return task;
}
type ApiResponse<T> = { status: number; data: T };
/** Only reads opt into a single 401 retry. Mutations are never replayed automatically. */
export async function authorized<T>(call: (options: RequestInit) => Promise<ApiResponse<T>>, retryRead = false): Promise<T> {
  const started = epoch;
  let session = current;
  if (!session) throw new ApiError(401, 'Önce giriş yapın.');
  if (refreshing || Date.parse(session.expiresAt) <= Date.now() + 30000) session = await refresh();
  assertEpoch(started);
  let response = await call(requestOptions(session.accessToken));
  assertEpoch(started);
  if (response.status === 401 && retryRead) {
    const latest = current;
    session = latest && latest.accessToken !== session.accessToken ? latest : await refresh();
    assertEpoch(started);
    response = await call(requestOptions(session.accessToken));
    assertEpoch(started);
  }
  if (response.status === 401 && current?.accessToken === session.accessToken) invalidate('Oturumunuz sona erdi. Lütfen tekrar giriş yapın.');
  return unwrap(response);
}
export async function logout(message = '') {
  const previous = current ?? readStored();
  const pending = refreshing;
  invalidate(message);
  const closedEpoch = epoch;
  if (!previous) return;
  try {
    const latest = pending ? await pending : previous;
    requireTrue(unwrap(await authRevokeToken({ refreshToken: latest.refreshToken }, {...requestOptions(latest.accessToken), keepalive: true})));
  } catch (error) {
    if (epoch === closedEpoch) publish(null, `${message ? message + ' ' : ''}Yerel oturum kapatıldı ancak sunucudaki oturum iptali doğrulanamadı.`);
    throw error;
  }
}
/** Called only when the actual route is outside /admin, not on React unmount or reload. */
export function leaveAdminArea() {
  if (current || readStored() || restoring) void logout().catch(() => {});
}
export async function changePassword(command: ChangePasswordCommand) {
  requireTrue(await authorized(options => authChangePassword(command, options)));
  try { await logout('Parolanız değiştirildi. Yeni parolanızla giriş yapın.'); } catch { /* local session already cleared */ }
}
