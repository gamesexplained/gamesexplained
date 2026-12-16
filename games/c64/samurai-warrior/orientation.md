# Samurai Warrior — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/samurai_warrior.g64`: the Firebird disk of 1988, PAL, as the C64
Preservation Project dumped it (`samurai_warrior[firebird_1988](pal).zip`
in its 10th Anniversary G64 collection on archive.org). SHA-1
`adf909f9a773a867cfb2f70de5a79d7fdc76305d`, SHA-256
`65135a9f96d6fe0e5fe1815bb9a46c31fb6a7e17c082811b44c9fe94d4bd8f1f`.
It is the original release, not a crack.

The disk's header reads `SAMURAI GMA88`. The directory shows two real files
and six empty decoys:

| File | Type | Size | Loads at | What it is |
|---|---|---|---|---|
| `AS` | PRG | 101 bytes | `$02A7` | autostart: it overwrites the BASIC vectors, loads `GM1` and jumps to `$0334` |
| `GM1` | PRG | 1,226 bytes | `$0334` | the fast loader, which reads the rest of the disk from its own tracks |
| six entries `{01}` × 16 | SEQ | 0 blocks | — | empty names that make the listing look odd |

Everything else (the loading picture and the game) is on sectors the
directory does not name; `media.json` lists them.

## From power-on to play

1. Autostart `work/samurai_warrior.g64` from drive 8 with true drive
   emulation (`kit/skills/c64/steps`, "media"). `AS` runs by itself.
2. The fast loader shows a loading picture while it fills memory, then
   unpacks the game and the title appears.
3. The title shows `USAGI YOJIMBO` and the menu `F1 PRACTICE`,
   `F3 JOYSTICK`, `F7 START`. After about 12 seconds untouched, it plays an
   attract demo. F7 (or fire) starts the game.
4. Snapshots, all in VICE's `.vsf` format (`steps`, "snapshot"):
   - `work/entry.vsf`: the hand-over. The unpacker's last `RTI` lands at
     `$3C2A` with `$01` = `$35`. This is the snapshot the listing is built
     from.
   - `work/title.vsf`: the title menu, a few seconds later.
   - `work/play-start.vsf`: the first screen of play after F7.

The scripts that made them are in `work/scripts/` (`boot.py`,
`handover.py`, `sw.py`).

## Steady state

- Memory: `$01` = `$35` (all RAM, I/O at `$D000`; no BASIC or KERNAL).
  The game switches to `$30` for a moment to swap a tile set with the RAM
  under the I/O area, and back.
- Video: bank 0 (`$DD00` = `$C7`). The status panel at the top uses screen
  `$2400` and the font at `$2000`. The playfield, from line 65, uses two
  screens at `$2800` and `$2C00` (one is shown while the other is shifted)
  with the multicolour character set at `$3000`, 38 columns.
- Interrupts: the raster interrupt runs a chain of handlers through a
  pointer at `$4098` (lines `$FC`, `$12`, `$28`, a line that moves with the
  message window, `$7A`, `$E4`, `$EA`). The CIA 1 timers (IRQ) and the
  CIA 2 timers (NMI) each move one pair of sprites down the screen, so
  each of the four figures is drawn from two sprites reused down its
  height.
- Code sits at `$3800-$6171`, `$6678-$674C` and `$E000-$E82A` (the sound
  driver). Nearly everything else is data: sprite shapes, background
  tiles, the areas' maps, the figures' behaviour scripts, the messages and
  the tunes.
- Nothing is loaded after the start. Every area, both tile sets and every
  tune are in memory from the hand-over on.

## The loader, in a paragraph

`AS` loads `GM1`, which hooks the LOAD vector with its own fast loader. It
loads three blocks from the disk's hidden sectors: the first is the loading
picture and the code that shows it (it calls `$C800`), the second ends with a
call to `$080D`, the third fills the rest of memory. It then restores the
vectors and jumps to `$081B`, a depacker marked `GIC V3.1`. That one moves
its last stage into zero page, unpacks the game over the whole of memory,
sets `$01` to `$34`, and finally pulls `$01` = `$35` and the registers from
the stack and returns from an interrupt to `$3C2A`. So the release is a
picture of a running game, frozen at the title's wait loop. The game's own
cold start, `$3800`, is still in memory, reached from a few bytes of the
developers' boot code at `$0CA9`; starting there gives the same memory but
for 31 bytes of stack, timers and sound-driver state.
