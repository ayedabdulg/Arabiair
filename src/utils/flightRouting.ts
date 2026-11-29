/**
 * Flight search URL builder preserving exact IATA codes, dates, passengers, and cabin class.
 * Supports Aviasales / Travelpayouts and White Label search formats, plus Kiwi deep links.
 */

export interface FlightSearchParams {
  origin: string; // e.g. 'JED'
  destination: string; // e.g. 'RUH'
  departureDate: string; // 'YYYY-MM-DD'
  returnDate?: string; // 'YYYY-MM-DD' or empty
  adults?: number | string;
  children?: number | string;
  infants?: number | string;
  cabinClass?: string; // 'economy' | 'business' | 'first' | 'premium_economy'
  marker?: string;
  whiteLabelUrl?: string;
  segments?: Array<{
    origin: string;
    destination: string;
    date: string;
  }>;
}

export function formatIataDateDDMM(d: string | null | undefined): string {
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

/**
 * Returns the compact Aviasales parameter string:
 * e.g. JED1511RUH22111 or JED1511RUHc2
 */
export function buildAviasalesParams(params: FlightSearchParams): string {
  const orig = String(params.origin || 'JED').trim().toUpperCase();
  const dest = String(params.destination || 'RUH').trim().toUpperCase();
  const depDDMM = formatIataDateDDMM(params.departureDate) || '1511';
  const retDDMM = formatIataDateDDMM(params.returnDate);

  let routePart = '';
  if (params.segments && params.segments.length > 1) {
    // Multi-city format: ORIG1dateDEST1-ORIG2dateDEST2
    routePart = params.segments
      .map((seg) => {
        const segOrig = seg.origin.trim().toUpperCase();
        const segDest = seg.destination.trim().toUpperCase();
        const segDate = formatIataDateDDMM(seg.date) || depDDMM;
        return `${segOrig}${segDate}${segDest}`;
      })
      .join('-');
  } else if (retDDMM) {
    // Round-trip format: ORIGdepDESTret
    routePart = `${orig}${depDDMM}${dest}${retDDMM}`;
  } else {
    // One-way format: ORIGdepDEST
    routePart = `${orig}${depDDMM}${dest}`;
  }

  // Cabin class character: c = business, f = first, w = premium economy, blank = economy
  let cabinChar = '';
  if (params.cabinClass === 'business') cabinChar = 'c';
  else if (params.cabinClass === 'first') cabinChar = 'f';
  else if (params.cabinClass === 'premium_economy') cabinChar = 'w';

  // Passenger digits: adults (1-9), children (0-9), infants (0-9)
  const numAdults = Math.min(Math.max(parseInt(String(params.adults || 1), 10) || 1, 1), 9);
  const numChildren = Math.min(Math.max(parseInt(String(params.children || 0), 10) || 0, 0), 9);
  const numInfants = Math.min(Math.max(parseInt(String(params.infants || 0), 10) || 0, 0), 9);

  let passDigits = `${numAdults}`;
  if (numInfants > 0) {
    passDigits = `${numAdults}${numChildren}${numInfants}`;
  } else if (numChildren > 0) {
    passDigits = `${numAdults}${numChildren}`;
  }

  return `${routePart}${cabinChar}${passDigits}`;
}

/**
 * Builds the official Aviasales / Travelpayouts affiliate search URL or White Label URL
 * for the exact selected route with all parameters preserved.
 *
 * Example Output:
 * One-way: https://www.aviasales.com/search/JED1511RUH1?marker=unsKatJC
 * Round-trip: https://www.aviasales.com/search/JED1511RUH22111?marker=unsKatJC
 * Business: https://www.aviasales.com/search/JED1511RUH2211c1?marker=unsKatJC
 */
export function buildAviasalesSearchUrl(params: FlightSearchParams): string {
  const aviasalesParams = buildAviasalesParams(params);
  const cleanMarker = params.marker || 'unsKatJC';
  const whiteLabel = params.whiteLabelUrl;

  if (whiteLabel && whiteLabel.trim()) {
    const base = whiteLabel.trim().replace(/\/$/, '');
    return `${base}/flights/${aviasalesParams}`;
  }

  return `https://www.aviasales.com/search/${aviasalesParams}?marker=${cleanMarker}`;
}

/**
 * Builds Kiwi.com tracked deep link for the exact selected route.
 */
export function buildKiwiSearchUrl(params: FlightSearchParams): string {
  const orig = String(params.origin || 'JED').trim().toUpperCase();
  const dest = String(params.destination || 'RUH').trim().toUpperCase();
  const dep = params.departureDate || '2026-11-15';
  const ret = params.returnDate ? `&return=${params.returnDate}` : '';
  const numAdults = Math.min(Math.max(parseInt(String(params.adults || 1), 10) || 1, 1), 9);
  const numChildren = Math.min(Math.max(parseInt(String(params.children || 0), 10) || 0, 0), 9);
  const numInfants = Math.min(Math.max(parseInt(String(params.infants || 0), 10) || 0, 0), 9);

  return `https://www.kiwi.com/deep?from=${orig}&to=${dest}&departure=${dep}${ret}&adults=${numAdults}&children=${numChildren}&infants=${numInfants}&cabinclass=${params.cabinClass || 'economy'}&affilid=k5WfAmER`;
}
