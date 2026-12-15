import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from '../server.mjs';
test('loopback server serves all required assets and excludes repository and arbitrary files',async()=>{
 const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const origin=`http://127.0.0.1:${server.address().port}`;
  const page=await fetch(origin);assert.equal(page.status,200);assert.match(await page.text(),/Subscription Ledger/);
  const css=await fetch(origin+'/style.css');assert.match(css.headers.get('content-type'),/text\/css/);
  for(const name of ['app','domain','store','reports','insights','backup','view','forecast']){const module=await fetch(`${origin}/src/${name}.js`);assert.equal(module.status,200);assert.match(module.headers.get('content-type'),/javascript/);}
  for(const file of ['/.git/config','/tmp/state.json','/README.md','/%2e%2e%2fREADME.md'])assert.equal((await fetch(origin+file)).status,404);
  const head=await fetch(origin,{method:'HEAD'});assert.equal(await head.text(),'');assert.equal(head.status,200);
  assert.equal((await fetch(origin,{method:'POST'})).status,405);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
