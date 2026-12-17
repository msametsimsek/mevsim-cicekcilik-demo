export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

function errorMessage(status: number, data: unknown): string {
  if (status < 500 && data && typeof data === 'object') {
    const body = data as Record<string, unknown>;
    const failures = body.Failures ?? body.failures;
    if (Array.isArray(failures)) {
      const messages = failures.flatMap(item => {
        const value = item?.ErrorMessage ?? item?.errorMessage;
        return typeof value === 'string' && value.trim() ? [value] : [];
      });
      if (messages.length) return messages.join(' · ');
    }
    const detail = body.Detail ?? body.detail;
    if (typeof detail === 'string' && detail.trim() && status < 500) return detail;
  }
  if (status === 400) return 'Gönderilen bilgileri kontrol edin.';
  if (status === 401) return 'Giriş bilgileri veya işlem yetkisi geçersiz.';
  if (status === 403) return 'Bu işlem için erişim izniniz bulunmuyor.';
  if (status === 404) return 'İstenen kayıt bulunamadı.';
  if (status === 429) return 'Çok fazla istek gönderildi. Daha sonra tekrar deneyin.';
  return `İşlem tamamlanamadı (HTTP ${status}).`;
}

export function unwrap<T>(response: { status: number; data: T }): T {
  if (response.status < 200 || response.status >= 300) {
    throw new ApiError(response.status, errorMessage(response.status, response.data));
  }
  return response.data;
}

export function describeError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')) return 'İstek zaman aşımına uğradı.';
  if (error instanceof TypeError) return 'Sunucuya bağlanılamadı. Bağlantınızı ve sunucu erişimini kontrol edin.';
  if (error instanceof SyntaxError) return 'Sunucudan geçersiz yanıt alındı.';
  return error instanceof Error ? error.message : 'İşlem tamamlanamadı.';
}
