import test from 'node:test';
import assert from 'node:assert/strict';
import { forecastCharges } from '../src/forecast.js';
const record = (overrides = {}) => ({ id:'one', name:'Music', amountCents:999, currency:'USD', cycle:'monthly', anchor:'2025-01-01', status:'active', ...overrides });
const dates = (r, start, end) => forecastCharges([r], start, end).charges.map(c => c.date);

test('30 day short-month window includes February and March charges', () => {
  const result = forecastCharges([record()], '2025-02-01', '2025-03-02');
  assert.deepEqual(result.charges.map(c => c.date), ['2025-02-01','2025-03-01']);
  assert.deepEqual(result.totals, [{currency:'USD',amountCents:1998,count:2}]);
});
test('month-end clamp preserves the original anchor', () => {
  assert.deepEqual(dates(record({anchor:'2025-01-31'}),'2025-01-31','2025-04-30'), ['2025-01-31','2025-02-28','2025-03-31','2025-04-30']);
});
test('yearly leap-day subscriptions clamp and return to leap day', () => {
  const r = record({anchor:'2024-02-29',cycle:'yearly'});
  assert.deepEqual(dates(r,'2025-02-28','2026-02-28'), ['2025-02-28','2026-02-28']);
  assert.deepEqual(dates(r,'2028-02-28','2028-02-29'), ['2028-02-29']);
});
test('cross-year and leap windows are inclusive', () => {
  assert.deepEqual(dates(record({anchor:'2023-12-31'}),'2023-12-31','2024-03-31'), ['2023-12-31','2024-01-31','2024-02-29','2024-03-31']);
  assert.doesNotThrow(() => forecastCharges([], '2024-01-01','2024-12-31'));
});
test('future anchors and paused entries have no forecast charges', () => {
  assert.deepEqual(forecastCharges([record({anchor:'2026-01-01'}),record({id:'paused',status:'paused'})],'2025-01-01','2025-01-31'), {charges:[],totals:[]});
});
test('strict ranges reject reversed invalid and overlong windows', () => {
  for (const [start,end] of [['2025-02-01','2025-01-01'],['2025-02-30','2025-03-01'],['2025-1-01','2025-03-01'],['2024-01-01','2025-01-01'],['9999-12-31','10000-01-01']]) assert.throws(() => forecastCharges([],start,end));
  assert.throws(() => forecastCharges([record({anchor:'2025-12-30',cycle:'yearly'})],'9999-12-31','9999-12-31'));
});
test('sorts deterministically, separates currencies, and leaves input untouched', () => {
  const input = [record({id:'b',name:'Alpha',currency:'UYU'}),record({id:'a',name:'Alpha',currency:'EUR'}),record({id:'z',name:'Zulu'})];
  const original = structuredClone(input);
  const result = forecastCharges(input,'2025-01-01','2025-01-01');
  assert.deepEqual(result.charges.map(c=>c.id), ['a','b','z']);
  assert.deepEqual(result.totals.map(t=>t.currency), ['EUR','USD','UYU']);
  assert.deepEqual(input, original);
  assert.throws(() => forecastCharges([record({amountCents:1.5})],'2025-01-01','2025-01-01'));
});
