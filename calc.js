// Бюджет Пърт: calculation only. No screens, no display text, no prices.
// Prices come from the shared facts file; every key it reads is listed in KEYS.

export const PERMANENT = ['189', '190'];
export const POINTS_TESTED = ['189', '190', '491'];
export const VISAS = [...POINTS_TESTED, '482'];
const WEEKS_PER_MONTH = 52 / 12;
const HOURS_PER_CARE_DAY = 10;

export const DEFAULTS = Object.freeze({
  visa: null,                 // '189' | '190' | '491' | '482'
  sponsor491: 'state',        // 'state' | 'family'
  adults: 1,                  // 1 | 2
  children: [],               // ages in years
  mainEnglish: 'test',        // 'test' | 'done' | 'exempt'
  partnerEnglish: 'unsure',   // 'proof' | 'test' | 'none' | 'unsure'
  adultChildrenEnglish: 'unsure', // same values, for children aged 18+
  policeCountries: 1,         // countries per person, 12+ months in the past 10 years
  skillsCost: null,           // null = use the range
  translationsCost: null,     // no reliable price: the person types it, null = not included
  medicalCost: null,         // whole family, typed; used when there is no checked price
  flightsCost: null,
  stay: 'temp',               // 'temp' | 'friends'
  tempWeekly: null,             // typed weekly price of temporary housing; null = use the range
  firstWeeks: 4,              // weeks before moving into the rental
  homeType: 'unit',           // 'unit' | 'townhouse' | 'house'
  bedrooms: 2,
  suburb: null,               // id from the Suburb Selector
  area: null,                 // fallback when no suburb is chosen
  weeklyRent: null,           // typed by the person, wins over suburb and area
  pet: false,
  transport: 'car',           // 'car' | 'public'
  vehicleCost: null,
  drivers: 1,
  careDays: 5,                // 0-5 a week, for children aged 0-4
  careDailyFee: null,
  familyIncome: null,
  parentsActive: null,        // each parent over 48 hours a fortnight; null = not sure
  diningMonthly: null,        // whole household; null = not included
  kidsActivitiesMonthly: null, // all children; null = not included
  eurPerAud: null,            // typed rate, else the one in the facts file
  livingMonths: 3,
  bufferPct: 20,
});

export const KEYS = {
  eurPerAud: 'fx.eur_per_aud',
  visaPrimary: v => `visa.${v}.primary`,
  visaAdult: v => `visa.${v}.adult`,
  visaChild: v => `visa.${v}.child`,
  secondInstalment: v => `visa.${v}.second_instalment`,
  nomination: v => `visa.${v}.nomination_wa`,
  englishTest: 'predeparture.english_test',
  skills: 'predeparture.skills_assessment',
  medicalAdult: 'predeparture.medical.adult',
  medicalChild: 'predeparture.medical.child',
  police: 'predeparture.police_certificate',
  flight: 'arrival.flight.person',
  temp: size => `housing.temp.${size}.weekly`,
  areaRent: (area, type, beds) => `housing.zone.${area}.${type === 'house' ? 'house' : 'unit'}${beds}`,
  bondWeeks: 'housing.bond_weeks',
  bondCapRent: 'housing.bond_cap_weekly_rent',
  advanceWeeks: 'housing.advance_weeks',
  petBond: 'housing.pet_bond',
  car: 'arrival.vehicle.default',
  vehicleTransfer: 'arrival.vehicle.transfer_fee',
  licence: 'arrival.licence_transfer',
  groceries: n => `monthly.groceries.${n}`,
  utilitiesBase: 'monthly.utilities.base',
  utilitiesExtra: 'monthly.utilities.extra_person',
  phone: 'monthly.phone.adult',
  carRunning: 'monthly.car_running',
  publicTransport: 'monthly.public_transport.adult',
  careDailyFee: 'childcare.daily_fee',
  ccsHourlyCap: 'ccs.hourly_cap',
  ccsFullRateIncome: 'ccs.standard.full_rate_income',
  ccsZeroIncome: 'ccs.standard.zero_income',
  ccsHigher: n => `ccs.higher.limit_${n}`,     // 1-4: end of 95%, end of slide, end of 80%, end of slide to 50%
  ccsHigherCutoff: 'ccs.higher.cutoff_income',
  ccsHoursBase: 'ccs.hours_fortnight.base',
  ccsHoursFull: 'ccs.hours_fortnight.full',
  ccsWithheld: 'ccs.withheld_percent',
  ovhc: size => `monthly.ovhc.${size}`,
  schoolAnnual: v => `school.${v}.family_annual`,
};

// Income range used only when the person skips the income question.
export const CCS_RANGE_TOP_INCOME = 200000;

// ---------- facts ----------

// The unit each formula expects. Anything else is refused, except EUR for AUD.
const UNITS = [
  [/^(visa|predeparture)\.|^arrival\.(flight|vehicle|licence_transfer)|^housing\.pet_bond$/, 'AUD'],
  [/^housing\.(temp|zone)\.|^housing\.bond_cap_weekly_rent$/, 'AUD/week'],
  [/^housing\.(bond|advance)_weeks$/, 'weeks'],
  [/^childcare\.daily_fee$/, 'AUD/day'],
  [/^ccs\.hourly_cap$/, 'AUD/hour'],
  [/^ccs\.(standard|higher)\.|^school\./, 'AUD/year'],
  [/^ccs\.hours_fortnight\./, 'hours/fortnight'],
  [/^ccs\.withheld_percent$/, 'percent'],
];
const PER_MONTH = { 'AUD/month': 1, 'AUD/week': WEEKS_PER_MONTH, 'AUD/year': 1 / 12 };

export function createFacts(file, today, eurPerAud = null) {
  const usable = e => e && e.status !== 'unverified' &&
    (Number.isFinite(e.value) || (Number.isFinite(e.min) && Number.isFinite(e.max)));

  // Today's price, else the next one due, else the latest expired one, marked outdated.
  function pick(entries) {
    const started = entries.filter(e => !e.valid_from || e.valid_from <= today);
    const live = started.find(e => !e.valid_to || e.valid_to >= today);
    if (live) return { entry: live };
    const next = entries.filter(e => e.valid_from > today).sort((x, y) => x.valid_from.localeCompare(y.valid_from))[0];
    if (next) return { entry: next };
    const last = started.sort((x, y) => y.valid_to.localeCompare(x.valid_to))[0];
    return last ? { entry: last, outdated: true } : null;
  }

  function get(key) {
    const found = pick([].concat(file.facts[key] ?? []).filter(usable));
    if (!found) return null;
    const { entry, outdated = false } = found;
    let factor = 1;
    if (key.startsWith('monthly.')) factor = PER_MONTH[entry.unit];
    else if (key !== KEYS.eurPerAud) {
      const expected = UNITS.find(([pattern]) => pattern.test(key))?.[1];
      if (entry.unit === 'EUR' && expected === 'AUD') factor = 1 / (eurPerAud ?? get(KEYS.eurPerAud)?.min);
      else if (entry.unit !== expected) factor = undefined;
    }
    if (!Number.isFinite(factor)) return null;    // wrong unit or no exchange rate: never guess
    const exact = Number.isFinite(entry.value);
    return {
      min: (exact ? entry.value : entry.min) * factor,
      max: (exact ? entry.value : entry.max) * factor,
      estimate: entry.status !== 'verified' || outdated,
      outdated,
      sources: entry.sources ?? [],
    };
  }
  function suburbRent(id, type, beds) {
    const rent = file.suburbs?.[id]?.rent;
    const value = rent?.[type === 'house' ? 'house' : 'unit']?.[String(beds)];
    return Number.isFinite(value)
      ? { min: value, max: value, estimate: false, sources: [].concat(rent.source ?? []) }
      : null;
  }
  return { get, suburbRent };
}

// ---------- answers ----------

const amount = v => (Number.isFinite(v) && v >= 0 ? v : null);
const whole = (v, min, max, fallback) =>
  Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const oneOf = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);

// Resets every answer that no longer applies, so a changed answer can't leave
// a stale one behind. Safe on anything read back from storage.
export function cleanAnswers(raw = {}) {
  const a = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) if (raw?.[key] !== undefined) a[key] = raw[key];

  a.visa = oneOf(a.visa, VISAS, null);
  a.sponsor491 = a.visa === '491' ? oneOf(a.sponsor491, ['state', 'family'], 'state') : DEFAULTS.sponsor491;
  a.adults = whole(a.adults, 1, 2, 1);
  a.children = (Array.isArray(a.children) ? a.children : [])
    .filter(Number.isFinite).map(n => whole(n, 0, 25, 0)).sort((x, y) => y - x);
  a.mainEnglish = oneOf(a.mainEnglish, a.visa === '482' ? ['test', 'done', 'exempt'] : ['test', 'done'], 'test');
  const english = ['proof', 'test', 'none', 'unsure'];
  a.partnerEnglish = a.adults === 2 ? oneOf(a.partnerEnglish, english, 'unsure') : DEFAULTS.partnerEnglish;
  a.adultChildrenEnglish = a.children.some(n => n >= 18)
    ? oneOf(a.adultChildrenEnglish, english, 'unsure') : DEFAULTS.adultChildrenEnglish;
  a.policeCountries = whole(a.policeCountries, 1, 10, 1);
  a.skillsCost = POINTS_TESTED.includes(a.visa) ? amount(a.skillsCost) : null;
  a.translationsCost = amount(a.translationsCost);
  a.medicalCost = amount(a.medicalCost);
  a.diningMonthly = amount(a.diningMonthly);
  a.kidsActivitiesMonthly = a.children.some(n => n < 18) ? amount(a.kidsActivitiesMonthly) : null;
  a.eurPerAud = a.eurPerAud >= 0.1 && a.eurPerAud <= 2 ? a.eurPerAud : null;
  a.flightsCost = amount(a.flightsCost);
  a.stay = oneOf(a.stay, ['temp', 'friends'], 'temp');
  a.tempWeekly = a.stay === 'temp' ? amount(a.tempWeekly) : null;
  a.firstWeeks = whole(a.firstWeeks, 0, 26, 4);
  a.homeType = oneOf(a.homeType, ['unit', 'townhouse', 'house'], 'unit');
  a.bedrooms = whole(a.bedrooms, 1, 5, 2);
  a.suburb = typeof a.suburb === 'string' ? a.suburb : null;
  a.area = !a.suburb && typeof a.area === 'string' ? a.area : null;
  a.weeklyRent = amount(a.weeklyRent) || null;
  a.pet = a.pet === true;
  a.transport = oneOf(a.transport, ['car', 'public'], 'car');
  a.vehicleCost = a.transport === 'car' ? amount(a.vehicleCost) : null;
  a.drivers = a.transport === 'car'
    ? whole(a.drivers, 1, a.adults, 1) : DEFAULTS.drivers;
  const inCare = a.children.some(n => n <= 4);
  a.careDays = inCare ? whole(a.careDays, 0, 5, 5) : DEFAULTS.careDays;
  a.careDailyFee = inCare && a.careDays > 0 ? amount(a.careDailyFee) || null : null;
  const subsidy = inCare && a.careDays > 0 && PERMANENT.includes(a.visa);
  a.familyIncome = subsidy ? amount(a.familyIncome) : null;
  a.parentsActive = subsidy && typeof a.parentsActive === 'boolean' ? a.parentsActive : null;
  a.livingMonths = whole(a.livingMonths, 0, 24, 3);
  a.bufferPct = whole(a.bufferPct, 0, 100, 20);
  return a;
}

// Which questions matter for these answers. The screens decide order and wording.
export function visibleQuestions(answers) {
  const a = cleanAnswers(answers);
  const inCare = a.children.some(n => n <= 4);
  const care = inCare && a.careDays > 0;
  const points = POINTS_TESTED.includes(a.visa);
  return [
    'visa', a.visa === '491' && 'sponsor491', 'adults', 'children',
    'mainEnglish',
    points && a.adults === 2 && 'partnerEnglish',
    points && a.children.some(n => n >= 18) && 'adultChildrenEnglish',
    'medicalCost', 'policeCountries', 'translationsCost', points && 'skillsCost',
    'flightsCost', 'stay', 'firstWeeks', a.stay === 'temp' && 'tempWeekly', 'homeType', 'bedrooms', 'suburb', 'weeklyRent', 'pet',
    'transport', a.transport === 'car' && 'vehicleCost',
    a.transport === 'car' && a.adults === 2 && 'drivers',
    inCare && 'careDays', care && 'careDailyFee',
    care && PERMANENT.includes(a.visa) && 'familyIncome',
    care && PERMANENT.includes(a.visa) && a.careDays > 3 && 'parentsActive',
    'diningMonthly', a.children.some(n => n < 18) && 'kidsActivitiesMonthly',
    'livingMonths', 'bufferPct',
  ].filter(Boolean);
}

// ---------- single calculations ----------

// WA light vehicle duty: the rate itself slides and is rounded to 2 decimals.
export function vehicleDuty(price) {
  if (price <= 25000) return price * 0.0275;
  if (price > 50000) return price * 0.065;
  const rate = Math.round((2.75 + (price - 25000) / 6666.66) * 100) / 100;
  return price * rate / 100;
}

export function ccsRates(income, facts) {
  const at = key => facts.get(key)?.min;
  const full = at(KEYS.ccsFullRateIncome), zero = at(KEYS.ccsZeroIncome);
  const [l1, l2, l3, l4] = [1, 2, 3, 4].map(n => at(KEYS.ccsHigher(n)));
  const cutoff = at(KEYS.ccsHigherCutoff);
  if ([full, zero, l1, l2, l3, l4, cutoff].some(v => v === undefined)) return null;

  let standard = 0.9 - (income - full) / 5000 * 0.01;
  if (income <= full) standard = 0.9;
  if (income >= zero) standard = 0;
  standard = Math.max(0, standard);

  let higher;
  if (income >= cutoff) higher = standard;
  else if (income <= l1) higher = 0.95;
  else if (income <= l2) higher = 0.95 - (income - l1) / 3000 * 0.01;
  else if (income <= l3) higher = 0.8;
  else if (income <= l4) higher = 0.8 - (income - l3) / 3000 * 0.01;
  else higher = 0.5;
  return { standard, higher: Math.max(higher, standard) };
}

// Monthly cost for one child. subsidisedHours is the family's fortnightly limit.
function childcareMonthly({ dailyFee, days, rate, hourlyCap, subsidisedHours }) {
  const hours = days * 2 * HOURS_PER_CARE_DAY;
  const gross = dailyFee * days * WEEKS_PER_MONTH;
  const subsidy = Math.min(dailyFee / HOURS_PER_CARE_DAY, hourlyCap) * rate *
    Math.min(hours, subsidisedHours) * WEEKS_PER_MONTH / 2;
  return { gross, subsidy };
}

// ---------- the budget ----------

function phase(facts) {
  const lines = [];
  const add = (id, min, max, extra = {}) =>
    lines.push({ id, min: Math.round(min), max: Math.round(max), included: true, estimate: false, sources: [], ...extra });
  // A price that is missing or unverified is reported, never counted as zero.
  const missing = (id, extra = {}) =>
    lines.push({ id, min: 0, max: 0, included: false, reason: 'no_verified_price', ...extra });
  const addFact = (id, key, qty = 1, extra = {}) => {
    const f = facts.get(key);
    if (f) add(id, f.min * qty, f.max * qty, { qty, estimate: f.estimate, outdated: f.outdated, sources: f.sources, ...extra });
    else missing(id, { qty, ...extra });
    return f;
  };
  const addTyped = (id, value) => {
    if (value === null) missing(id, { reason: 'needs_your_figure' });
    else add(id, value, value, { typed: true });
  };
  const done = () => ({
    lines,
    min: lines.reduce((s, l) => s + l.min, 0),
    max: lines.reduce((s, l) => s + l.max, 0),
  });
  return { add, addFact, addTyped, missing, done };
}

function englishForAdults(p, facts, id, status, visa, qty) {
  if (qty === 0) return;
  const fee = facts.get(KEYS.secondInstalment(visa));
  if (fee && fee.max === 0) return;               // this visa has no second instalment
  if (status === 'proof') return;
  if (status === 'test') { p.addFact(`${id}_english_test`, KEYS.englishTest, qty); return; }
  if (status === 'none') { p.addFact(`${id}_second_instalment`, KEYS.secondInstalment(visa), qty); return; }
  const test = facts.get(KEYS.englishTest);
  if (!fee || !test) { p.missing(`${id}_english_unsure`, { qty }); return; }
  p.add(`${id}_english_unsure`, Math.min(test.min, fee.min) * qty, Math.max(test.max, fee.max) * qty,
    { qty, estimate: test.estimate || fee.estimate, sources: [...new Set([...test.sources, ...fee.sources])] });
}

function beforeLeaving(a, who, facts) {
  const p = phase(facts);
  p.addFact('visa_main', KEYS.visaPrimary(a.visa));
  if (a.adults === 2) p.addFact('visa_partner', KEYS.visaAdult(a.visa));
  if (who.adultChildren) p.addFact('visa_adult_children', KEYS.visaAdult(a.visa), who.adultChildren);
  if (who.minors) p.addFact('visa_children', KEYS.visaChild(a.visa), who.minors);
  if (a.visa === '190' || (a.visa === '491' && a.sponsor491 === 'state')) {
    p.addFact('wa_nomination', KEYS.nomination(a.visa));
  }
  if (a.mainEnglish === 'test') p.addFact('main_english_test', KEYS.englishTest);
  if (POINTS_TESTED.includes(a.visa)) {
    englishForAdults(p, facts, 'partner', a.partnerEnglish, a.visa, a.adults - 1);
    englishForAdults(p, facts, 'adult_children', a.adultChildrenEnglish, a.visa, who.adultChildren);
    if (a.skillsCost !== null) p.add('skills_assessment', a.skillsCost, a.skillsCost, { typed: true });
    else p.addFact('skills_assessment', KEYS.skills);
  }
  if (a.medicalCost !== null) p.addTyped('medicals', a.medicalCost);
  else if (!facts.get(KEYS.medicalAdult)) p.addTyped('medicals', null);
  else {
    p.addFact('medical_adults', KEYS.medicalAdult, who.medicalAdults);
    if (who.medicalChildren) p.addFact('medical_children', KEYS.medicalChild, who.medicalChildren);
  }
  const certificates = who.over16 * a.policeCountries;
  p.addFact('police_certificates', KEYS.police, certificates);
  p.addTyped('translations', a.translationsCost);
  return p.done();
}

function rentFor(a, facts) {
  if (a.weeklyRent !== null) return { min: a.weeklyRent, max: a.weeklyRent, estimate: false, sources: [], typed: true };
  if (a.suburb) return facts.suburbRent(a.suburb, a.homeType, a.bedrooms);
  if (a.area) return facts.get(KEYS.areaRent(a.area, a.homeType, a.bedrooms));
  return null;
}

function onArrival(a, who, facts, rent) {
  const p = phase(facts);
  if (a.flightsCost !== null) p.add('flights', a.flightsCost, a.flightsCost, { typed: true });
  else p.addFact('flights', KEYS.flight, who.people);

  if (a.stay === 'temp' && a.firstWeeks > 0) {
    const size = who.people === 1 ? 'solo' : who.people === 2 ? 'couple' : who.people <= 4 ? 'family' : 'large';
    if (a.tempWeekly !== null) p.add('temp_accommodation', a.tempWeekly * a.firstWeeks, a.tempWeekly * a.firstWeeks, { typed: true });
    else p.addFact('temp_accommodation', KEYS.temp(size), a.firstWeeks);
  }

  const bondWeeks = facts.get(KEYS.bondWeeks), advanceWeeks = facts.get(KEYS.advanceWeeks);
  const cap = facts.get(KEYS.bondCapRent);
  if (rent && bondWeeks) {
    p.add('bond', rent.min * bondWeeks.min, rent.max * bondWeeks.min,
      { estimate: rent.estimate, sources: bondWeeks.sources, mayBeHigher: !!cap && rent.max > cap.min });
  } else p.missing('bond');
  if (rent && advanceWeeks) {
    p.add('rent_in_advance', rent.min * advanceWeeks.min, rent.max * advanceWeeks.min,
      { estimate: rent.estimate, sources: advanceWeeks.sources });
  } else p.missing('rent_in_advance');
  if (a.pet) p.addFact('pet_bond', KEYS.petBond);

  if (a.transport === 'car') {
    const car = a.vehicleCost !== null ? { min: a.vehicleCost, max: a.vehicleCost } : facts.get(KEYS.car);
    if (a.vehicleCost !== null) p.add('car', car.min, car.max, { typed: true });
    else p.addFact('car', KEYS.car);
    if (car) p.add('car_duty', vehicleDuty(car.min), vehicleDuty(car.max));
    else p.missing('car_duty');
    p.addFact('car_transfer_fee', KEYS.vehicleTransfer);
    if (PERMANENT.includes(a.visa)) p.addFact('licence_transfer', KEYS.licence, a.drivers);
    if (a.visa === '491') {
      // WA rules name visitors and permanent residents but not provisional visas.
      const fee = facts.get(KEYS.licence);
      if (fee) p.add('licence_transfer', 0, fee.max * a.drivers, { qty: a.drivers, estimate: true, sources: fee.sources });
      else p.missing('licence_transfer', { qty: a.drivers });
    }
  }
  return p.done();
}

function childcare(p, a, who, facts) {
  if (!who.inCare || a.careDays === 0) return;
  const listed = facts.get(KEYS.careDailyFee);
  const dailyFee = a.careDailyFee ?? listed?.min;
  if (!dailyFee) { p.missing('childcare', { qty: who.inCare }); return; }
  const estimate = a.careDailyFee === null && listed.estimate;
  const gross = dailyFee * a.careDays * WEEKS_PER_MONTH * who.inCare;
  const base = { qty: who.inCare, dailyFee, days: a.careDays, gross: Math.round(gross) };

  if (!PERMANENT.includes(a.visa)) {
    p.add('childcare', gross, gross, { ...base, estimate, sources: listed?.sources ?? [], subsidy: 'not_eligible' });
    return;
  }
  const cap = facts.get(KEYS.ccsHourlyCap);
  const hoursBase = facts.get(KEYS.ccsHoursBase), hoursFull = facts.get(KEYS.ccsHoursFull);
  const incomes = a.familyIncome !== null ? [a.familyIncome] : [0, CCS_RANGE_TOP_INCOME];
  const rates = incomes.map(i => ccsRates(i, facts));
  if (!cap || !hoursBase || !hoursFull || rates.includes(null)) {
    p.add('childcare', gross, gross, { ...base, estimate: true, subsidy: 'unknown' });
    return;
  }
  const limits = a.parentsActive === null ? [hoursFull.min, hoursBase.min]
    : [a.parentsActive ? hoursFull.min : hoursBase.min];
  // Part of the subsidy is held back until the yearly balancing, so families pay it meanwhile.
  const withheld = facts.get(KEYS.ccsWithheld);
  const heldShare = (withheld?.min ?? 0) / 100;
  const results = [];
  for (const r of rates) for (const subsidisedHours of limits) {
    let net = 0, subsidy = 0;
    for (let i = 0; i < who.inCare; i++) {       // eldest child gets the standard rate
      const c = childcareMonthly({ dailyFee, days: a.careDays, rate: i === 0 ? r.standard : r.higher,
        hourlyCap: cap.min, subsidisedHours });
      net += c.gross - c.subsidy * (1 - heldShare); subsidy += c.subsidy;
    }
    results.push({ net, subsidy });
  }
  const nets = results.map(r => r.net);
  p.add('childcare', Math.min(...nets), Math.max(...nets), {
    ...base, estimate: estimate || results.length > 1, sources: cap.sources, subsidy: 'applied',
    withheldMax: withheld ? Math.round(Math.max(...results.map(r => r.subsidy)) * heldShare) : null,   // may come back
  });
}

// The source tables come from different surveys, so a bigger household can look
// cheaper. Never let it cost less than a smaller one. The top figure covers 5 or more.
function groceries(p, people, facts) {
  const upTo = Array.from({ length: Math.min(people, 5) }, (_, i) => facts.get(KEYS.groceries(i + 1)));
  const own = upTo.at(-1);
  if (!own) { p.missing('groceries'); return; }
  const known = upTo.filter(Boolean);
  p.add('groceries', Math.max(...known.map(f => f.min)), Math.max(...known.map(f => f.max)),
    { estimate: own.estimate || people > 5, outdated: own.outdated, sources: own.sources });
}

function monthly(a, who, facts, rent) {
  const p = phase(facts);
  if (rent) p.add('rent', rent.min * WEEKS_PER_MONTH, rent.max * WEEKS_PER_MONTH, { estimate: rent.estimate, sources: rent.sources, typed: !!rent.typed });
  else p.missing('rent');
  groceries(p, who.people, facts);

  const base = facts.get(KEYS.utilitiesBase), each = facts.get(KEYS.utilitiesExtra);
  if (base && each) {
    p.add('utilities', base.min + each.min * (who.people - 1), base.max + each.max * (who.people - 1),
      { estimate: base.estimate || each.estimate, sources: base.sources });
  } else p.missing('utilities');

  p.addFact('phones', KEYS.phone, who.over18);
  if (a.transport === 'car') p.addFact('car_running', KEYS.carRunning);
  else p.addFact('public_transport', KEYS.publicTransport, who.over18);
  p.addTyped('dining', a.diningMonthly);
  if (who.minors) p.addTyped('kids_activities', a.kidsActivitiesMonthly);
  childcare(p, a, who, facts);

  if (a.visa === '482') {
    const size = who.people === 1 ? 'single' : a.adults === 1 ? 'single_parent' : a.children.length ? 'family' : 'couple';
    p.addFact('ovhc', facts.get(KEYS.ovhc(size)) ? KEYS.ovhc(size) : KEYS.ovhc('family'));
  }
  if (!PERMANENT.includes(a.visa) && who.atSchool) {
    const fee = facts.get(KEYS.schoolAnnual(a.visa));
    if (!fee) p.missing('school_fee');
    else if (fee.max > 0) p.add('school_fee', fee.min / 12, fee.max / 12, { estimate: fee.estimate, sources: fee.sources });
  }
  return p.done();
}

export function calculateBudget(answers, factsFile, today = new Date().toISOString().slice(0, 10)) {
  const a = cleanAnswers(answers);
  if (!a.visa) throw new Error('visa is required');
  const facts = createFacts(factsFile, today, a.eurPerAud);
  const kids = a.children;
  const adultChildren = kids.filter(n => n >= 18).length;
  const who = {
    people: a.adults + kids.length,
    over18: a.adults + adultChildren,
    over16: a.adults + kids.filter(n => n >= 16).length,
    adultChildren,
    minors: kids.length - adultChildren,
    medicalAdults: a.adults + kids.filter(n => n >= 15).length,
    medicalChildren: kids.filter(n => n < 15).length,
    inCare: kids.filter(n => n <= 4).length,
    atSchool: kids.filter(n => n >= 5 && n <= 17).length,
  };
  const rent = rentFor(a, facts);
  const before = beforeLeaving(a, who, facts);
  const arrival = onArrival(a, who, facts, rent);
  const month = monthly(a, who, facts, rent);

  // Living costs start on landing. Rent starts after the first weeks elsewhere,
  // less the weeks already paid in advance, so nothing is counted twice.
  const advance = facts.get(KEYS.advanceWeeks)?.min ?? 0;
  const rentWeeks = Math.max(0, a.livingMonths * WEEKS_PER_MONTH - a.firstWeeks - advance);
  const rentLine = month.lines.find(l => l.id === 'rent');
  const living = side => (month[side] - rentLine[side]) * a.livingMonths + (rent ? rent[side] * rentWeeks : 0);
  const total = side => {
    const subtotal = before[side] + arrival[side] + living(side);
    return { subtotal: Math.round(subtotal), buffer: Math.round(subtotal * a.bufferPct / 100) };
  };
  const lo = total('min'), hi = total('max');

  return {
    answers: a,
    household: who,
    before, arrival, monthly: month,
    total: {
      livingMonths: a.livingMonths, bufferPct: a.bufferPct,
      living: { min: Math.round(living('min')), max: Math.round(living('max')) },
      buffer: { min: lo.buffer, max: hi.buffer },
      min: lo.subtotal + lo.buffer, max: hi.subtotal + hi.buffer,
    },
    notIncluded: [...before.lines, ...arrival.lines, ...month.lines].filter(l => !l.included).map(l => l.id),
  };
}
