# Robin of the Wood — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`ROBINOTW.T64`, 38,913 bytes, SHA-256
`63948a6e49d04cf35fe7f4431a01525b472cd47b44fc649b1edf02a4474c1147`,
from the contributor's `Robin-of-the-Wood_C64_EN.zip` (Gamebase64 entry
6,409). The header reads `C64 tape image file`, version 0, and its
directory holds one entry:

| File | Load address | End | Length |
|---|---|---|---|
| `ROBIN O.T. WOOD+` | `$0801` | `$9FA2` | 38,817 |

The directory entry's data begins at file offset `$0060`. Gamebase64's
`VERSION.NFO` in the same zip calls this release `Emulators (EMU)`,
cracked and crunched, 153 blocks, loading screen yes, three trainers.
It is not an original: the loading sequence shows an intro and offers
three optional patches before the game starts. Provenance is recorded in
`features.md`, "The copy analysed".

The kit has no reader for a `.t64` (`kit/c64/media.py`), so
`media.json` lists the image as unread and nothing else; the single file
above is from the header by hand (`work/mapfile.py` prints it).

## From power-on to play

1. `python3 kit/scripts/tools.py vice` starts the emulator, then
   `vice.reset()` and `vice.autostart(rpc, "<the .T64>")` from
   `kit/c64/vice.py` attach it and load it. Autostart turns warp on for
   the load.
2. About 25 seconds in, the loading sequence's intro draws
   (`reference/cracktro.png`). Pressing **space** leaves it and the tape
   loads on, the screen blank until the next part.
3. A second screen follows, offering three patches of the loading
   sequence's own, each starting `[N]`
   (`reference/trainer-menu.png`):

   | Key | Option |
   |---|---|
   | F1 | `UNLIMITED LIVES, ROBIN ????` |
   | F3 | `UNLIMITED HEARTS, ROBIN ???` |
   | F5 | `SKIP THE GAME-PICTURE ?????` |

   **Return** leaves it. Return was pressed and none was armed, so the
   snapshot holds the game as published rather than a patched run.
   Whether the three are written into the game's code with their options
   off, which `10-orient` warns can happen, is open: comparing this code
   with another release's is the check, and it has not been made.
4. The loading picture then draws, the game's title screen
   (`reference/title.png`): a bitmap of Robin drawing a bow, the title in
   its own lettering, and a scroller at the top left that is the
   crackers' credit (`BROKEN BY TEC, HI FER, MDY`). **Space** leaves it.
5. The main menu (`reference/menu.png`), in the game's own font:
   `1 keyboard`, `2 redefine keys`, `3 joystick`, `4 start game`.
   **4** starts play.
6. Play begins at once in the forest, with no further prompt, and the
   first screen is the same one on every run: two boots ten seconds
   apart drew it identically. It arrives in strips, drawn as the game
   starts, so a capture in the first seconds catches it half built;
   `reference/play-forest.png` shows it finished. The figure at the
   bottom left is the lives counter, painted into the picture, not the
   player: Robin is the one in the green tunic on the bank.
7. **Move up twice before leaving him.** The start position is low in
   the picture, where the game's creatures reach him, and Robin dies
   while the emulator sits there: two attempts ended on the `game over`
   panel that way. Two presses of up take him to y 119, the bank above
   the path, where the picture stays as it was across ten minutes and
   the only movement is a creature crossing the row below. Do the boot
   and those presses in one script (`work/run_safe.py`), because every
   pause between `4` and the first press is time on the path.
   `work/play-safe2.vsf` is that state at x 184 and
   `work/play-bank.vsf` the same row at x 262; `work/play-safe.vsf` is
   the earlier run's one-press version, from which the measurements
   below were first made.

## Controls

Control port **2**. `$408A` reads `$DC00` and decodes the five lines
into `$33`: 1 up, 2 down, 4 right, 8 left, 16 fire. Note that the value
is not the raw register mask: left and right come out as 8 and 4. Port 1
does nothing, whatever C64-Wiki says.

Driving it from a script, the C64's own bit order is what the port
takes, and getting it wrong is what cost this run an hour:

```python
UP, DOWN, LEFT, RIGHT, FIRE = 0b00001, 0b00010, 0b00100, 0b01000, 0b10000
vice.joy(rpc, 2, RIGHT)      # a held line, read at the next interrupt
vice.joy(rpc, 2, 0)          # release, or he keeps walking
```

Held for 0.5 s, a direction moves Robin 26 pixels up or down and 50
pixels left or right; held through an edge it flips to the neighbouring
screen and he enters from the opposite edge. `work/walk_verify.py` is
the measurement, `work/port1_verify.py` the same on port 1.

## The parts

One load. The tape image holds a single file and the game never asks for
the tape again; whether it reloads anything while playing was not
observed in the time this run had, and `15-parts` would settle it.

## Steady state

Read from the play snapshot the listing is built from (`work/play.vsf`,
193,128 bytes, VICE `.vsf`, saved without ROMs):

| Vector | Value |
|---|---|
| `$01` processor port | `$35`: RAM at `$A000` and `$E000`, so BASIC and **KERNAL out**, I/O in |
| `$FFFE` hardware IRQ | `$8CCC` |
| `$FFFA` hardware NMI | `$8C80` |
| `$0314` KERNAL IRQ vector | `$5414`, which is not code (graphics bytes) |
| `$0318` KERNAL NMI vector | `$6424`, likewise not code |

And the video chip, which says the play screen is a **multicolour
bitmap** and not a character display:

| Register | Value | Meaning |
|---|---|---|
| `$D011` | `$3B` | bit 5 set: bitmap mode |
| `$D016` | `$D8` | bit 4 set: multicolour |
| `$D018` | `$19` | bitmap at `$2000`, colour matrix at `$0400` (the game writes `$18`; the unused bit 0 reads as 1) |
| `$DD00` | `$D7` | VIC bank 0 (port A output; the game never writes it) |

So nothing is drawn with a character set, the menu included: its lettering
is 32-byte pictures copied into the bitmap through the table at `$F0A0`. Sprites come from
`$0800`-`$09FF`, the pointers at `$07F8` reading `$20`-`$27`.

With the KERNAL banked out, `$E000`-`$FFFF` is RAM and the vectors the
processor reads are the two at `$FFFA`/`$FFFE`; the KERNAL's own pair in
page 3 is stale, which is why the first reading of `$0314` leads into
sprite data. `$8CCC` disassembles as a handler: it saves the registers,
clears bit 7 of `$D016`, zeroes `$FA` and `$EA`, copies ten bytes from
`$0002` to `$8CC2`, then calls `$A62B`, `$A0F2` and `$408A` before it
tests `$B8`.

Program-counter samples during play land between `$408A` and `$8D14`,
most often inside `$408A`-`$40D1`, which is the routine `$8CCC` calls at
its `$8CF6`: reading the joystick and turning it into a direction.

The file's own bytes are **not** in memory where its load address says:
searching the play snapshot for the whole 38,817-byte file in 16-byte
pieces finds at most 311 of them equal anywhere, because the release
unpacks it in two stages and the game then overwrites its own low
memory. The chain from `$0801` to `$4000` is the next section, and
`work/entry.vsf` is the image it ends at.

## The hand-over

`work/entry.vsf` is the game at the instant the release's own loader
jumps into it: a stopping checkpoint on the game's first instruction
stops the machine before that instruction runs, so the image holds the
program as loaded and none of it executed. It is 193,128 bytes, saved
without ROMs, and reproducible: `python3 work/entry_from_power_on.py`
boots from a hard reset to the stop in about 90 seconds, and three
captures of it, minutes apart, are byte-identical (0 bytes differ).

| At the stop | Value |
|---|---|
| Checkpoint | a stopping one on `$4000`, armed before the space that leaves the title picture |
| Time from that space | 7.1 s |
| Registers | PC `$4000`, A `$06`, X `$FF`, Y `$00`, SP `$FF`, carry and zero set |
| `$FFFE` / `$FFFA` in the image | `$0351` / `$CA53`, which are not the game's: by play they read `$8CCC` / `$8C80`, so the game writes its own vectors once it runs |
| The game's first instruction | `$4000`: `JMP $8C7D` |

Compared with the play snapshot, `$4000`-`$9FFF` is 99.8 % equal and
`$A000`-`$BFFF` 99.5 %, so the same code is in both images and the
hand-over is where it can be read whole. What play does not hold is
`$0800`-`$087F`, which the game overwrites with sprite bitmaps as it
starts, the rest of `$0880`-`$09FF` in the slots a picture has taken - an
unused slot still holds the file's own bytes, among them a tape routine at
`$0900` that nothing runs (`facts.md`, "The bytes below the game") - the
colour matrix at `$0400`, and 88 stretches of loaded data
(42,443 bytes) the ledger counts as nothing that the hand-over names
when it is given to `listing.py` as `--entry` (`TODO.md`). The ledger
does not count this range either: `game.json` excludes `$080B`-`$08A0`,
the release's loading stages, which no instruction reaches in play — a
counting checkpoint saw none in 30 seconds, where `$4000`-`$40FF` saw
9,377 in five.

## The loader, in a paragraph

The tape image holds one file, `ROBIN O.T. WOOD+`, loading at `$0801` to
`$9FA2`. Its first bytes are the BASIC line `10 SYS 2059`: `$080B` copies
256 bytes from `$9ED3` to `$00F0`, turns the ROMs and the I/O out, and
jumps to `$014E` — a bit-stream depacker running from the zero page, its
table copied from `$9DD3` to `$071C`, its bit source in `$FA`/`$FB`, its
output pointer in `$FE`/`$FF` counting down, and its block count in `$AA`.
When its input runs out it hands over at `$0146`:

```
$0146  LDA #$37
$0148  STA $01
$014A  CLI
$014B  JMP $0820        ; the release's own start-up
```

`$0820` calls `$FF81` (SCINIT), prints character 8 through `$FFD2` and
fills `$D800`-`$DBFF`, and from there the release's front end draws the
cracktro: the picture, the scroller, and a key wait at `$08AB` that leaves
on any key down (`$DC01` against `$EF`). What the key runs is the first of
three copies of one shape, each installing a stub in page 1 and jumping
into it:

| Stage | Stub | What it moves |
|---|---|---|
| cracktro to trainer menu | `$08BF`: 128 bytes, `$0BEF` to `$0100` | that stub copies 59,134 bytes, `$0D20`-`$F41D`, down to `$0801`-`$EEFE`, a page at a time, then `JMP $0810` |
| trainer menu to game | `$0820`: 233 bytes, `$0832`-`$091A` to `$0101`-`$01E9` | that copy puts the game in place and hands over at `$4000` |

The program the first of them lands is a BASIC one, `1991 SYS 2064` at
`$0801`, whose entry at `$0810` immediately copies 160 bytes of helpers
from `$08BE` to `$0197` and jumps into them. The stages are in
`work/cracktro.vsf` (the cracktro, waiting), `work/after-reloc.vsf` (the
first instruction of the trainer menu's program) and `work/title-stage.vsf`
(the same program at the title) — and `work/cracktro_state.py` reaches the
first of them from `work/startup-0820.vsf` in twelve seconds.

The second stub is the one the table names: `LDX #$E9`, `LDA $0832,X`,
`STA $00FF,X`, `DEX`, `BNE`, then `STX $01` (X is 0, all RAM in), `TXS` and
`JMP $0100`. The 233 bytes it lands at `$0100` work the other way: from
`($AE)` to `($FD)`, both pointers stepping back
one byte per iteration, until the source reaches `($AC)`. It replaces
nearly all of RAM — 62,592 of 65,536 bytes differ between the front end's
start-up and the hand-over, 255 of the 256 pages — and its tail hands over
to the game:

```
$0173  LDA #$37
$0175  STA $01
$0177  AND #$06
$0179  CMP #$06
$017B  BNE $017E
$017D  CLI
$017E  JMP $4000        ; the game's own first instruction
```

So the program is packed in two stages, and this is the last of them: the
game's code occupies `$4000`-`$BFFF` — RAM, and the RAM under the BASIC
ROM (`$01` is `$05` at play, BASIC and KERNAL both banked out) — and the
game itself overwrites `$0800`-`$09FF` with sprite bitmaps and
`$0400`-`$07E7` with the colour matrix once it starts. That the game's
image carries a BASIC stub `0 SYS 2061` and a copy routine at `$080D` — a
loader this release never runs, because its own copy hands over at `$4000`
— is the one loose end: whether they are the original release's, carried
in the image, was not established (`TODO.md`).
