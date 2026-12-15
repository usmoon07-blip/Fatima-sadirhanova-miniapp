import { useEffect, useState } from 'react';
import { mediaUrl } from '../lib/api';

/** Rasm: yuklanguncha shimmer, xato bo'lsa chiroyli zaxira fon.
 *  Manzil o'zgarsa (masalan, serverdan yangi rasm kelsa) — qaytadan yuklanadi. */
export default function Img({ src, alt = '', className = '', emoji = '🧁', eager = false }) {
  const [state, setState] = useState(src ? 'loading' : 'error');
  useEffect(() => { setState(src ? 'loading' : 'error'); }, [src]);
  return (
    <div className={`img ${state} ${className}`}>
      {src && state !== 'error' && (
        <img
          key={src}
          src={mediaUrl(src)}
          alt={alt}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('ready')}
          onError={() => setState('error')}
        />
      )}
      {state === 'error' && <span className="img-fallback" aria-hidden>{emoji}</span>}
    </div>
  );
}
