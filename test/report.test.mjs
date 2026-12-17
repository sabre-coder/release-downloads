// SPDX-License-Identifier: MIT
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {report} from '../src/report.mjs';
import {earlier,current} from '../src/sample.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const wrapper = assets => ({...current,assets});

test('Published example matches the comparison and excludes earlier tests',()=>{
  const text=report(current,earlier,[0,0,0],1);
  assert.equal(text,read('report-example.md'));
  assert.match(text,/between 2026-12-17 03:01:18 UTC and 2026-12-17 03:12:27 UTC/);
  assert.ok(text.includes('| **Total** | **3** | **0** | **3** |'));
  assert.match(text,/1 complete set × 3 files = 3 requests/);
  assert.match(text,/cannot confirm a scan/);
  assert.match(text,/cannot identify individual users, installations or sales/);
  assert.equal(text.match(/https:\/\//g).length,1);
  for(const term of ['sha256:',String(current.id),'support','@','tracking'])assert.ok(!text.includes(term));
});

test('Lifetime counts, zero scans and single-file limits are explicit',()=>{
  const text=report(current,null,[1,1,0],0);
  assert.ok(text.includes('| **Total** | **5** | **2** | **3** |'));
  assert.match(text,/Lifetime counts at/);
  assert.match(text,/0 complete sets × 3 files = 0 requests\. \*\*3 left/);
  const single=wrapper(current.assets.slice(0,1));
  assert.match(report(single,null,[0],0),/A single file/);
  assert.match(report(single,null,[2],0),/Known tests account for every/);
  assert.match(report(current,earlier,[1,0,0],0),/full set cannot fit/);
  assert.throws(()=>report(single,null,[1],1));
});

test('Reject inconsistent totals, invalid comparisons and impossible scan counts',()=>{
  for (const n of [-1,null,undefined,2,0.5,NaN,'1',false]) assert.throws(()=>report(current,null,[1,1,0],n));
  assert.throws(()=>report(current,null,[1,2,2],0));
  assert.throws(()=>report(current,current,[0,0,0],1));
  assert.throws(()=>report(earlier,current,[0,0,0],0));
  assert.throws(()=>report(current,{...earlier,tag:'v2.0'},[0,0,0],1));
  assert.throws(()=>report({...current,repo:'bad]+(file)'},null,[0,0,0],0));
});

test('Report retains ordinary Unicode and keeps Markdown table characters in one cell',()=>{
  const names=['test|label`1.zip','a\u2028b\u2029.pdf','  漢字 😀.csv  '];
  const d=wrapper(current.assets.map((a,i)=>({...a,name:names[i]})));
  const text=report({...d,tag:'features/a+b'},null,[0,0,0],1);
  assert.ok(text.includes('features%2Fa%2Bb'));
  assert.ok(text.includes('test\\u007clabel\\u00601.zip'));
  assert.ok(text.includes('a\\u2028b\\u2029.pdf'));
  assert.ok(text.includes('漢字 😀.csv'));
  const lines=text.split('\n').filter(line=>line.startsWith('|'));
  assert.equal(lines.length,6);
  assert.ok(lines.every(line=>line.split('|').length===6));
  assert.match(text,/Unicode escapes/);
});
