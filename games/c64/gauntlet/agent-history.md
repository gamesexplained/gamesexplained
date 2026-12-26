# Gauntlet — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 11 October 2026, orient

The contributor uploaded `gauntletus_gold_1986cyan1.g64`. The release
v3.13.2 emulator passed 57 of 57; the frame renderer test passed. The
image booted through VICE's defaults, no `vicerc`, in about 75 seconds
to the credits.

The selection screen cost the first wrong turns. Fire on joystick 1 did
nothing, and neither did the `1` key. Reading the loop at `$3390` showed
why: fire is read only once `$FD` is no longer `$FF`, and `$FD` is set by
`$36E1` only while the glove's position (`$38A2`/`$38A3`) is inside the
box around ONE or TWO. Steering the glove there by reading its position
back, then pressing fire, worked; `work/route.py` does it.

A first scripted route lost the second SPACE (the controls screen stayed
up); the script now presses again until the loader is seen running in the
KERNAL's `$EExx`.

The hand-over (`JMP $8000` at `$34E2`) holds only the main program and
the font: the game loads its graphics, music player and object code
after the jump, so the play snapshot is the image to analyse.

## 11 October 2026, features, sweep and coverage

The wiki and the Mindscape manual gave the feature list before any code
was read. The manual covers three machines in one booklet, so only its
C64 lines were used, and it is Mindscape's while the disk is U.S. Gold's.

Coverage went from the traced code outwards. Three things cost time:

- `JSR $B008` (print_centred) takes the string's address from the two
  bytes after the call. Re-tracing from a call site decoded those bytes
  as instructions, twice, so the 21 inline words were kept in their own
  annotation batch and re-applied after every seeding.
- A single-address type line in the disassembler's apply format makes a
  label called "byte"; every type line needs the range form.
- A routine first labelled as unused (`$8EB4`) turned out to be called
  from the message screens (power_message, poison_eaten); it is
  maze_restore.

PINN232, loaded with the game and never called, called two BASIC ROM
routines. A first comment named what they do from memory; it was cut
back to the addresses, since the snapshot holds RAM beneath the ROM.

## 11-12 October 2026, verify

Live tests in the emulator settled what reading alone could not. Four
of them found the game doing something other than its manual says: the
armour values are never read, the fight-power potion's hand-to-hand
value is never read, poison's 100 health is subtracted in binary from a
decimal number, and the hidden potion's message is printed for a kind
that is never placed. The idle timer's second stage is 150 game seconds,
not the manual's 30.

The two music players were checked by their note tables against both
clocks: the level jingle's is PAL-tuned, the treasure tune's NTSC-tuned.

The first independent checker stopped at the contributor's session
limit before it wrote anything; it was run again after the limit reset.

## 16 October 2026, how the monsters move

Asked for a closer look at the monster updates. Reading monster_aim, the
sign handling after wrap_delta looked as if every distance came out
negative, which would have sent every monster after the farther player.
A live stop at the end of monster_target showed positive distances:
wrap_delta's CMP leaves the flags inverted and monster_aim's BMI reads
them that way on purpose. The same live run then showed the real slip:
13 of 60 aims went to the farther player, all of them by monsters across
the map's edge, where wrap_delta's EOR leaves the value's own sign. The
listing's comment on monster_step said it stepped by one; the trace
showed two, and the comment was corrected with monsters_run's.

## 17 October 2026, the simulation's stray outlines

The contributor saw monsters off screen marked as moved on level 1
(passes 7, 13, 15, 18 and 22). The page had recorded slot numbers and
drawn whatever monster held the slot after the pass. In each of those
passes a ghost attacked the hero and vanished, and monster_remove moved
the last monster in the table, far off screen, into its slot. The game
was right; the page now records each turn where it ends ($BDB3), and no
turn in 2,800 passes ends outside the window.

## Typed data no label reached (22 October 2026)

#455 made the ledger count typed data, and bytes under a line comment,
that no label reaches, and the listing then left out 21 bytes in eight
stretches (#477). Five are bytes between labelled variables that no
instruction refers to (`$8835`, `$910A`, `$910E`, `$9BA9`, `$A43B`);
two are calls in `unused_side2` typed as data (`$A69D`, `$A6A5`); and
`$B65E` is the third idle count, `$FF`, which a shot puts back once the
walls have become exits. Each has a line comment.

Reading the idle counts showed that fight_back puts the timer back with
the player's number as the index, where shot_fire uses the stage
(`$C54E`). Running both tails from the play snapshot for each player
and stage confirmed it; it is in `facts.md` and on Discoveries.

The disk from the C64 Preservation Project has the same SHA-256 as the
contributor's. The snapshots were made again from it by the route in
`orientation.md`, the glove steered by reading `$38A2`/`$38A3` between
short pushes. Play differed from the listing in 717 bytes, nearly all
player two's sprite buffers and shot shapes, which were written back
from the earlier listing into `work/play-level1.vsf`; the unpatched
snapshot is `work/play-level1-raw.vsf`.

## 31 October 2026, the four heroes

Asked for a summary of each hero. The hero tables gave each hero's
values, and a snapshot with the Warrior and the Valkyrie playing showed
them in place, except player two's unread hand-to-hand byte, which held
the program file's `$40` where the Valkyrie's table has `$80`. Following
that showed that no code sets a joining player's values: a live test with
player two set to the Wizard confirmed it. The kit had moved `opcodes.py`
and `cpu6502.js` to `kit/cpu/` since the last session; `work/dis.py` was
pointed there.

## 19 November 2026, Controls and Graphics tabs

Asked to bring the site up to the layout recent games use and to call
the Music & sound tab Music. Most games added since mid-November have
Overview, How it works or Gameplay, Controls, Levels or Maps, Graphics,
Music and Discoveries, so Gauntlet now has a Controls tab and a Graphics
tab. The build still puts Discoveries straight after How it works.

The frame and the three-fonts sections moved from How it works to
Graphics, with redirects for their old links. Graphics also gained a
viewer of all four heroes in eight facings, every tile in the font on
show, and the sprite shapes `$A0`-`$BF`. Working out the walk for it
showed that the hero widget on How it works stepped 0, 1, 2, 1 at 130 ms
where anim_frames gives 0, 8, 0, 16 every fourth frame; it now does
that. The tile sheet showed tiles `$37` and `$38` drawn as exits
labelled "TO 4" and "TO 8".

For Controls, every read of the keyboard bytes and of CIA 1's ports was
listed: player one's stick is keyboard row 7, so SPACE is a fire button
too, and the magic tests lose to joystick 1's fire and right. This
container had no disk image or emulator, so these are traced and held
by `test_keys.js`, not tried live (`TODO.md`). Section 01 of How it
works also had a stray second `</section>`, removed.

## 21 December 2026: the Overview rebuilt to the Overview rules

The old Overview rested on Wikipedia and C64-Wiki, gave no reviewer's name and linked no scan. It was rebuilt from scans on the Internet Archive, every figure read off the page image: Commodore User's October 1986 visit to the programmers, four reviews (Commodore User, Computer & Video Games, Zzap!64, Your Commodore), Commodore User's chart, the Golden Joysticks in Computer & Video Games, Mindscape's manual and advertisement, and Ed Logg's 2012 interview with Game Informer. The 1986 visit gave the history table its best rows: 163 levels and more promised against 128 files, 212 ghosts against a 192-entry table, fifty sound effects and speech against eighteen effects and none. The manual gave the armour and idle-timer rows. Facts that only a wiki gave were dropped (`facts.md`, "index.html (Overview)"). How it works says the Valkyrie's armour is half the damage, which Mindscape's manual does not say; that is left in `TODO.md` rather than changed here.

## 24 December 2026: the whole game on a Play tab

Asked for a Play tab, with the original glove screen to choose the heroes.
The game's program was ported first, routine by routine from the listing,
and run in lockstep from its first instruction. The listing is a moment of
play, so the variables and changed operands were put back from the disk's
files (`port/test/loaded.js`).

The glove turned out not to be a program of its own: the file it is in,
SPIC, is the title picture, the credits and the controls page as well. All
of it was analysed as a part, `front`, and ported to `port/src/front.js`.
Its music player proved to be the game's, a byte further on, so both use
one port of it.

Where the port first differed from the game, the listing was usually what
was wrong. The lockstep found that poison goes to player one whoever eats
it, that a ghost's touch is looked up by the ghost's direction, and that a
generator's last ten points can set off a potion's blast: each came up as
a difference of a few bytes, was read again in the code, and was then
shown on the game's own code alone (`test_slips.js`). Discoveries has
them. Two traces had gone past each of these routines and described what
they were meant to do.

The title's bars are timed in cycles. Drawn with their colour changes at
the start of a line they differed from the C64's picture in every frame;
16 cycles in, every frame of the title is the same in every pixel.

## 26 December 2026: the other tabs rebuilt on the port

Asked to bring every tab but the Overview and Play up to the kit's later
guidance on demonstrations. Most sections were tables or a still picture with
an address after every name. The Play tab's port offered something better: the
whole game running in a room of the page's own. `port/page/stage.js` begins the
game on a level laid out in letters, and `port/page/view.js` draws it from
above and lets the reader walk a hero in it.

Putting single rules in a room of their own showed things that play and the
listing had not. A lane for each hero to break a generator by hand never ended
for the Wizard and the Elf, whose scores went on rising: fight_generator adds
the points whatever the blow does. Looking up what a shot at Death scores, for
a caption, led to the eight prices and to the 8,000 points after two shots. The
listing's comment had the table and not its use. Both were then shown on the
game's own code (`test_slips.js`).

Two claims on the old pages were wrong. Poison does its harm from 2000 health
only until the clock's first tick, since 1999 has nothing to borrow; the case
is a hundreds digit of zero, such as 2050. And Graphics said that the title's
sprites lie over letters in the picture: drawn from its file, the picture has
no letters.

How it works lost its introduction and its section on the levels, which are the
Overview's and the Levels tab's (`game.json`, "redirects"). `test_chase.js` and
`test_poison.js` went with the widgets they held; `test_stages.js` and
`pages-browser.js` hold the new ones. The rebuilt frame gave way to a live room
that the reader takes apart.

CI then failed `pages-browser.js` on 2 of its first 4 slowed runs, at "habits moves".
The check counted pictures for 700 ms of real time, in which a slow machine fits
too few looks, though the page was on Playwright's clock. It now holds that clock
and counts a picture a step. Four of CI's loop at once on two cores also showed the
rooms themselves were heavy: see the memory comparison in `stage.js`, and the 40 ms
limit in `view.js`. After that ten of ten passed there.
