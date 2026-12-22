# Citadel — orientation

How to get from the contributor's own copy to the analysed state.

## The image

`citadel.g64`, a 1541 disk image in GCR form ("GCR-1541"), 325,814
bytes, SHA-256 `8ee9ea15e200418e55fce768156fe68ddd8f6537bd5b92f4f33229e05fe26d83`,
of the Electric Dreams disk release (1989, PAL). The disk is named
CITADEL and lists BOOT, a decoy entry, `2`, `PROT!`, HELLO, TURBO and
LASTFILE. It shows neither a trainer nor a cracker's intro.

## From power-on to play

1. Attach the image and autostart it. The emulator's checks passed 57 of
   57 (vice-mcp v4.0.0), so no workaround applied.
2. The loader asks "TURBO LOAD (Y/N) ??". Hold Y for about a second.
3. After about 20 seconds the loading picture appears with a tune. Hold
   SPACE: any key goes on. Two unpackers run and the title follows.
4. Fire in port 2 starts a game; fire again leaves "prepare to enter".
5. `work/play1.vsf` is saved about eight seconds later, in the first
   city, with the Monitor on its entry shaft.

`work/entry.vsf`, the hand-over: load a snapshot of the loading picture,
set a stopping checkpoint on `$1000`, press a key. The program counter
stops at `$1000` with `$01` = `$35`. The listing is built from it. It and
the play snapshot agree in every page but the variables, the lids at
`$4280`, the screens and the map at `$8000`-`$9FFF`.

`work/city2a.vsf` to `work/city8b.vsf` were reached by setting
`next_city_flag`, `current_level`, `leaving_level` and `frame_count` in
play, so that the game's own `change_level` ran.

## Steady state

The game is one load: it reads nothing from the disk after `$1000`. The
processor port holds `$35`, all RAM but the I/O chips. The raster
interrupt goes through `$FFFE` to `frame_interrupt`, `multiplex_interrupt`
and, on the title, `title_interrupt`; the split under the score panel uses
CIA 2's timer through `$FFFA`. The main loop is `main_loop`.

## Files and memory

| File | What becomes of it |
|---|---|
| BOOT, `2`, `PROT!`, HELLO, TURBO | the loader; `2` and `PROT!` are one file under two names, the loading screen at `$C000` |
| LASTFILE | unpacks to the loading tune (`$B000`-`$B97C`), its picture (`$CC00`, `$E000`, colours) and the packed game, which unpacks to `$0200`-`$FFFF` |

## The loader, in a paragraph

BOOT starts from the directory's first entry and asks about the turbo.
The loader reads LASTFILE, which unpacks, shows the picture and plays a
tune from an earlier copy of the game's own music driver. A key press
runs a second unpacker signed "2075 TRILOGIC V3.2", then code from
Trilogic's Expert cartridge that puts back zero page and returns to
`$1000`. The unpackers write through the I/O chips as they go, which
leaves CIA 1's time-of-day clock running; the game reads that clock and
never starts it.
