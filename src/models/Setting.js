const { prisma } = require('../database/connection');
const config = require('../config/default');

/** Admin Paneldan o'zgartiriladigan sozlamalar. Bazada bo'lmasa — .env dagi qiymat ishlatiladi */
const DEFAULTS = {
  cardNumber: () => config.shop.cardNumber,
  cardHolder: () => config.shop.cardHolder,
  paymentNote: () => '',
  // Mijoz imkoniyatlari (Admin Panel → Sozlamalar): 'on' / 'off'
  featureQuestions: () => (config.features.questions ? 'on' : 'off'),
  featureReviews: () => (config.features.reviews ? 'on' : 'off'),
  // Onboarding (Admin Panel → Onboarding): JSON — [{ image, title: {uz,ru,en}, text: {uz,ru,en} }] × 3. Bo'sh — standart
  onboarding: () => '',
};

const KEYS = Object.keys(DEFAULTS);

const Setting = {
  KEYS,

  async getAll() {
    const rows = await prisma.setting.findMany({ where: { key: { in: KEYS } } });
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return Object.fromEntries(KEYS.map((k) => [k, map[k] ?? DEFAULTS[k]() ?? '']));
  },

  async setMany(values) {
    const ops = Object.entries(values)
      .filter(([k]) => KEYS.includes(k))
      .map(([key, value]) => prisma.setting.upsert({
        where: { key },
        update: { value: String(value ?? '') },
        create: { key, value: String(value ?? '') },
      }));
    await prisma.$transaction(ops);
    return Setting.getAll();
  },

  /** Onboarding ekranlari (bo'sh bo'lsa — Mini App'dagi standart) */
  async onboarding() {
    const s = await Setting.getAll();
    try {
      const v = JSON.parse(s.onboarding || 'null');
      return Array.isArray(v) ? v : null;
    } catch {
      return null;
    }
  },

  /** Savol yuborish va izoh qoldirish yoqilganmi */
  async features() {
    const s = await Setting.getAll();
    return { questions: s.featureQuestions === 'on', reviews: s.featureReviews === 'on' };
  },

  /** Mijozga ko'rsatiladigan to'lov ma'lumotlari */
  async payment() {
    const s = await Setting.getAll();
    return { cardNumber: s.cardNumber, cardHolder: s.cardHolder, note: s.paymentNote };
  },
};

module.exports = Setting;
