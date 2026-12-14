import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAmount,validateSubscription,validateLedger,nextRenewal,daysBetween,localDate,parseDate} from '../src/domain.js';
const item={id:'demo',name:'Demo',amountCents:1299,currency:'USD',cycle:'monthly',anchor:'2024-01-31',status:'active'};
test('money conversion is exact and refuses fractional cents, signs, exponents and excessive prices',()=>{
 assert.equal(parseAmount('19.99'),1999);assert.equal(parseAmount('0'),0);assert.equal(parseAmount('1.2'),120);
 for(const bad of ['1.001','-2','1e2','NaN','','1,25','1000000.01'])assert.throws(()=>parseAmount(bad));
 for(const bad of [NaN,Infinity,1.5,-1])assert.throws(()=>validateSubscription({...item,amountCents:bad}));
});
test('monthly recurrence clamps month end without drifting its original anchor',()=>{
 assert.equal(nextRenewal(item,'2024-02-01'),'2024-02-29');assert.equal(nextRenewal(item,'2024-03-01'),'2024-03-31');
 assert.equal(nextRenewal(item,'2025-02-28'),'2025-02-28');assert.equal(nextRenewal(item,'2025-03-01'),'2025-03-31');
 assert.equal(nextRenewal(item,'2024-01-01'),'2024-01-31');assert.equal(nextRenewal(item,'2024-01-31'),'2024-01-31');
});
test('annual leap-day recurrence returns to February 29 in leap years',()=>{
 const annual={...item,cycle:'yearly',anchor:'2024-02-29'};
 assert.equal(nextRenewal(annual,'2025-02-01'),'2025-02-28');assert.equal(nextRenewal(annual,'2025-03-01'),'2026-02-28');assert.equal(nextRenewal(annual,'2028-02-01'),'2028-02-29');
});
test('dates reject normalization and days are calendar-based, independent of DST',()=>{
 for(const date of ['2025-02-29','2024-04-31','2024-1-01','1899-12-31'])assert.throws(()=>parseDate(date));
 assert.equal(daysBetween('2024-03-09','2024-03-11'),2);assert.equal(localDate(new Date(2024,0,2,23)), '2024-01-02');
});
test('ledger rejects duplicate IDs, invalid enums and malformed records without mutating sources',()=>{
 assert.throws(()=>validateLedger([item,item]),/Duplicate/);assert.throws(()=>validateLedger(Array(501).fill(item)),/500/);
 for(const patch of [{currency:'BTC'},{cycle:'weekly'},{status:'unknown'},{id:'<script>'},{name:' '}])assert.throws(()=>validateSubscription({...item,...patch}));
 const frozen=Object.freeze({...item,name:' Demo '});assert.equal(validateSubscription(frozen).name,'Demo');assert.equal(frozen.name,' Demo ');
});

test('final supported anchor year may produce a valid next-year occurrence',()=>{
 const final={...item,anchor:'2199-12-01'};const next=nextRenewal(final,'2199-12-02');
 assert.equal(next,'2200-01-01');assert.equal(daysBetween('2199-12-02',next),30);
 assert.throws(()=>validateSubscription({...item,anchor:'2200-01-01'}),/2199/);
});
