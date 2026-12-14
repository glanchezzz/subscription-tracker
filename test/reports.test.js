import test from 'node:test';
import assert from 'node:assert/strict';
import {renewalSummary,ledgerCsv} from '../src/reports.js';
const item={id:'monthly',name:'Demo',amountCents:1000,currency:'USD',cycle:'monthly',anchor:'2026-12-14',status:'active'};
test('budget totals isolate currencies, exclude paused services and round annual equivalents once',()=>{
 const rows=[item,{...item,id:'annual',amountCents:12001,cycle:'yearly'},{...item,id:'euro',currency:'EUR',amountCents:500},{...item,id:'paused',status:'paused',amountCents:99999}];
 const summary=renewalSummary(rows,'2026-12-14');
 assert.deepEqual(summary.map(x=>x.currency),['EUR','USD']);
 assert.equal(summary[1].monthlyEquivalentCents,2000);assert.equal(summary[1].count,2);assert.equal(summary[1].next30Cents,13001);
});
test('renewal window includes today and day 30 but excludes distant annual renewals',()=>{
 const rows=[item,{...item,id:'day30',anchor:'2027-01-13'},{...item,id:'day31',anchor:'2027-01-14'},{...item,id:'later',cycle:'yearly',anchor:'2027-12-14'}];
 assert.equal(renewalSummary(rows,'2026-12-14')[0].next30Cents,2000);assert.deepEqual(renewalSummary([],'2026-12-14'),[]);
});
test('CSV escapes commas, quotes and newlines and neutralizes spreadsheet formulas',()=>{
 const data=ledgerCsv([{...item,name:'  =HYPERLINK("bad", "text")\nline'}],'2026-12-14');
 assert.ok(data.includes('"\'=HYPERLINK(""bad"", ""text"")\nline"'));
 assert.ok(data.endsWith('\r\n'));assert.match(data,/"10.00","USD"/);
 for(const name of ['+SUM(1,2)','-2+3','@SUM(1)'])assert.ok(ledgerCsv([{...item,name}],'2026-12-14').includes('"\''+name));
});
test('paused exports retain their price and anchor but have no claimed next charge',()=>{
 const data=ledgerCsv([{...item,status:'paused'}],'2026-12-14');assert.ok(data.includes('"paused",""'));
});
