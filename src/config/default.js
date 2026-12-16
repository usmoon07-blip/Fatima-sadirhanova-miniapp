const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const config = {
  port: num(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL,
  isProduction: process.env.NODE_ENV === 'production',
  devAllowBrowser: process.env.DEV_ALLOW_BROWSER === 'true',
  uploadsDir: path.join(__dirname, '..', '..', 'uploads'),
  adminDist: path.join(__dirname, '..', '..', 'admin', 'dist'),
  /** Serverning ommaviy manzili (Render o'zi RENDER_EXTERNAL_URL beradi). Bo'lsa — webhook, bo'lmasa — polling */
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, ''),
  /** Ruxsat etilgan saytlar (vergul bilan). Bo'sh bo'lsa — hammasiga ruxsat */
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean),

  bot: {
    token: (process.env.BOT_TOKEN || '').trim(),
    /** Bot egasi (Telegram user ID) — yangi arizalar va cheklar shu odamga keladi */
    // Bot egalari: bir nechtasi vergul bilan (masalan "816069987,8823567005"). Xabarlar hammasiga boradi.
    ownerIds: String(process.env.OWNER_ID || '816069987,8823567005').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean),
    webAppUrl: (process.env.WEBAPP_URL || '').trim().replace(/\/+$/, ''),
  },

  admin: {
    password: process.env.ADMIN_PASSWORD || 'fatima2026',
    jwtSecret: process.env.JWT_SECRET || 'change-me-please',
    tokenTtl: '7d',
    maxLoginAttempts: 5,
    lockMinutes: 15,
  },

  shop: {
    name: process.env.SHOP_NAME || 'Fatima Sadirkhanova',
    tagline: process.env.SHOP_TAGLINE || 'PATISSERIE',
    phone: process.env.SHOP_PHONE || '',
    adminUsername: (process.env.ADMIN_USERNAME || '').replace(/^@/, '').trim(),
    authorTelegram: (process.env.AUTHOR_TELEGRAM || 'fatima_sadirkhanova').replace(/^@/, '').trim(),
    authorInstagram: (process.env.AUTHOR_INSTAGRAM || 'fatima_sadirkhanova').replace(/^@/, '').trim(),
    cardNumber: process.env.CARD_NUMBER || '',
    cardHolder: process.env.CARD_HOLDER || '',
  },

};

// Mijoz imkoniyatlari (standart qiymat). Asosiy boshqaruv: Admin Panel → Sozlamalar → «Mijoz imkoniyatlari»
config.features = {
  questions: (process.env.FEATURE_QUESTIONS || 'off').trim().toLowerCase() === 'on',
  reviews: (process.env.FEATURE_REVIEWS || 'off').trim().toLowerCase() === 'on',
};
config.webAppIsHttps = config.bot.webAppUrl.startsWith('https://');

module.exports = config;
