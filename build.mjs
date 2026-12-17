// SPDX-License-Identifier: MIT
// Browser clients need inline assets. Keep the output readable and deterministic.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8').trim();
export function build(){
  const markup=read('src/panel.html');
  const style=read('src/panel.css');
  const files=['release','report','review','example','panel'];
  const script=files.map(name=>{
    const body=read('src/'+name+'.mjs').replace(/^import \{[^}]*\} from '[.][/][a-z]+[.]mjs';$/gm,'')
      .replace(/^export (?=function |const )/gm,'').trim();
    if(/^(?:import|export)\b/m.test(body))throw Error('Unsupported module in '+name);
    return '// src/'+name+'.mjs\n'+body;
  }).join('\n\n');
  if(/<\/script/i.test(script)||/<\/style/i.test(style))throw Error('Invalid closing tag');
  for(const key of ['@@STYLE@@','@@SCRIPT@@']){
    if(markup.split(key).length!==2)throw Error('Expected one '+key);
  }
  return markup.replace('@@STYLE@@',()=>style)
    .replace('@@SCRIPT@@',()=>"'use strict';\n(() => {\n"+script+"\n})();")+'\n';
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const out=new URL('panel.html',import.meta.url), body=build();
  if(process.argv.includes('--check')){
    if(readFileSync(out,'utf8')!==body)throw Error('Run node build.mjs again.');
  }else writeFileSync(out,body);
  console.log('panel.html',Buffer.byteLength(body),'bytes');
}
