# Switchblade — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `70-minisite`: "The loading picture and the loading tune are not the loader's workings and are always shown": no snapshot after the hand-over held a loading screen, and this rule sent me back to look; a simulated load stopped before block 6 showed the logo and LOADING, and the Graphics tab now draws them from block 4's bytes.
- `60-verify`: "A negative result is a claim about your search": before writing that only the Fireblade's code reads the pieces count, I checked every instruction naming `$6640`-`$6656`, and then fought Havok on the game's code with no piece found; three weapons won.
- `75-review`: "Check any claim a repair adds against the code or a live run": the reader asked for each reward drawn; drawing them showed the How it works table one frame off (wrong numbering), and the boss-fight rule the reader asked for turned out to be the `$9A59` flag, not "once the final fight has begun" as `facts.md` had it.
- `70-minisite`: "When more than one page carries the block": the room builder and the frame drawer are each on three pages, and `g.sameBlock` caught a copy that differed because a second function shared its script.
- `70-minisite`: "the page's part is to say which part an address belongs to": the loader's, bank 4's and the ROM's addresses linked to the wrong records on the main Source page until each element named its part.

## What was changed in the kit

None. Five Spectrum runs ran side by side on 12 December 2026, and each
touched only its own game's files; what the kit could take from this run
is under "Candidates" and "Maintainer asks".

## Candidates

**A loading screen that a later block overwrites.** The game's loader
draws its logo and the word LOADING from data in tape block 4, and block 6
then loads over the whole screen. Every snapshot the run took was after
the hand-over, so the screen held game data, and the run first answered
that the game had no loading picture. It was caught because 70-minisite
says the loading picture is always shown, which sent the run back to look.
SkoolKit's `tap2sna.py -c machine=128 --tape-stop 6` stopped the simulated
load before block 6, and `sna2img.py` drew the screen. The Spectrum
`steps` skill, at "media", would say: before answering that a game has no
loading picture, draw the screen at the end of each block of the load,
since a later block may overwrite it. No other game folder shows the
shape yet: Driller's and Laser Squad's loading screens are blocks of their
own.

**A frame numbered two ways.** The room's things are drawn through one
template whose frame set is the tiles' set, so a thing's picture is
frame (template byte 0) of set 0. The tile drawer numbers tiles from 1,
and the first draft of the rewards table drew each reward one frame off:
the letters read as their neighbours and nothing failed. A screenshot
caught it. A skill would say: when a widget draws a game's picture by
number, test one drawn picture against the game's own screen at that
moment, not only that the number is in range.

## Maintainer asks

- **site: Let `SpectrumAY.mount` leave out its row of tune buttons.** On
  Switchblade's How it works tab (section 03) a table plays each of the
  fourteen sound effects beside its description, and the player above it
  also showed fourteen buttons labelled `$00` to `$0D` that play the same
  sounds with no description. The page hides them with its own rule
  (`#sb-sfx .spay-bar > button:not(:last-of-type){display:none}`), which
  breaks if the player's markup changes. An option such as
  `opts.buttons: false` in `site/lib/ay.js` `mount` would let a page that
  plays each item from its own table keep only the stop button. Found on
  12 December 2026, branch `game/spectrum/switchblade`.
- **site: Say "Choose an effect" when a player holds sound effects.** The
  bouncing-ball view's empty state is "Choose a tune to start."
  (`site/lib/bounce.js`, line 128; `site/lib/sid.js`, line 1215 for the
  C64's). On Switchblade's effects player it should name effects, and the
  reader review flagged it. A `message` option passed through `mount`
  would let a page name what it plays. Found on 12 December 2026, branch
  `game/spectrum/switchblade`.

## What cost the most time

A line in the Spectrum `steps` skill's "media" row saying that a later
tape block can overwrite the loading screen, and naming `tap2sna.py
--tape-stop` to draw the screen before it, would have saved the search
and the corrections to `media.json` and `agent-history.md` that followed.

## Operating system and tools

A hosted Linux container (x86-64, Ubuntu 24.04) on 12 December 2026, with
ZEsarUX 13.0 and SkoolKit 10.2. The game's loaders carry their own copy of
the ROM's tape routine, so ZEsarUX's tape traps miss them and the tape
plays at real speed; a second ZEsarUX started with `--emulatorspeed 2000`
loaded it in under a minute (`tool-zesarux`, "More than one machine at
once"). SkoolKit's `tap2sna.py` and `sna2img.py` drew the loading screen.
