# Paperboy — orientation

How to get from an original disk to the analysed state.

## The image

A G64 of Elite's 1986 PAL disk, `paperboy[elite_1986](pal)(!).g64` in the
C64 Preservation Project's 10th Anniversary Collection on archive.org. It
is not a crack and has no trainer. The disk holds six files: `PAPERBOY`
and `.1` to `.5`.

## From power-on to play

1. Autostart the G64 on a PAL C64 with a true 1541 (`LOAD"PAPERBOY",8,1`).
   The loading picture shows first; the whole load takes about 110 seconds.
2. The loader jumps to `$0834`. A stopping checkpoint there gives
   `work/entry.vsf`, the hand-over, which the listing is built from.
3. The title page appears, then the previous score and the day's best, and
   from the second round the newspaper. `work/attract.vsf`.
4. Fire on port 2 starts the game. The day's name shows and play begins:
   `work/play.vsf`, the start of Monday.

To see another day, load `play.vsf`, write the day (0 to 6) to `$107C`,
set the flags of its obstacles in `piece_active` from the lists at `$10AD`,
and write the day's three colours to `$D021` to `$D023`. To ride through
without falling, write `$60` to `$2378`.

The emulator was the kit's VICE; its full emulator check passed all 57
tests.

## Steady state

- `$01` = `$35`: both ROMs out, the video and sound chips in. The
  interrupt vector at `$FFFE` points at `raster_entry` (`$3B61`), which
  jumps to a handler whose address the one before it wrote.
- RESTORE during play starts a new game; on the text screens it does
  nothing.
- The video chip uses bank 3: screens at `$E000` and `$E400`, characters
  at `$E800` (street) and `$F000` (training course), sprites from `$C000`.
- Nothing is loaded after the start.

## The loader, in a paragraph

`PAPERBOY` loads over the KERNAL's vectors and starts through `$0326`. It
loads `.1` and `.2`, the picture, and shows it, then `.3`, which is copied
to the RAM under the I/O area and the KERNAL, then `.4` and `.5`, by adding
one to the digit in the file's name. Its name field still reads
"KOKOTONI", from Kokotoni Wilf, an earlier Elite game.
