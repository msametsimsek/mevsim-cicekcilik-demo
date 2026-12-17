import { Flower2 } from 'lucide-react';
import { safeImage } from '../api/storeApi';
import { useState } from 'react';
export function StoreState({ loading, error, retry, empty }: { loading?: boolean; error?: string; retry?: () => void; empty?: string }) {
  if (!loading && !error && !empty) return null;
  return <div className="store-state" role={error ? 'alert' : 'status'}>{loading ? 'Yükleniyor…' : error || empty}{error && retry && <button type="button" className="btn btn-outline" onClick={retry}>Tekrar dene</button>}</div>;
}
function Image({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <div className={`store-image-placeholder ${className ?? ''}`} role="img" aria-label="Görsel mevcut değil"><Flower2 strokeWidth={1.2}/></div>
    : <img className={className} src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}/>;
}
export function StoreImage({ url, alt = '', className }: { url?: string | null; alt?: string; className?: string }) {
  const src = safeImage(url);
  return src ? <Image key={src} src={src} alt={alt} className={className}/> : <div className={`store-image-placeholder ${className ?? ''}`} role="img" aria-label="Görsel mevcut değil"><Flower2 strokeWidth={1.2}/></div>;
}
