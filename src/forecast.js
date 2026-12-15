import { validateLedger, parseDate, nextRenewal } from './domain.js';

const DAY = 86400000;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;

export function forecastCharges(records, startISO, endISO) {
  const start = parseDate(startISO);
  const end = parseDate(endISO);
  const inclusiveDays = (end - start) / DAY + 1;
  if (inclusiveDays < 1) throw new Error('Forecast end must not precede its start.');
  if (inclusiveDays > 366) throw new Error('Forecast supports at most 366 days, including both endpoints.');
  const valid = validateLedger(records);
  const charges = [];
  for (const record of valid) {
    if (record.status !== 'active') continue;
    let cursor = startISO;
    while (cursor <= endISO) {
      const date = nextRenewal(record, cursor);
      // nextRenewal can cross the four-digit boundary near the end of year 9999.
      parseDate(date);
      if (date > endISO) break;
      charges.push({ id: record.id, name: record.name, currency: record.currency, amountCents: record.amountCents, date });
      if (date === endISO) break;
      const nextDay = new Date(parseDate(date).getTime() + DAY);
      if (nextDay.getUTCFullYear() > 9999) throw new Error('Forecast exceeds supported year 9999.');
      cursor = nextDay.toISOString().slice(0, 10);
    }
  }
  charges.sort((a, b) => compare(a.date, b.date) || compare(a.name, b.name) || compare(a.id, b.id));
  const groups = new Map();
  for (const charge of charges) {
    const total = groups.get(charge.currency) || { currency: charge.currency, amountCents: 0, count: 0 };
    total.amountCents += charge.amountCents;
    total.count += 1;
    groups.set(charge.currency, total);
  }
  return { charges, totals: [...groups.values()].sort((a, b) => compare(a.currency, b.currency)) };
}
