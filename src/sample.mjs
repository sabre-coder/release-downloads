// SPDX-License-Identifier: MIT
// Saved counters from first-four.json and follow-up.json in sabre-coder/buck.
// File identities were checked against the same release on 17 December.
export const current = {
  "format": "buck-release-check/1",
  "repo": "sabre-coder/card-table-sounds",
  "tag": "v1.0.0",
  "id": 485758818,
  "published_at": "2026-12-17T02:47:04Z",
  "checked_at": "2026-12-17T03:12:27Z",
  "assets": [
    {
      "id": 893649365,
      "name": "card-table-wav.zip",
      "size": 2628087,
      "digest": "sha256:f2ebe757c29a9065fa6719bc7e4acd1740bc259c0dd3685d757034f50a649b56",
      "requests": 2,
      "tests": 1
    },
    {
      "id": 893649363,
      "name": "Card-Table.html",
      "size": 5053124,
      "digest": "sha256:f6ce5e4866d1f01a64dbc1cf48b306dd3f0c228a95f057c55c6980d8e71f72c0",
      "requests": 2,
      "tests": 1
    },
    {
      "id": 893649361,
      "name": "SHA256SUMS",
      "size": 167,
      "digest": "sha256:cccf6aef1bd806e5348648d36ea8478b12efc766ccc2f0abc7c1f325f862128e",
      "requests": 1,
      "tests": 0
    }
  ]
};

export const earlier = {
  ...current, checked_at:"2026-12-17T03:01:18Z",
  assets:current.assets.map((asset,i) => ({...asset,requests:[1,1,0][i]}))
};
