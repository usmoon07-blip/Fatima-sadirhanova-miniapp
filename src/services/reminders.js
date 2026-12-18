/* Bir martalik eslatmalar: belgilangan kundan keyin bot egasiga Telegram'da xabar yuboradi.
   Har biri Setting jadvalida belgilanadi va qayta yuborilmaydi. */
const { prisma } = require('../database/connection');

const REMINDERS = [
  {
    key: 'remind_neon_free_2027_01',
    // 2-yanvar, Toshkent vaqti 10:00 (UTC 05:00)
    at: Date.UTC(2027, 0, 2, 5, 0),
    to: ['8823567005'],
    text: [
      '🔔 <b>Eslatma: Neon bazasini bepul tarifga qaytarish vaqti</b>',
      '',
      "Yangi oy boshlandi — bazaning bepul limiti (5 GB) yangilandi. Endi Neon'ni bepul tarifga qaytarsangiz bo'ladi:",
      '',
      '1. Oching: https://console.neon.tech/app/billing',
      "2. <b>Change plan</b> → <b>Free</b> ni tanlang → tasdiqlang.",
      '',
      "Shundan keyin faqat Render uchun oyiga $7 to'lanadi.",
      '',
      "⚠️ Agar keyin Admin Panel'da «Serverda xatolik» chiqsa — demak trafik yana limitdan oshgan, Launch tarifiga qaytaring.",
    ].join('\n'),
  },
];

async function checkReminders(bot) {
  if (!bot) return;
  for (const r of REMINDERS) {
    if (Date.now() < r.at) continue;
    try {
      if (await prisma.setting.findUnique({ where: { key: r.key } })) continue;
      for (const id of r.to) await bot.api.sendMessage(id, r.text, { parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
      await prisma.setting.create({ data: { key: r.key, value: new Date().toISOString() } });
      console.log(`🔔 Eslatma yuborildi: ${r.key}`);
    } catch (e) {
      console.warn(`⚠️ Eslatma (${r.key}) yuborilmadi:`, e.message);
    }
  }
}

/** Soatiga bir marta tekshiradi (bazaga faqat eslatma vaqti kelganda murojaat qiladi) */
function startReminders(bot) {
  const tick = () => checkReminders(bot).catch(() => {});
  setTimeout(tick, 60 * 1000).unref();
  setInterval(tick, 60 * 60 * 1000).unref();
}

module.exports = { startReminders, checkReminders, REMINDERS };
