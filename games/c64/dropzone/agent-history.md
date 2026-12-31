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

## Graphics follow-up and third reader review (30 December 2026)

A fresh branch, `game/c64/dropzone-graphics-followup`, was based on
`79421780`; neither merged Graphics branch was reused. The Discord claim was
reclaimed first as Teme and remains held until the contributor explicitly
approves release. The established lead model is `Mistral 5 Flash (Preview)`,
which is unproven, so tier remains `bronze` and copy `agent-draft`.

The contributor's twelve Graphics comments were mapped to an eight-section
page. The hero, MAN and reserve-life artwork lead; nine title entries are
pictures with names and printed values; four selected MAN stills replace the
old rescue player; terrain is four tile sheets; the title has an on-demand
build-up; the exact bottom strip introduces status and minimap; font evidence
and shared-screen construction follow. The leaked-prompt sentence, prominent
proof aside, unidentified-creature section, pickup-cell family, old shape and
sprite-construction widgets, even-valued title-frame control, “this run” and
vague “different times” wording were removed. Static galleries and the MAN
sequence work without JavaScript; only the title film needs it and does not
autoplay.

The contributor clarified that carried MAN stays underneath the hero. The
published sequence therefore uses an earlier wide view, contact at `$1D88`,
and stopped-reload frames 2 and 9 with every input released. It does not
claim a continuous approach, playback order/rate or delivery. Full source and
crop SHA-256 hashes and crop rectangles are in
`work/graphics-followup/sequence-evidence.json`; mechanics checks the actual
committed PNG hashes. `clean-01.png` equals sequential frame 2 and
`clean-08.png` equals sequential frame 9, each with zero differing pixels;
their filenames are not frame numbers. At raster line 40 in both clean
captures only hardware sprite 4 is enabled (`$D015=$10`), X=170, Y=168,
pointer `$7A`/shape `$5E80`, multicolour register `$1F`, and line-40 pointers
`52 52 52 00 7a 6c 6c 6c`. Lower sprite rows change after pickup. No exact
`$6C` hardware-sprite shape match or similarity metric is claimed.

Two attempted approach recordings were rejected rather than published. The
wall-clock probe reached pickup at 43.555 s, input `$18`, after 86 captures,
but the target was not visibly beside the hero; its OUT/IN panel values were
not delivery proof. The frame-stepped probe using `input_bits(frame/50)`
passed 45 s without the expected branch and was stopped. An earlier spoken
5.586 s pickup note was wrong: the authoritative original `pickup-state.json`
is 44.016 s, input 17 (`$11`), and 5.586 s belonged to a separate counter
event. The verified type-`$0A` branch at `$1D88` remains a pickup, not a shot:
input 0, FIRE and UP|FIRE take it. Delivery is verified only on UP|FIRE, with
OUT/IN `[5,1]→[4,1]` between `$9F0A` and `$9F0D` and `$B8F2=0` at both
endpoints; other delivery paths remain untested.

The first emulator-checklist attempt failed because VICE was paused, with no
READY prompt within 30 s. After reading the C64 workaround notes, VICE was
restarted through `tools.py`; the rerun passed 57/57 with none failed.
`orientation.md` records both outcomes. No further emulator probe was started
for this copy/widget pass.

A fresh independent `75-review` reader, model `unknown`, wrote none of the
pages and reported static/content findings only; it exercised no controls and
could not write its report, so the complete text was recovered from its
session log to `work/reports/reader-review-followup.md`. It found seven
weaknesses, stale generated About metadata and registered outcomes that no
longer matched the page. All were settled in
`work/reports/reader-review-followup-settlement.md`; it confirmed no extra
settled game finding missing from the lead register.

The repairs went beyond the Graphics tab where the reader found real
cross-page defects. Six links still promised three removed widgets. Overview
now targets the creature gallery and recorded title build-up. How it works
has static eight-row X-conversion and two-path stride-3 destination examples;
the unrelated OR-mask card no longer promises a copy demo. Title-icon copy
links to its real Source routine and the recorded build-up. No historical
widget was restored. Graphics §08 now distinguishes active `$F000`
title/primary-HoF memory, `$4400` play memory, `$B800` panel memory and the
secondary HoF entries 1–8 copy at `$4400-$47FF`. Graphics §07 limits the font
relationship to three copied pages, `$B000-$B3FF` → `$FC00-$FEFF`, 768/768
bytes; all 25 differences at `$B5C9-$B7C2` lie outside those pages. The bottom
strip promises only the recorded status/minimap view, not unverified scanner
rules. Rescue copy attributes the general mission to the manual, labels MAN's
representative colours and shows only what the selected stills establish.
Process wording was removed across the authored tabs, PDF/download provenance
moved into generated About through `game.json`, and the unresolved sound-byte
tour became a short honest note linking Source/About without claiming “no
music”.

The silent dead-link failure generalized beyond this game: The Last Ninja
also redirected old index anchors and Wasteland found broken Source links.
`kit/skills/core/70-minisite` now requires old-id promise reconciliation after
section removal, static-fragment browser checks, and Source address audit
plus live navigation. `kit/lessons/2026-12-30-dropzone.md` records the six-link
case; no other lesson or `kit/VERSION` changed. Existing issues #1454/#1455
were not refiled and no new maintainer ask was made.

After repairs, all authored inline scripts and the two Node test scripts
passed `node --check`. `test_mechanics.js` passed **35,894 assertions**.
`build.py` built **201 games**, and `build.py --addresses` returned zero
Dropzone warnings after runtime addresses in the new memory captions were
marked `data-nolink`. Chromium passed **nine groups**: Overview, How it works,
Discoveries, Graphics, About, load failure, recording failure, no JavaScript
and phone. The suite now follows every static local HTML fragment, opens
`copy_title_creature_icons`, `select_sound_voice` and `main_loop` live in
Source, checks all five title-page copies at 256/256 bytes with zero stale
cells, and rechecks exact MAN/panel/terrain/title pixels and 390 px touch
layouts. Desktop and phone captures were inspected, including the new How it
works tables, sound note and generated About. Tall element PNGs retain the
known capture-only edge artifact; viewport captures and live geometry were
used to distinguish it from a page defect.

Canonical files were not regenerated. `listing.json` remains SHA-256
`8c02f901bc415f4dceead70a5a6fed359b4b31d1541477a0375ab8ea78ef9845` and
`symbols.json` remains
`09b94d7ab1e954dcc6dad1c01ee6041b8f629a2ad5f141ecc1095623c841a5ca`;
`git diff --exit-code` confirmed neither changed. The required checks then
passed: no game binaries, documentation knowledge checks, all **871**
listing/symbol matches, and **70 passed, 1 skipped, 0 failed** across **71
affected kit tests**, with **1,298 left to CI**. The skip was Spectrum media
because SkoolKit is not installed locally. These checks are not a new listing
sample. Fresh PR captures use a detached `origin/main` worktree at `79421780`
and section-sized viewport images, not the older `/tmp/dropzone-before`
captures. Temporary PR images are isolated in `pr-followup/` for immutable
links and removed in the following commit, so a squash merge leaves them out.

## Sound tab and verified recordings (31 December 2026)

The contributor asked for work closer to Silver and said explicitly that
Dropzone is not silent and needs a Sound tab. The exact lead model supplied
for this pass is `Mistral 5 Flash (Preview)`; `models.py is-proven` rejected
it, the contributor received the untested-model warning, and `tier` remains
`bronze` pending the maintainer check. No Silver claim is made.

The emulator was restarted through `tools.py` before the live work.
`check-emulator` passed 57/57 in 58 seconds, with PAL, VIC-II `6569`, SID
`8580` and CIA `6526A`; the host measured 50 passes/s normally and 252 in
warp. `orientation.md` records the configuration and result.

A 90.048-second ordinary-play probe (`work/sound_event_probe.py`) logged 72
events with no unexpected stop and 4,142 hits at its positive-control
checkpoint. It observed three life-loss sequences, MAN pickup and delivery,
Android/type-5 paths, and several column, counter and score-award paths.
Slots 1, 6, 9 and 13 and the state-2 init were not reached. Several
checkpoints intentionally stopped at ten hits, and slot 15 at four, so the
page labels those counts as caps rather than totals. This is why the players
use code-event names and why forced isolated playback is not presented as
proof of ordinary-play reachability or species identity.

The first simulator renders produced false silence in several short effects:
the measurement skipped their first 0.25 seconds. Measuring the whole render
and adding a 180-frame release tail fixed that instrument error. Answering
every SID read with zero then made slot 13 look silent; its frequency comes
from `$D41A/$D41B`, so the corrected probe uses the kit SID bus/oscillator
models, paddle reads of `$FF`, and the recorded voice-3 state. Slot 7 could
not be treated as a standalone endless tone: its caller decrements the
counter externally, so the recording follows `$1F` through `$00`, including
the zero-path silence. Normal no-input idle uses `$B929=$0F`; an earlier
zero input added an unrelated voice-2 tone and was rejected. A direct-call
VICE probe also initially used the stack bytes in the wrong order and timed
out at PC `$000A`; the corrected high/low sentinel layout made the comparison
run.

The most important generation check compared `listing.json` with
`work/play-round1.vsf` over the driver, tables and runtime state. Listing-only
generation made slots 2 and 4 silent and changed writes in slots 0 and 9.
Read tracing identified three omitted data areas, not missing instructions:
`$3D65-$3D7F`, `$3DF8-$3E6A` and `$B8FA`. Embedding exactly those 143 bytes
from the verified play capture made all nineteen listing-based recordings
match the snapshot-derived writes exactly. The committed test asserts that
every added byte is a listing gap, regenerates all calls and checks their
counts, so a future listing or excerpt change cannot pass by merely trusting
`reference/dropzone-sounds.js`.

Direct VICE comparison then covered every player, not only a sample.
`work/sound_vice_compare_all.py` used the listing-plus-excerpts recordings
and compared store order, post-store PC and all 25 SID registers against
original routine calls in VICE. All **3,384 writes** in the sixteen slots,
life, state 2 and idle had **zero mismatches**. Slot 13 alone excluded its
oscillator-derived high frequency byte because the snapshot does not preserve
the internal noise state; its store PCs/counts and other registers still
compared. The result is `work/sound-vice-compare-all-result.json`.

`sound.html` now has three players in four sections: sixteen channels, life
loss plus the explicitly bounded 128-frame state-2 excerpt, and idle background
noise, followed by evidence and open questions. It uses the unchanged
`kit/c64/sid_record.js` driver, defaults to the 6581 filter, and never
autoplays. `test_sounds.js` passed 120 checks covering regeneration, exact
frame/write counts, both filter models, natural ends and Stop.
`sound-browser.js` passed six groups: static content and no autoplay, seven
selected actual AudioWorklet output/Stop cases, reader-started controls and
filter selection, recording failure, no JavaScript, and all four sections at
390 px. `kit/c64/sid_check.js` independently passed all nineteen buttons for
two seconds each and confirmed Stop. The existing nine-group site browser
suite also passed with the new tab and six phone pages.

The first phone captures exposed clipped canvas instructions that DOM
overflow checks could not see. The canvas messages were shortened and the
captures inspected again. Speaker warnings are beside channels 07/15, life
loss and idle. Their percentages were recomputed from the committed page
recordings, not copied from an earlier probe: `work/sound_page_render.js`
renders the reference data at 44,100 Hz and `work/sound_spectra.py` applies
8,192-sample Hann windows with 4,096-sample hops, normalized over 20-10,000
Hz. `work/sound-spectra-result.json` reproduces every published figure and
the exactly flat idle/8580 case.

The old “no tune or effect is identified” copy was corrected in place in
How it works, facts, features and TODO. A complete state-2 transition, the
ordinary-play paths for slots 1/6/9/13, species names for type-only channels,
and whether any separate tuned music exists remain open. The wiki's “no
music” wording is still not treated as a verified negative.

### Independent Sound review and transport repairs (31 December 2026)

The 120-check/six-group totals above describe the first implementation, not
the final result. Adding the idle filter-bypass oracle raised `test_sounds.js`
to **121 checks**, and the completed browser suite reached **seven groups**
with **eight actual AudioWorklet output/Stop cases**. Direct VICE comparison
also replaced the earlier sampled totals with the authoritative full scope:
**3,384 writes across all nineteen recordings, zero mismatches**. The obsolete
1,598 and 1,651 figures are not used in the published evidence.

A fresh independent `75-review` reader, model `unknown`, wrote none of the
pages and had static/content access only. Its nine initial findings covered
stale built links and warnings, conflicting comparison counts, unclear replay
and starting-register wording, missing event context, the slot-05 rule,
transport coordination, filter-bypass meaning, link destinations and three
outcomes missing from the lead register. Repairs rebuilt the pages from their
authored sources, published the full comparison and spectral method, added the
verified Android/MAN and `150 → 160` context beside the controls, and split
the How it works links between `#channels` and `#evidence`. The original
report is `work/reports/reader-review-sound.md`; every outcome is recorded in
`work/reports/reader-review-sound-settlement.md` and the Sound section of
`work/minisite-plan.md`.

The first follow-up found a real asynchronous start race: the aria-gated
handler could not stop a recording whose `addModule()` was still pending.
The replacement added **Enable sound**, which initializes three silent shared
audio promises while all nineteen real buttons remain disabled, plus request
generations that invalidate deferred starts when a newer recording or Stop
arrives. The second follow-up then found that the shared seek `change` handler
calls `start()` directly, bypassing that click generation, and that Stop left
the silent initialization selection available through seek. The final
page-local repair detaches the listener-bearing seek input and leaves only a
disabled hidden clone, cancels dispatched `input`/`change` in capture phase,
clears pressed/seek state and removes each silent button after use. Shared
`site/lib/sid.js` was not changed. The reports are preserved as
`reader-review-sound-followup-1.md` and `reader-review-sound-followup-2.md` in
`work/reports/`.

The new tests exposed one further lead error: re-clicking the same root Stop
button from its capture handler was suppressed by Chromium as a nested click.
Root Stop now increments the generation but lets the original event reach
mount; Stop all continues to use guarded clicks on the different root buttons.
The suite now covers a real root Stop, delayed module loads, same-task A→B,
A→Stop all and A→root Stop, cross-player seek restart, seek→root Stop and
seek→Stop all. `check_docs.py` also caught custom colours and borders on the
new Enable/Stop class; the rule now keeps only size and placement so the site
control tokens supply its look.

The same reviewer returned **CLOSED** on the final authored control flow. It
confirmed that the detached seek and removed silent button have no public DOM
or accessibility-tree path and that only the nineteen real recordings are
exposed. Its closure is `work/reports/reader-review-sound-followup-3-closure.md`.
This was static/content review, not independent Chromium, touch or audio
execution; the lead's runs supply those checks. Final lead results were 121
recording checks, seven Sound browser groups, nine site browser groups,
35,894 mechanics assertions, all nineteen SID-check buttons for two seconds
each, and 201 games built with zero Dropzone address warnings. The required
checks passed: no game binaries, documentation knowledge checks, all 871
listing/symbol matches, and **71 passed, 1 skipped, 0 failed** across 72
affected kit tests with 1,298 left to CI. The skip was Spectrum media because
SkoolKit is not installed. Sound checks used system Node.js v22.22.1,
Playwright Core 1.66.1 and Chromium 159.0.8154.112 snap; no tool was downloaded.

Canonical `listing.json` and `symbols.json` were not regenerated and retain
SHA-256 `8c02f901bc415f4dceead70a5a6fed359b4b31d1541477a0375ab8ea78ef9845`
and `09b94d7ab1e954dcc6dad1c01ee6041b8f629a2ad5f141ecc1095623c841a5ca`.
No listing comment changed and no new sample was drawn. Tier remains `bronze`
because `Mistral 5 Flash (Preview)` is unproven and the maintainer check in
`kit/CHECKING.md` is still required. The complete state-2 transition,
ordinary-play reachability of slots 1/6/9/13, type-only species names and
whether a separate tune exists remain explicit open questions.

### Enabled-view visual follow-up (31 December 2026)

The transport closure did not include an enabled visual capture. The first such
390 px capture showed the silent tune's filter note and a blank roll instead of
the initial prompt. Detaching the shared canvas and leaving a bitmap-identical
prompt clone fixed that view, and the first valid real start swapped the shared
canvas back. The reviewer then inspected the new capture and returned **NOT
CLOSED** on a remaining residue: silent frames had also replaced the initial
`Volume -` and `Frequency -` readouts with artificial zero measurements. Its
report is `work/reports/reader-review-sound-followup-4-visual.md`.

Restoring text alone would have been fragile because queued silent frames could
arrive afterwards. The final repair therefore detaches the shared stat and
voice containers as well as the canvas. Public clones preserve the actual
mount-time volume text and bar classes, every voice row and envelope
class/width. `restoreReadouts()` restores those captured values after silent
Stop, at readiness and on failure, and `activatePlayerView()` restores them
again immediately before a valid real start reattaches the originals. Cancelled
starts activate nothing. Prompt Mute buttons are disabled and their events are
rejected; the first real activation enables only that root's original Mute
buttons, avoiding a clone/muted-state mismatch. Filter restoration and all
seek/root-Stop generation repairs remain unchanged, and `site/lib/sid.js` was
not edited.

`playerView()` now compares canvas data URLs, volume text and bars, every voice
row, envelope class/width and Mute state before and after Enable, including the
delayed-module case. Real checks wait for canvas and frequency changes and
operate the original Mute button on and off. The updated capture
`work/pr-screenshots/after-phone-sound-enabled-ready.png` shows `Volume -`,
`Frequency -`, unlit bars, disabled prompt Mute buttons, `Choose a channel.`
and the restored filter controls. The seven Sound browser groups passed with
these assertions. The reviewer returned **CLOSED** on the final visual state in
`work/reports/reader-review-sound-followup-5-visual-closure.md`, explicitly
leaving the settled transport repairs intact. This was static/content/image
review; the lead's browser operation and captures remain the interaction proof.

### Contributor player-first follow-up (31 December 2026)

The contributor reported that the draft's recording buttons were mostly grey
and unclickable, and that the copy read like a technical report. A fresh lead
Chromium run reproduced the interaction exactly: all **19 of 19** public
recording buttons were disabled, a direct slot-11 click timed out, and the
separate Enable workflow then worked. This was a real gate, not merely a grey
style.

The replacement removes the Enable element and leaves every recording button
enabled on arrival. The first recording click synchronously starts a hidden
silent initialization only in that root, waits for its shared audio promise,
cleans up the silent selection, and only then starts the requested public
recording through the resolved promise. Per-player pending/ready/failure state
and the existing global generation let a newer choice, root Stop, Stop all or
seek invalidate an older request. Ready starts add no module load. Prompt
canvas/stat/voice clones and captured readouts still prevent silent frames from
leaking into the public initial view; an audio failure disables only the failed
root. `site/lib/sid.js` remains unchanged.

The players now precede the event cards. Situation-led copy names Android
removal, MAN pickup/delivery and life loss; other labels use plainer code-event
wording without assigning species. Four native technical disclosures start
collapsed, with registers, probe counts, regeneration and spectral methods
inside them. Small-speaker warnings remain beside the sounds, while exact
percentages moved into the disclosures. The disclosures work without
JavaScript and were checked open at 390 px.

The independent reader, model `unknown` with static/content/image access only,
found no concrete async path that starts an older public recording after a
newer choice or Stop. Its first follow-up returned **NOT CLOSED** on one copy
regression: the MAN-delivery card had dropped the verified UP|FIRE input limit.
The card now names the recorded delivery made while holding UP and FIRE, gives
the OUT/IN `[5,1]` → `[4,1]` transition and says other delivery inputs remain
untested. The reviewer returned **CLOSED** on that repair and found no new
regression. The lead preserved both responses as
`work/reports/reader-review-sound-player-first.md` and
`reader-review-sound-player-first-closure.md`; they are not independent
Chromium, touch or audio execution.

Final lead evidence for the replacement is seven revised Sound browser groups,
121 recording checks, 35,894 mechanics assertions, nine site browser groups,
all 19 shared SID-check buttons for two seconds each, and 201 games built.
The follow-up commit's required repository-check totals are recorded in the
pull request description. Canonical `listing.json` and `symbols.json` retain
SHA-256 `8c02f901bc415f4dceead70a5a6fed359b4b31d1541477a0375ab8ea78ef9845`
and `09b94d7ab1e954dcc6dad1c01ee6041b8f629a2ad5f141ecc1095623c841a5ca`.
No listing comment or new sample changed. Tier remains `bronze`; the
proven-model maintainer check, complete state-2 transition, ordinary-play
reachability of slots 1/6/9/13, type-only species names and any separate tune
remain open.
