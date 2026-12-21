# IO — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`io[firebird_1988](pal)(!).zip` from the contributor's collection, holding
one G64 (`work/io.g64`, sha256 in `media.json`). It is not the original
disk: it is a freezer-cartridge backup of the PAL release. The directory
holds two files, `AS` (autostart, loads at `$02A7`) and `GM1` (the fast
loader, `$0334`); the game itself is on tracks 19-29 in no file, each
byte EORed with `$D5`, and what is most likely the packed loading picture
on tracks 12-16 (`media.json` has every item and its answer).

## From power-on to play

1. Autostart the image in VICE (`vice.py autostart`, the image is the
   only file needed).
2. The loader shows "System: PAL ... IO Loading ........", then the
   loading picture, then the screen goes grey while the game loads; about
   a minute in, the title screen with the IO logo appears.
3. The freezer stub at `$09D0` (`SYS 2512`) resumes the game at `$6000`
   (`game_entry`). `work/entry.vsf` was taken at that hand-over.
4. On the title, push the joystick (port 2) left for one player and
   press fire. `work/play-level1.vsf` was taken during level 1's carrier
   launch; the listing is built from it, with `entry.vsf` as `--entry`.
5. To reach another level, stop at `$61B3` (the top of play_game's
   loop) and write the level (0-3) to `$0453`, as
   `/mnt/project-files/io/tools/levels.py` does; `POKE 27015,10`
   (`$6987`) makes the ship unhittable.

## Steady state

- IRQ vector `$FFFE` → `irq_panel` `$650C` at raster `$D2`; the NMI at
  `$64E9` (CIA 2 timer) splits the playfield so the ceiling shows the
  flipped character set. ROMs are banked out (`$01 = $35`).
- Playfield: VIC bank 3, screens `$C000`/`$C400` (double-buffered),
  charsets `$C800` (flipped), `$D000` (tunnel) and `$D800` (guardian).
  Panel: bank 2, screen `$B400`, charset `$B800`.
- Code `$6000`-`$B3F4`; music data `$B3F5`-`$B71D`; tiles `$3A00`; maps
  `$5300`-`$5F7F`; levels 2-4's 4 KB of graphics at `$0A00`, `$1A00`,
  `$2A00`, swapped with `$D000`-`$DFFF` by `swap_pages`. Nothing is read
  from the disk after the hand-over.
