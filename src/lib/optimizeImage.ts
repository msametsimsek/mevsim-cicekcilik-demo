// Browser-only image preparation; no network requests and no dependencies.
export const PHOTO_INPUT_LIMIT = 20 * 1024 * 1024;
export const GIF_LIMIT = 5 * 1024 * 1024;
export const MAX_PHOTO_EDGE = 1600;
export const PHOTO_TARGET = 350 * 1024;
export const PHOTO_OUTPUT_LIMIT = 700 * 1024;
const MAX_PIXELS = 48_000_000;
export const IMAGE_MIME_TYPES = 'image/jpeg,image/png,image/webp,image/gif';

export function validateImageSelection(file: File) {
  const max = file.type === 'image/gif' ? GIF_LIMIT : PHOTO_INPUT_LIMIT;
  if (!IMAGE_MIME_TYPES.split(',').includes(file.type) || !file.size || file.size > max) {
    throw new Error('JPG, PNG veya WebP (en fazla 20 MB), GIF (en fazla 5 MB) seçin.');
  }
}

function encode(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve, reject) => {
    try { canvas.toBlob(resolve, type, quality); }
    catch { reject(new Error('Görsel sıkıştırılamadı.')); }
  });
}

export async function optimizeImage(file: File): Promise<File> {
  validateImageSelection(file);
  const url = URL.createObjectURL(file);
  let canvas: HTMLCanvasElement | undefined;
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error('Görsel açılamadı. Geçerli bir fotoğraf seçin.'); });
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > MAX_PIXELS) {
      throw new Error('Görselin çözünürlüğü çok büyük. En fazla 48 megapiksel seçin.');
    }
    // Keep animated GIFs as-is rather than silently flattening them.
    if (file.type === 'image/gif') return file;
    let scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(width, height));
    // A small, correctly sized original needs no extra lossy encoding.
    if (scale === 1 && file.size <= PHOTO_TARGET) return file;
    canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Tarayıcı görsel sıkıştırmayı desteklemiyor.');
    let best: Blob | null = null;
    for (let step = 0; step < 6; step++) {
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.84, 0.76, 0.68]) {
        let blob = await encode(canvas, 'image/webp', quality);
        // Browsers without WebP encoding may return PNG. JPEG inputs can use JPEG instead.
        if (!blob || blob.type !== 'image/webp') {
          const fallback = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
          blob = await encode(canvas, fallback, quality);
          if (blob?.type !== fallback) blob = null;
        }
        if (!blob?.size) continue;
        if (!best || blob.size < best.size) best = blob;
        if (blob.size <= PHOTO_TARGET) return outputFile(file, blob);
      }
      if (best && best.size <= PHOTO_OUTPUT_LIMIT) return outputFile(file, best);
      scale *= 0.8;
    }
    throw new Error('Görsel 700 KB sınırına küçültülemedi. Daha küçük bir fotoğraf seçin.');
  } finally {
    URL.revokeObjectURL(url);
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
}

function outputFile(original: File, blob: Blob) {
  const base = original.name.replace(/\.[^.]+$/, '') || 'gorsel';
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png';
  return new File([blob], base + '.' + ext, { type: blob.type, lastModified: Date.now() });
}
