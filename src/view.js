import {validateLedger,nextRenewal,daysBetween} from './domain.js';
const fold=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const names=new Intl.Collator('en',{sensitivity:'base',numeric:true});
export function selectRecords(records,{query='',status='all',horizon='all',sort='renewal'}={},today) {
  if(!['all','active','paused'].includes(status)||!['all','7','30'].includes(String(horizon))||!['renewal','name'].includes(sort))throw new Error('Unsupported ledger filter.');
  const dates=new Map();
  const filtered=validateLedger(records).filter(record=>{
    if(!fold(record.name).includes(fold(query.trim())))return false;
    if(status!=='all'&&record.status!==status)return false;
    if(record.status==='active')dates.set(record.id,nextRenewal(record,today));
    if(horizon!=='all'){
      if(record.status!=='active')return false;
      const days=daysBetween(today,dates.get(record.id));
      if(days<0||days>Number(horizon))return false;
    }
    return true;
  });
  return filtered.sort((a,b)=>{
    if(sort==='renewal'){
      if(a.status!==b.status)return a.status==='active'?-1:1;
      const dateOrder=(dates.get(a.id)||'').localeCompare(dates.get(b.id)||'');
      if(dateOrder)return dateOrder;
    }
    return names.compare(a.name,b.name)||a.id.localeCompare(b.id);
  });
}
