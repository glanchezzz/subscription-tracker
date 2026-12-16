import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastCsv} from '../src/reports.js';
const item={id:'demo',name:'Demo',amountCents:1234,currency:'USD',cycle:'monthly',anchor:'2028-01-31',status:'active'};

// Parse quoted cells, including escaped quotes and embedded newlines, so tests
// check actual spreadsheet cell values rather than counting physical lines.
function parseCsv(text) {
  const rows=[];let row=[],value='',quoted=false;
  for(let i=0;i<text.length;i++){
    const char=text[i];
    if(char==='"'){
      if(quoted&&text[i+1]==='"'){value+='"';i++;}else quoted=!quoted;
    }else if(!quoted&&char===','){row.push(value);value='';}
    else if(!quoted&&char==='\r'&&text[i+1]==='\n'){row.push(value);rows.push(row);row=[];value='';i++;}
    else value+=char;
  }
  assert.equal(quoted,false);
  assert.equal(value,'');assert.deepEqual(row,[]);
  return rows;
}

test('exports all occurrences beyond fifty and keeps exact currency totals separate',()=>{
  const records=Array.from({length:6},(_,i)=>({...item,id:`entry-${i}`,name:`Service ${i}`,currency:i<3?'USD':'EUR',amountCents:i<3?1234:567}));
  const rows=parseCsv(forecastCsv(records,'2028-01-01','2028-12-31'));
  assert.deepEqual(rows.shift(),['Date','Subscription','Amount','Currency']);
  assert.equal(rows.length,72);
  const sums={USD:0,EUR:0};
  for(const row of rows){assert.match(row[2],/^\d+\.\d{2}$/);sums[row[3]]+=Number(row[2].replace('.',''));}
  assert.deepEqual(sums,{USD:3*12*1234,EUR:3*12*567});
});

test('month-end dates retain the anchor, include both endpoints and exclude paused records',()=>{
  const rows=parseCsv(forecastCsv([item,{...item,id:'paused',status:'paused'}],'2028-01-31','2028-03-31')).slice(1);
  assert.deepEqual(rows.map(row=>row[0]),['2028-01-31','2028-02-29','2028-03-31']);
  assert.ok(rows.every(row=>row[1]==='Demo'&&row[2]==='12.34'));
});

test('quotes commas and embedded newlines round-trip while formula names stay literal',()=>{
  for(const name of ['=HYPERLINK("bad", "text")\nsecond line','+SUM(1,2)','-1+2','@SUM(1)','  =1+1']){
    const csv=forecastCsv([{...item,name}],'2028-01-31','2028-01-31');
    const rows=parseCsv(csv);
    assert.equal(rows[1][1],"'"+name.trim());
    assert.ok(csv.endsWith('\r\n'));
  }
  const normal='Demo, "quoted"\nsecond line';
  assert.equal(parseCsv(forecastCsv([{...item,name:normal}],'2028-01-31','2028-01-31'))[1][1],normal);
});

test('invalid reversed or excessive ranges and invalid records reject',()=>{
  for(const [start,end] of [['2028-02-30','2028-03-01'],['2028-03-01','2028-01-01'],['2028-01-01','2029-01-01']]){
    assert.throws(()=>forecastCsv([item],start,end));
  }
  assert.throws(()=>forecastCsv([{...item,amountCents:'1234'}],'2028-01-01','2028-02-01'));
});

test('empty forecasts contain only the header and final CRLF',()=>{
  const header='"Date","Subscription","Amount","Currency"\r\n';
  assert.equal(forecastCsv([],'2028-01-01','2028-01-01'),header);
  assert.equal(forecastCsv([{...item,status:'paused'}],'2028-01-01','2028-12-31'),header);
  assert.equal(forecastCsv([item],'2028-01-01','2028-01-30'),header);
});
