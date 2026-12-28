# Atic Atac — agent history

Chronological record of the reverse-engineering and minisite run on `game/spectrum/atic-atac` (2026-12-27).

1. **Orientation & Setup (`10-orient`, `12-media`):**
   - Cloned `gamesexplained/gamesexplained` on branch `game/spectrum/atic-atac`, built ZEsarUX 13.0 (`check-emulator`: 46/50 under headless `--vo null --ao null`) and installed SkoolKit 10.2.
   - Loaded `Atic Atac (1983)(Ultimate Play The Game).z80`, captured `work/entry.sna` (`$6000`), `work/menu.sna`, `work/play-knight.sna`, and reference screenshots (`loading.png`, `title.png`, `play-knight.png`, `play-explore.png`, `play-wizard.png`, `play-serf.png`, `room-wizard.png`).
2. **Features & Web Research (`20-features`):**
   - Gathered contemporary reception, credits, and 1983 cassette inlay claims from Wikipedia, Spectrum Computing ZXDB #9305, and the inlay transcript; logged feature checklist in `features.md`.
3. **Full Disassembly & 100% Coverage (`40-sweep`, `50-coverage`):**
   - Built `codemap.json` (`--skip 5CB0-5CB0`, 9,271 code bytes across 24 runs) and read 100% of Z80 code (`$6000`–`$600C`, `$7C19`–`$A4BD`) and data (`$600D`–`$7C18`, `$A4BE`–`$D504`).
   - Authored `work/gen_ctl.py` -> 251 labelled blocks -> exported `symbols.json` and built `listing.json` (7,398 records, 4,820 instructions, 185 routines, 62 tables, 4 strings).
   - Verified 100.0% coverage (`29,957 / 29,957` bytes explained; `0` bare bytes).
4. **Live Verification & Independent Sample Check (`60-verify`):**
   - Ran 4 live ZEsarUX tests (`work/verify_live.py` -> `work/reports/live_verify.txt`): confirmed `CONGRATULATIONT` and `% 01` in `reference/victory.png`, health meter `$5E28`→`$5E29`, game over (`$5E21 = 0`), and the exact FIFO A.C.G. Key order (`$8C, $8D, $8E`) required by `acg_exit_door_handler` (`$961B`).
   - Ran an independent cold-briefed checker on a 60-comment random sample (`sample-1983`, seed `1983`): 2 of 60 (`3.3%`, 95% Wilson CI `0.9%–11.4%`) marked `wrong-detail` (`$7400`, `$76A9`). Fixed both plus 3 neighbouring boundary comments (`$6C5D`, `$7000`, `$7AA9`) and rebuilt `symbols.json` and `listing.json`.
5. **Minisite Authoring (`70-minisite`):**
   - Wrote `work/minisite-plan.md` and built all five authored tabs: `index.html` (Overview), `how-it-works.html`, `discoveries.html`, `levels.html` (`Rooms`), and `graphics.html`.
6. **Independent Reader Review (`75-review`):**
   - Briefed a fresh reader-review subagent with `kit/skills/core/75-review/reader.md`; logged 14 findings in `work/reports/reader-review.md`.
   - Settled all 14 findings: fixed static sprite ID mapping in `how-it-works.html#weapons` (Clock=16, Barrel=26, Bookcase=23) and `levels.html#explorer` (direct 1-based `sid = id`, filtering `$91FE` wall ornaments out of exits), added 50 Hz physics throttle, room outline behind dihedral door rotator, all-8 key preset table with `?room=` links, binary-driven beeper soundboard, odd-only step chart on `discoveries.html#ninety-nine`, static fixtures showcase and wall-colour swatch on `graphics.html`.
7. **Retrospective & Packaging (`80-retro`):**
   - Completed `kit-feedback.md`, `TODO.md`, and `agent-history.md`; verified `build.py`, `check_docs.py`, `check_listing.py`, `check_binaries.py`, `skill_usage.py`, and `test_kit.py --changed`.
