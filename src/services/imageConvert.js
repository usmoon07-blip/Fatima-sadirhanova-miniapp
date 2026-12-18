/* iPhone rasmlari (HEIC/HEIF) Android va Chrome'da ko'rinmaydi — ularni JPG'ga aylantiramiz. */
const heicConvert = require('heic-convert');
const sharp = require('sharp');

const MAX_SIDE = 1600; // Mini App uchun yetarli; bazada joy va trafikni tejaydi
const QUALITY = 80;

function isHeic(buf, mime) {
  if (/heic|heif/i.test(mime || '')) return true;
  // Fayl boshidagi belgi: ....ftypheic / ftypheix / ftypmif1 / ftyphevc
  const brand = buf && buf.length > 12 ? buf.slice(4, 12).toString('latin1') : '';
  return /^ftyp(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand);
}

/** { mimeType, data } — kerak bo'lsa JPG'ga aylantirilgan holda */
async function normalizeImage(data, mimeType) {
  let buf = data;
  let type = mimeType && mimeType !== 'application/octet-stream' ? mimeType : 'image/jpeg';
  if (isHeic(buf, type)) {
    buf = Buffer.from(await heicConvert({ buffer: buf, format: 'JPEG', quality: 0.85 }));
    type = 'image/jpeg';
  }
  return shrinkImage(buf, type);
}

/** Katta rasmni kichraytiradi (eng uzun tomoni 1600px) va siqadi. GIF va kichik rasmlar o'zgarmaydi */
async function shrinkImage(data, mimeType) {
  if (/gif/i.test(mimeType)) return { data, mimeType };
  try {
    const img = sharp(data, { failOn: 'none' }).rotate();
    const meta = await img.metadata();
    const big = Math.max(meta.width || 0, meta.height || 0) > MAX_SIDE;
    if (!big && data.length < 350 * 1024) return { data, mimeType };
    const resized = img.resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true });
    // Shaffof PNG — PNG qoladi, qolganlari JPG
    const out = meta.hasAlpha && /png/i.test(mimeType)
      ? { data: await resized.png({ compressionLevel: 9 }).toBuffer(), mimeType: 'image/png' }
      : { data: await resized.jpeg({ quality: QUALITY, mozjpeg: true }).toBuffer(), mimeType: 'image/jpeg' };
    return out.data.length < data.length ? out : { data, mimeType };
  } catch {
    return { data, mimeType };
  }
}

module.exports = { normalizeImage, shrinkImage, isHeic };
