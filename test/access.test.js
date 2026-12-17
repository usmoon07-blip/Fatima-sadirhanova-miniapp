/* QAT'IY QOIDA TESTLARI: o'quvchiga faqat BIR MARTALIK havola boradi.
   Ishga tushirish: npm test
   Bu testlar xato bersa — o'zgarishni serverga chiqarmang (render.yaml build'ida ham ishlaydi). */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

// ---- Soxta baza va bot (haqiqiy serverga ulanmaydi) ----
function makeEnv({ channels = [], courses = [], accesses = [] } = {}) {
  const db = { channels: [...channels], courses: [...courses], accesses: [...accesses] };
  const calls = { created: [], revoked: [], approved: [], declined: [] };
  let n = 0;
  const prisma = {
    channel: { findMany: async ({ where }) => db.channels.filter((c) => (!where?.isActive || c.isActive) && (!where?.canInvite || c.canInvite)) },
    course: {
      findMany: async ({ where }) => db.courses.filter((c) => (where?.channelId === null ? !c.channelId : where?.channelId?.not === null ? Boolean(c.channelId) : true)),
      count: async ({ where }) => db.courses.filter((c) => (!where?.isActive || c.isActive) && (where?.channelId === null ? !c.channelId : true)).length,
      update: async ({ where, data }) => { const c = db.courses.find((x) => x.id === where.id); Object.assign(c, data); return { ...c }; },
    },
    courseAccess: {
      findUnique: async ({ where }) => db.accesses.find((a) => a.userId === where.userId_courseId.userId && a.courseId === where.userId_courseId.courseId) || null,
      findFirst: async ({ where }) => { const a = db.accesses.find((x) => x.inviteLink === where.inviteLink && x.channelId === where.channelId); return a ? { ...a, user: { telegramId: a.tg }, course: {} } : null; },
      create: async ({ data }) => { const a = { id: ++n, ...data, usedAt: null }; db.accesses.push(a); return a; },
      update: async ({ where, data }) => { const a = db.accesses.find((x) => x.id === where.id); Object.assign(a, data); return a; },
      findMany: async () => db.accesses,
    },
  };
  const bot = {
    api: {
      getChat: async (id) => ({ id, invite_link: db.channels.find((c) => c.id === id)?.primary }),
      createChatInviteLink: async (chatId, opts) => { calls.created.push({ chatId, opts }); return { invite_link: `https://t.me/+ONE${calls.created.length}` }; },
      revokeChatInviteLink: async (chatId, link) => { calls.revoked.push(link); },
      approveChatJoinRequest: async (chatId, uid) => { calls.approved.push(uid); },
      declineChatJoinRequest: async (chatId, uid) => { calls.declined.push(uid); },
    },
  };
  const root = path.join(__dirname, '..', 'src');
  for (const k of Object.keys(require.cache)) if (k.startsWith(root)) delete require.cache[k];
  require.cache[require.resolve(path.join(root, 'database/connection'))] = { exports: { prisma } };
  require.cache[require.resolve(path.join(root, 'core/bot'))] = { exports: { bot } };
  const access = require(path.join(root, 'services/access'));
  return { access, db, calls };
}

const user = { id: 7, telegramId: '777' };

test("Kanalga ulanmagan kurs: ochiq havola HECH QACHON berilmaydi", async () => {
  const { access } = makeEnv();
  const r = await access.ensureAccess(user, { id: 1, title: 'X', isActive: true, channelId: null, accessLink: 'https://t.me/+OPEN' });
  assert.equal(r, null);
});

test('Kanalga ulangan kurs: shaxsiy, so\'rovli (bir martalik) havola yaratiladi', async () => {
  const { access, calls } = makeEnv({ channels: [{ id: '-100', title: 'K', isActive: true, canInvite: true }] });
  const r = await access.ensureAccess(user, { id: 1, title: 'X', isActive: true, channelId: '-100', accessLink: 'https://t.me/+OPEN' });
  assert.ok(r.link.startsWith('https://t.me/+ONE'));
  assert.notEqual(r.link, 'https://t.me/+OPEN');
  assert.equal(calls.created[0].opts.creates_join_request, true);
});

test('Ishlatilmagan eski havola yopiladi va har safar yangisi beriladi', async () => {
  const { access, calls } = makeEnv({ accesses: [{ id: 1, userId: 7, courseId: 1, channelId: '-100', inviteLink: 'https://t.me/+OLD', usedAt: null }] });
  const r = await access.ensureAccess(user, { id: 1, channelId: '-100' });
  assert.ok(calls.revoked.includes('https://t.me/+OLD'));
  assert.notEqual(r.link, 'https://t.me/+OLD');
});

test("Kirib bo'lgan o'quvchiga qayta havola berilmaydi", async () => {
  const { access, calls } = makeEnv({ accesses: [{ id: 1, userId: 7, courseId: 1, channelId: '-100', inviteLink: 'https://t.me/+OLD', usedAt: new Date() }] });
  const r = await access.ensureAccess(user, { id: 1, channelId: '-100' });
  assert.equal(r.link, null);
  assert.equal(calls.created.length, 0);
});

test('Kanalga faqat havola egasi qabul qilinadi, keyin havola yopiladi; begona rad etiladi', async () => {
  const { access, calls } = makeEnv({ accesses: [{ id: 1, userId: 7, courseId: 1, channelId: '-100', inviteLink: 'https://t.me/+ONE', usedAt: null, tg: '777' }] });
  const stranger = await access.decideJoinRequest({ invite_link: { invite_link: 'https://t.me/+ONE' }, chat: { id: -100 }, from: { id: 999 } });
  assert.equal(stranger.approved, false);
  assert.deepEqual(calls.declined, [999]);
  const owner = await access.decideJoinRequest({ invite_link: { invite_link: 'https://t.me/+ONE' }, chat: { id: -100 }, from: { id: 777 } });
  assert.equal(owner.approved, true);
  assert.ok(calls.revoked.includes('https://t.me/+ONE'));
});

test('Kanal nomi muhim emas: yagona kanalsiz kurs + yagona bo\'sh kanal avtomatik ulanadi', async () => {
  const { access } = makeEnv({
    channels: [{ id: '-200', title: 'Test kanal', isActive: true, canInvite: true }],
    courses: [{ id: 5, title: 'Muraveynik', isActive: true, channelId: null }],
  });
  const linked = await access.autoLinkAll();
  assert.equal(linked[0].channelId, '-200');
});

test('Havola kanalning asosiy havolasiga mos kelsa — nomidan qat\'i nazar ulanadi', async () => {
  const { access } = makeEnv({
    channels: [{ id: '-300', title: 'Boshqa nom', isActive: true, canInvite: true, primary: 'https://t.me/+ABC' },
      { id: '-301', title: 'Yana biri', isActive: true, canInvite: true }],
    courses: [{ id: 6, title: 'Napoleon', isActive: true, channelId: null, accessLink: 'https://t.me/+ABC' },
      { id: 7, title: 'Medovik', isActive: true, channelId: null }],
  });
  const linked = await access.autoLinkAll();
  assert.equal(linked.find((c) => c.id === 6)?.channelId, '-300');
});

test("Noaniq holatda (bir nechta kurs/kanal) taxmin qilinmaydi — egadan so'raladi", async () => {
  const { access } = makeEnv({
    channels: [{ id: '-1', title: 'A', isActive: true, canInvite: true }, { id: '-2', title: 'B', isActive: true, canInvite: true }],
    courses: [{ id: 1, title: 'A', isActive: true, channelId: null }, { id: 2, title: 'B', isActive: true, channelId: null }],
  });
  const linked = await access.autoLinkAll();
  assert.equal(linked.length, 0);
});
