// SPDX-License-Identifier: MIT
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readRelease,prepare,compare,exportReport,apiURL,maxBytes} from '../src/review.mjs';
import {current,earlier} from '../src/example.mjs';
const at='2026-12-17T10:40:00Z';
const api={
  id:current.id,html_url:'https://github.com/'+current.repo+'/releases/tag/'+current.tag,
  tag_name:current.tag,draft:false,published_at:current.published_at,
  body:'private sentinel',author:{login:'private sentinel'},
  assets:current.assets.map(a=>({...a,download_count:a.requests,state:'uploaded',label:'private sentinel'}))
};
const load=(obj=api,prior=false)=>readRelease(JSON.stringify(obj),at,prior);

test('real counts show the difference between all requests and the late checksum',()=>{
 const lifetime=prepare(load(current));
 assert.deepEqual(compare(lifetime,lifetime.counts),{requests:5,tests:2,unknown:3,limit:1,left:[1,1,1],checks:[1,1,0]});
 const period=prepare(load(current),earlier);
 assert.deepEqual(compare(period,period.counts),{requests:1,tests:0,unknown:1,limit:0,left:[0,0,1],checks:[0,0,0]});
 assert.deepEqual(JSON.parse(exportReport(period,period.counts,'0').json),current);
});
test('raw API input uses import time and discards unrelated fields',()=>{
 const data=prepare(load());
 assert.deepEqual(data.counts,['0','0','0']);
 const {md,json}=exportReport(data,['1','1','0'],'1');
 assert.doesNotMatch(md+json,/sentinel/);
 assert.match(md,/imported/);
 assert.equal(JSON.parse(json).checked_at,at);
 assert.equal(JSON.parse(json).assets[0].tests,1);
 assert.match(md,/0 left/);
 assert.throws(()=>load(api,true),/earlier/);
 assert.throws(()=>load({...api,draft:true}),/public/);
 assert.throws(()=>load({...api,tag_name:'other'}),/different/);
});
test('distinguishes test history from new tests, even when reordered',()=>{
 const changed={...current,assets:current.assets.map((a,i)=>({...a,tests:a.tests+(i===2?1:0)})).reverse()};
 const d=prepare(load(changed),earlier);
 assert.deepEqual(d.counts,['1','0','0']);
 const out=exportReport(d,d.counts,'0');
 assert.match(out.md,/Change between/);
 assert.deepEqual(JSON.parse(out.json),changed);
});
test('charges no historic test against a new interval',()=>{
 const r=prepare(load(),earlier);
 const out=exportReport(r,r.counts,'0');
 assert.deepEqual(JSON.parse(out.json).assets.map(x=>x.tests),[1,1,0]);
 assert.deepEqual(r.counts,['0','0','0']);
 const drift=prepare(load({...current,assets:current.assets.map(a=>({...a,tests:0}))}),earlier);
 assert.deepEqual(drift.counts,['','','0']);
 assert.throws(()=>exportReport(drift,drift.counts,'0'),/File 1/);
 const revised=prepare(load({...current,assets:current.assets.map(a=>({...a,tests:a.requests}))}),earlier);
 assert.deepEqual(revised.counts,['','','1']);
});
test('rejects bad sources, stale releases and silent substitution',()=>{
 for (const v of ['{','{bad input','null','[]','[]{}','',42,' '.repeat(2)+'é'.repeat(maxBytes/2)])
    assert.throws(()=>readRelease(v,at));
 assert.throws(()=>load({...current,format:'v2'}));
 assert.throws(()=>prepare(load(current),current));
 assert.throws(()=>prepare(load(current),{...earlier,id:earlier.id+1}));
 assert.throws(()=>prepare(load(current),{...earlier,assets:earlier.assets.slice(1)}));
 assert.throws(()=>prepare(load(current),{...earlier,assets:earlier.assets.map(x=>({...x,requests:10}))}));
});
test('test counts, complete sets and one-file limits',()=>{
 const data=prepare(load(current));
 for(const a of ['-1','1.2','1e1','',' 1','3'])assert.throws(()=>compare(data,[a,'0','0']));
 assert.throws(()=>compare(data,['0']));
 assert.throws(()=>exportReport(data,data.counts,'2'));
 assert.throws(()=>exportReport(data,data.counts,'-1'));
 const one=prepare(load({...current,assets:current.assets.slice(0,1)}));
 assert.equal(compare(one,one.counts).limit,0);
});
test('public metadata shortcuts are constrained to GitHub',()=>{
 assert.equal(apiURL('example/release'), 'https://api.github.com/repos/example/release/releases/latest');
 assert.equal(apiURL('https://github.com/example/release/releases/tag/rc%2F1'), 'https://api.github.com/repos/example/release/releases/tags/rc%2F1');
 for(const v of ['https://example.org/org/a','x','https://github.com/a/b?token=1','mailto:a','https://user@github.com/a/b','https://github.com/a/b/releases/tag/../foo']) assert.throws(()=>apiURL(v));
});
