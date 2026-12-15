import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackup, parseBackup, MAX_BACKUP_BYTES } from '../src/backup.js';
import { saveLedger, readLedger, STORAGE_KEY } from '../src/store.js';
const item = {id:'demo',name:'Demo',amountCents:1200,currency:'USD',cycle:'monthly',anchor:'2026-12-15',status:'active'};
const pack = records => JSON.stringify({version:1,records});
function memory() {
  const map = new Map();
  return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),map};
}

test('merge preserves existing IDs, counts normalized conflicts and allows matching names',()=>{
  const existing = Object.freeze([Object.freeze({...item,name:' Demo '})]);
  const incoming = [item,{...item,id:'second'},{...item,id:'third',name:'<img src=x onerror=alert(1)>'}];
  const result = parseBackup(pack(incoming),existing);
  assert.equal(result.added,2); assert.equal(result.skipped,1); assert.equal(result.conflicts,0);
  assert.equal(result.records[2].name,incoming[2].name);
  assert.equal(existing[0].name,' Demo ');
  const conflict=parseBackup(pack([{...item,amountCents:999}]),existing);
  assert.equal(conflict.conflicts,1); assert.equal(conflict.skipped,1);
  assert.equal(conflict.records[0].amountCents,1200);
});

test('backup restore persists and reloads a complete ledger without evaluating text',()=>{
  const records=[{...item,name:'<script>notExecuted()</script>'},{...item,id:'two',currency:'UYU'}];
  const result=parseBackup(createBackup(records),[]);
  const storage=memory(); const initial=readLedger(storage);
  const saved=saveLedger(storage,result.records,initial.snapshot);
  assert.deepEqual(readLedger(storage).records,records);
  const fresh=memory(); const restored=parseBackup(createBackup(readLedger(storage).records),[]);
  saveLedger(fresh,restored.records,readLedger(fresh).snapshot);
  assert.deepEqual(readLedger(fresh).records,records);
  assert.equal(saved.snapshot,storage.getItem(STORAGE_KEY));
});

test('malformed versions, shapes, record types and duplicate IDs reject without mutation',()=>{
  const current=[item]; const before=structuredClone(current);
  for(const text of ['no json','null','[]','{}',JSON.stringify({version:2,records:[]}),JSON.stringify({version:'1',records:[]}),pack({}),pack([null]),pack([{...item,amountCents:'1200'}]),pack([item,item])]) {
    assert.throws(()=>parseBackup(text,current));
    assert.deepEqual(current,before);
  }
  assert.throws(()=>parseBackup({},current));
  assert.throws(()=>createBackup([item,item]));
});

test('500 record limit applies to imported and merged ledgers',()=>{
  const full=Array.from({length:500},(_,i)=>({...item,id:`entry-${i}`}));
  assert.equal(parseBackup(createBackup(full),[]).records.length,500);
  assert.throws(()=>parseBackup(pack([...full,item]),[]),/500/);
  assert.throws(()=>parseBackup(pack([item]),full),/500/);
  assert.throws(()=>createBackup([...full,item]),/500/);
  assert.equal(full.length,500);
});

test('size cap measures UTF-8 bytes before JSON parsing',()=>{
  const oversized='ñ'.repeat(MAX_BACKUP_BYTES/2+1);
  assert.ok(oversized.length<MAX_BACKUP_BYTES);
  assert.throws(()=>parseBackup(oversized,[]),/1 MiB/);
  const padded=' '.repeat(MAX_BACKUP_BYTES)+pack([]);
  assert.throws(()=>parseBackup(padded,[]),/1 MiB/);
});

test('corrupt storage, quota failures and stale snapshots preserve the stored ledger',()=>{
  const storage=memory(); const initial=readLedger(storage);
  const saved=saveLedger(storage,[item],initial.snapshot);
  const importResult=parseBackup(pack([{...item,id:'new'}]),[item]);
  assert.throws(()=>saveLedger(storage,importResult.records,initial.snapshot),/another tab/);
  assert.equal(storage.getItem(STORAGE_KEY),saved.snapshot);
  storage.setItem=()=>{throw new Error('quota');};
  assert.throws(()=>saveLedger(storage,importResult.records,saved.snapshot),/quota/);
  assert.equal(storage.getItem(STORAGE_KEY),saved.snapshot);
  storage.map.set(STORAGE_KEY,'{broken');
  assert.throws(()=>saveLedger(storage,importResult.records,null),/cannot be read/);
  assert.equal(storage.getItem(STORAGE_KEY),'{broken');
});
