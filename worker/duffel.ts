// Duffel (API v2) integration — TEST MODE ONLY, used by the isolated araboair-dev preview Worker.
// Safety rules enforced here:
//  - The token is read from the Worker secret DUFFEL_API_TOKEN and is never returned, logged or sent to the browser.
//  - Any token that does not start with "duffel_test_" is refused before a single request is made.
//  - Every offer/result is checked for live_mode === false; anything else is dropped and reported.
//  - No orders, payments or stays bookings are ever created. Checkout stops at a review screen.

const DUFFEL_API = 'https://api.duffel.com';

export interface DuffelEnv {
  DUFFEL_API_TOKEN?: string;
  PREVIEW_MODE?: string;
}

export type TokenState = 'missing' | 'not_test' | 'ok';

export function duffelTokenState(env: DuffelEnv): TokenState {
  const t = (env.DUFFEL_API_TOKEN || '').trim();
  if (!t) return 'missing';
  return t.startsWith('duffel_test_') ? 'ok' : 'not_test';
}

export const previewEnabled = (env: DuffelEnv) => env.PREVIEW_MODE === 'duffel-test';

interface DuffelCall { status: number; requestId: string | null; body: any; error?: string; ms: number }

async function duffelFetch(env: DuffelEnv, path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<DuffelCall> {
  const state = duffelTokenState(env);
  if (state !== 'ok') {
    return { status: 0, requestId: null, body: null, error: state === 'missing' ? 'DUFFEL_API_TOKEN is not set on this Worker' : 'Refused: token is not a Duffel test token (duffel_test_)', ms: 0 };
  }
  const started = Date.now();
  try {
    const res = await fetch(DUFFEL_API + path, {
      method: init.method || 'GET',
      headers: {
        Authorization: 'Bearer ' + (env.DUFFEL_API_TOKEN as string).trim(),
        'Duffel-Version': 'v2',
        Accept: 'application/json',
        'Accept-Encoding': 'gzip',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(init.timeoutMs ?? 28000),
    });
    const requestId = res.headers.get('x-request-id');
    const body: any = await res.json().catch(() => null);
    let error: string | undefined;
    if (!res.ok) {
      const e = body?.errors?.[0];
      error = [e?.code, e?.title, e?.message].filter(Boolean).join(' — ').slice(0, 300) || 'HTTP ' + res.status;
    }
    return { status: res.status, requestId, body, error, ms: Date.now() - started };
  } catch (e: any) {
    return { status: 0, requestId: null, body: null, error: String(e?.name === 'TimeoutError' ? 'Timeout' : e?.message || e).slice(0, 200), ms: Date.now() - started };
  }
}

// ---------- Currency (estimate only) ----------
// Duffel returns prices in the organisation's billing currency. We keep that original price and add an
// estimate in the visitor's currency (chosen by them, or suggested from their country).

export const SUPPORTED_CURRENCIES = ['SAR', 'AED', 'KWD', 'OMR', 'BHD', 'QAR', 'USD', 'EUR'];
const COUNTRY_CURRENCY: Record<string, string> = { SA: 'SAR', AE: 'AED', KW: 'KWD', OM: 'OMR', BH: 'BHD', QA: 'QAR', US: 'USD' };
const EURO = new Set(['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK']);
export function currencyForCountry(country: string | null | undefined) {
  const c = String(country || '').toUpperCase();
  return COUNTRY_CURRENCY[c] || (EURO.has(c) ? 'EUR' : c ? 'USD' : 'SAR');
}
export const normCurrency = (v: string | null | undefined) => {
  const c = String(v || '').toUpperCase();
  return SUPPORTED_CURRENCIES.includes(c) ? c : 'SAR';
};

const rateCache = new Map<string, { rates: Record<string, number>; at: string }>();
export async function fxRate(from: string, to: string): Promise<{ rate: number; source: string; at: string } | null> {
  const f = (from || '').toUpperCase(), t = (to || '').toUpperCase();
  if (!f || !t) return null;
  if (f === t) return { rate: 1, source: 'same currency', at: new Date().toISOString() };
  let entry = rateCache.get(f);
  if (!entry) {
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/' + encodeURIComponent(f), { cf: { cacheTtl: 21600, cacheEverything: true }, signal: AbortSignal.timeout(5000) } as RequestInit);
      const j: any = await r.json();
      if (j?.result === 'success' && j.rates) {
        entry = { rates: j.rates, at: j.time_last_update_utc ? new Date(j.time_last_update_utc).toISOString() : new Date().toISOString() };
        rateCache.set(f, entry);
      }
    } catch { /* no reliable rate */ }
  }
  const v = entry?.rates?.[t];
  return v > 0 ? { rate: v, source: 'open.er-api.com', at: entry!.at } : null;
}
export const toSarRate = (cur: string) => fxRate(cur, 'SAR');

async function estimate(amount: number, from: string, to: string) {
  const fx = await fxRate(from, to);
  if (!fx || !Number.isFinite(amount)) return null;
  const v = amount * fx.rate;
  return { amount: to === 'KWD' || to === 'BHD' || to === 'OMR' ? Math.round(v * 1000) / 1000 : Math.round(v), currency: to, rate: fx.rate, source: fx.source, at: fx.at };
}

// ---------- Flights ----------

export interface FlightQuery {
  origin: string; destination: string; departureDate: string; returnDate?: string;
  adults: number; children: number; infants: number; cabinClass: string;
}

const isoMinutes = (d: string | null | undefined) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(d || '');
  if (!m) return null;
  return (+(m[1] || 0)) * 1440 + (+(m[2] || 0)) * 60 + (+(m[3] || 0));
};

function normCondition(c: any) {
  if (!c) return { status: 'unknown' as const };
  if (c.allowed === false) return { status: 'not_allowed' as const };
  return { status: 'allowed' as const, penaltyAmount: c.penalty_amount ?? null, penaltyCurrency: c.penalty_currency ?? null };
}

export async function normalizeOffer(o: any, displayCurrency = 'SAR') {
  const conv = await toSarRate(o.total_currency);
  const total = parseFloat(o.total_amount);
  const local = await estimate(total, o.total_currency, displayCurrency);
  const slices = (o.slices || []).map((s: any) => {
    const segs = s.segments || [];
    const first = segs[0] || {}, last = segs[segs.length - 1] || {};
    const bags = (first.passengers?.[0]?.baggages || []) as any[];
    return {
      origin: s.origin?.iata_code || first.origin?.iata_code,
      destination: s.destination?.iata_code || last.destination?.iata_code,
      departingAt: first.departing_at || null,
      arrivingAt: last.arriving_at || null,
      durationMinutes: isoMinutes(s.duration),
      stops: Math.max(0, segs.length - 1) + segs.reduce((n: number, g: any) => n + (g.stops?.length || 0), 0),
      stopAirports: segs.slice(0, -1).map((g: any) => g.destination?.iata_code).filter(Boolean),
      flights: segs.map((g: any) => `${g.marketing_carrier?.iata_code || ''}${g.marketing_carrier_flight_number || ''}`),
      baggage: bags.length ? bags.map(b => ({ type: b.type, quantity: b.quantity })) : null,
    };
  });
  return {
    id: o.id,
    source: 'duffel_test' as const,
    liveMode: o.live_mode,
    bookable: false,
    airline: o.owner?.name || '—',
    airlineCode: o.owner?.iata_code || '',
    airlineLogo: o.owner?.logo_symbol_url || (o.owner?.iata_code ? `https://images.kiwi.com/airlines/64/${o.owner.iata_code}.png` : null),
    slices,
    totalAmount: total,
    currency: o.total_currency,
    baseAmount: o.base_amount != null ? parseFloat(o.base_amount) : null,
    baseCurrency: o.base_currency || null,
    taxAmount: o.tax_amount != null ? parseFloat(o.tax_amount) : null,
    taxCurrency: o.tax_currency || null,
    sarEstimate: conv && Number.isFinite(total) ? Math.round(total * conv.rate) : null,
    fx: conv ? { rate: conv.rate, source: conv.source, at: conv.at } : null,
    localEstimate: local,
    expiresAt: o.expires_at || null,
    priceGuaranteeExpiresAt: o.payment_requirements?.price_guarantee_expires_at || null,
    conditions: {
      change: normCondition(o.conditions?.change_before_departure),
      refund: normCondition(o.conditions?.refund_before_departure),
    },
    passengerIds: (o.passengers || []).map((p: any) => ({ id: p.id, type: p.type || null, age: p.age ?? null })),
    retrievedAt: new Date().toISOString(),
  };
}

export async function duffelFlightSearch(env: DuffelEnv, q: FlightQuery, displayCurrency = 'SAR') {
  const passengers = [
    ...Array.from({ length: q.adults }, () => ({ type: 'adult' })),
    ...Array.from({ length: q.children }, () => ({ age: 8 })),
    ...Array.from({ length: q.infants }, () => ({ age: 1 })),
  ];
  const slices = [{ origin: q.origin, destination: q.destination, departure_date: q.departureDate }];
  if (q.returnDate) slices.push({ origin: q.destination, destination: q.origin, departure_date: q.returnDate });
  const cabin = ['economy', 'premium_economy', 'business', 'first'].includes(q.cabinClass) ? q.cabinClass : 'economy';
  const call = await duffelFetch(env, '/air/offer_requests?return_offers=true&supplier_timeout=20000', {
    method: 'POST', body: { data: { slices, passengers, cabin_class: cabin, max_connections: 1 } },
  });
  const data = call.body?.data;
  const rawOffers: any[] = Array.isArray(data?.offers) ? data.offers : [];
  const liveOffers = rawOffers.filter(o => o?.live_mode !== false).length;
  const testOffers = rawOffers.filter(o => o?.live_mode === false)
    .sort((a, b) => parseFloat(a.total_amount) - parseFloat(b.total_amount))
    .slice(0, 25);
  const offers = await Promise.all(testOffers.map(o => normalizeOffer(o, displayCurrency)));
  return {
    provider: 'Duffel (Test Mode)',
    ok: call.status >= 200 && call.status < 300 && data?.live_mode === false,
    httpStatus: call.status,
    requestId: call.requestId,
    offerRequestId: data?.id || null,
    liveMode: data?.live_mode ?? null,
    rawOfferCount: rawOffers.length,
    droppedNonTestOffers: liveOffers,
    error: call.error || (data && data.live_mode !== false ? 'Refused: response is not test mode' : undefined),
    ms: call.ms,
    priceCurrency: rawOffers[0]?.total_currency || null,
    offers: data?.live_mode === false ? offers : [],
  };
}

// Re-fetch an offer right before review (price may change or offer may expire).
export async function duffelGetOffer(env: DuffelEnv, offerId: string, displayCurrency = 'SAR') {
  if (!/^off_[A-Za-z0-9]+$/.test(offerId)) return { ok: false, httpStatus: 400, error: 'Invalid offer id' };
  const call = await duffelFetch(env, '/air/offers/' + offerId + '?return_available_services=false', { timeoutMs: 15000 });
  const o = call.body?.data;
  if (!o || call.status !== 200) {
    const expired = call.status === 404 || call.status === 422 || /expired|not_found/i.test(call.error || '');
    return { ok: false, httpStatus: call.status, requestId: call.requestId, expired, error: call.error };
  }
  if (o.live_mode !== false) return { ok: false, httpStatus: call.status, requestId: call.requestId, error: 'Refused: offer is not test mode' };
  const offer = await normalizeOffer(o, displayCurrency);
  const expired = offer.expiresAt ? Date.parse(offer.expiresAt) <= Date.now() : false;
  return { ok: !expired, httpStatus: call.status, requestId: call.requestId, expired, offer };
}

// ---------- Stays ----------

export async function duffelStaysSearch(env: DuffelEnv, p: { lat: number; lng: number; checkIn: string; checkOut: string; adults: number; rooms: number; radiusKm?: number; displayCurrency?: string }) {
  const call = await duffelFetch(env, '/stays/search', {
    method: 'POST',
    body: { data: { rooms: p.rooms, location: { radius: p.radiusKm ?? 5, geographic_coordinates: { latitude: p.lat, longitude: p.lng } }, check_in_date: p.checkIn, check_out_date: p.checkOut, guests: Array.from({ length: p.adults }, () => ({ type: 'adult' })) } },
  });
  const results: any[] = Array.isArray(call.body?.data?.results) ? call.body.data.results : [];
  const nonTest = results.filter(r => r?.live_mode === true).length;
  const hotels = await Promise.all(results.filter(r => r?.live_mode !== true).slice(0, 12).map(async r => {
    const a = r.accommodation || {};
    const cur = r.cheapest_rate_currency || a.cheapest_rate_currency || null;
    const amt = parseFloat(r.cheapest_rate_total_amount ?? a.cheapest_rate_total_amount);
    const conv = cur ? await toSarRate(cur) : null;
    const local = cur ? await estimate(amt, cur, p.displayCurrency || 'SAR') : null;
    return {
      id: r.id, source: 'duffel_stays_test', bookable: false,
      name: a.name || '—',
      rating: a.rating ?? null, reviewScore: a.review_score ?? null,
      address: [a.location?.address?.line_one, a.location?.address?.city_name].filter(Boolean).join(', ') || null,
      photos: (a.photos || []).slice(0, 4).map((x: any) => x.url).filter(Boolean),
      amenities: (a.amenities || []).slice(0, 8).map((x: any) => x.description || x.type).filter(Boolean),
      rooms: (a.rooms || []).slice(0, 3).map((rm: any) => ({
        name: rm.name,
        rates: (rm.rates || []).slice(0, 2).map((rt: any) => ({ total: rt.total_amount, currency: rt.total_currency, board: rt.board_type, cancellation: rt.cancellation_timeline?.length ? 'refundable_until_' + rt.cancellation_timeline[0]?.before : 'non_refundable_or_unknown' })),
      })),
      cheapestTotal: Number.isFinite(amt) ? amt : null, currency: cur,
      sarEstimate: conv && Number.isFinite(amt) ? Math.round(amt * conv.rate) : null,
      localEstimate: local,
      expiresAt: r.expires_at || null,
    };
  }));
  return {
    provider: 'Duffel Stays (Test Mode)',
    enabled: call.status >= 200 && call.status < 300,
    httpStatus: call.status, requestId: call.requestId, error: call.error, ms: call.ms,
    resultCount: results.length, droppedNonTest: nonTest, hotels,
  };
}
