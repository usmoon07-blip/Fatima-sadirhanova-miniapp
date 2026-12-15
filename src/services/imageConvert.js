/* iPhone rasmlari (HEIC/HEIF) Android va Chrome'da ko'rinmaydi — ularni JPG'ga aylantiramiz. */
const heicConvert = require('heic-convert');

function isHeic(buf, mime) {
  if (/heic|heif/i.test(mime || '')) return true;
  // Fayl boshidagi belgi: ....ftypheic / ftypheix / ftypmif1 / ftyphevc
  const brand = buf && buf.length > 12 ? buf.slice(4, 12).toString('latin1') : '';
  return /^ftyp(heic|heix|hevc|hevx|mif1|msf1)$/.test(brand);
}

/** { mimeType, data } — kerak bo'lsa JPG'ga aylantirilgan holda */
async function normalizeImage(data, mimeType) {
  if (!isHeic(data, mimeType)) return { data, mimeType: mimeType && mimeType !== 'application/octet-stream' ? mimeType : 'image/jpeg' };
  const out = await heicConvert({ buffer: data, format: 'JPEG', quality: 0.85 });
  return { data: Buffer.from(out), mimeType: 'image/jpeg' };
}

module.exports = { normalizeImage, isHeic };
