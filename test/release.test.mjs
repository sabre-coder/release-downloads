// SPDX-License-Identifier: MIT
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {format,target,endpoint,source,fromAPI,validate,difference,save,parseCount,analyse} from '../src/release.mjs';
import {earlier,current} from '../src/sample.mjs';

const base='https://github.com/octo/demo';
const sample=(patch={})=>({...current,...patch});
const rows=(patch={})=>[{...current.assets[0],...patch},...current.assets.slice(1)];
const mocks=()=>({
  tag_name:current.tag, html_url:source(current), id:current.id, published_at:current.published_at, draft:false,
  assets:current.assets.map(a=>({...a,state:'uploaded',download_count:a.requests})),
  unexpected:'not exported'
});

test('Only GitHub public metadata endpoints, including tag slashes and plus',()=>{
  for(const path of [base,base+'/',base+'/releases',base+'/releases/latest/','octo/demo'])
    assert.equal(endpoint(target(path)),'https://api.github.com/repos/octo/demo/releases/latest');
  for(const tag of ['v1.4','build+23','release/stable','abc-1.2_3']) {
    const r=target(base+'/releases/tag/'+tag);
    assert.equal(endpoint(r),'https://api.github.com/repos/octo/demo/releases/tags/'+encodeURIComponent(tag));
    assert.equal(target(source(r)).tag,tag);
  }
});

test('Reject unrelated origins, credentials, path tricks and ambiguous URLs',()=>{
  for (const s of ['http://github.com/aaa/bbb','../hi','a/..','a/.','x:y/zz','octo/foo?abc','octo/foo#tag',
      'https://x@github.com/octo/demo','https://github.com.evil.local/octo/demo','//github.com/octo/demo',
      'https://example.org/octo/demo',base+'/issues',base+'/releases/tag/%2E%2E',
      base+'/releases/tag/../../a',base+'/releases/tag/%0A',base+'/releases/tag/%ff',base+'/releases/tag/%2F',
      base+'/releases/tag/v2%3Ftest',base+'/releases/download/v2/asset','a\\b/c','a/b\ntest','a/b/c',
      'a/b?access_token=123','a/'.repeat(400),'a/b\u200e','a/'+'.'.repeat(101),42,null])
    assert.throws(()=>target(s),String(s));
});


test('The response must match the requested repo, tag and published state',()=>{
  const data=mocks();
  const live=fromAPI(current,data,current.checked_at);
  assert.equal(live.format,format);
  assert.ok(live.assets.every(a=>a.tests===0));
  assert.equal(live.unexpected,undefined);
  assert.throws(()=>fromAPI(sample({tag:'v2'}),data,current.checked_at));
  for(const patch of [{draft:true},{html_url:base+'/releases/tag/v1.0.0'},{tag_name:'v3'},
      {assets:[]},{id:null},{published_at:'2026-12-50T04:00:00Z'},{assets:[{state:'starter'}]}])
    assert.throws(()=>fromAPI(current,{...data,...patch},current.checked_at));
  assert.throws(()=>fromAPI(current,data,'2026-12-16T00:00:00Z'));
  assert.equal(fromAPI({...current,tag:null},data,current.checked_at).tag,current.tag);
});

test('Never coerce missing counts, unsupported schemas or duplicate files to zero',()=>{
  for(const patch of [{format:'other'},{assets:[]},{assets:Array(101).fill(rows()[0])},
      {checked_at:'yesterday'},{checked_at:'2026-11-31T12:00:00Z'},
      {assets:rows({id:rows()[1].id})},{assets:rows({name:rows()[1].name})}])
    assert.throws(()=>validate(sample(patch)));
  for(const change of [{requests:false},{requests:1.5},{requests:-1},{requests:'3'},{requests:Number.MAX_SAFE_INTEGER},
      {tests:3},{name:'asset.csv\n…'},{name:'file\u202E.json'},{name:'../file.txt'},{digest:'invalid'},
      {size:-2},{id:0}]) assert.throws(()=>validate(sample({assets:rows(change)})));
  assert.equal(validate(sample({assets:rows({digest:null})})).assets[0].digest,null);
});

test('A bound is available only across multiple files',()=>{
  assert.equal(analyse(rows().slice(0,1),[0]).limit,0);
  assert.equal(analyse(earlier.assets,[0,0,0]).limit,0);
  for(const text of ['','4.0','-1','+3','0.1','0x2','1e1',' 1 ','12345678901234567','9007199254740992','11'])
    assert.equal(parseCount(text,10),null);
  assert.equal(parseCount('010',10),10);
  assert.equal(parseCount('0',0),0);
  for (const a of [[-1,0,0],[0,0,2],[0,0,false],[0],[0,0,1.1]]) assert.throws(()=>analyse(rows(),a));
});

test('Each modelled set needs one request per file',()=>{
  for(let a=0;a<=20;a++)for(let b=0;b<=20;b++)for(let c=0;c<=10;c++){
    const values=[a,b,c], checks=values.map(x=>Math.floor(x/3));
    const result=analyse(values.map(requests=>({requests})),checks);
    const remaining=values.map((x,i)=>x-checks[i]-result.limit);
    assert.equal(Math.min(...remaining),0);
    assert.equal(remaining.reduce((x,y)=>x+y,0),result.unknown-3*result.limit);
  }
});

test('Compare stable IDs across order changes, save cumulative values and preserve earlier checks',()=>{
  const now=sample({assets:rows().reverse().map(row=>({...row,tests:0}))});
  const changes=difference(now,earlier);
  assert.deepEqual(changes.map(a=>a.requests),[1,1,1]);
  assert.deepEqual(changes.map(a=>a.tests),[0,0,0]);
  assert.deepEqual(changes.map(a=>a.earlierTests),[0,1,1]);
  const another=save(now,earlier,[1,0,1]);
  assert.deepEqual(another.assets.map(a=>a.tests),[1,1,2]);
  assert.deepEqual(another.assets.map(a=>a.requests),[1,2,2]);
  assert.throws(()=>save(now,earlier,[0,2,0]));
  assert.deepEqual(save(current,null,[1,1,0]),current);
  assert.deepEqual(now.assets.map(a=>a.tests),[0,0,0]);
});

test('Different release, replaced asset, earlier clock, or a falling counter stops the comparison',()=>{
  for(const patch of [{id:101},{repo:'other/project'},{tag:'v2'},{published_at:'2026-12-16T01:01:01Z'},
      {assets:rows({id:20})},{assets:rows({size:10})},{assets:rows({name:'new'})},{assets:rows({digest:null})},
      {assets:rows().slice(0,2)},{assets:rows({requests:0,tests:0})}])
    assert.throws(()=>difference(sample(patch),earlier));
  assert.throws(()=>difference(earlier,current));
  assert.throws(()=>difference(current,current));
});
