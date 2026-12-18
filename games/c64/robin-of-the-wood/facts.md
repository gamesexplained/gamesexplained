# Robin of the Wood — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code in the snapshot named in `orientation.md`
(`work/play-forest.vsf`). A fact marked *longplay* comes from watching
someone else play the game to its end - DerSchmu's "C64 Longplay - Robin
Of the Wood", https://www.youtube.com/watch?v=pbJMj1vH1rY, watched by the
contributor, who reported what it showed on 15 December 2026 - and is an
observation of the game in play, not a reading of the code or of this
run's own emulator. **The recording is tool-assisted**, its own description
says so, so its route is chosen rather than stumbled on: it says what a run
*can* do (finish with three arrows and nothing else, walk past the hermit,
never meet the Witch), and it says nothing about what a person playing
without tools will meet. A fact marked *documentation* comes from the
game's own instructions, one page the contributor downloaded from Lemon64
on 15 December 2026, whose text is uncredited there; the quotes in "What
the documentation says" are its words.

This is a Bronze run. It read the interrupt handler and the routines it
calls, exercised the controls live, and followed the map and the picture
library the screens are drawn from; the rest of the machine is open
(`TODO.md`).

## Build

| Thing | Value |
|---|---|
| Release | Gamebase64 6,409, `ROBINOTW.T64`, a cracked tape release of one file (see `features.md`, "The copy analysed") |
| Image | `ROBINOTW.T64`, 38,913 bytes, SHA-256 `63948a6e49d04cf35fe7f4431a01525b472cd47b44fc649b1edf02a4474c1147` |
| Emulator | VICE through vice-mcp, release v4.0.0, `v4.0.0-linux-x86_64-gui.zip`, `check-emulator` 57 of 57 on Ubuntu 26.04 |
| Disassembler | regenerator2000 0.9.20 from crates.io, built with cargo 1.100.1 |
| Snapshot the listing was built from | `work/play-forest.vsf`, 193,157 bytes |
| The hand-over the listing is given as `--entry` | `work/entry.vsf`, 193,128 bytes |

The two libraries the v4.0.0 Linux release needs and Ubuntu 26.04 no
longer ships (`libFLAC.so.12`, `libportaudio.so.2`) were unpacked into
`tools/vice-libs/`; the launcher found them and the checks passed.

## Memory layout

| Thing | Where |
|---|---|
| Interrupt handler | `$8CCC`, the address in the RAM vector at `$FFFE` |
| Its ten-byte copied block | `$8CC2`, refreshed from `$0002` every interrupt |
| Joystick decode | `$408A`, the joystick path, taken when the mode byte `$30` is not zero |
| Keyboard scan | `$412E`, the other path, taken when `$30` is zero: it selects a column on `$DC00` and reads `$DC01` against the masks at `$4154`, the codes at `$4159` |
| Decoded direction | `$33`; `$2F` keeps its top three bits and takes `$33` in the low five (`$40C8`-`$40CF`) |
| Colour and screen matrix | `$0400`, from `$D018` bits 4-7 in the play snapshot |
| Bitmap | `$2000`, from `$D018` bit 3 while `$D011` bit 5 is set (bitmap mode) |
| Sprite graphics | `$0800`-`$09FF`, the pointers `$07F8`-`$07FF` read `$20`-`$27` |
| Voice-3 sound effect | `$A62B`, its two work bytes at `$A679` and `$A67A` |
| Per-frame pacing routine | `$A0F2`, counting `$46` and testing bit 6 of `$4F` |
| The loaded file's bytes | **not** at `$0801` where the tape's one file loads; the release unpacks it in two stages and the game then overwrites its own low memory (see "The loader and the hand-over") |

## The loader and the hand-over

- The tape's one file, `ROBIN O.T. WOOD+`, loads at `$0801` and its first
  bytes are the BASIC line `10 SYS 2059`.
- `$080B` copies 256 bytes from `$9ED3` to `$00F0` (the bootstrap runs
  `$080B`-`$081B`), turns the ROMs and the I/O out with `INC $01`, and
  jumps to `$014E`: a bit-stream depacker running from the zero page, its
  table copied from `$9DD3` to `$071C`, its bit source in `$FA`/`$FB`, its
  output pointer in `$FE`/`$FF` counting down, its block count in `$AA`.
- Its input exhausted, the depacker restores the default banking and hands
  over at `$0146`: `LDA #$37`, `STA $01`, `CLI`, `JMP $0820`. `$0820` is the
  release's own start-up — `JSR $FF81` (SCINIT), `LDA #$08` / `JSR $FFD2`,
  a fill of `$D800`-`$DBFF` — and the cracktro is what it draws. The
  trainer menu and the title picture are a second program, brought in after
  the cracktro: `$0820` holds a copy loop there (`LDX #$E9`, `LDA $0832,X`,
  `STA $00FF,X`), different from the start-up's code, and the routine that
  puts it there was not found.
- The space that leaves the title picture runs the stub at `$0820`, which
  copies 233 bytes (`$0832`-`$091A`) down to `$0101`-`$01E9`, sets `$01` to
  `$00`, the stack pointer to `$FF` and jumps to `$0100`. That is a copy
  that steps two pointers back one byte at a time, from `($AE)` to
  `($FD)`, until the source reaches `($AC)`. Between the front end's start-up and the
  hand-over 62,592 of 65,536 bytes differ (255 of 256 pages), so it replaces
  nearly all of RAM. Its tail at `$0173` is `LDA #$37`, `STA $01`,
  `AND #$06`, `CMP #$06`, `BNE`, `CLI`, `JMP $4000`.
- `$4000` holds the game's first instruction, `JMP $8C7D`, which runs into
  the code beside the interrupt handler at `$8CCC`. `work/entry.vsf` is the
  machine stopped before that instruction: PC `$4000`, A `$06`, X `$FF`,
  Y `$00`, SP `$FF`, carry and zero set. Three captures, minutes apart, are
  byte-identical. The image's `$FFFE`/`$FFFA` read `$0351`/`$CA53`, which
  are not the game's: by play it has written `$8C80`/`$8CCC` there.
- The game's own code is at `$4000`-`$BFFF`: RAM, and the RAM under the
  BASIC ROM. The hand-over and the play snapshot agree there, 99.8 % of
  `$4000`-`$9FFF` and 99.5 % of `$A000`-`$BFFF`, and agree byte for byte on
  every routine this run has read: `$408A`, `$8CCC`, `$A0F2`, `$A62B`.
- What the hand-over holds and play does not is the game's start-up:
  `$0800`-`$09FF` and the colour matrix at `$0400`-`$07E7`, which the game
  fills once it runs.
- **The game's own start-up, carried in and never run.** The image this
  release unpacks begins at `$0801` with the BASIC line `0 SYS 2061`
  (`$0803`-`$080A` is line 0, the `$9E` SYS token and `2061`; the link at
  `$0801` points at `$0800`, where two zero bytes end the program). Behind
  it the image holds a chain whose pieces only meet each other once they
  have moved, which is what makes it the game's own and not a stub:
  - `$080D` copies its own seven pages, `$0800`-`$0EFF`, to `$F900`-`$FFFF`
    where the KERNAL sits, and relocates 187 bytes from `$083C` to `$033C`:
    a page swapper that exchanges `$CA00`-`$CFFF` with `$F900`-`$FEFF` with
    the ROMs out (`$01` = `$35`) and puts `$37` back. After both, `$CA00`-
    `$CFFF` holds the image's `$0800`-`$0DFF` and `$FF00`-`$FFFF` its
    `$0E00`-`$0EFF` page.
  - `$0900` is written to run from `$CB00`, where the swap puts it, and it
    calls `$09EB` and `$09F6`, which are `$CBEB` and `$CBF6` after the same
    move. It sets `$01` to `$05`, the RAM interrupt vector at `$FFFE` to
    `$CC07`, SID volume `$0F` and the three voices, CIA1's timer and
    `$D011`, then `CLI`, spends a 255 by 255 delay calling `$CBEB` — a
    handshake that waits for `$AB` and parks a value in `$A8` — and jumps to
    `$CA6B`, the second routine in the block it moved (`$086B`).
  - `$0A00` is `JMP $8C7D`, the game's first instruction.
- **This release runs none of it.** Its loader lays the same image out
  `$3600` higher: the image's `$0A00`-`$0EFF` appears in
  `work/play-forest.vsf` at `$4000`-`$44FF` with 12 of its 1,280 bytes
  different, and each of those is a byte the code there reads and writes at
  run time (`$4020` and `$4021` are the entry's own counter). So `JMP $8C7D`
  sits at `$4000`, where the hand-over goes, and neither the stub, the
  swapper nor the start-up is entered: `$0800`-`$09FF` at play is the sprite
  bitmap and `$0A00`-`$0DFF` is zero.
- **Open on it.** The vector the start-up writes, `$CC07`, would be the
  image's `$0A07`, four bytes past the entry and not the start of anything
  that decodes as a handler; whether the image this release unpacks was
  already patched, or the vector means something else in the original's
  layout, is not established. `$0837`-`$083B` and `$08F7`-`$08FF` decode as
  nothing, so the low pages are not one contiguous routine. Whether Odin
  shipped this chain or a cracker wrote it cannot be told from one release.
- The listing names 32 stretches of loaded data (1,737 bytes) that the
  ledger does not count, because `listing.py` was given both snapshots
  (`--entry work/entry.vsf`); the number falls as each is named. Saying what
  each is remains open (`TODO.md`).
- The cracktro's key wait is `$08AB`-`$08B2`: it reads `$DC01`, compares with
  `$EF` and jumps back until a key is down. On that key it does `SEI`,
  `JSR $FF81` (SCINIT), `JSR $FDA3` (INITAT), `JSR $FD15` (RESTOR), `CLI`,
  copies 128 bytes from `$0BEF` to `$0100` and jumps there.
- The 128 bytes at `$0100` are a relocator: `SEI`, `INC $01` (the ROMs and the
  I/O out), then page after page from `$0D20` up stored at `$0801` up, the two
  operands at `$0107` and `$010A` incremented each pass, until the
  destination page is `$EF`. That moves 59,134 bytes, `$0D20`-`$F41D`, down to
  `$0801`-`$EEFE`. Then `DEC $01`, `CLI`, `JMP $0810`. Against
  `work/cracktro.vsf` the block matches on all 59,134 bytes, and the relocator
  on 126 of its 128 (the other two are its own incremented operands).
- What lands is a BASIC program: `$0801` reads `1991 SYS 2064`, and its entry
  at `$0810` copies 160 bytes of its own helpers from `$08BE` to `$0197` and
  jumps to `$0106`. The trainer menu and the title picture are that program.
  So the release reaches the game through three copies of one shape: install a
  stub in page 1, jump into it, and let it move the next stage into place.
- The ledger counts 4,234 bytes after `game.json` excluded `$080B`-`$08A0`
  (the release's loading stages): it is the bootstrap at `$080B`, the front
  end's start-up at `$0820` and the game's unused stub and copier at
  `$080D`-`$0836` at different moments, and in play it is zero to `$087F`
  and sprite bitmap from `$0880`. A counting checkpoint on the range saw
  no hit in 30 s of play, against 9,377 on `$4000`-`$40FF` in five.

- **The helpers at `$4000`.** The game's own page of support code, read
  rather than guessed at: `$4000` is a three-byte `jmp startup_vectors`
  at `$8C7D`, the entry the loader hands over to; `random` at `$4003`
  counts a sixteen-bit number at `$4020`/`$4021`, carries its wrap into
  the high byte, holds the high byte under `$CF`, and folds the pair with
  the timer at `$DC04` and a byte of `$81CA` into what it returns. Five
  copies of one four-instruction routine add the byte in A to a
  sixteen-bit pointer - `$4036` for `$02`/`$03`, `$4044` for `$04`/`$05`,
  `$4052` for `$06`/`$07`, `$4060` for `$08`/`$09` and `$406E` for
  `$0A`/`$0B` - and the game calls `$4036` from twelve places.
- **The fills, the pause and the keyboard.** `$40D2` fills the thousand
  bytes of screen memory from `$0400` with `$2E` and `$40F1` fills colour
  RAM from `$D800` with `$28`, each in four chunks of 250 stepped by
  `$4036`, and three places call each. `$4111` is the game's pause: the
  byte in A says how many rounds of 256 passes of two `nop`s, and seven
  places call it. `$412E` scans five keys of the keyboard matrix into
  `$2F`, one bit a key, through the three five-byte tables at `$414F`,
  `$4154` and `$4159`; `$4162` splits the byte at `$415E` into hundreds,
  tens and ones at `$415F`-`$4161`. `$4190` clears `$2000`-`$3FFF` by
  patching its own store operand at `$419D`/`$419E`, eight thousand bytes,
  and four places call it.
- **The eight masks.** `$402E` holds `$80` down to `$01`, one bit a mask,
  and two routines read them as a table: `mark_area` at `$CDA6` sets one
  bit of the covered map at `$1C70` for the half-column Robin stands in,
  and `area_percent` at `$CDB6` tests all twenty bytes and all eight bits
  through it to count how much of the wood has been walked. Searching for
  the address in every absolute addressing mode is what found them: the
  first search, over the plain `lda`/`sta` forms alone, found none.

## The bytes below the game

Nothing below `$0801` is loaded: the tape's one file starts there. What
the play snapshot holds under it is what the game wrote as it ran, with
one exception, a page of tape routine that nothing reads and nothing
calls. Every screen runs the same three routines in order: `$8E3E` calls
`$8D72` (the video set-up), then `$8D31` `screen_setup`, then `$8D4A`
`start_play`.

| Address | What it holds | Written by | Read by |
|---|---|---|---|
| `$0000`-`$00FF` | the game's variables | `$4215` clears `$0002`-`$00FF` at every screen, keeping `$30` through the patch it makes at `$4225` | the whole game |
| `$0200`-`$02FF` | each byte's bits in reverse order | `$96E1`, 256 entries, at every `screen_setup` | nothing found |
| `$0300`-`$03FF` | each byte's four pixel pairs, rearranged | `$96B0`, 256 entries, at every `screen_setup` | `$96FA`, turning a picture round |
| `$07F8`-`$07FF` | the eight sprite pointers, `$20`-`$27` | `$9A4B` and `$9A50` (Robin's pair, `$20`/`$21`), `$B0C3` (`$22`-`$27`, the characters') | the VIC-II |
| `$0800`-`$09FF` | the eight sprites' data | `$9E19` copies Robin's 128 bytes in, `$B126`, `$B16E` and `$B1B9` a character's | the VIC-II |
| `$0A00`-`$0FFF` | twelve of Robin's thirteen attack pictures, turned round | `$96FA`, at every `screen_setup` | `$9B90` |
| `$1000`-`$1FFF` | the work area | `$4229` zeroes all sixteen pages at every `screen_setup`, then the game builds what it needs | the game |

- **The sprite pointers name `$0800`-`$09FF`.** `$07F8`-`$07FF` read `$20`
  to `$27` in the play snapshot, and `$DD00` reads `$97`, which puts the
  VIC's bank at `$0000`-`$3FFF`, so pointer `$20` is `$0800` and each step
  of one is 64 bytes. Sprites 0 and 1 are Robin's pair; sprites 2 to 7 are
  the three character slots, at `$0880`, `$0900` and `$0980`, two sprites
  each. `$D015` reads `$0F` at play, which is Robin and one character's
  pair switched on.

- **`$0900`-`$09FF` is a tape routine that nothing calls.** It sets device
  1 and calls SAVE (`$FFD8`) for the block at `$CC49`, then silences the
  SID, sets CIA2's timer A to `$0096` and plays a delta-coded stream from
  the tables at `$CE00` and `$CF00` out through `$D401`, with the NMI
  vector at `$CC07`. The routines it calls are not where it expects them:
  `$CBEB` and `$CBA2` land in the middle of two of the game's own, so it
  was written for a memory image this one does not match. No instruction
  in the image names the page, the game's entry is `$4000`, and the
  release hands over to it from `$08DB`. `work/low_memory.py 4` booted
  the tape from power-on through the cracktro, the trainer menu, the title
  and the menu into play with a checkpoint on the page and saw it run not
  once, while the checkpoint on `$4000` stopped the run at the hand-over
  as it should.

- **The page is also two sprite slots.** `$B16E` copies a character's 128
  bytes over `$0900`-`$097F` and `$B1B9` over `$0980`-`$09FF`, so the tape
  routine's bytes stay only while those slots are empty. The rest of the
  sprite area is the same: what the game draws over is gone, and a slot no
  picture has taken keeps the file's bytes.

- **`$0A00`-`$0FFF` is Robin turned round.** `$96FA`, called from `$8D43`,
  walks the thirteen attack pictures the table at `$83E5` names (`$841D`
  to `$8B4D`), sends each byte through the pixel table at `$0300` and
  stores the 128-byte result where the table at `$8401` says: `$0A00`,
  `$0A80`, `$0B00` and so on to `$0F80` for the first twelve, and `$FDE0`
  for the thirteenth. `$972F` then swaps the first and third byte of every
  three-byte row, which mirrors the picture. `$9B90` picks between the
  two: the step-left routine at `$995A` stores 2 in `$981B` and the
  step-right routine at `$993A` stores 1, and when `$9B90` reads 2 it
  patches the source of the copy at `$9E19` from the `$83E5` entry to the
  `$8401` one, so a swing to the left is drawn from the mirror and a swing
  to the right from the picture itself.

- **The work area is cleared before every screen.** `$4229`-`$424A` stores
  zero over pages `$10` to `$1F`, and every table the game keeps there is
  built afterwards: the row table at `$126C` by `$92F1`, the picture lists
  at `$1294` by `$8DA2`, the row buffer at `$1000`-`$105F` by `$9605` and
  `$9670`, and the three character records at `$1934`, `$19B4` and `$1A34`.
  What the file carries there is gone before the game reads the area.

- **The ledger counts none of the four.** `game.json` excludes `$0000`-
  `$00FF`, `$0200`-`$03FF`, `$0A00`-`$0FFF` and `$1000`-`$1FFF`, each
  because the game writes or clears it before anything reads it, and
  coverage was 85.4 % on 17 December 2026, 37,152 of 43,509 bytes, and the coverage pass of 18 December 2026 closed the rest: 100.0 %, 45,116 of 45,116 bytes. The
  sprite area at `$0800`-`$09FF` stays counted, because the game does not
  write all of it: what the file holds in a slot no picture has taken is
  still there.

## The zero page

The game's own variables live at `$0000`-`$00FF`, and the listing names
205 of the addresses between `$01` and `$FF` (18 December 2026). Two
things shape the area. The first is that it is cleared: `$4215` stores
zero over `$0002`-`$00FF` at every screen, and it saves the one byte it
means to keep by patching itself, `$30` written over the operand of its
own `lda #$FF` at `$4225` before the clear and read back into `$30` at
`$4226` after it. The second is that most of the area is scratch: a
routine loads a pointer or a counter where it needs one, and nothing
expects to find it there later. The interrupt knows this, and copies
`$02`-`$0B` aside at `$8CE5` before its work and puts them back at
`$8D14`.

Twelve of the addresses are six 16-bit pointers for copying, `$02`,
`$04`, `$06`, `$08`, `$0A` and `$14`, with an adder apiece at `$4036`,
`$4044`, `$4052`, `$4060`, `$406E` and `$407C`: the adder takes a byte in
A, adds it to the low half and carries into the high. Nothing keeps one
meaning in a pair. `$02`/`$03` is the screen fill at `$40D2`, a picture
source at `$A712`, a sixteen-byte copy at `$AE51` and the column a wipe
reads at `$C1EF`. The listing names each pair for what it is, a copy
pointer, and its comment says where each routine points it.

| Name | Address | What it holds |
|---|---|---|
| `map_column`, `map_row` | `$87`, `$88` | his place in the 16 by 20 table of screens |
| `robin_x`, `robin_y` | `$75`, `$76` | his place in the play area, the position a step has reached |
| `robin_step_x`, `robin_step_y` | `$8C`, `$8D` | the position a step is trying, copied out of `$75`/`$76` and back when the step stands |
| `walk_direction`, `walk_frame`, `walk_kind` | `$94`, `$74`, `$93` | which way he is walking, how far into the walk picture, which run of pictures |
| `input_bits` | `$2F` | the five controls, one a bit: 1 up, 2 down, 4 right, 8 left, 16 fire |
| `input_mode` | `$30` | keyboard when zero, control port 2 when not |
| `stick_direction` | `$33` | the stick's five lines decoded into that same five-bit code |
| `lives`, `energy` | `$5D`, `$F7` | three at the start; 38 points, five off for each harmful cell stepped on |
| `arrows`, `magic_arrows` | `$D7`, `$D6` | the quiver, and the three magic arrows the win needs |
| `weapon` | `$A9` | bit 0 the sword, bit 1 the bow |
| `attack_picture` | `$AA` | the run of attack pictures: 0 the bow, 4 a plain swing, 8 the sword |
| `swing_running` | `$A8` | a swing is painting its frames |
| `area_percent`, `overall_score` | `$3E`, `$3F` | the two numbers the game-over panel prints |
| `run_over`, `run_result` | `$D3`, `$D4` | the run has ended, and `$FF` for the win against 0 for a game over |
| `play_running` | `$B8` | the play loop is running; the interrupt does no play work without it |

- **`$30` is two flags in one byte.** `read_joystick` tests it at `$4090`
  and takes the keyboard path at `$412E` when it is zero and the joystick
  path at `$4097` when it is not, and `play_strips` tests the same byte at
  `$AB38` to choose one of two pairs of strips round the play row, so the
  panel and the control are switched together. `play_video_setup` puts
  `$FF` here at `$8D7D` as the video is set up, the title menu's two
  entries at `$AC16` and `$AC1E` switch it to 0 and back, and `$4215` is
  the one byte the screen clear keeps.
- **The picture decoder writes `$70` where it meant `$71`.** At
  `$95D1`-`$95D7` it loads `$C8` and `$10` and stores each into `$70`, so
  the pointer it is building for the second half of the buffer holds `$10`
  and whatever its high byte already held, never `$10C8`. Nothing reads
  the pair afterwards and the tail at `$9642` works on `$10C8` by absolute
  address, so the slip does no harm: it is a copy of the two stores above
  it that kept the wrong operand.
- **Five bytes are written and never read.** `$38` and `$39` take a copy
  of his x and y in the ground test at `$99E0`; `$8E` is cleared after a
  step at `$98F9`; `$EC` is set to `$30` when a warp lands at `$BF93`; and
  `$EF` takes the last kind of the carried list at `$CBF7`. Each is left
  in the listing as the address it is, named for what the code does to
  it, with the comment saying nothing reads it. `$DE`, cleared when the
  Witch's screen is armed at `$9352`, is the sixth.
- **Two pointers the game never uses.** The pair at `$14`/`$15` has its
  adder at `$407C`, which nothing calls, and no instruction reads or
  writes either byte. `$11` has no access at all: the symbol there stands
  for a pattern the disassembler saw in bytes that are not code.

## Timing

- The handler runs from the processor's own vector, not the KERNAL's:
  `$8CCC` is entered through `$FFFE` because the KERNAL is banked out
  (`$01` reads `$05`).
- `$A62B` steps the voice-3 frequency once per interrupt by `$A67A` and
  stops when `$A679` reaches zero (`$A669`-`$A675`), which is about 50
  steps a second on a PAL machine. That rate was not measured.

## Controls

- `$408A` first tests `$30`, the input mode. Not zero (255 at play) and it
  reads `$DC00`, CIA1 port A, which is **control port 2**, masks `$1F` of
  its inverted value (`$4097`-`$409C`) and decodes the five lines into
  `$32`, then into `$33` (`$409E`-`$40C6`). Zero and it takes `$412E`
  instead, which drives the keyboard matrix itself: it selects a column
  on `$DC00` and tests `$DC01` against the masks at `$4154` with the
  codes at `$4159`, ORing each hit into `$2F`.
- `$33` holds one of five values, one per line, measured live: **1** up,
  **2** down, **4** right, **8** left, **16** fire. The lines are the
  C64's own order on `$DC00` (bit 0 up, bit 1 down, bit 2 left, bit 3
  right, bit 4 fire) with left and right mapped to 8 and 4 rather than
  4 and 8, so a reader comparing the register with `$33` must not expect
  the raw mask.
- Port 2 is what the game listens to: held line by line, each of the four
  directions moved Robin's sprite, and port 1 held the same way moved
  nothing (`work/walk_verify.py`, `work/port1_verify.py`).
- **A diagonal on the stick is passed through, and the game has a step for
  each of the four.** `$4097`-`$40C6` permutes the five lines of `$DC00`
  and stores the result in `$33`: bit 0 up, bit 1 down, bit 2 left and bit
  3 right become 1, 2, 8 and 4, and a stick held on two lines sets both
  bits, so up and right reads `$33` = `$05` and `$2F` = `$05`. `walk_step`
  indexes its step table with that nibble, and entries 5, 6, 9 and 10
  point at `$997A`, `$9981`, `$9988` and `$998F`, eight bytes each: two
  calls of the single steps and a return. Held live at `work/play-forest.vsf`,
  one second of up and right took `$75` from 80 to 97 and `$76` from 66 to
  49, and one press ran `$9900`, `$993A` and `$997A` 17 times each
  (checkpoints, 22 December 2026). The listing carried those 28 bytes as a
  gap until they were typed as code.
- C64-Wiki says port 1. The code says port 2, the live test says port 2,
  the game's own documentation says "the joystick in port 2", and
  Gamebase64's entry for this release says port 2 as well.
- **RETURN pauses, CTRL ends the game.** `pause_key` at `$8F47` drives
  `$DC00`'s bit 0 low and tests `$DC01`'s bit 1, which is row 0 column 1 of
  the matrix in `kit/skills/c64/c64-reference` - RETURN - and clears `$B8`
  while it is held: the interrupt tests it at `$8CF9` and skips its
  per-frame work, so play and the joystick freeze while the music goes on.
  The routine then waits for the key to come up, waits for it to go down
  again and sets `$B8` back to 1, so a press pauses and the next one
  resumes. `$8F17`, called every pass of the play loop from `$8EE6`, drives
  row 7 and tests column 2 - CTRL - and sets `$D3` = 1 with `$D4` = 0, the
  game-over ending, so that key ends the game at once. *Live*:
  `work/pause_keys.py` held each key from the safe snapshot: RETURN took
  `$B8` from 1 to 0, CTRL set `$D3` to 1, and 3, SPACE and Q left both
  alone. The documentation lists RETURN as "Pause/Restart Game" and says
  nothing of CTRL; C64-Wiki's "Enter pauses, CTRL restarts" is what the
  machine does.

- **The mode byte draws as well as reads.** `$30` is what `$408A` tests to
  choose the keyboard path or the joystick, and `play_strips` at `$AB38`
  reads the same byte to choose one of two pairs of 24-byte strips above
  and below the play row, so the panel shows the control the game is
  listening to. Three places write it: `play_video_setup` puts `$FF` in it
  at `$8D7D`, and the title menu's entries at `$AC16` and `$AC1E` switch it
  to 0 and back. Those two entries were called `music_off` and `music_on`
  until 18 December 2026, from a comment that read their call to
  `play_strips` as a music switch; nothing in the music player reads `$30`,
  which keeps the tune in `$46`-`$53`.

## Graphics

- The play screen is a **multicolour bitmap**, not a character display:
  `$D011` reads `$3B` (bit 5 set, bitmap mode), `$D016` reads `$D8` (bit
  4 set, multicolour) and `$D018` reads `$19` with `$DD00` `$97`, which
  puts the VIC in bank 0 and names the bitmap at `$2000` and the colour
  matrix at `$0400`.
- So there is no character set in use at play, and nothing a text reader
  could read there. `game.json`'s `video` block stays empty: the plan to
  fill its `charset` field from `$D018` assumed a text screen, and this is
  not one. The menu is the text screen, so that field waits for a menu
  snapshot.
- Sprites: the pointer block at `$07F8`-`$07FF` reads `$20`-`$27`, so
  sprite graphics sit at `$0800`-`$09FF`. Up to four were enabled at once
  at play: 0 and 1, and then 2 and 3, each pair at one x with its y 21
  apart. Robin is sprite 1, whose graphic is at `$0840`: a 24 by 21
  multicolour figure in green, brown and pink
  (`vice_sprite_inspect`). Sprite 0, at `$0800`, moves with him and
  always sits 21 rows above at the same x; its bitmap holds nothing but
  its last three rows, so it draws the few pixels that fall just over
  his head, and the two cells together are the one figure. Held on the
  stick, both moved by the same amount every time, which is what makes
  them one figure rather than two.
- **A multicolour sprite's pixel pairs, measured, not recalled.** The
  play screen runs with `$D025` = `$09`, `$D026` = `$0A`, `$D027` =
  `$D028` = `$05` and `$D021` = 0, the values `new_game` writes at
  `$9A73`-`$9A82`, read back from the running VIC-II through the
  emulator's monitor. Which pair takes which register comes from the
  game's own picture: Robin's window at `$0800` holds 51 pixels of `%01`,
  34 of `%10` and 14 of `%11`, and the same window in the emulator's
  screenshot holds 51 brown, 34 green and 14 light red, so `%01` is
  `$D025`, `%10` the sprite's own colour and `%11` `$D026`
  (`work/sprite_colours.py`, which fails on any other arrangement;
  VICE 3.10 through vice-mcp v4.0.0, 17 December 2026). Robin's tunic is
  therefore the green of `$05`, his hood the brown of `$09` and his face
  the light red of `$0A`, which is what the play screen shows, and the
  Graphics tab draws the shapes in those three.
- **Each character slot's own colour.** The placing code stores one byte
  into a pair: `$0F` at `$B41B`, `$02` at `$B50A` and `$01` at `$BA45`,
  written to `$D029`/`$D02A`, `$D02B`/`$D02C` and `$D02D`/`$D02E` at
  `$B11B`, `$B163` and `$B1AE`. The shared pair `$D025`/`$D026` is
  Robin's, so a character is brown, light red and its slot's own colour.
  Which of the three kinds reads which of the sixteen pictures is not
  read: the tables at `$69BD` (twelve) and `$69E5` (four) are named by
  the draw code, and the character records that choose them are not
  followed to a kind here.
- **The characters' picture data is built in three 128-byte windows.** Each
  slot's window is at `$1934`, `$19B4` or `$1A34`, filled by
  `copy_character_picture` at `$B44A` from the 104-byte pictures of the
  bank at `$69FD`-`$707C` after clearing the 24 bytes in front of it
  ("The picture banks the figures come from"), and `$B0EE` copies the
  window straight into the sprite data at `$0880`, `$0900` or `$0980`
  when the slot is placed.
- The status panel along the bottom of the play screen — arrows, Robin's
  head, the number of lives, and the arrow indicator — is painted into
  the bitmap, not drawn with sprites: it is there in every play frame
  captured, no sprite is enabled anywhere near it, and it does not move
  when Robin does. "The status panel", below, has the code that draws
  it.

## The status panel

- The bottom of a play screen carries four pictures painted into the
  bitmap, over character rows 21 to 24, the lowest four of the screen:
  one arrow for each magic arrow held, stacked down columns 0-5
  (`$C705` clears the four rows from `$3A40` down and then copies the
  48-byte picture at `$794F` once for every one of `$D6`);
  Robin's head at columns 6-7 of rows 22 and 23 (`$C67B`); the number
  of lives at columns 8-9 of the same two rows (`$C67B`); and the
  ordinary arrow indicator at columns 10-12 of all four rows
  (`$C7C0`). A row of the bitmap is 320 bytes and a character cell 8,
  so 16 bytes from `$3BB0` fill columns 6 and 7 of row 22, and `$3BB0`
  plus `$140` is the same two cells one row lower. None of it is a
  sprite.
- `$C67B` draws the head and the number and sets the colours of both.
  The head is 16 bytes from `$797F` to `$3BB0` and 16 from `$798F` to
  `$3CF0`: a 16 by 16 multicolour picture cut in two, the upper half at
  `$797F` and the lower at `$798F`. Its colour cells take `$A9` in the
  colour matrix (`$0776`, `$0777`, `$079E`, `$079F`) and 5 in colour
  RAM (`$DB76`, `$DB77`, `$DB9E`, `$DB9F`), which is light red, brown
  and green: the three colours the face is drawn in.
- The number beside it is the lives count `$5D` looked up in the table
  at `$F0D4`. `$5D` doubled is the index, the two bytes there are a
  pointer, 16 bytes from it go to `$3BC0`, and 16 more, from 16 bytes
  on in the picture, go to `$3D00`, the same two cells one row lower.
  The destination steps from `$3BC0` to `$3D00` at `$C6ED`-`$C6F1`:
  `inc $05` and then `$4044` with 64, which carries into the high byte,
  while the source steps 16 with `$4036`. The numeral's two rows take
  different colours — `$87` in the colour matrix with colour 1 above
  (`$0778`, `$0779`), `$89` with colour `$0B` below (`$07A0`,
  `$07A1`) — so the top half of a digit is orange, yellow and white and
  the bottom half orange, brown and dark grey.
- `$F0D4` is the game's numeral table and nothing else: ten two-byte
  pointers, entry *n* aimed at the 32-byte picture of the digit *n*.
  Entry 0 is `$F548`, and 1 to 9 are `$F448`, `$F468`, `$F488`,
  `$F4A8`, `$F4C8`, `$F4E8`, `$F508`, `$F528` and `$F568`, 32 bytes
  apart. A picture is eight multicolour pixels across and sixteen
  scanlines down, eight in each of the two character rows it is copied
  into; every digit is drawn on the eight scanlines that straddle the
  boundary between those rows, and the ones that need more take them
  from the row above or the row below. Read out of a play snapshot,
  `$F468` is a two, `$F488` a three, `$F4A8` a four and so on: the ten
  entries are the digits in order, drawn in the multicolour style of
  the rest of the screen rather than from a character set. The paused
  machine confirms which one is showing: with `$5D` at three, `$3BC0`
  and `$3D00` hold the 32 bytes at `$F488`, entry three, and the two
  cells paint a three. Called by hand on the paused machine with `$5D`
  at two, the same two cells took entry two, `$F468`, and the screen
  showed a two where the three had been: the number painted is the count
  in `$5D`, and nothing else.
- Four places print a number with it: `$C6CA`-`$C702` the lives, at
  `$3BC0`/`$3D00`; `$AFE2`-`$B00C` the magic arrows, `$D6` doubled, at
  `$2B10`/`$2C50`, which are rows 8 and 9 from column 34; `$B00D` the
  counter `$3E` at `$2EB0`/`$2FF0`, rows 11 and 12 from column 30; and
  `$B05A` the counter `$3F` at `$3270`/`$33B0`, rows 14 and 15 from the
  same column. Those last two print two digits each,
  through `$4162`, which turns `$415E` into hundreds, tens and units by
  subtracting 100 and then 10 until nothing is left; both callers
  replace 100 with 99 before it runs (`$B012`-`$B017`,
  `$B060`-`$B066`), so neither field can show three digits.
- `$3E` is recounted by `$CDB6` before it is drawn: the bits set in the
  20 rows at `$1C70`, masked with the eight bytes at `$402E` and added
  up, then scaled by five eighths. `$3F`, drawn two rows lower, is
  rebuilt by `$CDDF` from it: `$3E` taken four at a time, then added
  `$D6` + 1 times, so it is a quarter of `$3E` counted once per magic
  arrow held plus one. **The two numbers are the game-over panel's own
  fields**, which the panel's lettering names: `$3E` is drawn on the
  `AREA COVERED` line at row 11 and `$3F` on the `OVERALL` line at row 14
  (see "The game-over panel", below). Held live with 16 of the bitmap's
  bits set and `$D6` at 2, `$3E` came out 10 and `$3F` 6, and the panel
  drew `10` and `06`.
- The number changes only when `$5D` does, and `$5D` has four sites:
  `$8E28` puts three there at the start of a game, `$9F99` takes one
  off when the energy `$F7` runs out, and `$C656` adds one back at a
  pickup, with `$C65E` taking it off again when the total reached ten.
  Nine is therefore the most that can ever be shown, and a pickup at
  nine redraws the same numeral.
- The panel is repainted in three places: `$C668`, whose only call is
  `$8E6B` at the start of play, draws the panel and then the magic
  arrows, the arrow indicator and three further blocks (`$C7C0`,
  `$CA7B`, `$CB51`, `$CC48`); `$C660` redraws it after a pickup; and
  `$9FD0` redraws it after a life is lost — but not after the last one,
  because `$9FCB` returns first when `$D3` is set and the game-over
  screen takes over from there.

## Sprite 0, and the top of the hood

- Robin's figure is two sprites 21 rows apart at the same x: `$D015` = 3
  enables 0 and 1, both at `$B8`, at `$D001` = `$62` and `$63`+21 = `$77`
  in the play snapshot in `work/`. Sprite 1, at `$0840`, carries the body,
  a full 21-row 24-pixel figure. Sprite 0, at `$0800`, is zero from
  `$0800` to `$0836` and carries only its **last three rows**,
  `$0837`-`$083F`, which are the pointed top of his hood:

  ```
  row 18  00 05 00  .............#.#........
  row 19  00 15 40  ...........#.#.#.#......
  row 20  00 50 00  .........#.#............
  ```

  Sprite 0 sits 21 rows above sprite 1, so those three rows are the rows
  directly above sprite 1's own row 0, whose first bytes are
  `.......#.#..####`. The two cells draw one continuous figure, and the
  rows above the hood are zero because the hood comes to a point there.
- Two routines write that data, and they write different amounts:
  - `$99F3`-`$9A0A` copies **96 bytes** from the shape the table at
    `$799F` names into `$0820`. The index is `Y = 2 * ($97EF[$93] + $92)`,
    and the pointer is read from `$799F + Y` and `$79A0 + Y` and written
    into the copy's own operand at `$9A02`-`$9A03`.
    Ninety-six bytes from `$0820` is 32 sprite rows, so the shape starts
    at byte 2 of sprite 0's row 10 and ends at the end of sprite 1. Its
    first 23 bytes are zero, which is why the top of sprite 0 stays empty
    in play, and its next eight bytes are the hood. That shape is one of the ten
    the `$79E0`-`$7DA1` stretch holds.
  - `$9E17`-`$9E22` copies **128 bytes** to `$0800`: the whole two-sprite
    window at once, from the address `$9B90` has written into the
    instruction's own operand at `$9E1A`-`$9E1B` (chosen from the pointer
    tables at `$83E5` and `$8401`), and sets `$EA` = 1 behind it. This is
    the same redraw earlier notes called `$0830`-`$087E`, seen from its
    start: the attack replaces the window from `$0800` upward, so the top
    of the hood is the attack frame's own first rows.
- **The window is two sprites of 63 bytes, and byte 63 is never shown.**
  A sprite is 21 rows of three bytes, so `$0800`-`$083E` is sprite 0 and
  `$0840`-`$087E` sprite 1: **`$083F` and `$087F` are the two bytes of the
  buffer the video chip never displays.** That is why the 96 bytes at
  `$0820` cannot be read as 32 rows of their own: a picture saved in the
  order the window shows it has its rows two bytes apart from where the
  bytes alone would put them, and drawn from its own first byte each row
  lands one row over from the one above. Every picture bank here is saved
  that way and every copy puts it in the window at the same place — a walk
  frame at `$0820` (`$99F3`), a character's picture at `$1BFC`, 32 bytes into
  the buffer at `$1BDC` (`$B9B0`), a character's 104 bytes after 24 zeros
  (`$B44A`) — except the attack, whose picture is a whole window and goes
  to `$0800`. A page that draws any of them has to draw the window.

## Starting a play screen

Three routines in the low eighties of `$8D` do the work between a chosen
game and a drawn screen, and one of them explains the table at `$1294`.

- `$8DA2` (`rebuild_screen_lists`) walks the pictures from `$E000`, reads a
  list's count byte, writes the list's own address into the 41-word table at
  `$1294`, and steps `1 + 2 x count` bytes to the next list, until a byte
  reads `$FF` — the three at `$E9BD`. That is the whole reason the table is
  garbage in the hand-over image and pointers in play: play builds it.
- `$8DD3` (`sound_init`) silences the SID — zero into each of the 29
  register addresses from `$D400` to `$D41C` — and then writes five
  registers, each once: `$D405` = `$09` and `$D40C` = `$0B` (voice 1's and
  voice 2's attack/decay), `$D418` = `$1F` (volume 15, with the low-pass
  filter bit that nothing routes to, since `$D417` is never written in the
  image), `$D409` = `$64` (voice 2's frequency, low byte) and `$D402` =
  `$FF` (voice 1's pulse width, low byte). It then primes the player's own
  zero page (`$4A` = `$80`, `$4E` = `$20`, `$4F` = `$40`, `$50` = `$10`,
  `$51` = 1). The volume is the reason a player that runs the tune's
  driver without this set-up is silent: the driver writes `$D418` nowhere,
  and the whole image writes it twice — here, and at `$094B` in the
  release's own front end, which puts `$0F` there.
- `$8E22` (`reset_play_counters`) puts `$A9` = 0, `$5D` = 3 (`$5D` is the
  lives), `$D7` = 0 and `$F7` = `$26`, then clears the bytes after it.
- `$8D4A` (`start_play`) calls all three behind `$4215` and `$424B`,
  `place_characters`, `choose_warp_destination`, `arm_witch_screen`, `$B8EC`,
  `clear_1C70`, `$C2E6` and `$C513`; `$8D31` (`screen_setup`) runs eight
  steps with `$8DA2` fourth; `$8D72` (`play_video_setup`) sets the VIC for
  play — background and border 0, `$D011` = `$3B`, `$D016` = `$18`,
  `$D018` = `$18` — after the vector set-up at `$8C81`.

## The characters that walk a row

The figures that walk a row are the only moving things drawn into the
picture rather than by sprites, and four routines settle them.

- `$CE9C` (`character_b_meet`) is a test, not a draw: it reads the cell
  under the figure from the screen matrix at `$05E0`, gives up if that
  cell is `$A9`, and otherwise sets `$FB` (`$CED1`) where the flying
  object's column stands on the figure's or on the one either side of it.
  It copies no picture.
- **The figure's last frame draws two strips, not a picture.** `$CED6`
  sends a frame number of 7 to `$CF0D`, which copies two 24-byte strips —
  `$F788` and `$F7A0`, the pair `draw_corpse` at `$BB40` copies for a
  corpse — into the bitmap at `($B6)`, paints the six cells the figure
  covers (`$0F` into the colour cells at `$D9E0` and `$DA08`, `$9A` into
  the matrix at `$05E0` and `$0608`), and then spends `$FC`: two `$CBF1`
  calls with `$04`, the Bishop's two sacks of gold.
- `$B937` steps it: `$1C8F` holds a three-bit frame with the direction in
  bit 7, `$1C8E` its place down the screen (2 to `$9F`) and `$1C8D` which of
  sixteen columns it is in; the direction flips when the pair matches
  `$1C92`/`$1C93`, and the new picture comes from `$B9B0`.
- `$BF5E` (`arrive_warp`) is the last step of a warp: it resets the
  characters, moves the two characters' records to the screen's own row
  (`$FD21`), sets `$EC` = `$30` and clears the tick gate.
- `$BF9B` sets bit 0 of `$1BB6` or `$1BBA` from Robin's x `$75` against
  `$1BB5`/`$1BB9`, which is how the figures face him.

## The picture banks the figures come from

Every figure in the wood is drawn from one of six banks of fixed-size
pictures, each named by a word table and each copied straight into the
sprite window at `$0800` or `$1BDC`: no picture in them is drawn by code
that knows what it is.

| Bank | Where | Size | Named by | Read by |
|---|---|---|---|---|
| Robin's walk pictures | `$79E5`-`$7EC4`, `$8009`-`$83C8` (23) | 96 bytes | the 35-word bank at `$799F` (`figure_picture_bank`) | `$99E8`-`$9A0A`, copied to `$0820` |
| The attack's pictures | `$841D`-`$8B4D` (13) | 128 bytes | 14 words at `$83E5` (`attack_picture_table`) | `$9E17`, copied to `$0800` |
| The attack's frames | `$861D`-`$8C7D` (13 scripts) | 24 to 52 bytes | 14 words at `$83C9` (`attack_frame_table`) | `$9B47`, unpacked into the 80 bytes at `$FD90` |
| The soldiers' and the Bishop's pictures | `$69FD`-`$707C` (16) | 104 bytes | 8 words at `$69BD` (twelve soldiers), 8 at `$69E5` (four Bishop) | `copy_character_picture` `$B44A`, after 24 zero bytes |
| The Hermit's walk pictures | `$707D`-`$737C` (8) | 96 bytes | 8 words at `$69ED` (`hermit_picture_table`) | `$B9B0`, copied to `$1BFC`, 32 bytes into the buffer at `$1BDC` |
| The hedgehog | `$755D`-`$75B4` (4) | 16 bytes | 4 words at `$7555` (`hedgehog_frame_table`) | `$BCA8`, built into a 24-byte patch and XORed into the bitmap |
| Five bitmap frames | `$75C7`-`$7846` (5) | 128 bytes | 5 words at `$75BD` (`bitmap_frame_table`) | `$BE7B`, blitted four rows of 32 into the picture |
| The panel's glyphs | `$F108`-`$F447` (26) | 32 bytes | 26 words at `$F0A0` (`panel_picture_table`) | `$AE37` for the lettering, `$A86C` for the cells the matrix names |
| The numerals | `$F448`-`$F587` (10) | 32 bytes | 10 words at `$F0D4` (`numeral_table`) | `$C6CE` for the lives count, and `$AFE6`, `$B026`, `$B075` |
| Eleven more bank pictures | `$F900`-`$FD1F` (11) | 96 bytes | entries 10 to 19 and 34 of the bank at `$799F` | `$99F3`, copied to `$0820` |

- **Robin's walk pictures and their bank.** The bank at `$799F` holds 35
  words, and `$99E8` picks one as `$97EF[$93] + $92` before doubling it,
  so a "kind" byte picks a run of pictures and `$92` a frame within it. The
  five bases in `$97EF` are 0, 10, 20, 26 and 32, so a kind starts at the
  first picture of a run: the ten at `$79E5`, the ten at `$F900`, the two
  at `$7E05`, the seven from `$8189` to `$7DA5`, and the last three
  entries - `$7DA5` twice and `$FCC0`. A picture is 96
  bytes, which `$99F3`-`$9A0A` copies to `$0820` - the 32 bytes of sprite
  0's window above it stay as they were, and the game leaves them zero, so
  a walk picture carries the hood's tip and the whole body but not the
  empty rows above it.
- **The attack's pictures and frames tile their stretch exactly.** Thirteen
  128-byte pictures and thirteen scripts sit back to back from `$841D` to
  `$8C7C`, and the two add up to the stretch: 13 × 128 + 480 bytes of
  scripts = 2,144 = `$8C7D` - `$841D`. Each script's length comes from
  simulating `$9B47`: ten rows, each a run of up to eight bytes that `$FF`
  cuts short at the head of a row, and in all thirteen scripts every `$FF`
  sits at a row's head, so every script ends exactly where the next block
  begins. Two of the table's fourteen words name the same picture and two
  name the same script, which is why 14 entries cover 13 of each.
- **The second source table.** `$9B90` writes its chosen address into the
  copy at `$9E1A`-`$9E1B`, and the byte at `$981B` decides which table it
  reads: `$83E5` while that byte is not 2, `$8401` when it is. The second
  table's fourteen entries point into the sprite area at `$0A00` upward and
  end with two that name `$FDE0`; what fills those windows is open.
- **The figures that walk.** Sixteen 104-byte pictures run from `$69FD` to
  `$707C` with no gaps: eight behind the words at `$69BD` (one figure reads
  `$1BCE >> 4` into all eight, the other masks the index to four), four
  behind `$69CD` and four behind `$69E5`. Two more of the same size sit at
  the top of memory, behind the eight words at `$69D5`: `$F7B8` three
  times, `$F820`, `$F888` twice and `$F788`. `$CED6` reads that table as
  `2 * (kind - 1)` from `$1BCC` and hands the record to `$B745`. `copy_character_picture` clears the 24 bytes in
  front of the picture in the figure's 128-byte window and then copies the
  104, so the two together fill the window exactly.
- **The Hermit, walking his row.** His eight 96-byte pictures at
  `$707D`-`$737C` sit directly before the character table at `$737D`, and
  `$B9B0` chooses one by `$1C8F & 7`: the low three bits of that byte are
  the frame, and its bit 7 is the direction, which `$B937` flips as the
  figure turns. It is a row window figure drawn 32 bytes into the buffer
  at `$1BDC`, with the same write mirrored at `$B9DA`, not a sprite window
  like Robin's: three bytes a row, and 32 rows to make the man. He wears
  the colours the wood's other figures share, `$D025` = `$09` (brown) and
  `$D026` = `$0A` (light red), and the first slot is placed with `$0F`
  (light grey) at `$B41B`, which is why he reads as a white-clad bearded
  man in the longplay's capture.
- **The panel's own alphabet.** The 26 words at `$F0A0` name 26 pictures of
  32 bytes, one 32 bytes after the other from `$F108` to `$F447`, and the
  game draws its lettering from them rather than from a character set. Two
  routines read the table: `$AE37`, which picks one by `2 * $AD7A[x]` for a
  row of the panel's text, and `$A86C`, which picks one by `2 * $1394[x]`
  for the cells the shadow matrix names. Both copy a picture as two 16-byte
  halves, which is what fixes the size at 32 bytes. The ten words at
  `$F0D4` are the same kind of thing for the digits, `$F448` to `$F587`,
  and `$C6CE` draws the lives count through them. What each glyph draws is
  read from its bytes in the multicolour of the rest of the screen, and it
  is the panel that says which index is which letter.
- **Five bitmap frames.** The five 128-byte frames at `$75C7`-`$7846` are
  not sprites: `$BE7B` copies one to `$1000`, calls `$C23E`, and then
  blits four rows of 32 bytes into the bitmap at `($02)`, so each is a 4 by
  4 character block of picture.
- **Two code fragments sit in the same stretch.** `$7EC5` (`fill_and_hang`)
  writes 256 zeroes through `($02)` eighty times over without ever moving
  the pointer, then clears the interrupt flag and jumps to itself; nothing
  calls it and no vector points at it. `$8C7D` starts with a jump to
  `$8E3E`, and from `$8C81` is the set-up the game's own vectors point at:
  it writes `$8C80` to NMI and RESET - a lone `RTI`, an empty handler - and
  `$8CCC` to IRQ, puts `$01` in `$D01A`, `$2F` in both CIAs, clears bit 7
  of `$D011`, sets `$D012` to `$C8` and leaves `$01` as `($01 & $FC) | 1`.
  In play `$FFFA`-`$FFFF` read exactly `$8C80`, `$8C80` and `$8CCC`, which
  is what says the routine ran.
- **Open.** The four spare words at `$69DD` name `$F820`, `$F888` and
  `$F788` without any instruction naming the table; what the second source
  table's windows hold is not established; and the bytes of the top of
  memory that no table names - `$F588`-`$F615` (zeros), `$F616`-`$F74F`,
  `$F888`-`$F8FF` - are not described. `$FE60`-`$FFF9` holds code and the
  text `2061` in screencodes: the release's start-up, laid $3600 higher
  than the layout `facts.md`, "The loader and the hand-over", describes.

## Mechanics

- Robin walks on control port 2 in four directions, and walking off an
  edge **flips to the neighbouring screen**: from the start position,
  holding left took him off the left edge and a different forest scene
  was drawn with him entering from the right edge, and holding right
  brought the first scene back the same way. So the forest is
  flip-screen, as C64-Wiki says, and the screens sit side by side.
- A held direction moves him 26 pixels up or down and about 50 pixels
  left or right before the press is released, measured on sprite 1 with
  0.5 s presses (`work/walk_verify.py`). Nothing moves while the stick is
  centred: two frames 1.2 s apart were identical.
- Fire (line 5, `$33` = 16) starts an attack, and the attack is an
  animation, not a projectile: no sprite register changes during it (the
  enable stays `$03`, the pointers `$20`-`$27`, the positions as they were),
  and the figure is redrawn by rewriting its own sprite data at
  `$0830`-`$087E`. The chain is `$9878` (`LDA $2F`, `AND #$10`), which jumps
  to `$9AC0`: bounds-check `$75` against `$08`-`$8B`, snap `$75` with
  `AND #$FC` and `$76` with `AND #$F8`/`ORA #$06`, call `$9A89`, `$9E29` and
  `$9E91`, clear the 80 bytes at `$FD90`-`$FDDF`, then set `$A8` (busy), `$E5`
  and the sound seed `$5A`.
- Which attack it is comes from `$A9` and `$D7`: `$A9` bit 1 with `$D7` not
  zero spends one of `$D7` (`DEC $D7`), sets `$AA = 0` and calls `$C7C0`,
  which redraws the count's own indicator in the bitmap ("The carried
  weapon and its count", below); otherwise `$A9` bit 0 gives
  `$AA = 8` and its absence `$AA = 4`. `$AA` then patches the stepper it runs
  at `$9CF0` from the table at `$9AB8`, at `$9AB8 + 2 * (($AA >> 2) & 3)`:
  `$AA` = 0 gives `$9CF2`, `$AA` = 4 gives `$9D44` and `$AA` = 8 gives
  `$9EDB`. The table holds four words and three of them are used.
- The three steppers (`$9CF2`, `$9D44`, `$9EDB`) step the animation: `$E5` counts down from
  `6`, and at zero the code redraws through `$9DBF`, `$9B90` and `$9B47`,
  does `INC $AA`, and sets `$E5` back to `6`; at `$AA` = `$0E` it holds for
  `$E6` = `6` frames and clears `$A8`. `$9B47` takes the figure's frame from
  the 16-entry table at `$83C9`, indexed by `$AA & $0F`, whose pointers land
  in the attack's picture bank at `$841D` ("The picture banks the figures
  come from").
- The redraw is a XOR, not a copy: `$9DBF` takes 16 bytes a row from
  `($B6)` = `$FD90` and `EOR`s them into the bitmap at `($B4)` = `($AE)`,
  five rows, stepping 16 bytes in the source and `$40` in the bitmap. So the
  attack draws into the play picture as well as over its own sprite data.
- `$9B90` patches where the figure's sprite is copied from: `$AA` doubled
  indexes the pointer tables at `$83E5` and `$8401` (the byte at `$981B` = 2
  choosing the second), and the chosen pointer is written into the copy at
  `$9E1A`-`$9E1B`, which loads from `$BBBB` upward and stores at `$0800`.
- `$9D88` works on the same 80 bytes at `$FD90`-`$FDDF`: each byte is used as
  an index into page 3 (`LDA $0300,X`) and replaced by what it finds, then
  rows of eight are shifted down one row. What the buffer holds — cell codes
  or object indices — was not established.
- The melee path has no hit test of its own: it reads no character's position
  and never the VIC's collision registers. It kills by painting the ten map
  cells of its block with `$A9`, which the character test at `$BA90` reads
  ("That is the kill", below).
- Held live at the opening state (`$A9` = 0, `$D7` = 0), fire takes `$AA` from
  `5` to `8` and back, `$A8` `1` to `0`, and `$E5` through `1`, `2`, `6`: the
  11-step melee animation `$AA` = `4` to `$0E`, which is the swing a player
  sees. Nothing leaves the figure.
- The bank above the path is where Robin is out of the way: once he is
  up there the picture does not change and he is not hurt. Idling on it
  for ten minutes left him at the same x and y, and the only movement
  was a passing character whose two cells crossed his column twice. The
  start position is not safe, and a long enough wait there ends the run
  on the game over panel (`features.md`).
- The characters that walk the screen are not all harmful, or not harmful
  at every row: the pair drawn by sprites 2 and 3 crossed the column
  Robin stood in, at rows one below his, without ending the run or
  changing his position.

- See "What hurts Robin", below, for the one test that takes energy, the
  four cells it reads and the sprite collisions the game does not have.

## What hurts Robin

- Every hit costs the life's energy before it costs a life. `$F7` holds the
  energy and reads `$26` (38) at the start of a life (`$8E30`, and again at
  `$9FAF` after a life goes). `$9F80`-`$9F8B` takes five off it and stops at
  zero; `$8EE9`-`$8EF3` turns an empty `$F7` into a lost life, which takes
  one off `$5D` at `$9F99`, and the game over ending follows when `$5D`
  reaches zero (`$9F9D`-`$9FA5`). A pickup adds a life back up to nine
  (`$C656`, `$DFAB`), and a new game sets three (`$8E28`).
- **A lost life leaves Robin where he stood.** `lose_life` at `$9F8E`,
  called once from `$8EF3`, zeroes the energy, redraws the bar, sets the
  sound `$5A` to `$ED`, and takes one off the lives `$5D` - at zero it sets
  `$D3` = 1 with `$D4` = 0 for the game over. Either way it then clears
  `$B8` and `$D5`, puts the energy back to `$26`, wipes the colour cells
  whose low nibble is 1, scrambles forty bytes of the sprite bitmap, writes
  `$60` over the NOP at `$C1B0` so `witch_blank` returns, and blanks the
  screen. After it, a game that is over returns at `$9FCF` and leaves the
  screen blank; a game that goes on redraws the panel and warps. It writes
  none of `$87`, `$88`, `$75` or `$76`, so that `warp_draw` redraws the
  screen he is still on and puts him back at the same corner. `work/lose_life.py` shows it: at the safe
  snapshot, two energy-empty pokes took the lives from 2 to 1 to 0 while
  screen (1, 16) and position (80, 66) never changed, the energy came back
  to `$26` each time, and the second left `$D3` = 1, `$D4` = 0 with `$B8`
  cleared, so the play loop had stopped. Each loss spends about three
  seconds in the blank before the redraw.
- Five writes are the whole life of the energy, and only two of them take
  anything off it: `$9F80`-`$9F8B` charges five, and `$BBC1` takes one.
  `$9F80` has one route in, the `beq` at the end of the cell test at
  `$9F46`-`$9F7D`, run every frame from the player's update at `$9863`.
  `$BBC1` has one too, the hedgehog's own test at `$BB98`-`$BBCF`,
  run every pass of the main loop from `$8ECF` (`facts.md`, "The object
  that walks the row").
- The test names four cells. It builds a pointer from his row `$76` (a word
  from the 40-byte row table at `$976D`, which points into the colour
  matrix) plus `$79`, plus his column `$8C`, then reads `+0`, `+$28`, `+$50`
  and `+$51`: the cell he stands in, the one below it, and two on the row
  under that. `+$28` and `+$50` are each tested twice, which changes
  nothing.
- A cell hurts when its low nibble reads `1` (`$9F48`-`$9F4C`, repeated for
  each cell). Nothing else about it matters, and no other thing in the game
  is consulted.
- Four sprites are switched on at play, not two. Robin is sprites 0 and
  1, and each live character slot of the three is a pair of its own:
  `$B0EE` copies 128 bytes into `$0880` for the first and ORs `$0C` into
  `$D015`, `$B136` copies into `$0900` and ORs `$30`, and `$B17E` copies
  into `$0980` and ORs `$C0`, so the pairs are 2/3, 4/5 and 6/7, each two
  sprites 21 rows apart at one x, as Robin's pair is. Held live for six
  seconds at `work/play-forest.vsf`, `$D015` read `$0F` in 236 samples and
  `$03` in 29 - the first slot's pair at x 6 to 14, y 120 and 141, with
  `$D01C` `$FF` - and `$00` in 128, which is a screen being drawn.
- The things painted into the bitmap instead are the shot (`facts.md`,
  "The soldiers' arrows"), the corpse, the two characters of a row and the
  swing's own mark. A character is a sprite pair and its cell colour is
  the mark that hurts, so a character over Robin's sprite does nothing
  while the cell it covers takes the five (`facts.md`, "There is no
  sprite collision in the game").
- **There is no sprite collision in the game.** `$D01E` and `$D01F`, the
  video chip's two collision registers, are never read. The one place that
  compares a character with him is the death test at `$BA70` and `$BA90`:
  it compares the character's column with a flying object's, and its own
  counter is what it sets, never his energy (below). The only writes to the sprite
  position registers are his own two cells (`$9A58`-`$9A61`,
  `$9AA3`-`$9AB4`) and three pairs at `$B106`-`$B115`, `$B14E`-`$B15D` and
  `$B199`-`$B1A8`. A character's sprite therefore cannot hurt him by
  touching his sprite, whatever it is drawn as: what hurts is the cell.
- The three character pairs mark their cells with the *drawing* colour, not
  the harm code: `$D4D7` puts `$0F` into the six colour cells of its two
  rows and clears the screen cells beside them, `$CF57` and `$BB6B` do the
  same, and the pair at `$DCF3`-`$DD1B` writes the code it took from `$28`
  and `$29`. None of them writes the `1` the test looks for, so a character
  crossing his column is not what takes the five.
- **A soldier's shot writes that `1`.** The shot is one bitmap byte
  exclusive-ORed on and off ("The soldiers' arrows", below), and the cell
  it occupies has its colour nibble set to `1` while it is there and put
  back to what it was when it moves on. A shot crossing his cell is
  therefore the other thing that takes five of the energy, by the same
  colour test as a painted hazard. The static `1` cells of the play
  snapshots are still pictures (`%11` pixels in 45 of 63 cells), so both
  routes exist: a hazard drawn into a screen, and a shot passing over.
- **The death counter, and its two triggers.** `$BA70`-`$BA8F` walks the
  character slots — `x` = `$0C`, `$10` and `$14`, so their four-byte
  records start at `$1BB4`, `$1BB8` and `$1BBC` — and calls `$BA90` for a
  slot whose `$1BA8,x` low nibble equals `$87`, the map column Robin is
  in. `$BA90` sets that slot's counter at `$1D0B + (x >> 2)` — `$1D0E` to
  `$1D10` for the three — on either of two conditions:
  - the terrain cell at the character's own column, in the row Robin
    walks on, reads `$A9`: `$05E0,y`, where y is `$1BA9,x` shifted down
    two, less one when that is not zero. `$05E0` is the play row's
    screen-RAM cells, which the bitmap mode leaves free: the game keeps
    its terrain map in `$04F0`-`$06CF`, 12 rows of 40 cells, and the row
    Robin walks on is the one at `$05E0`, the same cells the bitmap holds
    at `$2F00`.
  - a **flying object of Robin's** is one cell from the character: `$AD`,
    that object's column, within one of the character's, with `$E1` — the
    object's row index — between `$0B` and `$10` and `$DF` not zero.

  That counter is the character's death, and it does three things:
  - `$B2E3` reads it before the walk update and jumps past the whole
    move, so a struck character **stops** where it stood;
  - `$B3F4` sends the slot to `$BADC` instead of drawing the walking
    frame, and `$BADC` steps the counter and draws the next picture of
    the fall from the table at `$69D7` — `$F7B8`, `$F820` and `$F888`,
    three 24-byte rows each — so it **falls over**;
  - at 7, `$BB1E`-`$BB90` paints the two 24-byte pictures at `$F788`
    (upper row) and `$F7A0` (lower row) at the dead character's column in
    rows 12 and 13 and gives their six cells `$9A` with colour RAM
    `$0F`: the **corpse**, twelve multicolour pixels wide and about ten
    scanlines tall, in brown, pink and light grey.
  It is neither a sprite nor a record but pixels in the bitmap, so it
  stays until the screen is drawn again — which is what Robin leaving the
  screen does. Once a slot's counter stands at 7 the corpse is repainted
  every frame, `$BADC` falling straight through to `$BB1E`: 519 runs of
  both in 40 s of one drive, so a count of those two measures a corpse on
  the screen, not a number of kills.
- **`$DF` is a flying object, not "an attack".** `$9BF9` raises it when
  one is launched and `$9866` gives it priority over the melee swing in
  the main loop; `$9C0D` and `$9BB7` then step it one cell a frame,
  exclusive-ORing the cell's eight bitmap bytes at `($AB)` in and out of
  the picture, while `$AD` counts the columns crossed and `$E2` picks the
  direction. `$AD` reaching `$28` (40) to the right, or going below zero
  to the left, clears `$DF` and the object is gone.
- **Where that object comes from.** The flight is the last act of the
  `$AA` = 0 attack — the one `$A9` bit 1 with `$D7` count left chooses —
  whose stepper at `$9CF2` clears `$A8` and then calls `$9BE3` unless the
  byte at `$981B` is 1. `$9BE3` starts the object three columns left of
  his own (`$E0` = `$75` >> 2, less 3), gives it the row index
  `$E1` = (`$76` >> 3) + 3, raises `$DF` and clears `$E2`; `$9C90` turns
  `$E1` into addresses through the two 16-word tables at `$982D` — the
  bitmap address of the row, `$2000` + row × 320 — and `$976D` — the
  colour-RAM address of the row, `$D800` + row × 40 — and puts the start
  column in `$AD`. So `$E1` is a **row index**, not a direction: the
  object flies along bitmap row `$E1`.
- **A launched object, held live.** With `$A9` = 2 and `$D7` = 5 poked
  in, fire runs `$AA` through 1, 2, 3 and 4 and then launches: `$DF` = 1,
  `$E2` = 1 (the rightward stepper), `$E1` = 9, `$AD` counting 24 to 40
  as the cell pointer walks `$2C00`, `$2C08`, `$2C10` … and `$DF` back to
  zero at column 40. `$2C00` is `$2B40` — bitmap row 9, the address the
  table at `$982D` gives for index 9 — plus 24 × 8. With `$76` = `$30`
  at the walking row, `$E1` = 9, and **the death test's window of `$0B`
  to `$0F` does not contain it**: an object launched from that row can
  never set a character's counter as the test is written. Either the
  window is meant for other rows, or the row test is not what it seems;
  that is open, and it is the next thing to read.
- **Robin's arrows are not the soldiers' arrows.** A shot of the
  soldiers' is one byte of the play row turned on and off through the
  `$1BD0` records ("The soldiers' arrows", below); his own flying object
  is none of those bytes — it is a whole cell exclusive-ORed in, stepped
  by `$9C0D`/`$9BB7` and ended by a column count in `$AD`. The two
  mechanisms only share the screen they cross.
- **A staff blow takes the first branch, by painting the cell it strikes.**
  Every strike works on one 2-cell by 5-row block and writes three things
  there.
  - `$9DBF` exclusive-ORs sixteen bytes a row from the 80-byte buffer at
    `$FD90` into the bitmap at `($AE)`, stepping a bitmap row (`$140`)
    between rows and sixteen bytes in the buffer.
  - On the fifth row it falls through to `$9DFE`, which writes colour
    `$05` into the block's ten colour cells and the terrain code `$A9`
    into its ten map cells. The map pointer `$B2` is the colour pointer
    `$B0` less `$D400` (`$9E8C`-`$9E90`), so the two are the same cells
    seen through the two memories.
  - `$9E91` saves those ten map cells at `$1B94`-`$1B9D` and the ten
    colour cells at `$1B9E`-`$1BA7` before the swing, and `$9EB6` puts
    them back at its end, so the mark is temporary.
  - `$9E29` sets the block's origin from `$76`: the base row is
    (`$76` >> 3) + 1 and the columns are three to the right of his own.
    Held live at column 20 with `$76` = `$36`, the block lands on columns
    23 and 24 of map rows 1 to 5 (`$052F` upward), and 1.2 s later the
    map is byte-identical to before.
- **That is the kill.** `$BA90`'s first branch reads the cell a character
  stands on and finds `$A9` while the strike has it stamped, and the
  swing therefore kills the character in the block. Held end to end: a
  character placed in the strike's columns with `$76` = `$3E` died to one
  swing — branch 1 ran once, the counter went to 1 and the fall carried
  it to 7, and the corpse's `$9A` cell appeared at row 12 beside the
  `$A9` the strike had just written. The same swing with `$76` = `$36`
  killed nothing, and `$76` = `$46` killed again.
- **So the reach depends on his row.** The block covers bitmap rows
  (`$76` >> 3) + 1 to (`$76` >> 3) + 5, and the death test reads bitmap
  row 12, the row `$05E0` names. A swing reaches a character there only
  when `$76` >> 3 is 7 or more, i.e. `$76` from 56 up. The two play
  snapshots in `work/` sit on either side of that line: `play-forest.vsf`
  has `$76` = `$42` = 66, a block of rows 9 to 13, which reaches row 12,
  and `play-safe2.vsf` has `$30` = 48, a block of rows 7 to 11, which
  does not. A drive of minutes of swinging from the second spot
  connected nothing, however close the character, and `$76` is worth
  reading before calling a swing a miss.
- **A staff swing starts no flying object.** Three swings with a
  character in Robin's own map column one to three cells away, `$BA90`
  running on it all the while, left `$DF` at zero and never reached the
  launch at `$9BF9`. Branch 2 of the death test belongs to the arrow.
- `$A9` also occurs in a level's own map data: one snapshot's map holds
  ten of them at columns 23 and 24 of rows 1 to 5 with `$AA` and `$A8`
  both zero, so nothing had been struck. A character that walks onto one
  of those dies the same way, with no swing of his involved.

## The hedgehog that walks the row

- **One record a map row, twenty of them, at `$1B44`.** Two bytes each:
  `$1B44` + 2 row is the object's x in pixels, 0 to `$8F`, and `$1B45` +
  2 row packs `$80` in bit 7, a two-bit phase in bits 4 and 5, and the
  map column in bits 0 to 3. That is the table `$BB98` reads and the
  reason `$1B45`'s low nibble could be matched against Robin's column
  `$87`.
- **A step a frame, on Robin's row only.** `$BBD0` runs once a pass of
  the main loop, from `$8ED8`, and takes its row from `$88`: `$BBF2` is
  the second byte of `$BBF0`'s `LDA $A560,x`, reached through a `JSR` to
  read `$88` without a call of its own. `$BC56` adds one to the x and
  `$BC12` takes one off, wrapping at `$90` into the next or previous
  column, and `$BC82` writes the record back. Two flags carry the news:
  `$D8` when the object was not in Robin's column, which asks for a
  paint, and `$D9` when it was, which asks only for an erasure.
- **Held live.** From `play-forest.vsf`, twelve seconds of walking with
  the fire button held: the row `$88` record moved (row 16, x 86, `$A2` =
  `$87`) and the other nineteen stood at x = 0 with `$A2` = `$80` + their
  column, which is what the load left them. `$A3`/`$A2` are the working
  copy of the pair.
- **It draws into the bitmap, three cells wide.** `$BCA8` builds two
  pointers: `$A0`/`$A1` = `$05E0` + (x >> 2), the three video-matrix
  cells of the play row, and `$9E`/`$9F` = `$2F00` + 8 x (x >> 2), the
  same three cells in the bitmap, which is where the pixels go. The
  display is bitmap mode (`$D011` = `$3B`, `$D018` = `$19`: video matrix
  `$0400`, bitmap `$2000`), so `$2F00`, 320 bytes into the bitmap, is its
  character row 12 — the row a corpse is painted in and the row the
  death test reads. `$1AF4` is the same addresses as a 36-word table,
  `$2F00` + 8 x column, so no multiply is needed.
- **The picture is a 24-byte patch in three columns of eight rows.**
  `$7555` names four 16-byte frames at `$755D`, `$7575`, `$758D` and
  `$75A5`, 24 bytes apart, chosen by the phase bits of `$A2`; `$BD6B`
  shifts the patch one pixel right, the low bit of each of its three
  bytes falling into the next, and `$BCF6`-`$BD01` runs that (x and 3)
  times, which is the sub-cell offset. The 16-byte frame fills two of the
  three columns and the third starts zeroed.
- **It paints with `EOR` and puts the scenery back.** `$BD09`-`$BD21`
  erases the last position — the saved patch XORed out of the bitmap at
  `$9A`, then the three cells put back from `$1CCE` — and falls straight
  through into `$BD23`, which paints the new one: the patch XORed in at
  `$9E`, the three video-matrix bytes it covers saved to `$1CCE`, `$89`
  written over them, and the patch kept at `$1AD4` for the next erase.
  The two flags decide which halves run: `$BCA8` returns before erasing
  when `$D8` is set, so a caller that paints comes after it, and `$BD23`
  returns at once when `$D9` is set, so an object leaving his column is
  erased and not repainted. That save and restore is why the change to
  the scenery is temporary, and why nothing needs a redraw to recover.
- **Its test takes one point, not five.** `$BB98`-`$BBCF` returns unless
  three things hold: the record's low nibble equals Robin's column `$87`;
  his x `$75` lies in the record's x less twelve to plus twelve; and his
  row `$76` lies in `$35` to `$4A`. Then `DEC $F7`, clamped at zero by
  `$BBC5`-`$BBC9`, and `$5A` = `$0F`. Run once a pass of the main loop,
  so the point repeats while he stays in the window.
- **The shape is a hedgehog, read from the listing's own bytes.** The
  four 16-byte frames at `$755D` laid out as two cells of eight rows are a
  round animal with a spiny back, a snout at the front and four short
  legs, the same animal in four phases of a walk: the hedgehog, eight
  rows high and two cells wide, the smallest moving thing in the game
  (`graphics.html`, "The hedgehog"). It survives a staff blow because it
  is not one of the three character slots (`$1BB4`, `$1BB8`, `$1BBC`)
  that `$BA90` kills, and nothing else in the image draws it: its own
  24-byte patch is the whole of its picture.
- **What the reviews make of it.** Lemon64's reader review of 14 October
  2025, by CheekyCommodoreGamer, is the plainest: "One discovery that
  stuck with me as a kid.... hedgehogs are far deadlier than the
  Sheriff's men! (haha it's true!) Those little spikes will drain your
  energy and kill you faster than any guard." Its summary repeats the
  claim as "Hedgehogs are more dangerous than the guards", and its advice
  is to walk a little high or low of the path, "especially if there a
  Hedgehog present". Zzap!64's review praised "characters who
  are all excellently defined and animated" and singled out the "cute
  little hedgehogs". Both are quoted in `graphics.html`, "The hedgehog".
  The Lemon64 page refuses automated access, so its text was read from
  the Wayback Machine's copy of 26 April 2026
  (`web.archive.org/web/20260426060912/https://www.lemon64.com/review/robin-of-the-wood/1449`);
  Zzap!64's was read at everygamegoing.com, which carries the review page
  (`everygamegoing.com/larticle/Robin-Of-The-Wood-000/27896`).
- **C64-Wiki's advice agrees on the mechanism.** "The soldiers always walk
  in the middle of the path on the same height, same as the hedgehog. So
  Robin should always walk a bit higher to avoid getting caught." The
  wiki also states the damage in the game's own terms: "Hedgehog - they
  can subtract life points when you walk over them", against "Soldiers -
  They are everywhere in the forest and shoot." The code says the same:
  the shot costs five points through the cell it marks, the hedgehog one
  through `$BB98`.

## What the documentation says

The game's own documentation - a page of instructions the contributor
downloaded from Lemon64 on 15 December 2026, whose text is uncredited
there - is the only source that gives the story in the game's own words.
What it says, and where each claim stands against the code:

- **The setting.** England after "William and his conquering Norman
  hordes", with Saxon nobles dispossessed; Robin "dressed in Lincoln green;
  a bowman, a poacher, and notorious outlaw: a Saxon". The wood of the
  title is Sherwood, and the last part of the page is a note to Robin from
  a companion: "Scarlet and I have hidden quivers of arrows in secret
  places around the forest".
- **The prize, and the trap.** The Sheriff of Nottingham holds a silver
  arrow "engraved with characters as ancient as the very forest ... the
  'Shaft of Power' of the Saxon nation", and offers it as the prize of an
  archery tournament at Nottingham castle on the third Sunday, the woods
  full of Norman soldiers under orders to shoot on sight. Its proclamation
  ends "Long live Prince John, Regent of all England". The arrow is bait
  and the contest is the trap, and the game's last room - the castle door
  the win is tested at - is that tournament.
- **The three arrows are the Ent's.** "Your sword and trusty bow are in the
  keeping of the old Forest Ent along with 3 charmed arrows which will
  ensure that you are not recognised at the Tournament" - which is what
  `$D6` counts, capped at three, and what the win at `$8F2C` asks for.
  "You must give him 3 bags of gold for each weapon so that he may
  redistribute to the poor of the parish the tithes stolen from the holy
  church by the evil Bishop of Peterborough": that is the three sacks
  `$CD37` takes, and the reason the gold bags are the currency.
- **The hermit.** "There dwells in the greenwood an ancient hermit, who
  though thou be near death can cure thee of all ails. But be warned that
  this saintly man will allow no weapons near his home." He is the figure
  the notes have called the Druid, which is C64-Wiki's name for him; the
  documentation calls him a hermit and gives him a home to stand at, with
  no weapons near it. The cure is `hermit_heal` at `$CE64`, called every
  pass from `$8ECB`: Robin's row `$88` must be `$22` and his column `$87`
  `$23`, the screen and column the hut stands on, the Hermit's own column
  byte `$1C8D` under its high nibble must be Robin's column too, and the
  box test `hermit_box_test` at `$CE39`, which patches its own operands
  from the hut's picture byte `$937E`, must return the carry set. Then
  `INC $F7`, capped at `$26`, a full 38 points of energy, and that is the
  only `INC $F7` in the image.
- **The witches.** "There are witches about at this time of the year ...
  If you should meet one it would be well if you could pay tribute to her
  ... many kinds of woodland plant which they often seek and are always
  glad of." That is what `take_flowers` takes, and why it leaves the gold
  bags alone.
- **The Bishop.** "the evil Bishop of Peterborough", whose tithes the gold
  is. The documentation gives him no guard; the guard is C64-Wiki's
  account, and the pair `place_characters` arms is read in "The second character,
  and the characters".
- **What it does not have.** No king: its only royal is Prince John as
  Regent, and C64-Wiki's king who moves Robin to a blue castle stays that
  wiki's claim and stays open here. Nor a father: the silver arrow is the
  Sheriff's because he holds it, not by inheritance.
- **The controls it lists**, which the machine agrees with: keys defined by
  pressing 2, "the joystick in port 2", start with 4, left and right to
  move, up and down to run, fire to ready the blow and fire plus a
  direction to stab, and RETURN to pause. See "Controls" for the read and
  the live test.

## The second character, and the others

- **Two characters go together, ten pixels apart.** `place_characters`
  at `$B48D` arms both records at once from one placing, and both are
  stepped every frame from the play loop (`$8E96` calls `$B561` for the
  first, `$8E99` calls `$B667` for the second). What it does:
  - the row, `$1D17`: `random` (`$4003`) masked to `$0F` gives v, the low
    two bits of the same byte are added to v (`$B495`-`$B49A`, the `adc`
    immediate patched at `$B492`), so the row is `(v & 3) + v` - 0, 2, 4,
    6, 8, 10, 12, 14, 16 or 18, always even and anywhere in the wood.
  - the row's own word in `character_table` at `$737D` (20 words, one a row,
    read at `$B49F`) names six four-byte records, and it is the same table
    the characters spawn from (`$B260`): a character always stands where a
    character could have. A second `random` masked to `$0F` indexes the
    16-byte table at `$B208`, which cycles the values 0 to 5
    (`$B4A9`-`$B4B2`), and that is the record's number, kept in `$1D1A`
    with bit 7 set for the direction.
  - bytes 2 and 3 of that record land in `$1D19` and `$1D18`: a column in
    the low nibble of `$1D19`, a picture number in its high nibble, and
    `$1D18` an x in pixels (`$B4B5`-`$B4C5`).
  - `$1BCC` is given the same column byte, `$1BCD` the x **minus ten**
    (`$B4C8`-`$B4CB`) and `$1BCE` is cleared, and `$FC` is set to 1 while
    `$FB` is cleared (`$B4D6`-`$B4E1`). So the two figures stand 10 pixels
    apart on one row, in one column, and the pair is what the wood shows.
  - each is re-placed at an edge: `$B561` increments its x, and at 160
    calls `$B48D` again (`$B578`); the same happens at the other end for
    the second (`$B5BE`, `$B615`).
- **The first figure** (the record at `$1D17`-`$1D1A`). `$B4E4` puts it on
  the screen as an object of kind 2 at `$1D18`, and only when `$1D17` is
  Robin's row and `$1D19`'s low nibble his column. Its picture comes
  through the word table at `$69E5`, indexed by `$1D19`'s high nibble
  (`$B512`-`$B529`), and is drawn from `$B0AB`'s record. Nothing tests it
  for a hit: the only readers of `$1D17`/`$1D18` are the placing, its own
  step and its own draw, so this half of the pair cannot be killed at all.
- **The second figure** (the record at `$1BCC`-`$1BCE`). `$B667` steps
  `$1BCD` a pixel a frame along the row, `$B6C9` turns it where the row's
  record says, and `$B704` draws it as an object of kind 1 with x from
  `$1BCD` and the picture the word table at `$69BD` names, indexed by
  `$1BCE`'s high nibble (`$B730`-`$B742`); its column match is `$1BCC`
  against `$87`. This is the one the bow can reach: `$CE9C` reads
  `$1BCD`, the second figure's x, and sets `$FB`, which sends the draw to
  the dying pictures at `$69D7` through `$CED6` (`$B70C`-`$B710`).
- **The pictures are 3 bytes a row.** `$69BD` names twelve blocks of `$68`
  bytes, `$69FD` to `$6E75`, and `$69E5` four more, `$6EDD` to `$7015`; the
  eight words at `$69D5` between the two tables are `$F7B8`, `$F820`,
  `$F888` and `$F788`, the corpse pictures. A block read 8 bytes a row is
  noise; read 3 bytes a row it is a shape 24 pixels wide and 34 scanlines
  tall, which is the layout the mirror at `$B622` also implies, since
  `$B63B` and `$B651` swap each byte with the one two further on and step
  three at a time, which reverses a 3-byte row. A test over widths 1 to 26
  by row-to-row difference puts 3 bytes a row first, at 1.64 bits changed a
  byte against 2.20 for 6 and 2.76 for 12, and a fourth byte a row is not a
  colour: the bytes in that position are `$00 $3C $00 $03 $EA $80`, not
  0 to 15. `work/character_pictures.py` writes the sixteen out
  (`work/character-frames.png`).
- **What those shapes are.** The twelve from `$69BD` differ from one
  another only slightly, like poses of one thing: men in a helmet with a
  crossbow held across them. The four from `$69E5` are a different shape,
  and differ from each other: the window draws them as a bearded figure
  in a tall pointed hat with a staff at his side, which is what a bishop
  wears and carries. That is a reading of 24 pixels and not a label - the
  game never names a picture - and the Bishop of Peterborough is the one
  character the documentation names, so it is the reading to weigh. The
  sixteen thumbnails in `graphics.html`, section 04, are the pictures as
  the window shows them. The live pair below are one picture from each
  group.
- **What the two live records say.** In `work/play-forest.vsf`: `$1D17` =
  `$10` (row 16), `$1D18` = 5, `$1D19` = `$0A` (column 10, picture 0, so
  `$6EDD`), `$1D1A` = `$83` (direction bit set, record 3); `$1BCC` = 9,
  `$1BCD` = 156, `$1BCE` = `$80` (picture 8, so `$6D3D`), `$FB` = 0 and
  `$FC` = 1. They have drifted apart since the placing - 5 and 156 are not
  ten apart - because each is stepped by its own routine.
- **Why this is probably the Bishop and his guard.** C64-Wiki says the
  Bishop walks the forest always with a soldier guard, and that killing the
  guard pays two sacks of gold; the documentation names him the Bishop of
  Peterborough and gives him no guard. The pair above is exactly that shape:
  two figures walking together on one row, drawn from two separate picture
  tables, with `$FC` set the moment they are placed. *Longplay*: the
  contributor's run killed the guard and not the Bishop and was paid two
  sacks, which is what `$CF7F` does with `$FC` - the first kill made while
  the pair is about pays, whoever the corpse is. Which of the two pictures
  is the Bishop is not settled: the two shapes differ, but naming either
  from 24 pixels is a reading, not a label.
  What the code does say is which half can be killed: every hit test that
  reads a character's record reads `$1BCC`/`$1BCD` (`$CE8B`, `$CE9C`, `$CEF0`,
  `$CF17`, `$CF51`), and nothing reads `$1D17`/`$1D18` for a hit. So the
  pair is one killable figure and one that is not, which is the shape of a
  guard walking with the Bishop he guards.
- **Open, and what would close it.** Whether the figure the *longplay* met
  on the hut's row is one of this pair or a third object: the placing
  covers every even row, so the pair can stand on the hut's screen like
  any other. Two things about the index want reading: `$1BCE`'s high
  nibble can name sixteen pictures where the table at `$69BD` holds
  twelve, so 12 to 15 read the corpse words at `$69D5` unless something
  keeps them below twelve; and whether the twelve are poses of one walk or
  of two, which is what would let the pair be named.

## What a complete run met

*Longplay*: the game was played from the first screen to the
"CONGRATULATIONS" panel in a tool-assisted recording the contributor
watched. What that run shows about the wood's characters and its ending -
and, because it was tool-assisted, what it shows is what the game allows,
not what a player is likely to meet:

- **The only two it dealt with were the Ent and the Bishop.** Gold bags
  picked up in the wood paid for the sword, then the bow with its quiver,
  then the three magic arrows, in the one order the three gates at
  `$CDF8`, `$CCA4` and `$CCF2` allow. The other dealing was a kill: the run
  killed the Bishop's guard and not the Bishop, and was paid two sacks for
  it. Nothing else in the wood was bought, entered or answered. Because
  the run is tool-assisted it goes to the bags it knows about in the order
  it knows, so the fact worth keeping is that the walk to the shop and back
  is affordable on bags alone - not that a player will find them so
  directly.
- **The hermit was met walking, and nothing came of it.** The contributor
  reads one of the characters as a white-clad bearded man, and saw it walking
  on the row the hut stands on - the ground the documentation gives the
  hermit, who "can cure thee of all ails" but "will allow no weapons near
  his home". Approaching him did nothing the run noticed: no heal, no
  panel, no message. So a heal is not needed to finish the game, and what
  standing at the hut does was not seen to do anything. A tool-assisted
  route does not linger, so this is weaker than it looks: a heal that fires
  only when Robin stands still at the door, or only when he carries no
  weapon, would never have shown. Whether that character is the pair of
  `$B48D`, one of them, or something else was not settled (`TODO.md`).
- **The Witch was never seen, in the whole run.** Her scene and her figure
  are in the image and both were photographed from a poked state
  ("The figure, seen" and "The count picks the tier"), but a play-through
  that reached the ending never met her. The route is the reason as much as
  anything: a tool-assisted run that knows the winning cell and the bags it
  needs can go around her, and this one did. So what it establishes is that
  the ending does not require her - a player can finish without ever
  arming `$C055` - and not that she is rare. Her arming conditions stay
  open on their own terms (`$DD`, the flowers), and no amount of watching a
  chosen route will settle them.
- **The castle is a delivery, not a level.** It was entered once, with the
  three magic arrows in hand, to reach the room `$8F2C` tests. Nothing in
  it was fought, bought or collected, and the win screen is the only thing
  that happened there.
- **The King is not accounted for.** The run did nothing with him, and the
  report does not say whether he appeared - and the documentation has no
  king in it at all, so the king who moves Robin to a blue castle is
  C64-Wiki's claim alone.

## The soldiers' arrows

- A shot is **one byte of the bitmap**, not a sprite and not an object in
  a list: `$B825` reads the byte at `$1BD2`/`$1BD3`, exclusive-ORs it with
  `$FF` and writes it back, which draws the shot on the first pass and
  erases it on the next. It is four multicolour pixels on **one
  scanline** — line 2 of the character cell, so scanline 98 of row 12 —
  eight screen pixels wide and one pixel tall: a dash, not a shape.
- Each of the three character slots has a four-byte shot record, at
  `$1BD0`, `$1BD4` and `$1BD8`. Byte 0 is the state — bit 7 a shot is in
  flight, bit 6 its direction, bits 0-5 its column in character cells;
  byte 1 is the colour-RAM byte it displaced, kept so the cell can be
  restored; bytes 2-3 are the bitmap pointer of the byte it is drawing.
- Shots fly along **row 12 of the bitmap**, the row of the path:
  `$B783`-`$B78A` builds the pointer as `$2F00` plus the firing character's
  column times eight, and `$2F00` is scanlines 96 to 103.
- **Firing is a dice roll, not a countdown.** A shot starts only when the
  slot has none in flight and `$4003 & $0F` reads zero, so about one
  frame in sixteen. There are two entry points and they are the **two
  directions**, not two kinds of character: `$B7F5`-`$B818` picks between
  `$B775` and `$B7CD` on bit 0 of the character's `$1BAA`, the same bit
  `$B2E8` uses to decide whether it walks left or right. `$B775` starts
  the shot one cell left of the character and marks bit 6 of the record,
  which `$B847` reads as "move left"; `$B7CD` starts it three cells right
  and marks bit 6 clear, "move right", and refuses when the column it
  computes has already reached 39.
- `$B847` moves every shot in flight after erasing it: the pointer steps
  by 8 bytes, which is one character cell a frame, the column steps by
  one, the colour cell it arrives in is saved and the shot is XORed back
  on. A shot stops when its column reaches 39 or 0 (`$B8A5` clears the
  record). Thirty-nine cells at one a frame is 0.78 s to cross the screen.
- The colour it paints is `$ED`, set to 1 before every draw
  (`$B7B9`, `$B89B`, `$B8E2`), and restored from the saved byte when the
  shot leaves. That 1 is the harm code the cell test looks for.
- The sound is `$5A` = `$89`, put there by `$B7C8` and `$B820` as the shot
  starts; `$5A` is the byte the interrupt's voice-3 player reads.
- Seen live: with the stick worked and the fire button used from the safe
  snapshot, `$B775` ran 45 times in 25 s, `$B847` 3,441 times, and the
  colour cells of rows 12 and 13 were written 1,484 times. `$B7CD` never
  ran in that time, so on that screen every character that fired was
  walking left.

## The things lying in the wood

- **Two tables of spots.** Each row of a table is a place in the wood: the
  map column, the map row and the cell it is drawn at, with the kind of
  thing standing there in a table of its own. The small things have 48
  spots - columns at `$C256`, rows at `$C286`, cells at `$C2B6`, kinds in
  `$1CDB` - and `place_small_items` at `$C357` walks all 48 for the
  current screen, drawing the kind's 16-byte picture from the word tables
  at `$78AF` and `$78A7` into two cells and two colours into the shadow
  planes at `$D9E0` and `$05E0`. The big things have 32 spots - columns at
  `$C4B3`, rows at `$C4D3`, cells at `$C4F3`, kinds in `$1CA8` - drawn 24
  bytes wide from `$C47F` and `$C47B` by `place_big_items` at `$C565`.
  `$9319` calls both as a screen is drawn.
- **Walking into one collects it.** `collect_small_item` at `$C40F` takes
  the small thing under Robin (kind in `$FF`, x window in `$FD`/`$FE`) and
  `collect_big_item` at `$C5FB` the big one (kind in `$40`, window in
  `$42`/`$43`); both want his x inside the window and his y between `$35`
  and `$53` (`$45` for the big one), then blank the picture and its
  colours and sound `$5A` = `$0E`. A big kind 1 adds a life, `$5D` up one
  and stopped at nine and the numeral redrawn; any other big kind sets the
  arrows `$D7` to ten and redraws their count. A small kind goes into the
  carried list at `$1C84`, newest first: `$CBF1` shifts the eight slots
  up and drops the kind in, then `draw_carried_items` redraws the panel.
- **A collected thing is put back elsewhere.** `$C533` puts an extra life
  back, `$C54C` an arrow bundle, `$C32B` a small kind 1 to 3 and `$C306` a
  small kind 4, each into the first free spot from a random index. Small
  kind 4 is the bag of gold: it is the entry `$CCA4` and `$CCF2` spend
  three at a time, and `$CC0D` leaves it alone, as the flower trade
  below shows.
- **The replacement can write past the big table.** `$C533` and `$C54C`
  search 64 spots (`AND #$3F`) where `$C565` scans 32, and the next six
  bytes, `$1CC8`-`$1CCD`, are the used flags `spawn_characters` clears and
  sets: an index of 32 to 37 sets one of those flags, 38 to 50 lands in
  bytes nothing reads, and 51 to 63 writes over the small things' kinds at
  `$1CDB`. A flag set that way is cleared again by the next spawn, and six
  of them at once would leave `spawn_characters` no free slot to find.
  Whether play ever reaches those indices is open.
- **What the six pictures are.** The contributor read the naming sheet
  (`work/kinds.png`, one kind drawn at a time by `work/kinds.py`) and
  named them: small kinds 1, 2 and 3 are flowers, in three colourings -
  the ones the Witch takes, below - small kind 4 is a bag of gold, big
  kind 1 is a ring with a gap in it, which is the extra life, and big
  kind 2 a quiver with arrows, which is the ten arrows. The code agrees
  with all but the reader's eye for the first four, which is the only
  evidence there can be: nothing in the game names a picture.
- **The Witch takes flowers, six at a time, and leaves the gold.**
  `witch_scene` at `$C055` is called every frame from `$8EB4` and returns
  at once unless `$DD` is set. While `$DC` counts down from 32 it repaints
  the figure; at zero it calls `take_flowers` at `$CC0D`, which walks the
  carried list `$1C84` and shifts out **every entry that is not kind 4**,
  up to six, leaving the number taken in `$F0`. Kind 4 is the gold bag, so
  what she takes is the flowers and every other carried thing and never the
  gold. A run with one bag in the list ended every tier below with the bag
  still there.
- **The count picks the tier, and the tier picks where he lands.** With
  something taken, `$C097` jumps into `$C0C3`, which subtracts one, masks
  to three bits and doubles, so the eight words at `$C0B3` are read at
  `2 x (n - 1)`. With nothing taken the weapons and the quiver go instead:
  `$C099` clears `$A9` and `$D7`, redraws both counters and fades. Read
  from the table, and then measured in the emulator (`work/witch_tiers.py`,
  one run a count, 15 December 2026):

  | flowers taken | tier | where he ends | what else |
  |---|---|---|---|
  | 0 | `$C099` | one of the four screens at `$C16A`, x 80, y 64 | `$A9` and `$D7` cleared: no weapon, no quiver |
  | 1 or 2 | `$C0D9` | column 11, row 6, x 80, y 64 | - |
  | 3 or 4 | `$C0A5` | one of the four screens at `$C16A` | - |
  | 5 | `$C100` | the shop's screen: row `$20`, column `$21`, x 80, y 64 | - |
  | 6 | `$C0AC` | the same screen | `$F7` = `$26`, 38 points of energy |

  The eight words are `$C0D9 $C0D9 $C0A5 $C0A5 $C100 $C0AC $C0AC $C0AC`,
  so the top tier covers six and, if the cap ever let a seventh through,
  seven. The four screens at `$C16A` are (column, row) 12, 9; 2, 13; 1, 16;
  11, 17, all with x 80 and y 64, and the first of them - row 9, column 12
  - is drawn as masonry inside the region the montage reads as the castle
  (`work/witch-screens.png`). So the documentation's "without enough
  flowers she sends him to the castle" is right one tier in four: three or
  four flowers is the tier that may dump him in a castle room, while one or
  two puts him on the same forest screen every time.
- **Every path blanks the screen through `$C17A`, and how it leaves is what
  splits them.** That routine runs nineteen passes of a frame wait (`$16`
  counts down from `$13`), turns the sprites off (`$D015`), clears `$B8` so
  the play loop stalls, and ends at the `BMI $C1B0` at `$C1A6`. `$C1B0` is
  a one-byte instruction of its own: the image ships `$EA`, a NOP, so the
  blank falls through into `witch_warp_random` at `$C1B1` and never
  returns. A caller that wants it back writes `$60`, an `RTS`, over that
  byte before the call and `$EA` back after it - `witch_tier_fixed`
  `$C0D9`, `witch_tier_shop` `$C100` and `lose_life` `$9F8E` do, and
  `witch_tier_random` `$C0A5` does not, which is why the empty-handed path
  and the three-or-four tier end on one of four random screens and the
  others do not.
- **Which screen she appears on is chosen, once a game and again after
  every visit.** `arm_witch_screen` at `$C03B` takes `random` (`$4003`),
  masks it to `$07`, patches that value into its own `ADC` immediate and
  adds the byte's own low two bits to it (`$C03E`-`$C046`), doubles the sum
  and reads a record from `$C003`. The records are four bytes each and six
  of them exist - (row, column, then two bytes nothing reads) - and the sum
  only ever takes the values 0, 2, 4, 6, 8 and 10, so all six are in reach:

  | record | row | column | last two bytes |
  |---|---|---|---|
  | 0 | 0 | 2 | `$00 $0D` |
  | 1 | 3 | 4 | `$04 $0E` |
  | 2 | 7 | 4 | `$08 $0E` |
  | 3 | 9 | 5 | `$0A $03` |
  | 4 | 12 | 4 | `$0F $07` |
  | 5 | 18 | 7 | `$0C $0B` |

  Row goes to `$A7` and column to `$A6`. Records 2 and 3 are reachable from
  two values of the masked random byte each and the other four from one, so
  she is twice as likely to be armed on (7, 4) or (9, 5) as on the rest.
  `$C03B` is called once per new game, from the set-up at `$8D4A` (its
  caller `$8E44` is the chain that restarts after a game ends), and again
  at the end of every visit (`$C0A8`, `$C0FC`, `$C123`) - so her next
  screen is re-rolled each time she has been met.
- **`$9319` is what arms her, on the screen draw.** It compares the screen
  being drawn, `$88` and `$87`, against `$A7` and `$A6`. On a match it sets
  `$DD` to 1 and `$DC` to `$20`, clears the 96 bytes at `$FD28` and carries
  on placing the screen's items; on a miss it sets `$DD` back to 0. Two
  more things fall out of that: `$DE`, which is written 0 there, is read
  nowhere in the image, and the last two bytes of each `$C003` record are
  read nowhere either. So the answer to "what arms the Witch" is the
  screen draw and nothing else - poking `$DD` never lasts past the next
  draw - and the answer to "when" is: the next time Robin's walk takes him
  onto one of those six screens.
- **Measured, tier by tier, in the snapshot.** `work/witch_tiers.py` loads
  `work/play-forest.vsf`, waits for play, fills the carried list with 0 to
  6 kind-1 flowers and one gold bag, pokes `$F7` to 80 so a tier that
  writes it can be told apart, sets `$DD` to 1 with `$DC` at 0 and reads
  where he ends. On 15 December 2026:

  | flowers in the list | `$F0` taken | end screen | `$F7` | weapons | arrows | bag |
  |---|---|---|---|---|---|---|
  | 0 | 0 | column 11, row 17 (a random spot) | 80 | `$00` | 0 | left |
  | 1 | 1 | column 11, row 6 | 80 | `$00` | 0 | left |
  | 2 | 2 | column 11, row 6 | 80 | `$00` | 0 | left |
  | 3 | 3 | column 11, row 17 | 80 | `$00` | 0 | left |
  | 4 | 4 | column 11, row 17 | 80 | `$00` | 0 | left |
  | 5 | 5 | column 0, row 2 (the shop's screen) | 80 | `$00` | 0 | left |
  | 6 | 6 | column 0, row 2 | **38** | `$00` | 0 | left |

  The weapon and arrow bytes read 0 throughout because that snapshot has
  none in hand; the empty-handed row is the one that clears them, and the
  earlier `work/witch_test.py` runs - which had a weapon and five arrows -
  kept them in every tier that took at least one flower.
- **The `$D8xx` cluster is the loaded image twice, not a second code path.**
  At the hand-over, `$BCCE`-`$C2B5` and `$D639`-`$DC20` are byte-identical,
  1,512 bytes each: `object_erase`, `object_paint`, `object_frame_shift`,
  the warp machinery at `$BDFC`-`$BFD4` and the whole Witch scene. At play
  four bytes of the pair differ, at three sites, and every one of them is a
  byte the running game writes into itself. `$C047` reads `$01` where its
  twin `$D9B2` reads `$00`, the `ADC` immediate `arm_witch_screen` patches;
  `$C1B0` reads `$60` where `$DB1B` reads `$EA`, the blank's `RTS` that the
  fixed and shop tiers bend; and `$BCE1`-`$BCE2` read `$8D $75` where
  `$D64C`-`$D64D` read `$BB $BB`, the operand `hedgehog_draw` fills before it
  reads through it - `$BCD5` stores the low byte of the pointer at
  `hedgehog_frame_table,y` and `$BCD8` the high one from the next byte - so the
  live pair holds the pointer of its last call, `$758D` here, while the twin
  keeps `$BBBB`, the address the image ships there and nothing ever reads.
  So the copy is the image as it stood before the game began patching, which
  makes it a second, independent witness to all three sites.
- **The copy cannot run: nothing calls it, and the CPU cannot see it.**
  Three findings, each enough on its own.
  - No call names it. No `JSR`, `JMP` or `JMP (abs)` anywhere in the image
    reaches `$D639`-`$DC20`: the two raw matches at `$C08B` and `$D9F6` are
    the `CPY #$20` / `BNE` pair of `witch_scene`'s copy loop and its twin,
    not calls. There is no `JMP (abs)` at any instruction boundary in the
    typed code; no address pushed and returned through; the five calls whose
    operands the game patches all take their targets from local tables
    (`$958D`, `$979F`, `$9AB8`, `$A905`, `$C0B3`), and none of those names a
    duplicate; and the two `STA $FFFE` sites (`$0939`, `$FEE1`) lie in the
    start-up chain this release never runs, both outside the `$4000`-`$BFFF`
    the game itself occupies. `work/twin_reach.py` prints all of it.
  - The machine cannot fetch it. The duplicate lives in the RAM under the
    I/O area, which the CPU sees only with CHAREN clear. At play `$01` reads
    `$15` and the game's one `STA $01` (`$8CBE`) leaves CHAREN set, so a
    read there goes to the I/O chips: `$D639` answers `$00` from the SID's
    mirrored registers where the emulator's own RAM bank holds `$29 $03`,
    the `AND #$03` of `object_draw`, and `$D800`-`$DBFF` answers from colour
    RAM. Even a call there would not run these bytes.
  - Where it came from is the loader. `work/shadow_writer.py` boots the
    release from its tape and samples that RAM through the emulator's own
    bank: it is VICE's uninitialised pattern until t≈87 s, when `$01` reads
    `$00` - ROMs and I/O both out - and the block turns into the code. That
    is the relocator at `$0100` moving 59,134 bytes of `$0D20`-`$F41D` down
    to `$0801`-`$EEFE` with everything banked out. The move is a plain
    copy, so the duplicate arriving at `$D639` means the unpacked image held
    the same 1,512 bytes twice, `$196B` apart; why the image does is open,
    and is a question about the packer, not about the game.
- **The figure, seen.** On that run 91 of the 96 bitmap bytes of the
  block at columns 19 to 21, rows 9 to 12 differed from the montage's
  capture of the same screen, so the scene really does paint there:
  `draw_witch_figure` at `$C127` copies what `$C064` built in `$FD28`,
  `$FD40`, `$FD58` and `$FD70` from the three byte tables at `$7847`,
  `$784F` and `$7857`, and writes colour 7 with character `$AE` into the
  screen and colour RAM at `$057B` and its three rows below.
  `work/witch-figure.png` is that block at six times size: a small figure
  with a pale green face, white hair to either side and a brown body. The
  contributor, shown the capture, names her as the Witch - or at least a
  female character - so the scene has a character as well as a price. Her
  picture is built afresh on every visit, so nothing about it is stored in
  the game's own data.
- **What a warp does once it has picked the screen.** Every copy ends the
  same way. `warp_draw` at `$C1CD` raises `$F9`, calls `draw_screen`,
  clears it, calls `screen_wipe` and `$BDFC`, calls `$9319` to place the
  things lying in the wood, turns sprites 0 and 1 on and sets `$B8` to 1,
  so the game is in play again. `place_robin_sprites` at `$9A89` then puts
  both Robin sprites at his position: `$75` plus `$0C`, doubled, into
  `$D000` and `$D002` with the ninth bit in `$D010`, and `$76` plus `$32`
  into `$D001` and `$D003`. The twins at `$BFD6` and `$D941` add two more:
  `reset_characters` at `$B1F2`, which spawns all three rows and zeroes the
  twelve counters at `$1D0B` the game keeps for them, and
  `choose_warp_destination` at `$BE36`, which picks one of the eight
  screens listed as pairs at `$BE20` and writes its row and column to
  `$FD20` and `$FD21`, then the destination's bitmap pointer `$2BD8` to
  `$FD22`; then `$8CFE` is set to 1. So the twin is the harder warp: a
  random screen out of eight, new characters, a new picture pointer and a
  flag, where the Witch's copies warp to a fixed screen and only redraw.
  `$9319` and `start_attack` both compare the current screen against
  `$FD20` and `$FD21`, so the destination is drawn through `$BE5D` and
  Robin cannot swing his staff there.
- **Gold is spent three at a time, on one screen.** `$CCA4` and `$CCF2`
  are called every frame from `$8EBA` and `$8EC0`, and each returns at
  once unless the current screen is the one the level set-up picked. Both
  count kind-4 entries in the carried list to three and call `$CD37`,
  which removes exactly three bags. `$CCA4` then wants `$A9` bit 1 clear
  and bit 0 set - a sword and no bow - and gives the bow, `$D7` ten arrows
  and bit 1; `$CCF2` wants both bits and `$D6` under three, and adds one
  magic arrow. A third counter, `$CDF8`, spends the same three bags to set
  `$A9` bit 0 at `$CE25`, the sword, so one screen sells all three
  weapons.
- **The shop stands on one of four screens, and wants him in a spot.**
  `$9400` and `$9408` pick that screen from the four pairs at `$938F` -
  row 2 column 0, row 2 column 6, row 6 column 3 and row 9 column 14 - so
  where the weapons are sold changes from game to game. In this snapshot
  the pick was row 2 column 0, and `work/shop-a.png` shows that screen
  with a large face carved into a tree trunk above Robin.
- **Buying wants him in a spot, and the spot is tested live.** `$CD6F`,
  which all three gold counters call before they count the bags, returns
  with the carry set only if two things hold: `$76` under `$2D`, and `$75`
  inside a band forty wide that starts at (`$9387` and seven) times
  twenty. `$9387` is written once, at `$9412` in the level set-up, so the
  band is fixed for a game and differs between games: the byte held `$0C`
  on one load and `$0A` on another. That writer is `sta $9387,y` with y at
  zero, the first of three bytes planted at `$9387`, `$9389` and `$938B`
  from the tables at `$9397`, `$9398` and `$9399`, so the level set-up
  puts a small record there; what the other two bytes are is unread. The
  second copy of the same test, at `$CE37`, reads `$937E` instead, and
  that one comes from one of the four four-byte records at `$93AF`,
  picked by `random` and three at `$93BF`. The test was run both ways from `work/play-forest.vsf`,
  each with three bags in the carried list and the screen put on the
  picked one (column 0 row 2) with his y at 40: with his x at 60, inside
  the 40 to 80 band `$0A` gives, the weapon byte went from `$00` to `$01`
  and all three bags were taken; with his x at 100, outside the band, the
  weapon stayed `$00` and the bags stayed in the list. Standing on the
  right screen with the right money is not enough.
- **All three purchases, run live.** With the band put at 40 and his y at
  40, five bags in the carried list and the screen on column 0 row 2:

  | what he held | his x | after | bags |
  |---|---|---|---|
  | nothing | 60 | weapon `$01`, a sword | three taken |
  | a sword, `$A9` = `$01` | 60 | weapon `$03`, arrows 10 | three taken |
  | sword and bow, `$D6` = 0 | 60 | magic arrows 1, arrows untouched | three taken |
  | sword and bow, `$D6` = 0 | 140 | nothing | all five kept |

  So each counter does exactly what its code says: `$CDF8` sets bit 0,
  `$CCA4` adds bit 1 and ten arrows, `$CCF2` adds one magic arrow and
  leaves the ordinary arrows alone, and every one of them spends three
  bags and takes nothing from outside the band.
- **The landmark records, as values.** The set-up at `$93BF` makes one
  pick, a random 0 to 3, and uses it twice: once for the shop screen from
  `$938F` and `$9390`, and once for a three-byte record from the tables at
  `$9397`, `$9398` and `$9399`, read with the pick doubled. The four go
  together:

  | pick | shop screen | record at `$9387` |
  |---|---|---|
  | 0 | row 2 column 0 | `$0A $0B $2A` |
  | 1 | row 2 column 6 | `$2A $2B $0C` |
  | 2 | row 6 column 3 | `$0C $0D $2C` |
  | 3 | row 9 column 14 | `$2C $2D $09` |

  This snapshot's pick was 0, which is why `$9387` held `$0A` and the shop
  wanted his x in 40 to 80. The same routine then patches four operands,
  `$937E`, `$9380`, `$9382` and `$9384`, with one of the four-byte records
  at `$93AF`, picked by a second `random` and three: `$09 $0A $29 $2A` for
  picks 0 and 1, `$0C $0D $2C $2D` for pick 2 and `$0A $0B $2A $2B` for
  pick 3. Every number in both records falls in one of two ranges, nine to
  thirteen and forty-one to forty-five, so both records describe where a
  landmark stands on its screen; the three-byte one belongs to the shop,
  and which test the four-byte one feeds is still unread.
- **Three landmarks, each drawn onto its own screen.** `draw_mark_home` at
  `$945E` draws one on the screen the level set-up saved in `$24` and
  `$25`, `draw_mark_picked` at `$9478` one on the screen in `$22` and
  `$23`, and `draw_mark_shop` at `$9492` one on the screen in `$20` and
  `$21`, each by handing `draw_list` a nine-byte script: a count of four,
  then four pairs of a picture number and a cell. The scripts sit at
  `$9374`, `$937D` and `$9386`. The seller's four blocks go to cells `$1C`
  to `$1F` with pictures `$0A`, `$0B`, `$2A` and `$2B`; the other two
  stand three to seven cells right with pictures `$0B`/`$0C`/`$2B`/`$2C`
  and `$0C`/`$0D`/`$2C`/`$2D`. All three are the same figure with its
  picture numbers one apart and its second pair 32 above its first, and
  they take their colours from the cells of the screen they stand on,
  which is why the seller is green on one screen and brown on another.
- **The seller is drawn where the shop is, not built into the screen.**
  The montage of all 320 screens shows the face on one screen only, row 2
  column 0 (`work/shop-a.png`); move the pick in `$20`/`$21` to row 2
  column 6, draw that screen, and the same face appears there
  (`work/shop-b-shop.png`) on a screen whose capture holds nothing but
  trees. So the contributor's reading holds: the seller is a character the
  game draws, the Ent of the instructions, and the place where gold buys
  weapons is exactly the screen the three counters demand.
- **One byte does two jobs.** The seller's script's second byte, `$9387`,
  is also what `$CD75` reads to build the band the buyer must stand in, and
  that byte is the *picture number* `$0A` of the seller's first block. The
  band was proved a position test by two runs - buying at his x of 60 and
  not at 88 or 100, with nothing else changed - so the game really does
  derive the buyer's footing from a byte of a drawing script. Whether that
  is deliberate or two uses of one byte that happen to share the address is
  open, and it should not be described to a reader as if the band were the
  seller's own x.
- **A table of twenty-six screens.** `screen_in_mark_table` at `$9442`
  builds row times sixteen plus column and searches the twenty-six entries
  at `$9428` for it, skipping row `$13`, and comes back with the carry set
  when the screen is one of them. What the answer is used for is unread.
- **The three landmarks are three buildings.** Drawn one at a time onto
  the same screen, the three scripts give `work/figures.png`: the one in
  `$0B $0C $2B $2C` is a tall tree with a dark opening in its trunk, a
  hollow; the one drawn from the patched picture numbers is a hut with a
  pointed roof and a door; and the seller's, `$0A $0B $2A $2B`, is the tree
  with a face. So the wood has three drawn structures on three of its
  screens - the hollow on the screen the level started on, the hut on the
  screen the set-up picked, and the face tree on the shop's screen - and
  the set-up's random patch changes the hut's pictures, not the other two.
- **Colour is the screen's, not the figure's.** The same face is green on
  row 2 column 0 and brown when drawn elsewhere, and the hut and the hollow
  likewise take their colour from the cells of the screen they stand on.
- **A cell is a column, not a place on the screen.** Both tables hold
  cells from 5 to 31, all below 40, and `place_small_items` writes at
  `$05E0 + cell` in the screen and `$D9E0 + cell` in colour RAM, which is
  character row 12; its 16 bitmap bytes go to `$2F00 + cell × 8`, the same
  cell of the picture at `$2000`. So a small thing is drawn two cells wide
  on rows 12 and 13 of the screen whatever its spot, and a big one three
  cells wide from the same row. The two tables differ in width, not in
  height. How that sits with the collect test's `$76` window of `$35` to
  `$53` is open: the picture's strip is rows 12 and 13, at `$76` of 96 to
  111, and the test compares his `$76` to 53 to 83, so either the window
  is measured somewhere on his body other than the whole, or the picture
  hangs above the line he collects on.
- **The weapons sit in the same strip.** Columns 26 to 39 of rows 21 to 24
  hold the two carried weapons: `draw_weapon` at `$CA7B` clears the 112
  bytes of four character rows from `$3B10`, draws the frame from the four
  14-byte pictures at `$CA43`, `$CA51`, `$CA5F` and `$CA6D` in colour
  `$0B`, lays the sword over it when `$A9` bit 0 is set and exclusive-ORs
  the bow in when bit 1 is, and `draw_carried_items` at `$CB51` draws the
  eight slots of the carried list, each placed by the eight-byte record at
  `$CB11` and pictured from the four-word records at `$CAFF`.

- **How the weapons are composed.** `draw_weapon` at `$CA7B` clears
  four 112-byte bitmap runs at `$3B10`, `$3C50`, `$3D90` and `$3ED0`,
  draws the four 14-byte cell pictures at `$CA43`, `$CA51`, `$CA5F` and
  `$CA6D` into `$0762`, `$078A`, `$07B2` and `$07DA`, sets those colour
  cells to `$0B`, and then fills the runs from five stored pictures: with
  the sword held (`$A9` bit 0) `$C8FB`, `$C96B` and `$C9DB` are copied to
  the lower three rows, and with the bow held (`$A9` bit 1) `$C81B` is
  copied to the top row and `$C88B` is ORed into the second. The OR is
  what lets both weapons share the row, and it is an OR, not an
  exclusive-or.
- **What the Witch is drawn from.** `draw_witch_figure` at `$C127` copies
  four 24-byte rows of bitmap from `$FD28`, `$FD40`, `$FD58` and `$FD70`
  into `$2BD8`, `$2D18`, `$2E58` and `$2F98` and then gives the cells
  round them colour `$07`: the figure that appears on a witch screen is
  pictures in the bitmap, not a sprite.
- **The figure that walks the picture.** `$BF0F` steps it: `$DA` says
  whether anything is being animated and `$DB` which of the five
  128-byte frames it is on, the pacing counter `$A5` counts down, and the
  next frame goes through `bitmap_blit` from the table at `$75BD` to the
  address in the pointer at `$FD22`. Frame 4 hands over to `$B6C9`, which
  is the column test that decides whether the figure walking with a
  soldier is on Robin's screen.
- **Robin dissolving.** `$A00F` is what the game plays when the last life
  goes: it walks the index bytes at `$9FDF` and ANDs the byte at
  `$0820,y` and the byte at `$0850,y` - the two halves of his sprite
  pictures - with a fresh number from `random`, so the figure wears away a
  pixel at a time, `$4111` pausing two rounds between entries; then it
  walks the same list again and zeroes those bytes in `$0800`, `$0820` and
  `$0850`, which is the figure going. The counter at `$A03A` looks like it
  should repeat the dissolve, but `$A039` loads A with zero and the branch
  after it is never taken, so each pass happens once.
- **The panel's letter buffer.** `$4332` clears 1,440 bytes at `$1394`,
  the buffer of letter numbers the panel's lettering is drawn from, and
  then 720 bytes at `$0400` and 720 at `$D800`. `$9203` is its one call.
- **The small things' tables are split in two.** `place_small_items`
  reads `$78AF,x` into `$02` and `$78B0,x` into `$03` - one pointer, made
  of the low bytes at one address and the high at the next - and
  `$78A7,x` into `$28` and `$78A8,x` into `$29`, the two colour bytes it
  writes into the shadow planes at `$D9E0` and `$05E0`. The big things
  are the same shape: `$C47B`/`$C47C` the pointer, `$C47F`/`$C480` the
  colours.
- **Three row entries nothing follows.** The word the wood row table
  holds for map rows 16 to 19 points at `$F04E`, `$F3C8`, `$F5D6` and
  `$F754`, and those rows draw no second list, so none of the four is
  ever read. `$F04E`, `$F5D6` and `$F754` are the picture data that fills
  the bank before the letter table at `$F0A0`.

- **The row pointers.** Four word tables point at the rows of a picture
  the panel and the status strip are drawn in: `$8F75`, eight words, the
  bitmap address of each of a block's eight rows, `$2000`, `$2028` and on
  forty bytes apart; `$8F85`, eight words, the shadow screen matrix's
  address for the same eight rows, `$1394`, `$1399` and on five apart;
  `$8F95`, twenty words, the column offset added to that address, 0, 40,
  80 and on to 760; `$976D`, twenty-four words, the colour RAM rows from
  `$D800` forty apart; and `$982D`, twenty-four words, the bitmap rows of
  a picture block, `$2000`, `$2140` and on 320 apart. `$9115` reads
  `$8F85` and `$9126` adds the entry from `$8F95` to it; `$8FE3` reads
  `$8F75`; `$A9D6` reads `$982D` for `pixel_plot`, with `$9C94`, `$9E33`
  and `$A7DE` beside it; `$99A5`, `$9CBF`, `$9E3D`, `$9F2E` and `$A7ED`
  read `$976D`.
- **A cell's two colours come from two bytes, and the third from a
  third.** The panel's ground band at rows 18 and 19 is the one place in
  the game where all three are copied from tables the code names, so it
  settles what the picture blocks do by arithmetic: `$696D`'s twenty bytes
  go to the colour matrix at `$06D0`, `$6995`'s to colour RAM at `$DAD0`,
  and in multicolour bitmap mode the matrix byte's high nibble is the
  %01 colour and its low nibble the %10 colour, while colour RAM's low
  nibble is the %11 colour (`c64-reference`, "The video chip"). The
  bytes read `$08` and `$88` for the first cell, which draws it in black,
  light grey and light grey. Each block of the four is a row of the band;
  `status_panel_draw` copies them to the left half and again backwards
  into the right half, so the band is mirrored.
- **The Hermit's window is built, not copied.** `$B9B0` writes a ramp of
  0 to 31 into the 32 bytes at `$1BDC` and then copies the 96-byte picture
  that `$1C8F & 7` names into `$1BFC`; `$B9DA` translates every byte from
  24 on through `$0300` and reverses each three-byte row, skipping byte
  63, the byte a sprite does not display. So the figure is a window of two
  sprites and the ramp is filler where the character pictures carry 24
  zeros - the two are built by different code for the same slot.
- **Two tables the attack can be drawn from.** `$9B90` doubles `$AA`,
  reads `$981B` and patches the operand at `$9E1A`/`$9E1B` with a pointer
  from `$83E5` or, when that byte is 2, from `$8401`. The copier at
  `$9E17` reads the patched address, so one routine serves both.
- **A third way the figures are placed.** `$B1CA` is what a new screen
  goes through: `$99` is set to 1, the twenty-four frame counters at
  `$B0AB` are zeroed, `$97`/`$98` are pointed at `$1934`, and
  `character_a_draw`, `$BA21` and `draw_character_slots` then put the
  three figures and their pictures in place.
- **A routine nothing calls.** `$AC26` is sixty-four bytes the
  disassembler typed as data. It is code: it clears `$45`, calls `$CE41`,
  and draws eighteen entries from the pointer table at `$AE1A`/`$AE1B`
  through `$A7D8`. No jump or call in the image names it, so this copy is
  never run.

- **Where the row table comes from.** `$92F1` builds the twenty words at
  `$126C`: the pointer starts at `$EB28`, is stored for each row, and
  `list_next` is called sixteen times between one row and the next, once
  past each column's list, so a row's pointer steps over all the lists it
  holds. `$9222` then reads that table.
- **What the attack is picked by.** `$9B23` sets `$AA`: with the bow held
  and an arrow left it writes zero and takes an arrow off (redrawing the
  count with `draw_arrow_count`), with the sword it writes 8, and with
  neither it writes 4 - so `$AA` names the picture run the attack is drawn
  from, and the unarmed swing is its own run.
- **The attack's script is shifted, not rewritten.** `$9D88` translates the
  eighty bytes at `$FD90` through the table at `$0300` and then copies
  each row of the buffer down one through the patched store at `$9DA9`, so
  a fresh row arrives at the top for the next step of the picture.
- **The energy bar is a run of screen cells.** `$CC69` writes the
  character `$A2` into screen memory from `$0720` once for every point of
  energy in `$F7`, stops at `$27` cells, and fills the rest of the forty
  with zeros; a negative energy is set to zero at `$CC8D` and the bar is
  drawn empty. `$CC48` paints the panel block above it, copying the
  sixteen-byte pattern at `$CC94` twenty times from `$3900`.
- **The Hermit's placement.** `$B90D` takes the table entry at `$B8F8` for
  the map row into `$1C8C`, copies four bytes from `$B8FC` into
  `$1C90`-`$1C93` for the bounds, seeds `$1C8D`/`$1C8E` from them and sets
  `$1C8F` to `$80`, which is frame 0 facing one way.
- **The picture copier and the shot.** `copy_character_picture` at `$B44A`
  copies 104 bytes into the window `($97)` after 24 zeros, steps the
  pointer `$80` on to the next slot, and then reads the record at
  `$1BA9`/`$1BAA` and jumps to `fire_shot_right` or `fire_shot_left` by its
  direction bit - so a soldier placed on the screen takes his shot in the
  same call.

- **The picture decoder.** `$9597` is called from `$90D1`: the pointer
  table at `$958D` names the block, `$64` and `$65` give its size (their
  product times eight, patched into the length compare at `$95CE`), and
  every byte is brought into `$1000` and translated through the table at
  `$0300`, which turns one-bit patterns into the two-bit ones the bitmap
  takes. `$95D1` then points `$70`/`$71` at `$10C8`, the second half of
  the buffer. `$4229` clears `$1000`-`$1FFF` first, by patching its own
  store operand.
- **The release's screen build.** `$424B` clears the video chip's sprite
  registers (`$D000`-`$D010` and the enables, expand bits, priority and
  multicolour bit) and then flashes the border with `inc $D020` until it
  is interrupted; `$426D` expands sixteen sixteen-byte blocks from
  `$10EC` into `$2280`, stepping the source by sixteen and the
  destination by `$138` a round.
- **The random generator eats picture data.** `random` at `$4003` does
  `lda $81CA` and exclusive-ors it with `$DC04`, so a byte of the picture
  bank is part of every number the game draws. The sequence changes when
  the picture does.
- **The mark the shop leaves.** `$94EC` and `$951A` are the two halves of
  `draw_mark_shop`: each writes a `$BB` and a colour into the two cells a
  mark covers, one for the column above the other, and both patch
  themselves at `$94DA` and `$9508`.
- **The spots are emptied and filled a byte at a time.** `$C2E6` zeroes
  the forty-eight kind bytes at `$1CDB` (the half of `wipe_column` that
  empties a column), `$C337` finds the first zero in the same table when a
  small thing has to be placed, and `$C513` zeroes the thirty-two kind
  bytes at `$1CA8` for the big things.
- **The warp's choice.** `$BE5D` sets `$F1` to zero and compares Robin's x
  `$75` with `$50`, which is how `choose_warp_destination` decides which
  screen he lands on. `$C01B` is a ramp of 0 to 31 that `$C064` shuffles
  by writing X and Y into the operands at `$C085`/`$C087` and reading the
  table at both, so the order the warp draws its columns in is mixed
  rather than fixed.

## The game's own words

The lettering is not a character set: each letter is a picture, and a row of
text is a list of picture numbers.

- **The alphabet.** A letter is a number: 0 to 25 are A to Z and 36 is a
  space, so every string in the game can be read straight out of memory.
  The picture for each number is a 32-byte entry in the word table at
  `$F0A0`; `$AE32` takes a row's numbers, looks each up there, and copies
  16 bytes of it to the screen at one of the six words at `$AE28`
  (`$2480`, `$2840`, `$2C00`, `$2FC0`, `$3380`).
- **A row of lettering is a descriptor**: a column, a row, a count, four
  bytes that are always `$A7 $01 $A2 $0B` in the panel and `$E3 $01 $E6
  $0B` in the control legend, then the letters. The two pairs of four
  bytes are the part of the format this run has not explained; the words
  themselves read cleanly past them.
- **The game-over panel's five rows**, pointed at by the count and five
  words at `$AE77`: `$AE98` "GAME OVER" at column 11 row 2, `$AEA8`
  "MAGIC ARROWS" at column 4 row 8, `$AEBF` "AREA COVERED" at column 4 row
  11, `$AED6` "OVERALL" at column 4 row 14 and `$AEED` "PRESS FIRE" at
  column 10 row 21. That confirms the panel reading of the earlier pass
  from the game's own text rather than from a screenshot.
- **The rest of the words in that block.** `$AE82` holds a descriptor,
  column 5 row 2 count 15, that reads "CONGRATULATIONS". `$ADFF` reads
  "PRESS RETURN " for count 13 and the letters carry on past the count as
  "TO ENDG" until a byte that is not a letter, so the phrase the screen
  shows is at least "PRESS RETURN TO ENDG" and the G is the first letter
  of a word the table after it cuts short. `$ADAF`, `$ADBF`, `$ADCF`,
  `$ADDF` and `$ADEF` are five more rows, each nine letters at column 8,
  rows 3, 6, 9, 12 and 15: "LEFT", "RIGHT", "UP", "DOWN" and "FIRE", each
  followed by spaces and a `$2A` at the sixth cell, which is not a letter
  but a marker the control screen draws beside the name being changed.
  `$AD87`, `$AD93` and `$AD9F` hold Q, W, E ... in alphabetical numbers,
  one keyboard row at a time, so a key press is turned into a letter
  number through them.

## The game-over panel

- **Its lettering is a table, and the table says what the numbers are.**
  `$AE77` holds five, the number of rows, and `$AE78` five word pointers,
  one a row. Each row is a descriptor `draw_row` reads: the column, the
  row, the letter count, then letters that index the letter pictures at
  `$F0A0`. Read out of the image's own bytes, the rows are `GAME OVER`
  at `$AE98`, `MAGIC ARROWS` at `$AEA8`, `AREA COVERED` at `$AEBF`,
  `OVERALL` at `$AED6` and `PRESS FIRE` at `$AEED`. So the three numbers
  are the magic arrows, the area covered and the overall, and there is no
  gold on the panel: the gold the documentation sells the arrows for is
  the carried list's type 4, counted in the strip at the bottom of play
  and spent three at a time in the shop.
- **The area is the covered map.** `$1C70`-`$1C83` is twenty bytes, one a
  map row, and each byte's eight bits stand for the row's sixteen map
  columns two at a time: `$CDA6` sets the bit for the screen being drawn
  (`$402E` is the mask, `$80` down to `$01`), and `$9319` is its only
  caller, so the bit is set the first time a pair of columns is visited
  and nothing changes on a second visit. Held live: at map column 1 of
  row 16 the row's byte read `$80`, and after crossing to column 2 it read
  `$C0`, one bit added and no other byte touched.
- **The percentage is five points a byte.** `$CDB6` counts the 160 bits,
  divides by eight and multiplies by five, so a screen's bit is worth
  0.625 % and the field only moves in fives; all 160 bits read 100. The
  value is two characters wide, and the hundreds digit the splitter at
  `$4162` makes is never drawn.
- **The overall multiplies.** `$CDDF` takes the area a quarter at a time,
  once for each magic arrow held plus one: (arrows + 1) x (area / 4), both
  divisions dropping the remainder. With two arrows and 10 % covered it is
  6, and the panel drew `06` beside `10`.
- **Nothing clears the covered map.** `clear_1C70` at `$CD9A` zeroes the
  twenty bytes and the references search finds no caller, so within one
  session the map carries over from run to run; it is zero again only
  when the game is loaded afresh, which is when the image's own zeros
  arrive.

## The carried weapon and its count

- Two kinds of pickup go through the same routine, `$C5FB`-`$C667`. It
  runs when `$40` is not zero and Robin's position falls inside the
  object's box: `$42` and `$43` bound his x (`$75`, tested at `$C600`
  and `$C606`) and `$35` and `$46` his y (`$76`, `$C60C`-`$C612`). It
  clears the object's three cells from screen RAM at `$05E0` and from
  colour RAM at `$D9E0`, the offset for the slot in `$41` coming from
  the table at `$C4F3`, and sets the sound seed `$5A` to `$0E`.
- What the pickup gives depends on `$40` (`$C632`): `$01` takes the
  branch at `$C64C`, which frees the slot in `$1CA8` and adds one to
  `$5D`, stopping at nine (`INC $5D`, `CMP #$0A`, `DEC $5D`); any other
  value takes `$C63F`, which frees the slot and puts `$D7` to ten — the
  quiver's own ten, which does nothing unless `$A9` bit 1 is already in
  hand.
- `$A9` holds the weapons in bits 0 and 1. Two sites set a bit, and they
  are one routine written twice: `$CCD7` sets bit 1 together with
  `$D7` = ten (`$CCDD`, `$CCE1`-`$CCE5`), and `$CE25` sets bit 0 with no
  count. Both begin `JSR $CD37` (which compacts the object list at
  `$1C84`) and `JSR $CB51`, and both seed the sound `$5A` with `$DF`.
  A third site, `$DF8D`, puts `$D7` to ten without touching `$A9`.
- The attack spends one charge per swing: `$9B23` takes `$A9`, masks
  `$02`, and if `$D7` is not zero sets `$AA` to zero, does `DEC $D7`
  (`$9B31`) and calls `$C7C0` (`$9B33`); otherwise it returns.
- Every site that changes `$D7` during play calls `$C7C0` at once:
  `$C646`, `$CCEA` and `$DF9B` after setting it to ten, `$9B33` after
  spending one, and `$C0A2` and `$DA0D` after clearing it. Each clear
  sits beside a `STA $A9` that empties the weapons: `$8E24`/`$8E2C` in
  the block at `$8E01` that clears the zero page and sets `$5D` to
  three, `$C09B`/`$C09D`, and `$DA06`/`$DA08`. What changes the
  count is therefore what redraws the display, and nothing else does.
- `$C7C0` draws or erases one thing. It clears 24 bytes at each of
  `$3A90`, `$3BD0`, `$3D10` and `$3E50`, writes `$09` to the twelve
  colour cells at `$DB52`, `$DB7A`, `$DBA2` and `$DBCA`, writes `$BC` to
  the twelve screen cells at `$0752`, `$077A`, `$07A2` and `$07CA`, and
  then copies four 24-byte patterns from `$C760`, `$C778`, `$C790` and
  `$C7A8` into those four rows. The copy is skipped, and the rows are
  left zero, when `$D7` is zero (`$C7F7`-`$C7F9`).
- The three addresses name the same twelve cells. `$2000 + 168 * 40 + 80`
  is `$3A90`, `$0400 + 21 * 40 + 10` is `$0752`, and
  `$D800 + 21 * 40 + 10` is `$DB52`: character rows 21 to 24 and columns
  10 to 12, which is pixels x 80 to 103 and y 168 to 199 of the bitmap
  at `$2000`. The four patterns make one 24-by-32 shape there, in colour
  `$09` over the two colours `$BC` names.
- The three play snapshots hold the empty case, as the code says they
  should: `$D7` is zero in each, and the 96 bytes at those four bitmap
  rows are zero. The screen cells still read `$BC`, and the colour cells
  read `$01`, `$86` and `$B8` rather than the `$09` this routine wrote,
  so the picture's own colours are laid over the cells after `$C7C0`
  runs, and whether the shape survives that was not established.
- What the 24-by-32 shape draws was not established. It appears only
  while a count is held, and the documentation's bow and quiver, or its
  three magic arrows (which the game over panel counts as `magic
  arrows`), are the candidates.
- The four patterns at `$C760`-`$C7BF` are 96 bytes of picture data
  inside a code block the ledger counts as code, so the listing shows
  them as instructions until a disassembler pass types them as data.

## The three weapons, and the shop that sells them

- Three attacks, one per stage. `$9B23` and `$9B37` choose `$AA` from `$A9`
  and `$D7` — bit 1 with a count gives `$AA` = 0, bit 0 gives `$AA` = 8, no
  bit gives `$AA` = 4 — and `$9AF2`-`$9B22` turns that into a stepper, so
  the three stages run `$9CF2`, `$9D44` and `$9EDB` respectively.
- The steppers are one routine with three ends: the three are identical for
  their first 49 bytes and differ in one immediate, the number `$AA` is
  compared with after `INC $AA` — `$04` at `$9CF2`, `$08` at `$9D44`,
  `$0E` at `$9EDB`. Each counts `$E5` down from six between frames, and at
  zero redraws through `$9DBF`, `$9B90` and `$9B47` and reloads `$E5`, so
  the three attacks differ only in how many frames they run: four from
  `$AA` = 0, four from `$AA` = 4, six from `$AA` = 8. The tail they share at
  `$9D2B` restores the picture from the copy at `$1B94` and `$1B9E`
  (`$9EB6`) and clears `$A8`. Nothing in the three steppers creates an
  object or moves a sprite: the only spatial work on the path is turning
  Robin's own position `$75`/`$76` into a cell (`$9BE3`, `$9C34`).
- **The shop is polled, not entered.** `$CDF8`, `$CCA4` and `$CCF2` are
  called one after another every frame, from `$8EB7`, `$8EBA` and `$8EC0`,
  so standing on the spot buys whatever the next gate allows and nothing is
  asked.
- All three ask the same things: Robin where the Ent is (`$88` reads `$20`
  and `$87` reads `$21`) - the documentation's "old Forest Ent", drawn on
  that one screen - the box test at `$CD6F`, and three entries of type 4 in
  the carried list at `$1C84`. `$CD37` then removes one of them, which is
  what makes the price three sacks of gold; the list holds eight types with
  the newest first, `$CBF1` shifting the seven old ones down and dropping
  the last. The documentation gives the price its story: the gold is the
  tithes "stolen from the holy church by the evil Bishop of Peterborough",
  which the Ent takes to give back to the poor.
- What separates them is what each refuses. `$CDF8` returns once `$A9` bit
  0 is set, and asks for nothing else. `$CCA4` returns unless bit 1 is
  clear **and bit 0 is set**, so the first weapon has to be in hand before
  the second can be bought. `$CCF2` returns unless both bits are set and
  `$D6` is below three. The order is therefore fixed by the gates: nothing,
  then bit 0, then bit 1, then the magic arrows.
- What each hands over fits its gate. Bit 0 costs three sacks and adds no
  counter. Bit 1 costs three sacks, puts ten in `$D7` and redraws the
  count's indicator (`$CCDD`-`$CCEA`). A magic arrow costs three sacks and
  does `INC $D6` (`$CD2A`).
- **Two kinds of arrow, in two counters.** The ordinary ones are `$D7`: ten
  to a quiver, one spent per swing, and worth nothing once it reaches zero.
  The magic ones are `$D6`: only ever incremented (`$CD2A`), never spent —
  no `STA $D6` and no `DEC $D6` exists in the image — and it tops out at
  three, which is what `$CCFE` refuses to pass.
- **The win.** `$8F2C`-`$8F44` puts `$D3` = 1 and `$D4` = `$FF` when `$D6`
  reads three and Robin stands at `$88` = `$07` and `$87` = `$09`. Losing
  the last life puts `$D3` = 1 and `$D4` = 0 instead (`$9F9D`-`$9FA5`), so
  the pair says which ending to run, and three magic arrows at one place in
  the forest is the winning one. Its three tests are the whole of it: `$8EF6`
  calls it every frame from the play loop, and nothing else is asked - not
  a life, not the sword, not the bow. The documentation says what the room
  is: the tournament at Nottingham castle, where the prize is the Sheriff's
  silver arrow and the three charmed arrows keep Robin from being
  recognised. Where that place is on the map was
  not established by the code, and is now: *longplay*, the screen is one
  the run called a room of the castle, and the drawing agrees - row 7,
  column 9 of the captures (`work/screens/07_09.bin`) is a white masonry
  wall with a green arched door, inside the built-up region the montage
  reads as rooms (rows 2 to 10, columns 5 to 12).
- **Nothing else in the ending is conditional.** Nine scenarios were run
  from the play snapshot with `work/win_condition.py`, which pokes the
  three values the test reads and arms a checkpoint on every store to
  `$D4` (*live*). With 0, 1 or 2 arrows on the cell nothing happens at
  all: no message, no barrier, no death, and `$D3` stays 0, so the play
  loop runs on. One column short (8, 7), one row short (9, 6) and three
  arrows anywhere else are the same nothing. Three arrows on the cell is
  the win, and the pass that wins stops at `$8F46`, the instruction after
  the store. Three arrows with no energy left on the last life also wins:
  `$8EF6` calls the win test after the death test in the same pass, so
  `lose_life` writes 0 to `$D4` at `$9FA7` and `$8F44` writes `$FF` over
  it before the loop compares `$D3`.
- **The winning room is drawn nine times.** Picture 33, the tournament
  room, is the map cell's content at six places - row 3 columns 8 and 12,
  row 4 column 6, row 7 columns 6 and 9, row 9 column 8 - and its
  mirrored twin `$A1` at row 4 columns 10 and 11 and row 7 column 7. Only
  row 7 column 9 wins: that cell at `$EA61` reads `$21`, and `$E7D5` is
  the 31 (cell, block) pairs that build picture 33 wherever it is named.
  So the room is not the marker: the door, which the *longplay* walks
  through, is drawn on nine screens, and the cell that ends the game is
  one of them.
- **The ending screen is the game-over panel with its first row changed.**
  `$AF16` reads `$D4`; non-zero and it moves the panel's own row pointer at
  `$AE78`/`$AE79` to `$AE82`, the "CONGRATULATIONS" descriptor, and jumps
  into `game_over_panel` at `$AF31`, which draws the same five rows, the
  same two rules, the magic-arrow count, "area covered" and "overall", then
  the "press fire" wait. So a winning run ends on the panel a lost one ends
  on, with "GAME OVER" replaced by "CONGRATULATIONS" - nothing else is
  drawn, which is what the *longplay* shows: the screen changes and the run
  is over.
- **The panel's five rows, and the frame round them.** `$AE77` holds the
  count, 5, copied over the `CPX` operand at `$AF4E`; `$AE78`/`$AE79` hold
  the five row addresses as low bytes then high bytes, which the loop at
  `$AF3D` and `$AF42` reads as one pair at a time. The
  call after the loop, `ending_lines` at `$AF77`, paints the frame: `$0C` into the forty
  colour-RAM bytes of the top screen row at `$D800` and of the bottom at
  `$DBC0`, then into the first and last byte of each of the first
  twenty-four rows, and then four lines through `line_draw` from the
  endpoint pairs at `$AF61` - (0,0) to (159,0), (0,199) to (159,199),
  (0,0) to (0,199) and (159,0) to (159,199), the four edges of the bitmap
  at `$2000`. The plotter writes a lit pixel only here:
  `pixel_plot` at `$A9CF` masks a pixel's two bits away, so every line
  `aim_lines` draws during play wipes one out, and `ending_lines` patches
  the mask instruction at `$AA0B` to `ORA $AA11,X` before its first line
  and back to `AND $AA15,X` after its last.
- The two mask tables sit beside the plotter: `$AA11`-`$AA14` is `$C0`,
  `$30`, `$0C`, `$03`, one per pixel of a byte, and `$AA15`-`$AA18` is
  their complement, `$3F`, `$CF`, `$F3`, `$FC`. `pixel_plot` picks between
  them with the column's low two bits and reaches its byte with the column
  shifted right twice and multiplied by eight, so the bitmap is held as
  40 four-pixel strips of eight rows each; the row's top three bits choose
  one of the 25 words at `$982D`, 320 bytes apart from `$2000` to `$3E00`,
  and its low three bits are added to that base.
- The magic-arrow count is drawn through the numeral table at `$F0D4`,
  indexed by `$D6` times two (`$AFE2`-`$AFF0`), so the display changes with
  every arrow bought: entries 0 to 3 of that table are the digits 0 to 3,
  drawn at rows 8 and 9 from column 34. `$C705` prints the same count a
  second way, as one arrow picture per arrow held, stacked at the bottom
  left (`facts.md`, "The status panel").
- `$5D` is the lives counter. `$8E28` sets it to three, `$9F99` takes one
  off when the energy `$F7` runs out (above), and `$C656` and `$DFAB` add one
  back at a pickup, stopping at nine.
- The documentation names the stages this order produces: the Ent sells the
  sword, then the bow and the quiver, and the three magic arrows are three
  sacks of gold each and the win condition (`features.md`). The code agrees
  on the order, on three, and on three sacks; which bit is the sword and
  which the bow is read from that order, not from a name in the binary.

## Data tables

- The listing holds 57 blocks and 287 symbols, 9 of them named by this
  run: `irq`, `read_joystick`, `sfx_voice3`, the renamed `cpu_port_ddr`
  at `$0000`, and the five data symbols the map and the pictures are
  named by (`screen_list_table`, `picture_block_table`, `picture_blocks`,
  `character_table`, `character_records`). The rest are the disassembler's
  own.
- `$D000`-`$DFFF` is the I/O area to the CPU at play, not memory, and no
  buffer is ever read from under it. `$01` reads `$15` — LORAM on, HIRAM
  off, CHAREN on — so a read in the range answers from the register file:
  the VIC's registers at `$D000` to `$D02E`, mirrored byte for byte every
  64 through `$D3FF`; the SID's at `$D400` to `$D41C`, mirrored every 32
  through `$D7FF`; colour RAM at `$D800`-`$DBFF`, which is real memory and
  holds the panel's colour cells; and the two CIAs at `$DC00` and `$DD00`.
  `$DE00` and `$DF00` read zero, so nothing answers there. The `STA $01` at
  `$8CBE` — the only one in the game's own code, the image's three others
  being in the release's loading stages at `$0175`, `$0924` and `$09DE` —
  clears HIRAM, sets LORAM and leaves CHAREN alone, so the machine never
  banks the I/O out. A read there returns a register: `$D639` answers `$00`
  from the SID's mirror where the RAM behind it holds `$29 $03`. That RAM
  is written all the same, and read through the emulator's own bank it
  holds the 1,512-byte duplicate at `$D639`-`$DC20` ("The `$D8xx` cluster
  is the loaded image twice").

## The map, and how a screen is drawn

The forest is one 16 by 20 grid of screens, and every screen is drawn from
a list of picture blocks out of a library the whole game shares. All four
tables live in the RAM under the ROMs, so the CPU port has to bank the
ROMs out for the game to reach them; `$FFFA`-`$FFFF` holds the game's own
three vectors there, not the KERNAL's.

| Thing | Where | What |
|---|---|---|
| The map's row pointers | `$E9C0`-`$E9E7` | 20 words (`map_row_pointers`), one per row of the map, each pointing at that row's 16 bytes: `$E9E8` + 16 × row |
| The map | `$E9E8`-`$EB27` | 16 bytes a row for 20 rows, 320 screens (`wood_map`, row 0, then `wood_map_row_01` to `wood_map_row_19`): the number of the picture the screen is drawn from, with bit 7 asking for the mirrored copy. 38 different pictures are used, and 116 of the 320 screens are mirrored |
| Screen pictures | `$1294`-`$12E5` | 41 words, one per picture, pointing into the lists from `$E000` to `$E9BC`, each a count and that many (cell, block) pairs (`picture_list_00` to `picture_list_40`) |
| The wood's row lists | `$126C`-`$1293`, `$EB28`-`$F04D` | 20 words at `$126C` (`wood_row_table`), one a map row, pointing at that row's 16 column lists from `$EB28`; a column list is a count and that many (cell, block) pairs (`wood_row_00` to `wood_row_15`) |
| Picture blocks | `$43BC`-`$4465` | 85 words, block 0 to 84, pointing into the blocks at `$4466`-`$682C` |
| The covered map | `$1C70`-`$1C83` | 20 bytes, one a map row, a bit per pair of map columns: what the game-over panel's "area covered" counts |
| The panel's lettering | `$AE77`-`$AF03` | a count, five word pointers, and a descriptor a row: column, row, letter count, then indexes into the letter pictures at `$F0A0` |

- **The index pair.** `$87` is the map's column, 0 to 15, wrapped with
  `AND #$0F` when a left or right press carries Robin off the screen
  (`$9948`-`$994E`); `$88` is its row, 0 to 19, wrapped against 20 at
  `$992A`-`$9932`. `$8C` and `$8D` are the position within the screen, and
  the same two presses wrap `$8C` at 148 and `$8D` at 100 to step them.
- **Choosing the picture.** `$9206`-`$921D` takes the row's pointer from
  `$E9C0`, adds the column `$87`, reads the byte there and stores it in
  `$89`; `$929C`-`$92C0` then turns `$89` into a list, its low seven bits
  as the picture number and bit 7 as a mirror flag kept in `$86`.
- **A list.** A count, then that many pairs of a cell and a block number.
  `$92C1` walks them and `$8FC7` draws each one: the block in A, the cell
  in X. The mirror is the screen's flag in `$86` exclusive-or'd with bit 7
  of the block's own number, so a mirrored screen flips every block it
  names and a block can flip itself (`$9011`-`$9021`).
- **A second list a wood screen draws.** `$9222` sends a map row below 16
  down to `$922C`, which reads that row's word from `wood_row_table`,
  steps the pointer past one whole column list per map column with
  `list_next` (`$9238`, the count plus two bytes a pair) and then draws
  the one it lands on through `draw_list` at `$9241`: so a row's 16 lists
  are one per column, drawn over the picture after it and before the marks
  the game puts on. Rows 16 to 19 branch to `$9244` instead and draw no
  second list, which is why their pointers `$F04E`, `$F3C8`, `$F5D6` and
  `$F754` run past the end of the row lists into the letter pictures at
  `$F0A0` without any harm.
- **A block.** Its first byte holds two counts: the high nibble times
  eight is the bytes in a row, the low nibble the number of rows. The high
  nibble is 5 in all 82 blocks, so a row is always 40 bytes and a block is
  1 to 4 rows. Then a colour byte — below `$10` one colour for the whole
  block, from `$10` a colour in the low nibble and one colour a cell after
  it, 5 × rows of them — then 40 × rows bytes of picture. Header plus
  picture lands every one of the 81 block boundaries exactly on the next
  block, which is what makes the lengths certain; blocks 40, 41 and 42
  share one picture at `$57EA`, and blocks 83 and 84 another at `$67D1`,
  so 85 numbers name 82 pictures.
- **The lists are contiguous, and name nothing past the library.** The 41
  picture lists hold 1,226 pairs and the last one ends on `$E9BD`, the
  byte after them, where three `$FF` bytes sit: `$8DA2` stops there when it
  rebuilds the table at `$1294` from the lists themselves, which is why that
  table is junk in the hand-over image and pointers in play. The 16
  wood row lists hold 531 pairs, and every row's last list ends on the
  next row's first byte, from `$EB28` to `$F04D`. The highest block number
  in either is 83, so no list asks for a block past the 85-word table:
  masking bit 7 off a number could name 85 to 127, and nothing does.
- **Drawing it.** `$8FC7` draws one block: it builds the block's rows at
  `$10A0`-`$10C7`, mirrored when bit 7 of the block number is set, copies
  them into the picture at the address the cell gives, forty bytes to a tile
  row of five tiles, and writes the colours into the shadow video matrix at
  `$1394` and the colour-RAM shadow at `$1664`, which `$918F` copies to
  `$0400` and `$D800` at the end of a screen's draw. `$8FC0` is not a routine: it lies inside the word
  tables that run from `$8F75` to `$8FC6`, which give the bitmap and the
  two colour planes an address per eight-pixel column group. A store checkpoint over `$2000`-`$3F3F` at play stops at
  `$91A1`, `$91A4`, `$91A7` and on, one byte apart: those are the stores of
  `$918F`'s clear loop, which zeroes `$2280`-`$367F`, not the drawing code.
  The clearing explains why the checkpoint saw them and no block writer at
  all — the run that took it did not cross a screen.
- **The picture is stored a tile at a time, not a scanline at a time.** One
  byte written at `$2005` with the processor stopped changes the eight pixels
  of the sixth line of the tile at row 0, column 0, and a byte at `$2000 + 41
  x 8` does the same for the tile at row 1, column 1; a byte at `$2000 + 40 x
  40` changes the first line of the tile at row 4, column 0. So tile (row,
  column) is the eight bytes at `$2000 + (row x 40 + column) x 8`, one byte to
  a line of it, four fat pixels across. Each tile's %11 colour is the colour
  RAM byte at `$D800 + row x 40 + column`: setting that byte to 6 turned the
  twelve %11 pixels of tile 0, 0 blue and nothing else. The %01 and %10 pixels
  show two further colours that the block's own colour byte and its per-cell
  table give, not `$D022`/`$D023`: written into the picture, a byte of `$55`
  shows one colour and `$AA` another across the whole tile, and poking
  `$D022` or `$D023` at 6 changes neither. Measured 16 December 2026 on the
  play snapshot with the processor parked in a `JMP` of its own.
- **The page's rebuild against the machine.** `test_screen_render.js` runs the
  game's `draw_picture_block` at `$8FC7` on the kit's 6502 for all 85 block
  numbers at three cells and compares the whole picture area and colour shadow
  with the page's port: 255 cases, no difference, and the 82 blocks' headers
  tile `$4466`-`$682C` exactly. A whole screen too: with the machine stopped
  on the screen at row 16, column 1, the page's `rwScreen` leaves 771 of the
  1000 tiles byte for byte what the game's drawing left in `$2000`-`$3F3F`,
  and every tile that differs falls in one drawn object on rows 1 to 8,
  columns 15 to 24, or in the panel on rows 18 to 24, which the page does not
  draw. An earlier note here claimed a byte-for-byte match over "rows 2 to 17";
  that comparison had counted bitmap lines 0 to 17, which are blank, so it
  proved nothing (16 December 2026).
- **All four edges lead to a neighbour.** The map is sixteen columns by
  twenty rows, and the two vertical steps move the row `$88` exactly as the
  horizontal ones move the column `$87`: `$9900` decrements the row when
  `$8D`, the position down the screen, reaches 10, where it wraps to 99 and
  a row below 0 becomes 19; `$991C` increments it when `$8D` reaches 100,
  where it wraps to 11 and a row of 20 becomes 0. Each then shifts the
  character records (`characters_shift_up` / `characters_shift_down`) and
  increments `$37`, which asks for the redraw. The neighbour above and below
  is a real and different screen: poked to rows 14, 15, 16 and 17 of column
  1 and drawn by `$918F`, the picture numbers came out `$03`, `$96`, `$17`
  and `$00`.
- **An edge can be walled.** Not every screen is open to every neighbour:
  holding up on the first screen of play stopped Robin at y 48 against the
  bank and holding down stopped him at y 86, so the vertical step exists in
  the code and the scenery decides whether a player takes it. What this
  means for a walk of the wood is that the map is connected in four
  directions and the paths through it are not.
- **Open.** Two cells of the map read `$FF`, both in column 9, and their
  picture number `$7F` is past the 38 the game uses, so what is drawn
  there is open. Rows 16 to 19 of the map take a different path at
  `$9222` (`AND #$F0`), which was not followed. Nothing here says which
  picture is the blue castle, the yellow-red castle or the place the
  ending needs (`$88` = `$07`, `$87` = `$09` is row 7, column 9, whose
  entry reads `$21`).

## The wood as a map

- **All 320 screens are captured.** `work/woods.py` pokes the map column
  `$87` and row `$88`, sets `$8F` so `$8F01` draws the screen through
  `$918F`, waits on `$99` (1 for exactly as long as that draw runs), and
  keeps the bitmap, the video matrix, colour RAM and the three multicolour
  registers in `work/screens/`; `--render` lays them out 16 by 20 with the
  north at the top, in `work/woods.png`. Each draw also places the two item
  tables (`$9319`), so an item standing on a screen is in its picture. The
  play area is bitmap rows 2 to 17, `$2280`-`$367F`: the two rows above and
  the status strip below are not redrawn by `$918F`, so a screen's capture
  shows them as the previous screen left them, and the montage crops to the
  play area for that reason.
- **What the map shows.** The capture found 70 different picture numbers
  where the map table names 38 pictures and the mirrored copies, the `$FF`
  cells among them. Most of the wood is forest, drawn in bands of green and
  brown that carry no landmark at this scale. Two things stand out and
  neither has been read yet: a band of screens that are drawn empty (row 3
  of the map, columns 0 to 4 and 12 to 15 and parts of the rows around
  them), and one large built-up region in the middle-east of the map - map
  rows 2 to 10, columns 5 to 12 - drawn as white outlines filled with
  blue, purple and red tiles, which is the shape a castle or a set of rooms
  makes. **Read at scale, it is masonry and rooms**: white brickwork
  outlining chambers whose floors are green with brown pillars, and a few
  chambers floored in blue, purple and red tiles; `work/woods-castle.png`
  is the region at twice the montage's scale, labelled with its map
  position. That is what a castle or keep looks like from the inside, and
  it is where the documentation's castles should be - which of the two
  castles each part is, and where the archery ground sits, is still open.
  The empty band at row 3 is empty the same way at this scale: those
  screens draw no walls and no scenery at all.
- **The character, seen.** Poking its row and column to Robin's (`$1D17`,
  `$1D19`'s low nibble) puts it on his screen, and it draws as a robed
  figure in pink and red with a wide flat headpiece, about 16 by 16
  pixels: `work/shots/character-live.png` and `work/character-zoom.png`. **That
  reading is not safe yet.** The contributor, watching the same machine,
  saw no second figure, and a later placing shows the hedgehog record the
  draw uses (`$B0AB` = 2, x 53, `$B0AD` = `$78`) without a test that
  separates him from the scenery: a crop of 65 by 70 pixels around his
  recorded x holds 1,597 lit pixels, which the forest supplies by itself.
  So the pink figure may have been a character or part of the picture, and
  the honest state is: the hedgehog record is placed, the picture is not
  confirmed. The
  green figure in the same frame is Robin, not a companion - soldiers are
  drawn in iron grey armour and a helmet, the contributor's reading of
  every one seen - so the picture shows the character alone. It stays a lead:
  what would settle it is the promised two sacks of gold, below.
- **The Bishop's two sacks of gold are a flag, and it is his presence that
  sets it.** `$B48D` places the pair: a row built from one random byte, a
  random one of that row's six records for its column and x (the formula is
  in "The second character, and the characters"), and then `$FC` = 1
  (`$B4DB`) and `$FB` = 0 (`$B4DF`). The kill path spends it:
  `$CF7F` reads `$FC`, clears it and calls `$CBF1` twice with `$04`
  (`$CF89`, `$CF8E`), which puts two type-4 entries - two sacks of gold -
  at the front of the carried list at `$1C84`. So the payment is once per
  placing of the character, for the first kill made while he is on the
  screen. `$FB` reaching 7 puts him somewhere else (`$B572` calls
  `$B48D`), which sets the flag again.
- **Which body pays, and with what.** The flag says "the Bishop is about",
  not which corpse pays, so the code alone does not separate the Bishop
  from his guard; the documentation does, and says the guard's death is
  what pays. What the code does settle is the weapon: the staff's hit test
  (`hit_test_character` at `$BA90`) walks the three character slots at
  `$1BB4`, `$1BB8` and `$1BBC` and never the character's own record at
  `$1BCC`, while the flying object's test at `$CE9C` reads `$1BCD`, the
  character's own x. So the guard, an ordinary character, is what the staff can
  kill, and the character himself is what the bow's object can reach. Neither
  was run through to the gold here. *Longplay*: killing the guard and not
  the Bishop was paid two sacks, which is what `$FC` says should happen -
  the first kill while the pair is about pays.
- **Its picture is 104 bytes in a 128-byte buffer.** `$B52C`-`$B534`
  zeroes 24 bytes of the buffer at `(zpa_97)` and `$B536`-`$B544` copies
  `$68` bytes after them, its source patched in from the word at `$69E5`
  by `$B520`-`$B529`; `$B549`-`$B554` then moves the pointer `$80` further
  on, so a screen holds two of these buffers at a time. The block the table
  names is 104 bytes, and it is 3 bytes a row (`facts.md`, "The second
  character, and the characters").
- **The character is not on Robin's screen.** In the play snapshot the character
  is live: `$1D17` (its row) is 16, `$1D18` (its x) is 5 and `$1D19` is
  `$0A`, its column 10 with kind 0 - the same row Robin stands on, ten
  columns east of him. `$B4EC` draws it only when that column is his, which
  is why no walk of the first screen ever showed it. Its four pictures are
  at `$6EDD`, `$6F45`, `$6FAD` and `$7015`, 104 bytes each. Drawn out as
  8 by 13 bytes (`work/character-8x13.png`) they read as noise, and 3 bytes a
  row is the layout that works (`work/character-frames.png`,
  `work/character_pictures.py`): the geometry is in "The second character, and
  the characters", with the second figure that walks ten pixels from this
  one. The four are the figure that walks with a soldier, ten pixels away,
  and nothing here names it beyond that.
- **A capture is not a walk.** The screens were drawn by poking the map
  position, not by walking into them, so what is in a picture is what the
  first draw of that screen puts there. A character, the character at
  `$1BCC`-`$1BCE`, or anything the play loop moves is not in these images.

## Sound

- `sfx_voice3` at `$A62B` drives **SID voice 3** only: `$D412` control,
  `$D413` attack/decay, `$D414` sustain/release, `$D40E`/`$D40F`
  frequency low and high (`$A63A`-`$A675`). It is a stepped effect, not a
  tune: `$5A` seeds it once and `$A67A` is the per-frame step.
- **The music is two voices over twenty-one tunes.** `music_frame` at
  `$A0F2` runs from the interrupt at `$8CF3`, once a frame (`$8D24` puts
  the raster interrupt on line `$C8`). It moves the tune on only when
  `$46` holds a tune number: `music_tune_setup` at `$A083` then takes that
  tune's ten-byte record from `$A235` at ten times (tune - 1) and patches
  the player's own operands — the two note table pointers, the steps
  `$4A`, the passes a step lasts `$48`, both attack/decay registers, the
  waveform flags `$47` and the tune to come `$A169` — after which `$46` is
  `$80`, so a record is read once. The per-frame part then counts passes
  against `$48` and, on each step, writes **voice 1**'s frequency
  (`$D400`/`$D401`) and control (`$D404`) and **voice 2**'s
  (`$D407`/`$D408`/`$D40B`), each followed by an `INC` of its control
  register to retrigger the gate. `$47` at zero stops the stepping, and a
  voice on the pulse waveform also stops when `$53` is zero.
- **Two things outside the player decide whether a tune is heard.** The
  first is the volume: `sound_init` at `$8DD3` writes `$D418` = `$1F`, and
  the player writes `$D418` nowhere — the image holds two stores to it and
  no more, this one and the release's front end at `$094B` — so a run of
  the player without the set-up is silent whatever notes it writes. The
  second is the gate: the `INC` that retriggers a voice reads its control
  register before it writes, and the chip answers no register in
  `$D400`-`$D418`, so the read hands back the data bus, the last value
  written, which is the waveform byte `$A13F` has just stored. A player
  whose read answers 0 leaves the control register at `$01` — gate on, no
  waveform chosen, silence — where the chip gets `$11`. The play screen
  primes the player's own zero page at `$A8B8`-`$A8C5`: `$47` = 1, `$53` =
  `$FF` and `$46` = 1, and `sound_init` leaves `$4A` = `$80`, `$4E` =
  `$20`, `$4F` = `$40` (voice 2's waveform, pulse) and `$50` = `$10`
  (voice 1's, triangle) behind it.
- **The frequencies are one table of 77 semitones**, high bytes at
  `$A19B` and low at `$A1E8`, from `$0226` (32.3 Hz) upward, with entry
  12 exactly twice entry 0. The player reads both twelve entries in — its
  operands at `$A130` and `$A14B` name `$A1A7` and `$A1F4` — so its note
  number 0 is `$044C`, C2 and 22 cents flat on the PAL clock. PAL is the
  clock the table is tuned for: every entry lands within 12 cents of equal
  temperament there, and within 90 at NTSC. The highest note a tune names
  is `$25`. Voice 1's low byte goes through `EOR #$10` and voice 2's does
  not, which detunes the two voices against each other by up to 25 cents
  each way, the sign following bit 4 of the value.
- **A note table is one byte a step**: a note number into the frequency
  table, or a 0 for a step that leaves that voice on the note it already
  has. Tunes share them — `$A307` and `$A31F` are voice 2's and voice 1's
  line for tunes 1, 2, 4, 8 and 10 — and the 21 tables run from `$A307` to
  `$A62A` with no gap between them, each named in `symbols.json`.
- **The tunes chain.** Each record's last byte is the tune to play next,
  and the bytes make two loops, tunes 1 to 10 back to 1 and 12 to 20 back
  to 12. Tune 11 is twelve steps that name no note, so the voices hold
  what tune 10 left them for 1.4 seconds. Two stores in the image set a
  tune number from outside the player, both in the stretch at `$A6BA`
  the disassembler has not typed as code: `$A8C2` sets `$46` to 1 and
  `$A8FA` sets it to `$15` (tune 21, which hands into the second loop).
  A step lasts `$48` frames — 6 for tunes 1 to 11, 8 for 12 to 20, 9 for
  21 — so a 24-step tune runs about 2.9 seconds and tune 7, at 96 steps,
  about 11.5.
- **The play snapshot is playing tune 18.** Its reader operands hold
  `$A5B3` and `$A5CB`, which are tunes 18 and 19's lines, its `$A169`
  holds `$13`, the next-tune byte record 18 alone has, and its `$46` is
  `$80`, so a record has been applied and none is waiting. The hand-over
  snapshot holds `$A307` in both operands — the image's own bytes — with
  `$A169` and `$46` at zero: nothing plays until a store names a tune.
- Which tune plays at which screen, and who wrote the music, remain open:
  the code names no author, Gamebase64 credits Fred Gray and the
  retrogames.biz page names Odin Computer Graphics.

## The code the executed-address map found

- **The game's own code is 12,779 bytes, not the 4,100 the ledger first
  saw.** A VICE session that booted, started a game, walked across four
  screen edges and fought recorded 6,678 bytes executed in 134 runs
  (`work/codemap.json`, `kit/c64/codemap.py`); disassembling from every run
  reaches 12,779, and `check_listing.py` no longer has a ran byte typed as
  data. Before that pass 8,679 bytes of the game's code sat untyped, which
  is why the figure below falls as the ledger grows.
- **What runs a game.** `$8E54` starts a game and runs it, and its only
  caller is the menu at `$A901`. `$9A0D` clears the two sprites and puts
  Robin at one of the four places the table at `$975D` names, chosen by
  `$4003 & 3`; then `$93BF` picks the screen's ground, `$B1F2` clears the
  character slots, `status_panel_draw` and `$C668` draw the panel and its
  counters, `$918F` draws the picture, and the wipe at `$AA66` follows with
  `$BDFC` and `$9319`. `$8CFE` is 1 except while a screen is drawn: it is
  the operand byte of the `LDA #$01` at `$8CFD`, and the `BEQ` at `$8CFF`
  tests it, so a 0 skips the `JSR` to `play_tick` and a 1 takes it. Three
  pairs of writes turn it - `$8E61`/`$8E89` around the first `$918F`,
  `$8F07`/`$8F13` in `redraw_if_asked`, and the warp's `$BF97` and `$BFFF`
  around `witch_blank`. The loop that follows is the game: each per-frame
  update in turn, `$8F01` between them to redraw when `$8F` asks, until
  `$D3` is set — `$D4` `$FF` for the win at `$8F2C`, 0 for the game over at
  `$8F17`. A new screen is
  not a call of `$8E54`: `$9185` sets `$8F` when Robin steps over an edge
  (`$98CC` is the only caller) and `$8F01` then calls `$918F` alone.
  `$AA66` copies column n and column `$27-n` in from both edges, twenty
  passes, `$AA9F` copying one 18-cell column a row at a time (addressing
  the bitmap and colour RAM by stepping four pointers 40 bytes), and `$5A`
  = `$80` is its sound.
- **`play_tick` at `$985F` is the frame of play.** The interrupt reaches it
  at `$8D01`, once a frame, when `$8CFE` lets it and `$B8` is set. It zeroes
  `$37`, runs `harm_test`, and then branches three ways: with `$DF` set the
  walking object runs through `run_object` and the tick jumps to its
  movement tail; otherwise a swing under way (`$A8`) runs through
  `run_attack` and the tick returns without one; otherwise, with bit 4 of
  `$2F` held, `start_attack` starts one. The tail reads the four joystick
  bits of `$2F` into `$94` and, when the direction has changed, sets `$74`
  to `$FF` and patches the two table bases at `$9896` and `$98AE` with the
  direction, taking the step from `$979F`/`$97A0` and the object's speed
  from `$97BF`/`$97C0` by the index at `$97DF`; `$75`, the column, follows
  from the step.
- **The status panel is copied, not drawn.** `status_panel_draw` at `$A67C`
  copies 160 bytes from `$682D` into the bitmap at `$3680` and 160 from
  `$68CD` to `$37C0`, the same two again 8 bytes lower at `$37B8`/`$37F8`
  with their 8-byte cells in reverse order (`$A710`), 20 bytes of colour
  each from `$696D`, `$6981`, `$6995` and `$69A9` into `$06D0`, `$06F8`
  and colour RAM `$DAD0`/`$DAF8`, and the colour blocks again at `$06E4`,
  `$070C`, `$DAE4` and `$DB0C`. The 160 bytes at `$3720` and `$3860` go
  through the 256-byte table at `$0300` on the way.
- **The menu is a loop with a keyboard decode in front of it.**
  `start_game` at `$A8A0` sets a game up (clearing `$B8`, calling
  `$40F1`/`$40D2`/`$4190`, setting the tune, drawing the strips and the
  panel), waits for fire to be released, then polls `$ABC2` for a code in
  `$EB`: 0 keeps polling, 2 starts a game again, 4 sets the tune to 21 and
  calls `$AA19` and `$8E54`, and 1 or 3 call the routine the word table at
  `$A905` names, through a `JSR` whose operand it patches. `$ABC2` writes
  `$DC00` to pick a row and reads `$DC01`.
- **The whole keyboard is scanned, so the keys are the game's own.**
  `$ACE3` walks `$2F` rows down with interrupts off, inverting each row
  select out of `$AD1A` and testing `$DC01` against the mask at `$AD4A`,
  and leaves the first key's code in `$44`; `$AD0A` compares that against
  the five codes at `$1CD6`. What each of the five is was not read.
- **A line and a pixel plotter.** `$A923` draws a line between (`$B9`,`$BA`)
  and (`$BB`,`$BC`) a pixel a step through `$A9CF`, which picks the bitmap
  byte from `$982D` and the mask from `$AA15`; `$AA19` closes two of those
  lines in from the top until fire is held, and `$AF77` fills two colour
  RAM rows with `$0C` and draws four more.
- **Which tune plays when.** Tune 1 is set at `$A8C2` as a game starts, and
  tune 21 at `$A8FA` on `$EB` = 4, the path that calls `$8E54` and hands on
  to the second loop, so the first loop plays during play and the second
  after a game ends. Nothing was heard to confirm it; the store is what the
  code says.

## Data the ledger does not count

The listing names 32 stretches of loaded data outside the ledger, 1,737
bytes, after the map, the pictures, the blocks, the wood's row lists, the
music's tables and the game's code above were named and counted. A counting checkpoint over the 89 the listing named at the
time of the measurement — ten at a time, and armed
on a stopped machine so the first screen redraw is not missed — held
through ten seconds of play from the safe snapshot with Robin walked,
made to walk up and down the wood and made to fight, sorts them by what the machine does with
them:

| What play does with it | Stretches | Bytes |
|---|---|---|
| runs it as code | 15 | 10,882 |
| reads it, never runs it | 12 | 23,148 |
| neither, in those ten seconds | 62 | 5,860 |

The first class is not data and does not belong in this table: it is the
game's own code, unannotated, and it is where a coverage pass goes next.
In address order, `$4000`-`$4089`, `$40D2`-`$411A`, `$4199`-`$43BB`,
`$8D31`-`$9184`, `$918F`-`$976C`, `$9900`-`$9995`, `$9B47`-`$9B56`,
`$9B90`-`$9BB6`, `$9CF2`-`$9E28`, `$9EB6`-`$9F1E`, `$B1CA`-`$B824`,
`$B8EC`-`$BB97`, `$BE20`-`$C75F` and `$C976`-`$CFA9`.
Four of those read "not identified" in the earlier four-second pass on an
idle player, which is what an idle player costs: all four run.

The second class is data something reads. The twelve largest stretches,
the ones an earlier pass took one at a time, now each carry what the
census and the readers say about them:

| Stretch | Bytes | Read by | What it is so far |
|---|---|---|---|
| `$682D`-`$737C` | 2,896 | `$A67C`, `$B44A`, `$B9C2` | the status area's pictures and colours, and tables the code after `sfx_voice3` reads: 20 bytes each from `$696D`, `$6981`, `$6995` and `$69A9` copied to `$06D0`, `$06F8` and colour RAM at `$DAD0`/`$DAF8`, then 160 bytes each from `$682D` to `$3680` and `$68CD` to `$37C0` in the bitmap (`$A69D`-`$A6AC`). `$B44A` copies 104 bytes from `$6D3D` - since named: the sixteen 104-byte character pictures at `$69FD`-`$707C` and the eight 96-byte character pictures at `$707D`-`$737C`, behind the tables at `$69BD`-`$69ED` |
| `$E000`-`$F8FF` | 6,400 | `$920A`, `$92B3`, `$92C1` | the map at `$E9C0`-`$EB27`, the 41 screen lists at `$E000`-`$E9B4` (above), the numeral table at `$F0D4` with its ten pictures, and the three vectors at `$FFFA`. Read in play when a screen or a number is drawn; what else is in here is open |
| `$4199`-`$5413` | 4,731 | `$9025`, `$A67C` | two stretches of different kinds: `$4199`-`$43BB` runs, and `$4866`-`$5413` is read. The tail holds the block table at `$43BC` and the start of the blocks at `$4466` (above) |
| `$7585`-`$799E` | 1,050 | `$BF33`, `$C387` | since named: the five 128-byte bitmap frames at `$75C7` to `$77C7`, which the table at `$75BD` names and `$BF33`-`$BF38` read; then word tables at `$78A7` and `$78AF` (`$C387`-`$C396`), at `$7847`, `$784F` and `$7857` (`$C072`-`$C07E`), and at `$794F`, `$797F` and `$798F` (`$C74B`, `$C67D`-`$C683`). The three near `$794F` are the status panel's pictures: the 48-byte arrow `$C705` stacks, and the two 16-byte halves of Robin's head. What the rest draws is open |
| `$800E`-`$8CC1` | 3,252 | `$99F3`-`$9A0A` | since named: the ten walk pictures ending at `$83C8` (the first starts at `$8009`, just above this stretch), the three tables at `$83C9`-`$841C`, the thirteen attack pictures and thirteen frames from `$841D` to `$8C7C`, and the vector set-up at `$8C7D` (`facts.md`, "The picture banks the figures come from") |
| `$BBD0`-`$C75F` | 2,960 | it runs | code; `$BBD0`-`$BE1F` is read and named — the hedgehog — and the rest is not annotated |
| `$A6BA`-`$B0AA` | 2,545 | nothing in 10 s | follows the voice-3 effect at `$A62B`; silent in every pass so far |
| `$B1CA`-`$B824` | 1,627 | it runs | code, not yet annotated |
| `$C976`-`$CFA9` | 1,588 | it runs | code, not yet annotated |
| `$918F`-`$976C` | 1,502 | it runs | code: its first 34 bytes are the store that puts a block into the bitmap (`$918F`-`$91A0`), and the rest runs with it |
| `$8D31`-`$9184` | 1,108 | it runs | code: its tail is the block renderer `$8FC0`-`$9184` (above) |
| `$79E0`-`$7DA1` | 962 | `$99F3` | since named: the ten walk pictures at `$79E5`-`$7D45` and the two at `$7DA5`, `$7E05`, plus the thirty-five-word bank at `$799F` |
| `$A275`-`$A5B2` | 830 | `$A12B` | the music's note tables, since typed and named with the rest of the music at `$A19B`-`$A62A` (`facts.md`, "Sound") |

What the readers say, stretch by stretch:

- `$800E`-`$8CC1` (3,252) is where the sprite graphics come from: `$9A01`
  copies 96 bytes from `$8189` into the sprite area at `$0820`, and the
  attack's frame table at `$83C9` is in the same stretch.
- `$4866`-`$5413` (2,990) is the tail of the picture blocks whose table
  sits at `$43BC`; the blocks nearest `$4466` are named in `symbols.json`
  and this is the rest of the same library.
- `$5419`-`$737B` (8,035) is reached through the 8-word table at `$69ED`:
  `$B9C2` copies 96 bytes from the block each entry names into `$1BFC`,
  32 bytes into the buffer at `$1BDC`.
  The block the ten seconds read was `$7087`, and no other byte of the
  stretch was read in that time: a library of frames behind a table, not
  a table the game walks.
- `$E000`-`$F8FF` (6,400) is the map and the 41 screen lists above, the
  numeral table at `$F0D4` and its ten pictures (`facts.md`, "The status
  panel"), and the three vectors at `$FFFA`; the reader the pass caught
  was `$92C1`, which takes a byte through a pointer and keeps it in `$8A`.
- The 62 that saw neither are mostly the 32- to 40-byte blocks copied into
  low memory after the hand-over (`$2208`-`$2490` and their neighbours),
  and the largest is `$A6BA`-`$B0AA` at 2,545 bytes. A second, longer
  pass with the player walked off two screen edges found none of them
  either, so "silent" here means the machine did not touch them in
  roughly twenty seconds of play, not that no code can.

## The listing's error rate

Not measured. This is a Bronze run: no sample of the listing's comments
was checked by a second model (`60-verify`), so nothing is claimed about
the comments' accuracy. The listing carries 710 comments, all
written by this run.

## Live tests

| What | How | Result |
|---|---|---|
| The machine is running in play | 25 program-counter samples 0.2 s apart | 25 distinct addresses between `$408A` and `$8D14`; not a parked loop |
| The screenshot differs over time | two captures 1.0 s apart | different files |
| The stick is port 2 | each of the five lines held on port 2, then on port 1, reading `$33` and sprite 1's position | port 2: `$33` 1, 2, 4, 8, 16 and Robin moved; port 1: no movement on any of the five, and `$33` latched at 1 after the first press without following it |
| Walking and the screen flip | every direction held 0.5 s from `work/play-safe.vsf`, sprite positions and a picture each time | four directions move him (26 px up and down, 50 px left and right per press), and a fifth press to the left redraws the neighbouring screen |
| Fire changes his pose | fire held 0.4 s, then with right | both halves of the figure drop 4 pixels; no projectile appeared in any capture |
| A safe place to think | up twice from the start, then a sprite census and a photograph every few minutes | he stayed at x 184, y 98 and 119 for ten minutes or more, and the only pixels that moved were a character crossing below him; `work/play-safe2.vsf` is that state |
| The same place, further right | three quarter-second presses right, then a census every 5 s for a minute | x 262, y 98 and 119 throughout; sprites 2 and 3 crossed to x 262 twice without hurting him; `work/play-bank.vsf` is that state |
| The run's first screen, twice | a fresh boot to play, photographed 10 s after the menu's 4 | the two runs drew the same screen: the same partial picture as it arrived, and the same finished picture a minute later |
| No patch armed | `CR` past the loading sequence's three options | the game runs and its own menu appears; whether the three are installed in the code with their options off was not checked against another release |
| The covered map counts the screens walked | `work/area_probe.py`: `work/play-forest.vsf`, read `$1C70`, hold right across one edge, read it again | at map column 1 of row 16 the row's byte was `$80`; after the crossing to column 2 it was `$C0`, one bit added and every other byte unchanged |
| The map has a screen above and below | `work/rows_probe.py`: `$88` poked to 14, 15, 16 and 17 at column 1, `$8F` set so `$918F` draws it | four different pictures: `$03`, `$96`, `$17` and `$00` |
| Walking north and south | `work/north_probe.py` and `work/ns_probe.py`: up and down held for up to eight presses from `play-forest.vsf` and `play-safe.vsf` | he moved from y 66 to 48 on the first and from 66 to 40 on the second, and down to 86 on the second, then stopped: the scenery refused the edge on both screens, so these two walks did not cross |
| The panel's two counters are `$3E` and `$3F` | `work/area_panel.py`: 16 bits of `$1C70` poked in and `$D6` to 2, the energy and the lives poked down until the run ended, screenshot `work/shots/area-panel.png` | `$3E` 10, `$3F` 6, and the panel drew `area covered 10` and `overall 06` beside `magic arrows 2` |
| The win needs three arrows and one cell | `work/win_condition.py`: `$D6`, `$88` and `$87` poked to each of nine combinations from `work/play-safe.vsf`, a checkpoint armed on every store to `$D4` | 0, 1 and 2 arrows on the cell wrote nothing to `$D4`, so the loop ran on with nothing drawn, said or taken; 3 arrows on it wrote `$FF` at `$8F44` and stopped at `$8F46`; one column short, one row short and three arrows at the start of the wood wrote nothing |
| A win on the last life still wins | `work/win_condition.py`, its last two scenarios: energy `$F7` at 0 and `$5D` at 1, then `$5D` at 2, three arrows on the cell | both won. On the last life the first store to `$D4` in the pass is `lose_life`'s 0 at `$9FA7`, and the win test's `$FF` at `$8F44` follows it before the loop reads `$D3` |

## Operands the routines write into themselves

Seven of the bytes the ledger counted on 17 December 2026 are not
instructions: they are the immediate or address operand of an instruction
the routine above overwrites, and reading them as code gives nonsense
(`tya`, `and ($97),y`, `brk`). Each is set from the number being drawn:

| Byte | Written by | Sets |
|---|---|---|
| `$B408` | `$B3F9` | which `ldx` the drawing below works from: the fallen character's own entry |
| `$B7B2` | `$B79A` | the row a shot flying left starts on, read from `$D9E0` |
| `$B80A` | `$B7F2` | the same for a shot flying right |
| `$B53D` | `$B529` | the low byte of the picture address the walk table chose |
| `$AA7D` | `$AA76` | the column the screen wipe mirrors to the other side |
| `$C087` | `$C067` | how far the witch's nine-round sprite build has got |
| `$C5CF` | `$C5B4` | which pair of blocks the big-item copy moves |

Two more, `$C085` and `$C5EF`, are written the same way and were already
commented. A search for code that reads such a byte finds nothing, because
the reader is the instruction the byte sits inside; the reference to look
for is a store to the byte's own address.

## The walk routines are patched in, not called

`play_tick` has no eight-way branch over the directions. It takes the
direction from the low nibble of `$2F`, stores it at `$9896` or `$98AE`
(two copies of the same immediate, one per path), doubles it, and reads a
pair of bytes from `$979F`/`$97A0` for the address of the drawing routine
and another pair from `$97BF`/`$97C0` for the picture table, storing the
first over the operands at `$98C6`/`$98C7` and the second at `$95`/`$96`.
The call below then runs that direction's own routine, though no `jsr` in
the listing names one.

The consequence for a reader: the two `Field` symbols at `$97A0` and
`$97C0` disassemble as nonsense (`sta $991C,y`, `slo $9814,y`) because
they are the high halves of addresses, not instructions, and a search for
a call to a walk routine finds nothing. The pairs to look for are stores
to `$98B4`, `$98B7`, `$98A5`, `$98A8`, `$9895` and `$98AD`.

The routine at `$96FA` is `decode_attack_pictures`: `$8D43` calls it on
every screen build, and it expands the thirteen attack pictures, so it is
read, not unread.

## What the coverage pass of 18 December 2026 found

- **The attack has three handlers, and the code patches which one runs.**
  The four words at `$9AB8` name `$9CF2`, `$9D44`, `$9EDB` and `$9EDB`,
  and `$9B06` chooses between them with `($AA >> 2) & 3`: the bow's
  `$AA` 0 takes the first, the unarmed swing's `$AA` 4 the second and the
  sword's `$AA` 8 the third. `$9B0E` and `$9B14` patch the pair into the
  `jmp` at `$9CEF`, which is why nothing in the listing calls `$9CF2`:
  the bytes there were typed as the game's data and were code all along.
  The bow's handler is eighty-two bytes, counts the frames before the
  arrow moves in `$E6`, redraws the attack every sixth frame of `$E5`,
  shifts its script at `$9D88` when Robin faces left, and ends when `$AA`
  reaches four.
- **The walk is sixteen direction codes, not eight.** `$979F` and `$97A0`
  hold sixteen words, the routine each code is sent to; `$97BF` and
  `$97C0` sixteen more, the picture bank it draws from; `$97DF` sixteen
  bytes, the kind of walk picture, which `$99E8` uses as the index into
  the five bases at `$97EF`. Eight of the sixteen codes point at `$98FF`,
  the instruction straight after the patched `jsr`, so those directions
  move without a step routine of their own.
- **Code the release loaded into the sprite windows.** `$0941`-`$097F`
  silences the SID - voice 1's frequency high byte to `$F0`, its control
  to `$0F`, the filter cleared and the volume written - and
  `$09C0`-`$09FF` is the tail of the music player's own entry, reaching
  `$CBA2` and a second path that clears voice 2. Both sit inside the
  eight sprite windows at `$0800`-`$09FF`, where the chip never shows
  them: no pointer at `$07F8` names those windows, and nothing calls the
  code by address.
- **Two clear loops on the release's support page, called by nothing.**
  `$41AF` fills ten runs of `$E0` bytes from `$1680` with zero; `$41CE`
  zeroes sixty-four bytes at a time from `$2000` up, its destination
  patched into its own operands at `$41E0`/`$41E1` and the count in X,
  which is the clear `$4215` would have been if the game had used it.
- **`$BBBB` is an entry, not a routine.** Three operands are patched to
  it - the `jmp` at `$9CEF`, the `jsr` at `$A8EE` and the `jmp` at
  `$C0D6` - and it lands on a `bcc` in the middle of the hedgehog's own
  code, so what it does depends on the carry and A its caller left.
- **`$F0D5` and `$F5A9` are past their neighbours' reach, not unused.**
  The numeral pictures run `$F448`-`$F587` and `$F588`-`$F5C3` holds
  picture data in the same style that no table in the image names.
- **The four unused row entries point at real bytes.** `$F04E`, `$F3C8`,
  `$F5D6` and `$F754` each name picture data, and `$F750`-`$F753` between
  them is four zero bytes.
