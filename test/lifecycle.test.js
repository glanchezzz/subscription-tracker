import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseBackup, createBackup } from '../src/backup.js';
import { readLedger, saveLedger } from '../src/store.js';
import { forecastCharges } from '../src/forecast.js';
import { ledgerCsv } from '../src/reports.js';

const fixture = readFileSync(new URL('../docs/demo-backup.json', import.meta.url), 'utf8');
function memory() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
}
function persist(storage, records) {
  return saveLedger(storage, records, readLedger(storage).snapshot);
}

test('fictional ledger lifecycle imports, edits, pauses, deletes, forecasts, exports and restores', () => {
  const storage = memory();
  const imported = parseBackup(fixture, []);
  assert.equal(imported.added, 4);
  persist(storage, imported.records);
  const original = readLedger(storage).records;
  const forecast = forecastCharges(original, '2027-02-01', '2027-03-31');
  assert.deepEqual(forecast.totals, [
    {currency:'EUR', amountCents:8400, count:1},
    {currency:'USD', amountCents:998, count:2},
    {currency:'UYU', amountCents:70000, count:2}
  ]);
  assert.deepEqual(forecast.charges.filter(c => c.id === 'demo-cloud').map(c => c.date), ['2027-02-28','2027-03-31']);
  const edited = original.map(r => r.id === 'demo-cloud' ? {...r, name:'Edited fictional cloud', status:'paused'} : r).filter(r => r.id !== 'demo-music');
  persist(storage, edited);
  const loaded = readLedger(storage).records;
  assert.equal(loaded.length, 3);
  assert.equal(loaded.find(r=>r.id==='demo-cloud').amountCents, 499);
  assert.equal(loaded.find(r=>r.id==='demo-cloud').anchor, '2024-01-31');
  assert.deepEqual(original, imported.records);
  assert.deepEqual(forecastCharges(loaded,'2027-02-01','2027-03-31').totals.map(t=>t.currency), ['EUR','UYU']);
  const csv = ledgerCsv(loaded, '2027-02-01');
  assert.match(csv, /"Edited fictional cloud","4\.99","USD"/);
  assert.match(csv, /"paused",""/);
  assert.doesNotMatch(csv, /Quiet Radio/);
  const fresh = memory();
  const restored = parseBackup(createBackup(loaded), []);
  persist(fresh, restored.records);
  assert.deepEqual(readLedger(fresh).records, loaded);
  assert.deepEqual(forecastCharges(readLedger(fresh).records,'2027-02-01','2027-03-31'), forecastCharges(loaded,'2027-02-01','2027-03-31'));
  assert.equal(ledgerCsv(readLedger(fresh).records,'2027-02-01'), csv);
});

test('repeated fixture imports are idempotent and old imports preserve edited IDs', () => {
  const storage = memory();
  persist(storage, parseBackup(fixture, []).records);
  const again = parseBackup(fixture, readLedger(storage).records);
  assert.deepEqual([again.added, again.skipped, again.conflicts], [0,4,0]);
  persist(storage, again.records);
  const changed = readLedger(storage).records.map(r => r.id === 'demo-cloud' ? {...r, amountCents:700} : r);
  persist(storage, changed);
  const old = parseBackup(fixture, readLedger(storage).records);
  assert.deepEqual([old.added, old.skipped, old.conflicts], [0,4,1]);
  assert.equal(old.records.find(r=>r.id==='demo-cloud').amountCents, 700);
  assert.equal(readLedger(storage).records.length, 4);
});
