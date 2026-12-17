// SPDX-License-Identifier: MIT
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {build} from '../build.mjs';
import {current,earlier} from '../src/example.mjs';
import {compare,exportReport,prepare,readRelease} from '../src/review.mjs';
const bytes=file=>readFileSync(new URL('../'+file,import.meta.url));
const text=file=>bytes(file).toString('utf8');
const manifest=JSON.parse(text('orca-plugin.json'));
const html=text('panel.html');

test('one self-contained panel and no host capabilities',()=>{
 assert.equal(manifest.manifestVersion,2);
 assert.equal(manifest.execution,'sandboxed-ui');
 assert.equal(manifest.publisher,'sabre-coder');
 assert.equal(manifest.repository,'https://github.com/'+manifest.publisher+'/'+manifest.id);
 assert.equal(manifest.license,'MIT');
 assert.deepEqual(manifest.capabilities,[]);
 assert.ok(!('main' in manifest));
 assert.equal(manifest.engines.orca,'>=1.4.291');
 assert.deepEqual(Object.keys(manifest.contributes),['panels']);
 assert.deepEqual(manifest.contributes.panels,[
   {id:'downloads',title:'Release Downloads',icon:'bar-chart-3',entry:'panel.html',ui:'html',whenHidden:'keep'}
 ]);
 assert.ok(text('LICENSE').startsWith('MIT License'));
 assert.ok(bytes('panel.html').length<100*1024);
});
test('readable single-file build, named controls and local code',()=>{
 assert.equal(html,build());
 const tags=html.split('<script>')[0];
 const ids=Array.from(tags.matchAll(/\sid="([\w-]+)"/g),m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const [,list] of tags.matchAll(/(?:for|aria-labelledby|aria-describedby)="([^"]+)"/g)){
   for(const id of list.split(' '))assert.ok(ids.includes(id),id);
 }
 for(const [,id] of html.matchAll(/(?:get|show|put|press)\('([\w-]+)'/g))assert.ok(ids.includes(id),id);
 assert.ok(html.includes("connect-src 'none'"));
 assert.doesNotMatch(tags,/\b(?:src|href|action)=|<form|<iframe|<link|<embed|<object/i);
 assert.equal(html.match(/<script>/g).length,1);
 const js=html.split('<script>')[1].split('</script>')[0];
 new Script(js);
 assert.doesNotMatch(js,/^(?:export|import)\b|\b(?:fetch|eval|Worker|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|postMessage|sendBeacon|clipboard|innerHTML|outerHTML|cookie|window\.open|orca\.host)\b/m);
 assert.doesNotMatch(html,/bc1q|ethereum|satoshi|funding\.yml|payment|tracking|licence key|\/Users\/|@@/i);
});
test('cover and screenshot are static PNG files within the directory limits',()=>{
 for(const [item,max] of [[manifest.cover,1024],[manifest.screenshots[0],1536]]){
   assert.match(item.path,/^[a-z]+\.png$/);
   assert.ok(item.alt.trim()&&item.alt.length<=160);
   const p=bytes(item.path);
   assert.ok(p.length<=max*1024);
   assert.equal(p.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   assert.deepEqual([p.readUInt32BE(16),p.readUInt32BE(20)],[1600,1000]);
   let index=8;
   while(index<p.length){
     assert.doesNotMatch(p.toString('ascii',index+4,index+8),/acTL|iTXt|tEXt|eXIf|zTXt/);
     index+=12+p.readUInt32BE(index);
   }
   assert.equal(index,p.length);
 }
});
test('accept 100 assets and refuse incompletely uploaded files, stale copies or oversized JSON',()=>{
 const sample={...current,assets:Array.from({length:100},(_,i)=>({
    id:i+1,name:'file-'+i,size:10000,digest:null,requests:i+1,tests:i
 }))};
 const entry=prepare(readRelease(JSON.stringify(sample)));
 const result=compare(entry,entry.counts);
 assert.equal(result.requests,5050);
 assert.equal(result.unknown,100);
 assert.equal(result.limit,1);
 assert.deepEqual(JSON.parse(exportReport(entry,entry.counts,'1').json),sample);
 assert.throws(()=>readRelease(JSON.stringify({...sample,assets:[...sample.assets,sample.assets[0]]})),/100 uploaded files/);
 assert.throws(()=>readRelease('漢'.repeat(400000)),/1 MiB/);
 assert.throws(()=>prepare(readRelease(JSON.stringify(earlier)),current),/before/);
 const data={draft:false,html_url:'https://github.com/'+current.repo+'/releases/tag/'+current.tag,
   tag_name:current.tag,assets:[{state:'open'}]};
 assert.throws(()=>readRelease(JSON.stringify(data),current.checked_at),/uploading/);
});
