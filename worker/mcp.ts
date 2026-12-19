// AraboAir MCP server (Streamable HTTP, stateless JSON responses) at /mcp.
// Read-only tools only: flight fares and hotel directory search with partner links.
// No user data is stored and no authentication is needed (public travel data).

type Handlers = {
  flights: (url: URL) => Promise<Response>;
  hotels: (url: URL) => Response;
  origin: string;
};

const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const IATA = /^[A-Z]{3}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const TOOLS = [
  {
    name: 'search_flights',
    title: 'Search flight fares',
    description:
      'Find recent reference fares for a flight route between two airports (IATA codes, e.g. JED to IST) for one economy adult, with a link to check live prices and book on the partner site. Prices come from recent Aviasales searches and may change.',
    inputSchema: {
      type: 'object',
      properties: {
        origin: { type: 'string', description: 'Departure airport or city IATA code, 3 letters, e.g. JED' },
        destination: { type: 'string', description: 'Arrival airport or city IATA code, 3 letters, e.g. IST' },
        departure_date: { type: 'string', description: 'Departure date, YYYY-MM-DD, today or later' },
        return_date: { type: 'string', description: 'Optional return date, YYYY-MM-DD; omit for one way' },
        currency: { type: 'string', description: 'Optional 3-letter currency code, default SAR' },
        flexible: { type: 'boolean', description: 'Optional: also include fares up to 7 days around the dates' },
      },
      required: ['origin', 'destination', 'departure_date'],
      additionalProperties: false,
    },
    annotations: { title: 'Search flight fares', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
  {
    name: 'search_hotels',
    title: 'Search hotels',
    description:
      'Search a worldwide hotel directory by city or hotel name (Arabic or English), optionally limited to a country, and return hotels with a link to check rooms and prices on the partner site. Does not return live availability or prices.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'City or hotel name, e.g. "Makkah" or "Hilton Dubai"' },
        country: { type: 'string', description: 'Optional ISO 3166-1 alpha-2 country code, e.g. SA' },
        check_in: { type: 'string', description: 'Optional check-in date, YYYY-MM-DD, used in the booking link' },
        check_out: { type: 'string', description: 'Optional check-out date, YYYY-MM-DD, used in the booking link' },
        guests: { type: 'integer', description: 'Optional number of adult guests, 1-9, default 2', minimum: 1, maximum: 9 },
      },
      required: ['query'],
      additionalProperties: false,
    },
    annotations: { title: 'Search hotels', readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
  },
];

class ToolInputError extends Error {}

const text = (value: unknown) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value) }] });
const toolError = (message: string) => ({ ...text(message), isError: true });

async function callFlights(args: any, h: Handlers) {
  const origin = String(args?.origin ?? '').trim().toUpperCase();
  const destination = String(args?.destination ?? '').trim().toUpperCase();
  const departure = String(args?.departure_date ?? '');
  const ret = args?.return_date == null ? '' : String(args.return_date);
  const currency = String(args?.currency ?? 'SAR').trim().toUpperCase();
  if (!IATA.test(origin) || !IATA.test(destination)) throw new ToolInputError('origin and destination must be 3-letter IATA codes, e.g. JED and IST.');
  if (origin === destination) throw new ToolInputError('origin and destination must be different.');
  if (!DATE.test(departure) || (ret && !DATE.test(ret))) throw new ToolInputError('Dates must use the format YYYY-MM-DD.');
  if (!/^[A-Z]{3}$/.test(currency)) throw new ToolInputError('currency must be a 3-letter code such as SAR or USD.');
  const url = new URL(h.origin + '/api/travel/search');
  url.search = new URLSearchParams({ origin, destination, departureDate: departure, returnDate: ret, currency, flexible: args?.flexible ? '1' : '0' }).toString();
  const res = await h.flights(url);
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || body?.success === false) {
    if (res.status === 400) throw new ToolInputError('The dates are invalid: departure must be today or later and the return after departure.');
    return { ...text({ fares: [], message: 'Fares are temporarily unavailable. Use the link to check live prices.', check_prices_url: body?.partnerSearchUrl }), isError: !body?.partnerSearchUrl };
  }
  const fares = (body.flights || []).slice(0, 10).map((f: any) => ({
    airline: f.code, flight: f.flightNo, departure_date: f.departureDate, return_date: f.returnDate || undefined,
    departure_time: f.depTime === '—' ? undefined : f.depTime, from: f.depCode, to: f.arrCode,
    stops: f.duration === 'مباشر' ? 0 : Number.parseInt(f.duration, 10) || undefined,
    price: f.price, currency: f.currency, book_url: f.partnerUrl,
  }));
  return text({
    route: `${origin}-${destination}`, departure_date: departure, return_date: ret || undefined, currency,
    note: fares.length
      ? 'Reference fares for one economy adult from recent searches; confirm the final price on the partner site.'
      : 'No saved reference fares for this route and date. This does not mean there are no flights: give the user check_prices_url, which opens a live search with current flights and prices from all airlines on the route.',
    fares, check_prices_url: body.partnerSearchUrl,
  });
}

function callHotels(args: any, h: Handlers) {
  const query = String(args?.query ?? '').trim().slice(0, 100);
  const country = args?.country == null ? '' : String(args.country).trim().toUpperCase();
  const checkIn = args?.check_in == null ? '' : String(args.check_in);
  const checkOut = args?.check_out == null ? '' : String(args.check_out);
  const guests = args?.guests == null ? 2 : Number(args.guests);
  if (!query) throw new ToolInputError('query must name a city or hotel.');
  if (country && !/^[A-Z]{2}$/.test(country)) throw new ToolInputError('country must be a 2-letter code such as SA.');
  if ((checkIn && !DATE.test(checkIn)) || (checkOut && !DATE.test(checkOut))) throw new ToolInputError('Dates must use the format YYYY-MM-DD.');
  if (checkIn && checkOut && checkOut <= checkIn) throw new ToolInputError('check_out must be after check_in.');
  if (!Number.isInteger(guests) || guests < 1 || guests > 9) throw new ToolInputError('guests must be a whole number from 1 to 9.');
  const url = new URL(h.origin + '/api/travel/hotel-directory');
  url.search = new URLSearchParams({ q: query, ...(country ? { country } : {}) }).toString();
  return h.hotels(url).json().then((body: any) => {
    const hotels = (body.items || []).slice(0, 10).map((row: any[]) => {
      const link = new URL(h.origin + '/go/hotel');
      link.search = new URLSearchParams({ name: row[1], city: row[2], guests: String(guests), ...(checkIn ? { in: checkIn } : {}), ...(checkOut ? { out: checkOut } : {}) }).toString();
      return { name: row[1], city: row[2], country: row[3], latitude: row[4], longitude: row[5], rooms_and_prices_url: link.toString() };
    });
    return text({ query, total_matches: body.total ?? hotels.length, hotels, note: hotels.length ? 'Open a link to see available rooms and prices.' : 'No hotels matched; try a different spelling or the city name.' });
  });
}

async function dispatch(msg: any, h: Handlers) {
  const id = msg?.id;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(-32600, 'Invalid request');
  const isNotification = id === undefined;
  switch (msg.method) {
    case 'initialize': {
      const asked = msg.params?.protocolVersion;
      return ok({
        protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'araboair', title: 'AraboAir', version: '1.0.0' },
        instructions: 'Search flight fares and hotels. Results include links to check live prices on partner sites.',
      });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'tools/call': {
      const name = msg.params?.name, args = msg.params?.arguments ?? {};
      try {
        if (name === 'search_flights') return ok(await callFlights(args, h));
        if (name === 'search_hotels') return ok(await callHotels(args, h));
        return err(-32602, 'Unknown tool: ' + String(name).slice(0, 64));
      } catch (e) {
        if (e instanceof ToolInputError) return ok(toolError(e.message));
        return ok(toolError('The travel service is temporarily unavailable. Please try again shortly.'));
      }
    }
    default:
      if (isNotification) return null;
      return err(-32601, 'Method not found: ' + msg.method.slice(0, 64));
  }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, mcp-protocol-version, mcp-session-id, authorization', 'access-control-allow-methods': 'POST, OPTIONS' };

export async function handleMcp(req: Request, h: Handlers): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { ...CORS, allow: 'POST, OPTIONS' } });
  let body: any;
  try {
    const raw = await req.text();
    if (raw.length > 64_000) throw new Error('too large');
    body = JSON.parse(raw);
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS });
  }
  const batch = Array.isArray(body);
  const messages = (batch ? body : [body]).slice(0, 20);
  const replies = (await Promise.all(messages.map(m => dispatch(m, h)))).filter(Boolean);
  if (!replies.length) return new Response(null, { status: 202, headers: CORS });
  return Response.json(batch ? replies : replies[0], { headers: { ...CORS, 'cache-control': 'no-store' } });
}
