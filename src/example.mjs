// SPDX-License-Identifier: MIT
// Published release counters retrieved on 17 December 2026.
export const current = {
  "format": "buck-release-check/1",
  "repo": "sabre-coder/fixture-sheet",
  "tag": "v1.0.0",
  "id": 486182079,
  "published_at": "2026-12-17T10:21:00Z",
  "checked_at": "2026-12-17T10:38:35Z",
  "assets": [
    {
      "id": 895250274,
      "name": "Fixture-Sheet.html",
      "size": 58172,
      "digest": "sha256:db4a793b1fd6d8034ead35b4485768c338479007d0d19963228cc337465526cc",
      "requests": 2,
      "tests": 1
    },
    {
      "id": 895250273,
      "name": "schedule.pdf",
      "size": 371582,
      "digest": "sha256:9bd2a71a99c983b3930ddd8b8ab965344b06873a9be844982c50640683366cb8",
      "requests": 2,
      "tests": 1
    },
    {
      "id": 895250275,
      "name": "SHA256SUMS",
      "size": 164,
      "digest": "sha256:9b4d44640aaf164f967d25d799e7cbd06369a711d8b198749b3bcf74c533dfb1",
      "requests": 1,
      "tests": 0
    }
  ]
};

export const earlier = {
  ...current,
  checked_at:"2026-12-17T10:32:02Z",
  assets:current.assets.map(a=>({...a,requests:a.name==='SHA256SUMS'?0:a.requests}))
};
