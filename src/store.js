import {validateLedger,validateSubscription} from './domain.js';
export const STORAGE_KEY = 'subscriptionLedger.v1';
export function readLedger(storage) {
  try {
    const snapshot = storage.getItem(STORAGE_KEY);
    if (snapshot === null) return {records:[],error:null,snapshot};
    const data = JSON.parse(snapshot);
    if (!data || data.version !== 1) throw new Error('Unsupported ledger version.');
    return {records:validateLedger(data.records),error:null,snapshot};
  } catch {
    return {records:[],error:'Your stored ledger cannot be read. Original data was preserved; changes are blocked. Download the original saved text if needed, repair the source data, then reload saved entries.',snapshot:null};
  }
}
export function saveLedger(storage, records, expectedSnapshot) {
  const valid = validateLedger(records);
  const current = readLedger(storage);
  if (current.error) throw new Error(current.error);
  if (current.snapshot !== expectedSnapshot) throw new Error('The ledger changed in another tab. Reload before saving. Your draft has been kept.');
  const snapshot = JSON.stringify({version:1,records:valid});
  storage.setItem(STORAGE_KEY,snapshot);
  return {records:valid,snapshot};
}

export function readOriginalLedger(storage) {
  return storage.getItem(STORAGE_KEY);
}
export function assertEditUnchanged(records,id,original) {
  const current=validateLedger(records).find(record=>record.id===id);
  if(!current)throw new Error('This subscription was removed. Copy your draft, then cancel the edit before starting a new entry.');
  if(JSON.stringify(current)!==JSON.stringify(validateSubscription(original))) {
    throw new Error('This subscription changed since editing began. Copy your draft and cancel before editing the current version.');
  }
}

export function assertLedgerFresh(storage,expectedSnapshot) {
  const current=readLedger(storage);
  if(current.error)throw new Error(current.error);
  if(current.snapshot!==expectedSnapshot)throw new Error('Saved entries changed. Reload saved entries before exporting current data.');
}
