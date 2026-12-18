import { useEffect, useRef, useState } from 'react';
import { describeError, ApiError } from './response';
type Result<T> = { key: string; data?: T; error?: string; errorStatus?: number; loading: boolean };
/** No stale records are retained when query parameters change. */
export function useStoreRequest<T>(key: string | null, load: (signal: AbortSignal) => Promise<T>, debounceMs = 0) {
  const requested = useRef(load);
  requested.current = load;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: '', loading: false });
  const requestKey = JSON.stringify([key, revision]);
  useEffect(() => {
    if (key === null) return;
    const controller = new AbortController();
    const loadCurrent = requested.current;
    let alive = true;
    let timeout: ReturnType<typeof setTimeout>;
    setResult({ key: requestKey, loading: true });
    const timer = setTimeout(async () => {
      timeout = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), 15000);
      try {
        const data = await loadCurrent(controller.signal);
        if (alive) setResult({ key: requestKey, data, loading: false });
      } catch (error) {
        if (alive) setResult({ key: requestKey, error: describeError(error), errorStatus: error instanceof ApiError ? error.status : undefined, loading: false });
      } finally { clearTimeout(timeout); }
    }, debounceMs);
    return () => { alive = false; clearTimeout(timer); clearTimeout(timeout); controller.abort(); };
  }, [key, requestKey, debounceMs]);
  const current: Result<T> = key === null ? { key: requestKey, loading: false } :
    result.key === requestKey ? result : { key: requestKey, loading: true };
  return { ...current, retry: () => setRevision(r => r + 1) };
}
