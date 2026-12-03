// Preview-only UI (araboair-dev Worker, PREVIEW_MODE=duffel-test). Never rendered on production:
// App only mounts these components when /api/preview/config answers { preview: true }.
import React, { useEffect, useMemo, useState } from 'react';

type Lang = 'ar' | 'en';
export interface PreviewSearchParams {
  origin: string; destination: string; departureDate: string; returnDate?: string;
  adults: number; children: number; infants: number; cabinClass: string;
}

const t = (lang: Lang, ar: string, en: string) => (lang === 'ar' ? ar : en);
const fmtTime = (iso: string | null) => (iso ? iso.slice(11, 16) : '—');
const fmtDate = (iso: string | null) => (iso ? iso.slice(0, 10) : '—');
// Absolute instants (expiry, search time) shown in the visitor's own time zone, Gregorian calendar, Latin digits.
const fmtLocal = (iso: string | null | undefined, lang: Lang) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: lang === 'ar' });
};
const fmtDur = (m: number | null, lang: Lang) => (m == null ? '—' : lang === 'ar' ? `${Math.floor(m / 60)} س ${m % 60} د` : `${Math.floor(m / 60)}h ${m % 60}m`);
const money = (v: number | null | undefined, cur: string | null | undefined) => (v == null || !cur ? '—' : `${Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${cur}`);

function localLine(o: any, lang: Lang) {
  const e = o.localEstimate;
  if (e && e.currency === o.currency) return t(lang, 'السعر بعملتك مباشرة', 'Already in your currency');
  if (e) return `≈ ${Number(e.amount).toLocaleString('en-US')} ${e.currency} ${t(lang, '(تقديري)', '(estimate)')}`;
  return t(lang, 'لا يوجد تحويل موثوق لعملتك', 'No reliable conversion to your currency');
}

export function TestBadge({ lang }: { lang: Lang }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 border border-amber-300">
      <span className="material-symbols-outlined text-[14px]">science</span>
      {t(lang, 'عرض تجريبي — غير قابل للحجز', 'Test offer — not bookable')}
    </span>
  );
}

export function PreviewBanner({ lang, country, currency }: { lang: Lang; country?: string | null; currency?: string }) {
  return (
    <div className="w-full bg-amber-50 border-b border-amber-300 text-amber-900 text-xs font-bold text-center py-1.5 px-3">
      {t(lang, 'نسخة تطوير خاصة (Duffel Test Mode) — لا حجوزات ولا مدفوعات حقيقية', 'Private development preview (Duffel Test Mode) — no real bookings or payments')}
      {country ? <span className="font-normal"> · {t(lang, `دولتك: ${country} · العملة: ${currency}`, `Your country: ${country} · Currency: ${currency}`)}</span> : null}
    </div>
  );
}

function conditionText(c: any, lang: Lang) {
  if (!c || c.status === 'unknown') return t(lang, 'غير متوفر من المزود', 'Not provided');
  if (c.status === 'not_allowed') return t(lang, 'غير مسموح', 'Not allowed');
  return c.penaltyAmount != null ? t(lang, `مسموح برسوم ${c.penaltyAmount} ${c.penaltyCurrency}`, `Allowed, fee ${c.penaltyAmount} ${c.penaltyCurrency}`) : t(lang, 'مسموح', 'Allowed');
}

function bagText(b: any[] | null, lang: Lang) {
  if (!b) return t(lang, 'الأمتعة: غير متوفرة من المزود', 'Baggage: not provided');
  const checked = b.filter(x => x.type === 'checked').reduce((n, x) => n + x.quantity, 0);
  const cabin = b.filter(x => x.type === 'carry_on').reduce((n, x) => n + x.quantity, 0);
  return t(lang, `حقيبة شحن ${checked} · مقصورة ${cabin}`, `Checked ${checked} · Cabin ${cabin}`);
}

function SourceHeader({ icon, title, note, status, lang }: { icon: string; title: string; note: string; status: { ok: boolean; text?: string }; lang: Lang }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div>
        <h3 className="font-extrabold text-[#151c27] flex items-center gap-2"><span className="material-symbols-outlined text-[#005ab4] text-[20px]">{icon}</span>{title}</h3>
        <p className="text-[11px] text-slate-500 mt-0.5">{note}</p>
      </div>
      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${status.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
        {status.ok ? t(lang, 'متصل', 'OK') : t(lang, 'غير متاح', 'Unavailable')}{status.text ? ` · ${status.text}` : ''}
      </span>
    </div>
  );
}

function DuffelOfferCard({ o, alts = [], lang, onReview }: { o: any; alts?: any[]; lang: Lang; onReview: (offer: any) => void }) {
  const [open, setOpen] = useState(false);
  const times = (x: any) => x.slices.map((s: any) => `${fmtTime(s.departingAt)}→${fmtTime(s.arrivingAt)}`).join('  ·  ');
  return (
    <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {o.airlineLogo ? <img src={o.airlineLogo} alt={o.airline} className="w-9 h-9 rounded-lg object-contain bg-slate-50 p-1" onError={e => ((e.target as HTMLElement).style.display = 'none')} /> : null}
          <div className="min-w-0">
            <div className="font-bold text-sm">{o.airline}</div>
            <div className="text-[11px] text-slate-500 font-mono" dir="ltr">{o.slices.map((s: any) => s.flights.join('/')).join(' · ')}</div>
          </div>
        </div>
        <TestBadge lang={lang} />
      </div>
      {o.slices.map((s: any, i: number) => (
        <div key={i} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
          <div><div className="text-lg font-extrabold" dir="ltr">{fmtTime(s.departingAt)}</div><div className="text-[11px] text-slate-500" dir="ltr">{s.origin} · {fmtDate(s.departingAt)}</div></div>
          <div className="text-[11px] text-slate-600 px-2">
            <div>{fmtDur(s.durationMinutes, lang)}</div>
            <div className="h-px bg-slate-300 my-1" />
            <div className={s.stops ? 'text-orange-600' : 'text-emerald-700'}>{s.stops ? t(lang, `${s.stops} توقف (${s.stopAirports.join('، ')})`, `${s.stops} stop (${s.stopAirports.join(', ')})`) : t(lang, 'مباشر', 'Direct')}</div>
          </div>
          <div><div className="text-lg font-extrabold" dir="ltr">{fmtTime(s.arrivingAt)}</div><div className="text-[11px] text-slate-500" dir="ltr">{s.destination} · {fmtDate(s.arrivingAt)}</div></div>
        </div>
      ))}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span>🧳 {bagText(o.slices[0]?.baggage, lang)}</span>
        <span>🔁 {t(lang, 'التغيير', 'Change')}: {conditionText(o.conditions.change, lang)}</span>
        <span>↩️ {t(lang, 'الاسترداد', 'Refund')}: {conditionText(o.conditions.refund, lang)}</span>
        <span>⏳ {t(lang, 'ينتهي العرض', 'Offer expires')}: {o.expiresAt ? fmtLocal(o.expiresAt, lang) : t(lang, 'غير متوفر', 'n/a')}</span>
      </div>
      <div className="flex items-end justify-between gap-3 border-t border-slate-100 pt-3">
        <div>
          {o.localEstimate && o.localEstimate.currency !== o.currency ? (
            <>
              <div className="text-xl font-extrabold text-[#005ab4]" dir="ltr">≈ {Number(o.localEstimate.amount).toLocaleString('en-US')} {o.localEstimate.currency}</div>
              <div className="text-[11px] text-slate-500">{t(lang, 'تقديري · السعر الأصلي', 'Estimate · original price')} <span dir="ltr">{money(o.totalAmount, o.currency)}</span></div>
            </>
          ) : (
            <div className="text-xl font-extrabold text-[#005ab4]" dir="ltr">{money(o.totalAmount, o.currency)}</div>
          )}
        </div>
        <button onClick={() => onReview(o)} className="px-4 py-2.5 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600">
          {t(lang, 'مراجعة تجريبية', 'Test review')}
        </button>
      </div>
      {alts.length > 0 && (
        <div className="border-t border-slate-100 pt-2">
          <button onClick={() => setOpen(!open)} className="text-xs font-bold text-[#005ab4] flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]">{open ? 'expand_less' : 'expand_more'}</span>
            {t(lang, alts.length === 1 ? 'موعد آخر بنفس السعر' : alts.length === 2 ? 'موعدان آخران بنفس السعر' : `${alts.length} مواعيد أخرى بنفس السعر`, `${alts.length} more time${alts.length > 1 ? 's' : ''} at the same price`)}
          </button>
          {open && (
            <div className="mt-2 flex flex-col gap-1.5">
              {alts.map((a: any) => (
                <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span dir="ltr" className="font-bold">{times(a)}</span>
                  <span className="text-slate-500 font-mono" dir="ltr">{a.slices.map((s: any) => s.flights.join('/')).join(' · ')}</span>
                  <button onClick={() => onReview(a)} className="text-amber-700 font-bold">{t(lang, 'مراجعة', 'Review')}</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const AIRLINE_EN: Record<string, string> = { SV: 'Saudia', TK: 'Turkish Airlines', MS: 'EgyptAir', EK: 'Emirates', QR: 'Qatar Airways', FZ: 'flydubai', XY: 'flynas', F3: 'flyadeal', J9: 'Jazeera Airways', GF: 'Gulf Air', WY: 'Oman Air', G9: 'Air Arabia', KU: 'Kuwait Airways', PC: 'Pegasus' };
function archivedStops(d: string, lang: Lang) {
  if (d === 'مباشر') return t(lang, 'مباشر', 'Direct');
  const n = /^(\d+) توقف$/.exec(d || '')?.[1];
  return n ? t(lang, `${n} توقف`, `${n} stop${n === '1' ? '' : 's'}`) : '—';
}

function ArchivedCard({ f, lang }: { f: any; lang: Lang }) {
  const name = lang === 'ar' ? f.airline : (AIRLINE_EN[f.code] || f.code || f.airline);
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        {f.airlineLogo ? <img src={f.airlineLogo} alt={name} className="w-9 h-9 rounded-lg object-contain bg-slate-50 p-1" onError={e => ((e.target as HTMLElement).style.display = 'none')} /> : null}
        <div className="min-w-0">
          <div className="font-bold text-sm truncate">{name}</div>
          <div className="text-[11px] text-slate-500" dir="ltr">{f.depCode} {f.depTime} → {f.arrCode} · {f.departureDate}{f.returnDate ? ' / ' + f.returnDate : ''}</div>
          <div className="text-[11px] text-slate-500">{archivedStops(f.duration, lang)} · {t(lang, 'وقت الوصول والأمتعة: غير متوفرة في الأسعار المؤرشفة', 'Arrival & baggage: not in archived data')}</div>
        </div>
      </div>
      <div className="text-end shrink-0">
        <div className="text-lg font-extrabold text-[#151c27]" dir="ltr">{money(f.price, f.currency)}</div>
        <span className="inline-block rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 mb-1">{t(lang, 'سعر مرجعي مؤرشف', 'Archived reference')}</span>
        <a href={f.partnerUrl} target="_blank" rel="noopener noreferrer" className="block text-xs font-bold text-[#005ab4]">{t(lang, 'تحقق لدى Aviasales ↗', 'Check on Aviasales ↗')}</a>
      </div>
    </div>
  );
}

function CheckoutReview({ offer, lang, currency, onClose }: { offer: any; lang: Lang; currency: string; onClose: () => void }) {
  const [stage, setStage] = useState<'form' | 'loading' | 'review'>('form');
  const [pax, setPax] = useState({ given: 'Test', family: 'Traveller', email: 'test.traveller@example.com', phone: '+966500000000', born: '1990-01-01', gender: 'm' });
  const [fresh, setFresh] = useState<any>(null);
  const toReview = async () => {
    setStage('loading');
    const r = await fetch('/api/duffel/offer/' + encodeURIComponent(offer.id) + '?currency=' + currency).then(x => x.json()).catch(() => ({ ok: false, error: 'network' }));
    setFresh(r);
    setStage('review');
  };
  const o = fresh?.offer || offer;
  const priceChanged = fresh?.offer && (fresh.offer.totalAmount !== offer.totalAmount || fresh.offer.currency !== offer.currency);
  return (
    <div className="fixed inset-0 z-[80] bg-black/40 flex items-end md:items-center justify-center p-0 md:p-6" onClick={onClose}>
      <div className="bg-white w-full md:max-w-lg rounded-t-3xl md:rounded-3xl p-5 max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-extrabold">{t(lang, 'مراجعة الحجز التجريبي', 'Test booking review')}</h3>
          <button onClick={onClose} className="material-symbols-outlined text-slate-500">close</button>
        </div>
        <TestBadge lang={lang} />
        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs space-y-1">
          <div className="font-bold">{o.airline} · <span dir="ltr">{o.slices.map((s: any) => `${s.origin}→${s.destination} ${fmtDate(s.departingAt)} ${fmtTime(s.departingAt)}`).join(' | ')}</span></div>
          <div>{bagText(o.slices[0]?.baggage, lang)}</div>
        </div>
        {stage === 'form' && (
          <div className="mt-4 space-y-2">
            <p className="text-[11px] text-slate-500">{t(lang, 'بيانات راكب وهمية لأغراض الاختبار فقط.', 'Dummy passenger data for testing only.')}</p>
            {([['given', t(lang, 'الاسم الأول', 'Given name')], ['family', t(lang, 'اسم العائلة', 'Family name')], ['email', t(lang, 'البريد', 'Email')], ['phone', t(lang, 'الجوال', 'Phone')], ['born', t(lang, 'تاريخ الميلاد', 'Date of birth')]] as const).map(([k, label]) => (
              <label key={k} className="block text-xs">
                <span className="text-slate-600">{label}</span>
                <input dir="ltr" value={(pax as any)[k]} onChange={e => setPax({ ...pax, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
            ))}
            <button onClick={toReview} className="w-full mt-2 rounded-xl bg-[#005ab4] text-white font-bold py-3 text-sm">{t(lang, 'تحديث السعر والانتقال للمراجعة', 'Refresh price & review')}</button>
          </div>
        )}
        {stage === 'loading' && <p className="mt-6 text-center text-sm text-slate-600">{t(lang, 'جارٍ إعادة جلب العرض من Duffel…', 'Re-fetching the offer from Duffel…')}</p>}
        {stage === 'review' && (
          <div className="mt-4 space-y-3">
            {fresh?.expired && <div className="rounded-lg bg-red-50 text-red-700 text-xs p-3 font-bold">{t(lang, 'انتهت صلاحية العرض. ابحث مجددًا للحصول على عرض جديد.', 'This offer has expired. Search again for a new offer.')}</div>}
            {!fresh?.ok && !fresh?.expired && <div className="rounded-lg bg-red-50 text-red-700 text-xs p-3">{t(lang, 'تعذر تحديث العرض', 'Could not refresh offer')} (HTTP {fresh?.httpStatus ?? '—'}) {fresh?.error || ''}</div>}
            {priceChanged && <div className="rounded-lg bg-orange-50 text-orange-800 text-xs p-3 font-bold">{t(lang, `تغيّر السعر من ${money(offer.totalAmount, offer.currency)} إلى ${money(fresh.offer.totalAmount, fresh.offer.currency)}`, `Price changed from ${money(offer.totalAmount, offer.currency)} to ${money(fresh.offer.totalAmount, fresh.offer.currency)}`)}</div>}
            <div className="rounded-xl border border-slate-200 p-3 text-sm space-y-1.5">
              <div className="flex justify-between"><span>{t(lang, 'الراكب', 'Passenger')}</span><span dir="ltr">{pax.given} {pax.family}</span></div>
              <div className="flex justify-between"><span>{t(lang, 'السعر الأساسي', 'Base fare')}</span><span dir="ltr">{money(o.baseAmount, o.baseCurrency)}</span></div>
              <div className="flex justify-between"><span>{t(lang, 'الضرائب', 'Taxes')}</span><span dir="ltr">{money(o.taxAmount, o.taxCurrency)}</span></div>
              <div className="flex justify-between"><span>{t(lang, 'رسوم AraboAir', 'AraboAir fees')}</span><span dir="ltr">0.00 {o.currency}</span></div>
              <div className="flex justify-between font-extrabold border-t border-slate-100 pt-1.5"><span>{t(lang, 'الإجمالي', 'Total')}</span><span dir="ltr">{money(o.totalAmount, o.currency)}</span></div>
              {o.localEstimate && o.localEstimate.currency !== o.currency && <div className="flex justify-between font-extrabold text-[#005ab4]"><span>{t(lang, 'الإجمالي بعملتك (تقديري)', 'Total in your currency (estimate)')}</span><span dir="ltr">≈ {Number(o.localEstimate.amount).toLocaleString('en-US')} {o.localEstimate.currency}</span></div>}
              <div className="text-[11px] text-slate-500 text-end">{localLine(o, lang)}{o.localEstimate && o.localEstimate.currency !== o.currency ? ` · ${o.localEstimate.source}` : ''}</div>
              <div className="text-[11px] text-slate-500">{t(lang, `الدفع والتحصيل يكونان بعملة المزوّد (${o.currency})؛ السعر بعملتك للتوضيح فقط.`, `Charged in the provider currency (${o.currency}); your-currency price is for guidance only.`)}</div>
              <div className="text-[11px] text-slate-500">{t(lang, 'التغيير', 'Change')}: {conditionText(o.conditions.change, lang)} · {t(lang, 'الاسترداد', 'Refund')}: {conditionText(o.conditions.refund, lang)}</div>
              <div className="text-[11px] text-slate-500">{t(lang, 'ينتهي العرض', 'Expires')}: {fmtLocal(o.expiresAt, lang)} · {t(lang, 'آخر تحديث', 'Refreshed')}: {fmtLocal(o.retrievedAt, lang)}</div>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-300 p-3 text-xs font-bold text-amber-900 text-center">
              {t(lang, 'توقف المسار هنا: هذا عرض تجريبي. لم يُنشأ أي طلب ولم يُنفّذ أي دفع.', 'The flow stops here: this is a test offer. No order was created and no payment was made.')}
            </div>
            <button disabled className="w-full rounded-xl bg-slate-200 text-slate-500 font-bold py-3 text-sm cursor-not-allowed">{t(lang, 'الحجز معطّل في وضع الاختبار', 'Booking disabled in test mode')}</button>
          </div>
        )}
      </div>
    </div>
  );
}

function PriceAlertBox({ p, lang }: { p: PreviewSearchParams; lang: Lang }) {
  const [threshold, setThreshold] = useState('400');
  const [res, setRes] = useState<any>(null);
  const run = async () => {
    const qs = new URLSearchParams({ origin: p.origin, destination: p.destination, departureDate: p.departureDate, returnDate: p.returnDate || '', thresholdSar: threshold });
    setRes(await fetch('/api/price-alert/check?' + qs).then(r => r.json()).catch(() => ({ success: false, error: 'network' })));
  };
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <h3 className="font-extrabold text-sm flex items-center gap-2"><span className="material-symbols-outlined text-[#005ab4] text-[18px]">notifications_active</span>{t(lang, 'وكيل تنبيه الأسعار (تجربة دون إرسال)', 'Price Alert Agent (dry run, nothing sent)')}</h3>
      <p className="text-[11px] text-slate-500 mt-1">{t(lang, 'يعتمد فقط على أسعار يمكن للعميل متابعتها لدى الشريك. أسعار Duffel التجريبية مستبعدة.', 'Uses only prices customers can follow at the partner. Duffel test prices are excluded.')}</p>
      <div className="flex gap-2 mt-3">
        <input dir="ltr" inputMode="numeric" value={threshold} onChange={e => setThreshold(e.target.value)} className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <span className="self-center text-xs">SAR</span>
        <button onClick={run} className="rounded-lg bg-[#005ab4] text-white text-xs font-bold px-4">{t(lang, 'اختبار التنبيه', 'Test alert')}</button>
      </div>
      {res && (
        <div className="mt-3 text-xs rounded-lg bg-slate-50 p-3 space-y-1">
          {!res.success ? <div className="text-red-700">{res.error}</div> : <>
            <div className="font-bold">{res.triggered ? t(lang, '✅ سيُرسل تنبيه (تجربة — لم يُرسل شيء)', '✅ Would alert (dry run — nothing sent)') : t(lang, 'لا تنبيه', 'No alert')}</div>
            <div>{t(lang, 'المصدر', 'Source')}: {res.eligibleSource} · {t(lang, 'عدد الأسعار المؤهلة', 'Eligible prices')}: {res.eligibleCount}</div>
            {res.bestPrice && <div dir="ltr">{res.bestPrice.price} SAR · {res.bestPrice.airline} · {res.bestPrice.departureDate} · {t(lang, 'مؤرشف', 'archived')}</div>}
            <div>{t(lang, 'رسائل مرسلة', 'Messages sent')}: {res.notificationsSent}</div>
          </>}
        </div>
      )}
    </div>
  );
}

export function PreviewFlightResults({ params, lang, currency, onClose }: { params: PreviewSearchParams; lang: Lang; currency: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'all' | 'partner' | 'test'>('all');
  const [review, setReview] = useState<any>(null);
  const qs = useMemo(() => new URLSearchParams({ ...params, returnDate: params.returnDate || '', adults: String(params.adults), children: String(params.children), infants: String(params.infants), currency } as any).toString(), [params, currency]);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch('/api/flights/unified?' + qs).then(r => r.json()).then(d => { if (alive) setData(d); }).catch(() => alive && setData({ success: false, error: 'network' })).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [qs]);
  // Group offers like Wego: same airline + same total price = one card with other times inside.
  const groups = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const o of data?.duffel?.offers || []) {
      const k = `${o.airlineCode || o.airline}|${o.totalAmount}|${o.currency}`;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(o);
    }
    return [...m.values()];
  }, [data]);
  const wl = data?.aviasales ? (lang === 'en' ? data.aviasales.whiteLabelUrlEn : data.aviasales.whiteLabelUrlAr) : null;
  const tp = data?.travelpayouts, du = data?.duffel;
  return (
    <div className="w-full bg-[#f8fafc] rounded-3xl shadow-xl p-4 md:p-6 mt-6 border border-slate-200 flex flex-col gap-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" dir="ltr">{params.origin} → {params.destination}</h2>
          <p className="text-xs text-slate-500" dir="ltr">{params.departureDate}{params.returnDate ? ' – ' + params.returnDate : ''} · {params.adults + params.children + params.infants} pax · {params.cabinClass}</p>
          {data?.displayCurrency && <p className="text-[11px] text-slate-500">{t(lang, `العملة المعروضة: ${data.displayCurrency}`, `Display currency: ${data.displayCurrency}`)}{data.duffel?.priceCurrency ? t(lang, ` · عملة Duffel: ${data.duffel.priceCurrency}`, ` · Duffel currency: ${data.duffel.priceCurrency}`) : ''}</p>}
          {data?.retrievedAt && <p className="text-[11px] text-slate-400">{t(lang, 'وقت البحث', 'Searched at')}: {fmtLocal(data.retrievedAt, lang)}</p>}
        </div>
        <div className="flex gap-2">
          {wl && <a href={wl} className="px-3 py-2 rounded-xl bg-[#005ab4] text-white text-xs font-bold">{t(lang, 'نفس البحث على Aviasales', 'Same search on Aviasales')}</a>}
          <button onClick={onClose} className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold">{t(lang, 'إغلاق', 'Close')}</button>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto">
        {([['all', t(lang, 'كل المصادر', 'All sources')], ['partner', t(lang, 'متاح لدى الشريك', 'Bookable at partner')], ['test', t(lang, 'عروض تجريبية', 'Test offers')]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-bold border ${tab === k ? 'bg-[#005ab4] text-white border-[#005ab4]' : 'bg-white text-slate-700 border-slate-300'}`}>{label}</button>
        ))}
      </div>
      {loading && <div className="py-10 text-center text-sm text-slate-500">{t(lang, 'جارٍ البحث لدى Duffel وTravelpayouts…', 'Searching Duffel and Travelpayouts…')}</div>}
      {!loading && data && !data.success && <div className="rounded-xl bg-red-50 text-red-700 p-3 text-sm">{data.error}</div>}
      {!loading && data?.success && (
        <>
          {tab !== 'test' && (
            <section>
              <SourceHeader icon="travel_explore" lang={lang} title={t(lang, 'أسعار يمكن متابعتها لدى الشريك — Travelpayouts / Aviasales', 'Follow at partner — Travelpayouts / Aviasales')}
                note={t(lang, 'أسعار مرجعية مؤرشفة من عمليات بحث سابقة؛ السعر النهائي والتوفر لدى Aviasales.', 'Archived reference prices from earlier searches; final price and availability on Aviasales.')}
                status={{ ok: !!tp?.ok, text: tp?.ok ? `${tp.flights.length}` : tp?.error }} />
              <div className="flex flex-col gap-3">
                {tp?.flights?.length ? tp.flights.slice(0, 10).map((f: any) => <ArchivedCard key={f.id} f={f} lang={lang} />) : (
                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-xs text-slate-600">
                    {t(lang, 'لا توجد أسعار مؤرشفة لهذا البحث.', 'No archived prices for this search.')} {wl && <a href={wl} className="font-bold text-[#005ab4]">{t(lang, 'افتح نفس البحث على Aviasales ↗', 'Open the same search on Aviasales ↗')}</a>}
                  </div>
                )}
              </div>
            </section>
          )}
          {tab !== 'partner' && (
            <section>
              <SourceHeader icon="science" lang={lang} title="Duffel (Test Mode)"
                note={t(lang, 'عروض من بيئة الاختبار للتحقق التقني فقط — لا يمكن للعميل حجزها.', 'Test-environment offers for technical checks only — customers cannot book them.')}
                status={{ ok: !!du?.ok, text: du?.ok ? `HTTP ${du.httpStatus} · ${du.offers.length}` : `${du?.httpStatus ? 'HTTP ' + du.httpStatus : ''} ${du?.error || ''}`.trim() }} />
              <div className="grid gap-3 md:grid-cols-2">
                {groups.length ? groups.slice(0, 12).map(g => <DuffelOfferCard key={g[0].id} o={g[0]} alts={g.slice(1)} lang={lang} onReview={setReview} />) : (
                  <div className="rounded-xl bg-white border border-slate-200 p-4 text-xs text-slate-600">{t(lang, 'لا توجد عروض تجريبية.', 'No test offers.')}</div>
                )}
              </div>
              {du?.droppedNonTestOffers ? <p className="text-[11px] text-red-600 mt-2">{t(lang, `استُبعد ${du.droppedNonTestOffers} عرض ليس في وضع الاختبار.`, `${du.droppedNonTestOffers} non-test offers were dropped.`)}</p> : null}
            </section>
          )}
          <PriceAlertBox p={params} lang={lang} />
        </>
      )}
      {review && <CheckoutReview offer={review} lang={lang} currency={currency} onClose={() => setReview(null)} />}
    </div>
  );
}

const STAYS_CITIES: Array<[string, string, string]> = [['DXB', 'دبي', 'Dubai'], ['IST', 'إسطنبول', 'Istanbul'], ['LHR', 'لندن', 'London'], ['RUH', 'الرياض', 'Riyadh'], ['JED', 'جدة', 'Jeddah']];

export function StaysPreview({ lang, currency = 'SAR' }: { lang: Lang; currency?: string }) {
  const [city, setCity] = useState('DXB');
  const [res, setRes] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const run = async (testHotels = false) => {
    setLoading(true);
    const d = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
    const qs = new URLSearchParams({ city, checkIn: d(30), checkOut: d(33), adults: '2', rooms: '1', currency, ...(testHotels ? { testHotels: '1' } : {}) });
    setRes(await fetch('/api/duffel/stays?' + qs).then(r => r.json()).catch(() => ({ enabled: false, error: 'network' })));
    setLoading(false);
  };
  return (
    <div className="bg-white rounded-2xl border border-amber-200 p-4 mt-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-extrabold text-sm flex items-center gap-2"><span className="material-symbols-outlined text-amber-600 text-[18px]">hotel</span>Duffel Stays (Test Mode)</h3>
        <TestBadge lang={lang} />
      </div>
      <div className="flex gap-2 mt-3 flex-wrap">
        <select value={city} onChange={e => setCity(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-sm">
          {STAYS_CITIES.map(([c, ar, en]) => <option key={c} value={c}>{lang === 'ar' ? ar : en}</option>)}
        </select>
        <button onClick={() => run(false)} className="rounded-lg bg-[#005ab4] text-white text-xs font-bold px-4 py-2">{t(lang, 'فحص الفنادق', 'Check stays')}</button>
        <button onClick={() => run(true)} className="rounded-lg border border-slate-300 text-xs font-bold px-3 py-2">{t(lang, 'فنادق Duffel التجريبية', 'Duffel test hotels')}</button>
      </div>
      {loading && <p className="text-xs text-slate-500 mt-3">…</p>}
      {res && !loading && (
        <div className="mt-3 text-xs">
          <div className={res.enabled ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
            {res.enabled ? t(lang, `مفعّل · HTTP ${res.httpStatus} · ${res.resultCount} نتيجة`, `Enabled · HTTP ${res.httpStatus} · ${res.resultCount} results`) : t(lang, `غير متاح · HTTP ${res.httpStatus ?? '—'} · ${res.error || ''}`, `Unavailable · HTTP ${res.httpStatus ?? '—'} · ${res.error || ''}`)}
          </div>
          {!res.enabled && <p className="text-slate-500 mt-1">{t(lang, 'خيارات الفنادق الحالية (Klook وKKday وأدلة المدن) تبقى كما هي.', 'Existing hotel options (Klook, KKday, city guides) remain unchanged.')}</p>}
          <div className="grid gap-3 md:grid-cols-2 mt-3">
            {(res.hotels || []).map((h: any) => (
              <div key={h.id} className="rounded-xl border border-slate-200 overflow-hidden">
                {h.photos?.[0] ? <img src={h.photos[0]} alt={h.name} className="w-full h-32 object-cover" loading="lazy" /> : <div className="h-32 bg-slate-100 flex items-center justify-center text-slate-400">{t(lang, 'لا صور', 'No photos')}</div>}
                <div className="p-3 space-y-1">
                  <div className="font-bold">{h.name} {h.rating ? '★'.repeat(Math.round(h.rating)) : ''}</div>
                  {h.address && <div className="text-slate-500">{h.address}</div>}
                  <div className="text-slate-600">{h.amenities?.length ? h.amenities.join(' · ') : t(lang, 'المرافق غير متوفرة', 'Amenities not provided')}</div>
                  {h.rooms?.length ? h.rooms.map((r: any, i: number) => <div key={i} className="text-slate-600">{r.name}: {r.rates.map((x: any) => `${x.total} ${x.currency} (${x.board || '—'}, ${x.cancellation})`).join(' / ')}</div>) : <div className="text-slate-500">{t(lang, 'أنواع الغرف تظهر بعد جلب الأسعار التفصيلية', 'Room types appear after fetching all rates')}</div>}
                  <div className="font-extrabold text-[#005ab4]" dir="ltr">{money(h.cheapestTotal, h.currency)}{h.localEstimate && h.localEstimate.currency !== h.currency ? ` · ≈ ${h.localEstimate.amount} ${h.localEstimate.currency}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
