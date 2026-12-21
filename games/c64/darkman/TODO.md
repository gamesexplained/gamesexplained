# Darkman — TODO

Tier: Gold (curation pass by unorig, 2026-11-09, copy human-edited). Coverage 100 % of the traced bytes in all 7 parts. The listing was
annotated mostly on Sonnet 5.5, which the kit does not count as proven, and has
had the maintainer's check (`kit/CHECKING.md`): a full audit of all 3,698
comments and every claim in `facts.md` on Opus 5.5, then a second sample
(seed 5813) that found 2 of 60 wrong, within the mark.

Missing for Platinum: the Play tab.

- The Graphics tab (`graphics.html`), which the Silver definition asks for in
  AGENTS.md: every sprite shape the moving things are drawn with.

- Unreached sprite shapes in level 2 ($01, $70, $73, $74) are level-specific;
  trace them from level 1's code.
- Name Darkman's move states ($2768, $2F67) and which strike is a punch and
  which a kick.
- Trace the photo-session code around the text at $57C6 in level 1.
- The label `music_init` ($B0C8) names the sound-effect driver's init; a rename
  reaches every part's operands.
- Two comments describe stretches the listing holds no bytes for (level 1
  $250E, level 4 $1496); a build from the snapshots would settle them.
- The Play tab: a port of the frame, the objects and the mask game.

Article ideas: the mask game as a mini-game; the disk prompts and the
level-by-level load; the four-band play screen; level 6's uncalled routine at
$5552, which sets the cheat flag when only bit 7 of $DC01 reads low.

From the reader review of 21 December 2026 (left for a later pass):

- Graphics tab: missing, and AGENTS.md makes it part of Silver for a game with moving things, so tier `gold` does not hold until it is built (Darkman's and the enemies' frames from each level's bytes).
- Discoveries `cheat`: check which screen follows the space bar with the cheat on (the evidence table says play went back to the title loop at `$0EEF`; the prose says the level ends), then make the heading and prose agree. Move the evidence table to `facts.md`.
- How it works `mask-game`: open with what the player sees, give the 0-2 rating into `$0A10`, and draw the mask screen (five places, the target, the cursor).
- How it works `objects`: follow one stretch of level 2 object by object, show the behaviours with the enemies' own sprites, and say what level 6's trigger does in play.
- How it works `chase`: name what collides, say what a hit does before and after the time bar empties, and link to Levels, level 5.
- Levels `maps`: draw each object with its own first sprite frame instead of letters and triangles.
- Discoveries `effects-bug`: say what a player hears when the stray zero lands (effect 4 clears voice 1's control register).
- Discoveries: the routine at `$1FD5` that starts with `RTS`, and level 6's uncalled routine at `$5552` that sets the cheat flag (verify first).
