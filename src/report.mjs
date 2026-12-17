// SPDX-License-Identifier: MIT
import {analyse, difference, source, validate} from './release.mjs';

const count = n => n.toLocaleString('en-US');
const timestamp = stamp => stamp.replace('T',' ').replace(/(\.000)?Z$/, ' UTC');

// Keep filenames inside one code span and one table cell in Markdown renderers.
// A real asset name cannot contain a backslash, so these escapes are unambiguous.
function cell(s) {
  const clean = s.replace(/[`|\u2028\u2029\ud800-\udfff]/gu,
    c => '\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const pad = /^ | $/.test(s)?' ':'';
  return '`'+pad+clean+pad+'`';
}

export function report(current, previous, checks, sets) {
  const release = validate(current);
  const rows = difference(release,previous);
  const {requests, tests, unknown, left, limit} = analyse(rows,checks);
  if (!Number.isSafeInteger(sets) || sets < 0 || sets > limit)
    throw new Error('Choose a valid number of complete sets.');
  const window = previous
    ? 'Change between '+timestamp(previous.checked_at)+' and '+timestamp(release.checked_at)
    : 'Lifetime counts at '+timestamp(release.checked_at);
  const lines = [
    '## Release downloads · '+cell(release.repo)+' · '+cell(release.tag),
    '',
    '[Public release]('+source(release)+') · '+window,
    '',
    '| Uploaded file | Requests | Known tests | Unexplained |',
    '| --- | ---: | ---: | ---: |',
  ];
  rows.forEach((row,i) => {
    lines.push('| '+cell(row.name)+' | '+count(row.requests)+' | '+count(checks[i])+' | '+count(left[i])+' |');
  });
  lines.push('| **Total** | **'+count(requests)+'** | **'+count(tests)+'** | **'+count(unknown)+'** |','');
  if (!unknown) lines.push('Known tests account for every reported request.');
  else if (rows.length === 1) lines.push('A single file gives no cross-file pattern to compare.');
  else if (!limit) lines.push('A full set cannot fit. At least one file has no unexplained requests.');
  else {
    const covered = sets*rows.length;
    lines.push('**Scenario** · '+count(sets)+' complete '+(sets === 1?'set':'sets')+
      ' × '+count(rows.length)+' files = '+count(covered)+' requests. **'+count(unknown-covered)+' left.**');
    lines.push('','One set means one request per file. At most '+count(limit)+' '+(limit === 1?'set fits':'sets fit')+
      ' after subtracting the tests. The counts alone cannot confirm a scan.');
  }
  if (rows.some(row => cell(row.name).includes('\\u')))
    lines.push('','Filenames show table delimiters, backticks and unusual line breaks as Unicode escapes.');
  lines.push('', 'GitHub counters may lag and include automated or repeated requests. They cannot identify individual users, installations or sales.');
  return lines.join('\n')+'\n';
}
