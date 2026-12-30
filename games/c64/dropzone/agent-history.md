# Dropzone — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Batch 60: the contributor's manual and ADM note (28 December 2026)

The contributor fetched Lemon64's manual transcription manually after the
site had refused automated access, pasted it into the session, and noted
that ADM are Archer D. MacLean's initials and were probably put in the
prefilled high-score table by the programmer rather than the cracker. The
Lemon64 text became the primary manual source; the Atari booklet already
read remains a comparison only. The startup loop at `$0831` does write the
ADM name tables, but the image cannot prove who chose those initials, so
the docs keep the contributor's attribution as probable rather than fact.

A paired pause probe (`work/resume_probe.py`) loaded `play-round1.vsf` for
each case, paused with F1, applied one input, and compared screenshots one
second apart. A, SPACE, F1 and joystick left resumed; joystick fire alone
stayed frozen like the no-input paused control. The running control changed
247 pixels and the paused control zero. `$40` advanced during the paused
control, so an early idea of using that counter as the pause signal was
discarded. This settled the tested C64 inputs, not every key.

Three score probes (`work/score_probe.py`) stopped at `$38E9` and `$3963`
from the same snapshot and logged the award code, caller, stack, tile,
column state, life counter and BCD score on both sides of each call. Run 1
established the award sequences; runs 2 and 3 added object state. Of
particular use were run 2 event 9 (Android glyph `$5D`, 220→270), run 3
event 1 (Planter glyph `$2C`, 0→150), run 3 events 3-4 (Nemesite glyph
`$96`, 160→260→410), and the repeated code-8 calls that added 10 while
`$B8B4` stepped 2→1→0. `work/match_title_glyphs.py` compares two-bit tile
pixels with the title icons under every colour permutation and a horizontal
flip: `$5D` matches Android exactly, `$2C` is 4/64 from Planter, and `$96`
is 4/64 from Nemesite. This supports the title screen's Planter 150 and
Nemesite 250 against the manual's 250/150 for those observed events. Other
animation frames and the zero-award type-`$0A` path were not identified and
remain open; no whole-scoring-table claim was made.

Batch 60 rewrote the ADM, state-3, score-table and type-6 comments, added
the missing score-routine comment and named the routine `add_score_award`.
The feature table, facts, TODO, source links and accuracy ledger were
updated with the same evidence and limits.
No new sample was drawn, so the last measured error rate remains the
26-of-60 sample from seed 20261228; these corrections are not presented as
a new measurement.

One tool false negative is worth keeping: `kit/cpu/opcodes.py --refs`
parses its address as hexadecimal, unlike the decimal addresses accepted by
the r2000 CLI. Passing decimal 14696 made it search for `$14696` and report
no references to the score table; rerunning with `--refs '$3968'` found the
actual readers.

## Resumed audit, apply and coverage (29 December 2026)

The contributor asked for the interrupted run to resume with the Discord
claim held as Teme. The exact session model supplied for this resumed work
is `Mistral 5 Flash (Preview)[max]`; `models.py is-proven` rejects that ID,
so the contributor was warned and `tier` remains `bronze` pending the
maintainer check. The full minisite is still being built; this is not a
cut-down Bronze deliverable.

All ten saved audit ranges were already complete and adjudicated, so no
checker was respawned and no audit packet was redone. The 647 original
comments produced 394 approved comment fixes, 201 label renames and two
additional labels (`$9CC4` and `$A732`). The apply manifest recorded 602
base calls, eight dependent comment updates and three structural calls,
with no preflight collisions or duplicate comments. The structural calls
typed `$9CC4-$9CFB`, `$A6C0-$A6FF` and `$A732-$A755` as bytes; adjacent
byte blocks were allowed to merge. The apply reported 3/3, 602/602 and
8/8 calls respectively. Post-apply comparison found 2,104/2,104 expected
symbols and 649/649 expected comments, with zero label or comment
differences. Four dependent updates replaced earlier approved text and
four were new, giving 398 unique changed comment addresses.

`symbols_export.py` and `listing.py` then rebuilt the canonical files from
`work/play-round1.vsf` with `work/entry.vsf` as the entry snapshot. The
export reported 151 blocks, 2,104 symbols (622 user), 649 comments and 396
existing comments with different text; the two new comments account for
the other two changed addresses. The listing has 12,095 records and 9,088
instructions. `coverage.py --live` measured 43,466 tracked bytes, all
explained: code 21,147/21,147, data 22,319/22,319, bare 0, with an empty
work queue. The denominator increase from the earlier note is 36 bytes;
the measured value, not an estimate, is authoritative.

The reference prose was reconciled to the same evidence. In particular,
`$42C1-$42FF` is title-font data, the sprite stream is `$9CC4-$9CFB` from
`$8C32-$8C69` in eight seven-byte chunks, and the second-stage copy is
`$A6A3-$A73E` to `$0334-$03CF` (156 bytes), not `$A6A2` to `$0333`. The
HoF copy evidence is limited to the 31-call `$828B` caller: 1,240 stores,
20 blocks, 62 writes per block, with offsets `$1F`/`$3F` stale; the
separate `$8E50` caller remains open. The code sorts nine HoF entries and
draws eight. Unknown consumers at `$A7F0-$A890` and `$A899-$A909` were
left unknown rather than reclassified as graphics.

Several negative or incomplete instruments were rejected during the
audit. Zero-reader traces from the kit's incomplete snapshot harness did
not exercise the expected events; real VICE probes replaced them. Byte
pairs that happened to equal a pointer were not accepted as pointer
reads. Entry/play inequality at a reused destination did not disprove a
startup copy. Probe results with omitted write trackers were discarded,
as was the artificial panel case with Y=`$1B`; the final panel probe
exhaustively covered all 256 `$F47F` inputs. Checker replacement prose was
adjudicated rather than applied wholesale, including the HoF count,
sprite-X sentinel, jump-table tail padding and panel +3 code sequences.

The first sample remains the dated seed-`20261228` measurement of 26/60
wrong. The full audit above is a separate step, not a new sample.

## Post-audit sample and correction pass (29 December 2026)

Seed `20261229` drew 60 comments from the corrected 649-comment population
before any drawn text changed. A new read-only checker wrote none of the
material and returned 50 right, 8 wrong-detail, 1 wrong and 1 unverifiable
verdicts. Its own session model was `unknown`; no ID was inferred from the
lead's session or from old files. The lead independently checked the frozen
order, exact texts and listing hash, then read every negative finding against
the code. All nine wrong/wrong-detail findings held: **9/60 wrong (15.0%,
Wilson 8.1–26.1%)**, over the 2-in-60 mark. Two right verdicts were also
spot-checked against the saved jump-table and HoF probes.

The corrections were not limited to the nine drawn addresses. The lead found
the same beliefs in the scratch-access template, all eight sliding
bar-pointer comments, three sprite-source records and three banner-origin
comments. One preflight stopped before sending anything because `$0042`
still named the old bar-pointer label; after that dependent reference was
included, preflight passed with no collisions, duplicate comments or stale
label mentions. The single apply made 47/47 calls: 35 comment updates and 12
label renames. Live comparison then found zero symbol or comment differences,
and export/rebuild retained 649 comments, 2,104 symbols (632 user), 12,095
records and 9,088 instructions. Coverage remained 43,466/43,466 with bare 0.

Notable corrections include indexed-indirect versus indirect-indexed
terminology, the `$1A7A` routine attribution, the `$2B09` branch rather than
literal fall-through, the omitted `$0D2E` caller, zero-page `$43` versus an
immediate, caller-derived scratch reads/clears, the sliding bar window, and
`$94A2` as column-write data rather than flags. The unverifiable banner-origin
claim was not counted as wrong, but its unsupported attribution was qualified
in the listing and prose. The over-mark result requires another fresh full
audit and a later independent sample; those are new measurements, not a
relabeling of this one as a pass.

## Round-two audit and fresh sample (29 December 2026)

All ten round-two ranges were already adjudicated when this pass began, so
no checker or packet was redone. The 120 approved findings went through a
cross-range preflight rather than straight to the disassembler. Ten stale
label references needed dependent review. Most were renames; `$0EE7` had to
say that the loop clears `$5680-$573F` through the base at `$567F`, not that
it erases the base itself, and `$3EF8` had to call `$00-$27` an observed
probe range rather than a proven active-use bound. Final preflight parsed
183 base calls and ten dependent comments with no parser problems, label
collisions, duplicate comments or stale mentions.

The single apply reported 183/183 base calls and 10/10 dependent calls.
Read-back verified all 63 label changes and 109 unique comment-text changes,
with all 151 blocks unchanged. Nine automatic symbols became user symbols
when named. The first comparison script incorrectly treated those nine
kind promotions as failures; the corrected comparison recorded them
explicitly and did not reapply anything. A later export check also had to
normalize the canonical lowercase `user`/`auto` kinds against the live API's
`User`/`Auto` capitalization. Export/rebuild produced listing SHA-256
`2f0cc8d405d1ac16331bd03161e10ab96f4d948c73606bdbac4ee2474e0b654c`.
Canonical and live coverage both remained 43,466/43,466, with bare 0.

Seed `20261230` then drew 60 comments from that listing and went to a new
independent checker, `sample20261230a`, who had written or audited none of
the material. The checker returned 57 right, two wrong-detail (`$0048` and
`$817F`) and one unverifiable (`$0831`), with model ID `unknown`. The lead
validated the exact draw order and texts. Both negative findings held:
`$0048` omitted the indexed save/restore path, and `$817F` omitted `$0C4C`
through `$A9DB`. The checker's `$0048` evidence itself cited the wrong
restore instruction: the actual even-Y path reads at `$0DBE` and restores at
`$0DE4` with Y=`$06`, not `$0DEA`. Right verdicts at `$9CC4` and `$AB80`
were independently spot-checked against the snapshots and saved HoF probe.
`sample.py count` reported **2/60 wrong (3.3%, Wilson 0.9–11.4%)**, within
the mark after the full audit.

The post-sample correction pass changed three comments in 3/3 calls: the
two held findings and the unverifiable ADM attribution. The contributor had
identified ADM as Archer D. MacLean's initials. At the contributor's request,
Wikipedia's Archer Maclean article was checked and gives **Archer Donald
Maclean**, corroborating the initials. That external biography does not
prove who entered the defaults, so the new wording names the sources and
leaves that question open instead of repeating the earlier programmer-versus-
cracker speculation. Final listing SHA-256 is
`121df29fae78c9742cbfc67f25e9b6d97cf0ddfc9d4c1c55c9deeb973d796b78`.
The immediate post-sample export had hash
`d207e0878074430cdfd462d03682edcea198376c3e8d73f4f2ff3540a1de7a3e`;
synchronizing the corrected coverage-region label prose in `game.json`
required one further export and produced the final hash above.
Export/live/listing comparisons found no differences and coverage remained
100%. No over-mark redraw was needed. The 15:00 Helsinki hold was cancelled
at 11:00:52 UTC because the audit/sample cycle had finished; the Discord
claim remains active pending the contributor's explicit approval after a
push and pull request.

For the minisite, `frame.py compare` and `trim` were run on the saved play
and HoF captures. The trimmed HoF frame matches all 104,448 pixels. The
trimmed play frame matches 104,328, with 120 differences; its capture records
229 RAM bytes changing during the frame, so the page must keep that caveat.
The trimmed excerpts contain 3,931 and 2,989 RAM bytes respectively and no
character ROM. `compare` exits nonzero on any mismatch, which stopped the
first chained command before the HoF comparison and trimming; those steps
were then run separately. `work/minisite-plan.md` now records every lead and
its outcome, and `work/minisite-research.md` records the maker interview and
source limits. The reported Zzap!64 95% review remains unpublished because
secondary sources disagree and the scan could not be obtained.

## Minisite implementation and checks (29 December 2026)

The full four-tab minisite was implemented rather than cut down to Bronze:
Overview, How it works, Discoveries and Graphics, followed by the generated
Source code and About tabs. The Overview names the maker and links the
primary interview, manual and secondary biographical source; it publishes
no unverified review score. How it works opens with recorded score events
and a tested BCD sandbox, then the split frames, controls, shared work
bytes, screen construction, sound paths and stored ranks. Discoveries has
six evidenced sections. Graphics opens with the shape inventory and follows
with sprite construction, title icons, the panel and frame construction.

**Levels decision:** no `levels.html` is published. Live play verified one
continuously scrolling arena, and the analysis has not established any
separately drawable wave maps. This is not a claim that all waves are
identical: terrain assignment, wave generation, scrolling and the ending
reward remain open in `TODO.md`. The reason is stated on How it works and
here, rather than silently omitting the tab or inventing a generator.
Sound likewise stays on How it works because no stored tune has been
identified and no verified recordings exist; the wiki's “no music” claim
remains open.

The first shape viewer distinguished seven distinct play-frame slots, nine
HoF-frame shapes, all 64 bank-1 storage slots, four tracked bank-2 slots,
and complete 256-glyph sets; the independent review later required the
bounded two-bank inventory described below. Gaps are drawn as gaps, not zeroes, and
representative colours are labelled. The title-icon widget embeds the
play snapshot's eight source bytes at `$88BD-$88C4` because the listing
marks that stretch as a gap. No full snapshot, character ROM or program
image is embedded.

At that stage `test_mechanics.js` passed 32,655 assertions (the review
repairs later raised the final total recorded below): every score selector plus
boundaries and 500 random cases; all 32 sprite sequence entries on both
paths; all 256 title frames on both paths (512 cases, 2,304 writes); all
256 panel inputs (21,504 stores); and frame/data integrity. The first
sprite test incorrectly used `Y=chunk*2`; the actual 32-entry sequence
repeats and reorders the eight chunks, so the corrected test derives each
sequence entry's pointer. The first title test also had to set `$40` and
`$B908` in the original's memory. These were test-setup errors, not reasons
to weaken the comparisons.

`site-browser.js` then passed on desktop and a 390×844 touch context in
Google Chrome for Testing 160.0.8195.19 with Playwright Core 1.66.0 and no
console errors. It measured 0/6,351 pause-image differences and 120/0
rebuilt-frame differences. The first browser frame check compared raw RGB
and reported 9,218 differences; `frame.py compare` instead maps VICE's RGB
colours to colour indices by majority and excludes documented grey-dot and
mid-line windows. The page and test now use that same rule. Browser clicks
also caught three missing local `$` helpers (shared-byte roles, ranks and
life-loss events); all inline blocks were audited and the repaired pages
passed again. Existing local Playwright Core 1.66.0 and Chrome for Testing
were used with profiles and temporary state contained under `tools/`; no
browser download was needed.

## Independent reader review and settlement (29 December 2026)

One independent `75-review` reader, whose session named no model so its ID
is recorded as `unknown`, read the notes and built Overview, How it works,
Discoveries, Graphics, Source and About on desktop and phone. It reported
17 weaknesses and 14 findings missing from the lead register. No second
reviewer was spawned. The report is `work/reports/reader-review.md`; every
item has a one-line outcome in
`work/reports/reader-review-settlement.md`, and the added leads and their
authored/Source/TODO-only decisions joined `work/minisite-plan.md`.

The repairs removed the unsupported Zzap!64 score/medal/HTTP narrative;
expanded the score explorer to all 256 X values with synthetic counter
carry results and clean Reset feedback; added title/world glyph pairs;
published all seven real resume-image pairs and the exact baseline
controls; taught the measured play/HoF raster bands; added linked
shared-byte role cards, the IRQ/vector diagram and bounded memory notes;
showed actual HoF source/destination bytes and title-construction writes;
four sound-copy flows and `$B909` paths; static ranks with verified state
0/3/4 flow; the observed-exception pause label; bounded two-bank shape
inventories and copy provenance; all 15 affected panel glyphs; exact build
identity and scoped About coverage; and the normal-play HoF route, Y=`$52`,
banner encoding and grouped open manual/wiki claims.

Some suggestions were deliberately narrowed. The 768-byte bank-1
`$5680-$597F` listing gap was not filled with zeroes, guesses or embedded
scratch: the page limits its inventory to tracked positions and summarizes
the separate 4,096-write depacker trace. Shared-byte cards link to existing
demonstrations but do not invent per-role live values. Detailed wrapped /
column maps, the save/restore asymmetry, star cells and other facts without
an established reader consequence remain Source-only. No tune, effect,
wave generator, ending, rank threshold, banner author or clean-original
difference was guessed. No Levels, Play, cheat or sound button was added
without the required evidence.

The registered alternative HoF setup was actually executed rather than
left as a plan. `work/hof_setup_probe.js` and
`work/hof-setup-probe-result.json` record that from `$8259`, initial
`$B904=$11`/`$B905=$00` becomes `$10`/`$78`; calls at (X,Y)=(`$00,$00`)
and (`$10,$01`) make 80 stores, with source offsets `$00/$10/$20/$30` and
destination offsets `$00/$01/$20/$21` in every block. The measured
`$B904=$B905=1` setup remains 31 calls/1,240 stores, leaving `$1F/$3F`.
The separate X=Y=`$F0` bar-stream carry case is shown separately, and
`$8E50` remains unmeasured.

Visual settlement caught two defects that selector checks had not. The
first panel crop at `x=48,y=251` showed mostly black pixels. A temporary
instrumented copy of the renderer traced the recorded VIC fetches:
`$BB48`/`$BB70`/`$BB98` start at raster lines 223/231/239 (output
y=207/215/223), with `$D016=$13` and X scroll 3. The corrected crop is
`reference/frame-play.png` at `x=83,y=207`, 224×24; HTML guides leave the
canvas unchanged and the browser test compares all 5,376 pixels exactly.
The repository renderer was not edited for this trace.

The title row also needed a rendering correction. The 40 codes at `$F140`
are `$28-$4F`, but they are eight-pixel slices of one continuous 320-pixel
bitmap, not 40 ordinary letter codes. The first substitution-table reading
was rejected. Direct comparison established high-resolution white-on-black,
not multicolour: the glyph bits match `reference/title.png` at `x=32,y=97`
in all 2,560 pixels. Graphics now shows the reconstruction beside the
recorded crop, and the How-it-works transpose previews use the same
high-resolution renderer. Slice 0 is legitimately blank; slice 1 is the
nonblank demonstration.

Tall Playwright element captures also painted the sticky navigation through
their middle. The test hides navigation only during those captures and
restores it afterwards; this is screenshot hygiene, not a page change. The
browser suite gained exact crop oracles and an About check for build
identity, credits, coverage scope, region ledger and open questions.
Final `test_mechanics.js` passed 35,641 assertions. Final `site-browser.js`
passed six groups—Overview, How it works, Discoveries, Graphics, About and
phone—in Chrome for Testing 160.0.8195.19 / Playwright Core 1.66.0, with
all five pages at 390 px and no console errors. The final Overview, score,
frame, construction, pause, shapes, panel, font/title, phone and About
captures were visually inspected. `build.py --addresses` then attributed the
Source-link warning: after one stale `$B8DA` link had disappeared with the
Source-only wording cleanup, the build reported 1,230 of 14,785 links with no
record. Dropzone accounted for 21, all in listing gaps or excluded runtime
regions. Marking those static values `data-nolink` reduced the repo-wide total
to 1,209 of 14,764 and left zero Dropzone entries; the remaining warnings are
in other games. The review is settled; `tier` remains `bronze` because the
lead model is unproven, and repository-wide checks and publication remain
separate final-run steps.

## Current-main rebase and shared-rule reconciliation (29 December 2026)

Before rebasing, the required chain passed `check_listing.py` (850 listings)
and `test_kit.py --changed` with 64 passed, one skipped and zero failed; the
skip was Spectrum media because SkoolKit is not installed locally. At 15:03
Europe/Helsinki, `origin/main` had advanced from `22e328ad` to `6cded95b` in
13 commits, including shared kit, build, C64 and site files. The 11 existing
Dropzone commits rebased onto that commit without a conflict, and the stashed
uncommitted minisite work restored without a conflict. The rebased HEAD was
`134cf92f`; the pre-rebase branch and stash were retained until the restore
was checked. No game file was changed by the rebase itself.

Current `main` is kit 0.0.423, and `game.json` now names that version for the
final build. Its Sound-tab rule applies at every tier above Bronze. This run's
record is explicitly `bronze`, so no `sound.html` was fabricated and the game
is not claimed to be silent; TODO names verified Sound-tab players as work to
resolve before Silver or with a maintainer. The shared `load-late` rule was
applicable now: asynchronous readouts gained hidden failure text, and the
browser suite gained an aborted-`listing.json` case that checks the shared
failure hook and visible fallback. The first test incorrectly expected the
play-shape viewer to fail; the request log proved the abort fired while those
shapes correctly rendered from independent embedded excerpts. The final test
targets the panel font, which really does need the fetched listing, and checks
the persistent panel-code fallback.

The same update added `60-verify` checks for every route into the ending and
for simultaneous opposite directions. Those rules reached this run after the
contributor's 15:00 hold. No post-hold emulator audit or new sample was
started. `facts.md`, `features.md` and TODO record both cases as unmeasured
unknowns, not negative results, and TODO names the work remaining for Silver.
Post-rebase `test_mechanics.js` passed 35,641 assertions and `site-browser.js`
passed all seven groups. The current build has zero Dropzone address warnings;
its repo-wide total is 1,209 of 14,769 links, five more links than the old base
in other games. Post-rebase `check_listing.py` passed all 850 listings, and
`test_kit.py --changed` reported 64 passed, one skipped and zero failed across
65 affected tests; the skip was Spectrum media because SkoolKit is not
installed locally.

## Graphics quality pass and second reader review (30 December 2026)

A fresh branch, `game/c64/dropzone-graphics`, was based on `6851cfb3`.
The merged `game/c64/dropzone` branch was not reused. The contributor's
Graphics critique asked for player-facing art rather than evidence-gathering
widgets, and supplied a Zzap!64 PDF as secondary inspiration. The exact lead
model for this pass is `Mistral 5 Flash (Preview)`, which is not proven; the
record remains `bronze` and `agent-draft`.

The challenge that the hero shot the man was tested rather than inferred from
the artwork. `work/graphics-pickup-stopped/result.json` pauses before loading
and asserts PC=`$1D88`. No input, FIRE and UP|FIRE take the recorded
type-`$0A` pickup branch, clear the object entries and reach `$1DCD`; the
branch is a pickup, not a shot. Delivery was reproduced only on UP|FIRE:
OUT/IN changes [5,1]→[4,1] between `$9F0A` and `$9F0D`, with `$B8F2`=0 at
both endpoints. The window does not show when that flag cleared. All 16
released-input frames retain `$B8EC`=1, `$B8F2`=1 and OUT/IN=[5,0], so they
do not test delivery. No delivery claim was made for the untested paths, and
the stale panel digits in `delivery-pair.png` were not used as counter proof.

The glyph comparison was also recomputed in expanded-pixel units. The older
`work/match_title_glyphs.py` counted 32 two-bit cells while calling them 64
pixels; it is not evidence for the published values. The current comparison
expands each cell to two horizontal pixels and tries 24 colour permutations
plus a horizontal flip. Android is 0/64, Planter 8/64 with Nemesite next at
28/64, and Nemesite 8/64 with Planter and SPORE's second cell tied at 28/64.
Earlier history above retains the old numbers as history; `facts.md`, the
page data and both glyph-card renderers now state the current values and the
tie. Similarity is still not species identification.

PIL inspection of the recorded title opening found frames 80, 84, 88, 92 and
96 completely black (0 nonblack pixels, one colour), followed by frame 100's
first thin logo line (720 nonblack pixels, three colours, bbox
`(34,42,348,45)`). The player retains all 86 samples and labels that 400 ms
black opening instead of dropping it. Browser assertions check the counts for
frames 80–124, including 698, 736, 1,010, 1,200, 1,252 and 1,486 nonblack
pixels at frames 104–124, and check frame 100's bbox and source-sheet cell.

The independent `75-review` reader wrote none of the pages and reported its
model as `unknown`. It could read files and images but was denied shell or
process execution and had no browser connector. Its report is therefore a
static/content review, not an independent browser pass; the PDF was not
available to it. Its 11 findings and the item-by-item settlement are in
`work/reports/reader-review-graphics-2026-12-30.md` and
`work/reports/reader-review-graphics-settlement.md`. Repairs made the pickup
verdict visible, labelled artwork provenance and the stopped-frame invariant,
connected terrain codes to their raster charsets, labelled the black opening,
corrected the nine-field/twelve-cell layout description, introduced the panel
crop before its test input, replaced the banner toggle with static evidence,
clarified both glyph-card renderers, and made the §08/§09 grids responsive.
The reviewer's separate sound-handler claim was rejected: authored and built
files both use `dz-sound-side` (authored lines 280, 833, 840 and 844), and the
browser operates that control. No sound-handler edit was made.

`test_mechanics.js` passed 35,861 assertions. Chromium 159.0.8154.112 snap,
Playwright Core 1.66.1 and Node.js v26.15.1 passed ten browser groups with no
console errors: Overview, How it works, Discoveries, Graphics galleries,
Graphics technical viewers, About, listing failure, recording failure, no
JavaScript and phone. Every Graphics section was scrolled into view in a
390 px touch context and checked with evidence collapsed and expanded. The
§08 grids compute to six desktop/three phone columns and §09 to 14/7. Tall
phone element captures cropped right-hand text even though live geometry
passed, so final phone evidence uses viewport captures. The capture helper
also hides sticky navigation without changing the page. `build.py --addresses`
reported zero Dropzone warnings and 1,209 of 15,015 warnings repo-wide, all in
other games. The emulator checklist passed 57/57 with none failed on 28 and
30 December, as recorded in `orientation.md`.

The exact first-commit tree then passed `check_binaries.py`, `check_docs.py`
and `check_listing.py` (871 listings). `test_kit.py --changed` reported 63
passed, one skipped and zero failed across 64 affected tests, with 1,305 left
to CI; the skip was Spectrum media because SkoolKit is not installed. The
final build produced 201 games. Temporary PR contact sheets were committed at
`b0a4bfb9ce36` for immutable before/after links and removed in the next
commit. The two new maintainer asks were filed as
[kit#1454](https://github.com/gamesexplained/gamesexplained/issues/1454) and
[kit#1455](https://github.com/gamesexplained/gamesexplained/issues/1455);
no older ask was refiled.

During pull-request assembly, the About diff showed that its Tools row pointed
readers to the settlement's gitignored `work/` path. The public metadata now
keeps the reviewer model and access limit but omits that unavailable local
path. Temporary About before/after viewport evidence is committed for an
immutable PR link and removed in the next commit; the full review and
settlement remain in the run records above.
