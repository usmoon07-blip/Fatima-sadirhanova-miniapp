import { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import ImageInput from '../components/ImageInput';
import { api } from '../api';

const MINIAPP = 'https://fatima-sadirhanova-miniapp.vercel.app';

/** Mini App'dagi standart matn va suratlar (bo'sh qoldirilsa — shular ko'rinadi) */
const DEFAULTS = [
  {
    image: `${MINIAPP}/onboarding/1.jpg`,
    title: { uz: "Shirinlik pishirishni o'rganmoqchimisiz?", ru: 'Хотите научиться печь десерты?', en: 'Want to learn to bake desserts?' },
    text: { uz: "Fatima Sadirkhanova bilan uyda turib professional qandolatchi bo'ling.", ru: 'Станьте профессиональным кондитером вместе с Фатимой Садирхановой, не выходя из дома.', en: 'Become a professional pastry chef with Fatima Sadirkhanova, right from home.' },
  },
  {
    image: `${MINIAPP}/onboarding/2.jpg`,
    title: { uz: 'Bu qanday ishlaydi?', ru: 'Как это работает?', en: 'How does it work?' },
    text: { uz: "Kursni tanlang, yoziling va darslarni istalgan vaqtda ko'ring.", ru: 'Выберите курс, запишитесь и смотрите уроки в любое время.', en: 'Choose a course, enroll and watch the lessons any time.' },
  },
  {
    image: `${MINIAPP}/onboarding/3.jpg`,
    title: { uz: "2 000+ o'quvchi allaqachon biz bilan", ru: 'Уже более 2 000 учеников с нами', en: '2,000+ students are already with us' },
    text: { uz: "Ideal desertlarni o'rganing va yaqinlaringizni xursand qiling!", ru: 'Научитесь готовить идеальные десерты и радуйте своих близких!', en: 'Learn to make perfect desserts and delight your loved ones!' },
  },
];

const LANGS = [
  { id: 'uz', label: "O'zbekcha" },
  { id: 'ru', label: 'Русский' },
  { id: 'en', label: 'English' },
];

const clone = (x) => JSON.parse(JSON.stringify(x));

export default function OnboardingEditor() {
  const [slides, setSlides] = useState(clone(DEFAULTS));
  const [lang, setLang] = useState('uz');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.settings()
      .then((s) => {
        let saved = null;
        try { saved = JSON.parse(s.onboarding || 'null'); } catch { /* */ }
        if (Array.isArray(saved)) {
          setSlides(DEFAULTS.map((d, i) => ({
            image: saved[i]?.image || d.image,
            title: { ...d.title, ...(saved[i]?.title || {}) },
            text: { ...d.text, ...(saved[i]?.text || {}) },
          })));
        }
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const update = (i, field, value) => setSlides((list) => list.map((s, j) => {
    if (j !== i) return s;
    if (field === 'image') return { ...s, image: value };
    return { ...s, [field]: { ...s[field], [lang]: value } };
  }));

  const save = async () => {
    setSaving(true); setMessage(''); setError('');
    try {
      // Standart surat o'zgarmagan bo'lsa — bo'sh saqlaymiz (Mini App o'zining tez yuklanadigan nusxasini ishlatadi)
      const data = slides.map((s, i) => ({ image: s.image === DEFAULTS[i].image ? '' : s.image, title: s.title, text: s.text }));
      await api.saveSettings({ onboarding: JSON.stringify(data) });
      setMessage("✅ Saqlandi. Yangi mijozlar onboarding'ni shu ko'rinishda ko'radi.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    if (!window.confirm("Matn va suratlar boshlang'ich holatiga qaytarilsinmi?")) return;
    setSlides(clone(DEFAULTS));
    setMessage("Boshlang'ich holat tiklandi — «Saqlash» ni bosing.");
  };

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Onboarding</h1>
          <p className="muted">Botni birinchi ochganda chiqadigan 3 ta tanishtiruv ekrani: surat, sarlavha va matn.</p>
        </div>
      </div>

      <div className="ob-lang">
        {LANGS.map((l) => (
          <button key={l.id} type="button" className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>{l.label}</button>
        ))}
      </div>

      <div className="ob-edit-grid">
        {slides.map((s, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <div key={i} className="settings-card ob-edit-card">
            <h3>{i + 1}-ekran</h3>
            <ImageInput value={s.image} onChange={(v) => update(i, 'image', v)} />
            <div className="form-field">
              <label htmlFor={`ob-t-${i}`}>Sarlavha ({lang.toUpperCase()})</label>
              <input id={`ob-t-${i}`} value={s.title[lang] || ''} onChange={(e) => update(i, 'title', e.target.value)} maxLength={80} disabled={loading} />
            </div>
            <div className="form-field">
              <label htmlFor={`ob-x-${i}`}>Matn ({lang.toUpperCase()})</label>
              <textarea id={`ob-x-${i}`} rows={3} value={s.text[lang] || ''} onChange={(e) => update(i, 'text', e.target.value)} maxLength={200} disabled={loading} />
            </div>
          </div>
        ))}
      </div>

      {error && <div className="error-box">{error}</div>}
      {message && <div className="ok-box">{message}</div>}
      <div className="ob-actions">
        <button type="button" className="btn btn-primary" onClick={save} disabled={saving || loading}><Save size={16} /> {saving ? 'Saqlanmoqda...' : 'Saqlash'}</button>
        <button type="button" className="btn btn-outline" onClick={reset} disabled={saving || loading}><RotateCcw size={16} /> Boshlang'ich holat</button>
      </div>
      <p className="muted small-text">Surat telefon galereyasidan tanlanadi — o'lchami avtomatik moslashadi. Bo'sh qoldirilgan tilda o'zbekcha matn ko'rinadi.</p>
    </div>
  );
}
