// SPDX-License-Identifier: MIT
import {readRelease,prepare,compare,exportReport,apiURL} from './review.mjs';
import {current,earlier} from './example.mjs';

const get = name=>document.getElementById(name);
const put = (name,text)=>{get(name).textContent=text};
const show = (name,on)=>{get(name).hidden=!on};
const number = v=>v.toLocaleString('en-US');
const stamp = v=>v.slice(0,10)+' '+v.slice(11,19);
const press = (name,on)=>get(name).setAttribute('aria-pressed',String(on));
const element = (kind,cls,text)=>{
  const node=document.createElement(kind);node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
};
// The host sets light or dark. A standalone tab follows its colour preference.
if(!window.orca && !document.documentElement.matches('.light,.dark')){
  const setting=matchMedia('(prefers-color-scheme: dark)');
  const setTone=()=>document.documentElement.classList.toggle('dark',setting.matches);
  setTone();setting.addEventListener('change',setTone);
}
let model,result,formatChoice='markdown',limitWas=0,fields=[];
function output(){
  const snapshot=formatChoice==='json';
  press('markdown',!snapshot);press('json',snapshot);
  get('output').value=result?(snapshot?result.json:result.md):'';
  get('output').setAttribute('aria-label',snapshot?'Snapshot JSON':'Markdown report');
  get('select').disabled=get('again').disabled=!result;
  put('tip',!result?'Correct the highlighted fields to copy a result.':snapshot?
    'Keep this JSON as Earlier for your next check. It includes cumulative tests.':
    'Select all, then press Ctrl+C or ⌘C. Use Snapshot JSON to save a baseline.');
}
function assess(newCounts){
  result=null;
  put('issue','');put('model-error','');put('scenario-result','');
  get('sets').removeAttribute('aria-invalid');
  for(const {input} of fields)input.removeAttribute('aria-invalid');
  const values=fields.map(f=>f.input.value);
  let info;
  try{info=compare(model,values);}
  catch(e){
    put('issue',e.message);
    if(fields[e.row])fields[e.row].input.setAttribute('aria-invalid','true');
    put('tests','–');put('left','–');
    for(const f of fields)f.out.textContent='–';
    put('finding','Check the known test counts before comparing files.');
    show('adjust',false);output();return;
  }
  const {requests,tests,unknown,left,limit}=info;
  put('requests',number(requests));put('tests',number(tests));put('left',number(unknown));
  fields.forEach((f,i)=>{f.out.textContent=number(left[i])});
  const sets=get('sets');
  show('adjust',limit>0);
  if(!limit)sets.value='0';
  else if(newCounts && (limitWas===0||!/^\d+$/.test(sets.value)||Number(sets.value)>limit))sets.value='1';
  limitWas=limit;
  if(!unknown)put('finding','Your known tests account for every request in this period.');
  else if(left.length===1)put('finding','A single file gives no cross-file pattern to compare.');
  else if(!limit)put('finding','A complete set is impossible here. At least one file has no requests left after tests.');
  else put('finding','One set means one request per file. The counts alone cannot prove a scan.');
  put('range-note','Choose 0 to '+number(limit)+'. The least requested file sets the limit.');
  try{
    result=exportReport(model,values,sets.value);
    if(limit>0){
      const n=Number(sets.value),covered=n*left.length;
      put('scenario-result',number(n)+' '+(n===1?'set':'sets')+' × '+left.length+' files = '+number(covered)+' requests. '+number(unknown-covered)+' left.');
    }
  }catch(e){put('model-error',e.message);sets.setAttribute('aria-invalid','true');}
  output();
}
function row(asset,index){
  const box=element('div','file');
  const filename=element('span','filename',asset.name);
  const ask=element('span','req');
  ask.append(element('span','tight','Requests'),element('span','digit',number(asset.requests)));
  const label=element('label','known');
  const input=element('input','');
  input.id='known-'+index;input.inputMode='numeric';input.maxLength=16;input.autocomplete='off';
  input.setAttribute('aria-label','Known tests for file '+(index+1)+' · '+asset.name);
  input.setAttribute('aria-describedby','count-hint issue');
  input.value=model.counts[index];
  input.addEventListener('input',()=>assess(true));
  label.append(element('span','tight','Tests'),input);
  const remaining=element('span','numleft');
  const out=element('span','digit','–');
  remaining.append(element('span','tight','Left'),out);
  box.append(filename,ask,label,remaining);get('rows').append(box);
  return {input,out};
}
function view(data,example=false){
  model=data;fields=[];limitWas=0;formatChoice='markdown';
  show('entry',false);show('view',true);show('range',example);show('forget',!example);
  const {current:now,previous:then,rows,imported}=data;
  const title=now.repo+' · '+now.tag;
  put('release',title);
  put('status',(example?'Recorded example':'Your release')+' / '+(then?'Change since earlier check':'Lifetime totals'));
  put('when',then?stamp(then.checked_at)+' → '+stamp(now.checked_at)+' UTC':
        (imported?'Imported ':'Checked ')+stamp(now.checked_at)+' UTC');
  press('all',!then);press('diff',!!then);
  put('files',rows.length+(rows.length===1?' file':' files'));
  put('count-hint',then?'Enter only your new tests between the two checks.':
     'Enter your own verification downloads for each file.');
  put('requests',number(rows.reduce((n,r)=>n+r.requests,0)));
  get('rows').replaceChildren();
  fields=rows.map(row);
  assess(true);
}
function clearInputs(){
  for(const k of ['repo','api','latest','prior'])get(k).value='';
  for(const k of ['repo','latest','prior'])get(k).removeAttribute('aria-invalid');
  put('lookup','');put('parse','');show('address',false);
}
function enter(baseline=''){
  clearInputs();get('how').open=false;
  get('prior').value=baseline;
  show('view',false);show('entry',true);get('latest').focus();
}
function exampleView(useEarlier){
  clearInputs();
  view(prepare({release:current,imported:false},useEarlier?earlier:null),true);
}
get('demo').onclick=()=>exampleView(false);
get('all').onclick=()=>exampleView(false);
get('diff').onclick=()=>exampleView(true);
get('start').onclick=()=>{if(get('entry').hidden)enter();else get('latest').focus()};
get('forget').onclick=()=>{exampleView(false);get('start').focus()};
get('again').onclick=()=>{if(result)enter(result.json)};
get('clear').onclick=()=>{clearInputs();get('latest').focus()};
get('cancel').onclick=()=>{
  clearInputs();show('entry',false);show('view',true);get('start').focus();
};
get('repo').oninput=()=>{
  show('address',false);get('api').value='';put('lookup','');get('repo').removeAttribute('aria-invalid');
};
get('resolve').onclick=()=>{
  get('repo').oninput();
  try{
    get('api').value=apiURL(get('repo').value);
    show('address',true);get('api').select();
  }catch(e){
    get('repo').setAttribute('aria-invalid','true');
    put('lookup',e.message);get('repo').focus();
  }
};
for(const field of ['latest','prior'])get(field).oninput=()=>{
  put('parse','');get(field).removeAttribute('aria-invalid');
};
get('load').onclick=()=>{
  put('parse','');
  const at=new Date().toISOString();
  let field=get('latest');
  for(const k of ['latest','prior'])get(k).removeAttribute('aria-invalid');
  try{
    const latest=readRelease(field.value,at);
    field=get('prior');
    const prior=field.value.trim()?readRelease(field.value,at,true).release:null;
    const prepared=prepare(latest,prior);
    clearInputs();view(prepared);get('release').focus();
  }catch(e){
    put('parse',e.message);
    field.setAttribute('aria-invalid','true');field.focus();
  }
};
get('sets').oninput=()=>assess(false);
get('markdown').onclick=()=>{formatChoice='markdown';output()};
get('json').onclick=()=>{formatChoice='json';output()};
get('select').onclick=()=>{get('output').focus();get('output').select()};
exampleView(false);
