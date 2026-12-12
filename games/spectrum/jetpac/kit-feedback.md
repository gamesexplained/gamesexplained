# Jetpac — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "Leave the tab out only when every level is the same screen": the sixteen planets are one screen whose alien and rocket the planet's number picks, so there is no Levels tab; the planets are a table on How it works (`#planets`), and `agent-history.md` says why.
- `70-minisite`: "Check the fit on sessions it was not fitted on": `cost.json` was fitted on six of the battery's eight sessions and checked on the other two before the page's pace was measured (1.2 % faster than the game).
- `70-minisite`: "a claim by a maker or a magazine that the code confirms or contradicts": the Overview's last section sets the launch news, Crash's five planets and the inlay's keys against the code, each with its address.
- `75-review`: "A lead the reader found missing from the list joins it, with its outcome": the reader's four missing findings (the inlay's keys, the two-player wait, where items fall, the rule for topping up the aliens) were checked against the code and each reached a page.

## What was changed in the kit

- `kit/skills/spectrum/steps/SKILL.md`, "The tape load": the load is the first section of How it works when "The game" is on the Overview tab, and the one after "The game" otherwise. The skill placed it after "The game", which a How it works page has not held since the Overview tab came in (#1055); Jetpac is the first Spectrum game with both.
- `kit/lessons/2026-12-12-jetpac.md`: two lessons, a table of where a thing can stand set beside the pixels drawn, and a moment staged by hand calling the routine the game calls.

## Candidates

- A ledge table that reaches past its tiles. Jetpac's test for standing on a ledge reaches about three pixels past the tiles at both ends, so Jetman walks on air for three steps. The recording on Discoveries showed it, the page did not say it, and the reader review caught it. A `60-verify` line would say: before writing that something stands on a ledge, reaches its end or falls off it, put the table's numbers beside the first and last lit pixel. No other game folder shows the same mistake, so it waits for a second case (`kit/lessons/2026-12-12-jetpac.md`).
- A recording staged by hand. A How it works frame wrote the rocket's record and an item's type to show a full rocket and a fuel pod together, and the pod was drawn from the buffers of the last rocket part, because the game refills them in the routine the poke skipped. The test passed, since it compared the page with the same staged run; the reader review saw it. A `70-minisite` line would say: a recording that sets state by hand calls the routine the game calls for that change. No other game folder shows it (`kit/lessons/2026-12-12-jetpac.md`).

Two things that showed themselves, for anyone who meets them:

- `kit/scripts/port_check.js`'s `listing()` returns `{ ram, has, names, byName, listing }`. A test that looked for a record list failed at once; `names.get(address)` gives a label.
- `coverage.exclude` ranges include both ends (`lo <= a <= hi` in `coverage.py` and `ledger.py`), as the platform defaults in `symbols_export.py` show. A range written as start and end-plus-one leaves out one byte too many.
- `json.dump` on `media.json` reflows the whole file; `media.py answer` keeps its layout.

## Maintainer asks

None.

## What cost the most time

The reader review's fixes, most of them wording and recordings on pages that already worked; the lesson on recordings staged by hand would have saved the longest of them.

## Operating system and tools

Linux x86_64 in a Claude Code cloud container; ZEsarUX 13.0 (check-emulator 47 of 50, each failure with a workaround in `kit/skills/spectrum/tool-zesarux`), SkoolKit 10.2, Python 3.13.18, Node 22.23.5.
