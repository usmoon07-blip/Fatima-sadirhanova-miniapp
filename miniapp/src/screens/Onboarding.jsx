import { useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import Img from '../components/Img';
import { useStore } from '../store/StoreContext';
import { LANGS } from '../lib/i18n';
import { haptic } from '../lib/telegram';

// Fatimaning o'z suratlari (bir xil o'lchamda: 820×1000) — miniapp/public/onboarding/
const SLIDES = [
  { image: '/onboarding/1.jpg', emoji: '🍰', key: 'ob1' },
  { image: '/onboarding/2.jpg', emoji: '🧁', key: 'ob2' },
  { image: '/onboarding/3.jpg', emoji: '🍓', key: 'ob3' },
];

export default function Onboarding({ onDone }) {
  const { t, lang, setLang, config } = useStore();
  // Admin Panel → Onboarding'da o'zgartirilgan matn va suratlar (bo'sh joylar — standart)
  const custom = Array.isArray(config?.onboarding) ? config.onboarding : [];
  const pick = (obj) => (obj && (obj[lang] || obj.uz)) || '';
  const slides = SLIDES.map((s, i) => ({
    ...s,
    image: custom[i]?.image || s.image,
    title: pick(custom[i]?.title) || t(`${s.key}Title`),
    text: pick(custom[i]?.text) || t(`${s.key}Text`),
  }));
  const [index, setIndex] = useState(0);
  const trackRef = useRef(null);

  const goTo = (i) => {
    const el = trackRef.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) {
      setIndex(i);
      haptic.select();
    }
  };

  const last = index === slides.length - 1;

  return (
    <div className="onboarding">
      <div className="ob-top">
        <div className="lang-switch small">
          {LANGS.map((l) => (
            <button key={l.id} type="button" className={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>{l.short}</button>
          ))}
        </div>
        <button type="button" className="skip-btn" onClick={onDone}>{t('skip')}</button>
      </div>

      <div className="ob-track" ref={trackRef} onScroll={onScroll}>
        {slides.map((s, i) => (
          <section key={s.key} className={`ob-slide ${i === index ? 'active' : ''}`}>
            <div className="ob-visual">
              <span className="ob-glow" />
              <div className="ob-arch"><Img src={s.image} alt="" eager emoji={s.emoji} /></div>
            </div>
            <h1 className="serif">{s.title}</h1>
            <p>{s.text}</p>
          </section>
        ))}
      </div>

      <div className="ob-bottom">
        <div className="dots">
          {slides.map((s, i) => (
            <button key={s.key} type="button" className={i === index ? 'on' : ''} onClick={() => goTo(i)} aria-label={t('slide', { n: i + 1 })} />
          ))}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-block btn-lg"
          onClick={() => { haptic.medium(); if (last) onDone(); else goTo(index + 1); }}
        >
          {last ? t('start') : t('next')} <ArrowRight size={19} />
        </button>
      </div>
    </div>
  );
}
