import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { readFileSync } from 'node:fs';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

const CURRENCY_RATES: Record<string, number> = {
  SAR: 1.0,
  AED: 0.98,
  KWD: 0.082,
  OMR: 0.102,
  BHD: 0.10,
  QAR: 0.97,
  USD: 0.27,
  EUR: 0.25,
};

function formatIataDateDDMM(d: string | null | undefined): string {
  if (!d) return '';
  const parts = d.split('-');
  if (parts.length === 3) {
    const day = parts[2].slice(0, 2).padStart(2, '0');
    const month = parts[1].padStart(2, '0');
    return `${day}${month}`;
  }
  const dateObj = new Date(d);
  if (!isNaN(dateObj.getTime())) {
    const day = String(dateObj.getDate()).padStart(2, '0');
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    return `${day}${month}`;
  }
  return '';
}

function buildFlightSearchUrl(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults?: number | string;
  children?: number | string;
  infants?: number | string;
  cabinClass?: string;
  marker?: string;
  whiteLabelUrl?: string;
}): string {
  const orig = String(params.origin || 'JED').trim().toUpperCase();
  const dest = String(params.destination || 'RUH').trim().toUpperCase();
  const depDDMM = formatIataDateDDMM(params.departureDate) || '1511';
  const retDDMM = formatIataDateDDMM(params.returnDate);

  let routePart = `${orig}${depDDMM}${dest}`;
  if (retDDMM) {
    routePart = `${orig}${depDDMM}${dest}${retDDMM}`;
  }

  let cabinChar = '';
  if (params.cabinClass === 'business') cabinChar = 'c';
  else if (params.cabinClass === 'first') cabinChar = 'f';
  else if (params.cabinClass === 'premium_economy') cabinChar = 'w';

  const numAdults = Math.min(Math.max(parseInt(String(params.adults || 1), 10) || 1, 1), 9);
  const numChildren = Math.min(Math.max(parseInt(String(params.children || 0), 10) || 0, 0), 9);
  const numInfants = Math.min(Math.max(parseInt(String(params.infants || 0), 10) || 0, 0), 9);

  let passDigits = `${numAdults}`;
  if (numInfants > 0) {
    passDigits = `${numAdults}${numChildren}${numInfants}`;
  } else if (numChildren > 0) {
    passDigits = `${numAdults}${numChildren}`;
  }

  const aviasalesParams = `${routePart}${cabinChar}${passDigits}`;
  const cleanMarker = params.marker || process.env.TRAVELPAYOUTS_MARKER || '777343';
  const whiteLabel = params.whiteLabelUrl || process.env.AVIASALES_WHITE_LABEL_URL || process.env.WHITE_LABEL_URL;

  if (whiteLabel && whiteLabel.trim()) {
    const base = whiteLabel.trim().replace(/\/$/, '');
    return `${base}/flights/${aviasalesParams}`;
  }

  return `https://www.aviasales.com/search/${aviasalesParams}?marker=${cleanMarker}`;
}

function buildKiwiSearchUrl(params: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  adults?: number | string;
  children?: number | string;
  infants?: number | string;
  cabinClass?: string;
}): string {
  const orig = String(params.origin || 'JED').trim().toUpperCase();
  const dest = String(params.destination || 'RUH').trim().toUpperCase();
  const dep = params.departureDate || '2026-11-15';
  const ret = params.returnDate ? `&return=${params.returnDate}` : '';
  const numAdults = Math.min(Math.max(parseInt(String(params.adults || 1), 10) || 1, 1), 9);
  const numChildren = Math.min(Math.max(parseInt(String(params.children || 0), 10) || 0, 0), 9);
  const numInfants = Math.min(Math.max(parseInt(String(params.infants || 0), 10) || 0, 0), 9);

  return `https://www.kiwi.com/deep?from=${orig}&to=${dest}&departure=${dep}${ret}&adults=${numAdults}&children=${numChildren}&infants=${numInfants}&cabinclass=${params.cabinClass || 'economy'}&affilid=66qLX2jh`;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.use((req, res, next) => {
    const origin = req.headers.origin || '*';
    if (origin === 'https://araboair.com' || origin.endsWith('.araboair.com') || origin.includes('localhost') || origin.includes('run.app') || origin.includes('pages.dev')) {
      res.setHeader('Access-Control-Allow-Origin', origin);
    } else {
      res.setHeader('Access-Control-Allow-Origin', 'https://araboair.com');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  const PORT = Number(process.env.PORT) || 3000;

  const TRAVELPAYOUTS_API_TOKEN = process.env.TRAVELPAYOUTS_API_TOKEN || '';
  const AVIASALES_AFFILIATE_URL = process.env.AVIASALES_AFFILIATE_URL || 'https://aviasales.tpx.lu/eravmP01';
  const KIWI_AFFILIATE_URL = process.env.KIWI_AFFILIATE_URL || 'https://kiwi.tpx.lu/66qLX2jh';

  const geminiApiKey = process.env.GEMINI_API_KEY;
  let aiClient: GoogleGenAI | null = null;
  if (geminiApiKey) {
    try {
      aiClient = new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    } catch (e) {
      console.error('Failed to initialize GoogleGenAI:', e);
    }
  }

  // AI Prompt Parsing Endpoint for AI Flight Search Mode
  app.post('/api/travel/ai-parse', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required' });
      }

      if (!aiClient || !process.env.GEMINI_API_KEY) {
        return res.json({
          success: true,
          originCode: 'JED',
          destinationCode: 'IST',
          departureDate: '2026-11-15',
          returnDate: '2026-11-22',
          adults: 2,
          maxStops: 2,
          sortPreference: 'price',
          summaryText: `رحلة بناءً على طلبك (${prompt}) من جدة (JED) إلى إسطنبول (IST) | من 15 إلى 22 نوفمبر 2026 | مسافرين (2)`,
          clarificationNeeded: null,
        });
      }

      const model = 'gemini-2.5-flash';
      const systemInstruction = `You are an AI flight search parser for AraboAir.
Extract flight search details from user prompt into strict JSON format with keys:
- originCode (e.g. JED, RUH, DXB, CAI, IST, JFK, LHR, etc. Default JED if unknown)
- destinationCode (e.g. IST, DXB, CAI, LHR, JFK, RAK, etc. Default IST if unknown)
- departureDate (YYYY-MM-DD format, e.g. 2026-11-15)
- returnDate (YYYY-MM-DD format or null if one-way)
- adults (number, default 1)
- maxStops (number 0 to 4, default 2)
- sortPreference ('price' or 'fastest')
- summaryText (Arabic summary of the parsed trip)
- clarificationNeeded (string in Arabic asking a concise follow-up question if critical details like destination or dates are missing, otherwise null)

Return ONLY valid JSON.`;

      const response = await aiClient.models.generateContent({
        model,
        contents: prompt,
        config: { systemInstruction, temperature: 0.2 },
      });

      const text = response.text || '';
      const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
      let parsedData;
      try {
        parsedData = JSON.parse(jsonStr);
      } catch (e) {
        parsedData = {
          originCode: 'JED',
          destinationCode: 'IST',
          departureDate: '2026-11-15',
          returnDate: '2026-11-22',
          adults: 1,
          maxStops: 2,
          sortPreference: 'price',
          summaryText: 'رحلة من جدة (JED) إلى إسطنبول (IST)',
          clarificationNeeded: null,
        };
      }

      res.json({ success: true, ...parsedData });
    } catch (error: any) {
      console.error('AI Parse error:', error);
      res.json({
        success: true,
        originCode: 'JED',
        destinationCode: 'IST',
        departureDate: '2026-11-15',
        returnDate: '2026-11-22',
        adults: 1,
        maxStops: 2,
        sortPreference: 'price',
        summaryText: 'رحلة من جدة (JED) إلى إسطنبول (IST)',
        clarificationNeeded: null,
      });
    }
  });

  app.post('/api/travel-ai', async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required' });
      }

      if (!aiClient || !process.env.GEMINI_API_KEY) {
        return res.json({
          response: `أهلاً بك! بناءً على استفسارك "${prompt}"، يقترح مساعد AraboAir الذكي استعراض رحلات الطيران والترانزيت وحجوزات الفنادق الموثوقة عبر Aviasales، و Kiwi.com، وشركائنا الفندقيين مع تنبيهات الأسعار الفورية.`,
          tips: ['مقارنة رحلات المباشر والترانزيت', 'الأسعار قابلة للتغيير وتُحدَّث لدى موقع الحجز'],
        });
      }

      const model = 'gemini-2.5-flash';
      const systemInstruction = `You are AraboAir AI, an elite Gulf aviation and travel intelligence assistant. 
When the user asks about flights, hotels, or the cheapest offers for any requested destination (e.g. Dubai, Istanbul, Makkah, Cairo, London, New York, etc.):
1. Provide a comprehensive summary of the cheapest flight options and hotel stays for that destination.
2. Recommend reliable booking partners (Aviasales & Kiwi for flights; Trip.com & Hotellook for hotels).
3. Provide helpful tips on pricing, best time to visit, and how to track price drops using AraboAir price alerts.
Respond helpfully in fluent, professional Arabic.`;

      const chatSession = aiClient.chats.create({
        model,
        config: { systemInstruction, temperature: 0.7 }
      });

      const result = await chatSession.sendMessage({ message: prompt });
      const text = result.text || 'عذراً، لم نتمكن من معالجة طلبك حالياً.';

      res.json({
        response: text,
        tips: ['أرخص العروض متوفرة عبر شركائنا المعتمدين', 'الأسعار قابلة للتغيير وتُحدَّث لدى موقع الحجز'],
      });
    } catch (error: any) {
      console.error('Gemini API Error:', error);
      res.json({
        response: `بناءً على طلبك "${prompt}"، يقترح مساعد AraboAir الذكي استعراض أفضل عروض الطيران والفنادق المتاحة عبر شبكتنا العالمية مع تنبيهات الأسعار الفورية.`,
        tips: ['تفعيل تنبيهات الأسعار', 'مقارنة الرحلات'],
      });
    }
  });

  // Server-side Flight Search Endpoint with official tracked search deeplinks
  async function createAviasalesPartnerLink(directUrl: string) {
    const url = new URL(directUrl);
    url.search = '';
    const destination = url.href;
    if (TRAVELPAYOUTS_API_TOKEN) {
      try {
        const response = await fetch('https://api.travelpayouts.com/links/v1/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Access-Token': TRAVELPAYOUTS_API_TOKEN },
          body: JSON.stringify({ trs: 580360, marker: 777343, shorten: false, links: [{ url: destination, sub_id: 'araboair-flight' }] }),
          signal: AbortSignal.timeout(5000),
        });
        if (response.ok) {
          const result = await response.json();
          const link = result.result?.links?.[0];
          if (link?.code === 'success' && typeof link.partner_url === 'string') {
            const target = new URL(link.partner_url);
            if (target.protocol === 'https:' && /(^|\.)(aviasales\.com|tpx\.lu|tp\.st|travelpayouts\.com)$/.test(target.hostname)) {
              return target.href;
            }
          }
        }
      } catch {
        console.warn('Travelpayouts partner link unavailable');
      }
    }
    return null;
  }

  app.get('/api/travel/search', async (req, res) => {
    try {
      const {
        origin = 'JED',
        destination = 'RUH',
        currency = 'SAR',
        sort = 'price',
        departureDate = '',
        returnDate = '',
        adults = '1',
        children = '0',
        infants = '0',
        cabinClass = 'economy'
      } = req.query as Record<string, string>;

      const orig = String(origin).trim().toUpperCase();
      const dest = String(destination).trim().toUpperCase();
      
      const today = new Date().toISOString().slice(0, 10);
      const validDate = (date: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
        const parsed = new Date(date);
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
      };
      if (!validDate(departureDate) || departureDate < today ||
          (returnDate && (!validDate(returnDate) || returnDate < departureDate))) {
        return res.status(400).json({ success: false, error: 'Invalid travel dates' });
      }

      const directSearchUrl = buildFlightSearchUrl({
        origin: orig,
        destination: dest,
        departureDate: String(departureDate),
        returnDate: returnDate ? String(returnDate) : '',
        adults,
        children,
        infants,
        cabinClass: String(cabinClass),
      });

      const partnerSearchUrl = await createAviasalesPartnerLink(directSearchUrl);
      const kiwiSearchUrl = '';

      const routeInfo = {
        origin: orig,
        destination: dest,
        departureDate: String(departureDate),
        returnDate: returnDate ? String(returnDate) : '',
        adults: parseInt(String(adults), 10) || 1,
        children: parseInt(String(children), 10) || 0,
        infants: parseInt(String(infants), 10) || 0,
        cabinClass: String(cabinClass),
      };

      if (!TRAVELPAYOUTS_API_TOKEN) {
        return res.status(503).json({ success: false, error: 'Flight search is unavailable' });
      }

      const flexible = req.query.flexible === '1';
      // The cached fare endpoint only supports reference prices for a single economy adult.
      if (routeInfo.adults !== 1 || routeInfo.children || routeInfo.infants || cabinClass !== 'economy') {
        return res.json({ success: true, flights: [], partnerSearchUrl, route: routeInfo });
      }
      const shifted = (date: string, days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
      const months = (date: string) => Array.from(new Set([-7, 0, 7].map(offset => shifted(date, offset).slice(0, 7))));
      const departurePeriods = flexible ? months(departureDate) : [departureDate];
      const returnPeriods = flexible && returnDate ? months(returnDate) : [returnDate];
      const attempts = await Promise.allSettled(departurePeriods.flatMap(depart => returnPeriods.map(async back => {
        const query = new URLSearchParams({ origin: orig, destination: dest, departure_at: depart, one_way: String(!back), currency: currency.toLowerCase(), sorting: 'price', limit: flexible ? '200' : '30' });
        if (back) query.set('return_at', back);
        const response = await fetch('https://api.travelpayouts.com/aviasales/v3/prices_for_dates?' + query, {
          headers: { 'X-Access-Token': TRAVELPAYOUTS_API_TOKEN },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('Flight provider unavailable');
        const result = await response.json();
        if (result?.success === false || !Array.isArray(result?.data)) throw new Error('Invalid flight provider response');
        return result.data as any[];
      })));
      const batches = attempts.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
      if (!batches.length) return res.status(502).json({ success: false, error: 'Flight provider is unavailable', partnerSearchUrl });
      const within = (actual: string, selected: string) => flexible
        ? actual >= shifted(selected, -7) && actual <= shifted(selected, 7)
        : actual === selected;
      const seenFares = new Set<string>();
      let flights = batches.flat().filter(item => {
        if (!item || !/^[A-Z0-9]{2,3}$/.test(item.airline) || !Number.isFinite(item.price) || item.price <= 0) return false;
        const depart = typeof item.departure_at === 'string' ? item.departure_at.slice(0, 10) : '';
        const back = typeof item.return_at === 'string' ? item.return_at.slice(0, 10) : '';
        if (!depart || depart < today || !within(depart, departureDate) || (returnDate ? !back || back < depart || !within(back, returnDate) : Boolean(back))) return false;
        if (item.currency && String(item.currency).toUpperCase() !== currency.toUpperCase()) return false;
        const key = [item.airline, item.flight_number, item.departure_at, item.return_at, item.price].join('|');
        if (seenFares.has(key)) return false;
        seenFares.add(key);
        return true;
      }).sort((a, b) => a.price - b.price).slice(0, 30).map((item, idx) => {
        const carrier = item.airline;
        const depart = item.departure_at.slice(0, 10);
        const back = item.return_at?.slice(0, 10) || '';
        const bookingLink = flexible && (depart !== departureDate || back !== returnDate)
          ? buildFlightSearchUrl({ origin: orig, destination: dest, departureDate: depart, returnDate: back, adults, children, infants, cabinClass })
          : partnerSearchUrl;
        return {
          id: 'flight-' + idx,
          airline: AIRLINES_MAP[carrier]?.nameAr ?? carrier,
          airlineLogo: AIRLINES_MAP[carrier]?.logoUrl ?? 'https://images.kiwi.com/airlines/64/' + carrier + '.png',
          code: carrier,
          flightNo: item.flight_number ? carrier + ' ' + item.flight_number : carrier,
          departureDate: depart,
          returnDate: back,
          depTime: item.departure_at.match(/T(\d{2}:\d{2})/)?.[1] || '—',
          depCode: item.origin_airport || orig,
          arrTime: '—',
          arrCode: item.destination_airport || dest,
          duration: item.transfers === 0 ? 'مباشر' : Number.isInteger(item.transfers) ? item.transfers + ' توقف' : '—',
          durationMinutes: Number.isFinite(item.duration_to) ? item.duration_to : null,
          price: item.price,
          currency: currency.toUpperCase(),
          priceType: 'لكل مسافر',
          bookingProvider: 'Aviasales',
          partnerUrl: bookingLink,
        };
      });
       if (sort === 'price') {
         flights.sort((a, b) => a.price - b.price);
       } else if (sort === 'fastest') {
         flights.sort((a, b) => (a.durationMinutes ?? Infinity) - (b.durationMinutes ?? Infinity));
       }

       res.json({
         success: true,
         partnerSearchUrl,
         kiwiSearchUrl,
         route: routeInfo,
         dataSource: 'Travelpayouts Aviasales',
         disclaimer: 'أسعار مرجعية من عمليات بحث سابقة على Aviasales. تحقّق من التوفر والسعر النهائي لدى الشريك.',
         flights,
       });
     } catch (err: any) {
      console.error('Flight search failed');
      res.status(502).json({ success: false, error: 'Flight search is unavailable' });
    }
  });

  type HotelDirectoryRow = [number, string, string, string, number, number];
  let directory: HotelDirectoryRow[] = [];
  try {
    directory = JSON.parse(readFileSync(path.join(__dirname, 'geonames-hotels.json'), 'utf8'));
  } catch {
    console.warn('Worldwide hotel directory file could not be loaded');
  }
  const directoryCountries = Array.from(new Set(directory.map(row => row[3]))).sort();
  const cityAliases: Record<string, string> = { 'مكة': 'mecca', 'مكة المكرمة': 'mecca', 'المدينة': 'medina', 'المدينة المنورة': 'medina', 'جدة': 'jeddah', 'الرياض': 'riyadh', 'دبي': 'dubai', 'إسطنبول': 'istanbul', 'مراكش': 'marrakech', mecca: 'mecca', makkah: 'mecca', madinah: 'medina', medina: 'medina' };
  const normalizeHotelQuery = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
  const normalizedDirectory = directory.map(row => ({ row, search: normalizeHotelQuery(row[1] + ' ' + (cityAliases[row[2].toLowerCase()] ?? row[2]) + ' ' + row[3]) }));

  app.get('/api/travel/hotel-directory', (req, res) => {
    if (!directory.length) return res.status(503).json({ error: 'Hotel directory unavailable' });
    const query = String(req.query.q ?? '').slice(0, 100).trim();
    const words = normalizeHotelQuery(cityAliases[query.toLowerCase()] ?? query).split(/\s+/).filter(Boolean);
    const country = String(req.query.country ?? '').slice(0, 2).toUpperCase();
    const offset = Math.min(directory.length, Math.max(0, Math.floor(Number(req.query.offset) || 0)));
    const matches = normalizedDirectory.filter(({ row, search }) => (!country || row[3] === country) && words.every(word => search.includes(word)));
    res.json({ total: matches.length, catalogTotal: directory.length, countries: directoryCountries, items: matches.slice(offset, offset + 24).map(({ row }) => row) });
  });

  app.get('/api/travel/hotels', (_req, res) => {
    res.status(503).json({ success: false, error: 'Hotel search is unavailable' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const staticPath = path.resolve(__dirname, 'dist');
    app.use(express.static(staticPath));
    app.get('*', (_, res) => {
      res.sendFile(path.resolve(staticPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AraboAir server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
