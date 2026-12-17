import { authLogin, authDetail, authRefreshToken, authRevokeToken, authChangePassword } from '../api/generated/mevsim';
import type { LoggedDto, UserDto, LoginCommand, ChangePasswordCommand } from '../api/generated/models';
import { ApiError, unwrap } from '../api/response';

type Session = { accessToken: string; refreshToken: string; expiresAt: string; user: UserDto };
let current: Session | null = null;
let epoch = 0;
let refreshing: Promise<Session> | null = null;
let notice = '';
const listeners = new Set<() => void>();
export const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
// Do not expose tokens to React components. Session remains in memory only.
export const getUser = () => current?.user ?? null;
export const getNotice = () => notice;
export const isAdmin = (user: UserDto | null) => user?.roles?.includes('admin') === true;
function publish(value: Session | null, message = '') {
  current = value;
  notice = message;
  listeners.forEach(listener => listener());
}
function invalidate(message = '') {
  epoch++;
  refreshing = null;
  publish(null, message);
}
function validateUser(user: UserDto | undefined): UserDto {
  if (!user || user.isActive === false || !user.roles?.some(role => role === 'admin' || role === 'staff')) {
    throw new ApiError(403, 'Bu hesap yönetim paneline erişemez.');
  }
  return user;
}
function validateSession(data: LoggedDto): Session {
  if (!data || typeof data.accessToken !== 'string' || !data.accessToken || typeof data.refreshToken !== 'string' || !data.refreshToken || typeof data.expiresAt !== 'string' || !Number.isFinite(Date.parse(data.expiresAt))) {
    throw new Error('Oturum yanıtı eksik veya geçersiz.');
  }
  return { accessToken: data.accessToken, refreshToken: data.refreshToken, expiresAt: data.expiresAt, user: validateUser(data.user) };
}
const requestOptions = (token?: string): RequestInit => ({
  headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  cache: 'no-store',
  signal: AbortSignal.timeout(20000),
});
function assertEpoch(expected: number) {
  if (expected !== epoch) throw new ApiError(401, 'Oturum değişti. Lütfen tekrar giriş yapın.');
}
function requireTrue(data: unknown) {
  if (data !== true && data !== 'true') throw new Error('Sunucu işlemi onaylamadı.');
}

export async function login(command: LoginCommand) {
  const started = ++epoch;
  refreshing = null;
  publish(null);
  const session = validateSession(unwrap(await authLogin(command, requestOptions())));
  try {
    assertEpoch(started);
    const user = validateUser(unwrap(await authDetail(requestOptions(session.accessToken))));
    assertEpoch(started);
    publish({ ...session, user });
  } catch (error) {
    // Do not leave a newly issued refresh token active if verification fails.
    try { await authRevokeToken({ refreshToken: session.refreshToken }, requestOptions(session.accessToken)); } catch { /* best effort */ }
    throw error;
  }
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
      // Rotation may have succeeded server-side even after a network error; never retry the old token.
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
/** Use actual Orval functions, never handcrafted endpoint URLs. Only read operations opt into one 401 retry. */
export async function authorized<T>(call: (options: RequestInit) => Promise<ApiResponse<T>>, retryRead = false): Promise<T> {
  const started = epoch;
  let session = current;
  if (!session) throw new ApiError(401, 'Önce giriş yapın.');
  if (refreshing || Date.parse(session.expiresAt) <= Date.now() + 30000) session = await refresh();
  assertEpoch(started);
  let response = await call(requestOptions(session.accessToken));
  assertEpoch(started);
  if (response.status === 401 && retryRead) {
    // Another request may already have rotated this token. Do not refresh it twice.
    const latest = current;
    session = latest && latest.accessToken !== session.accessToken ? latest : await refresh();
    assertEpoch(started);
    response = await call(requestOptions(session.accessToken));
    assertEpoch(started);
  }
  return unwrap(response);
}

export async function logout(message = '') {
  const previous = current;
  const pending = refreshing;
  invalidate(message);
  const closedEpoch = epoch;
  if (!previous) return;
  try {
    const latest = pending ? await pending : previous;
    requireTrue(unwrap(await authRevokeToken({ refreshToken: latest.refreshToken }, requestOptions(latest.accessToken))));
  } catch (error) {
    // Local sign-out already happened. Do not imply the server revoke succeeded.
    if (epoch === closedEpoch) publish(null, `${message ? message + ' ' : ''}Yerel oturum kapatıldı ancak sunucudaki oturum iptali doğrulanamadı.`);
    throw error;
  }
}

export async function changePassword(command: ChangePasswordCommand) {
  requireTrue(await authorized(options => authChangePassword(command, options)));
  // Backend may revoke sessions on change; local credentials must not survive.
  try { await logout('Parolanız değiştirildi. Yeni parolanızla giriş yapın.'); } catch { /* local session already cleared */ }
}
