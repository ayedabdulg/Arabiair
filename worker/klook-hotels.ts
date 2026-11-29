// Klook hotel IDs (svalue) and city IDs, matched and verified by hand from Klook's
// own hotel search. Keys are normalised hotel names (see normName in index.ts).
// Hotels not listed here fall back to a Klook city search for their city.
export const KLOOK_HOTELS: Record<string, [string, string]> = {
  'le meridien makkah': ['306734', '701877'],
  'le meridien towers': ['586253', '701877'],
  'le meridien towers makkah': ['586253', '701877'],
  'intercontinental madinah dar al iman': ['415503', '701873'],
  'al madinah harmony': ['55267', '701873'],
  'elaf al mashaer': ['247427', '701877'],
  'moevenpick hotel and residence hajar tower': ['287141', '701877'],
  'movenpick hotel and residence hajar tower': ['287141', '701877'],
  'movenpick hotel amp residence hajar tower makkah': ['287141', '701877'],
  'movenpick hajar tower makkah': ['287141', '701877'],
  'intercontinental dar al hijra madinah': ['403768', '701873'],
  'intercontinental dar al hijra ic madinah': ['403768', '701873'],
  'swissotel makkah': ['407859', '701877'],
  'raffles makkah palace': ['408461', '701877'],
  'raffles makkha palace': ['408461', '701877'],
  'makkah clock royal tower fai': ['442345', '701877'],
  'makkah clock royal tower a fairmont hotel': ['442345', '701877'],
  'al safwah royal orchid': ['311566', '701877'],
  'drnef hotel makkah': ['492208', '701877'],
  'dar al taqwa hotel': ['42732', '701873'],
  'elaf taiba': ['394696', '701873'],
  'elaf bakkah hotel': ['254645', '701877'],
  'conrad jabal omar makkah': ['419109', '701877'],
  'hilton suites jabal omar makkah': ['286823', '701877'],
  'hilton hotel convention jabal omar makkah': ['275472', '701877'],
  'doubletree by hilton jabal omar makkah': ['453515', '701877'],
  'jabal omar hyatt regency makkah': ['436139', '701877'],
  'wirgan al noor tapestry collection by hilton': ['1891729', '701877'],
  'doubletree by hilton makkah aziziyah': ['694097', '701877'],
  'spark by hilton makkah aziziyah': ['2212268', '701877'],
  'diyar ajwa tapestry collection by hilton': ['2071679', '701873'],
  'doubletree by hilton madinah gate': ['1984110', '701873'],
  'intercontinental dar al tawhid makkah': ['497019', '701877'],
  'intercontinental dar al tawhid': ['497019', '701877'],
};

// City name (Arabic or English, normalised) -> Klook city ID.
export const KLOOK_CITIES: Record<string, string> = {
  makkah: '701877', mecca: '701877', 'مكة': '701877', 'مكة المكرمة': '701877',
  madinah: '701873', medina: '701873', 'المدينة': '701873', 'المدينة المنورة': '701873',
  jeddah: '701613', 'جدة': '701613',
  riyadh: '701697', 'الرياض': '701697',
  dubai: '78', 'دبي': '78',
  istanbul: '186', 'إسطنبول': '186', 'اسطنبول': '186',
  marrakesh: '289', marrakech: '289', 'مراكش': '289',
  dammam: '701771', 'الدمام': '701771',
  casablanca: '18433', 'الدار البيضاء': '18433', 'كازابلانكا': '18433',
  alula: '703413', 'al ula': '703413', 'العلا': '703413',
  khobar: '703433', 'al khobar': '703433', 'الخبر': '703433',
  abha: '703442', 'أبها': '703442', 'ابها': '703442',
  yanbu: '701429', 'ينبع': '701429',
  cairo: '284', 'القاهرة': '284',
  baku: '342', 'باكو': '342',
};

export const KLOOK_CITY_TITLES: Record<string, string> = {
  '701877': 'Mecca', '701873': 'Medina', '701613': 'Jeddah', '701697': 'Riyadh',
  '78': 'Dubai', '186': 'Istanbul', '289': 'Marrakech', '701771': 'Dammam', '18433': 'Casablanca',
  '703413': 'AlUla', '703433': 'Khobar', '703442': 'Abha', '701429': 'Yanbu', '284': 'Cairo', '342': 'Baku',
};
