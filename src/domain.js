export const CURRENCIES = Object.freeze(['USD', 'EUR', 'UYU']);
const DAY = 86400000;
export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Use a valid date (YYYY-MM-DD).');
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || year > 9999 || date.toISOString().slice(0,10) !== value) throw new Error('Date must be valid and between 1900 and 9999.');
  return date;
}
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function daysBetween(from, to) { return (parseDate(to) - parseDate(from)) / DAY; }
export function parseAmount(text) {
  if (typeof text !== 'string' || !/^\d{1,7}(?:\.\d{1,2})?$/.test(text.trim())) throw new Error('Enter an amount with at most two decimal places.');
  const [whole, fraction = ''] = text.trim().split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2,'0'));
  if (cents > 100000000) throw new Error('Amount exceeds the supported limit.');
  return cents;
}
export function validateSubscription(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid subscription.');
  if (typeof input.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(input.id)) throw new Error('Invalid subscription ID.');
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.length > 120) throw new Error('Name must contain 1â€“120 characters.');
  if (!Number.isSafeInteger(input.amountCents) || input.amountCents < 0 || input.amountCents > 100000000) throw new Error('Invalid price in cents.');
  if (!CURRENCIES.includes(input.currency)) throw new Error('Choose USD, EUR or UYU.');
  if (!['monthly','yearly'].includes(input.cycle)) throw new Error('Choose a monthly or yearly cycle.');
  if (!['active','paused'].includes(input.status)) throw new Error('Choose active or paused.');
  parseDate(input.anchor);
  if (input.anchor > "2199-12-31") throw new Error("Billing anchors must be no later than 2199.");
  return {id:input.id,name:input.name.trim(),amountCents:input.amountCents,currency:input.currency,cycle:input.cycle,anchor:input.anchor,status:input.status};
}
export function validateLedger(records) {
  if (!Array.isArray(records) || records.length > 500) throw new Error('The ledger supports up to 500 subscriptions.');
  const valid = records.map(validateSubscription);
  if (new Set(valid.map(record=>record.id)).size !== valid.length) throw new Error('Duplicate subscription IDs.');
  return valid;
}
export function nextRenewal(input, today) {
  const record = validateSubscription(input);
  parseDate(today);
  if (record.anchor >= today) return record.anchor;
  const [ay, am, ad] = record.anchor.split('-').map(Number);
  const [ty, tm] = today.split('-').map(Number);
  const step = record.cycle === 'yearly' ? 12 : 1;
  let offset = Math.floor(((ty-ay)*12+tm-am)/step)*step;
  const occurrence = months => {
    const first = new Date(Date.UTC(ay, am-1+months, 1));
    const lastDay = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
    first.setUTCDate(Math.min(ad,lastDay));
    return first.toISOString().slice(0,10);
  };
  let next = occurrence(offset);
  if (next < today) next = occurrence(offset+step);
  return next;
}
