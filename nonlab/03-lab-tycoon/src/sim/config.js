/** Global tuning. Item-specific numbers live in content/catalog.js. */
export const CFG = {
  MONTHS: 72, // the tenure clock
  START_CAL: 8, // month 0 is September
  STARTUP: 1000000,
  BASE_COST: 2500, // per diems, space charges, "miscellaneous"
  MAX_STAFF: 8,
  MAX_DRAFTS: 2, // papers in progress, and separately grants in progress
  MAX_OPPS: 3,
  DATA_SCALE: 1.3,

  PI_BENCH: 1.2, // data per month with the PI at the bench
  PI_WRITE: 1.8, // writing effort per month on papers
  PI_GRANT: 1.8, // writing effort per month on grants
  PI_BACKGROUND: 0.15, // share of the above that happens when focused elsewhere
  POSTDOC_WRITE: 0.35,
  MENTOR_OUT: 0.12,
  MENTOR_MORALE: 2.5,
  MEETING_DRAG: 0.07, // PI effectiveness lost per standing committee
  MIN_PI_EFF: 0.4,

  SANITY_START: 80,
  REST_SANITY: 8,
  EVENT_CHANCE: 0.42,
  FLAVOR_CHANCE: 0.8,
  DEFICIT_MONTHS: 3, // months in the red before the lab is closed
  ADVERTISE_COST: 2000,
  TENURE_THRESHOLD: 72,
  INBOX_CAP: 90,
};

export const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Calendar position of a month index. `year` is the tenure-clock year, 1-based. */
export function calendar(m) {
  const cal = (CFG.START_CAL + m) % 12;
  return { cal, name: MONTH_NAMES[cal], year: Math.floor(m / 12) + 1 };
}

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);

export function money(n) {
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M`;
  if (a >= 10000) return `${sign}$${Math.round(a / 1000)}K`;
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(1)}K`;
  return `${sign}$${Math.round(a)}`;
}
