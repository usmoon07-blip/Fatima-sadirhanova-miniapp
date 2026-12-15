import { useRef, useState } from 'react';
import { ImageUp, LoaderCircle } from 'lucide-react';
import { api } from '../api';

const MAX_SIDE = 1600; // Mini App uchun yetarli o'lcham
const QUALITY = 0.86;

/** Telefon galereyasidagi katta rasmni yuklashdan oldin kichraytirib, JPG qilamiz.
 *  Brauzer rasmni o'qiy olmasa (masalan, ba'zi HEIC) — asl fayl o'zi yuboriladi. */
async function shrink(file) {
  try {
    const url = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    URL.revokeObjectURL(url);
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    // Kichik va oddiy formatdagi rasm — o'zgartirmasdan
    if (scale === 1 && file.size < 1.5 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(file.type)) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) return file;
    const name = (file.name || 'rasm').replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], name, { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

export default function ImageInput({ value, onChange }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const { url } = await api.upload(await shrink(file));
      onChange(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="image-input">
      <div className="image-preview" onClick={() => fileRef.current?.click()}>
        {value ? <img src={value} alt="" /> : <span>Rasm yo'q</span>}
      </div>
      <div className="image-controls">
        <button type="button" className="btn btn-outline" onClick={() => fileRef.current?.click()} disabled={uploading}>
          {uploading ? <LoaderCircle size={16} className="spin" /> : <ImageUp size={16} />} {uploading ? 'Yuklanmoqda...' : 'Rasm tanlash (galereya)'}
        </button>
        <input value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="yoki rasm havolasini qo'ying" />
        {error && <div className="error-text">{error}</div>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
    </div>
  );
}
