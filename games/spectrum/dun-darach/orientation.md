# Dun Darach — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/dun-darach.tzx`, the TOSEC tape `Dun Darach (1985)(Gargoyle
Games).tzx` (sha256
15602ee3d46050b2558c6d0d47652e7a036bd824521f5ebf890f6f1b937c2ce8), the
original Gargoyle Games release for the 48K Spectrum. It holds three
files at the ROM's speed, with no loader of its own: `DUNDARACH`
(BASIC), `DUNS` (the loading picture) and `DUNP` (the game).
`media.json` lists them.

## From power-on to play

1. Start ZEsarUX 13.0 as a 48K Spectrum (`kit/skills/spectrum/tool-zesarux`)
   and `smartload` the tape: it types `LOAD ""` and the BASIC loader runs
   by itself.
2. The loader loads the picture onto the screen, then the game, and calls
   it at $6908 (`RANDOMIZE USR 26888`). A breakpoint at PC $6908 stops
   there: `work/entry.sna`, the hand-over, which the listing is built
   from.
3. The game clears the screen and shows its options: 1 enter Dun Darach,
   2 save game, 3 restore game, 4 demo mode. `work/menu.sna` was saved
   here.
4. Key 1 starts play at once, in the street outside the city's first
   door. `work/play.sna` was saved a few seconds into play.

## Steady state

Interrupt mode 1: the ROM's own frame interrupt runs every frame,
counting FRAMES and reading the keyboard into KSTATE and LAST_K, which
the options screen reads. The game reads the keys itself through port
$FE in play (`read_keyboard_rows`). The 48K has no banking. Code and data
fill $6908-$FFFF; the screen buffer for the view is $5E68-$6907, below
the game. Nothing is loaded again during play, except a saved game from
tape (`restore_game`), which loads over $B0D6-$BB81.

## The loader, in a paragraph

The BASIC line sets the border, paper and ink black, clears memory to
26887, loads the picture with `LOAD ""SCREEN$`, sets the colours to
magenta, prints at 0,0 and loads the game with `LOAD ""CODE` before
calling it. Everything is at the ROM's speed and in the ROM's format.
