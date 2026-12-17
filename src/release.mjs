// SPDX-License-Identifier: MIT
// A snapshot retains only release identifiers, counters and manually entered checks.
export const format = 'buck-release-check/1';
const fail = message => { throw new Error(message); };
const object = d => d !== null && typeof d === 'object' && !Array.isArray(d);
const nonnegative = n => Number.isSafeInteger(n) && n >= 0;
const id = n => nonnegative(n) && n > 0;
const control = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/u;
const repoPath = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]{1,100})$/;
const time = s => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,19) === s.slice(0,19);

function repo(s) {
  if (typeof s !== 'string' || !repoPath.test(s) || control.test(s) || /\/\.{1,2}$/.test(s))
    fail('Use owner/repository or a public GitHub release URL.');
  return s;
}
function tag(s) {
  if (typeof s !== 'string' || !/^[A-Za-z0-9_+-][A-Za-z0-9_/+.-]{0,149}$/.test(s) ||
      s.includes('..') || /\/[./]|[./]$/.test(s) || control.test(s))
    fail('Use a release tag with letters, numbers, dots, dashes, underscores, plus signs or slashes.');
  return s;
}

export function target(raw) {
  if (typeof raw !== 'string' || raw.length > 600 || control.test(raw))
    fail('Enter a single public GitHub release link or owner/repository.');
  const s = raw.trim();
  if (!/^https:\/\//i.test(s)) return {repo:repo(s), tag:null};
  const parts = /^https:\/\/github\.com\/([^/?#]+\/[^/?#]+)(?:\/releases(?:\/latest|\/tag\/([^?#]+?))?)?\/?$/i.exec(s);
  if (!parts) fail('Use a github.com repository or release URL without a query or fragment.');
  let label = null;
  if (parts[2]) {
    try { label = decodeURIComponent(parts[2]); }
    catch { fail('Invalid release tag in the link.'); }
    tag(label);
  }
  return {repo:repo(parts[1]),tag:label};
}

export function endpoint(ref) {
  const suffix = ref.tag === null ? 'latest' : 'tags/' + encodeURIComponent(tag(ref.tag));
  return 'https://api.github.com/repos/' + repo(ref.repo) + '/releases/' + suffix;
}

export function source(ref) {
  return 'https://github.com/' + repo(ref.repo) + '/releases/tag/' + encodeURIComponent(tag(ref.tag));
}

export function validate(d) {
  if (!object(d) || d.format !== format || !id(d.id) ||
      !time(d.published_at) || !time(d.checked_at) || Date.parse(d.checked_at) < Date.parse(d.published_at))
    fail('Expected a valid Buck release snapshot with UTC timestamps. Check your device clock.');
  const head = {format,repo:repo(d.repo),tag:tag(d.tag),id:d.id,published_at:d.published_at,checked_at:d.checked_at};
  if (!Array.isArray(d.assets) || !d.assets.length)
    fail('No uploaded files were returned. GitHub’s generated source archives have no counter here.');
  if (d.assets.length > 100) fail('Choose a smaller release with up to 100 uploaded files.');
  const ids = new Set(), names = new Set();
  let total = 0;
  const assets = d.assets.map(a => {
    if (!object(a) || !id(a.id) || !nonnegative(a.size) || typeof a.name !== 'string' ||
        a.name.length > 255 || !a.name.trim() || control.test(a.name) || /[\\/]/.test(a.name) ||
        ids.has(a.id) || names.has(a.name)) fail('Unexpected or duplicate file details.');
    if (a.digest !== null && (typeof a.digest !== 'string' || !/^sha256:[a-f0-9]{64}$/.test(a.digest)))
      fail('Unexpected file digest.');
    if (!nonnegative(a.requests) || !nonnegative(a.tests) || a.tests > a.requests)
      fail('Inconsistent counts. GitHub may still be updating them.');
    ids.add(a.id);
    names.add(a.name);
    total += a.requests;
    if (!nonnegative(total)) fail('Release totals are too large to count exactly.');
    return {id:a.id, name:a.name, size:a.size, digest:a.digest, requests:a.requests, tests:a.tests};
  });
  return {...head,assets};
}

export function fromAPI(ref,data,at) {
  if (!object(data) || data.draft !== false || !Array.isArray(data.assets) ||
      typeof data.html_url !== 'string') fail('No published release metadata was returned.');
  const page = target(data.html_url);
  if (page.repo.toLowerCase() !== repo(ref.repo).toLowerCase() || page.tag !== data.tag_name ||
      (ref.tag !== null && page.tag !== ref.tag)) fail('GitHub returned a different release. Check the repository and tag.');
  return validate({
    ...page,format,id:data.id,published_at:data.published_at,checked_at:at,
    assets:data.assets.map(a => {
      if (!object(a) || a.state !== 'uploaded') fail('Some files are still uploading. Try again later.');
      return {id:a.id,name:a.name,size:a.size,digest:a.digest ?? null,requests:a.download_count,tests:0};
    })
  });
}

export function difference(current,previous) {
  const now = validate(current);
  if (!previous) return now.assets;
  const before = validate(previous);
  if (now.repo.toLowerCase() !== before.repo.toLowerCase() || now.tag !== before.tag ||
      now.id !== before.id || now.published_at !== before.published_at)
    fail('Use the same release. If the latest has changed, paste the original release link.');
  if (Date.parse(now.checked_at) <= Date.parse(before.checked_at))
    fail('Choose a snapshot checked before this one.');
  const prior = new Map(before.assets.map(a => [a.id,a]));
  const changed = 'The file list or identities changed. Start a new snapshot.';
  if (now.assets.length !== prior.size) fail(changed);
  return now.assets.map(a => {
    const b = prior.get(a.id);
    if (!b || b.name !== a.name || b.size !== a.size || b.digest !== a.digest) fail(changed);
    if (a.requests < b.requests) fail('A counter fell. Check for a stale response before comparing.');
    return {...a, requests:a.requests-b.requests, tests:0, earlierTests:b.tests};
  });
}

export function parseCount(text,limit) {
  if (typeof text !== 'string' || !/^\d{1,16}$/.test(text) || !nonnegative(limit) || Number(text) > limit)
    return null;
  return Number(text);
}

export function analyse(rows,checks) {
  if (!Array.isArray(rows) || !rows.length || !Array.isArray(checks) || rows.length !== checks.length)
    fail('Provide test downloads for each file.');
  let requests = 0, tests = 0;
  const left = rows.map((row,i) => {
    if (!nonnegative(row.requests) || !nonnegative(checks[i]) || checks[i] > row.requests)
      fail('Test counts must be whole numbers within the reported total.');
    requests += row.requests;
    tests += checks[i];
    if (!nonnegative(requests)) fail('Release totals are too large to count exactly.');
    return row.requests-checks[i];
  });
  const unknown = requests - tests;
  const limit = rows.length === 1 ? 0 : Math.min(...left);
  return {requests,tests,unknown,left,limit};
}

export function save(current,previous,checks) {
  const rows = difference(current,previous);
  analyse(rows,checks);
  return validate({...current,assets:current.assets.map((a,i) => ({
    ...a, tests:(rows[i].earlierTests ?? 0) + checks[i]
  }))});
}
