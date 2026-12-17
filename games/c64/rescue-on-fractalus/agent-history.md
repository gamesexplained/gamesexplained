# Rescue on Fractalus! — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 17 December 2026, claude-opus-5-5

Asked for Platinum. A Play tab would be a full JavaScript recreation of
the game, which this run declined to build; Aaron agreed to Silver, with
widgets that each run one mechanic.

The image is Activision's 1985 PAL disk (G64, C64 Preservation Project
on archive.org). The listing comes from the hand-over snapshot at
`$18C0`, with `play-manual.vsf` as the entry. Annotation reached 100 %
in 24 files of `work/ann/`. The 60-comment sample on a checker that wrote
none of them found 16 wrong: callers, a variable read as the wrong
thing, lights counted backwards, frame tables numbered from 0 instead of
1. All were fixed, with the comments that shared each belief.

The landscape was the run's main thread. `build_landscape` is a maze
generator's backtracking walk; the page's port matched the game's code
on 3,666 seeds and levels. A first claim, "exactly one way through",
was wrong (the digger checks one side only, so canyons meet), and so was
"every valley is joined": that holds in the digger's one-byte counting,
while the drawn map wraps each row on itself, and 37 % of maps split.

Running the Jaggi's colour test on every random byte at every level
showed the listing's comment backwards: a Jaggi is white when the random
byte is above the level's threshold. White Jaggi start on level 11.

Research: Zzap!64 5, Commodore User 24 and C&VG 49 read off the scans;
Retro Gamer 44's making-of (hosted by David Fox's company), Lucasfilm's
2021 article and Fox's Halcyon Days interview for the history. Nobody
published names the C64 converter; the game's AUTHOR word does.

Tabs: Overview, How it works, Discoveries. No Levels tab: every map is
made at random before its mission, so there are no stored levels to
draw; How it works runs the maker and tabulates every level's rules. No
Graphics tab and no tune player: this run kept the game's art and music
off the pages beyond a few emulator screenshots, so the tier is bronze
(`TODO.md`). Discoveries holds two secrets, both seen live.

Reader review (claude-opus-5-5, `work/reports/reader-review.md`): it
found the fractal ridge routine on no page, the widget's blue tint
marking the wrong network on 508 maps in 9,363, walks back that froze the
animation, hard sentences, phone tables and a missing booklet comparison
for the mother ship. Fixed: the ridges on How it works and the Overview
(and in `facts.md`), the main network taken as the largest, the
animation skipping walks back and marking the digger, the plain's
quarter outlined, a close-up of one dig over the edge, the sentences it
quoted, the phone tables, the booklet's promise and the repeated-level
call. Left, with reasons: pictures of the figures and a tune player (as
above); a `Bug:` section for the edges (shown on How it works, and the
ship flies over the ridges); the guns in seconds (open in `TODO.md`).
