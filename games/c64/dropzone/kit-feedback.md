Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, where the kit fell short, what was changed, what
needs a maintainer's decision, what cost the most time, and tool versions.

Run: full minisite and Silver-tier attempt on Dropzone (C64), 28–29 December
2026, branch `game/c64/dropzone`; delivered at `bronze` pending the maintainer
check because the lead model is unproven. Earlier annotation used Mistral 5
Flash (Preview); the resumed audit/verify lead used Mistral 5 Flash
(Preview)[max]. Independent checkers and the reader reported `unknown`. Fork
push and an upstream pull request are authorized. Retrospective asks stay in
this file and are not filed as issues.

## Skill text that changed what I did

- `60-verify`: "Draw a new sample with a new seed": required a second full audit and a genuinely fresh independent sample after the 9/60 result, rather than repeated draws until a lucky pass. Seed 20261230 then measured 2/60, within the mark.
- `75-review`: "Fix each weakness that holds, check any claim a repair adds against the code or a live run": settled all 17 weaknesses and 14 added leads, executed the previously planned alternative HoF probe, and repeated mechanics and browser checks after every repair class.
- `70-minisite`: "A map or screen a page draws from the game's data": final visual settlement compared the panel and title widgets with the emulator's own pixels, catching a wrong crop origin and a multicolour renderer on a verified high-resolution title row.
- `50-coverage`: "Before calling 100 %, go through that list and say what each stretch is": sent me through listing.py's uncounted list before calling 100 % — all 15 startup-copied stretches (1023 bytes) were typed, labelled and described with their hand-over sources.
- `70-minisite/overview.md`: "Read every score, date and quotation off the scanned page": stopped the unverified Zzap!64 95% claim from reaching the Overview when secondary sources disagreed about the issue and pages.

## What was changed in the kit

None. No skill, script or `kit/lessons/` file changed. The existing
`70-minisite` rule already requires the band's character set/colour mode and
a comparison with the emulator's pixels; `games/c64/into-the-eagles-nest`
had also met a display-mode rendering error. The narrower continuous-bitmap
decoding case below was found only here, so it remains a candidate for the
next run that meets it rather than a new general rule or lesson.

## Candidates

- `core/30-text`: a consecutive run of screen codes can address slices of one continuous bitmap rather than one letter per glyph. Dropzone title row 8 initially invited a substitution-table reading; only reconstructing the actual row in its recorded high-resolution mode settled it. No other game folder with this same shape was found, so the next run that meets it should add the exception to the substitution-table steps.
- `kit/scripts/play_browser.js` or its notes: a tall `locator.screenshot()` can paint a sticky navigation bar through the middle of the element. Dropzone's content was fine, but the PR captures looked broken until navigation was hidden only for those captures and restored afterwards. This showed itself visually, so no skill rule changed.
- `c64/tool-regen2000` (or the c64 steps table): list which r2000 tools are read-only and which mutate. This run's helper script fired ~276 `r2000_disassemble` calls while trying to *read* instructions — a mutating control-flow call; all landed inside existing code so nothing changed, but the same call with misconverted addresses had already carved bogus code blocks twice earlier in the run. `r2000_read_region` is the read-only tool. (Found here only; the next run that meets it should make the edit.)
- `core/60-verify`: tell the lead to give a checker targeted-read guidance up front (work comment-by-comment from the draw, never load the whole listing.json) and a fallback for when the checker cannot write files (verdicts in its final message). This run's checker spun on the 974 KB listing.json until nudged, could not write verdicts.json (approval denied) and returned the JSON in its final message; the sample took ~40 minutes.
- `core/12-media`: `media.py answer` matches items by fnmatch glob, not substring — `answer … "DROPZONE"` matches nothing when the label is "DROPZONE (2010)"; the pattern must be `DROPZONE*`. The error message says only "no item matches", which cost a couple of minutes.
- `c64/tool-regen2000` and export comparisons: naming an automatic symbol promotes it from auto to user. Nine intended promotions looked like unexpected live differences until the comparison recorded them explicitly. Canonical lowercase `user`/`auto` and live `User`/`Auto` also need case-insensitive comparison.
- `scripts/symbols_export.py`: the documented stale-name warning covers automatic names, but the round-two renames left ten old user-label mentions in comments. A cross-range preflight was needed to find and review them before apply; an export-time check over previously exported user labels would catch this class earlier.
- `c64/frame.py compare`: it exits nonzero when any pixels differ. That is useful for CI but stopped a chained manual compare/trim command after the play frame's 120-pixel mismatch. The exit behaviour belongs in the command notes so agents do not mistake it for a tool failure or skip the remaining frames. `frame.py trim` otherwise reduced the full captures to the required page-safe 3,931- and 2,989-byte excerpts.
- `core/60-verify`: a held finding can still carry a wrong instruction citation. The seed-20261230 checker correctly found the omitted `$0048` save/restore path but cited `$0DEA`; lead review established `$0DE4`. The existing lead-adjudication rule caught it, and checker guidance should emphasise exact bytes as well as the verdict.

## Maintainer asks

(Kept in full here because the contributor did not permit filing issues; the
repository can file them on merge.)

- **Accept `$hex` addresses in `kit/c64/r2000.py`.** On Dropzone, the decimal-only command-line convention caused two bogus code-block repairs and made every wrapper carry its own hex conversion. Accept `$hex` alongside decimal and document the convention in the C64 tool notes. Run: Dropzone (C64), 28–29 December 2026, branch `game/c64/dropzone`. Evidence: https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md
- **Say “glob pattern” or accept substring matching in `kit/scripts/media.py answer`.** On Dropzone, `answer … "DROPZONE"` returned only “no item matches” for the item `DROPZONE (2010)`; `DROPZONE*` worked and the mismatch cost a few minutes. Either accept a substring or make the error name fnmatch glob syntax. Run: Dropzone (C64), 28–29 December 2026, branch `game/c64/dropzone`. Evidence: https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md
- **Provide a checker verdict-write path or document a final-message fallback.** On Dropzone, the independent checker was denied its verdicts-file write, spun on the 974 KB `listing.json` until given targeted-read guidance, and returned verdict JSON in its final message; the sample took about 40 minutes. Pre-approve a report path or add the fallback and targeted-read brief to `core/60-verify`. Run: Dropzone (C64), 28–29 December 2026, branch `game/c64/dropzone`. Evidence: https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md
- **Name read-only and mutating r2000 tools in the C64 steps.** On Dropzone, a helper fired about 276 `r2000_disassemble` calls while attempting to read instructions; the calls landed in existing code, but earlier address conversions had carved bogus blocks twice. Put `r2000_read_region` and the mutating controls in a read-versus-write table in `c64/tool-regen2000` or `c64/steps`. Run: Dropzone (C64), 28–29 December 2026, branch `game/c64/dropzone`. Evidence: https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md
- **Decide whether this bronze full minisite needs the new Sound and shortcut work before merge.** Current `main` advanced to kit 0.0.423 during the run. Its Sound-tab clause applies above Bronze, while its new `60-verify` shortcut checklist says every game; the checklist arrived after the contributor's 15:00 hold, so no post-hold ending-route or opposite-direction probes were made. The page records `bronze`, does not claim the game is silent, and leaves both shortcut outcomes unknown in `facts.md` and TODO. Decide whether those documented limits can merge as they are or require follow-up Sound players and shortcut probes before Silver. Run: Dropzone (C64), 28–29 December 2026, branch `game/c64/dropzone`. Evidence: https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md

## What cost the most time

A `kit/c64/r2000.py` that accepted `$hex` addresses would have saved the most
time: the decimal-only convention cost two bogus code-block repairs and one
accidental 276-call disassemble sweep across the run, each needing a coverage
re-check to prove no damage.

The resumed accuracy cycle cost the most recent time: ten full-audit ranges,
lead adjudication, cross-range dependent-label review, and a fresh independent
sample. The 2/60 result came only after that full second audit, not from
repeated resampling. Automatic export-time stale-user-label detection would
have shortened the apply preflight.

The independent review and final visual pass cost another substantial cycle.
Its 31 findings were repairable, but the last visual inspection additionally
caught a black panel crop and a high-resolution row drawn as multicolour.
Exact source-pixel oracles are now beside the page; a documentation note about
sticky bars in tall element captures would save the next run some screenshot
work. Repo-wide `check_listing.py` and `test_kit.py --changed` chains took
5–10 minutes each under load and were run with explicit timeouts/background
process handling.

## Operating system and tool versions

Ubuntu 26.04.1 LTS x86_64 (hostname omistaja-hpelitebook820g1), Python 3.14.4,
node v22.22.1; VICE vice-mcp release v4.0.0
(`v4.0.0-linux-x86_64-gui.zip`) with libFLAC.so.12 and libportaudio.so.2 from
Ubuntu 24.04 in `tools/vice-libs/`; regenerator2000 0.9.20; Google Chrome for
Testing 160.0.8195.19 with Playwright Core 1.66.0. Analysis began at kit
0.0.421; the clean rebase and final build use 0.0.423. Earlier annotation used
Mistral 5 Flash (Preview); the resumed lead used Mistral 5 Flash (Preview)[max].
Independent sample, round-two audit and reader sessions reported their model
as `unknown`; no ID was inferred.

## Graphics quality pass retrospective (30 December 2026)

Run: Graphics critique repair on Dropzone (C64), branch
`game/c64/dropzone-graphics`, based on `6851cfb3`. Lead model: `Mistral 5
Flash (Preview)`, unproven; tier remains `bronze`. Independent reader model:
`unknown`. Fork push, upstream pull request and new maintainer issues are
authorized. The earlier retrospective and its asks above are preserved; none
of those older asks is refiled here.

### Skill text that changed what I did

- `75-review`: fix each weakness that holds and check every claim a repair
  adds. The second reader's 11 findings were settled individually. Its
  separate sound-handler claim was rejected against authored and built source
  instead of changing a working control. The reader could not operate a
  browser, so the lead ran and recorded the interactive checks rather than
  calling the static review an independent browser pass.
- `70-minisite`: player-facing pictures and static fallbacks came first.
  Exact pixel oracles checked the hero, reserve lives, terrain, title opening
  and panel crops; no-JavaScript and aborted-image/listing cases remained
  readable. Representative colours and isolated cells are labelled as such.
- `80-retro`: the capture and tool-footprint problems are recorded here before
  delivery. No kit source or skill text changed in this pass.

### New candidates

- `kit/INSTALL.md`, footprint principle: document the user-state writes from
  an existing snap Chromium before recommending it. See the maintainer ask
  below; this is distinct from the approved Node client installation under
  `tools/`.
- `kit/scripts/play_browser.js` or its browser-check notes: tall phone
  `locator.screenshot()` captures can crop right-hand text even when live
  geometry fits. Viewport captures after scrolling showed the full text.
  Hide `.sitesearch` as well as the sticky navigation during captures. The
  older sticky-bar candidate above is a different symptom and is not refiled.
- `core/75-review`: state the interaction a reader actually performed. This
  read-only explore reader had file/image access but no shell/process or
  browser connector. Its useful static findings did not constitute touch,
  console or playback verification; the lead's Chromium run supplied those
  separately. No model ID was inferred.

### New maintainer asks

- **Document snap-Chromium's footprint outside `tools/`.** Using the existing
  `/snap/bin/chromium` for the approved browser checks wrote in existing user
  state, including `~/snap/chromium/3622/.config/ibus/bus`,
  `~/snap/chromium/common/.cache/fontconfig/` and
  `~/snap/chromium/common/chromium/Crash Reports/settings.dat`.
  No new `~/.config/chromium`,
  `~/.cache/chromium` or `~/.npmrc` was found, and
  no user state was deleted. `kit/INSTALL.md` should name this exception and
  how to isolate or disclose it before an agent starts a snap browser. Run:
  Dropzone Graphics pass, 30 December 2026, branch
  `game/c64/dropzone-graphics`.
- **Document viewport captures for phone browser evidence.** On Dropzone at
  390 px, live section and descendant geometry passed, but tall element PNGs
  cropped right-hand text; viewport captures after scrolling showed it in
  full. A floating `.sitesearch` control also remained in captures until
  explicitly hidden. Add this capture pattern and selector to the
  `play_browser.js` notes or browser-check skill. Run: Dropzone Graphics pass,
  30 December 2026, branch `game/c64/dropzone-graphics`.

Filed on 30 December 2026 as [kit#1454](https://github.com/gamesexplained/gamesexplained/issues/1454) for the snap footprint and [kit#1455](https://github.com/gamesexplained/gamesexplained/issues/1455) for phone captures, both with the `kit-ask` label and `<!-- kit-ask -->` marker. The older asks above remain untouched.

### What cost the most time

The useful review repair was not another emulator probe; it was making the
verified boundary visible and testing what a phone reader actually sees.
Exact opening-frame counts prevented the five black samples from looking like
a broken player. Scrolling every section into view exposed limitations that a
single initial `scrollWidth` check could miss. Recovering the read-only
reader's final report from its session log also took avoidable work; a writable
report path would have made the settlement immediate.

### Tools and footprint for this pass

The contributor approved the Node client only. `tools.py get-node` installed
Node.js v26.15.1 and Playwright Core 1.66.1 under `tools/`: 233M `tools/node`
and 36M `tools/npm`; Node tarball SHA-256
`1866b4e5a0116e006cdffd40c32980429760613406df18fa5e8900efd0a662cd`.
The browser was the existing `/snap/bin/chromium`, Chromium 159.0.8154.112
snap; no browser was downloaded. VICE remained release v4.0.0 and
regenerator2000 remained 0.9.20. Its emulator checklist passed 57/57 with none
failed on 28 and 30 December. The final main-branch check on 30 December
found `6851cfb3` and kit 0.0.423.

## Graphics follow-up retrospective (30 December 2026)

Run: contributor feedback and a fresh independent review on Dropzone (C64),
branch `game/c64/dropzone-graphics-followup`, based on `79421780`. The
Discord claim remains held until the contributor explicitly approves its
release. Lead model: `Mistral 5 Flash (Preview)`, unproven; tier remains
`bronze` and copy `agent-draft`. Independent reader model: `unknown`, with
static/content access only. Fork push and an upstream pull request are
authorized. Earlier retrospectives and issues remain untouched.

### Skill text that changed what I did

- `75-review`: "Fix each weakness that holds": the fresh reader's seven
  weaknesses, generated-About note and stale outcomes were each repaired or
  answered, and every new technical boundary was checked in the browser.
- `70-minisite`: "Browser tests catch only the outcomes they assert": six
  dead promises had passed the old suite, so the follow-up added static
  local-fragment assertions instead of treating a green run as link proof.
- `70-minisite`: "Check an old bookmark as well as the new tab links in the
  browser": the three changed Source routine links were opened live, while
  ordinary static HTML targets were checked by id.
- `80-retro`: "A script could stop it or catch it": the game browser check
  now catches this class, and the general rule and lesson went into the kit
  because the failure was silent and another game has the same shape.

## What was changed in the kit

- `kit/skills/core/70-minisite`: removing a section now requires searching
  every authored tab for its old id, reconciling each promise, and checking
  static local fragments in the browser; client-rendered Source links use
  `build.py --addresses` plus live navigation. Other games establishing the
  general shape: `games/c64/the-last-ninja` and `games/c64/wasteland`;
  lesson: `kit/lessons/2026-12-30-dropzone.md`.
- `kit/lessons/2026-12-30-dropzone.md`: one new entry records how removing
  three Graphics widgets left six dead promises on 30 December 2026, and the
  static-fragment, address-audit and live-Source checks that caught them.
- No shared script, site template, `kit/VERSION` or older lesson changed.
  The pull request description must carry `[kit-bump]` for the new `next`
  lesson heading.

### Candidates

None. The dead-link case was not left as a candidate: The Last Ninja's old
index-anchor redirects and Wasteland's broken Source links established the
general shape, so it became the skill rule and lesson above.

### Maintainer asks

None new. [kit#1454](https://github.com/gamesexplained/gamesexplained/issues/1454)
and [kit#1455](https://github.com/gamesexplained/gamesexplained/issues/1455)
already cover the snap-footprint and phone-capture notes; neither was
refiled. No older ask was duplicated.

### What cost the most time

The single most useful kit change is the new `70-minisite` old-id and
static-fragment rule: applied earlier, it would have turned six silent dead
promises into a failed check before independent review. The rejected MAN
approach recordings cost the most emulator time: the wall-clock probe reached
43.555 s with input `$18` after 86 captures without showing the expected
contact, and the frame-stepped probe passed 45 s without the expected branch.
Neither was published. The authoritative original stopped pickup remains
44.016 s, input 17 (`$11`); 5.586 s was a separate counter event. VICE also
initially failed the emulator checklist while paused; restarting it through
`tools.py` produced 57/57 passes, recorded in `orientation.md`.

The reader again could not write its report or operate Chromium. Its complete
report was recovered from the session log into
`work/reports/reader-review-followup.md`; the lead's nine browser groups are
not represented as an independent browser pass. Desktop and phone captures
were inspected, including the new How it works tables and generated About.

### Tools and footprint for this pass

No tool was installed or downloaded. Existing Node.js v26.15.1, Playwright
Core 1.66.1, `/snap/bin/chromium` 159.0.8154.112, VICE 4.0.0 and
regenerator2000 0.9.20 were used. The snap browser's previously disclosed
user-state footprint is covered by kit#1454; no user state was deleted.
Canonical `listing.json` and `symbols.json` were not regenerated for this
copy/widget pass. Mechanics passed 35,894 assertions, Build built 201 games
with zero Dropzone address warnings, and Chromium passed nine groups. The
required checks also passed: no game binaries, documentation knowledge
checks, all 871 listing/symbol matches, and 70 passed, 1 skipped, 0 failed
across 71 affected kit tests with 1,298 left to CI. The skip was Spectrum
media because SkoolKit is not installed locally.

## Sound tab retrospective (31 December 2026)

Run: verified Sound recordings, players and independent review on Dropzone
(C64), local branch `game/c64/dropzone-sound` from `d47ff177`. Lead model:
`Mistral 5 Flash (Preview)`, unproven; tier remains `bronze`. Independent
reader model: `unknown`, static/content access only. The contributor authorized
a fork push, a stacked Draft pull request and this maintainer issue. Earlier
retrospectives and asks remain untouched.

### Skill text that changed what I did

- `75-review`: "repeat the browser and routine checks a repair touches": the
  reader's pending-start and seek findings added delayed-`addModule()`,
  same-task Stop, cross-player seek and seek/Stop cases, followed by fresh
  Sound, site, mechanics, SID and repository runs.
- `70-minisite`: "The game's own music drives the site's model of the sound
  chip": all nineteen recordings were regenerated from `listing.json` through
  the kit 6502 with exactly 143 identified data bytes, then compared with
  direct VICE calls; no whole snapshot or program image was embedded.
- `70-minisite`: "Leave the tab out only when the game is silent": the
  contributor explicitly said Dropzone is not silent, so the full minisite
  gained a Sound tab rather than repeating the wiki's unverified “no music”
  wording.
- `70-minisite`: "Say beside a sound below about 100 Hz": committed-page
  recordings were rendered at 44,100 Hz and measured with Hann windows before
  the channel, life and idle speaker warnings were published.

### What was changed in the kit

None. `site/lib/sid.js`, shared scripts, skills, `kit/VERSION` and older
lessons were not changed. The pending-start and seek repairs are local to
`games/c64/dropzone/sound.html` and its browser check because this branch is
scoped to one game. The general shared-player issue is the maintainer ask
below, not a silent shared-site edit.

### Maintainer asks

- **Cancel pending SID starts when Stop or a newer tune arrives.** On 31
  December 2026, independent static review of `games/c64/dropzone/sound.html`
  and `site/lib/sid.js` found that `start()` awaits `audio()` while Stop does
  not invalidate that continuation, and seek `change` calls `start()` directly.
  We expected Stop and cross-player coordination to prevent every later start.
  A same-task seek→Stop could restart a recording, and a stopped player's seek
  could start it behind another player. The lead reproduced the related
  same-button nested-click failure with
  `node games/c64/dropzone/sound-browser.js --chromium /snap/bin/chromium` and
  added delayed-module and seek cases; the page now passes seven groups after
  local generation, detached-seek and original-root-Stop repairs. The shared
  file remains unchanged because this branch is scoped to one game. Allocate a
  request generation synchronously in `site/lib/sid.js` `start()`, invalidate
  it on Stop and every newer start, recheck it after `await`, and add shared
  seek/Stop browser coverage; maintainers should decide whether seek also
  needs a shared cross-player coordinator. Run: Dropzone (C64), 31 December
  2026, branch `game/c64/dropzone-sound`. Evidence:
  https://github.com/gamesexplained/gamesexplained/blob/main/games/c64/dropzone/kit-feedback.md
  <!-- kit-ask -->

Searches of open and closed issues for `SID start Stop`, `pending audio` and
`Cancel pending SID starts` found no duplicate (only unrelated #912 and #42).
Filed on 31 December 2026 as [kit#1487](https://github.com/gamesexplained/gamesexplained/issues/1487);
the body carries the `<!-- kit-ask -->` marker for the repository's labelling
workflow.

### What cost the most time

The shared player's asynchronous start and seek paths cost the most time. An
aria-based Stop guard and then a click-only generation both looked complete
while leaving a pending path open; independent static review caught what the
lead's initial green browser suite did not assert. A shared request-generation
fix with seek/Stop regression tests would have saved the most and would protect
other games, but it needs the maintainer's shared-site review.

### Tools and footprint for this pass

No tool was installed or downloaded. Sound checks used system Node.js
v22.22.1, Playwright Core 1.66.1 from `tools/npm`, and the existing
`/snap/bin/chromium` 159.0.8154.112 snap; `tools/node` also provides v26.15.1
but was not the default used for these runs. VICE remained release v4.0.0 and
regenerator2000 remained 0.9.20. The emulator checklist passed 57/57 in 58
seconds on 31 December. The snap browser's previously disclosed footprint is
covered by kit#1454; no user state was deleted. Canonical `listing.json` and
`symbols.json` were not regenerated. Final evidence was 121 recording checks,
3,384 direct-comparison writes with zero mismatches, seven Sound browser
groups, nine site browser groups, 35,894 mechanics assertions, 201 games built
with zero Dropzone address warnings, and 71 passed, 1 skipped, 0 failed across
72 affected kit tests with 1,298 left to CI. The skip was Spectrum media
because SkoolKit is not installed locally.

### Final visual follow-up

Enabled desktop/phone inspection caught what the green transport assertions did
not: silent initialization had replaced the prompt roll/filter and then left
artificial zero volume/voice readouts. The first canvas/filter repair passed,
but the independent reviewer's `reader-review-sound-followup-4-visual.md` held
the remaining readout finding. The final page detaches the canvas, stat and
voice containers behind captured initial prompts, restores the actual captured
values before real activation, and keeps prompt Mute controls disabled until
then. `playerView()` compares all of those values before and after Enable and
operates the real frequency/Mute controls afterwards. The updated phone capture
shows the initial dashes, unlit bars, prompt and filter switch. The reviewer
returned **CLOSED** in `reader-review-sound-followup-5-visual-closure.md`.
No shared kit or site file changed; this was a page-local initialization-view
repair, not another maintainer ask.

## Sound player-first follow-up retrospective (31 December 2026)

Run: contributor feedback on Draft PR `temetavis/gamesexplained#1`, branch
`game/c64/dropzone-sound`. Lead model: `Mistral 5 Flash (Preview)`, unproven;
tier remains `bronze` and copy `agent-draft`. Independent reader model:
`unknown`, static/content/image access only.

### Skill text that changed what I did

- `70-minisite`: "The caption says what the reader hears": moved regeneration,
  register and probe detail out of the player captions into collapsed technical
  disclosures, and rewrote the confirmed effects around the player's situation.
- `75-review`: "Fix each weakness that holds": the independent reader caught the
  dropped UP|FIRE delivery limit; I restored it in player language, added a
  regression assertion, repeated the browser run and obtained CLOSED.

### What was changed in the kit

None. The change is confined to Dropzone's page, browser checks and notes.
`site/lib/sid.js`, shared scripts, skills, `kit/VERSION` and lessons are
unchanged, so this follow-up needs no `[kit-bump]`.

### Candidates

None. The disabled gate showed itself in a fresh browser run, and the copy
regression showed itself in independent review. No silent general lesson or a
second game with the same shape was established.

### Maintainer asks

None new. [kit#1487](https://github.com/gamesexplained/gamesexplained/issues/1487)
already covers the shared pending-start/seek cancellation question. The
page-local per-root initialization preserves Dropzone's coordination without
another shared-site edit.

### What cost the most time

Removing the Enable gate without reopening the pending-start races cost the
most time. A shared request-generation fix with seek/Stop coverage in
`site/lib/sid.js`, already proposed in kit#1487, would give the next game a
simpler direct-click player and is the maintainer's decision rather than a new
ask here.

### Tools and review limits for this pass

No tool was installed or downloaded. Checks used system Node.js v22.22.1,
Playwright Core 1.66.1 and the existing Chromium 159.0.8154.112 snap. The
independent reader returned NOT CLOSED on the delivery-input limit and then
CLOSED after its repair; it did not run Chromium, operate controls or hear
audio. The lead's seven revised Sound groups, nine site groups, 121 recording
checks, 35,894 mechanics assertions and 19 shared SID-check buttons supply the
interaction evidence separately.
