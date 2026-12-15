# Tir Na Nog — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: coverage is 100 %, the media ledger has no open item, the Play
tab's port runs in lockstep with the game (`test_play.js`), and the
minisite is built. Gold needs a person's pass over the copy, section by
section; Diamond follows from Gold.

The checker's sample (seed 1984) found 7 of 60 comments wrong, over the
mark; all were corrected with the comments that said the same. An audit
of every comment by fresh checkers, then a new sample, is recommended
(`kit/skills/core/60-verify`, steps 5 and 6).

## Shared with Dun Darach

Dun Darach (Gargoyle Games, 1985) is built on this game's engine, and
another run is analysing it. What this run found that is likely shared,
for that run to check rather than work out again:

- The groups of code each open with a jump table whose first entry jumps
  to the start (`jt_view` $5E24, `jt_draw` $6CFC, `jt_c` $7B0C, `jt_d`
  $891C, `jt_main` $DF82); the other groups call each other only through
  these tables.
- The scene is a 64-line play buffer 34 bytes wide, drawn a column at a
  time from the world's lists and copied to the middle third of the screen
  each pass; walking shifts it four pixels with RLD and RRD.
- The shape table: 4 bytes a shape (offset from the bitmaps' start, height
  in cells with bit 7, width in bytes with the facing in bit 7), and
  `flip_shape` mirroring a bitmap in place when it is needed the other way.
- The hero is drawn with a mask over a copy of what lies under him; the
  OR at `hero_or` is changed by code.
- `print_char` switches CHARS between the ROM's font and the game's for
  each character; texts end with ^ and + starts a new line.
- Save and load call SA-BYTES at $04C6 and enter LD-BYTES at $0562, past
  its start.
- The port's structure (`port/src`, one file per group, `port/test/lockstep.js`)
  may serve as a starting point.

## Leads not on the site

- The scroll "ykwbik mk koibr qehi eixvq hbtxvq": no Caesar shift, Atbash
  or Vigenère with the game's names as keys reads it. Unknown.
- The ogham scroll "UVWXYYVWXZ[\]Q__": the font's strokes run the full
  height of a character, so groups of 4, 5, 2 / 5, 2, 1, 2, 3, 4 strokes
  can be counted but not told apart by side. Unknown.
- The riddles of the quartz, the feldspar and the mica: not read.
- The guardians of the five rooms other than the red one: traced, with
  their floors' colours; only the red room was run.
- What finishing the ogham stone's word ("nene") does.
- The crown: no code found that reads its shape; not checked further.
- The face of Dun Dhomnuil: asks for the oak leaf and gives Nuada's
  sword, traced in `face_ravens`; the face of Cern was run live.

## Ideas

- Mark the hidden treasures' places on the Map tab.
- A widget that types a scroll's text in the game's ogham strokes.
