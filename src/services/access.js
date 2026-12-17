/* Kursga kirish: har bir o'quvchiga faqat o'zi uchun, bir martalik havola.
   Havola "qo'shilish so'rovi" (join request) rejimida yaratiladi:
   - so'rovni faqat havola egasi yuborsa bot qabul qiladi, begonalarniki rad etiladi;
   - qabul qilingandan keyin havola darhol bekor qilinadi — qayta bosganda ishlamaydi. */
const { prisma } = require('../database/connection');
const { bot } = require('../core/bot');

async function findAccess(userId, courseId) {
  return prisma.courseAccess.findUnique({ where: { userId_courseId: { userId, courseId } } });
}

/* ---------- Kursni kanalga avtomatik ulash ----------
   Nom muhim emas. Kurs kanalga ulanadi, agar:
   1) kursdagi havola = kanalning asosiy havolasi; yoki
   2) kanalsiz faol kurs bitta va bo'sh kanal (bot admin) bitta bo'lsa — ular juftlanadi.
   Boshqa holatlarda bot egasidan tugma orqali so'raydi (botController.askLinkChannel). */
const linkKey = (l) => String(l || '').trim().replace(/^https?:\/\//, '').replace(/^telegram\.me\//, 't.me/').replace(/\/+$/, '');

/** Bot admin bo'lgan, lekin hali hech qaysi kursga ulanmagan kanallar */
async function freeChannels() {
  const [channels, used] = await Promise.all([
    prisma.channel.findMany({ where: { isActive: true, canInvite: true }, orderBy: { updatedAt: 'desc' } }),
    prisma.course.findMany({ where: { channelId: { not: null } }, select: { channelId: true } }),
  ]);
  const usedIds = new Set(used.map((c) => c.channelId));
  return channels.filter((ch) => !usedIds.has(ch.id));
}

async function findChannelFor(course) {
  if (!bot) return null;
  const free = await freeChannels();
  if (!free.length) return null;
  if (course.accessLink) {
    for (const ch of free) {
      try {
        const chat = await bot.api.getChat(ch.id);
        if (chat.invite_link && linkKey(chat.invite_link) === linkKey(course.accessLink)) return ch;
      } catch { /* kanalga kirish yo'q */ }
    }
  }
  // Bitta kanalsiz faol kurs + bitta bo'sh kanal → juftlaymiz
  if (course.isActive && free.length === 1) {
    const unlinked = await prisma.course.count({ where: { isActive: true, channelId: null } });
    if (unlinked === 1) return free[0];
  }
  return null;
}

/** Kursni kanalga ulaydi (qo'lda tanlanganda) */
async function linkCourseToChannel(courseId, channelId) {
  return prisma.course.update({ where: { id: courseId }, data: { channelId: String(channelId) } });
}

/** Kanalga ulanmagan kursni mos kanalga ulaydi. Ulangan bo'lsa — yangilangan kursni qaytaradi */
async function autoLinkCourse(course) {
  if (!course || course.channelId) return course;
  const ch = await findChannelFor(course);
  if (!ch) return course;
  const updated = await linkCourseToChannel(course.id, ch.id);
  console.log(`🔗 «${course.title}» kursi «${ch.title}» kanaliga ulandi — endi havola bir martalik`);
  return updated;
}

/** Barcha kanalga ulanmagan kurslarni tekshiradi (server yonganda, bot kanalga admin bo'lganda, kurs saqlanganda) */
async function autoLinkAll() {
  const courses = await prisma.course.findMany({ where: { channelId: null }, orderBy: { isActive: 'desc' } });
  const linked = [];
  for (const c of courses) {
    const u = await autoLinkCourse(c).catch(() => c);
    if (u.channelId) linked.push(u);
  }
  return linked;
}

/** O'quvchi uchun kirish havolasini qaytaradi (bo'lmasa yaratadi). */
async function ensureAccess(user, courseIn) {
  const course = courseIn.channelId ? courseIn : await autoLinkCourse(courseIn).catch(() => courseIn);
  if (!course.channelId) {
    // Ochiq (umumiy) havola o'quvchilarga hech qachon berilmaydi — faqat bir martalik. Kanal ulanmaguncha havola yo'q
    return null;
  }
  let access = await findAccess(user.id, course.id);
  if (access && access.channelId === course.channelId && access.usedAt) {
    return { link: null, used: true };
  }
  if (!bot) throw new Error('Bot ishlamayapti');
  // Hali ishlatilmagan eski havola bo'lsa — uni yopib, har safar yangi (ishlashi aniq) havola beramiz.
  // Shunda eskirgan yoki bekor qilingan havola mijozga hech qachon tushmaydi.
  if (access && !access.usedAt && access.inviteLink) {
    await bot.api.revokeChatInviteLink(access.channelId, access.inviteLink).catch(() => {});
  }

  const name = `u${user.id}-c${course.id}`.slice(0, 32);
  let invite;
  try {
    // Asosiy usul: qo'shilish so'rovi — bot faqat havola egasini qabul qiladi, keyin havola yopiladi
    invite = await bot.api.createChatInviteLink(course.channelId, { name, creates_join_request: true });
  } catch (e) {
    // Oddiy guruhlarda so'rov rejimi bo'lmasligi mumkin — unda 1 kishilik havola: bitta odam kirgach o'zi yopiladi
    console.warn(`⚠️ So'rovli havola yaratilmadi (${course.channelId}), 1 kishilik havola beriladi:`, e.message);
    invite = await bot.api.createChatInviteLink(course.channelId, { name, member_limit: 1 });
  }
  if (access) {
    access = await prisma.courseAccess.update({
      where: { id: access.id },
      data: { channelId: course.channelId, inviteLink: invite.invite_link, usedAt: null },
    });
  } else {
    access = await prisma.courseAccess.create({
      data: { userId: user.id, courseId: course.id, channelId: course.channelId, inviteLink: invite.invite_link },
    });
  }
  return { link: access.inviteLink, used: false };
}

/** Mini App uchun: o'quvchining kurslari bo'yicha kirish holati (havola yaratmaydi) */
async function accessMap(userId) {
  const rows = await prisma.courseAccess.findMany({ where: { userId } });
  return new Map(rows.map((r) => [r.courseId, r]));
}

/** Kanalga qo'shilish so'rovi kelganda: faqat havola egasini qabul qiladi */
async function decideJoinRequest(request) {
  const link = request.invite_link?.invite_link;
  const chatId = String(request.chat.id);
  const access = link
    ? await prisma.courseAccess.findFirst({ where: { inviteLink: link, channelId: chatId }, include: { user: true, course: true } })
    : null;

  const isOwner = access && access.user.telegramId === String(request.from.id);
  if (!isOwner || access.usedAt) {
    await bot.api.declineChatJoinRequest(chatId, request.from.id).catch(() => {});
    return { approved: false, access };
  }
  await bot.api.approveChatJoinRequest(chatId, request.from.id);
  await prisma.courseAccess.update({ where: { id: access.id }, data: { usedAt: new Date() } });
  await bot.api.revokeChatInviteLink(chatId, link).catch(() => {});
  return { approved: true, access };
}

/** Admin: o'quvchiga yangi havola berish (masalan, kanaldan chiqib ketgan bo'lsa) */
async function resetAccess(userId, courseId) {
  const access = await findAccess(userId, courseId);
  if (!access) return;
  if (bot && !access.usedAt) await bot.api.revokeChatInviteLink(access.channelId, access.inviteLink).catch(() => {});
  await prisma.courseAccess.delete({ where: { id: access.id } });
}

module.exports = { ensureAccess, accessMap, decideJoinRequest, resetAccess, autoLinkAll, autoLinkCourse, freeChannels, linkCourseToChannel };
