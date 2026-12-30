# World Games — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 30 October 2026, one run, claude-opus-5-5

**Set-up.** The disassembler's install failed first: `cargo install`
without `--locked` took newer dependencies and regenerator2000 0.9.20
stopped compiling (`error[E0308]: mismatched types`). With `--locked` it
built; `kit/c64/INSTALL.md` now says so. VICE x64sc from the vice-mcp
release v3.14.0 booted both sides' G64s from the C64 Preservation
Project.

**Parts.** The game is a resident shell and eleven programs it loads over
it, so the run made twelve parts, the eleven with `--over shell`. Their
ranges came first from comparing memory before and after each load,
which dropped any page the load wrote with the bytes already there:
caber toss's `$6000`-`$60FF`, the shapes of pose `$34`, went missing
until a listing showed the pose with no shapes, and the page was added
to the part's ranges by hand. Renaming the shell's
symbols left the parts' listings with the old names; `check_listing.py`
said so, and `listing.py --relabel` fixed them.

**Annotation.** Nine copies of one music driver sit at nine addresses.
A matcher written for the run (`work/scripts/sigmatch.py`) carried the
title's names and comments to each copy and flagged every byte that
differed, and each flagged comment was read again against its own part.
Every part reached 100 %. Comments written from templates for sprite
shape blocks said "for poses X to Y", which reads as every pose in the
range; the sample found one that was wrong that way, and the shape
blocks were rewritten to list their poses.

**Verify.** The sample of 80 comments, by a fresh checker, found 8
wrong; all were corrected with every comment that said the same.

**Pages.** Every tune and anthem plays through the game's own drivers
on the page, held write for write to the listing by `test_music.js`.
The widgets' sums are blocks that `test_widgets.js` runs against the
game's routines. The weightlifting windows' directions were drawn the
wrong way round at first, from the low bits of the window byte read
backwards; the page was put right from the script data.

The weightlifting report from C64-Wiki of a crash at 865 kg was first
listed as open, on the reasoning that it took 128 good lifts. Reading
the weight choice again showed the stick stops only at exactly 225 kg,
so one good lift at 225 kg is enough, and the plates routine then
explained the crash: the last plate's offset wraps to +127 and the
column writer is entered on a `$F2`. VICE stopped there. The same
reading found the factors above 225 kg coming from code.

A first draft said weightlifting's collapse picks script 6 about seven
times in ten, from the code alone. The C64 reference says to work odds
from a table read with the chip running; one live table had 160 of 256
values above the limit, and the page now says that instead.

On the Maps tab the bull riding arena was drawn with the colours the
code sets for each band. The reference screenshot shows the top band
orange, where the code sets light blue behind it; a live screenshot
taken for the check shows light blue. Which frames show the other
colours was not looked into.

A credit on the title screen was first read as "Bob Maddwell"; an
enlargement reads MacDOWELL.

**Follow-ups, 31 October 2026.** The contributor asked for a picture
of each event in its section, a playable lift, and pictures of log
rolling's lean, the bulls and the caber's gap, among other changes.

The lift was ported routine by routine: the script stepper and the
windows (`wl_script`), the judges (`wl_judges`), the divide and the
plates' drawing (`wl_draw_plates`, with the wipe before it), each held
to the game's code frame by frame in `test_widgets.js`. Playing the
port turned up a case the code had not been read for: a good push in
the last window ends the lift with the stick still down, and the
judges' first look at the stick, in the same frame, puts the weight
down with three red lamps. A snatch played in VICE did the same.

The caber's gap needed a measured throw. Twenty-five minutes of random
play in VICE, and an earlier search over run-ups and holds, never
landed one, so a real throw had its landing pose set to a good one by
hand and the game measured it; the page says so. The two sprites
measured turned out to be the thrower's legs and the caber's foot.

The five bulls were compared in the chute pixel for pixel; they are
the same picture with a different name.

On 1 November 2026 Aaron found the lift's bar misleading in its last
window: it showed a green part, and a push there loses the lift. The
bar now stripes that window with no green and asks the player to hold,
and during the judges it turns green once all three lamps are lit.
`wlHolds` marks the window, and `test_widgets.js` plays every frame of
it on the game's code at every weight.

## Follow-up: the Graphics tab (3 November 2026)

Added `graphics.html`, which draws every pose of the eight events by
each event's own placing routine on the kit's 6502, then shows one
pose sprite by sprite. Most events placed their poses straight away;
four change their shapes during play, and drawing those poses needed
the event's own routine run first: cliff diving's poses 79 to 174 came
out blank until `cd_sprite_set` put the right one of its three sets at
`$7000`, and the end's poses 113 to 130 came out in pieces with the
dive's set until the water's was used. Slalom's falls and the caber
toss's walk off were broken the same way until `sl_swap_shapes` and
`ct_swap_shapes` ran, and log rolling's falls need `lr_unpack_set`.
Weightlifting drew nothing at first, because `wl_pose_place` never
turns sprites on; the page turns all eight on, as the arena has them.
Log rolling's falls place sprites above the lumberjack's place, and the
chip's y wraps at 256, so the page takes each sprite's place as the
one nearest the pose's first sprite.

## Follow-up: the Overview (19 December 2026, claude-opus-5-5)

The first page moved to `how-it-works.html` and a new `index.html`
became the Overview: the game, the reviews against the code, the
designer, the programmers, how it was made, the reception and other
people's work. MobyGames and zzap64.co.uk answered 403, AtariAge too,
and C64-Wiki was skipped, so the K-Byte history rests on the Game
Developer Research Institute's page and Jimmy Maher's article. The
find of the night was in the comments under Maher's article: two long
notes by Matt Householder, from 2026. The Commodore User and Computer
and Video Games scans of the Internet Archive have poor text layers;
their reviews were found by searching the second upload of C+VG 63 and
the leaf numbers in Wikipedia's references. Zzap!64 22's high-score
table gave Gary Penn's cliff-diving 101, the gull's score.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
