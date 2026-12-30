# Speedball — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Setting up (30 October 2026)

The tools went in as `kit/c64/INSTALL.md` says for a cloud container:
the vice-mcp v3.14.0 release passed all 57 of `check-emulator`'s checks
once the nine libraries the container lacked were unpacked into
`tools/vice-libs` with `apt-get download` and `dpkg-deb -x`. The
disassembler did not compile at first: a plain `cargo install` of
regenerator2000 0.9.20 took `regenerator2000-core` 0.9.21, and `main.rs`
failed with E0308. `cargo install --locked` built it; the install notes
now say so.

The image is the C64 Preservation Project's Mirrorsoft PAL G64, one load
with no overlays (`orientation.md`). The hand-over at `$2000` was saved
as `entry.vsf`. Compared with the play snapshot, it holds the play
sprites at `$F300`-`$FEFF`, where a match builds the pitch map, so that
range is described as runtime in `game.json`'s coverage exclusions and
the sprites are listed at `$5C00`, where the game copies them.

## Reading the code

The menus are drawn into a bitmap, so the string sweep found nothing
until the text format was decoded: packed nybbles into an alphabet of
the game's own (`30-text`). The copy protection showed up in the
interrupt handler as a run of bytes the listing decoded as data: a
`LAX` and an undocumented `ANC #imm` reading CIA 2's timer B through a
mirror address. ANC was added to `kit/cpu/m6502.py`'s undocumented
opcodes, and the timer checks were then found in three places.

Comments that were wrong in the first draft and corrected before the
sample: `knockout_init`'s order of templates; the slot order at `$2293`
(the save file's digit is league 0, knockout 1, two player 2, which an
earlier note had the other way round); the tackle figure described as
"the lower the better" for the side that has it, when the slide test
makes it work against that side; `tile_choose`'s odds; and `music_on`
(`$53`), which nothing sets.

A fresh agent sampled 60 of the 1,273 comments and marked 11 wrong
(seed 20261030): mostly graphics pointers named by what they point at
rather than what they hold, and stamina effects put in the wrong
routine. All were corrected, with three others that said the same
things (`facts.md`, "The listing's error rate").

## The pages

The sound effects were silent on the page at first: `music_stop` leaves
the volume at 0, and only the launcher's sound at kick-off sets it again.
The effects player now runs the launcher's start and stop before each
effect, as a match does.

Two counts were wrong in `facts.md`, `features.md` and the Discoveries
draft until the pages' tests ran the game's routines:

- The tackle pairs. Reading the tables, I took `pair_distances` to write
  each distance through the right cell list at `$F29D` and only
  `tackles_check` to read through `$F290`, 13 bytes early, and counted
  34 of 45 pairs tested on another pair's distance. The first widget
  worked the count out from the same tables and agreed. In fact both
  routines go through `$F290`, so pairs 13 to 44 write and read the same
  cell and work, and only the 13 pairs that share four cells of row 0
  with pairs 0 to 3 fail. `test_rules.js` placed each pair touching and
  ran both routines; the widget now does the same.
- The knockout. A sample of seeds had given "nine or ten rounds of ten"
  wrong on the page and "agree in at most one round" in `facts.md`. Over
  1,772 seeds the named and the played templates agree in no round for
  half the seeds and in exactly two for the rest.

There is no Levels tab: the game has one arena, and its ten layouts of
bounce domes are drawn on How it works. There is no Play tab.

After the merge, the maintainer asked for the tackles discovery in
plain words, for what the copy protection is for, and for the sound
effects beside the music. Writing the tackles section again, I tested
the fix it implies: the four reads of `$F290` in memory, pointed at
`$F29D`, make every pair work, and `test_rules.js` now holds that. The
copy protection's purpose is a reading, given on the page as one: it
passes a copy of the files started as the original starts and fails a
freezer cartridge's copy, which never runs `game_start` again. The
report that the menu tune's voice 1 and the prematch tune's voice 3
left the bouncing ball floating came from the SID player before its
fix for gates restarted within a frame: with the player from before
it, those two voices floated 96 % of the first 20 seconds, and with it
9 % and 13 %.

## 3 November 2026: the Graphics tab

The kit's minisite skill made a Graphics tab standard after this run, and
air asked for it on the games no contributor had shaped. `graphics.html`
runs the players through every action with the game's own code on the
kit's 6502 (`action_set_now`, `player_frame_set` and the step at
`$A02E`, each pass, as `player_dir_step` runs them), in the colours
`player_colours` gives each side; the keepers follow scripts of their
own actions. The ball's height is a port of `ball_move`'s, the
launcher's hatch is `launcher_step` drawn in the play charset that
`block_copy` puts at `$7800`, and the team choice screen is `team_select`
and the animation part of `team_choose` run on the 6502. A sheet of
shapes `$00`-`$9F` marks what shows each, from the game's frame lists
and pointer tables. A last section says where the match's sprites live:
shapes `$70`-`$9F` share `$5C00`-`$67FF` with the menus' bitmap and are
copied in and out by `play_sprites_in` and `play_sprites_out`.

Notes corrected on the way:

- `$A0C7` was named `action_run`; it puts a player into action 2,
  standing, and is now `action_stand`. `player_action`'s note now names
  every action, 0 to 12.
- `player_colours` flashes the controlled player for four passes in every
  eight, while bit 2 of `$62` is clear, not every other pass.
- The launcher does not rise out of the floor: its middle four
  characters are a hatch that `launcher_step` opens a line a frame, its
  top half sliding up and its bottom half down. The hatch's bytes are now
  `hatch_open`, `hatch_dir`, `hatch_top` and `hatch_bottom`, and
  `features.md` says so. The arrow turns 17 to 49 steps, not 16 to 48.

## 19 December 2026: the Overview

The first page became `how-it-works.html`, and a new `index.html` holds
the Overview: the game, the claims of the manual and the 1989 reviews set
against the code, the makers, the reception and other people's work. The
sources are listed in `facts.md`, "Overview sources". Two things nearly
went wrong: Zzap!64's contents page lists the Amiga review at "93", its
page number, and the overall mark is 91 %; and the June review's box of
tiles is the January Amiga box reused, so the C64 claim is only Gordon
Houghton's sentence. Cheat listings printed in Commodore User (June 1989)
and Zzap!64 (issue 55) patch the cassette version at addresses that do
not fall on instructions in this disk copy, so they stay off the page.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
