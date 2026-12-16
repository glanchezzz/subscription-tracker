import {forecastCharges} from './forecast.js';
import {validateLedger,nextRenewal,daysBetween} from './domain.js';
export function renewalSummary(records,today) {
  const groups = new Map();
  for (const record of validateLedger(records).filter(record=>record.status==='active')) {
    if (!groups.has(record.currency)) groups.set(record.currency,{currency:record.currency,monthlyCents:0,annualCents:0,next30Cents:0,count:0});
    const group = groups.get(record.currency);
    if (record.cycle==='monthly') group.monthlyCents+=record.amountCents;
    else group.annualCents+=record.amountCents;
    if (daysBetween(today,nextRenewal(record,today))<=30)group.next30Cents+=record.amountCents;
    group.count++;
  }
  return [...groups.values()].sort((a,b)=>a.currency.localeCompare(b.currency)).map(group=>({...group,monthlyEquivalentCents:group.monthlyCents+Math.round(group.annualCents/12)}));
}
function cell(value) {
  let text=String(value);
  if (/^[\s\uFEFF]*[=+@-]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function ledgerCsv(records,today) {
  const rows=[['Name','Amount','Currency','Cycle','First renewal anchor','Status','Next renewal']];
  for(const record of validateLedger(records))rows.push([record.name,(record.amountCents/100).toFixed(2),record.currency,record.cycle,record.anchor,record.status,record.status==='active'?nextRenewal(record,today):'']);
  return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}

export function forecastCsv(records,startISO,endISO) {
  const {charges}=forecastCharges(records,startISO,endISO);
  const rows=[['Date','Subscription','Amount','Currency']];
  for(const charge of charges)rows.push([charge.date,charge.name,(charge.amountCents/100).toFixed(2),charge.currency]);
  return rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n';
}
