# Ghostbusters — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

**Diamond** (2 November 2026): Platinum since 22 October 2026, and every
tab has had the steward's curation pass (unorig, Gold pass 1). The copy is
`human-edited`: each page's summary line now leads with a finding, vague
paragraphs were cut, links to detail were added, and the speech chart no
longer tells voiced and noise frames apart by colour alone. Play and About
were read and left as they were.

## Open

- After F1 restarts from the end pages, the Play tab's lockstep differs
  for one pass in the sprite X registers `$D000`-`$D00C`: it replays the
  interrupt after `init_game_vars`, where the game ran it before. The
  page is not affected; the lockstep's report is.

- A publisher's original disk or tape, to compare with the two copies
  studied (About, "The copies studied").

From the reader review of 21 December 2026 (left for a later pass):

- Map #city: the haunting widget changes only a readout; draw one block of the map with the game's characters and recolour it as `map_building_under_logo` does (purple, white, green, red at stage 3). Split the stage-0 readout's two cases; the colour bar's last label is cut off.
- Music: an effects player, each effect named by what starts it (vacuum `$8218`, forklift `$7867`, trap `$867C`), with effects 1 and 4 marked never started and linked from Discoveries #secrets.
- Discoveries #streams: start the two men 11 apart so both figures and streams show.
- Play #timing: GHQ (1,409 against 1,400) and Zuul's street (356 against 358) differ from "pass for pass"; explain or soften, and record the figures in facts.md.
- Gameplay #shop: each item's sprite in its row.
- Map #pk: split the 2,000-4,999 row into three; picture the Keymaster and Gatekeeper.
- Music #music: "52 lines of lyrics" and "four minutes" are in no note; record them (cue table `$68F0`) or cut.
- Discoveries #guides: add rows for the manual's F3 claim, the pink PK detector, and the cars' top speeds; the bust table's crossed-streams row should say it also clears the building and adds 300 PK.
