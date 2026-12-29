# Solomon's Key — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/Solomons_Key_1987_U.S._Gold_cr_Dominators.d64` — a plain 1541 D64
image (174848 bytes, 35 tracks, no error map; the format has no magic
header, and the size is what identifies it), 683 sectors used, no bad
checksums. One file on it:

| File | Type | Size | Loads at |
|---|---|---|---|
| `SOLOMONS KEY/DOM` | PRG | 27125 bytes (107 blocks) | `$0801` |

The name and the `DOM` tag say this is the Dominators crack of the 1987
U.S. Gold release (Probe Software). It is not an original: a cracktro and
a depack chain stand in front of the game, and the game's own bytes reach
memory unpacked, not as the file holds them. No trainer menu appears. The
bottom-left yellow display is a row of idol icons showing lives remaining
(five at the start of round 1), not digits — easily misread as `9999`.

Emulator: VICE release v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`) through
vice-mcp. `tools.py --platform c64 check-emulator`: 57 passed, 0 failed,
so no workarounds apply.

## From power-on to play

1. Attach the image as unit 8 and autostart it (first file). With warp
   on, the load takes about 17 seconds; the KERNAL loads `SOLOMONS
   KEY/DOM` at `$0801` and BASIC runs it.
2. The file opens with a BASIC stub whose line reaches `SYS 2066`
   (`$0812`) — the stub's bytes are deliberately awkward (a line numbered
   1001 with the text `1001 SYS 2066` in its content); a backtrace out of
   BASIC ROM's statement dispatch confirms the SYS is what runs. A
   relocator at `$0812` copies a depacker to zero page and the stack page,
   and the loader at `$082D` moves the packed data up into high memory
   (source page walking down from `$70`, destination from `$FB`, both by
   self-modifying `DEC`). The depacker unpacks the Dominators cracktro,
   which runs at `$C000`+ with its interrupt handler at `$C190`. Allow
   ~25 s from power-on (warp on) for the cracktro to be fully up and
   scrolling.
3. Press **SPACE** (hold it ~1 s; a short tap can fall before the
   cracktro reads its keys). The cracktro exits via a stub at `$0390`
   (sets `$01`=`$37`, `CLI`, `JMP $080D`) into a second depack chain:
   phases at `$03xx`/`$01xx`, a loader pass at `$08xx`, then the main
   depack on the stack page (`$01xx`, ~3.5 s). No disk access happens
   after SPACE — the game unpacks from memory. The depacker's exit at
   `$012B` (`LDA #$37; STA $01; CLI; JMP $080F`) hands over to the game.
4. The game's init at `$080F` (`SEI; LDX #$FF; TXS; CLD; JSR $134F…`)
   sets up the CIAs and the VIC, installs the hardware vectors in RAM —
   IRQ `$FFFE`=`$1569`, NMI `$FFFA`=`$1388` — initialises the sprite
   registers from the table at `$1395` (`JSR $1389`), banks the ROMs
   out, and enables interrupts with `CLI` at `$0823`, then draws the
   title screen: the Solomon's Key logo in multicolor bitmap, `(C) TECMO LTD
   1986 / (C) PROBE SOFTWARE LTD 1987`, a menu box with `probe`
   highlighted, and a status panel. Snapshot `work/title.vsf` here.
   Allow ~6 s after SPACE.
5. Press **FIRE** (joystick port 2). Round 1 draws over the next few
   seconds — the room's blocks appear progressively — and settles into
   steady-state play: the player, keys, fairies and a red demon in the
   brick room, the status panel counting `BNS` down (the label reads
   BNS in the template bytes at $17F0). Snapshot
   `work/play-round1.vsf` here, at a moment looked at on screen.

Snapshots (VICE `.vsf`, saved without ROMs, in `work/`):

| Snapshot | State | PC at save | `$01` |
|---|---|---|---|
| `entry.vsf` | hand-over: game init at `$080F`, stopped at `$0810` | `$0810` | `$37` |
| `title.vsf` | title screen, menu up | `$0F79` (wait loop) | `$35` |
| `play-round1.vsf` | steady-state play, round 1 | scatters `$13xx`–`$29xx` | `$35` |

`work/room-intro.vsf` is left over from an earlier session and is
unverified; the route above does not pass through a distinct room-intro
state.

## The parts

One load, one part: nothing is loaded from disk during play, so there is
no `parts/` folder.

## Steady state

- Interrupts: **a four-band raster IRQ owns the frame.** Init installs
  the hardware vectors in RAM — `$FFFE`=`$1569` (IRQ), `$FFFA`=`$1388`
  (NMI, a bare `RTI` that never fires) — and `CLI` at `$0823` enables
  them; `$01`=`$35` banks the KERNAL out, so the CPU takes the RAM
  vectors directly and `$0314`/`$EA31` are never involved. The handler
  at `$1569` saves A/Y/X, reads the band counter `$12`, and dispatches
  through the split tables at `$1590`/`$1594` to four band routines
  (`$1598`, `$15A5`, `$15B2`, `$15BF`). Each band copies one 34-byte
  sprite table from `$062E`+band×34 to the VIC (routine `$17B0`), writes
  the next band's raster line to `$D012` (94, 148, 202, 40), and exits
  through `$157D`, which wraps `$12` mod 4 and acknowledges the raster
  IRQ in `$D019`. Band 3 also runs the per-frame work: the object update
  at `$15D7`, the music tick at `$C135`, the panel update at `$1FF3`,
  and increments the frame counter `$2F`. The main loop paces itself on
  that counter: `frame_wait` at `$13D4` (called from `$0877`) busy-waits
  until `$2F` reaches 2, then clears it. *Live*: an exec breakpoint at
  `$1569` counts ~400 hits per 2 s in play (four per frame at 50 fps),
  `$2F` advances ~50 per second, and the NMI handler never fires. On the
  cracktro, `$0314` = `$C190` (its own handler, KERNAL in). Sprite
  collision bits latch in `$D019` (read `$7A` in play); how the game
  detects hits is *open* (not yet read).
- Banking: `$01` = `$35` in title and play (LORAM=1, HIRAM=0, CHAREN=1:
  BASIC and KERNAL ROMs banked out, I/O visible, RAM everywhere else);
  `$37` at the hand-over and on the cracktro (all ROMs in).
- Video in play, as last written: `$D011`=`$3B` (bitmap mode), `$D016`=`$D8`
  (multicolour on), `$D018`=`$09`, `$DD00`=`$C6` — video bank
  `$4000`–`$7FFF`, colour matrix at `$4000`, bitmap at `$6000`. A frame
  capture (`work/frame-play.json`) shows **no `$D011`/`$D018` writes all
  frame** — no mode split; the status panels are drawn into the same
  bitmap as the room. The hardware sprites are multiplexed across four
  raster bands by the IRQ band routines above (`$D015` `$80`→`$83`→`$C3`→`$80`
  with per-band X/Y, pointer and colour writes). The title screen is a static bitmap too
  (`work/frame-title.json`: zero writes in a frame), so no text-mode
  charset is in use on any screen reached so far — all text is drawn into
  the bitmap by software.
- Where things sit: game code from `$0801` up (init `$080F`, title wait
  loop `$0F79`, play code seen `$13D4`–`$3B72`), IRQ handler `$1569`
  with its band routines `$1598`–`$15BF` and sprite copier `$17B0`, NMI
  handler `$1388`, zero page heavily used (band counter `$12`, frame
  counter `$2F`), and depacker residue on the stack page
  `$0100`–`$0180` that survives into play (the game's stack stays above
  `$01E7`). The room's graphics live in the bitmap at `$6000` and its
  colour matrix at `$4000`.
- Nothing is reloaded per level from disk; whether room data is unpacked
  from memory per round is open for the coverage step.

## The file, mapped onto memory

The one file loads raw at `$0801` (verified during the boot loader: the
first 32 bytes in memory match the file exactly). Its image is then
consumed by the depack chain: the second depack pass overwrites `$0800`+
with the game. Searched in 16-byte pieces, **no piece of the file survives
verbatim in `entry.vsf`, `title.vsf` or `play-round1.vsf`** (0 of 1695
pieces; no EOR key matches either) — every byte the snapshots hold of the
game arrived unpacked. The file is the boot stub, the loader, the packed
cracktro and the packed game in one; `media.json` lists it.

## The loader, in a paragraph

One file holds everything: a BASIC stub, a relocator, a loader, and the
packed cracktro and game. At boot the stub's SYS reaches the relocator at
`$0812`, which copies a depacker to zero page and the stack page; the
loader at `$082D` walks the packed data up into high memory with
self-modifying page decrements, and the depacker unpacks the Dominators
cracktro, which runs at `$C000` with its own IRQ handler. SPACE exits the
cracktro through a stub at `$0390` into a second chain — a small depack
pass, a loader pass at `$08xx`, then the main depack on the stack page —
which unpacks the game from memory (no disk access) and exits at `$012B`
with `JMP $080F` into the game's init. The depacker's code stays resident
on the stack page during play. None of this is annotated further, by
policy.
