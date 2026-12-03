// AraboAir Cloudflare Worker: serves the built site (./dist) and the /api routes
// that used to live in server.ts on Cloud Run. Secrets (set in the Cloudflare
// dashboard, never in code): GEMINI_API_KEY, TRAVELPAYOUTS_API_TOKEN.
import hotelDirectoryRows from '../geonames-hotels.json';
import { KLOOK_HOTELS, KLOOK_CITIES, KLOOK_CITY_TITLES } from './klook-hotels';
import { previewEnabled, duffelTokenState, duffelFlightSearch, duffelGetOffer, duffelStaysSearch, currencyForCountry, normCurrency, type FlightQuery } from './duffel';

interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> };
  GEMINI_API_KEY?: string;
  TRAVELPAYOUTS_API_TOKEN?: string;
  // Cloudflare Workers AI binding (free daily allocation on the Workers Free plan).
  AI?: { run: (model: string, input: unknown) => Promise<any> };
  // Preview-only (araboair-dev Worker): Duffel test token + flag. Never set on production.
  DUFFEL_API_TOKEN?: string;
  PREVIEW_MODE?: string;
}

const WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';

const MARKER = '777343';
// Temporary fallback while the secrets are not set on this Worker: the old Cloud Run backend.
// Remove once GEMINI_API_KEY and TRAVELPAYOUTS_API_TOKEN are configured in Cloudflare.
const LEGACY_API = 'https://araboair-travel-intelligence-755740606332.europe-west2.run.app';
const FALLBACK_RUB_RATES: Record<string, number> = { SAR: 0.0457, USD: 0.0122, AED: 0.0447, KWD: 0.00374, QAR: 0.0444, BHD: 0.0046, OMR: 0.0047, EUR: 0.0105 };

async function rubRate(cur: string) {
  if (cur === 'RUB') return 1;
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/RUB', { cf: { cacheTtl: 21600, cacheEverything: true } } as RequestInit);
    const j: any = await r.json();
    const v = j?.rates?.[cur];
    if (v > 0) return v as number;
  } catch { /* use fallback */ }
  return FALLBACK_RUB_RATES[cur] || null;
}

// Legacy backend returns RUB prices labelled with the requested currency (it sent `cy` instead of `currency`).
async function legacyFlightSearch(url: URL, currency: string) {
  const r = await fetch(LEGACY_API + '/api/travel/search' + url.search, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  const body: any = await r.json().catch(() => null);
  if (!body) return json({ success: false, error: 'Flight search is unavailable' }, 502);
  if (Array.isArray(body.flights) && body.flights.length) {
    const rate = await rubRate(currency);
    if (!rate) return json({ ...body, flights: [] }, r.status);
    body.flights = body.flights.map((f: any) => typeof f.price === 'number' ? { ...f, price: Math.max(1, Math.round(f.price * rate)), currency } : f);
  }
  return json(body, r.status);
}

async function legacyPost(path: string, req: Request) {
  const r = await fetch(LEGACY_API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: await req.text(), signal: AbortSignal.timeout(25000) });
  return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
const TRS = '580360';
const KLOOK_PROGRAM = { p: '4110', campaign_id: '137' };
const KLOOK_HOTELS_URL = 'https://www.klook.com/en-US/hotels/';

const AIRLINES_MAP: Record<string, { nameAr: string; logoUrl: string }> = {
  SV: { nameAr: 'خطوط الجوية العربية السعودية', logoUrl: 'https://images.kiwi.com/airlines/64/SV.png' },
  TK: { nameAr: 'الخطوط التركية', logoUrl: 'https://images.kiwi.com/airlines/64/TK.png' },
  MS: { nameAr: 'مصر للطيران', logoUrl: 'https://images.kiwi.com/airlines/64/MS.png' },
  EK: { nameAr: 'طيران الإمارات', logoUrl: 'https://images.kiwi.com/airlines/64/EK.png' },
  QR: { nameAr: 'الخطوط الجوية القطرية', logoUrl: 'https://images.kiwi.com/airlines/64/QR.png' },
  FZ: { nameAr: 'فلاي دبي', logoUrl: 'https://images.kiwi.com/airlines/64/FZ.png' },
  XY: { nameAr: 'طيران ناس', logoUrl: 'https://images.kiwi.com/airlines/64/XY.png' },
  F3: { nameAr: 'طيران أديل', logoUrl: 'https://images.kiwi.com/airlines/64/F3.png' },
  J9: { nameAr: 'طيران الجزيرة', logoUrl: 'https://images.kiwi.com/airlines/64/J9.png' },
  GF: { nameAr: 'طيران الخليج', logoUrl: 'https://images.kiwi.com/airlines/64/GF.png' },
  WY: { nameAr: 'الطيران العماني', logoUrl: 'https://images.kiwi.com/airlines/64/WY.png' },
  G9: { nameAr: 'العربية للطيران', logoUrl: 'https://images.kiwi.com/airlines/64/G9.png' },
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

const clampInt = (v: unknown, def: number, min: number, max: number) =>
  Math.min(Math.max(parseInt(String(v ?? def), 10) || def, min), max);

// ---------- Flights ----------

function ddmm(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '');
  return m ? m[3] + m[2] : '';
}

function aviasalesCode(p: { origin: string; destination: string; departureDate: string; returnDate?: string; adults?: unknown; children?: unknown; infants?: unknown; cabinClass?: string }) {
  const ad = clampInt(p.adults, 1, 1, 9), ch = clampInt(p.children, 0, 0, 9), inf = clampInt(p.infants, 0, 0, 9);
  const cabin = p.cabinClass === 'business' ? 'c' : p.cabinClass === 'first' ? 'f' : p.cabinClass === 'premium_economy' ? 'w' : '';
  const pax = inf > 0 ? `${ad}${ch}${inf}` : ch > 0 ? `${ad}${ch}` : `${ad}`;
  return `${p.origin}${ddmm(p.departureDate)}${p.destination}${ddmm(p.returnDate || '')}${cabin}${pax}`;
}

function aviasalesPartnerUrl(code: string, currency: string) {
  const target = `https://www.aviasales.com/search/${code}?currency=${currency.toLowerCase()}`;
  return `https://tp.media/r?marker=${MARKER}&trs=${TRS}&p=4114&campaign_id=100&u=${encodeURIComponent(target)}`;
}

async function flightSearch(url: URL, env: Env) {
  const q = url.searchParams;
  const orig = String(q.get('origin') || 'JED').trim().toUpperCase();
  const dest = String(q.get('destination') || 'RUH').trim().toUpperCase();
  const currency = String(q.get('currency') || 'SAR').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'SAR';
  const sort = q.get('sort') || 'price';
  const departureDate = q.get('departureDate') || '';
  const returnDate = q.get('returnDate') || '';
  const cabinClass = q.get('cabinClass') || 'economy';
  const adults = q.get('adults') || '1', children = q.get('children') || '0', infants = q.get('infants') || '0';
  const flexible = q.get('flexible') === '1';

  const today = new Date().toISOString().slice(0, 10);
  const validDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toISOString().slice(0, 10) === d;
  if (!validDate(departureDate) || departureDate < today || (returnDate && (!validDate(returnDate) || returnDate < departureDate))) {
    return json({ success: false, error: 'Invalid travel dates' }, 400);
  }

  const routeInfo = {
    origin: orig, destination: dest, departureDate, returnDate,
    adults: parseInt(adults, 10) || 1, children: parseInt(children, 10) || 0, infants: parseInt(infants, 10) || 0, cabinClass,
  };
  const partnerSearchUrl = aviasalesPartnerUrl(aviasalesCode({ origin: orig, destination: dest, departureDate, returnDate, adults, children, infants, cabinClass }), currency);

  if (!env.TRAVELPAYOUTS_API_TOKEN) return legacyFlightSearch(url, currency);
  // The cached-fare endpoint only has reference prices for one economy adult.
  if (routeInfo.adults !== 1 || routeInfo.children || routeInfo.infants || cabinClass !== 'economy') {
    return json({ success: true, flights: [], partnerSearchUrl, route: routeInfo });
  }

  const shifted = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
  const months = (date: string) => Array.from(new Set([-7, 0, 7].map(o => shifted(date, o).slice(0, 7))));
  const departurePeriods = flexible ? months(departureDate) : [departureDate];
  const returnPeriods = flexible && returnDate ? months(returnDate) : [returnDate];

  const attempts = await Promise.allSettled(departurePeriods.flatMap(depart => returnPeriods.map(async back => {
    // NOTE: the parameter is `currency` (the old server sent `cy`, which the API ignored -> prices came back in RUB).
    const query = new URLSearchParams({ origin: orig, destination: dest, departure_at: depart, one_way: String(!back), currency: currency.toLowerCase(), sorting: 'price', limit: flexible ? '200' : '30' });
    if (back) query.set('return_at', back);
    const res = await fetch('https://api.travelpayouts.com/aviasales/v3/prices_for_dates?' + query, {
      headers: { 'X-Access-Token': env.TRAVELPAYOUTS_API_TOKEN as string },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error('provider');
    const body: any = await res.json();
    if (body?.success === false || !Array.isArray(body?.data)) throw new Error('provider');
    const cur = String(body.currency || currency).toUpperCase();
    if (cur !== currency) throw new Error('currency mismatch'); // never show prices in the wrong currency
    return body.data as any[];
  })));
  const batches = attempts.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
  if (!batches.length) return json({ success: false, error: 'Flight provider is unavailable', partnerSearchUrl }, 502);

  const within = (actual: string, selected: string) => flexible ? actual >= shifted(selected, -7) && actual <= shifted(selected, 7) : actual === selected;
  const seen = new Set<string>();
  const flights = batches.flat().filter(item => {
    if (!item || !/^[A-Z0-9]{2,3}$/.test(item.airline) || !Number.isFinite(item.price) || item.price <= 0) return false;
    const depart = typeof item.departure_at === 'string' ? item.departure_at.slice(0, 10) : '';
    const back = typeof item.return_at === 'string' ? item.return_at.slice(0, 10) : '';
    if (!depart || depart < today || !within(depart, departureDate) || (returnDate ? !back || back < depart || !within(back, returnDate) : Boolean(back))) return false;
    const key = [item.airline, item.flight_number, item.departure_at, item.return_at, item.price].join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => a.price - b.price).slice(0, 30).map((item, idx) => {
    const carrier = item.airline;
    const depart = item.departure_at.slice(0, 10);
    const back = item.return_at?.slice(0, 10) || '';
    const link = flexible && (depart !== departureDate || back !== returnDate)
      ? aviasalesPartnerUrl(aviasalesCode({ origin: orig, destination: dest, departureDate: depart, returnDate: back, adults, children, infants, cabinClass }), currency)
      : partnerSearchUrl;
    return {
      id: 'flight-' + idx,
      airline: AIRLINES_MAP[carrier]?.nameAr ?? carrier,
      airlineLogo: AIRLINES_MAP[carrier]?.logoUrl ?? 'https://images.kiwi.com/airlines/64/' + carrier + '.png',
      code: carrier,
      flightNo: item.flight_number ? carrier + ' ' + item.flight_number : carrier,
      departureDate: depart, returnDate: back,
      depTime: item.departure_at.match(/T(\d{2}:\d{2})/)?.[1] || '—',
      depCode: item.origin_airport || orig, arrTime: '—', arrCode: item.destination_airport || dest,
      duration: item.transfers === 0 ? 'مباشر' : Number.isInteger(item.transfers) ? item.transfers + ' توقف' : '—',
      durationMinutes: Number.isFinite(item.duration_to) ? item.duration_to : null,
      price: item.price, currency, priceType: 'لكل مسافر', bookingProvider: 'Aviasales', partnerUrl: link,
    };
  });
  if (sort === 'fastest') flights.sort((a, b) => (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity));

  return json({
    success: true, partnerSearchUrl, kiwiSearchUrl: '', route: routeInfo,
    dataSource: 'Travelpayouts Aviasales',
    disclaimer: 'أسعار مرجعية من عمليات بحث سابقة على Aviasales. تحقّق من التوفر والسعر النهائي لدى الشريك.',
    flights,
  });
}

// ---------- Hotels ----------

type HotelRow = [number, string, string, string, number, number];
const directory = hotelDirectoryRows as unknown as HotelRow[];
const cityAliases: Record<string, string> = { 'مكة': 'mecca', 'مكة المكرمة': 'mecca', 'المدينة': 'medina', 'المدينة المنورة': 'medina', 'جدة': 'jeddah', 'الرياض': 'riyadh', 'دبي': 'dubai', 'إسطنبول': 'istanbul', 'مراكش': 'marrakech', mecca: 'mecca', makkah: 'mecca', madinah: 'medina', medina: 'medina' };
const normQuery = (v: string) => v.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
let normalizedDirectory: { row: HotelRow; search: string }[] | null = null;
let directoryCountries: string[] = [];

function hotelDirectory(url: URL) {
  if (!normalizedDirectory) {
    normalizedDirectory = directory.map(row => ({ row, search: normQuery(row[1] + ' ' + (cityAliases[row[2].toLowerCase()] ?? row[2]) + ' ' + row[3]) }));
    directoryCountries = Array.from(new Set(directory.map(r => r[3]))).sort();
  }
  const query = String(url.searchParams.get('q') ?? '').slice(0, 100).trim();
  const words = normQuery(cityAliases[query.toLowerCase()] ?? query).split(/\s+/).filter(Boolean);
  const country = String(url.searchParams.get('country') ?? '').slice(0, 2).toUpperCase();
  const offset = Math.min(directory.length, Math.max(0, Math.floor(Number(url.searchParams.get('offset')) || 0)));
  const matches = normalizedDirectory.filter(({ row, search }) => (!country || row[3] === country) && words.every(w => search.includes(w)));
  return new Response(JSON.stringify({ total: matches.length, catalogTotal: directory.length, countries: directoryCountries, items: matches.slice(offset, offset + 24).map(m => m.row) }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}

// No live hotel-availability provider is connected yet (pending a hotel affiliate
// program approval). The front end shows the directory + partner links instead.
const hotelAvailability = () => json({ success: false, availability: 'unavailable', error: 'Hotel availability is not connected' });

const normName = (s: string | null) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/&amp;?/g, ' ').replace(/[^a-z0-9؀-ۿ ]/g, ' ').replace(/\s+/g, ' ').trim();

function klookTpLink(target: string) {
  return `https://tp.media/r?marker=${MARKER}&trs=${TRS}&p=${KLOOK_PROGRAM.p}&campaign_id=${KLOOK_PROGRAM.campaign_id}&u=${encodeURIComponent(target)}`;
}

function goHotel(url: URL) {
  const q = url.searchParams;
  const okDate = (d: string | null) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? (d as string) : '';
  const base: Record<string, string> = {
    room_num: String(clampInt(q.get('rooms'), 1, 1, 9)), adult_num: String(clampInt(q.get('guests'), 2, 1, 9)),
    child_num: '0', age: '', check_in: okDate(q.get('in')), check_out: okDate(q.get('out')), currency: 'SAR',
  };
  const rawName = q.get('name') || '';
  const hotel = KLOOK_HOTELS[normName(rawName)];
  const cityId = KLOOK_CITIES[normName(q.get('city'))] || (hotel && hotel[1]) || '';
  let target = KLOOK_HOTELS_URL;
  if (hotel) {
    target = KLOOK_HOTELS_URL + 'searchresult/?' + new URLSearchParams({ ...base, stype: 'hotel', svalue: hotel[0], override: rawName, title: rawName, city_id: hotel[1] });
  } else if (cityId) {
    const t = KLOOK_CITY_TITLES[cityId] || '';
    target = KLOOK_HOTELS_URL + 'searchresult/?' + new URLSearchParams({ ...base, stype: 'city', svalue: cityId, override: t, title: t, city_id: cityId });
  }
  return new Response(null, { status: 302, headers: { location: klookTpLink(target), 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}

// ---------- AI (Gemini REST) ----------

async function gemini(env: Env, system: string, prompt: string, temperature: number) {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY as string },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error('gemini ' + res.status);
  const body: any = await res.json();
  return (body?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
}


// One entry point for the assistant: Gemini if a key is configured, otherwise free Cloudflare Workers AI.
async function llm(env: Env, system: string, prompt: string, temperature: number): Promise<string> {
  if (env.GEMINI_API_KEY) return gemini(env, system, prompt, temperature);
  if (!env.AI) throw new Error('no ai');
  const out = await env.AI.run(WORKERS_AI_MODEL, {
    messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
    max_tokens: 2000, temperature,
    chat_template_kwargs: { enable_thinking: false },
  });
  const text = typeof out === 'string' ? out
    : out?.response ?? out?.choices?.[0]?.message?.content ?? out?.result?.response ?? '';
  const t = (typeof text === 'string' ? text : Array.isArray(text) ? text.map((c: any) => c?.text ?? '').join('') : '').trim();
  if (!t) throw new Error('empty ai output: ' + JSON.stringify(out?.choices?.[0] ?? out).slice(0, 400));
  return t;
}

const GUIDE_CITIES: Array<[string, string, RegExp, boolean]> = [
  ['makkah', 'مكة', /مك[ةه]|makkah|mecca|عمر[ةه]|الحرم/i, false],
  ['madinah', 'المدينة المنورة', /المدين[ةه]|madinah|medina/i, false],
  ['jeddah', 'جدة', /جد[ةه]|jeddah/i, false],
  ['riyadh', 'الرياض', /الرياض|riyadh/i, false],
  ['dammam', 'الدمام', /الدمام|dammam/i, false],
  ['khobar', 'الخبر', /الخبر|khobar/i, false],
  ['alula', 'العلا', /العلا|alula|al ula/i, false],
  ['abha', 'أبها', /[أا]بها|abha/i, false],
  ['yanbu', 'ينبع', /ينبع|yanbu/i, false],
  ['dubai', 'دبي', /دبي|dubai/i, true],
  ['cairo', 'القاهرة', /القاهر[ةه]|مصر|cairo|egypt/i, true],
  ['istanbul', 'إسطنبول', /[إا]سطنبول|تركيا|istanbul|turkey/i, true],
  ['baku', 'باكو', /باكو|[أا]ذربيجان|baku|azerbaijan/i, true],
  ['casablanca', 'الدار البيضاء', /الدار البيضاء|كازابلانكا|casablanca/i, true],
  ['marrakech', 'مراكش', /مراكش|marrakech|marrakesh/i, true],
];

function assistantLinks(prompt: string, en = false) {
  const links: Array<{ label: string; url: string }> = [];
  let intl = false;
  for (const [slug, ar, re, isIntl] of GUIDE_CITIES) {
    if (re.test(prompt) && links.length < 4) { links.push({ label: en ? `Hotels guide: ${slug.charAt(0).toUpperCase() + slug.slice(1)}` : `دليل فنادق ${ar}`, url: en ? `/en/hotels/${slug}/` : `/hotels/${slug}/` }); intl = intl || isIntl; }
  }
  links.push(en ? { label: 'Search flights', url: 'https://flights.araboair.com/?currency=sar&locale=en' } : { label: 'ابحث عن رحلات طيران', url: 'https://flights.araboair.com/?currency=sar&locale=ar' });
  if (intl) links.push({ label: en ? 'eSIM data' : 'شريحة إنترنت eSIM', url: 'https://airalo.tpx.lu/Emz5PDYg' });
  if (!links.some(l => l.url.includes('/hotels/'))) links.push(en ? { label: 'All hotel guides', url: '/en/hotels/' } : { label: 'كل أدلة الفنادق', url: '/hotels/' });
  return links;
}

const PARSE_FALLBACK = {
  originCode: 'JED', destinationCode: 'IST', departureDate: '', returnDate: null, adults: 1, maxStops: 2,
  sortPreference: 'price', summaryText: 'رحلة من جدة (JED) إلى إسطنبول (IST)', clarificationNeeded: null,
};

async function aiParse(req: Request, env: Env) {
  const { prompt } = (await req.json().catch(() => ({}))) as { prompt?: string };
  if (!prompt) return json({ error: 'Prompt is required' }, 400);
  if (!env.GEMINI_API_KEY && !env.AI) return json({ success: true, ...PARSE_FALLBACK });
  const system = `You are an AI flight search parser for AraboAir. Today is ${new Date().toISOString().slice(0, 10)}.
Extract flight search details from the user prompt into strict JSON with keys:
originCode, destinationCode (IATA codes; default JED / IST if unknown), departureDate (YYYY-MM-DD, in the future),
returnDate (YYYY-MM-DD or null), adults (number, default 1), maxStops (0-4, default 2), sortPreference ('price' or 'fastest'),
summaryText (Arabic summary), clarificationNeeded (Arabic follow-up question if destination or dates are missing, else null).
Return ONLY valid JSON.`;
  try {
    const text = await llm(env, system, prompt.slice(0, 2000), 0.2);
    const parsed = JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim());
    return json({ success: true, ...parsed });
  } catch {
    return json({ success: true, ...PARSE_FALLBACK });
  }
}

async function travelAi(req: Request, env: Env) {
  const { prompt, lang } = (await req.json().catch(() => ({}))) as { prompt?: string; lang?: string };
  if (!prompt) return json({ error: 'Prompt is required' }, 400);
  const q = prompt.slice(0, 1000);
  const en = lang === 'en' || !/[\u0600-\u06FF]/.test(q);
  const links = assistantLinks(q, en);
  const tips = en ? ['Best time to book?', 'Hotels near the Haram', 'Family trip to Dubai'] : ['أفضل وقت للحجز؟', 'فنادق قريبة من الحرم', 'رحلة عائلية 4 أيام'];
  const fallback = {
    response: en ? 'The assistant is busy right now. Start from the links below: search flights or open a city hotel guide.' : 'المساعد مشغول حاليًا. تقدر تبدأ من الروابط بالأسفل: ابحث عن الطيران أو افتح دليل الفنادق للمدينة التي تريدها.',
    tips, links,
  };
  if (!env.GEMINI_API_KEY && !env.AI) return json(fallback);
  const system = `أنت "مساعد AraboAir"، مساعد سفر للمسافرين من السعودية والخليج. اليوم ${new Date().toISOString().slice(0, 10)}.
- أجب بنفس لغة المستخدم: بالعربية الفصحى المبسطة إذا كتب بالعربية، وبالإنجليزية إذا كتب بالإنجليزية. باختصار (من 4 إلى 8 أسطر)، وبنقاط عند الحاجة.
- ساعد في اختيار الوجهة والتوقيت والميزانية التقريبية وما يحتاجه المسافر (فندق، توصيلة مطار، شريحة إنترنت، جولات).
- لا تخترع أسعارًا أو مواعيد رحلات أو توفرًا. قل إن الأسعار الحقيقية تظهر عند البحث في الموقع.
- اكتب نصًا عاديًا بدون رموز تنسيق مثل النجوم أو العناوين، واستخدم • للنقاط.
- لا تكتب روابط في ردك؛ الموقع يضيف روابط البحث والأدلة تحت ردك تلقائيًا.
- إذا كان السؤال خارج السفر فاعتذر بلطف وأعد الحديث إلى السفر.`;
  let sys = system;
  if (previewEnabled(env)) {
    const facts = await agentFacts(q, env).catch(() => null);
    if (facts) {
      sys += `\n- بيانات البحث الفعلية أدناه. أجب منها فقط، واذكر المصدر ووقت جلب السعر. أسعار Travelpayouts مرجعية مؤرشفة. عروض Duffel تجريبية وغير قابلة للحجز، ولا تقدمها كأسعار حقيقية.\n${facts.text}`;
      links.unshift(facts.link);
    }
  }
  try {
    const text = await llm(env, sys, q, 0.5);
    const clean = text.replace(/\*\*/g, '').replace(/^\s*[*-]\s+/gm, '• ').replace(/^#+\s*/gm, '').trim();
    return json({ response: clean || fallback.response, tips, links });
  } catch (e) {
    return json({ ...fallback, note: String((e as any)?.message || e).slice(0, 700) });
  }
}


// ---------- Preview only (araboair-dev): unified search, Duffel test mode, stays, price alerts ----------

const PREVIEW_AIRPORTS: Array<[string, RegExp, number, number]> = [
  ['JED', /جد[ةه]|jeddah|\bjed\b/i, 21.54, 39.17], ['RUH', /الرياض|riyadh|\bruh\b/i, 24.71, 46.68],
  ['DMM', /الدمام|dammam|\bdmm\b/i, 26.43, 50.10], ['MED', /المدين[ةه]|madinah|medina|\bmed\b/i, 24.47, 39.61],
  ['DXB', /دبي|dubai|\bdxb\b/i, 25.20, 55.27], ['IST', /[إا]سطنبول|istanbul|\bist\b/i, 41.01, 28.98],
  ['LHR', /لندن|london|\blhr\b|\blon\b/i, 51.507, -0.128], ['CAI', /القاهر[ةه]|cairo|\bcai\b/i, 30.04, 31.24],
  ['GYD', /باكو|baku|\bgyd\b/i, 40.41, 49.87], ['CMN', /الدار البيضاء|casablanca|\bcmn\b/i, 33.57, -7.59],
];
const coordsFor = (code: string) => { const a = PREVIEW_AIRPORTS.find(x => x[0] === code); return a ? { lat: a[2], lng: a[3] } : null; };

function readFlightQuery(url: URL): FlightQuery | { error: string } {
  const q = url.searchParams;
  const code = (v: string | null, d: string) => (String(v || d).trim().toUpperCase().match(/^[A-Z]{3}$/)?.[0]) || '';
  const origin = code(q.get('origin'), 'JED'), destination = code(q.get('destination'), 'RUH');
  const departureDate = q.get('departureDate') || '', returnDate = q.get('returnDate') || '';
  const today = new Date().toISOString().slice(0, 10);
  const valid = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
  if (!origin || !destination || origin === destination) return { error: 'Invalid route' };
  if (!valid(departureDate) || departureDate < today || (returnDate && (!valid(returnDate) || returnDate < departureDate))) return { error: 'Invalid travel dates' };
  return {
    origin, destination, departureDate, returnDate: returnDate || undefined,
    adults: clampInt(q.get('adults'), 1, 1, 9), children: clampInt(q.get('children'), 0, 0, 8), infants: clampInt(q.get('infants'), 0, 0, 4),
    cabinClass: q.get('cabinClass') || 'economy',
  };
}

async function travelpayoutsArchived(fq: FlightQuery, env: Env, currency = 'SAR') {
  const u = new URL('https://internal/api/travel/search');
  Object.entries({ origin: fq.origin, destination: fq.destination, departureDate: fq.departureDate, returnDate: fq.returnDate || '', adults: String(fq.adults), children: String(fq.children), infants: String(fq.infants), cabinClass: fq.cabinClass, currency, sort: 'price' })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const started = Date.now();
  try {
    const res = await flightSearch(u, env);
    const body: any = await res.json();
    return {
      provider: env.TRAVELPAYOUTS_API_TOKEN ? 'Travelpayouts (Aviasales Data API)' : 'Travelpayouts via legacy backend',
      ok: res.ok && body?.success !== false, httpStatus: res.status, ms: Date.now() - started,
      priceType: 'archived_reference', retrievedAt: new Date().toISOString(),
      note: 'Archived prices from earlier Aviasales searches; final price and availability are confirmed by the partner.',
      error: body?.success === false ? String(body.error || 'unavailable') : undefined,
      partnerSearchUrl: body?.partnerSearchUrl || null,
      flights: (body?.flights || []).map((f: any) => ({ ...f, source: 'travelpayouts_archived', bookable: 'via_partner', currency: f.currency || currency })),
    };
  } catch (e: any) {
    return { provider: 'Travelpayouts', ok: false, httpStatus: 0, ms: Date.now() - started, priceType: 'archived_reference', error: String(e?.message || e).slice(0, 200), flights: [] };
  }
}

async function unifiedFlightSearch(url: URL, env: Env) {
  const fq = readFlightQuery(url);
  if ('error' in fq) return { success: false, error: fq.error };
  const code = aviasalesCode({ ...fq, returnDate: fq.returnDate || '' });
  const currency = normCurrency(url.searchParams.get('currency'));
  const [duffel, tp] = await Promise.allSettled([duffelFlightSearch(env, fq, currency), travelpayoutsArchived(fq, env, currency)]);
  return {
    success: true,
    query: fq,
    displayCurrency: currency,
    retrievedAt: new Date().toISOString(),
    duffel: duffel.status === 'fulfilled' ? duffel.value : { provider: 'Duffel (Test Mode)', ok: false, httpStatus: 0, error: 'Provider crashed', offers: [] },
    travelpayouts: tp.status === 'fulfilled' ? tp.value : { provider: 'Travelpayouts', ok: false, httpStatus: 0, error: 'Provider crashed', flights: [] },
    aviasales: {
      provider: 'Aviasales White Label (flights.araboair.com)',
      note: 'Live Aviasales results are not available to the app via API; this link opens the same search on the White Label.',
      whiteLabelUrlAr: `https://flights.araboair.com/flights/${code}?currency=${currency.toLowerCase()}&locale=ar`,
      whiteLabelUrlEn: `https://flights.araboair.com/flights/${code}?currency=${currency.toLowerCase()}&locale=en`,
      partnerSearchUrl: aviasalesPartnerUrl(code, currency),
    },
  };
}

async function staysPreview(url: URL, env: Env) {
  const q = url.searchParams;
  const testHotels = q.get('testHotels') === '1';
  const c = testHotels ? { lat: -24.38, lng: -128.32 } : coordsFor(String(q.get('city') || '').toUpperCase());
  if (!c) return json({ enabled: false, error: 'Unknown city code' }, 400);
  const checkIn = q.get('checkIn') || '', checkOut = q.get('checkOut') || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkIn) || !/^\d{4}-\d{2}-\d{2}$/.test(checkOut) || checkOut <= checkIn) return json({ enabled: false, error: 'Invalid dates' }, 400);
  const r = await duffelStaysSearch(env, { ...c, checkIn, checkOut, adults: clampInt(q.get('adults'), 2, 1, 6), rooms: clampInt(q.get('rooms'), 1, 1, 3), radiusKm: testHotels ? 2 : 10, displayCurrency: normCurrency(q.get('currency')) });
  return json({ ...r, location: testHotels ? 'Duffel test hotels location' : q.get('city') });
}

// Price alerts use only prices a customer can actually follow (Travelpayouts/Aviasales). Duffel test prices are excluded.
async function priceAlertCheck(url: URL, env: Env) {
  const fq = readFlightQuery(url);
  if ('error' in fq) return json({ success: false, error: fq.error }, 400);
  const threshold = parseFloat(url.searchParams.get('thresholdSar') || '');
  if (!(threshold > 0)) return json({ success: false, error: 'thresholdSar is required' }, 400);
  const tp = await travelpayoutsArchived(fq, env, 'SAR');
  const eligible = (tp.flights || []).filter((f: any) => f.source === 'travelpayouts_archived' && f.currency === 'SAR' && Number.isFinite(f.price));
  const best = eligible.sort((a: any, b: any) => a.price - b.price)[0] || null;
  return json({
    success: true, mode: 'preview_dry_run', notificationsSent: 0,
    eligibleSource: tp.provider, excluded: ['duffel_test (test-mode prices are never used for customer alerts)'],
    eligibleCount: eligible.length, providerOk: tp.ok, providerError: tp.error,
    bestPrice: best ? { price: best.price, currency: 'SAR', airline: best.airline, departureDate: best.departureDate, priceType: 'archived_reference', retrievedAt: tp.retrievedAt } : null,
    triggered: Boolean(best && best.price <= threshold), thresholdSar: threshold,
    message: best ? (best.price <= threshold ? 'Would notify (dry run, nothing sent)' : 'Above threshold, no alert') : 'No eligible prices for this route/date',
  });
}

async function duffelSelfTest(url: URL, env: Env) {
  const base = Date.now();
  const d = (days: number) => new Date(base + days * 86_400_000).toISOString().slice(0, 10);
  const routes: Array<[string, string, string]> = [['JED', 'RUH', d(30)], ['JED', 'DXB', d(35)], ['JED', 'LHR', d(40)], ['RUH', 'IST', d(45)]];
  const only = url.searchParams.get('route');
  const pick = only ? routes.filter(r => `${r[0]}-${r[1]}` === only) : routes;
  const rows = [];
  for (const [o, de, date] of pick) {
    const r = await duffelFlightSearch(env, { origin: o, destination: de, departureDate: date, adults: 1, children: 0, infants: 0, cabinClass: 'economy' });
    const s = r.offers[0];
    rows.push({ route: `${o}-${de}`, date, httpStatus: r.httpStatus, requestId: r.requestId, offerRequestId: r.offerRequestId, liveMode: r.liveMode, offers: r.offers.length, rawOffers: r.rawOfferCount, droppedNonTest: r.droppedNonTestOffers, sample: s ? `${s.totalAmount} ${s.currency}${s.sarEstimate != null ? ` (~${s.sarEstimate} SAR)` : ''} — ${s.airline}` : null, error: r.error || null, ms: r.ms });
  }
  return json({ tokenState: duffelTokenState(env), ranAt: new Date().toISOString(), rows });
}

// Grounding for the AI Travel Agent (preview only): find a route in the prompt and search the providers.
async function agentFacts(q: string, env: Env) {
  const found: string[] = [];
  for (const [codeIata, re] of PREVIEW_AIRPORTS) {
    const m = q.search(re);
    if (m >= 0 && !found.includes(codeIata)) found.push(codeIata + '@' + m);
  }
  if (found.length < 2) return null;
  const [o, de] = found.sort((a, b) => +a.split('@')[1] - +b.split('@')[1]).map(x => x.split('@')[0]);
  const date = q.match(/\d{4}-\d{2}-\d{2}/)?.[0] || new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  const u = new URL(`https://internal/api/flights/unified?origin=${o}&destination=${de}&departureDate=${date}`);
  const r: any = await unifiedFlightSearch(u, env);
  if (!r.success) return null;
  const lines: string[] = [`Route ${o}-${de}, departure ${date}, searched at ${r.retrievedAt}.`];
  const tp = r.travelpayouts.flights.slice(0, 3);
  lines.push(tp.length ? `Travelpayouts archived reference prices (not live, confirm with partner): ` + tp.map((f: any) => `${f.airline} ${f.price} ${f.currency} on ${f.departureDate}`).join('; ') : `Travelpayouts: no archived prices (${r.travelpayouts.error || 'none'}).`);
  const du = r.duffel.offers.slice(0, 3);
  lines.push(du.length ? `Duffel TEST MODE offers (demo only, NOT bookable, never present as real prices): ` + du.map((f: any) => `${f.airline} ${f.totalAmount} ${f.currency}`).join('; ') : `Duffel test mode: no offers (${r.duffel.error || 'none'}).`);
  return { text: lines.join('\n'), link: { label: `Aviasales ${o}→${de}`, url: r.aviasales.whiteLabelUrlAr } };
}

// ---------- Router ----------

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === '/go/hotel') return goHotel(url);
      if (p === '/api/travel/search' && req.method === 'GET') return await flightSearch(url, env);
      if (p === '/api/travel/hotel-directory') return hotelDirectory(url);
      if (p === '/api/travel/hotels') return hotelAvailability();
      if (p === '/api/travel/ai-parse' && req.method === 'POST') return (env.GEMINI_API_KEY || env.AI) ? await aiParse(req, env) : await legacyPost(p, req);
      if (p === '/api/travel-ai' && req.method === 'POST') return await travelAi(req, env);
      if (p.startsWith('/api/preview/') || p.startsWith('/api/duffel/') || p === '/api/flights/unified' || p === '/api/price-alert/check') {
        if (!previewEnabled(env)) return json({ error: 'Not found' }, 404);
        if (p === '/api/preview/config') {
          const country = (req as any).cf?.country || null;
          return json({ preview: true, mode: env.PREVIEW_MODE, duffelToken: duffelTokenState(env), travelpayoutsToken: Boolean(env.TRAVELPAYOUTS_API_TOKEN), country, suggestedCurrency: currencyForCountry(country) });
        }
        if (p === '/api/flights/unified') return json(await unifiedFlightSearch(url, env));
        if (p.startsWith('/api/duffel/offer/')) return json(await duffelGetOffer(env, decodeURIComponent(p.slice('/api/duffel/offer/'.length)), normCurrency(url.searchParams.get('currency'))));
        if (p === '/api/duffel/stays') return await staysPreview(url, env);
        if (p === '/api/price-alert/check') return await priceAlertCheck(url, env);
        if (p === '/api/duffel/selftest') return await duffelSelfTest(url, env);
      }
      if (p.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    } catch {
      return json({ success: false, error: 'Service temporarily unavailable' }, 502);
    }
    const res = await env.ASSETS.fetch(req);
    // Never let browsers keep a stale copy of the HTML shell.
    if ((res.headers.get('content-type') || '').includes('text/html')) {
      const h = new Headers(res.headers);
      h.set('cache-control', 'no-cache');
      return new Response(res.body, { status: res.status, headers: h });
    }
    return res;
  },
};
