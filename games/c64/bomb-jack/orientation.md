# Bomb Jack — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`bomb_jack[elite_1986](pal)(!).zip`, holding a G64 of Elite Systems' 1986
PAL disk, saved as `work/bomb-jack.g64` (sha256 in `media.json`). The
directory, "BOMBDISK", id CH, lists three files: BOMBJACK (238 bytes,
loads at `$01F8`), NB (51,154 bytes at `$082E`) and PL (8,192 bytes at
`$E000`), and the leftover names "BOMBJACK WILFA #0" and "KOKOTONI". No
crack intro, trainer or protection was seen: the game as Elite sold it,
as far as the disk shows.

## From power-on to play

1. Attach `work/bomb-jack.g64` to drive 8 in VICE (vice-mcp v4.0.0) with
   true drive emulation, and type `LOAD"*",8,1`.
2. BOMBJACK loads over the stack, so the KERNAL's LOAD returns into it.
   It loads NB and PL with the KERNAL's own routines and jumps to
   `$0830`. No loader screen; with warp on the load takes seconds, about
   two and a half minutes on a real 1541.
3. The title screen comes up with its scroller and tune, and after about
   six seconds the TOP TEN BOMBJACKERS table. Fire on a joystick in port
   2 starts a game.
4. Snapshots: `work/entry.vsf` at the hand-over, stopped at `$0830`
   once BOMBJACK has loaded NB and PL, with all three files in memory and
   nothing run yet; the listing is built from it. `work/title.vsf` at the
   title screen and `work/play-round1.vsf` in round 1, after fire, are
   the moments the live tests start from.

## Steady state

- In play (`play-round1.vsf`) the IRQ vector `$0314` points at game_irq_top (`$162D`), a raster
  interrupt at line `$32`, with game_irq_bottom at line `$FC`; at the
  title it points at the scroller's interrupt chain (`$098C`). The game runs twice a frame inside the two play interrupts.
  The NMI vector `$0318` points at nmi_restart (`$140C`), so RESTORE
  starts the program again.
- Video bank 1 (`$4000-$7FFF`); play shows screen `$5000` with character
  set `$4800`, the title screen `$5400` with `$4000`.
- Code and data `$0830-$3F3B`, music `$7448-$96FA`, graphics and maps up
  to `$FFFF`, with the background maps under the KERNAL and character
  sets under the BASIC ROM (`facts.md`, Memory layout).
- Nothing is reloaded: once NB and PL are in, the game never touches the
  disk again. Each round copies its background's character set to
  `$4800` and draws its picture from the maps.

## The loader, in a paragraph

BOMBJACK is 238 bytes at `$01F8-$02E5`: it overwrites the top of the
stack, so the KERNAL's LOAD returns into its own code, which sets up the
file names NB and PL, loads each with the KERNAL's LOAD from drive 8 and
jumps to the game at `$0830`. Not annotated further, by policy.
