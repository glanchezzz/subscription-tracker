import {renewalSummary,ledgerCsv} from './reports.js';
const money=(value,currency)=>new Intl.NumberFormat(undefined,{style:'currency',currency}).format(value/100);
export function renderInsights(target,records,today) {
  target.replaceChildren();
  const heading=document.createElement('h2');heading.textContent='Your recurring footprint';target.append(heading);
  const note=document.createElement('p');note.textContent='Active services only. Monthly equivalent spreads annual prices over 12 months; it is a budget estimate, not a bill. Next 30 days counts only the next charge per service. Currencies stay separate.';target.append(note);
  const groups=renewalSummary(records,today);
  if(!groups.length){const empty=document.createElement('p');empty.textContent='Add an active service to see its recurring footprint.';target.append(empty);}
  for(const group of groups){const line=document.createElement('p');line.className='currency-summary';line.textContent=`${group.currency} · ${group.count} active · ${money(group.monthlyEquivalentCents,group.currency)}/month equivalent · ${money(group.next30Cents,group.currency)} next charges within 30 days`;target.append(line);}
}
export function downloadCsv(records,today) {
  const url=URL.createObjectURL(new Blob(['\uFEFF'+ledgerCsv(records,today)],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=`subscription-ledger-${today}.csv`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
