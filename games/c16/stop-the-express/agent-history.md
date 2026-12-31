# Stop The Express — agent history

11 November 2026. The contributor chose Silver, authorized web research,
fork/branch delivery, a pull request and retrospective issues, and named
GPT-6.1 Sol Extra High. The run uses gpt-6.1-sol and one analysis agent;
the independent comment sample is the kit's later checker step. Attribution
was proved with an unreachable detached test commit as
`jankfoundry <jankfoundry@users.noreply.github.com>`.

The fresh clone is based on main at 6a08c615, kit 0.0.333. GitHub's existing
fork redirects to `jankfoundry/loderunner-ge`; the dry-run push there
succeeded. Local tool binaries/source were copied from another checkout
into this clone's ignored tools folder. Ports 7501 and 3011 belonged to
other projects, so the game uses 7504 and 3039. The temporary C16 test
server used 7503 and was stopped after its checks.

The supplied file is the 64 KB 2021 Plus/4 conversion. The first model
started for the platform check was a C16; all 46 checks passed there and
then on the Plus/4. Every external screenshot request was refused with
HTTP 465, including HTTP and alternate-host attempts. The web tool could
read the catalogue and converter's comments. Own screenshots were taken
instead; the unavailable external images are a research limitation.

The initial guess that $F2CC was the unpacker's final destination was
wrong: it decoded as data. A short 100-frame limit also expired before
the unpacker reached its completion loop. Tracing the title handler
showed its write to $01B4-$01B5 and its exit to $1E00. Rebuilt the entry
snapshot at that actual instruction, with a 1,000-frame unpacking limit.
The local trial scripts and mislabeled intermediate snapshots in work
are scratch, not evidence; orientation.md names the final recipe.

An I key trial did not open an instruction page. This version's control
instructions are a long scrolling string at $4F29-$509B. Its own legend
uses J/L and I/O/P, unlike the Spectrum manual. The sweep's filtered
output missed that long string, so the all-runs sweep and its actual
consumer at $4EB6 were checked.

## Independent check and page validation

The listing stayed frozen while gpt-6-astra checked all 80 seed-20261111
comments. It found seven detail errors, all upheld against native code.
The fixes cover the ground-pattern endpoint, ladder width, clipping
exception, enemy reset boundary, working-screen gap cells, collision
early returns/practice/attract exceptions, and the engine approach's
retained flags and sound parameter. Related ground comments were corrected
together. The measured draft error rate is 8.8%; a later full audit is
recommended, and was not performed in this Silver run.

The minisite has How it works, Discoveries, Levels, and Graphics pages.
It reconstructs a native play frame with zero different pixels and
provides the complete TED title tune and nine sound previews. The full
30,272-write native music sequence matches a cyclic rotation of the
listing-driven routine's output; TED register read-back bits mattered in
that comparison. The player uses the actual timed native capture.

The graphics model matches twelve live glyph/colour hashes and nine
loader cases with sentinel-filled destinations. The shape decoder matches
4,352 native cases; the ground shift matches 789 input rows. Tests of
rounds 1-255 found an additional byte-addition overflow at round 252,
which was corrected in the canonical annotation and explained on Levels.
A complete JavaScript Play port was not attempted.

The first two site-build invocations briefly overlapped and the older
process lost an About file during the second build's clean. The second
full build completed successfully. Later builds are sequential. Desktop
and 390-pixel browser checks exercised all authored tabs, Source, About,
the music and effects, every design/stage/family selector, and forced
discovery examples without page errors or horizontal overflow.

The kit now honours ram_kb=64 for a Plus/4 footprint while preserving
existing C16 spans. Its standard code-map exporter still omits high RAM;
maintainer request #874 asks for fetch-source tracking before that default
is changed. Browser state stayed under this clone's tools/chromium.

## Final copy pass

Committed the complete draft as 21f26df1 after all four required checks.
Then rewrote every authored page for a reader of fifteen, explained
character codes, bytes, flags, hexadecimal addresses, and the sound
hardware, and compared the diff against the draft. The pass preserves
every numeric/address evidence token in the article text. All four pages
retain the same tested decoder block. Copy remains agent-draft; Silver
is the completed unattended tier, pending human curation for Gold.

## Requested full audit

On the contributor's request, froze all 439 comments at listing hash
2c92f5a2df278f375925edea07ea305b7a5195ec187dd8b52d2bd8556fd62982.
Three fresh gpt-6-astra checkers worked one at a time over ranges
0000-35F3 (138), 35F4-544E (102), and 544F-FFFF (199). They found
14, 18, and 6 detail errors respectively. All 38 were upheld. Applied
38 comments and four label changes through the live disassembler, then
exported symbols and regenerated the listing. No program byte changed.

Propagated sound ownership, collision states, record-overrun bounds, and
optional-table uncertainty into the authored pages and facts. The caution
sign's decoder was correct but its selector omitted the caller's $80
offset; fixed that selection and added a native-caller regression check.
The audit also exposed an interior-initializer overrun at rounds 0/255.
Live emulator probes reproduced all three forced initializer cases,
including the untouched $24FE/$24FF bytes. The post-audit sample follows
after all corrections; no auditor will check that sample.

The fresh post-audit gpt-6-astra checker assessed seed 2026111101:
60 written and 20 generated comments out of the 439-comment population.
All 80 were right, without doubtful or unverifiable verdicts. The rate
is 0%, Wilson 95% interval 0%-4.6%, within the kit's mark. Its exact
text/hash validation passed and every listed byte matched the snapshot.
The full audit is complete; copy remains agent-draft and tier Silver.

The visual comparison caught a reused browser context showing an earlier
build. Repeated the complete desktop/mobile checks in a fresh context
with service workers blocked, asserted the Source audit badge, and
captured the corrected caution sign. Both viewport runs passed without
page errors or horizontal overflow.

A final pass measured the sound-model notes for the title and all nine
effect previews. The lowest reported pitch is about 108.24 Hz, so removed
the article's unsupported sub-100-Hz speaker sentence. Clarified that
the effect previews advance once per PAL frame (about 20 ms).

## Human curation begins

jankfoundry found the moving figure cramped into the top-left corner of
its oversized canvas. Centred each individual pose by its visible pixels
in a smaller frame, retaining the same integer pixel scale and expanding
the frame when needed for padding. The world views retain their full
screen coordinates. A browser comparison checked all 1,464 combinations:
444 individual views and 1,020 world views preserve their visible pixels
exactly; every nonblank individual view is centred with at least 16 pixels
of padding. Seven raw font/pose combinations are blank in both versions.
The first human edit pass marks Silver as claimed by jankfoundry; copy
remains agent-draft and the remaining sections await curation.

## 29 December 2026: the Sound tab

The music and sound sections moved from `index.html` to a `sound.html` of
their own, with the text and the players unchanged. Links to the old
addresses are redirected in `game.json`.
