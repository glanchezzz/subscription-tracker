import test from 'node:test';
import assert from 'node:assert/strict';
import {readLedger,saveLedger,readOriginalLedger,assertEditUnchanged,assertLedgerFresh,STORAGE_KEY} from '../src/store.js';
const item={id:'demo',name:'Demo',amountCents:1234,currency:'USD',cycle:'monthly',anchor:'2026-12-16',status:'active'};
function memory(){const map=new Map();return {map,getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value)};}
test('original corrupt data can be retrieved verbatim without modifying storage',()=>{
 const store=memory();const raw='{ broken source with \"quotes\" and ñ';store.map.set(STORAGE_KEY,raw);
 assert.ok(readLedger(store).error);assert.equal(readOriginalLedger(store),raw);assert.equal(store.getItem(STORAGE_KEY),raw);
 assert.throws(()=>readOriginalLedger({getItem:()=>{throw new Error('blocked')}}),/blocked/);
});
test('repair and explicit reload recover a valid snapshot while leaving drafts caller-owned',()=>{
 const store=memory();store.map.set(STORAGE_KEY,'{bad');assert.ok(readLedger(store).error);
 const draft=Object.freeze({...item,name:'Unsaved local name'});
 store.map.set(STORAGE_KEY,JSON.stringify({version:1,records:[item]}));
 const reloaded=readLedger(store);assert.equal(reloaded.error,null);assertEditUnchanged(reloaded.records,item.id,item);
 const saved=saveLedger(store,[draft],reloaded.snapshot);assert.equal(readLedger(store).records[0].name,draft.name);
 assert.equal(saved.snapshot,store.getItem(STORAGE_KEY));assert.equal(draft.name,'Unsaved local name');
});
test('reloaded changed or removed edit sources reject rather than overwriting newer records',()=>{
 const original=Object.freeze(item);assert.throws(()=>assertEditUnchanged([{...item,amountCents:999}],item.id,original),/changed/);
 assert.throws(()=>assertEditUnchanged([],item.id,original),/removed/);assertEditUnchanged([item],item.id,original);
 const unrelated={...item,id:'other'};assertEditUnchanged([item,unrelated],item.id,original);
});

test('all structured exports can reject stale and corrupt snapshots without changing stored data',()=>{
 const store=memory();const first=saveLedger(store,[item],null);assertLedgerFresh(store,first.snapshot);
 const second=saveLedger(store,[{...item,name:'Changed'}],first.snapshot);
 assert.throws(()=>assertLedgerFresh(store,first.snapshot),/changed/);assert.equal(store.getItem(STORAGE_KEY),second.snapshot);
 store.map.set(STORAGE_KEY,'{bad');assert.throws(()=>assertLedgerFresh(store,second.snapshot),/cannot be read/);assert.equal(readOriginalLedger(store),'{bad');
});
