import test from 'node:test';
import assert from 'node:assert/strict';
import {selectRecords} from '../src/view.js';
const item={id:'music',name:'Music',amountCents:999,currency:'USD',cycle:'monthly',anchor:'2026-12-20',status:'active'};
test('renewal order puts closest active services first, paused last, and leaves saved order untouched',()=>{
 const records=Object.freeze([Object.freeze({...item,id:'paused',status:'paused'}),Object.freeze(item),Object.freeze({...item,id:'today',anchor:'2026-12-15'})]);
 assert.deepEqual(selectRecords(records,{},'2026-12-15').map(x=>x.id),['today','music','paused']);
 assert.deepEqual(records.map(x=>x.id),['paused','music','today']);
});
test('same-day renewals use stable name and ID ties; name order can include paused records',()=>{
 const records=[{...item,id:'z',name:'Zebra'},{...item,id:'b',name:'Alpha'},{...item,id:'a',name:'Alpha',status:'paused'}];
 assert.deepEqual(selectRecords(records,{sort:'name'},'2026-12-15').map(x=>x.id),['a','b','z']);
 assert.deepEqual(selectRecords(records,{status:'active'},'2026-12-15').map(x=>x.id),['b','z']);
});
test('search, status and inclusive horizon filters compose and exclude paused renewals',()=>{
 const records=[{...item,name:'Música'},{...item,id:'later',name:'Music later',anchor:'2027-01-20'},{...item,id:'paused',name:'Music paused',status:'paused'}];
 assert.deepEqual(selectRecords(records,{query:'MUSICA',horizon:'7'},'2026-12-15').map(x=>x.id),['music']);
 assert.equal(selectRecords(records,{status:'paused',horizon:'30'},'2026-12-15').length,0);
 assert.equal(selectRecords(records,{query:'no match'},'2026-12-15').length,0);
 assert.throws(()=>selectRecords(records,{sort:'amount'},'2026-12-15'),/Unsupported/);
});
