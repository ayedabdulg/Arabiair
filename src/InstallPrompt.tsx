// "Add AraboAir to your home screen" bar for phones. Android/Chrome uses the browser's install prompt;
// iPhone Safari has no prompt, so it shows the two taps needed. Hidden once installed or dismissed (14 days).
import React, { useEffect, useState } from 'react';

const DISMISS_KEY = 'araboair_install_dismissed';
const DISMISS_DAYS = 14;

function useHtmlLang() {
  const [lang, setLang] = useState(() => (document.documentElement.lang === 'en' ? 'en' : 'ar'));
  useEffect(() => {
    const obs = new MutationObserver(() => setLang(document.documentElement.lang === 'en' ? 'en' : 'ar'));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    return () => obs.disconnect();
  }, []);
  return lang as 'ar' | 'en';
}

export default function InstallPrompt() {
  const lang = useHtmlLang();
  const [deferred, setDeferred] = useState<any>(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    if (standalone) return;
    let dismissedAt = 0;
    try { dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0); } catch {}
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_DAYS * 86_400_000) return;
    const ua = navigator.userAgent;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(ua);
    if (!isMobile) return;
    const isIos = /iPhone|iPad|iPod/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e); setShow(true); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    const onInstalled = () => setShow(false);
    window.addEventListener('appinstalled', onInstalled);
    let timer: number | undefined;
    if (isIos) { setIos(true); timer = window.setTimeout(() => setShow(true), 4000); }
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled); if (timer) clearTimeout(timer); };
  }, []);

  if (!show) return null;
  const ar = lang === 'ar';
  const dismiss = () => { setShow(false); try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {} };
  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch {}
    setDeferred(null);
    setShow(false);
  };

  return (
    <div dir={ar ? 'rtl' : 'ltr'} className="fixed inset-x-3 bottom-3 z-[90] rounded-2xl bg-white shadow-2xl border border-slate-200 p-3 flex items-center gap-3">
      <img src="/icon-192.png" alt="" className="w-11 h-11 rounded-xl border border-slate-100 shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="font-bold text-sm text-[#151c27]">{ar ? 'ثبّت AraboAir على جوالك' : 'Add AraboAir to your phone'}</div>
        <div className="text-[11px] text-slate-500 leading-snug">
          {ios
            ? (ar ? 'اضغط زر المشاركة ⬆️ ثم «إضافة إلى الشاشة الرئيسية»' : 'Tap Share ⬆️ then "Add to Home Screen"')
            : (ar ? 'وصول أسرع للأسعار والأدلة من شاشتك الرئيسية' : 'Faster access to prices and guides from your home screen')}
        </div>
      </div>
      {!ios && <button onClick={install} className="shrink-0 rounded-xl bg-[#005ab4] text-white text-xs font-bold px-4 py-2.5">{ar ? 'تثبيت' : 'Install'}</button>}
      <button onClick={dismiss} aria-label={ar ? 'إغلاق' : 'Close'} className="shrink-0 text-slate-400 text-lg leading-none px-1">✕</button>
    </div>
  );
}
