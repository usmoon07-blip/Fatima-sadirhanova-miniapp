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
  {
    // Server nosozligi uchun uzr va karta ma'lumotlari (#26, #27, #28 — to'lanmagan bo'lsa)
    key: 'fix_apology_card_26_28_v1',
    async run() {
      const ids = [26, 27, 28];
      setTimeout(async () => {
        const Order = require('../models/Order');
        const User = require('../models/User');
        const Setting = require('../models/Setting');
        const { bot } = require('../core/bot');
        if (!bot) return;
        const pay = await Setting.payment();
        const money = (n) => `${Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so'm`;
        const esc = (x) => String(x || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const TXT = {
          uz: (o) => `Assalomu alaykum! 🌸\n\nServerdagi texnik nosozlik sababli to'lov ma'lumotlari sizga to'g'ri yetib bormadi. Noqulaylik uchun uzr so'raymiz 🙏\n\n<b>Ariza #${o.id}</b> — ${esc(o.items.map((i) => i.title).join(', '))}\n\n<b>To'lov — karta orqali:</b>\n<code>${esc(pay.cardNumber)}</code>${pay.cardHolder ? `\n${esc(pay.cardHolder)}` : ''}\nSumma: <b>${money(o.total)}</b>\n\nKarta raqamini bosib nusxalang, to'lovni o'tkazing va <b>chek rasmini (skrinshot) shu chatga yuboring</b>. Tasdiqlangach, kursga kirish havolasi shu yerga keladi.`,
          ru: (o) => `Здравствуйте! 🌸\n\nИз-за технического сбоя на сервере платёжные данные дошли до вас некорректно. Приносим извинения за неудобства 🙏\n\n<b>Заявка #${o.id}</b> — ${esc(o.items.map((i) => i.title).join(', '))}\n\n<b>Оплата картой:</b>\n<code>${esc(pay.cardNumber)}</code>${pay.cardHolder ? `\n${esc(pay.cardHolder)}` : ''}\nСумма: <b>${money(o.total).replace("so'm", 'сум')}</b>\n\nНажмите на номер карты, чтобы скопировать, переведите сумму и <b>отправьте скриншот чека в этот чат</b>. После подтверждения сюда придёт ссылка на курс.`,
          en: (o) => `Hello! 🌸\n\nDue to a technical issue on our server, the payment details did not reach you correctly. We apologize for the inconvenience 🙏\n\n<b>Enrollment #${o.id}</b> — ${esc(o.items.map((i) => i.title).join(', '))}\n\n<b>Payment by card:</b>\n<code>${esc(pay.cardNumber)}</code>${pay.cardHolder ? `\n${esc(pay.cardHolder)}` : ''}\nAmount: <b>${money(o.total).replace("so'm", 'UZS')}</b>\n\nTap the card number to copy it, make the transfer and <b>send a screenshot of the receipt to this chat</b>. Once confirmed, the course link will arrive here.`,
        };
        const sent = [];
        for (const id of ids) {
          const o = await Order.findById(id).catch(() => null);
          if (!o || o.status !== 'PENDING' || o.receiptUrl || !o.user?.telegramId || !pay.cardNumber) continue;
          const u = await User.findById(o.userId).catch(() => null);
          const lang = ['uz', 'ru', 'en'].includes(u?.language) ? u.language : 'uz';
          try {
            await bot.api.sendMessage(o.user.telegramId, TXT[lang](o), { parse_mode: 'HTML' });
            sent.push(`#${id} ${o.customerName}`);
          } catch (e) { console.warn(`⚠️ #${id} ga uzr xabari yuborilmadi:`, e.message); }
        }
        console.log(`✅ Uzr xabari yuborildi: ${sent.join(', ') || 'hech kimga'}`);
      }, 20000).unref();
      return 'Uzr xabarlari 20 soniyadan keyin yuboriladi (#26, #27, #28)';
    },
  },
  {
    // Bazadagi katta rasmlarni kichraytirish (baza trafigini kamaytirish uchun)
    key: 'fix_shrink_uploads_v1',
    async run() {
      const { shrinkImage } = require('./imageConvert');
      const rows = await prisma.upload.findMany({ select: { id: true, size: true } });
      let n = 0; let saved = 0;
      for (const r of rows) {
        if ((r.size || 0) < 350 * 1024) continue;
        const full = await prisma.upload.findUnique({ where: { id: r.id } });
        const before = Buffer.from(full.data);
        const out = await shrinkImage(before, full.mimeType);
        if (out.data.length < before.length) {
          await prisma.upload.update({ where: { id: r.id }, data: { data: out.data, mimeType: out.mimeType, size: out.data.length } });
          n += 1; saved += before.length - out.data.length;
        }
      }
      return `${n} ta rasm kichraytirildi, ${Math.round(saved / 1024 / 1024)} MB tejaldi`;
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
