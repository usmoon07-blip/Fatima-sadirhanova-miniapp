/* Bir martalik tuzatishlar: server ishga tushganda bajariladi, har biri Setting jadvalida belgilanadi
   va qayta ishlamaydi (Admin Panelda keyin qilingan o'zgarishlar ustidan yozilmaydi). */
const { prisma } = require('../database/connection');

const FIXES = [
  {
    // Makaronterapiya kursining yangi yopiq kanal havolasi (eski kanal/havola o'rniga)
    key: 'fix_macaron_link_v1',
    async run() {
      // Bot shu kanalga admin qilingan bo'lsa — kanal bog'lanadi va har mijozga BIR MARTALIK havola beriladi.
      // Aks holda shu (umumiy) havola yuboriladi; kanalni keyin Admin Panel → Kurslar'da tanlash mumkin.
      const channel = await prisma.channel.findFirst({
        where: { isActive: true, title: { contains: 'akaron', mode: 'insensitive' } },
        orderBy: { updatedAt: 'desc' },
      });
      const r = await prisma.course.updateMany({
        where: { title: 'Makaronterapiya' },
        data: { accessLink: 'https://t.me/+iI2jX1bZuIRiNThi', channelId: channel ? channel.id : null },
      });
      return `Makaronterapiya havolasi yangilandi (${r.count} ta kurs, kanal: ${channel ? channel.title : "bog'lanmagan"})`;
    },
  },
  {
    // Botda ko'rinadigan kurslar: darsi tayyor 10 ta + Makaronterapiya. Qolganlari yashiriladi.
    key: 'fix_visible_courses_v2',
    async run() {
      const visible = [
        'Makaronterapiya', 'Lastochka klassik', 'Lastochka choco', 'Spartak', 'Muraveynik',
        'Ptiche moloko klassik', 'Ptiche moloko choco', 'Snikers tort', 'Maxroviy', 'Napoleon', 'Medovik',
      ];
      const on = await prisma.course.updateMany({ where: { title: { in: visible } }, data: { isActive: true } });
      const off = await prisma.course.updateMany({ where: { title: { notIn: visible }, isActive: true }, data: { isActive: false } });
      return `Ko'rinadigan kurslar: ${on.count} ta ochiq, ${off.count} ta yashirildi`;
    },
  },
  {
    // Avval yuklangan iPhone (HEIC) rasmlarini JPG'ga aylantirish — Android'da ko'rinishi uchun
    key: 'fix_heic_uploads_v1',
    async run() {
      const { normalizeImage, isHeic } = require('./imageConvert');
      const rows = await prisma.upload.findMany({ select: { id: true, mimeType: true } });
      let n = 0;
      for (const r of rows) {
        const full = await prisma.upload.findUnique({ where: { id: r.id } });
        const buf = Buffer.from(full.data);
        if (!isHeic(buf, full.mimeType)) continue;
        const img = await normalizeImage(buf, full.mimeType);
        await prisma.upload.update({ where: { id: r.id }, data: { data: img.data, mimeType: img.mimeType, size: img.data.length } });
        n += 1;
      }
      return `${n} ta HEIC rasm JPG'ga aylantirildi`;
    },
  },
  {
    // Multicard olib tashlandi: to'lanmagan onlayn arizalar karta usuliga o'tkaziladi va mijozga karta ma'lumotlari yuboriladi
    key: 'fix_multicard_pending_to_manual_v1',
    async run() {
      const pending = await prisma.order.findMany({
        where: { status: 'PENDING', paymentMethod: 'multicard', receiptUrl: null },
        select: { id: true },
      });
      if (!pending.length) return "Onlayn to'lov kutayotgan ariza yo'q";
      await prisma.order.updateMany({ where: { id: { in: pending.map((o) => o.id) } }, data: { paymentMethod: 'manual' } });
      // Bot ishga tushgach mijozlarga karta ma'lumotlari yuboriladi
      setTimeout(async () => {
        const Order = require('../models/Order');
        const { notifyOrderCreated } = require('../controllers/botController');
        for (const { id } of pending) {
          const order = await Order.findById(id).catch(() => null);
          if (order) await notifyOrderCreated(order).catch((e) => console.warn(`⚠️ #${id} ga xabar yuborilmadi:`, e.message));
        }
      }, 15000).unref();
      return `${pending.length} ta onlayn ariza karta usuliga o'tkazildi: #${pending.map((o) => o.id).join(', #')}`;
    },
  },
];

async function runOneTimeFixes() {
  for (const fix of FIXES) {
    try {
      if (await prisma.setting.findUnique({ where: { key: fix.key } })) continue;
      const msg = await fix.run();
      await prisma.setting.create({ data: { key: fix.key, value: new Date().toISOString() } });
      console.log(`✅ ${msg}`);
    } catch (e) {
      console.warn(`⚠️ Bir martalik tuzatish (${fix.key}) bajarilmadi:`, e.message);
    }
  }
}

module.exports = { runOneTimeFixes };
