// SPDX-License-Identifier: MIT
import {format, validate, target, endpoint, fromAPI, difference, analyse, parseCount, save} from './release.mjs';
import {report} from './report.mjs';

export const maxBytes = 1024 * 1024;
const tooBig = 'Use at most 1 MiB per JSON document.';
const invalid = 'Paste a complete release response or a saved Buck snapshot.';

// Parse one public API response or a prior single-release snapshot. No HTTP.
export function readRelease(text, now, prior=false) {
  if (typeof text !== 'string' || !text.trim()) throw Error(invalid);
  if (text.length>maxBytes || new TextEncoder().encode(text).length>maxBytes) throw Error(tooBig);
  let obj;
  try { obj=JSON.parse(text); } catch { throw Error(invalid); }
  if (obj===null || Array.isArray(obj) || typeof obj!=='object') throw Error(invalid);
  if ('format' in obj) {
    if (obj.format!==format) throw Error('Use a single-release Buck snapshot, not an entire catalogue.');
    return {release:validate(obj), imported:false};
  }
  if (prior) throw Error('The earlier input must be a saved snapshot with a check time.');
  if (typeof obj.html_url!=='string' || obj.draft!==false) throw Error('Use public, published GitHub release metadata.');
  const link=target(obj.html_url);
  if (!link.tag) throw Error('A tagged GitHub release is required.');
  return {release:fromAPI(link,obj,now),imported:true};
}

export function apiURL(text) {
  return endpoint(target(text));
}

// A snapshot carries lifetime tests. A raw response has no test history.
// Never subtract the same known check twice when comparing snapshots.
export function prepare(input, baseline=null) {
  const current=validate(input.release);
  const previous=baseline===null?null:validate(baseline);
  const rows=difference(current,previous);
  const counts=rows.map((row,i)=>{
    if (input.imported) return '0';
    const value=current.assets[i].tests-(row.earlierTests??0);
    return value<0||value>row.requests?'':String(value);
  });
  return {current,previous,rows,counts,imported:input.imported};
}

export function compare(data,counts) {
  if (!Array.isArray(counts) || counts.length!==data.rows.length) throw Error('Enter one count per asset.');
  const checks=data.rows.map((row,i)=>parseCount(counts[i],row.requests));
  const bad=checks.findIndex(v=>v===null);
  if (bad!==-1) {
    const error=Error('File '+(bad+1)+' needs a whole number from 0 to '+data.rows[bad].requests+'.');
    error.row=bad;
    throw error;
  }
  const result=analyse(data.rows,checks);
  return {...result,checks};
}

export function exportReport(data,counts,sets) {
  const result=compare(data,counts);
  const n=parseCount(sets,result.limit);
  if (n===null) throw Error('Enter a number of sets from 0 to '+result.limit+'.');
  let md=report(data.current,data.previous,result.checks,n);
  if (data.imported) md+='\nThe latest time is when the JSON was imported. GitHub’s counters may be older.\n';
  const snapshot=save(data.current,data.previous,result.checks);
  return {md,json:JSON.stringify(snapshot,null,2)+'\n'};
}
