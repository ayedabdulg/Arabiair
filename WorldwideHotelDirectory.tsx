import React, { useEffect, useState } from 'react';

type Hotel = [id: number, name: string, nearbyCity: string, country: string, latitude: number, longitude: number];
type DirectoryPage = { items: Hotel[]; total: number; catalogTotal: number; countries: string[] };
const PAGE_SIZE = 24;

export default function WorldwideHotelDirectory({ language }: { language: string }) {
  const arabic = language === 'ar';
  const tr = (ar: string, en: string) => arabic ? ar : en;
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('');
  const [page, setPage] = useState(0);
  const [data, setData] = useState<DirectoryPage | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setStatus('loading');
      try {
        const params = new URLSearchParams({ q: query.trim(), country, offset: String(page * PAGE_SIZE) });
        const response = await fetch('/api/travel/hotel-directory?' + params, { signal: controller.signal });
        if (!response.ok) throw new Error('Hotel directory unavailable');
        const next: DirectoryPage = await response.json();
        if (!controller.signal.aborted) {
          setData(next);
          setStatus('ready');
        }
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }, 200);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, country, page]);

  const locale = arabic ? 'ar-SA' : 'en';
  const countryNames = new Intl.DisplayNames(locale, { type: 'region' });
  const count = (value: number) => new Intl.NumberFormat(locale, { numberingSystem: 'latn' }).format(value);
  const countries = (data?.countries ?? [])
    .map(code => ({ code, name: countryNames.of(code) ?? code }))
    .sort((a, b) => a.name.localeCompare(b.name, locale));

  return (
    <section className="space-y-4" aria-label={tr('دليل الفنادق حول العالم', 'Worldwide hotel directory')}>
      <div>
        <h2 className="text-xl font-bold text-slate-900">{tr('دليل الفنادق حول العالم', 'Worldwide hotel directory')}</h2>
        <p className="mt-1 text-sm text-slate-600">
          {tr('ابحث عن الفنادق ومواقعها. الأسعار والغرف المتاحة تعتمد على تواريخك لدى مزوّد الحجز.', 'Find hotels and their locations. Rates and room availability depend on your dates with the booking provider.')}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <input type="search" maxLength={100} value={query}
          onChange={event => { setQuery(event.target.value); setPage(0); }}
          aria-label={tr('ابحث باسم الفندق أو المدينة', 'Search by hotel or city')}
          placeholder={tr('ابحث باسم الفندق أو المدينة', 'Search by hotel or city')}
          className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
        <select aria-label={tr('الدولة', 'Country')} value={country}
          onChange={event => { setCountry(event.target.value); setPage(0); }}
          className="min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
          <option value="">{tr('جميع الدول والمناطق', 'All countries and territories')}</option>
          {countries.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </div>
      <p className="text-sm text-slate-700" aria-live="polite">
        {status === 'loading' && tr('جاري تحميل الفنادق…', 'Loading hotels…')}
        {status === 'error' && tr('تعذر تحميل دليل الفنادق.', 'The hotel directory could not be loaded.')}
        {status === 'ready' && data && tr(
          count(data.total) + ' نتيجة من ' + count(data.catalogTotal) + ' فندقًا',
          count(data.total) + ' results out of ' + count(data.catalogTotal) + ' hotels'
        )}
      </p>
      {status === 'ready' && data?.total === 0 && <p className="text-sm text-slate-700">{tr('لم نجد فنادق تطابق هذا البحث.', 'No hotels match this search.')}</p>}
      {status === 'ready' && !!data?.items.length && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.items.map(([id, name, city, code, lat, lon]) => (
              <article key={id} className="flex min-w-0 flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-600">{city ? tr('بالقرب من ', 'Near ') + city + ' · ' : ''}{countryNames.of(code) ?? code}</p>
                <h3 className="break-words text-base font-bold text-slate-900" dir="auto">{name}</h3>
                <div className="mt-auto flex flex-wrap gap-2">
                  <a href={'/go/hotel?' + new URLSearchParams({ name, city })}
                    target="_blank" rel="nofollow sponsored noopener" className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white">{tr('احجز عبر Klook', 'Book on Klook')}</a>
                  <a href={'https://www.openstreetmap.org/?mlat=' + lat + '&mlon=' + lon + '#map=16/' + lat + '/' + lon}
                    target="_blank" rel="noopener noreferrer" className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800">{tr('الموقع على الخريطة', 'View on map')}</a>
                </div>
              </article>
            ))}
          </div>
          <nav aria-label={tr('صفحات الفنادق', 'Hotel results pages')} className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={page === 0} onClick={() => setPage(current => current - 1)}
              className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-bold text-blue-800 disabled:opacity-40">{tr('السابق', 'Previous')}</button>
            <span className="text-sm text-slate-700">{count(page + 1)} / {count(Math.ceil(data.total / PAGE_SIZE))}</span>
            <button type="button" disabled={(page + 1) * PAGE_SIZE >= data.total} onClick={() => setPage(current => current + 1)}
              className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-bold text-blue-800 disabled:opacity-40">{tr('التالي', 'Next')}</button>
          </nav>
        </>
      )}
      <p className="text-xs text-slate-500">
        {tr('بيانات الفنادق من ', 'Hotel data from ')}
        <a className="underline" href="https://www.geonames.org/export/" target="_blank" rel="noopener noreferrer">GeoNames</a>
        {' · '}
        <a className="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
        {' · '}{tr('تم اختيار السجلات وتنظيفها وإضافة أقرب مدينة.', 'Records selected, cleaned, and matched to nearby cities.')}
      </p>
    </section>
  );
}
