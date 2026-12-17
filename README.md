# Release Downloads for Orca

How many GitHub downloads are still unexplained after removing your own checks? Paste a public release response, enter your test counts and get a Markdown table. Save a snapshot to see what changes next time.

**[Open the public web version](https://sabre-coder.github.io/buck/)** · [Offline panel](https://github.com/sabre-coder/release-downloads/releases/tag/v1.0.0) · [Example report](report-example.md)

![A release with five requests. Two were tests. Three remain unexplained across three files.](cover.png)

## Try the recorded example

The panel starts with [Fixture Sheet 1.0.0](https://github.com/sabre-coder/fixture-sheet/releases/tag/v1.0.0).

| File | Reported | Known tests | Left |
| --- | ---: | ---: | ---: |
| Fixture-Sheet.html | 2 | 1 | 1 |
| schedule.pdf | 2 | 1 | 1 |
| SHA256SUMS | 1 | 0 | 1 |

One request per file could explain the entire remainder. A real person could download that set too. Set **Assumed complete sets** to zero to see the alternative. Select **Change** and only a single later checksum request remains. [See the comparison](comparison.png).

## Open the panel

The plugin targets Orca 1.4.291 or later. Review the code and permissions first. Use the [Orca CLI](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md) to request the tagged version.

```sh
orca plugin install sabre-coder/release-downloads@v1.0.0
```

Review Orca’s prompt before enabling the plugin. Then look for **Release Downloads** in the sidebar. From a trusted local copy the CLI also supports `orca plugin validate .` and `orca plugin dev load .`.

For a standalone check, save [panel.html](https://github.com/sabre-coder/release-downloads/releases/download/v1.0.0/panel.html) and open it in a current browser. It works offline. The [separate browser tool](https://sabre-coder.github.io/buck/) can fetch public metadata directly.

## Check a release

1. Choose **Check a release**. Use **Where do I find the JSON?** to turn a release URL into an API address. Copy it into your browser. Only use public releases, with no tokens or private information.
2. Paste the [release JSON](https://docs.github.com/en/rest/releases/releases#get-a-release-by-tag-name) into **Latest**. Leave **Earlier** empty for a first check. Up to 100 uploaded assets and 1 MiB per document.
3. Choose **Review downloads**. Enter your own checks beside each file. Wait if GitHub hasn't counted them yet. Never subtract checks twice.
4. Use **Markdown** for the report and **Snapshot JSON** for the next comparison. Press **Select all**, then Ctrl+C or ⌘C. Keep the snapshot somewhere safe before closing the panel.
5. Next time paste the snapshot into **Earlier** and a fresh response into **Latest**. Enter only your checks since that snapshot. A second saved snapshot carries its previous counts forward.

The two observations must refer to the same release and files. If a file changed, disappeared or has a lower counter, check the source and take a new baseline. Generated source archives have no counters here. Raw responses take the time of import. Cached data can be older.

## Privacy and limits

The single HTML document has no worker, remote dependencies, network calls, filesystem access, analytics or persistent storage. It asks for no host capabilities. It holds the current view in memory. **Clear my release** returns to the example. Orca can keep a hidden tab alive or close it at any time. Copy the output before leaving.

The report includes the public repository, tag, dates and filenames. A snapshot also contains file and release IDs, sizes, SHA-256 digests when available, counts and tests. Check those details before sharing. Neither the report nor the snapshot includes the release description, uploader profile or comments. Counters cannot show individual people, installations, purchases or bot identities.

## Verify the build

Use Node 22 with no package installation. The HTML includes the readable [source](src/). Rebuild with `node build.mjs`, then run

```sh
node build.mjs --check
node --test test/*.test.mjs
```

The example report uses a second observation from [Card Table](src/sample.mjs). The comparison logic comes from [Buck’s release checker](https://github.com/sabre-coder/buck/tree/2173341e536fadfd5e632f259bb01b3a7abc6e29). The [test suite](test/) checks the sample numbers, import limits, unsafe inputs, table formatting, local build and requested permissions. Tested in Chrome as a file and an isolated HTML frame. Native Orca installation and operation have not been verified.

[MIT licence](LICENSE). Independent project by sabre-coder, built with AI assistance. All features are free. [Optional support](https://github.com/sabre-coder/buck#support) funds the underlying free checker.
