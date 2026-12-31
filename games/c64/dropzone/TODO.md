# Dropzone — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Coverage and verification status

- **Coverage: 100.0 %** (43,466 of 43,466 tracked bytes explained; code
  21,147/21,147, data 22,319/22,319, bare 0), measured on 29 December 2026
  after the round-two sample corrections. The work queue is empty.
  `symbols.json` has 151 blocks, 2,104 symbols (641 user) and 649 comments;
  `listing.json` has 12,095 records and 9,088 instructions. Current listing
  SHA-256 after the metadata-only build-identifier rebuild:
  `8c02f901bc415f4dceead70a5a6fed359b4b31d1541477a0375ab8ea78ef9845`;
  symbols SHA-256 `09b94d7ab1e954dcc6dad1c01ee6041b8f629a2ad5f141ecc1095623c841a5ca`.
  All records, comments and regions compared identical to the sampled
  annotation (`121df29f…`), so this metadata rebuild is not a new sample.
- Denominator: 43,466 bytes. Regions declared in `game.json`: video screen
  `$4400` / charset `$4800`; excludes for low zero page `$0000-$003F`
  (6510 port registers + loader workspace), the boot text `$0400-$07E7`,
  the runtime screens (`$B800-$BBFF`, `$F000-$F3FF`, `$F400-$F7FF`), the
  runtime-copied HoF/title areas (`$E000-$E7FF`, `$E800-$EFFF`), the
  dual-use `$F800-$FFFF` and scratch `$5680-$597F`; extras for the alphabet
  page `$4300-$43FF`, the stratum charsets `$6000-$7FFF` and the panel font
  `$B000-$B7FF`.
- The first sample (seed `20261228`, 28 December 2026) found **26 of 60
  comments wrong (43.3 %, Wilson 31.6–55.9 %)**. All 26 were corrected,
  and the contributor-requested full audit then checked all 647 original
  comments in ranges 01–10. The audit approved 394 fixes, renamed 201
  labels, added labels at `$9CC4` and `$A732`, and required eight dependent
  comment updates. The corrected listing was exported and rebuilt on 29
  December 2026; the two new comment addresses bring the current population
  to 649.
- **Post-audit sample (seed `20261229`): 9 of 60 wrong (15.0 %, Wilson
  8.1–26.1 %)** — over the 2-in-60 mark. All nine findings held and were
  corrected in a 47-call pass. That result led to the round-two audit below.
- **Round-two audit (29 December 2026): all 649 comments checked.** The ten
  fresh checkers’ findings were lead-adjudicated; 120 findings were approved.
  One preflighted apply made 193/193 calls, producing 63 label changes and
  109 unique comment-text changes. Export/rebuild and live comparison passed;
  coverage remained 43,466/43,466 with bare 0.
- **Fresh independent sample (seed `20261230`): 2 of 60 wrong (3.3 %, Wilson
  0.9–11.4 %)** — within the 2-in-60 mark after the full round-two audit.
  The checker’s session model was `unknown`; both wrong-detail findings held.
  They were corrected, and the unverifiable ADM attribution was reworded,
  in 3/3 comment calls. Final coverage remained 43,466/43,466 with bare 0.
  This is an estimate; the checker may have missed errors.
- **Tier remains `bronze`.** The exact session model,
  `Mistral 5 Flash (Preview)`, is not listed as proven by
  `kit/scripts/models.py`. Silver requires the maintainer check in
  `kit/CHECKING.md` (or the applicable known-contributor audit path), even
  though this run is building the full minisite rather than cutting it down
  to a Bronze page.

## What Silver still needs

- The full Overview, How it works, Discoveries, Graphics and Sound minisite
  is built, with generated Source and About. No Levels tab is published
  because verified play is one continuously scrolling arena and no separately
  drawable wave maps have been established; this does not settle whether
  waves are identical. `sound.html` has three players with nineteen regenerated recordings and a
  collapsed per-channel evidence ledger. Its independent `75-review` reader returned
  **CLOSED** after the repairs and follow-ups recorded below; the game is not
  claimed to be silent or to have a verified complete tune. Tier remains
  `bronze` pending the proven-model maintainer check.
- On 30 December 2026, the earlier Graphics quality pass and its independent
  reader review were settled. `test_mechanics.js` passed 35,861 assertions.
  Chromium passed ten browser groups, including exact title-opening pixel
  counts, static/no-JavaScript evidence, failure fallbacks, and all 11
  Graphics sections at 390 px after scrolling with evidence collapsed and
  expanded. The reader's model was `unknown`; it performed a static/content
  review but could not operate Chromium, so the interactive checks are the
  lead's, not an independent browser pass. Its 11 findings are settled in
  `work/reports/reader-review-graphics-settlement.md`. The recorded pickup
  is fire-independent; only UP|FIRE has verified delivery, and the other
  delivery paths remain open below. Tier remains `bronze`.
- On 30 December 2026, the Graphics follow-up and a fresh independent
  reader review were settled. The tab has eight player-first sections;
  `test_mechanics.js` passed **35,894 assertions**. Chromium passed **nine
  groups**, including static local-anchor validation, three live Source
  routine targets, all five title-page copies, exact artwork crops,
  failure/no-JavaScript fallbacks and all eight sections at 390 px. The
  address audit reported zero Dropzone warnings. The reader's model was
  `unknown`; it performed static/content review and exercised no controls,
  so the lead's browser run supplies the interaction checks. Its seven
  weaknesses, the generated-About freshness note and stale registered
  outcomes are settled in
  `work/reports/reader-review-followup-settlement.md`. Tier remains `bronze`.
- Final checks for the Graphics follow-up on 30 December 2026:
  `check_binaries.py` and `check_docs.py` passed; `check_listing.py` matched
  all **871 listings**. `test_kit.py --changed` reported **70 passed, 1
  skipped, 0 failed** across **71 affected tests**, with **1,298 left to CI**.
  The skip was Spectrum media because SkoolKit is not installed locally.
  `build.py` built **201 games**, the address audit reported zero Dropzone
  warnings, mechanics passed **35,894 assertions**, and Chromium passed
  **nine groups**. These checks do not constitute a new listing sample.
- Final checks for the earlier Graphics pass on 30 December 2026: `check_binaries.py`
  and `check_docs.py` passed; `check_listing.py` matched all 871 listings;
  `test_kit.py --changed` reported **63 passed, 1 skipped, 0 failed** across
  64 affected tests, with 1,305 left to CI. The skip was Spectrum media
  because SkoolKit is not installed locally. `build.py` built 201 games, and
  the address audit reported zero Dropzone warnings. New maintainer asks are
  [kit#1454](https://github.com/gamesexplained/gamesexplained/issues/1454)
  and [kit#1455](https://github.com/gamesexplained/gamesexplained/issues/1455).
- On 29 December 2026, `test_mechanics.js` passed 35,641 assertions and
  `site-browser.js` passed seven groups—Overview, How it works, Discoveries,
  Graphics, About, load failure and phone—with no console errors in the normal
  pages, all five pages at 390 px, exact panel/title crop comparisons, and a
  visible fallback after an aborted `listing.json` request. The independent `75-review`
  reader's 17 weaknesses and 14 additional leads are settled in
  `work/reports/reader-review-settlement.md`; retrospective records are in
  `kit-feedback.md`.
- After the clean rebase to kit 0.0.423, `check_binaries.py` and
  `check_docs.py` passed, `check_listing.py` matched all 850 listings, and
  `test_kit.py --changed` reported 64 passed, one skipped and zero failed
  across 65 affected tests. The skip was Spectrum media because SkoolKit is
  not installed locally; CI runs the full scope with its tools.
- **A maintainer on a proven model must perform the check in
  `kit/CHECKING.md`** (or apply the known-contributor path) before this
  unproven-model run can be Silver. The 2/60 fresh sample estimates the
  listing's error rate; it does not prove that the checker found every error.
- **Sound-tab work and independent review under kit 0.0.423 (31 December
  2026):** `sound.html` has sixteen event channels, life loss, a bounded
  state-2 excerpt and chip-dependent idle noise. `test_sounds.js` passed
  **121 checks** regenerating every recording from `listing.json` plus three
  verified data excerpts totalling 143 bytes. `sound-browser.js` passed
  **seven groups**, including eight actual AudioWorklet output/Stop cases,
  delayed `addModule()`, coordinated root Stop/Stop all and seek cancellation
  on desktop and at 390 px. `kit/c64/sid_check.js` passed all nineteen public
  buttons for two seconds each. Direct VICE comparisons checked all **3,384
  writes** across the nineteen recordings with zero mismatches. The independent
  reader, model `unknown` with static/content access only, returned **CLOSED**
  after nine initial weaknesses and three follow-up transport findings were
  settled; the lead also fixed a nested-click root Stop regression. A final
  visual follow-up preserved the initial prompt canvas, filter and volume/voice
  readouts until real activation and received **CLOSED** confirmation. Reports
  and the item-by-item settlement are in `work/reports/`.
  The lead's browser runs, not the static review, supply the interaction and
  audio checks. Slots 1, 6, 9 and 13 were not reached in ordinary play, the
  complete state-2 transition is open, type-only species names remain unknown,
  and no unrecorded tune has been given a fabricated button.
- Final checks for the Sound pass on 31 December 2026: `check_binaries.py`,
  `check_docs.py` and `check_listing.py` passed, the last matching all **871
  listings**. `test_kit.py --changed` reported **71 passed, 1 skipped, 0
  failed** across **72 affected tests**, with **1,298 left to CI**; the skip
  was Spectrum media because SkoolKit is not installed locally. `build.py`
  built **201 games**, the address audit reported zero Dropzone warnings,
  `test_mechanics.js` passed **35,894 assertions**, `site-browser.js` passed
  **nine groups**, and `sound-browser.js` passed **seven groups**. These
  checks do not constitute a new listing sample.
- **Contributor player-first follow-up on 31 December 2026:** a fresh lead
  Chromium run reproduced all **19/19 recording buttons disabled** and a
  direct-click timeout before the fix. The replacement removes the Enable gate,
  enables every recording on arrival and initializes only the clicked player
  before starting the requested recording through its resolved audio promise.
  Players now precede situation-led cards, and four native technical
  disclosures start collapsed. The MAN-delivery card retains the recorded
  holding UP and FIRE path and says other delivery inputs remain untested. The
  independent reader, model `unknown` with static/content/image access only,
  found no concrete older-public-recording async path; it returned NOT CLOSED
  on the dropped delivery limit and CLOSED after that limit was restored. Seven
  revised Sound groups, 121 recording checks, 35,894 mechanics assertions, nine
  site groups and all 19 shared SID-check buttons passed on the lead's runs.
  Tier and the open questions below are unchanged.
- **Shortcut checks added under kit 0.0.423:** every route into the ending
  and simultaneous left+right / up+down behavior remain unmeasured. The new
  checklist reached this run after the contributor's 15:00 Europe/Helsinki
  hold on 29 December 2026; no post-hold emulator audit was started. `facts.md`
  records the unknowns rather than guessing outcomes.
- The open mechanisms and attribution questions below also remain for later
  research. They are not reasons to invent a Levels tab, tune player, wave
  generator, ending, cheat or crack attribution.

## Open questions

- What writes the 25 runtime-changed panel-font bytes from `$B5C9` through
  `$B7C2`? Direct searches found no writer; an indirect writer is not
  excluded.
- What is the `$CE00-$CFFF` stripe pattern (`FF FF 00 00 00 00 FF FF`)
  used for — a flash-effect charset or something else?
- State semantics: state 0 = init, state 3 = life loss and state 4 =
  hall-of-fame entry are verified; states 1/2/5 mechanisms are read but
  their semantics are unconfirmed.
- How are the terrain codes `$C8-$EF` assigned per column, and how does
  scrolling work? Do waves form separately drawable levels or one continuous
  arena, and what ending reward follows `MISSION COMPLETED` / `MEGASTAR`?
- What does the code test on every route into that ending, and is there a
  cheapest-way shortcut? No route enumeration or shortcut probe has been made.
- What happens when left+right or up+down are held simultaneously? Existing
  probes tested one direction at a time, so both outcomes are unknown.
- What uses the still-unassigned areas `$A787-$A789`, `$A7BB-$A7BF`,
  `$A7C0-$A7EF`, `$A891-$A898`, `$A7F0-$A890` and `$A899-$A909`? The last
  two have exact startup-copy matches but no established reader or graphics
  consumer. The explained `$9CC4-$9CFB` sprite stream is not an open
  graphics-classification question.
- What game logic drives the six 3-byte rows at `$5B6D-$5B7E`? The VIC
  sprite slot is `$5B40` through pointer `$6D`, but the game-level consumer
  of this structure remains to be explained.
- The 156-byte second-stage copy is `$A6A3-$A73E` → `$0334-$03CF` (not
  `$A6A2` → `$0333`). VICE verified every copied byte; which state executes
  the destination remains open.
- Which input paths other than the verified UP|FIRE path deliver a picked-up
  man? Pickup succeeded with no input, FIRE and UP|FIRE. Delivery was checked
  only on UP|FIRE, with `$B8F2`=0 at both `$9F0A` and `$9F0D`; the 16
  released-input frames and the follow-up's selected stopped stills do not
  test delivery. No negative claim is made about the untested paths.
- What continuous approach and playback order or rate connect MAN's contact
  and carried stills? The selected stopped reloads show MAN beside and then
  underneath the hero, not the path or rate between them. Other pickup-cell
  consumers remain unknown, and no exact `$6C` hardware-sprite shape match
  was established.
- Which minimap symbols and colour key identify each cast member and the
  landing pad, and what play decision follows from each? The recorded bottom
  strip establishes their presence and position, not those rules; the manual
  and wiki descriptions have not been verified against this C64 image.
- Which events use the remaining score-table codes, including the
  zero-award type-`$0A` path and the 100–500 men awards? The observed
  Android 50, Planter 150, Nemesite 250 and life-loss +10 mappings are in
  `facts.md`, "Score awards".
- What does the separate `$8E50` caller of `copy_hof_charset` copy, and over
  what bounds? The verified 31-call/1,240-store pattern belongs to the
  `$828B` caller and must not be generalised to `$8E50`.
- Which stored tunes and sound effects actually play, and in which states?
  The wiki's “no music” claim is unverified. Nineteen isolated recordings are
  tested on `sound.html`, but slots 1, 6, 9 and 13 were not reached in the
  90.048-second live probe, several other probe counts hit caps, and state 2
  is only a 128-frame excerpt. Forced playback does not settle ordinary-play
  reachability or the existence of a complete tune.
- What differs between this 2010 crack and a clean original, who wrote the
  `HALL OF 2010` / `SUPPLIED BY 2010` banners, and who entered the nine ADM
  defaults? Wikipedia corroborates Archer Donald Maclean's name and initials,
  but does not establish who entered them.

## Article / discoveries ideas (for step 70)

The working lead register, with an outcome for every lead, is
`work/minisite-plan.md`; external-source limits are in
`work/minisite-research.md`. The pull request description must carry the
leads and outcomes.

- This 2010 image prints `HALL OF 2010` from `$84B4`; `HALL OF FAME`
  remains at `$3B2B` with no direct reference found. Whether the release
  patched the header relative to a clean original is unknown.
- The HoF code sorts nine entries but draws eight; the highlighted first
  entry is drawn with hardware sprites rather than the character matrix.
- The title charset at `$F800` is assembled at runtime from page copies and
  a column transpose (`$844A`/`$845D`/`$8483`).
- The observed C64 awards agree with the title screen's Planter 150 /
  Nemesite 250, opposite the manual's 250/150: Planter glyph `$2C` paid 150;
  Nemesite glyph `$96` paid 100+150 (`facts.md`, "Score awards").
- The ADM default hall-of-fame entries (all 10,000): the contributor
  identified ADM as Archer D. MacLean's initials, and Wikipedia gives his
  full name as Archer Donald Maclean (read 29 December 2026). This
  corroborates the initials; who entered the defaults is unknown.
- Sprite X is stored in two-pixel units, with `$FF` used as an
  out-of-range sentinel; `$B914` is a shared temporary with several
  time-separated roles rather than a single-purpose MSB variable.
- The panel's three bottom rows use 26 display codes in +3 steps, not
  contiguous code ranges; an exhaustive 256-input probe reproduced all
  21,504 writes with zero mismatches.
- Boot text remains in the default screen RAM `$0400-$07E7`.
