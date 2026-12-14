import test from 'node:test';
import assert from 'node:assert/strict';
import {readLedger,saveLedger,STORAGE_KEY} from '../src/store.js';
const item={id:'demo',name:'Demo',amountCents:100,currency:'USD',cycle:'monthly',anchor:'2026-12-14',status:'active'};
function memory(){const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),map};}
test('create, edit, pause and delete survive reload with immutable validated records',()=>{
 const store=memory();let state=readLedger(store);const input=Object.freeze([Object.freeze(item)]);
 state=saveLedger(store,input,state.snapshot);assert.deepEqual(readLedger(store).records,[item]);
 state=saveLedger(store,[{...item,status:'paused',amountCents:250}],state.snapshot);assert.equal(readLedger(store).records[0].status,'paused');
 saveLedger(store,[],state.snapshot);assert.deepEqual(readLedger(store).records,[]);assert.equal(input.length,1);
});
test('stale tabs cannot overwrite a newer ledger; original data survives failures',()=>{
 const store=memory();const a=readLedger(store),b=readLedger(store);const saved=saveLedger(store,[item],a.snapshot);
 assert.throws(()=>saveLedger(store,[],b.snapshot),/another tab/);assert.deepEqual(readLedger(store).records,[item]);
 store.setItem=()=>{throw new Error('quota');};assert.throws(()=>saveLedger(store,[],saved.snapshot),/quota/);assert.deepEqual(readLedger(store).records,[item]);
});
test('corrupt, unsupported or blocked storage refuses mutation and preserves raw values',()=>{
 for(const raw of ['{broken','null','{"version":2,"records":[]}','{"version":1,"records":[null]}']){
  const store=memory();store.map.set(STORAGE_KEY,raw);assert.ok(readLedger(store).error);assert.throws(()=>saveLedger(store,[],raw));assert.equal(store.getItem(STORAGE_KEY),raw);
 }
 assert.ok(readLedger(undefined).error);assert.throws(()=>saveLedger(undefined,[],null));
});
test('invalid changes and duplicate identities cannot modify an existing ledger',()=>{
 const store=memory();const saved=saveLedger(store,[item],null);
 assert.throws(()=>saveLedger(store,[item,item],saved.snapshot),/Duplicate/);
 assert.throws(()=>saveLedger(store,[{...item,amountCents:1.001}],saved.snapshot));assert.equal(store.getItem(STORAGE_KEY),saved.snapshot);
});
