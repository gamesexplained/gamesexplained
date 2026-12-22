# Robin of the Wood — verified technical facts

Current truth for this game. The workflow lives in `kit/skills/`; how this
understanding developed lives in `agent-history.md`. Every fact names
the routine or table it comes from. Unless marked *live*, a fact comes
from reading the code. A value that a snapshot holds rather than one the
code writes names its snapshot: `work/play.vsf` is the play snapshot
`listing.json` is built from, `work/entry.vsf` the machine at the
hand-over, and `orientation.md` names the play snapshots the live tests
started from. A fact marked *longplay* comes from watching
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

The listing covers every byte of the game's image (`game.json`,
`coverage_percent` 100); what is still open is in `TODO.md`.

## Build

| Thing | Value |
|---|---|
| Release | Gamebase64 6,409, `ROBINOTW.T64`, a cracked tape release of one file (see `features.md`, "The copy analysed") |
| Image | `ROBINOTW.T64`, 38,913 bytes, SHA-256 `63948a6e49d04cf35fe7f4431a01525b472cd47b44fc649b1edf02a4474c1147` |
| Emulator | VICE through vice-mcp, release v4.0.0, `v4.0.0-linux-x86_64-gui.zip`, `check-emulator` 57 of 57 on Ubuntu 26.04 |
| Disassembler | regenerator2000 0.9.20 from crates.io, built with cargo 1.100.1 |
| Snapshot the listing was built from | `work/play.vsf`, 193,128 bytes, SHA-256 `8dcdd464cb9c5efd8b973035dd1cafa302c1c522c5b27256ce9667c0fbec8787` (`listing.json`, `snapshot`) |
| The hand-over the listing reads beside it | `work/entry.vsf`, 193,128 bytes, which `listing.py` takes from `work/` by default |

The two libraries the v4.0.0 Linux release needs and Ubuntu 26.04 no
longer ships (`libFLAC.so.12`, `libportaudio.so.2`) were unpacked into
`tools/vice-libs/`; the launcher found them and the checks passed.

## Memory layout

| Thing | Where |
|---|---|
| Interrupt handler | `$8CCC` (`irq`), the address in the RAM vector at `$FFFE`; `start_interrupts` (`$8C81`) enables the raster interrupt at line `$C8`, so it runs once a frame |
| Its ten-byte save area | `$8CC2`-`$8CCB` (`frame_pointer_save`): the handler copies `$02`-`$0B` there at `$8CE5` and back at `$8D14` |
| Controls | `read_controls` at `$408A`, called by the handler at `$8CF6`: the joystick path at `$4097` when `$30` is not zero, the keyboard scan at `$412E` when it is |
| Keyboard scan | `$412E`: for each of five keys it drives the keyboard row named in `$414F` low on `$DC00`, tests `$DC01` against the column mask at `$4154` and ORs the code at `$4159` into `$2F` |
| Decoded direction | `$33`, written by the joystick path only; there `$2F` keeps bits 5 and 6 and takes `$33` in its low five (`$40C8`-`$40CF`), bit 7 having been cleared at `$408C`; the keyboard path clears all of `$2F` first |
| Colour and screen matrix | `$0400`: `$D018` = `$18`, written at `$8D8D` |
| Bitmap | `$2000`: bit 3 of the same `$D018`, with `$D011` = `$3B` (bitmap mode) written at `$8D83` |
| Sprite graphics | `$0800`-`$09FF`, the pointers `$07F8`-`$07FF` holding `$20`-`$27` |
| Voice-3 sound effect | `$A62B` (`sfx_voice3`), its two work bytes at `$A679` and `$A67A` |
| The music's per-frame step | `$A0F2` (`music_frame`), called by the handler at `$8CF3`: it starts the tune numbered in `$46` and counts `$4D` up to `$48` between note steps |
| The loaded file's bytes | **not** at `$0801` where the tape's one file loads; the release unpacks it in stages and the game then overwrites its own low memory (see "The loader and the hand-over") |

## The loader and the hand-over

- The tape's one file, `ROBIN O.T. WOOD+`, loads at `$0801` and its first
  bytes are the BASIC line `10 SYS 2059`.
- `$080B` copies 256 bytes from `$9ED3` to `$00F0` (the bootstrap runs
  `$080B`-`$081B`), turns the ROMs and the I/O out with `INC $01`, and
  jumps to `$014E`: a bit-stream depacker in those 256 bytes, its
  table copied from `$9DD3` to `$071C`, its bit source in `$FA`/`$FB`, its
  output pointer in `$FE`/`$FF` counting down, its block count in `$AA`.
- Its input exhausted, the depacker restores the default banking and hands
  over at `$0146`: `LDA #$37`, `STA $01`, `CLI`, `JMP $0820`. `$0820` is the
  release's own start-up — `JSR $FF81` (SCINIT), `LDA #$08` / `JSR $FFD2`,
  a fill of `$D800`-`$DBFF` — and the cracktro is what it draws.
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
  jumps to `$0106`. The trainer menu and the title picture are that program,
  and so is the stub the title runs at `$0820`: `LDX #$E9`, `LDA $0832,X`,
  `STA $00FF,X`. So the release reaches the game through three copies of one
  shape: install a stub in page 1, jump into it, and let it move the next
  stage into place.
- The space that leaves the title picture runs that stub, which copies 233
  bytes, `$0833`-`$091B`, down to `$0100`-`$01E8` (X counts from `$E9` down
  to 1), sets `$01` to `$00`, the stack pointer to `$FF` and jumps to
  `$0100`. `work/entry.vsf` still holds that code. It moves the packed game,
  `$091C`-`$A7C0`, up to end at `$FFFF`, a byte at a time from the top down
  (the copy at `$0181`, from `($AE)` to `($FD)` until the source reaches
  `($AC)`), then unpacks it upwards from `$0801`: `$61` and a count write
  that many zeros, `$ED`, a byte and a count write that many of the byte,
  and any other byte stands for itself. The table at `$01B8` (a count, then
  four bytes a block) names further blocks moved down the same way; its
  count reads 0 at the hand-over. Between the front end's start-up and the
  hand-over 62,592 of 65,536 bytes differ (255 of 256 pages), so it replaces
  nearly all of RAM. Its tail at `$0173` is `LDA #$37`, `STA $01`,
  `AND #$06`, `CMP #$06`, `BNE`, `CLI`, `JMP $4000`.
- `work/entry.vsf` is the machine stopped at that jump's target, with the
  registers the tail leaves: PC `$4000`, A `$06`, X `$FF`, Y `$00`, SP `$FF`,
  carry and zero set, interrupts enabled. Three captures, minutes apart, are
  byte-identical. The image's `$FFFE`/`$FFFA` read `$0351`/`$CA53`, which
  are not the game's: `start_interrupts` (`$8C81`) writes `$8CCC` and
  `$8C80` there.
- `$4000` holds `JMP $8C7D`, and `$8C7D` (`startup_vectors`) holds
  `JMP $8E3E`, the game's start ("Starting a play screen").
- The game's code is at `$4000`-`$CF95`, in RAM and in the RAM under the
  BASIC ROM, and its data runs on to `$FFFF` under the KERNAL. The
  hand-over and `work/play.vsf` agree on 99.8 % of `$4000`-`$9FFF`, 99.6 %
  of `$A000`-`$BFFF` and 99.9 % of `$C000`-`$CFFF`. They agree byte for
  byte on `read_controls` (`$408A`), and on `irq` (`$8CCC`), `music_frame`
  (`$A0F2`) and `sfx_voice3` (`$A62B`) apart from bytes those routines
  write as they run (`$8CC2`-`$8CCB`, the operand at `$8CFE`, the operands
  at `$A12C`/`$A12D` and `$A147`, the work bytes `$A679`/`$A67A`).
- Below `$4000` the hand-over still holds what the release left there: the
  unpacker in page 1, a colour matrix at `$0400`-`$07E7` (all 1,000 bytes
  differ from play, where the game has drawn its own), the game's own
  start-up at `$0801`-`$09FF` (below), and at `$0A00`-`$0EFF` a copy of
  `$4000`-`$44FF`. The game overwrites all of it as it runs but the
  unpacker, which stays under the stack, and the parts of `$0800`-`$09FF`
  that no sprite picture has reached.
- **The game's own start-up, carried in and never run.** The image this
  release unpacks begins at `$0801` with the BASIC line `0 SYS 2061`
  (`$0803`-`$080A` is line 0, the `$9E` SYS token and `2061`; the link at
  `$0801` points at `$0800`, where two zero bytes end the program). Behind
  it the image holds a chain whose pieces only meet each other once they
  have moved:
  - `$080D` copies its own seven pages, `$0800`-`$0EFF`, to `$F900`-`$FFFF`
    where the KERNAL sits, copies 187 bytes from `$083C`-`$08F6` to
    `$033C`-`$03F6` and returns. The first of them is a page swapper that
    exchanges `$CA00`-`$CFFF` with `$F900`-`$FEFF` with the ROMs out
    (`$01` = `$35`) and puts `$37` back. After both, `$CA00`-`$CFFF` holds
    the image's `$0800`-`$0DFF` and `$FF00`-`$FFFF` its `$0E00`-`$0EFF`
    page.
  - `$0900` is written to run from `$CB00`, where the swap puts it: its
    calls to `$CBEB`, `$CBF6` and `$CBA2` are `$09EB`, `$09F6` and `$09A2`
    after the same move. It saves memory to tape. It first saves
    `$CC49`-`$CD04` through the KERNAL (SETLFS with device 1, SETNAM with
    the name at `$CD04`, SAVE), then sets `$01` to `$05`, stops the CIA
    interrupts, points the RAM interrupt vector at `$FFFE` to `$CC07`, sets
    the SID's volume to `$0F` and voice 1 to a sawtooth, starts CIA1's timer
    A at `$0096` with its interrupt on, blanks the screen (`$D011` = `$0B`)
    and clears the interrupt flag. Then it sends bytes one at a time through
    `$CBEB`, a handshake that waits for `$AB` and leaves the byte in `$A8`:
    a leader of 256 zeros and `$80`, `$AA`, `$55`, then each page the table
    at `$CE00` names, after a byte from `$CF00` and followed by the running
    sum in `$AA`, every byte also written to voice 1's frequency at
    `$D401`. It ends with `$01` = `$37`, `JSR $FF84` (IOINIT) and
    `JMP $CA6B`, the second routine in the block it moved (`$086B`).
  - `$0880`-`$08DD` clears 8,000 bytes from `$2000`, turns on bitmap mode
    (`$D011` bit 5, `$D016` = `$18`, `$D018` = `$1C`) with the background
    `$D021` = `$03` and the border `$D020` = `$0C`, waits for `$AB` to
    clear, pauses, and ends with `JSR $FF84` and, at `$08DB`, `JMP $4000`.
  - `$0A00` is `JMP $8C7D`, the game's first instruction.
- **This release runs none of it.** Its loader lays the same image out
  `$3600` higher: in `work/entry.vsf` the image's `$0A00`-`$0EFF` and
  `$4000`-`$44FF` are byte for byte the same, and in `work/play.vsf` the two
  differ only in eleven bytes the code there writes as it runs (`$4020`, the
  counter of `random`; `$4110`, the pause's count; and its own operands at
  `$419D`/`$419E`, `$4225`, `$4236`/`$4237`, `$42EF`, `$4306`, `$439E` and
  `$43A4`). So `JMP $8C7D` sits at `$4000`, where the hand-over goes, and
  neither the copier at `$080D`, the swapper, the tape routine nor the
  `JMP $4000` at `$08DB` is entered: in play `$0800`-`$09FF` is the sprite
  data and `$0A00`-`$0FFF` the mirrored attack pictures.
- **Open on it.** The vector the tape routine writes, `$CC07`, would be the
  image's `$0A07` after the move, which is `$4007`, the operand of
  `random`'s second instruction and not the start of anything that decodes
  as a handler; whether the vector means something in another layout is
  not established. The original tape's game, in a snapshot taken at its
  title menu (`work/orig-menu.vsf`), holds the same bytes at
  `$0800`-`$09FF` but one (`$0802`, the high byte of the BASIC line's
  link), so the chain came with the original and is not this crack's; who
  wrote it is not established.
- **The original's reset trap.** The same snapshot holds a cartridge
  signature at `$8000`-`$8008`: the reset and RESTORE vectors, `$7EC5`
  both, then `C3 C2 CD 38 30` ("CBM80"). `$7EC5` (`fill_and_hang`)
  stores 256 zeros through `$02`/`$03` = `$8010` eighty times without
  moving the pointer, then loops on itself. In this release those nine
  bytes are zero, and the rest of `$4000`-`$CF95` matches the original
  apart from bytes the game's own code writes as it runs.
- The listing finds no loaded data outside the ledger: `listing.py` reads
  the hand-over `work/entry.vsf` beside the play snapshot, and
  `listing.json` lists no uncounted stretches.
- `game.json` keeps `$080B`-`$08A0` out of the ledger as the release's
  loading stages: at different moments the bootstrap at `$080B`, the front
  end's start-up at `$0820` and the game's unused start-up at
  `$080D`-`$0836` sit there, and in play `$080B`-`$087F` is part of Robin's
  sprite window and `$0880`-`$08A0` the start of the first figure's. *Live*:
  a counting checkpoint on the range saw no hit in 30 s of play, against
  9,377 on `$4000`-`$40FF` in five.

- **The helpers at `$4000`.** The game's own page of support code:
  `$4000` is a three-byte `jmp startup_vectors` at `$8C7D`, the entry the
  loader hands over to. `random` at `$4003` adds one to the sixteen-bit
  number at `$4020`/`$4021`, which is the operand of its own `lda` at
  `$401F`, sends it back to `$8000` when it reaches `$CF00`, and returns
  the byte at that address exclusive-ORed with CIA1's timer A low byte
  `$DC04`: the code and data from `$8000` to `$CEFF`, read one byte further
  on at every call. Six copies of one routine add the byte in A to a
  sixteen-bit pointer, carrying into the high byte - `$4036` for
  `$02`/`$03`, `$4044` for `$04`/`$05`, `$4052` for `$06`/`$07`, `$4060`
  for `$08`/`$09`, `$406E` for `$0A`/`$0B` and `$407C` for `$14`/`$15` -
  and the game calls `$4036` from fifteen places and `$407C` from none.
- **The fills, the pause and the keyboard.** `fill_screen_matrix` at
  `$40D2` fills the thousand bytes of the screen matrix from `$0400` with
  `$2E` and `fill_colour_ram` at `$40F1` fills colour RAM from `$D800` with
  `$28`, each in four runs of 250 stepped by `$4036`, and three places call
  each (`$8D9B`/`$8D9E`, `$A8B2`/`$A8AB`, `$AF10`/`$AF09`). `busy_wait` at
  `$4111` is the game's pause: the byte in A says how many rounds of 256
  passes of two `nop`s, and six places call it (`$8EDD`, `$A02E`, `$A050`,
  `$A05A`, `$AA84`, `$C1AA`). `$412E` scans five keys of the keyboard
  matrix into `$2F`, one bit a key, through the three five-byte tables at
  `$414F`, `$4154` and `$4159`; `redefine_keys` (`$AC26`, the title menu's
  REDEFINE KEYS) writes the first two. `split_digits` at `$4162` splits the
  byte at `$415E` into hundreds, tens and ones at `$415F`-`$4161`.
  `clear_bitmap` at `$4190` clears `$2000`-`$3FFF`, 8,192 bytes, by
  patching its own store operand at `$419D`/`$419E`, and four places call
  it (`$8D90`, `$A8B5`, `$AA62`, `$AF13`).
- **The eight masks.** `$402E` holds `$80` down to `$01`, one bit a mask,
  and two routines read them as a table: `mark_area` at `$CDA6` sets the
  bit of the covered map at `$1C70` for the screen Robin is on, the byte
  chosen by the map row `$88` and the bit by half the map column `$87`, so
  one bit stands for two screens side by side; and `area_percent` at
  `$CDB6` tests all twenty bytes and all eight bits through it to count
  how much of the wood has been visited. The eight bytes before it, `$4026`,
  hold `$01` up to `$80`, and no instruction names them.

## The bytes below the game

Nothing below `$0801` is loaded: the tape's one file starts there. What
the play snapshot holds in `$0000`-`$1FFF` is what the game wrote as it
ran, but for two leftovers of the release: the unpacker at
`$0100`-`$01E8`, under the stack, and the parts of `$0800`-`$09FF` that no
sprite picture has reached, which still hold the image's tape routine.
The game's start at `$8E3E` calls `$8D72` (`play_video_setup`) and `$8D31`
(`screen_setup`) once; then each game begins with `$8D4A` (`start_play`),
followed by the title menu (`$A8A0`) and the end-of-run screen (`$AEFE`),
round and round ("Starting a play screen").

| Address | What it holds | Written by | Read by |
|---|---|---|---|
| `$0000`-`$00FF` | the game's variables | `clear_zero_page` (`$4215`) clears `$0002`-`$00FF` at the start of every game, keeping `$30` through the operand it patches at `$4225` | the whole game |
| `$0200`-`$02FF` | each byte's bits in reverse order | `$96E1`, 256 entries, once at start-up (`screen_setup` through `build_mirror_tables` at `$96A9`) | nothing found: no instruction but its builder names it |
| `$0300`-`$03FF` | each byte's four pixel pairs in reverse order, the mirror of a multicolour byte | `$96B0`, 256 entries, once at start-up, the same way | ten reads: the mirror builders `mirror_walk_pictures` (`$42DA`), `mirror_walk_picture_10` (`$438D`) and `mirror_attack_pictures` (`$9719`) at start-up, and in play `mirror_picture_block` (`$95C7`), `mirror_strike_picture` (`$9D8D`), `status_panel_draw` (`$A6D9`, `$A6E2`), `character_mirror` (`$B62F`), `hermit_mirror` (`$B9E0`) and `mirror_frame` (`$C243`) |
| `$07F8`-`$07FF` | the eight sprite pointers, `$20`-`$27` | `new_game` at `$9A4D`-`$9A53` (Robin's pair, `$20`/`$21`), `point_figure_sprites` at `$B0C3` (`$22`-`$27`) | the VIC-II |
| `$0800`-`$09FF` | the eight sprites' data | Robin's window `$0800`-`$087F`: `new_game` clears it (`$9A11`), `copy_walk_picture` writes 96 bytes from `$0820` (`$9A04`), the attack copy all 128 (`$9E1C`), `dissolve_robin` rubs it out (`$A020`-`$A04B`); the figures' windows: `place_figure_sprites` at `$B126`, `$B16E` and `$B1B9` | the VIC-II |
| `$0A00`-`$0FFF` | twelve of Robin's thirteen attack pictures, mirrored | `mirror_attack_pictures` (`$96FA`), once at start-up | the attack copy at `$9E19`, whose source `$9B90` patches |
| `$1000`-`$1FFF` | the work area | `clear_workspace` (`$4229`) zeroes all sixteen pages once at start-up, then the game builds what it needs | the game |

- **The sprite pointers name `$0800`-`$09FF`.** `$07F8`-`$07FF` hold `$20`
  to `$27`, and the game never writes `$DD00`, whose bits 0 and 1 are
  `%11` in `work/play.vsf`, which puts the VIC's bank at `$0000`-`$3FFF`,
  so pointer `$20` is `$0800` and each step of one is 64 bytes. Sprites 0
  and 1 are Robin's pair; sprites 2 to 7 are the three figure slots, at
  `$0880`, `$0900` and `$0980`, two sprites each. Every frame
  `place_figure_sprites` (`$B0DD`) writes `$03` to `$D015`, Robin's pair
  alone, and switches on a slot's pair (`$0C`, `$30`, `$C0`) for each
  figure it places; `$D015` reads `$03` in `work/play.vsf`.

- **`$0900`-`$09FF` is a tape routine that nothing calls.** It is the
  image's tape-save routine, written to run at `$CB00` ("The loader and
  the hand-over"): a KERNAL SAVE of `$CC49`-`$CD04` to device 1, then
  its own tape writer, driven by CIA1's timer A and the interrupt vector
  `$CC07`, sending a leader and the pages the table at `$CE00` names,
  each byte echoed to `$D401`. Here its calls to `$CBEB`, `$CBF6` and
  `$CBA2` land in the middle of the game's own code. No `jsr` or `jmp` in
  the game leads into the page, and the release hands over at `$4000` from
  the unpacker's tail at `$0173`. *Live*: `work/low_memory.py 4` booted the
  tape from power-on through the cracktro, the trainer menu, the title
  and the menu into play with a checkpoint on the page and saw it run not
  once, while the checkpoint on `$4000` stopped the run at the hand-over
  as it should.

- **The page is also two sprite slots.** `$B16E` copies a figure's 128
  bytes over `$0900`-`$097F` and `$B1B9` over `$0980`-`$09FF`, so the tape
  routine's bytes stay only while those slots are empty. The rest of the
  sprite area is the same: what the game draws over is gone, and a slot no
  picture has taken keeps the file's bytes.

- **`$0A00`-`$0FFF` is Robin mirrored.** `mirror_attack_pictures` at
  `$96FA`, called from `$8D43`, walks the thirteen attack pictures the table
  at `$83E5` names (`$841D` to `$8B4D`), sends each byte through the pixel
  table at `$0300` and stores the 128-byte result where the table at
  `$8401` says: `$0A00`, `$0A80`, `$0B00` and so on to `$0F80` for the
  first twelve, and `$FDE0` for the thirteenth. `$972F` then swaps the
  first and third byte of every three-byte row of both sprites, which
  mirrors the picture. `choose_attack_picture` at `$9B90` picks between
  the two: the step-left routine at `$995A` stores 2 in `$981B` and the
  step-right routine at `$993A` stores 1, and when `$9B90` reads 2 it
  patches the source of the copy at `$9E19` with the `$8401` entry instead
  of the `$83E5` one, so a swing to the left is drawn from the mirror and a
  swing to the right from the picture itself.

- **The work area is cleared once, before the first game.**
  `clear_workspace` (`$4229`-`$424A`), the first step of `screen_setup`,
  stores zero over pages `$10` to `$1F`, and the tables the game keeps
  there are built afterwards, among them the 128 bitmap line addresses at
  `$10EC` by `build_line_table` (`$426D`), the picture lists' addresses at `$1294` by
  `rebuild_screen_lists` (`$8DA2`), the wood's row table at `$126C` by
  `build_wood_row_table` (`$92F1`), the buffers at `$1000` and `$10C8`
  that `draw_picture_block` fills for each block it draws, and the
  figures' three 128-byte sprite windows at `$1934`, `$19B4` and `$1A34`,
  which `rebuild_figures` fills every pass of the play loop. What the file
  carries there is gone before the game reads the area.

- **The ledger counts none of the four.** `game.json` excludes `$0000`-
  `$00FF`, `$0200`-`$03FF`, `$0A00`-`$0FFF` and `$1000`-`$1FFF`, each
  because the game writes or clears it before anything reads it. The
  sprite area at `$0800`-`$09FF` stays counted, but for `$080B`-`$08A0`,
  because the game does not write all of it: what the file holds in a slot
  no picture has taken is still there.

## The zero page

The game's own variables live at `$0000`-`$00FF`, and `symbols.json`
names 207 of the addresses from `$01` to `$FF`. Two things shape the
area. The first is that it is cleared: `clear_zero_page` (`$4215`) stores
zero over `$0002`-`$00FF` at the start of every game, and it keeps the
one byte it means to keep by patching itself: `$4217` stores `$30` into
the operand at `$4225` of its own `lda #$FF` at `$4224`, and `$4226`
writes it back into `$30` after the clear. The second is that most of
the area is scratch: a routine loads a pointer or a counter where it
needs one, and nothing expects to find it there later. The interrupt
copies `$02`-`$0B` aside at `$8CE5` before its work and puts them back
at `$8D14`.

Twelve of the addresses are six 16-bit pointers for copying, `$02`,
`$04`, `$06`, `$08`, `$0A` and `$14`, with an adder apiece at `$4036`,
`$4044`, `$4052`, `$4060`, `$406E` and `$407C`: the adder takes a byte in
A, adds it to the low half and carries into the high. Nothing keeps one
meaning in a pair. `$02`/`$03` is the screen fill at `$40D2`, a picture
source at `$A714`, a sixteen-byte copy at `$AE51` and what a wipe copies
to `$06`-`$09` at `$C1EF`. The listing names each pair for what it is, a
copy pointer, and its comment says where each routine points it.

| Name | Address | What it holds |
|---|---|---|
| `map_column`, `map_row` | `$87`, `$88` | his place in the 16 by 20 table of screens |
| `robin_x`, `robin_y` | `$75`, `$76` | his place in the play area, the position a step has reached |
| `robin_step_x`, `robin_step_y` | `$8C`, `$8D` | the position a step is trying, copied out of `$75`/`$76` and back when the step stands |
| `walk_direction`, `walk_frame`, `walk_kind` | `$94`, `$74`, `$93` | the direction bits he is walking in, a count through the walk whose quarter indexes the frame list at `($95)`, which run of pictures |
| `input_bits` | `$2F` | the five controls, one a bit: 1 up, 2 down, 4 right, 8 left, 16 fire |
| `input_mode` | `$30` | keyboard when zero, control port 2 when not |
| `stick_direction` | `$33` | the stick's five lines decoded into that same five-bit code |
| `lives`, `energy` | `$5D`, `$F7` | lives three at the start; energy 38 (`$26`) at the start and again after each life lost, taken down by what hurts him ("What hurts Robin") |
| `arrows`, `magic_arrows` | `$D7`, `$D6` | the quiver, and the magic arrows, three of which the win needs (`win_test`, `$8F2C`) |
| `weapon` | `$A9` | bit 0 the sword, bit 1 the bow |
| `attack_picture` | `$AA` | the attack's pictures, starting at 0 for the bow, 4 for a plain swing and 8 for the sword (`choose_attack`, `$9B23`) |
| `swing_running` | `$A8` | a swing is painting its frames |
| `area_percent`, `overall_score` | `$3E`, `$3F` | the two numbers the game-over panel prints |
| `run_over`, `run_result` | `$D3`, `$D4` | the run has ended, and `$FF` for the win against 0 for a game over |
| `play_running` | `$B8` | the play loop is running; the interrupt does no play work without it |

- **`$30` is read by two routines.** `read_controls` tests it at `$4090`
  and takes the keyboard path at `$412E` when it is zero and the joystick
  path at `$4097` when it is not, and `input_icon_draw` at `$AB38` reads
  it to draw, on the title menu, the joystick picture or the keyboard one
  beside its line. `play_video_setup` stores `$FF` here at `$8D7F`, the
  title menu's entries `keyboard_mode` (`$AC16`) and `joystick_mode`
  (`$AC1E`) store 0 and `$FF` and call `$AB38`, and `$4226` puts it back
  after the zero-page clear. Nothing in the music player reads it: the
  tune's state is in `$46`-`$53`.
- **`mirror_picture_block` writes `$70` where it meant `$71`.** At
  `$95D1`-`$95D7` it loads `$C8` and `$10` and stores each into `$70`, so
  the pointer it is building for the second half of the buffer holds `$10`
  and whatever its high byte already held, never `$10C8`. No instruction
  reads `$70` or names `$71`, and the tail at `$9642` works on `$10C8` by
  absolute address, so the slip does no harm.
- **Six bytes are written and never read.** `$38` and `$39` take a copy
  of his trial x and y in `read_cells_at_feet` at `$99E0` and `$99E4`;
  `$8E` is cleared after a step at `$98F9`; `$EC` is set to `$30` by
  `special_figure_done` at `$BF93`; `$EF` takes the last kind of the
  carried list at `$CBF7`; and `$DE` is cleared at `$9352`, when Robin is
  on the Witch's screen. Each is left in the listing as the address it
  is, named for what the code does to it, with the comment saying nothing
  reads it.
- **Two pointers the game never uses.** The pair at `$14`/`$15` has its
  adder at `$407C`, which nothing calls, and no instruction outside that
  adder reads or writes either byte. `$11` has no access at all: the
  symbol there stands for a pattern the disassembler saw in bytes that are
  not code.

## Timing

- The handler runs from the processor's own vector, not the KERNAL's:
  `$8CCC` is entered through `$FFFE` because the KERNAL is banked out
  (`start_interrupts` leaves bits 0-2 of `$01` at `%101`, RAM with the I/O
  at `$D000`).
- `$A62B` steps the voice-3 frequency once per interrupt by `$A67A` and
  stops when `$A679` reaches zero (`$A669`-`$A675`), which is about 50
  steps a second on a PAL machine. That rate was not measured.

## Controls

- `read_controls` at `$408A` clears bit 7 of `$2F` and then tests `$30`,
  the input mode. Not zero (255 at play) and it reads `$DC00`, CIA1 port
  A, which is **control port 2**, masks `$1F` of its inverted value
  (`$4097`-`$409C`) and rearranges the five lines through `$32` into `$33`
  (`$409E`-`$40C6`). Zero and it jumps to `$412E` instead, which drives
  the keyboard matrix itself: for each of five keys it drives the row
  named in `$414F` low on `$DC00`, tests `$DC01` against the column mask
  at `$4154`, and ORs the key's code from `$4159` into `$2F`, which it
  cleared first.
- `$33` holds one bit per line, measured live: **1** up, **2** down,
  **4** right, **8** left, **16** fire. The lines are the C64's own order
  on `$DC00` (bit 0 up, bit 1 down, bit 2 left, bit 3 right, bit 4 fire)
  with left and right mapped to 8 and 4 rather than 4 and 8, so a reader
  comparing the register with `$33` must not expect the raw mask.
- Port 2 is what the game listens to: held line by line, each of the four
  directions moved Robin's sprite, and port 1 held the same way moved
  nothing (`work/walk_verify.py`, `work/port1_verify.py`).
- **A diagonal on the stick is passed through, and the game has a step for
  each of the four.** `$4097`-`$40C6` permutes the five lines of `$DC00`
  and stores the result in `$33`: bit 0 up, bit 1 down, bit 2 left and bit
  3 right become 1, 2, 8 and 4, and a stick held on two lines sets both
  bits, so up and right reads `$33` = `$05` and `$2F` = `$05`. `play_tick`
  takes `$2F`'s low nibble (`$9881`-`$9888`, patched into its own operands
  at `$9896` and `$98AE`) and reads the step table at `$979F` with it
  doubled (`$98B1`), and entries 5, 6, 9 and 10 point at `$997A`,
  `$9981`, `$9988` and `$998F`, seven bytes each: two calls of the single
  steps and a return. *Live*: from the play snapshot `orientation.md`
  names, one second of up and right took `$75` from 80 to 97 and `$76`
  from 66 to 49, and one press ran `$9900`, `$993A` and `$997A` 17 times
  each (checkpoints).
- C64-Wiki says port 1. The code says port 2, the live test says port 2,
  the game's own documentation says "the joystick in port 2", and
  Gamebase64's entry for this release says port 2 as well.
- **RETURN pauses, CTRL ends the game.** `pause_key` at `$8F47` drives
  `$DC00`'s bit 0 low and tests `$DC01`'s bit 1, which is row 0 column 1 of
  the matrix in `kit/skills/c64/c64-reference` - RETURN. When it is down
  the routine clears `$B8`, waits for the key to come up, waits for it to
  go down again and sets `$B8` back to 1, so a press pauses and the next
  one resumes. Meanwhile the play loop waits inside `pause_key`, and the
  interrupt, which tests `$B8` at `$8CF9`, skips `play_tick` and the
  figures' sprites while it goes on playing the music, the voice-3 effect
  and reading the controls. `ctrl_ends_run` at `$8F17`, called every pass
  of the play loop from `$8EE6`, drives row 7 and tests column 2 - CTRL -
  and sets `$D3` = 1 with `$D4` = 0, the game-over ending, so that key
  ends the game at once. *Live*: `work/pause_keys.py` held each key from
  the safe snapshot: RETURN took `$B8` from 1 to 0, CTRL set `$D3` to 1,
  and 3, SPACE and Q left both alone. The documentation lists RETURN as
  "Pause/Restart Game" and says nothing of CTRL; C64-Wiki's "Enter pauses,
  CTRL restarts" is what the machine does.

- **The mode byte draws as well as reads.** The title menu's KEYBOARD and
  JOYSTICK entries set `$30` ("The zero page"), and `input_icon_draw` at
  `$AB38` reads it to draw the chosen control's picture beside its line
  and clear the other: with `$30` not zero the joystick, 24 bytes each
  from `$AB08` and `$AB20` to `$2EA0` and `$2FE0`, rows 11 and 12 at
  columns 28 to 30.

## Graphics

- The play screen is a **multicolour bitmap**, not a character display:
  `play_video_setup` (`$8D72`) writes `$D011` = `$3B` (bit 5 set, bitmap
  mode), `$D016` = `$18` (bit 4 set, multicolour) and `$D018` = `$18`
  (bitmap at `$2000`, matrix at `$0400`). The game never writes `$DD00`,
  so the VIC stays in bank 0.
- The game has no character display at any point: in the game's code
  `$8D8D` is the only write to `$D018` and `$8D83` the only one to `$D011`
  that sets its mode (`start_interrupts` at `$8CB0` clears bit 7 alone,
  and the tape routine's writes at `$0985` and `$09E2` never run), so the title menu
  and the end panel are drawn into the same bitmap, and
  `work/orig-menu.vsf`, taken at the original's title menu, holds `$3B`
  and `$18` there too. `game.json`'s `video` block stays empty: there is
  no character set to name.
- Sprites: the pointer block at `$07F8`-`$07FF` holds `$20`-`$27`, so
  sprite graphics sit at `$0800`-`$09FF`. Robin is sprites 0 and 1, at one
  x with sprite 1 21 lines below sprite 0 (`place_robin_sprites`,
  `$9A89`), and the two cells together are one figure: held on the stick,
  both moved by the same amount every time. Each figure the play loop
  places takes another pair the same way, up to three (`place_figure_sprites`,
  `$B0DD`). Which part of Robin each sprite carries depends on the
  picture: a walk picture fills the window from `$0820`, so sprite 0 holds
  his head and hood and sprite 1 his body, while the standing picture in
  `work/play.vsf` (`robin_walk_10`, `$7DA5`) leaves sprite 0 only the
  three rows of the top of his hood ("Sprite 0, and the top of the
  hood"). All eight sprites are multicolour (`$D01C` = `$FF`, `$9A6B`).
- **A multicolour sprite's pixel pairs, measured, not recalled.** The
  play screen runs with `$D025` = `$09`, `$D026` = `$0A` and `$D027` =
  `$D028` = `$05`, the values `new_game` writes at `$9A73`-`$9A82`, and
  `$D021` = 0 from `play_video_setup` (`$8D77`), read back from the
  running VIC-II through the emulator's monitor. Which pair takes which
  register comes from the game's own picture: Robin's window at `$0800`
  holds 51 pixels of `%01`, 34 of `%10` and 14 of `%11`, and the same
  window in the emulator's screenshot holds 51 brown, 34 green and 14
  light red, so `%01` is `$D025`, `%10` the sprite's own colour and `%11`
  `$D026` (`work/sprite_colours.py`, which fails on any other
  arrangement; VICE 3.10 through vice-mcp v4.0.0, 17 December 2026).
  Robin's tunic is therefore the green of `$05`, his hood the brown of
  `$09` and his face the light red of `$0A`, which is what the play
  screen shows, and the Graphics tab draws the shapes in those three.
- **Each figure's own colour.** The routine that fills a figure's sprite
  record at `$B0AB` stores its colour in the record's fifth byte, and
  `place_figure_sprites` writes it to both sprites of the slot the record
  went to (`$D029`/`$D02A` at `$B11B`, `$D02B`/`$D02C` at `$B163`,
  `$D02D`/`$D02E` at `$B1AE`). The colour goes with the kind of figure,
  not the slot: `character_a_draw` stores `$02`, red (`$B508`-`$B50A`),
  `hermit_draw` `$01`, white (`$BA43`-`$BA45`), and `character_b_draw` and
  `draw_character`, for the characters in the row's slots, `$0F`, light
  grey (`$B723`-`$B725`, `$B419`-`$B41B`). `rebuild_figures` fills the
  records in the order the first character, the second, the Hermit, then
  the characters in the slots, each into the next free record, so which
  sprites a figure lands on depends on how many came before it. The shared
  pair `$D025`/`$D026` is Robin's too, so a figure is brown, light red and
  its own colour.
  `character_b_draw` and `draw_character` take their pictures through the
  twelve-word table at `$69BD`, `character_a_draw` through the four-word
  table at `$69E5`, and the Hermit through the eight-word table at
  `$69ED`.
- **The figures' picture data is built in three 128-byte windows.**
  `rebuild_figures` (`$B1CA`), every pass of the play loop, points
  `$97`/`$98` at `$1934`, and each figure drawn fills the window there and
  moves the pointer on 128 bytes, to `$19B4` and then `$1A34`: a character
  as 24 zero bytes and then 104 bytes of its picture, one of the sixteen at
  `$69FD`-`$707C` or, while it falls, one of the three at `$F7B8`, `$F820`
  and `$F888` that the table at `$69D7` names (`copy_character_picture` at
  `$B44A`, and the same loops in `character_a_draw` and
  `character_b_draw`), the Hermit as the 128 bytes of the buffer
  `hermit_picture_build` makes at `$1BDC` (`hermit_draw`, `$BA52`)
  ("The picture banks the figures come from"). `place_figure_sprites`
  (`$B0DD`), from the interrupt every frame while `$99` and `$EA` are
  clear, copies each window with a live record into the sprite data at
  `$0880`, `$0900` or `$0980`.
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
  (`draw_magic_arrow_pictures` at `$C705` clears the four rows from
  `$3A40` down and then copies the 48-byte picture at `$794F` once for
  every one of `$D6`, one character row lower each time); Robin's head at
  columns 6-7 of rows 22 and 23 (`draw_head_and_lives`, `$C67B`); the
  number of lives at columns 8-9 of the same two rows (`$C67B`); and the
  ordinary arrow indicator at columns 10-12 of all four rows
  (`draw_arrow_indicator`, `$C7C0`). A row of the bitmap is 320 bytes and
  a character cell 8, so 16 bytes from `$3BB0` fill columns 6 and 7 of
  row 22, and `$3BB0` plus `$140` is the same two cells one row lower.
  None of it is a sprite.
- `$C67B` draws the head and the number and sets the colours of both.
  The head is 16 bytes from `$797F` to `$3BB0` and 16 from `$798F` to
  `$3CF0`: a picture eight multicolour pixels across and sixteen lines
  down cut in two, the upper half at `$797F` and the lower at `$798F`.
  Its colour cells take `$A9` in the colour matrix (`$0776`, `$0777`,
  `$079E`, `$079F`) and 5 in colour RAM (`$DB76`, `$DB77`, `$DB9E`,
  `$DB9F`), which is light red, brown and green: the three colours the
  face is drawn in.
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
- `$F0D4` is the game's numeral table: ten two-byte pointers, entry *n*
  aimed at the 32-byte picture of the digit *n*, and four routines read
  it, each by a digit doubled (`$AFE6`, `$B026`, `$B075`, `$C6CE`).
  Entry 0 is `$F548`, and 1 to 9 are `$F448`, `$F468`, `$F488`,
  `$F4A8`, `$F4C8`, `$F4E8`, `$F508`, `$F528` and `$F568`, 32 bytes
  apart. A picture is eight multicolour pixels across and sixteen
  scanlines down, eight in each of the two character rows it is copied
  into; every digit is drawn on the eight scanlines that straddle the
  boundary between those rows, and the ones that need more take them
  from the row above or the row below. Read out of a play snapshot,
  `$F468` is a two, `$F488` a three, `$F4A8` a four and so on: the ten
  entries are the digits in order, drawn in the multicolour style of
  the rest of the screen rather than from a character set. *Live*: with
  `$5D` at three, `$3BC0` and `$3D00` held the 32 bytes at `$F488`, entry
  three, and the two cells painted a three; called by hand on the paused
  machine with `$5D` at two, the same two cells took entry two, `$F468`,
  and the screen showed a two where the three had been.
- Four places print a number with it: `$C6CA`-`$C702` the lives, at
  `$3BC0`/`$3D00`; `magic_arrow_draw` (`$AFE2`-`$B00C`) the magic arrows,
  `$D6` doubled, at `$2B10`/`$2C50`, which are rows 8 and 9 from column
  34; `counters_draw` (`$B00D`) the counter `$3E`, and `overall_draw`
  (`$B05C`) the counter `$3F`, each indexed from column 30 of its rows,
  11 and 12 from `$2EB0`/`$2FF0` and 14 and 15 from `$3270`/`$33B0`. Those
  last two split their number through `$4162`, which turns `$415E` into
  hundreds, tens and units by subtracting 100 and then 10 until nothing
  is left, and draw only the tens and the units, at columns 32-33 and
  34-35 (their loops start at Y = 1, `$B01F`, `$B06E`); both replace
  100 with 99 before the split (`$B012`-`$B017`, `$B061`-`$B066`), so
  neither field shows three digits.
- `$3E` is recounted by `area_percent` (`$CDB6`) before it is drawn: the
  bits set in the 20 bytes at `$1C70`, masked with the eight bytes at
  `$402E` and added up, then divided by eight and multiplied by five.
  `$3F`, drawn three rows lower, is rebuilt by `overall_score` (`$CDDF`)
  from it: `$3E` divided by four, added `$D6` + 1 times, so it is a
  quarter of `$3E` counted once per magic arrow held plus one. **The two
  numbers are the game-over panel's own fields**, which the panel's
  lettering names: `$3E` is drawn on the `AREA COVERED` line at row 11
  and `$3F` on the `OVERALL` line at row 14 (see "The game-over panel",
  below). *Live*: with 16 of the map's bits set and `$D6` at 2, `$3E`
  came out 10 and `$3F` 6, and the panel drew `10` and `06`.
- The number changes only when `$5D` does, and `$5D` has four sites:
  `$8E28` puts three there at the start of a game, `$9F99` takes one
  off when the energy `$F7` runs out, and `$C656` adds one back at a
  pickup, with `$C65E` taking it off again when the total reached ten.
  Nine is therefore the most that can ever be shown, and a pickup at
  nine redraws the same numeral.
- The head and the number are painted from three places:
  `status_strip_draw` (`$C668`), whose only call is `$8E6B` at the start
  of play, draws them and then the magic arrows, the arrow indicator and
  five further blocks (`$C705`, `$C7C0`, `$CA7B`, `$CB51`, `$CC48`);
  `$C660` redraws them after the pickup that adds a life; and `$9FD0`
  redraws them after a life is lost — but not after the last one,
  because `$9FCB` returns first when `$D3` is set and the game-over
  screen takes over from there.

## Sprite 0, and the top of the hood

- Robin's figure is two sprites 21 lines apart at the same x: `$D015` = 3
  enables 0 and 1, and in `work/play.vsf` both are at x `$B8`, with
  `$D001` = `$74` and `$D003` = `$89`, 21 lower. In that snapshot the
  window holds `robin_walk_10` (`$7DA5`), the standing picture: sprite 1,
  at `$0840`, carries all of him but the top of his hood, 21 rows, and
  sprite 0, at `$0800`, is zero but for its **last three rows**,
  `$0836`-`$083E`, which are the pointed top of his hood:

  ```
  row 18  00 05 00  .............#.#........
  row 19  00 15 40  ...........#.#.#.#......
  row 20  00 50 00  .........#.#............
  ```

  Sprite 0 sits 21 lines above sprite 1, so those three rows are the rows
  directly above sprite 1's own row 0, whose first bytes are
  `.......#.#..####`. The two cells draw one continuous figure. The other
  pictures of the bank at `$799F` start higher: the first non-zero byte of
  each lies 2 to 11 bytes in, which is in sprite 0's rows 11 to 14, so in
  those frames sprite 0 carries his head and hood and sprite 1 his body.
- Four routines write Robin's window:
  - `copy_walk_picture` (`$99E8`) copies **96 bytes** from the picture the
    bank at `$799F` names into `$0820`. The index is
    `Y = 2 * ($97EF[$93] + $92)`, and the pointer is read from `$799F + Y`
    and `$79A0 + Y` (`$99F3`-`$99FC`) and written into the copy's own
    operand at `$9A02`-`$9A03`; the loop at `$99FF`-`$9A0A` moves the
    bytes. Ninety-six bytes from `$0820` reach the end of the window, so
    the picture starts at byte 2 of sprite 0's row 10 and ends at the end
    of sprite 1, and the 32 bytes above it keep what was there.
  - The attack copy at `$9E17`-`$9E22` copies **128 bytes** to `$0800`: the
    whole two-sprite window at once, from the address `$9B90` has written
    into the instruction's own operand at `$9E1A`-`$9E1B` (chosen from the
    pointer tables at `$83E5` and `$8401`), and sets `$EA` = 1 behind it.
    So during a swing the top of sprite 0 is the attack picture's own
    first rows.
  - `new_game` (`$9A0D`) clears all 128 bytes at `$9A11`.
  - `dissolve_robin` (`$A00F`) rubs the bytes out when a life is lost,
    through `$0820,y` and `$0850,y`, and then zeroes them, `$0800,y`
    as well (`$A043`-`$A04B`).
- **The window is two sprites of 63 bytes, and byte 63 is never shown.**
  A sprite is 21 rows of three bytes, so `$0800`-`$083E` is sprite 0 and
  `$0840`-`$087E` sprite 1: **`$083F` and `$087F` are the two bytes of the
  window the video chip never displays.** That is why the 96 bytes at
  `$0820` cannot be read as 32 rows of their own: a picture's byte *k*
  lands at window byte 32 + *k*, so its first byte is the last of sprite
  0's row 10 and its byte 31 is the hidden `$083F`. The pictures
  are saved in the order the window shows them, and each copy puts its
  picture at a fixed place in the window: a walk picture at byte 32
  (`$0820`, `copy_walk_picture`), the Hermit's at byte 32 (`$1BFC`, in the
  buffer at `$1BDC`, `hermit_picture_build` at `$B9B0`), a character's
  104 bytes at byte 24, the start of sprite 0's row 8, after 24 zeros
  (`copy_character_picture`, `$B44A`), and the attack's whole window at
  byte 0. A page that draws any of them has to draw the window.

## Starting a play screen

The game's start at `$8E3E` runs two set-up routines once and then loops
over games, and one of those routines explains the table at `$1294`.

- `$8D72` (`play_video_setup`), once, sets the VIC for play after the
  vector set-up at `$8C81` — background and border 0, `$30` = `$FF`,
  `$D011` = `$3B`, `$D016` = `$18`, `$D018` = `$18` — then clears the
  bitmap (`$4190`) and fills the screen matrix and colour RAM.
- `$8D31` (`screen_setup`), once, runs eight steps: `clear_workspace`
  (`$4229`), `build_mirror_tables` (`$96A9`), `build_line_table`
  (`$426D`), `rebuild_screen_lists` (`$8DA2`), `mirror_walk_pictures`
  (`$42BD`), `build_row12_pointers` (`$439B`), `mirror_attack_pictures`
  (`$96FA`) and `build_wood_row_table` (`$92F1`).
- `$8DA2` (`rebuild_screen_lists`) walks the pictures from `$E000`, reads a
  list's count byte, writes the list's own address into the 41-word table at
  `$1294`, and steps `1 + 2 x count` bytes to the next list, until a byte
  reads `$FF` — the three at `$E9BD`. The table is built at start-up, which
  is why the hand-over image holds other bytes there.
- Then, round and round, `$8E44` calls `start_play` (`$8D4A`), the title
  menu (`$A8A0`, from which `play_game` at `$8E54` runs a game) and the
  end-of-run screen (`$AEFE`). `start_play` calls, in order,
  `clear_zero_page` (`$4215`), `clear_sprite_registers` (`$424B`),
  `sound_init` (`$8DD3`), `point_figure_sprites` (`$B0C3`),
  `seed_hedgehogs` (`$BC90`), `place_characters` (`$B48D`),
  `choose_special_screen` (`$BE36`), `arm_witch_screen` (`$C03B`),
  `shots_clear` (`$B8EC`), `reset_play_counters` (`$8E22`),
  `clear_area_map` (`$CD9A`), `seed_small_items` (`$C2E6`) and
  `seed_big_items` (`$C513`).
- `$8DD3` (`sound_init`) silences the SID — zero into each of the 29
  register addresses from `$D400` to `$D41C` — and then writes five
  registers, each once: `$D405` = `$09` and `$D40C` = `$0B` (voice 1's and
  voice 2's attack/decay), `$D418` = `$1F` (volume 15, with the low-pass
  filter bit, which filters nothing, since `$D417`, which routes voices to
  the filter, is only ever zeroed, by this routine's own loop), `$D409` =
  `$64` (voice 2's pulse width, low byte) and `$D402` = `$FF` (voice 1's
  pulse width, low byte). It then primes the player's own zero page
  (`$4A` = `$80`, `$4E` = `$20`, `$4F` = `$40`, `$50` = `$10`, `$51` = 1,
  and zero in `$47`-`$49`, `$4B`-`$4D`, `$52` and `$53`). The volume is the
  reason a player that runs the tune's driver without this set-up is
  silent: the driver writes `$D418` nowhere, and besides this routine's
  loop the image writes it only here, at `$8DE9`, and at `$094B` in the
  tape routine, which never runs.
- `$8E22` (`reset_play_counters`) puts `$A9` = 0, `$5D` = 3 (`$5D` is the
  lives), `$D7` = 0 and `$F7` = `$26`, then clears the eight bytes of the
  carried list at `$1C84`-`$1C8B`.

## The characters that walk a row

Four routines of the figures that walk Robin's row: the second
character's hit test and its fall, the Hermit's step, and the end of the
special figure's animation. All of these figures are sprites: each fills
a record at `$B0AB` and a 128-byte window that `place_figure_sprites`
copies into the sprite data ("Graphics"). Only the corpse a fall ends
in is painted into the bitmap.

- `$CE9C` (`character_b_hit_test`) is a test, not a draw. Once a pass of
  the play loop `character_b_column_test` (`$CE8B`, from `$8E9F`) calls it
  when the second character (the record at `$1BCC`-`$1BCE`) is on
  Robin's map column and `$FB` is zero. It reads the cell of the screen
  matrix row at `$05E0` (row 12) under the figure, its x `$1BCD` divided
  by four, less one when that is not zero, and a cell of `$A9` starts the
  fall at once (`$FB` = 1 at `$CEB0`). Otherwise it sets `$FB` = 1 at
  `$CED3` when the flying object's column `$AD` is that cell or one either
  side, its row `$E1` is `$0B` to `$0F` and it is in flight (`$DF`). It
  copies no picture.
- **The fall's last frame draws two pictures into the bitmap.** While
  `$FB` is not zero, `character_b_draw` jumps to `$CED6` (`$B710`), which
  for frames 1 to 6 takes the sprite's picture from the table at `$69D7`
  and raises `$FB` (`$CF08`). At 7 it goes to `$CF0D`, which copies the
  two 24-byte pictures `$F788` and `$F7A0` - the pair `draw_corpse`
  (`$BB1E`) paints for a slot character - into bitmap rows 12 and 13 at
  the figure's column (from `$2F00`, through `$B6`/`$B7`), paints the six
  cells they cover (`$0F` into colour RAM at `$D9E0` and `$DA08`, `$9A`
  into the matrix at `$05E0` and `$0608`), and, when `$FC` is set, clears
  it and puts two kind-4 bags of gold into the carried list through
  `carried_list_add` (`$CBF1`).
- `$B937` (`hermit_step`), once a pass of the play loop (`$8EA8`), steps
  the Hermit: `$1C8F` holds a three-bit frame with the direction in bit
  7, `$1C8E` his x across the screen and `$1C8D` his map column. Walking
  right he raises `$1C8E` to `$9F`, then moves to the next of sixteen
  columns at x 2, and turns when `$1C8D`/`$1C8E` match `$1C92`/`$1C93`;
  walking left he lowers it to zero, then moves a column back at x `$9C`,
  and turns at `$1C90`/`$1C91`. The new picture comes from
  `hermit_picture_build` (`$B9B0`), mirrored by `hermit_mirror` (`$B9DA`)
  when he walks left.
- `$BF5E` (`special_figure_done`) ends the special figure's animation:
  it resets the characters (`$B1F2`), moves the first two of the three
  slot characters (the records at `$1BB4` and `$1BB8`) to the map column
  in `$FD21` unless they are already in Robin's, the first at x 0 and the
  second at x `$9F`, sets `$EC` = `$30` and puts 0 in `$8CFE`, so the
  interrupt stops calling `play_tick`.
- `$BF9B` (`character_facing`) sets bit 0 of `$1BB6` or `$1BBA` from
  Robin's x `$75` against `$1BB5`/`$1BB9`, which is how those two
  characters turn towards him, and goes to `warp_place` (`$BFD4`) when
  either stands at his x.

## The picture banks the figures come from

The figures, the attack and the panel's lettering are drawn from banks of
fixed-size pictures, each named by a word table that the drawing code
indexes; no drawing routine knows what a picture shows.

| Bank | Where | Size | Named by | Read by |
|---|---|---|---|---|
| Robin's walk pictures | `$79E5`-`$7EC4`, `$8009`-`$83C8` (23) | 96 bytes | entries 0 to 9 and 20 to 33 of the 35-word bank at `$799F` (`figure_picture_bank`) | `copy_walk_picture` (`$99E8`), copied to `$0820` |
| Their mirrored copies | `$F900`-`$FD1F` (11) | 96 bytes | entries 10 to 19 and 34 of the bank at `$799F` | built at start-up by `mirror_walk_pictures` (`$42BD`); `copy_walk_picture`, copied to `$0820` |
| The attack's pictures | `$841D`-`$859C`, `$86D1`-`$88D0`, `$894D`-`$8BCC` (13) | 128 bytes | 14 words at `$83E5` (`attack_picture_table`) | the copy at `$9E17`, to `$0800`, while `$981B` is not 2 |
| Their mirrored copies | `$0A00`-`$0FFF` (12), `$FDE0`-`$FE5F` (1) | 128 bytes | 14 words at `$8401` (`attack_picture_table_left`) | built at start-up by `mirror_attack_pictures` (`$96FA`); the copy at `$9E17` while `$981B` is 2 |
| The attack's scripts | `$861D`-`$86D0`, `$88D1`-`$894C`, `$8BCD`-`$8C7C` (13) | 24 to 52 bytes | 14 words at `$83C9` (`attack_frame_table`) | `attack_script_pointer` (`$9B47`), unpacked into the 80 bytes at `$FD90` |
| The walking characters' pictures | `$69FD`-`$707C` (16) | 104 bytes | 12 words at `$69BD` (`character_picture_table`), 4 at `$69E5` (`character_walk_table_a`) | `copy_character_picture` (`$B44A`, the slot characters) and `$B754` (the second figure) for `$69BD`, `$B53B` (the first figure) for `$69E5`, each after 24 zero bytes |
| A character's fall | `$F7B8`-`$F8EF` (3) | 104 bytes | the six words from `$69D7`, two to a picture | `character_fall` (`$BADC`) and `$CED6`, through the copies at `$B44A` and `$B754` |
| The corpse | `$F788`-`$F7B7` (2) | 24 bytes | the instructions that copy it, `$BB42`/`$BB5B` and `$CF2E`/`$CF47` | painted into bitmap rows 12 and 13 |
| The Hermit's walk pictures | `$707D`-`$737C` (8) | 96 bytes | 8 words at `$69ED` (`hermit_picture_table`) | `hermit_picture_build` (`$B9B0`), copied to `$1BFC`, 32 bytes into the buffer at `$1BDC` |
| The hedgehog | `$755D`-`$75B4` (4) | 16 bytes, 24 apart | 4 words at `$7555` (`hedgehog_frame_table`) | `hedgehog_draw` (`$BCA8`), built into a 24-byte patch and XORed into the bitmap |
| The special screen's figure | `$75C7`-`$7846` (5) | 128 bytes | 5 words at `$75BD` (`bitmap_frame_table`) | read at `$BF33`; `bitmap_blit` (`$BE7B`) writes four rows of 32 bytes into the picture |
| The panel's glyphs | `$F108`-`$F787` (52) | 32 bytes | the 52 words from `$F0A0` (`letter_picture_table`): the letters, then the digits (the words at `$F0D4`, `numeral_table`), then sixteen more (the words at `$F0E8`) | `draw_row` (`$A86C`), `draw_key_name` (`$AE37`) and the key definition screen (`$AC51`, `$ACC4`); the digits also at `$C6CE`, `$AFE6`, `$B026` and `$B075` |

- **The special screen, run whole.** One of the eight map cells at `$BE20`
  (row, column pairs), picked by `random & 7` in `choose_special_screen`, is
  the special screen. Walking onto it with the sword drawn, held live on the
  page machine: `start_attack` refuses to start a swing there, and
  `draw_special_figure` (`$BE5D`) paints a crowned figure with
  `bitmap_blit` (matrix byte `$A4`, colour 7) that raises his arm through
  the five frames at `$75C7`. `special_figure_done` then stops the play tick
  (`$8CFE` = 0), sends two soldiers in from the screen's edges, and when one
  reaches Robin's x `character_facing` calls `warp_place`, which wipes the
  screen and puts him at row 6, column 11, the castle's blue rooms, about
  160 frames after he stepped on. His weapons, energy and lives are
  unchanged, and the next special screen is chosen. Zzap!64's review calls
  the figure the Sheriff of Nottingham; C64-Wiki calls him the King.
- **Robin's walk pictures and their bank.** The bank at `$799F` holds 35
  words, and `copy_walk_picture` (`$99E8`) picks one as
  `$97EF[$93] + $92` before doubling it, so the kind `$93` picks a run of
  pictures and the frame `$92` a picture within it. The five bases at
  `$97EF` are 0, 10, 20, 26 and 32: kind 0 is the ten pictures from
  `$79E5`, kind 1 their ten mirrored copies from `$F900`, kind 2 six
  pictures (`$7E05`, `$7E65`, then `$8009` to `$8129`), kind 3 the six
  from `$8189` to `$8369`, and kind 4 the last three entries, `$7DA5`
  twice and `$FCC0`, the mirrored copy of `$7DA5`. The kind comes from
  the stick's code through `$97DF` and the frames from the lists `$97BF`
  names (`$9898`-`$98E5`). Kind 4 is the standing figure: its frame list
  is the two bytes at `$981B`, which hold 1 or 2 for the side he last
  stepped to, so it draws `$7DA5` (entry 33) or `$FCC0` (entry 34), and
  entry 32 is never read. A picture is 96 bytes, which `$99F3`-`$9A0A`
  copies to `$0820`: the first 32 bytes of sprite 0's window are not part
  of it, so a walk picture carries the hood's tip and the whole body but
  not the empty rows above it. Those 32 bytes are written by the attack's
  128-byte copy (below), whose last picture in each of the three attacks
  has them zero, and cleared by the dissolve when a life is lost.
- **The mirrored copies are built at start-up.** `mirror_walk_pictures`
  (`$42BD`, called from `$8D3D`) writes each of the ten pictures from
  `$79E5`, and `$7DA5`, through the table at `$0300`, which reverses the
  order of a byte's four pixel pairs, and then swaps the outer bytes of
  every three-byte sprite row; the hand-over image holds only the fill
  `$33` at `$F900`-`$FD1F`. `mirror_attack_pictures` (`$96FA`, called
  from `$8D43`) does the same for the thirteen attack pictures, writing
  each where the table at `$8401` says: `$0A00` to `$0F80`, and `$FDE0`
  for the last. In `work/play.vsf` all 24 copies match their sources byte
  for byte under that transformation. The step right at `$993A` leaves 1
  in `$981B` and the step left at `$995A` leaves 2, and
  `choose_attack_picture` (`$9B90`) takes the pointer from `$8401` when
  that byte is 2, so a swing to the left is drawn from the mirrored
  copies.
- **The attack's pictures and scripts tile their stretch exactly.**
  Thirteen 128-byte pictures and thirteen scripts sit back to back from
  `$841D` to `$8C7C`, in three runs of pictures each followed by a run of
  scripts (four and four, four and four, five and five), and the two add
  up to the stretch: 13 × 128 + 480 bytes of scripts = 2,144 = `$8C7D` -
  `$841D`. A script is ten rows of the 80-byte buffer, and each row is
  either eight bytes copied as they stand or a single `$FF`, which leaves
  the row's eight bytes zero (`$9B62`-`$9B8D`). No copied row in the
  thirteen holds an `$FF`, and following the copy through each script
  ends it exactly where the next block begins. The last two words of each
  table name the same picture and the same script, which is why 14
  entries cover 13 of each.
- **The figures that walk.** Sixteen 104-byte pictures run from `$69FD` to
  `$707C` with no gaps: twelve behind the twelve words at `$69BD` and four
  behind the four at `$69E5`. The slot characters and the second figure
  pick from `$69BD` by the high nibble of their direction byte (`$1BAA,x`
  and `$1BCE`), which their step routines keep at 0 to 7 while the
  figure's x is stepped up (`and #$7F` at `$B33C` and `$B6C0`) and at 8 to
  11 while it is stepped down (`and #$3F`, `ora #$80` at `$B312` and
  `$B696`): eight pictures for one way and four for the other. The first
  figure picks from `$69E5` by (`$1D19` >> 4) & 3 (`$B512`-`$B529`).
  Between the two tables sit eight more words, `$69D5`-`$69E4`: `$F7B8`
  three times, `$F820` twice, `$F888` twice and `$F788`. The fall reads
  them from `$69D7` + 2 × (frame - 1) for frames 1 to 6 -
  `character_fall` (`$BADC`) with the frame from `$1D0B` + slot, `$CED6`
  with the frame from `$FB` - so a falling figure is drawn from `$F7B8`,
  `$F820` and `$F888`, two frames each: three more 104-byte pictures, from
  `$F7B8` to `$F8EF`. The words at `$69D5` and `$69E3` are never read;
  `$F788` is the corpse's upper strip, which the corpse code names itself.
  Each copy clears the 24 bytes in front of the picture in the figure's
  128-byte window and then copies the 104, so the two together fill the
  window exactly.
- **The Hermit, walking his row.** His eight 96-byte pictures at
  `$707D`-`$737C` sit directly before `character_slot_table` at `$737D`,
  and `hermit_picture_build` (`$B9B0`) chooses one by `$1C8F & 7`: the low
  three bits of that byte are the frame, and its bit 7 is the direction,
  which `hermit_step` (`$B937`) flips at the two ends of his walk.
  `$B9B0` writes 32 zero bytes at `$1BDC` and copies the picture after
  them, to `$1BFC`, and while he walks with x falling `hermit_mirror`
  (`$B9DA`) turns the buffer round. `hermit_draw` (`$BA21`) then copies
  the 128 bytes into the next figure window, so he is a sprite pair like
  the other characters, three bytes a row. His record's colour is `$01`,
  white (`$BA43`), with the multicolours every figure shares, `$D025` =
  `$09` (brown) and `$D026` = `$0A` (light red); the slot characters and
  the second figure are drawn in `$0F` (light grey, `$B419` and `$B723`)
  and the first figure in `$02` (red, `$B508`). White is the colour of
  the bearded man the longplay's capture shows.
- **The panel's own alphabet.** The words from `$F0A0` are one table of
  52 (`letter_picture_table`): entries 0 to 25 name the 26 letters,
  `$F108`-`$F447`; entries 26 to 35, the ten words at `$F0D4`
  (`numeral_table`), the digits, `$F448`-`$F587`, with 1 to 8 from
  `$F448`, 0 at `$F548` and 9 at `$F568`; and entries 36 to 51, the
  sixteen words at `$F0E8`, sixteen more pictures from `$F588` to `$F787`
  in shuffled order, the first of them blank. All 52 are 32 bytes, one
  after the other, and the game draws its lettering from them rather than
  from a character set.
  `draw_row` (`$A7D8`) picks one at `$A86C` by `2 * $1394[x]`, from the
  glyph numbers a row's descriptor carries; `draw_key_name` (`$AE32`)
  picks one at `$AE37` by `2 * $AD7A[x]` for the key just defined; and
  the key definition screen reads entry 36 at `$AC51` and `$ACC4` to mark
  the blank and clear it. Both drawing routines copy a picture as two
  16-byte halves, one character row apart, which is what fixes the size
  at 32 bytes. The digits are also read through `$F0D4` directly: by
  `$C6CE` for the lives count, and by `$AFE6`, `$B026` and `$B075`.
- **Five frames for the special screen's figure.** The five 128-byte
  frames at `$75C7`-`$7846` are not sprites: `special_figure_step`
  (`$BF0F`) takes a frame's address from `$75BD` at `$BF33`, and
  `bitmap_blit` (`$BE7B`) writes it as four rows of 32 bytes into the
  bitmap at `($02)`, stepping `$140` a row, so each is a block of 4 by 4
  cells. When `$F1` is set it first copies the frame to `$1000` and turns
  it round there through `mirror_frame` (`$C23E`).
- **Two code fragments sit among the pictures.** `$7EC5` (`fill_and_hang`)
  writes 256 zeroes through `($02)` eighty times over without ever moving
  the pointer, then clears the interrupt flag and jumps to itself; nothing
  calls it and no vector points at it. `$8C7D` is a jump to `$8E3E`, which
  the hand-over's `jmp $8C7D` at `$4000` reaches; `$8C80` is a lone `RTI`;
  and `start_interrupts` at `$8C81`, called from `$8D72`, writes `$8C80`
  to the NMI and RESET vectors and `$8CCC` to IRQ, puts `$01` in `$D01A`
  and `$2F` in both CIAs' interrupt control registers, clears bit 7 of
  `$D011`, sets `$D012` to `$C8` and leaves `$01` as `($01 & $FC) | 1`.
  In play `$FFFA`-`$FFFF` read exactly `$8C80`, `$8C80` and `$8CCC`,
  which is what says the routine ran.
- **The rest of the top of memory.** The sixteen bytes `$F8F0`-`$F8FF`
  (`$00`, fifteen `$11` and `$FE`) lie between the third fall picture and
  `$F900`, and no instruction reads them. `$FE60`-`$FFF9` is left from
  the loading, and nothing in the game reads or runs it: the tail of an
  interrupt routine and its set-up; at `$FF00`-`$FF7F` a copy of the
  image's own start-up as `$0800`-`$087F` hold it at the hand-over, which
  differs only in the line's link at `$FF01` (the BASIC line SYS 2061,
  its digits in PETSCII, and a copier); and from `$FF80` a LOAD routine.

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
- Fire (line 5, `$33` = 16) starts an attack. A swing is an animation, not
  a projectile: no sprite register changes during it (the enable stays
  `$03`, the pointers `$20`-`$27`, the positions as they were), and the
  figure is redrawn by rewriting its own sprite data, the 128 bytes the
  copy at `$9E17` writes to `$0800`-`$087F`. The bow's attack ends by
  launching the one projectile, his flying object (below). The chain is
  `$9878` (`LDA $2F`, `AND #$10`), which jumps to `start_attack`
  (`$9AC0`): refuse while `$75` is outside `$08`-`$8B` or Robin is on the
  special screen `$FD20`/`$FD21` names, snap `$75` with `AND #$FC` and
  `$76` with `AND #$F8`/`ORA #$06`, call `$9A89`, `$9E29` and `$9E91`,
  clear the 80 bytes at `$FD90`-`$FDDF`, choose the attack (`$9B23`), then
  set `$A8` (busy), `$E5` = 1 and the sound `$5A` = `$E5`.
- Which attack it is comes from `$A9` and `$D7`: `$A9` bit 1 with `$D7` not
  zero spends one of `$D7` (`DEC $D7`), sets `$AA = 0` and calls `$C7C0`,
  which redraws the count's own indicator in the bitmap ("The carried
  weapon and its count", below); otherwise `$A9` bit 0 gives
  `$AA = 8` and its absence `$AA = 4`. `$AA` then patches the stepper it runs
  at `$9CF0` from the table at `$9AB8`, at `$9AB8 + 2 * (($AA >> 2) & 3)`:
  `$AA` = 0 gives `$9CF2`, `$AA` = 4 gives `$9D44` and `$AA` = 8 gives
  `$9EDB`. The table holds four words and three of them are used.
- The three steppers (`attack_with_bow` `$9CF2`, `swing_stepper` `$9D44`,
  `sword_stepper` `$9EDB`) step the animation alike, once a frame through
  `run_attack` (`$9CEF`): `$E5` counts down, and at zero it goes back to 6
  and the step erases the last frame through `$9DBF`, chooses the picture
  table (`$9B90`), unpacks the next script (`$9B47`), turns it round
  through `$9D88` unless `$981B` is 1, draws it through `$9DBF` again and
  does `INC $AA`. The bow runs `$AA` from 0 to 3, the unarmed swing from 4
  to 7 and the sword from 8 to 13. When `$AA` reaches 4, 8 or `$0E` the
  stepper holds for `$E6` = 6 frames, then erases the last frame, puts the
  block's cells back (`$9EB6`) and clears `$A8`; the bow's then launches
  its flying object. `$9B47` takes the script from the 14-word table at
  `$83C9`, indexed by `$AA & $0F`, whose pointers land on the scripts
  among the attack's pictures ("The picture banks the figures come from").
- The redraw is a XOR, not a copy: `$9DBF` takes 16 bytes a row from
  `($B6)` = `$FD90` and `EOR`s them into the bitmap at `($B4)` = `($AE)`,
  five rows, stepping 16 bytes in the source and `$140`, one character
  row, in the bitmap. After the fifth row the same routine stamps the
  block's cells (below) and copies the 128-byte picture to `$0800`, so the
  attack draws into the play picture as well as into its own sprite data.
- `$9B90` patches where the figure's sprite is copied from: `$AA` doubled
  indexes the pointer tables at `$83E5` and `$8401` (`$981B` = 2 choosing
  the second, the mirrored copies), and the chosen pointer is written into
  the operand of the copy at `$9E19`, `$9E1A`-`$9E1B`, which takes 128
  bytes from there to `$0800`.
- `mirror_strike_picture` (`$9D88`) turns the 80 bytes at `$FD90`-`$FDDF`
  round when Robin faces left: each byte is replaced by its entry in the
  table at `$0300` (`LDA $0300,X`), which reverses the order of its four
  pixel pairs, and then the two eight-byte halves of each 16-byte row are
  swapped through the store at `$9DA9`. The buffer holds bitmap bytes,
  five rows of two cells, eight bytes to a cell, which `$9DBF` XORs into
  the picture.
- The melee path has no hit test of its own: it reads no character's position
  and never the VIC's collision registers. It kills by painting the ten
  video-matrix cells of its block with `$A9`, which the character tests at
  `$BA90` and `$CE9C` read ("That is the kill", below).
- Held live at the opening state (`$A9` = 0, `$D7` = 0), fire takes `$AA` from
  `5` to `8`, `$A8` `1` to `0`, and `$E5` through `1`, `2`, `6`: the
  unarmed swing of `swing_stepper`, `$AA` = 4 to 7 drawn and the hold at
  8, which is the swing a player sees with no weapon. Nothing leaves the
  figure.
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

- See "What hurts Robin", below, for the two tests that take energy, the
  four cells the first reads and the sprite collisions the game does not
  have.

## What hurts Robin

- Every hit costs the life's energy before it costs a life. `$F7` holds the
  energy and reads `$26` (38) at the start of a life (`$8E30`, and again at
  `$9FAF` after a life goes). `$9F80`-`$9F8B` takes five off it and stops at
  zero; `$8EE9`-`$8EF3` turns an empty `$F7` into a lost life, which takes
  one off `$5D` at `$9F99`, and the game over ending follows when `$5D`
  reaches zero (`$9F9D`-`$9FA5`). A pickup adds a life back up to nine
  (`$C656`-`$C65E`), and a new game sets three (`$8E28`).
- **A lost life leaves Robin where he stood.** `lose_life` at `$9F8E`,
  called once from `$8EF3`, zeroes the energy, redraws the bar, sets the
  sound `$5A` to `$ED`, and takes one off the lives `$5D` - at zero it sets
  `$D3` = 1 with `$D4` = 0 for the game over. Either way it then clears
  `$B8` and `$D5`, puts the energy back to `$26`, ends a swing still
  running (`attack_end`, `$A074`), clears to 0 the colour cells of row 12
  whose low nibble is 1 (`clear_shot_colours`, `$A05E`), eats Robin's two
  sprites away with random masks and then clears all 128 bytes of them
  (`dissolve_robin`, `$A00F`), and blanks the screen through `witch_blank`
  with `$60` written over the `NOP` at `$C1B0`, so that it returns before
  the random warp at `$C1B1`. After it, a game that is over returns at
  `$9FCF` and leaves the screen blank; a game that goes on redraws the
  panel and calls `warp_draw`. Nothing on that path writes `$87`, `$88`,
  `$75` or `$76`, so `warp_draw` redraws the screen he is still on, with
  him where he stood. `work/lose_life.py` shows it: at the safe
  snapshot, two energy-empty pokes took the lives from 2 to 1 to 0 while
  screen (1, 16) and position (80, 66) never changed, the energy came back
  to `$26` each time, and the second left `$D3` = 1, `$D4` = 0 with `$B8`
  cleared, so the play loop had stopped. Each loss spends about three
  seconds in the blank before the redraw.
- **Eleven instructions write the energy, and two of them take anything
  off it.** `$9F80`-`$9F8B` charges five and clamps at zero, and
  `hedgehog_hit_test` takes one at `$BBC1` and clamps at `$BBC9`. The rest
  set it: to `$26` at a new game (`$8E30`), after a lost life (`$9FAF`) and
  at one of the Witch's tiers (`witch_tier_energy`, `$C0AE`); to zero in
  `lose_life` (`$9F90`, when it is zero already) and in `draw_energy_bar`
  when it reads negative (`$CC8F`); and up by one in `hermit_heal`, with
  its cap (`$CE7E`, `$CE88`). `$9F80` is reached only from the six `beq`s
  of the cell test at `$9F46`-`$9F7D`, which `play_tick` runs every frame
  from `$9863`. `$BBC1` is reached only through the hedgehog's own test at
  `$BB98`-`$BBCF`, run every pass of the play loop from `$8ECF` ("The
  hedgehog that walks the row").
- The test names four cells. It builds a pointer from his row (`$76` >> 3
  indexes the 25-word table at `$976D`, the colour-RAM address of each
  character row) plus `$79`, plus his x `$8C` divided by four, then reads
  `+0`, `+$28`, `+$50` and `+$51`: the cell he stands in, the one below
  it, and two on the row under that. `+$28` and `+$50` are each tested
  twice, which changes nothing.
- A cell hurts when its low nibble reads `1` (`$9F48`-`$9F4C`, repeated for
  each cell). Nothing else about it matters, and no other thing in the game
  is consulted.
- Four sprites are switched on at play, not two. Robin is sprites 0 and
  1, and each of the three figure records at `$B0AB` that is in use is a
  pair of its own: `place_figure_sprites` (`$B0DD`) sets `$D015` to 3, and
  then `$B0EE` copies 128 bytes from `$1934` into `$0880` and ORs `$0C`
  into `$D015`, `$B136` copies `$19B4` into `$0900` and ORs `$30`, and
  `$B17E` copies `$1A34` into `$0980` and ORs `$C0`, so the pairs are 2/3,
  4/5 and 6/7, each two sprites 21 rows apart at one x, as Robin's pair
  is. `rebuild_figures` (`$B1CA`) fills the records in turn with the
  figures standing on his screen: the first and second figure of the
  pair, the Hermit, then the slot characters. Held live for six seconds at
  `work/play-forest.vsf`, `$D015` read `$0F` in 236 samples and `$03` in
  29 - the first pair at x 6 to 14, y 120 and 141, with `$D01C` `$FF` -
  and `$00` in 128, which is a screen being drawn.
- The things painted into the bitmap instead of drawn as sprites are the
  soldiers' shots ("The soldiers' arrows"), a corpse, the hedgehog, his
  flying object, the special screen's figure and the swing's own block. A
  character is a sprite pair, and nothing compares its sprite with his
  ("There is no sprite collision in the game", below).
- **There is no sprite collision in the game.** `$D01E` and `$D01F`, the
  video chip's two collision registers, are never read. No code compares a
  character's place on the screen with Robin's: the death tests at `$BA90`
  and `$CE9C` read the cell a character stands on and compare its column
  with his flying object's, and what they set is the character's counter,
  never his energy (below). Besides `clear_sprite_registers` (`$424B`),
  which zeroes `$D000`-`$D010`, the only writes to the sprite position
  registers are his own pair's (`$9A58`-`$9A61`, `$9AA3`-`$9AB4`) and the
  three figure pairs' at `$B106`-`$B115`, `$B14E`-`$B15D` and
  `$B199`-`$B1A8`. A character's sprite therefore cannot hurt him by
  touching his sprite, whatever it is drawn as: what hurts is the cell.
- The figures' own drawing routines write no colour RAM: they fill sprite
  records and windows. What a dead character leaves does: the corpse gives
  its six cells colour `$0F` and screen byte `$9A` (`$BB6B`-`$BB90`,
  `$CF57`-`$CF7C`), and its low nibble is not the `1` the test looks for.
  So a character crossing his column is not what takes the five.
- **A soldier's shot writes that `1`.** The shot is one bitmap byte
  exclusive-ORed on and off ("The soldiers' arrows", below), and the cell
  it occupies has its colour set to `1` while it is there and put back to
  what it was when it moves on. A shot crossing his cell is therefore the
  other thing that takes five of the energy, by the same colour test as a
  painted hazard; shots fly in row 12, which is among the cells the test
  reads only while `$76` >> 3 is 7, 8 or 9. The static `1` cells of the
  play snapshots are still pictures (`%11` pixels in 45 of 63 cells), so
  both routes exist: a hazard drawn into a screen, and a shot passing
  over.
- **The death counter, and its two triggers.** `hit_test_characters`
  (`$BA70`-`$BA8F`) walks the character slots — `x` = `$0C`, `$10` and
  `$14`, so their four-byte records start at `$1BB4`, `$1BB8` and `$1BBC`
  — and calls `hit_test_character` (`$BA90`) for a slot whose `$1BA8,x`
  low nibble equals `$87`, the map column Robin is in, and whose counter
  is still zero. `$BA90` sets that slot's counter at `$1D0B + (x >> 2)` —
  `$1D0E` to `$1D10` for the three — to 1, with the sound `$5A` = `$85`,
  on either of two conditions:
  - the cell at the character's own column in the path's row reads `$A9`:
    `$05E0,y`, where y is `$1BA9,x` shifted down two, less one when that
    is not zero. `$05E0` is row 12 of the video matrix at `$0400`, the
    same cells the bitmap holds at `$2F00`; in this multicolour bitmap
    mode a matrix byte is two of its cell's colours (the high nibble for
    `%01` pixels, the low for `%10`), and `$A9` is light red and brown.
  - a **flying object of Robin's** is within one column of the character:
    `$AD`, that object's column, from y - 1 to y + 1, with `$E1` — the row
    the object flies along — from `$0B` to `$0F` and `$DF` not zero.

  That counter is the character's death, and it does three things:
  - `$B2E3` reads it before the walk update and jumps past the whole
    move, so a struck character **stops** where it stood;
  - `draw_character` (`$B3F4`) sends the slot to `character_fall`
    (`$BADC`) instead of drawing the walking frame, and `$BADC` steps the
    counter and draws the next picture of the fall from the words at
    `$69D7` — `$F7B8`, `$F820` and `$F888`, 104-byte pictures, two frames
    each — so it **falls over**;
  - at 7, `draw_corpse` (`$BB1E`-`$BB90`) paints the two 24-byte strips at
    `$F788` (upper row) and `$F7A0` (lower row) at the dead character's
    column in rows 12 and 13 and gives their six cells `$9A` with colour
    RAM `$0F`: the **corpse**, twelve multicolour pixels wide and about
    ten scanlines tall, in brown, pink and light grey.
  It is neither a sprite nor a record but pixels in the bitmap, so it
  stays until the screen is drawn again — which is what Robin leaving the
  screen does. Once a slot's counter stands at 7 the corpse is repainted
  every pass of the play loop, `$BADC` branching straight to `$BB1E`: 519
  runs of both in 40 s of one drive, so a count of those two measures a
  corpse on the screen, not a number of kills.
- **`$DF` is a flying object, not "an attack".** `$9BF9` and `$9C4C` raise
  it when one is launched, and `play_tick` gives it priority over the
  swing (`$9866`); `step_object_right` (`$9C06`) and `step_object_left`
  (`$9BB7`), through `run_object` (`$9CE3`), then step it one cell a
  frame, exclusive-ORing an eight-byte picture into the cell's bitmap
  bytes at `($AB)` and out again and colouring the cell `$0C` while it is
  there, while `$AD` counts the columns crossed and `$E2` picks the
  direction. The left stepper does nothing while `$75` is below `$0A`,
  and the right one while it is `$88` or more. `$AD` reaching `$28` (40)
  to the right, or going below zero to the left, clears `$DF` and the
  object is gone.
- **Where that object comes from.** The flight is the last act of the
  `$AA` = 0 attack — the one `$A9` bit 1 with `$D7` count left chooses —
  whose stepper at `$9CF2`, after its hold, clears `$A8` and calls
  `launch_object_right` (`$9C34`) when `$981B` is 1 and
  `launch_object_left` (`$9BE3`) otherwise. `$9BE3` starts the object
  three columns left of `$75` >> 2 and refuses below column 0; `$9C34`
  starts it four to the right and refuses at 40 or more. Both give it the
  row `$E1` = (`$76` >> 3) + 3, raise `$DF` and set `$E2` (0 left, 1
  right); `aim_object` (`$9C90`) turns `$E1` into addresses through the
  two 25-word tables at `$982D` — the bitmap address of the row, `$2000`
  + row × 320 — and `$976D` — the colour-RAM address of the row, `$D800`
  + row × 40 — and puts the start column in `$AD`. So `$E1` is a
  **character row**, not a direction: the object flies along row `$E1`.
- **A launched object, held live.** With `$A9` = 2 and `$D7` = 5 poked
  in, fire runs `$AA` through 1, 2, 3 and 4 and then launches: `$DF` = 1,
  `$E2` = 1 (the rightward stepper), `$E1` = 9, `$AD` counting 24 to 40
  as the cell pointer walks `$2C00`, `$2C08`, `$2C10` … and `$DF` back to
  zero at column 40. `$2C00` is `$2B40` — bitmap row 9, the address the
  table at `$982D` gives for index 9 — plus 24 × 8. With `$76` = `$30`,
  `$E1` = 9, outside the death test's window of `$0B` to `$0F`. The window
  is the rows around the path's row 12: an object counts against a
  character only when it flies along rows 11 to 15, which is `$76` >> 3
  from 8 to 12; an arrow loosed from a row much higher or lower flies
  past them.
- **Robin's arrows are not the soldiers' arrows.** A shot of the
  soldiers' is one byte of the play row turned on and off through the
  `$1BD0` records ("The soldiers' arrows", below); his own flying object
  is none of those bytes — it is a whole cell exclusive-ORed in, stepped
  by `$9C06`/`$9BB7` and ended by a column count in `$AD`. The two
  mechanisms only share the screen they cross.
- **A staff blow takes the first branch, by painting the cell it strikes.**
  Every strike works on one 2-cell by 5-row block and writes three things
  there.
  - `$9DBF` exclusive-ORs sixteen bytes a row from the 80-byte buffer at
    `$FD90` into the bitmap at `($AE)`, stepping a bitmap row (`$140`)
    between rows and sixteen bytes in the buffer.
  - After the fifth row it goes on at `$9DFE`, which writes colour `$05`
    into the block's ten colour cells and `$A9` into its ten video-matrix
    cells. The matrix pointer `$B2` is the colour pointer `$B0` less
    `$D400` (`$9E85`-`$9E90`), so the two are the same cells seen through
    the two memories.
  - `$9E91` saves those ten matrix cells at `$1B94`-`$1B9D` and the ten
    colour cells at `$1B9E`-`$1BA7` before the swing, and `$9EB6` puts
    them back at its end, so the mark is temporary.
  - `$9E29` sets the block's origin from `$76` and `$75`: the base row is
    (`$76` >> 3) + 1, and the first column is (`$75` - 8) >> 2, plus five
    when he faces right (`$981B` not 2). Held live at column 20 with
    `$76` = `$36`, the block lands on columns 23 and 24 of screen rows 7
    to 11 (`$052F` upward), and 1.2 s later those cells are
    byte-identical to before.
- **That is the kill.** `$BA90`'s first branch, and `$CE9C`'s for the
  second figure, reads the cell a character stands on and finds `$A9`
  while the strike has it stamped, and the swing therefore kills the
  character in the block. Held end to end: a character placed in the
  strike's columns with `$76` = `$3E` died to one swing — branch 1 ran
  once, the counter went to 1 and the fall carried it to 7, and the
  corpse's `$9A` cell appeared at row 12 beside the `$A9` the strike had
  just written. The same swing with `$76` = `$36` killed nothing, and
  `$76` = `$46` killed again.
- **So the reach depends on his row.** The block covers character rows
  (`$76` >> 3) + 1 to (`$76` >> 3) + 5, and the death test reads row 12,
  the row `$05E0` names. A swing reaches a character there only when
  `$76` >> 3 is 7 to 11, `$76` from 56 to 95, and only in the block's two
  columns. The two play snapshots in `work/` sit on either side of that
  line: `play-forest.vsf` has `$76` = `$42` = 66, a block of rows 9 to 13,
  which reaches row 12, and `play-safe2.vsf` has `$30` = 48, a block of
  rows 7 to 11, which does not. A drive of minutes of swinging from the
  second spot connected nothing, however close the character, and `$76`
  is worth reading before calling a swing a miss.
- **A staff swing starts no flying object.** Only `attack_with_bow`
  calls a launch; `swing_stepper` and `sword_stepper` never do. Three
  swings with a character in Robin's own map column one to three cells
  away, `$BA90` running on it all the while, left `$DF` at zero. Branch 2
  of the death test belongs to the arrow.
- Any `$A9` in the path row's matrix cells kills a character that stands
  on it the same way, whatever wrote it. Whether a screen's own drawing
  ever puts `$A9` in row 12 is not established.

## The hedgehog that walks the row

- **One record a map row, twenty of them, at `$1B44`.** Two bytes each:
  `$1B44` + 2 row is the hedgehog's x, 0 to `$8F`, and `$1B45` + 2 row
  packs `$80` in bit 7, a two-bit phase in bits 4 and 5, and the map
  column in bits 0 to 3. `seed_hedgehogs` (`$BC90`) sets every record to x
  0 and a random column with bit 7 set, and nothing reads bit 7: the
  record holds no direction. That is the table `$BB98` reads, and the
  reason `$1B45`'s low nibble can be matched against Robin's column
  `$87`.
- **A step a pass, on Robin's row only.** `hedgehog_step` (`$BBD0`) runs
  once a pass of the play loop, from `$8ED8`, and calls `$BBF2`, which
  loads the record of row `$88` into `$A3` (the x) and `$A2`, notes in
  `$A4` whether it stands in Robin's column, and goes on to `$BC56`: x up
  one, and at `$90` back to 0 in the next column. `$BC82` writes the
  record back, through the index `$BC0C` patches into it. The step down at
  `$BC12` (`hedgehog_step_dec`) is never called, so a hedgehog walks one
  way only. Two flags carry the news when it changes column: `$D9` when
  it was in Robin's column, which asks only for an erasure, and `$D8` when
  it was not, which asks for a paint.
- **Held live.** From `play-forest.vsf`, twelve seconds of walking with
  the fire button held: the row `$88` record moved (row 16, x 86, `$A2` =
  `$87`) and the other nineteen stood at x = 0 with `$80` + their column,
  which is what the load left them. `$A3`/`$A2` are the working copy of
  the pair.
- **It draws into the bitmap, three cells wide.** `hedgehog_draw`
  (`$BCA8`) builds two pointers: `$A0`/`$A1` = `$05E0` + (x >> 2), the
  three video-matrix cells of the play row, and `$9E`/`$9F` = `$2F00` + 8
  x (x >> 2), the same three cells in the bitmap, which is where the
  pixels go. The display is bitmap mode (`$D011` = `$3B`, `$D018` = `$19`:
  video matrix `$0400`, bitmap `$2000`), so `$2F00`, 3,840 bytes (twelve
  rows of 320) into the bitmap, is its character row 12 — the row a
  corpse is painted in and the row the death test reads. It takes the
  bitmap address from `$1AF4`, a table of 40 words, `$2F00` + 8 x column,
  that `build_row12_pointers` (`$439B`) builds at start-up, so no multiply
  is needed; the hedgehog's x reaches column 35 of it.
- **The picture is a 24-byte patch in three columns of eight rows.**
  `$7555` names four 16-byte frames at `$755D`, `$7575`, `$758D` and
  `$75A5`, 24 bytes apart, chosen by the phase bits of `$A2`. `$BCA8`
  copies the frame into the first 16 bytes of the patch at `$1AB4` and
  clears the last eight, so the frame fills two of the three columns and
  the third starts zeroed; `hedgehog_frame_shift` (`$BD6B`) shifts each of
  the patch's eight rows two bits right across its three bytes, one
  multicolour pixel, and `$BCF6`-`$BD01` runs that (x and 3) times, which
  is the sub-cell offset.
- **It paints with `EOR` and puts the scenery back.** `$BD09`-`$BD21`
  erases the last position — the saved patch XORed out of the bitmap at
  `$9A`, then the three cells put back from `$1CCE` — and falls straight
  through into `$BD23`, which paints the new one: the patch XORed in at
  `$9E`, the three video-matrix bytes it covers saved to `$1CCE`, `$89`
  written over them, and the patch kept at `$1AD4` for the next erase.
  The two flags decide which halves run: `$BCA8` returns before erasing
  when `$D8` is set, so a caller that paints comes after it, and `$BD23`
  returns at once when `$D9` is set or the record's column is not
  Robin's, so a hedgehog leaving his column is erased and not repainted.
  That save and restore is why the change to the scenery is temporary,
  and why nothing needs a redraw to recover.
- **Its test takes one point, not five.** `$BB98`-`$BBCF` returns unless
  three things hold for the record of his row: its low nibble equals
  Robin's column `$87`; his x `$75` lies from the record's x less eleven
  to the record's x plus twelve; and his row `$76` lies in `$35` to `$4A`.
  Then `DEC $F7`, clamped at zero by `$BBC5`-`$BBC9`, and `$5A` = `$0F`.
  Run once a pass of the play loop, so the point repeats while he stays
  in the window.
- **The shape is a hedgehog, read from the listing's own bytes.** The
  four 16-byte frames at `$755D` laid out as two cells of eight rows are a
  round animal with a spiny back, a snout at the front and four short
  legs, the same animal in four phases of a walk: the hedgehog, eight
  rows high and two cells wide, the smallest figure in the game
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
  The Lemon64 text is quoted from the Wayback Machine's copy of 26 April
  2026
  (`web.archive.org/web/20260426060912/https://www.lemon64.com/review/robin-of-the-wood/1449`),
  and Zzap!64's from everygamegoing.com, which carries the review page
  (`everygamegoing.com/larticle/Robin-Of-The-Wood-000/27896`).
- **C64-Wiki's advice agrees on the mechanism.** "The soldiers always walk
  in the middle of the path on the same height, same as the hedgehog. So
  Robin should always walk a bit higher to avoid getting caught." The
  wiki also states the damage in the game's own terms: "Hedgehog - they
  can subtract life points when you walk over them", against "Soldiers -
  They are everywhere in the forest and shoot." The code says the same:
  the shot costs five points through the cell it marks, the hedgehog one
  a pass through `$BB98`.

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
  `$D6` counts, capped at three (`$CCFE`-`$CD2A`), and what the win at
  `$8F2C` asks for, with Robin at map row 7, column 9. "You must give him
  3 bags of gold for each weapon so that he may redistribute to the poor
  of the parish the tithes stolen from the holy church by the evil Bishop
  of Peterborough": that is the three sacks `spend_three_gold` (`$CD37`)
  takes, and the reason the gold bags are the currency.
- **The hermit.** "There dwells in the greenwood an ancient hermit, who
  though thou be near death can cure thee of all ails. But be warned that
  this saintly man will allow no weapons near his home." He is the figure
  the notes have called the Druid, which is C64-Wiki's name for him; the
  documentation calls him a hermit and gives him a home to stand at, with
  no weapons near it. The cure is `hermit_heal` at `$CE64`, called every
  pass from `$8ECC`: Robin's row `$88` and column `$87` must equal the
  hut's, held at `$22` and `$23`; the low nibble of the Hermit's column
  byte `$1C8D` must be Robin's column too; and `hermit_box_test` at
  `$CE39` must return the carry set, which needs `$76` below `$2D` and
  `$75` inside a window 40 wide that it patches into its own operands from
  the low three bits of the hut's first cell, `$937E`. Then `INC $F7`,
  capped at `$26`, a full 38 points of energy, and that is the only
  `INC $F7` in the image. Nothing in it looks at the weapons Robin
  carries.
- **The witches.** "There are witches about at this time of the year ...
  If you should meet one it would be well if you could pay tribute to her
  ... many kinds of woodland plant which they often seek and are always
  glad of." That is what `take_flowers` takes, and why it leaves the gold
  bags alone.
- **The Bishop.** "the evil Bishop of Peterborough", whose tithes the gold
  is. The documentation gives him no guard; the guard is C64-Wiki's
  account, and the pair `place_characters` arms is read in "The second
  character, and the others".
- **What it does not have.** No king by name: its only royal is Prince
  John as Regent. The figure the code draws on the special screen wears a
  crown, and C64-Wiki calls him the King ("The special screen, run whole").
  Nor a father: the silver arrow is the Sheriff's because he holds it, not
  by inheritance.
- **The controls it lists**, which the machine agrees with: keys defined by
  pressing 2, "the joystick in port 2", start with 4, left and right to
  move, up and down to run, fire to ready the blow and fire plus a
  direction to stab, and RETURN to pause. See "Controls" for the read and
  the live test.

## The second character, and the others

- **Two characters go together, ten pixels apart.** `place_characters`
  at `$B48D` arms both records at once from one placing, and both are
  stepped every pass of the play loop (`$8E96` calls `character_a_step`,
  `$B561`, for the first, `$8E99` calls `character_b_step`, `$B667`, for
  the second). What it does:
  - the row, `$1D17`: `random` (`$4003`) masked to `$0F` gives v, which
    `$B492` writes into the operand of the `adc` at `$B498`, and the low
    two bits of the same byte are added to it (`$B495`-`$B49A`), so the
    row is `(v & 3) + v` - 0, 2, 4, 6, 8, 10, 12, 14, 16 or 18, always
    even and anywhere in the wood.
  - the row's own word in `character_slot_table` at `$737D` (20 words,
    one a row, read at `$B49F`; rows 18 and 19 share the lists of rows 16
    and 17) names six four-byte records, and it is the same table the
    characters spawn from (`$B260`): a character always stands where a
    character could have. A second `random` masked to `$0F` indexes the
    16-byte table at `$B208`, which cycles the values 0 to 5
    (`$B4A9`-`$B4B2`), and that is the record's number, kept in `$1D1A`
    with bit 7 set, the direction: x falling.
  - bytes 2 and 3 of that record, one end of the walk it describes, land
    in `$1D19` and `$1D18`: a column in the low nibble of `$1D19`, a
    picture number in its high nibble, and `$1D18` an x in pixels
    (`$B4B5`-`$B4C5`).
  - `$1BCC` is given the same column byte, `$1BCD` the x **minus ten**
    (`$B4C8`-`$B4CB`) and `$1BCE` is cleared, and `$FC` is set to 1 while
    `$FB` is cleared (`$B4D6`-`$B4E1`). So the two figures stand 10 pixels
    apart on one row, in one column, and the pair is what the wood shows.
  - the pair is placed again only once the second figure has been struck.
    When the first figure's x runs off a screen edge (160 at `$B56E`,
    below 0 at `$B5B4`) it moves on to the next column, unless `$FB` is 7,
    when `$B578` or `$B5BE` calls `place_characters`; and at either end of
    its walk (`$B5DF`-`$B621`) it turns round, unless `$FB` is not zero,
    when `$B615` places the pair again. A game's start places it first
    (`$8D59`).
- **The first figure** (the record at `$1D17`-`$1D1A`). `character_a_draw`
  (`$B4E4`) puts it in a figure record as kind 2 at x `$1D18`, in colour
  `$02` (red), only when `$1D17` is Robin's row and `$1D19`'s low nibble
  his column; on his row in another column it draws the second figure
  alone, and off his row neither. Its picture comes through the word table
  at `$69E5`, indexed by (`$1D19` >> 4) & 3 (`$B512`-`$B529`), a nibble
  its step turns from 0 to 3 (`$B597`-`$B5A8`), and `character_mirror`
  (`$B622`) turns the picture round while bit 7 of `$1D1A` is set. Nothing
  tests it for a hit: `$1D17` and `$1D18` are read only by the placing,
  its own step and draw, and the second figure's turn test, which reads
  the row, so this half of the pair cannot be killed at all.
- **The second figure** (the record at `$1BCC`-`$1BCE`). `$B667` steps
  `$1BCD` a pixel a pass along the row while `$FB` is zero,
  `character_b_turn` (`$B6C9`) turns it at the ends of the first figure's
  record, and `character_b_draw` (`$B704`) draws it as kind 1, in colour
  `$0F` (light grey), with x from `$1BCD` and the picture the word table
  at `$69BD` names, indexed by `$1BCE`'s high nibble (`$B730`-`$B742`):
  the same twelve pictures the slot characters are drawn from. Its column
  match is `$1BCC` against `$87`. This is the half that can be killed:
  `character_b_column_test` (`$CE8B`, every pass from `$8E9F`) calls
  `$CE9C` when `$1BCC`'s low nibble is Robin's column and `$FB` is zero,
  and `$CE9C` sets `$FB` to 1 on the two conditions `$BA90` tests for a
  slot character - a cell of `$A9` under it, or his flying object at its
  column on rows `$0B` to `$0F`. `$FB` then sends the draw to the fall
  pictures from `$69D7` through `$CED6` (`$B70C`-`$B710`), and at 7 to
  the corpse.
- **The pictures are 3 bytes a row.** `$69BD` names twelve blocks of `$68`
  bytes, `$69FD` to `$6E75`, and `$69E5` four more, `$6EDD` to `$7015`; the
  eight words at `$69D5` between the two tables are `$F7B8` three times,
  `$F820` twice, `$F888` twice and `$F788`, the fall pictures and the
  corpse's upper strip. A block read 8 bytes a row is noise; read 3 bytes
  a row it is a shape 24 pixels wide and 34 scanlines tall, which is the
  layout the mirror at `$B622` also implies, since `$B63B` and `$B651`
  swap each byte with the one two further on and step three at a time,
  which reverses a 3-byte row. A test over widths 1 to 26 by row-to-row
  difference puts 3 bytes a row first, at 1.64 bits changed a byte against
  2.20 for 6 and 2.76 for 12, and a fourth byte a row is not a colour:
  the bytes in that position are `$00 $3C $00 $03 $EA $80`, not 0 to 15.
  `work/character_pictures.py` writes the sixteen out
  (`work/character-frames.png`).
- **What the index reaches.** `$1BCE`'s high nibble could name sixteen
  words from `$69BD`, but `$B696` and `$B6C0` keep it at 8 to 11 and 0 to
  7, so the second figure never reads the fall words at `$69D5` while it
  walks: the eight pictures from `$69FD` are its walk with x rising and
  the four from `$6D3D` its walk with x falling, as for the slot
  characters.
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
  tables, with `$FC` set the moment they are placed. The second figure, the
  one that can be killed, is drawn from the same twelve pictures as the
  slot characters, the soldiers who shoot; the first is drawn from four of
  its own, in red, and cannot be killed. *Longplay*: the contributor's run
  killed the guard and not the Bishop and was paid two sacks, which is
  what `$CF7F`-`$CF8E` does: the first time the second figure's corpse is
  painted with `$FC` still set, it clears `$FC` and adds two gold bags
  (`$CBF1` twice, with 4). No other death pays: `draw_corpse`, for the
  slot characters, reads no `$FC`. The code names neither figure, so
  calling the first the Bishop and the second his guard remains a reading
  of the pictures and the pay together. The pair's only hit test,
  `$CE8B`/`$CE9C`, reads `$1BCC`/`$1BCD`; `$CEF0`, `$CF17` and `$CF51`
  read `$1BCD` to place the fall and the corpse; and nothing reads
  `$1D17`/`$1D18` for a hit.
- **Open.** Whether the figure the *longplay* met on the hut's row is one
  of this pair or the Hermit. The Hermit is a third figure, drawn in white
  (`$01`, `$BA43`) on a row of his own, `$1C8C`, which `place_hermit`
  (`$B90C`) takes from `$B8F8` and which in `work/play.vsf` is the hut's
  row (`$22` = `$13`); the pair are drawn in red and light grey, and the
  placing covers every even row, so the pair can stand on the hut's
  screen like any other.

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
  panel, no message. So a heal is not needed to finish the game. The
  heal's own conditions are narrow - Robin on the hut's screen, inside a
  window 40 wide and above `$76` = `$2D`, with the Hermit in the same map
  column, for one point a pass ("What the documentation says") - and a
  tool-assisted route that does not linger would not show them. Whether
  that character was the Hermit, the only figure drawn in white, or one of
  the pair of `$B48D` was not settled (`TODO.md`).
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
  a list: `draw_shot` (`$B825`) writes the shot's colour into its cell and
  then reads the byte two past the cell's address in `$1BD2`/`$1BD3`,
  exclusive-ORs it with `$FF` and writes it back, which draws the shot on
  the first pass and erases it on the next. It is four multicolour pixels
  on **one scanline** — line 2 of the character cell, so scanline 98 of
  the bitmap, in row 12 — eight screen pixels wide and one pixel tall: a
  dash, not a shape.
- Each of the three character slots has a four-byte shot record, at
  `$1BD0`, `$1BD4` and `$1BD8`. Byte 0 is the state — bit 7 a shot is in
  flight, bit 6 its direction, bits 0-5 its column in character cells;
  byte 1 is the colour-RAM byte it displaced, kept so the cell can be
  restored; bytes 2-3 are the bitmap address of the cell it is in.
- Shots fly along **row 12 of the bitmap**, the row of the path:
  `$B783`-`$B7AE` builds the address as `$2F00` plus the shot's starting
  column times eight, and `$2F00` is scanlines 96 to 103.
- **Firing is a dice roll, not a countdown.** `draw_character` calls a
  firing routine each time it draws a slot character on Robin's screen,
  walking or falling (not a corpse), once a pass of the play loop, and a
  shot starts only when the slot has
  none in flight and `$4003 & $0F` reads zero, so about one call in
  sixteen. There are two entry points and they are the **two
  directions**, not two kinds of character: `$B468`-`$B47F` picks between
  `fire_shot_left` (`$B775`) and `fire_shot_right` (`$B7CD`) on bit 0 of
  the character's `$1BAA`, the same bit `$B2E8` uses to decide whether it
  walks left or right. `$B775` starts the shot one cell left of the
  character's column (`$1BA9` >> 2), refuses when that column is 0 or 1,
  and sets bit 6 of the record, which the stepper reads as "move left";
  `$B7CD` starts it three cells right, leaves bit 6 clear, "move right",
  and refuses when the column it computes is 39 or more.
- `step_shots` (`$B843`, called every frame from the interrupt at `$8D0F`)
  moves every shot in flight after erasing it: the address steps by 8
  bytes, which is one character cell a frame, the column steps by one, the
  colour cell it arrives in is saved and the shot is XORed back on. A
  shot stops when its column reaches 39 or 0 (`$B8A5` clears the record).
  Thirty-nine cells at one a frame is 0.78 s to cross the screen.
- The colour it paints is `$ED`, set to 1 before every draw
  (`$B7B9`, `$B811`, `$B89B`, `$B8E2`), and restored from the saved byte
  when the shot leaves. That 1 is the harm code the cell test looks for.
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
  `$1CDB` - and `place_small_items` at `$C357` looks through them for the
  first spot on the current screen (no two small spots share a screen).
  When that spot's kind is not zero it copies the kind's 32-byte picture,
  named by the word table at `$78AF`, into two cells of character row 12
  and the two below them, and writes the kind's two colour bytes from
  `$78A7` over those four cells, the first into colour RAM at `$D9E0` and
  the second into the screen matrix at `$05E0`. The big things have 32
  spots - columns at `$C4B3`, rows at `$C4D3`, cells at `$C4F3`, kinds in
  `$1CA8` - and `place_big_items` at `$C565` draws the one on the screen
  the same way, but as a 24-byte picture three cells wide on row 12
  alone, from the word table at `$C47B` and the colour pairs at `$C47F`.
  `screen_arm` (`$9319`) calls both as a screen is drawn, at `$936A` and
  `$9370`.
- **Walking into one collects it.** `collect_small_item` at `$C40F` takes
  the small thing on the screen (kind in `$FF`, x window in `$FD`/`$FE`)
  and `collect_big_item` at `$C5FB` the big one (kind in `$40`, window in
  `$42`/`$43`); the play loop calls both once a pass, at `$8EC6` and
  `$8EC3`. The window's low end is four times the cell less 12, and it is
  22 wide for a small thing and 26 for a big one. Both want his x `$75`
  at or above the low end and below the high one, and his y `$76` from
  `$35` to `$52` (`$35` to `$45` for the big one); then they zero the
  colours of the picture's cells in colour RAM and the screen matrix,
  which blacks it out, and set the sound `$5A` to `$0E`. A big kind 1
  adds a life, `$5D` up one and stopped at nine, and redraws the numeral
  through `draw_head_and_lives`; any other big kind sets the arrows `$D7`
  to ten and redraws their count through `draw_arrow_indicator`. A small
  kind goes into the carried list at `$1C84`, newest first:
  `carried_list_add` (`$CBF1`) moves the first seven slots up one,
  pushing the eighth slot's kind out (it is kept in `$EF`), puts the new
  kind first and calls `draw_carried_items`.
- **A collected thing is put back elsewhere.** Each collection places a
  new thing of the same class before it clears the spot it took from, so
  the new one never lands there: `spawn_extra_life` (`$C533`) an extra
  life, `spawn_arrows` (`$C54C`) an arrow bundle, `spawn_small_item`
  (`$C32B`) a small thing of a random kind 1 to 3 (`random` & 3 with 0
  made 1, so kind 1 half the time), and `spawn_small_item4` (`$C306`) a
  kind 4. Each writes into the first spot whose kind is zero at or after
  a start drawn from `random`: `$C533` and `$C54C` start anywhere from 0
  to 63, `$C306` at an even index from 0 to 46 and `$C32B` at an even
  index from 0 to 78 (`(r & $0F) + r`, with r masked to `$1F` and `$3F`).
  Small kind 4 is the bag of gold: it is the entry the three shop gates
  (`$CCA4`, `$CCF2`, `$CDF8`) spend three at a time, and `take_flowers`
  (`$CC0D`) leaves it alone, as the flower trade below shows. The same
  routines seed the wood as a game starts: `seed_small_items` (`$C2E6`)
  clears the 48 kinds at `$1CDB` and calls `$C306` ten times and `$C32B`
  thirty times, and `seed_big_items` (`$C513`) clears the 32 kinds at
  `$1CA8` and calls `$C533` three times and `$C54C` ten times.
  `start_play` calls the two at `$8D6B` and `$8D6E`, and nothing else
  does.
- **The replacement can write past both tables.** `$C533` and `$C54C`
  wrap their search at 64 (`AND #$3F`) where `place_big_items` scans 32,
  so a start from 32 to 63 lands outside the table unless every byte up
  to index 63 is taken. Index 32 to 37 is `$1CC8`-`$1CCD`, the six slot
  flags `spawn_characters` clears at its start and then sets, so a big
  thing written there is wiped by the next spawn and never blocks one;
  38 to 40 is `$1CCE`-`$1CD0`, the hedgehog's three saved screen-matrix
  bytes, which `hedgehog_erase` writes back to the screen; 41 to 45,
  `$1CD1`-`$1CD5`, nothing else reads or writes; 46 to 50,
  `$1CD6`-`$1CDA`, holds the five key codes `redefine_keys` fills with
  `$FF` before it uses them; and 51 to 63 is the small things' kinds at
  `$1CDB`, where an empty spot from 0 to 12 takes the 1 or 2 and becomes
  a small thing of that kind. None of these is drawn as a big thing.
  Play reaches them: in `work/play.vsf` the 32 spots hold eight of the
  thirteen big things the game seeds, and `$1CD1` holds 2, an arrow
  bundle at index 41. `spawn_small_item` has the same fault: a start of
  48 or more misses the wrap at `$30` and writes the kind into the first
  zero byte from `$1D0B` on, and in that snapshot the 48 spots hold 22 of
  the thirty small things of kinds 1 to 3. `spawn_small_item4` never
  starts past 46, so the ten bags of gold stay in the table.
- **What the six pictures are.** The contributor read the naming sheet
  (`work/kinds.png`, one kind drawn at a time by `work/kinds.py`) and
  named them: small kinds 1, 2 and 3 are flowers - three different
  pictures (`$78B7`, `$78D7` and `$78F7`) with three different matrix
  colours over the same green, the ones the Witch takes, below - small
  kind 4 is a bag of gold, big kind 1 is a ring with a gap in it, which
  is the extra life, and big kind 2 a quiver with arrows, which is the
  ten arrows. The code bears out the gold (kind 4 is what the shop
  spends) and the last two (big kind 1 adds a life, any other big kind
  sets ten arrows); the flowers rest on the pictures alone, since nothing
  in the game names a picture.
- **The Witch takes flowers, six at a time, and leaves the gold.**
  `witch_scene` at `$C055` is called once a pass of the play loop from
  `$8EB4` and returns at once unless `$DD` is set. While `$DC` counts down
  from 32 it builds and repaints the figure; at zero it calls
  `take_flowers` at `$CC0D`, which walks the carried list `$1C84` and
  shifts out **every entry that is not kind 4**, up to six, leaving the
  number taken in `$F0`. Kind 4 is the gold bag, so what she takes is the
  flowers and never the gold. A run with one bag in the list ended every
  tier below with the bag still there.
- **The count picks the tier, and the tier picks where he lands.** With
  something taken, the `bne` at `$C097` goes to `witch_tier_dispatch`
  (`$C0C3`), which subtracts one, masks to three bits and doubles, so the
  eight words at `$C0B3` are read at `2 x (n - 1)` and patched into the
  `jmp` at `$C0D6`. With nothing taken the weapons and the quiver go
  instead: `$C099` clears `$A9` and `$D7`, redraws the weapon panel and
  the arrow count and falls into `witch_tier_random`. Read from the
  table, and then measured in the emulator (`work/witch_tiers.py`, one
  run a count, 15 December 2026):

  | flowers taken | tier | where he ends | what else |
  |---|---|---|---|
  | 0 | `$C099` | one of the four screens at `$C16A`, x 80, y 64 | `$A9` and `$D7` cleared: no weapon, no quiver |
  | 1 or 2 | `$C0D9` | column 11, row 6, x 80, y 64 | - |
  | 3 or 4 | `$C0A5` | one of the four screens at `$C16A` | - |
  | 5 | `$C100` | the shop's screen: row `$20`, column `$21`, x 80, y 64 | - |
  | 6 | `$C0AC` | the same screen | `$F7` = `$26`, 38 points of energy |

  The eight words are `$C0D9 $C0D9 $C0A5 $C0A5 $C100 $C0AC $C0AC $C0AC`:
  the last three all name the six tier, and since `take_flowers` stops at
  six only the first of them is ever read. The four screens at `$C16A`
  are (column, row) 12, 9; 2, 13; 1, 16; 11, 17, all with x 80 and y 64,
  and the first of them - row 9, column 12 - is drawn as masonry inside
  the region the montage reads as the castle (`work/witch-screens.png`).
  So the documentation's "without enough flowers she sends him to the
  castle" holds only in part: none, three or four flowers send him to one
  of those four screens, the castle one time in four, while one or two
  always put him on column 11, row 6.
- **Every path blanks the screen through `$C17A`, and how it leaves is
  what splits them.** `witch_blank` first turns the sprites off
  (`$D015`) and clears `$B8`, which stops the interrupt running play
  (`$8CF9`), then runs twenty passes, `$16` counting down from `$13` to
  0: each waits for the interrupt to clear `$FA`, rubs out two columns of
  the screen matrix and colour RAM through `wipe_column`, from the middle
  outwards, and pauses through `busy_wait`. It ends at the `bmi` at
  `$C1A6`, which lands on `$C1B0`, a one-byte instruction of its own: the
  image ships `$EA`, a `nop`, so the blank falls through into
  `witch_warp_random` at `$C1B1`, which puts Robin at one of the four
  records at `$C16A` (`random` & 3) and falls into `warp_draw`. A caller
  that wants only the blank writes `$60`, an `rts`, over that byte before
  the call and `$EA` back after it - `witch_tier_fixed` (`$C0D9`),
  `witch_tier_shop` (`$C100`), `warp_place` (`$BFD4`) and `lose_life`
  (`$9F8E`) do, and `witch_tier_random` (`$C0A5`) does not, which is why
  the empty-handed path and the three-or-four tier end on one of four
  random screens and the others do not.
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
  `$C03B` is called once per new game, from `start_play` at `$8D4A` (its
  caller `$8E44` is the chain that restarts after a game ends), and again
  at the end of every visit (`$C0A8`, `$C0FC`, `$C123`) - so her next
  screen is re-rolled each time she has been met.
- **`screen_arm` (`$9319`) is what arms her, on the screen draw.** It
  compares the screen being drawn, `$88` and `$87`, against `$A7` and
  `$A6`. On a match it sets `$DD` to 1 and `$DC` to `$20`, clears the 96
  bytes at `$FD28` and carries on placing the screen's items; on a miss it
  sets `$DD` back to 0. Two more things fall out of that: `$DE`, which is
  written 0 there, is read nowhere in the image, and the last two bytes of
  each `$C003` record are read nowhere either. So the answer to "what arms
  the Witch" is the screen draw and nothing else - poking `$DD` never lasts
  past the next draw - and the answer to "when" is: the next time Robin's
  walk takes him onto one of those six screens.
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
- **The block at `$D639`-`$DC20` is packed data left in memory, not a
  second code path.** At the hand-over (`work/entry.vsf`), `$BCCE`-`$C2B5`
  and `$D639`-`$DC20` are byte-identical, 1,512 bytes each, `$196B`
  apart: the tail of `hedgehog_draw` from its `and #$03`,
  `hedgehog_erase`, `hedgehog_paint`, `hedgehog_frame_shift` and the
  hedgehog's routines to `$BE1F`, the special screen's from `$BE20` with
  `warp_place`, the whole Witch scene with its blank and warps,
  `wipe_column`, `mirror_frame` and the small things' column and row
  tables. The second copy is a stretch of the packed game. The routine
  at `$0100` that hands over to `$4000` copies
  `$091C`-`$A7C0` up to `$615B`-`$FFFF` and unpacks it from there into
  memory from `$0801` - `$61` and a count is that many zeros, `$ED`, a
  byte and a count is that many of the byte, and any other byte stands
  for itself - then moves two blocks into place from the table at
  `$01B9`, sets `$01` to `$37` and jumps to `$4000`. `$D639`-`$DC20` lies
  inside that packed stream, and the 1,512 bytes hold neither escape
  byte, so they are stored as themselves: the three bytes just before,
  `$ED $4A $04`, unpack to the four `lsr` (`$4A`) that come just before
  `$BCCE`, and the three just after, `$ED $14 $0A`, to the ten `$14`
  that open `small_item_cells` at `$C2B6`. A boot of the tape
  (`work/shadow_writer.py`, sampling that RAM through the emulator's own
  bank) saw it hold VICE's uninitialised pattern until about 87 seconds
  in, when `$01` read `$00` - ROMs and I/O both out - and the block
  appeared. In `work/play.vsf` three bytes of the pair differ, at two
  sites, each a byte the running game writes into itself: `$C047` reads
  `$02` where `$D9B2` reads `$00`, the `ADC` immediate `arm_witch_screen`
  patches; and `$BCE1`-`$BCE2` read `$75 $75` where `$D64C`-`$D64D` read
  `$BB $BB`, the operand `hedgehog_draw` fills before the `lda` at `$BCE0`
  reads through it - `$BCD5` stores the low byte of the pointer from
  `hedgehog_frame_table,y` and `$BCD8` the high one from the next byte -
  so the live pair holds the frame of its last call, `$7575`, while the
  packed copy keeps `$BBBB`, the bytes the image ships there, which are
  always overwritten before they are read. `$C1B0` reads `$EA` in both:
  it holds `$60` only while one of the four callers' blanks runs. So the
  packed copy, like `work/entry.vsf`, records those bytes as loaded.
- **The copy cannot run: nothing calls it, and the CPU cannot see it.**
  Two findings, each enough on its own.
  - No call names it. No `JSR`, `JMP` or `JMP (abs)` anywhere in the image
    reaches `$D639`-`$DC20`: the two raw matches at `$C08B` and `$D9F6` are
    the `CPY #$20` / `BNE` pair of `witch_scene`'s copy loop and its copy,
    not calls. There is no `JMP (abs)` among the listing's instructions;
    no address in that range is pushed and returned through; the five
    `jsr` and `jmp` instructions whose operands the game patches (`$95D9`,
    `$98C5`, `$9CEF`, `$A8EE`, `$C0D6`) take their targets from the tables
    at `$958D`, `$979F`, `$9AB8`, `$A905` and `$C0B3`, none of which names
    the copy; and the three stores to the interrupt vector at `$FFFE` set
    `$8CCC` (`start_interrupts`, `$8C96`), `$CC07` (`$0939`, leftover tape
    code in the sprite windows) and `$0334` (`$FEE1`, the loader's
    leftovers).
  - The machine cannot fetch it. The copy lives in the RAM under the I/O
    area, which the CPU sees only while bits 0 and 1 of `$01` are both
    clear (`c64-reference`, "Banking via `$01`"). The game's `sta $01` at
    `$8CBE` turns the `$37` it finds into `$35`, which is what `$01` holds
    in `work/play.vsf`: `$D000`-`$DFFF` is then the I/O area, so a read of
    `$D639` reaches the SID's mirrored registers where the RAM holds
    `$29 $03`, the `AND #$03` of `hedgehog_draw`, and `$D800`-`$DBFF` is
    colour RAM. Even a call there would not run these bytes.
- **The figure, seen.** On a run of the scene, 91 of the 96 bitmap bytes
  of the block at columns 19 to 21, rows 9 to 12 differed from the
  montage's capture of the same screen, so the scene really does paint
  there: `draw_witch_figure` at `$C127` copies what `witch_scene`'s loop
  at `$C064` built in `$FD28`, `$FD40`, `$FD58` and `$FD70` from the
  96-byte picture at `$7847`-`$78A6` (read as its three cell columns,
  from `$7847`, `$784F` and `$7857`), and writes `$AE` into the screen
  matrix from `$057B` and colour 7 into colour RAM from `$D97B`, three
  cells on each of the four rows. `work/witch-figure.png` is that block at
  six times size. The code gives the figure four colours: black where its
  pixels are `%00`, light red and light blue from the matrix byte `$AE`,
  and yellow from colour RAM. The contributor, shown the capture, names
  her as the Witch - or at least a female character - so the scene has a
  character as well as a price. Her picture is stored once, at `$7847`;
  what each visit builds is the buffer at `$FD28`, which takes the picture
  one line lower for every step `$DC` has still to count, so she rises
  into place.
- **What a warp does once it has picked the screen.** `warp_draw` at
  `$C1CD` is the common tail: it raises `$F9`, calls `draw_screen`, clears
  `$F9`, calls `screen_wipe`, `hedgehog_seek_by_row` (`$BDFC`) and
  `screen_arm` (`$9319`), which places the things lying in the wood,
  turns sprites 0 and 1 on and sets `$B8` to 1, so the interrupt runs play
  again. The fixed and shop tiers then call `place_robin_sprites` at
  `$9A89`, which puts both Robin sprites at his position: `$75` plus
  `$0C`, doubled, into `$D000` and `$D002` with the ninth bit in bits 0
  and 1 of `$D010`, `$76` plus `$32` into `$D001` and 21 lines more into
  `$D003`; the random warp falls into `warp_draw` and does not call it.
  `lose_life` calls `warp_draw` after its blank unless the run is over.
  The fourth caller of the blank, `warp_place` at `$BFD4`, is not the
  Witch's: `character_facing` (`$BF9B`) branches to it when one of the
  two characters the special screen sends reaches Robin. It puts him on
  column 11, row 6 at x `$50`, y `$40` like the fixed tier, calls
  `warp_draw` and `place_robin_sprites`, then `reset_characters` at
  `$B1F2`, which spawns all three rows and zeroes the twelve bytes at
  `$1D0B`, and `choose_special_screen` at `$BE36`, which picks the next
  special screen from the eight (row, column) pairs at `$BE20` by `random`
  & 7 into `$FD20` and `$FD21` and copies the six bytes at `$BE30` to
  `$FD22`-`$FD27`: the bitmap (`$2BD8`), colour RAM (`$D97B`) and screen
  matrix (`$057B`) addresses of the figure's block. Last it sets
  `play_tick_gate` (`$8CFE`) to 1. `screen_arm` and `start_attack` both
  compare the current screen against `$FD20` and `$FD21`, so on the
  special screen the figure is drawn through `draw_special_figure`
  (`$BE5D`) and Robin cannot attack.
- **Gold is spent three at a time, on one screen.** `buy_bow` (`$CCA4`),
  `buy_magic_arrow` (`$CCF2`) and `buy_sword` (`$CDF8`) are called once a
  pass of the play loop, from `$8EBA`, `$8EC0` and `$8EB7`, and each
  returns at once unless the current screen is the seller's, the one the
  level set-up put in `$20` and `$21`, and `seller_box_test` (`$CD6F`)
  finds Robin at the seller. Each counts kind-4 entries in the carried
  list to three and calls `spend_three_gold` (`$CD37`), which removes
  three bags. `$CCA4` wants `$A9` bit 1 clear and bit 0 set - a sword and
  no bow - and gives the bow (bit 1) and ten arrows in `$D7`; `$CCF2`
  wants both bits and `$D6` not yet three, and adds one magic arrow;
  `$CDF8` wants bit 0 clear and sets it at `$CE2D`, the sword. So one
  screen sells all three weapons, the sword first.
- **The shop stands on one of four screens.** `random_spot` (`$93BF`)
  picks that screen with `random` & 3 from the four pairs at `$938F`
  (`$93F9`-`$9408`) - row 2 column 0, row 2 column 6, row 6 column 3 and
  row 9 column 14 - so where the weapons are sold changes from game to
  game. In `work/play.vsf` the pick is row 2 column 6. In
  `work/play-forest.vsf`, the snapshot of the live runs below, it was row
  2 column 0, and `work/shop-a.png` shows that screen with a large face
  carved into a tree trunk above Robin.
- **Buying wants him in a spot, and the spot is tested live.**
  `seller_box_test` at `$CD6F`, which all three gold counters call before
  they count the bags, returns with the carry set only if two things
  hold: `$76` under `$2D`, and `$75` inside a band forty wide that starts
  at (`$9387` and seven) times twenty. `$9387` is the first cell of the
  seller's drawing script, written once a game by `random_spot` at
  `$9412` (`sta $9387,y` with y at zero, the first of the four cells it
  plants at `$9387`, `$9389`, `$938B` and `$938D` from the table at
  `$9397`), so the band is fixed for a game and differs between games:
  the byte is `$0C` in `work/play.vsf` (x 80 to 119) and was `$0A` in
  `work/play-forest.vsf` (x 40 to 79). `hermit_box_test` at `$CE39` is
  the same test on `$937E`, the first cell of the hut's script, and
  `hermit_heal` uses it for the Hermit's cure. The test was run both ways
  from `work/play-forest.vsf`, each with three bags in the carried list
  and the screen put on the picked one (column 0 row 2) with his y at 40:
  with his x at 60, inside the 40 to 80 band `$0A` gives, the weapon byte
  went from `$00` to `$01` and all three bags were taken; with his x at
  100, outside the band, the weapon stayed `$00` and the bags stayed in
  the list. Standing on the right screen with the right money is not
  enough.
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
- **The landmark records, as values.** `random_spot` at `$93BF` runs once
  a game (`play_game`, `$8E57`). It saves the screen the game starts on
  in `$24` and `$25`, then makes two picks, each `random` & 3. The first
  places the hut: its screen from the pairs at `$93A7` into `$22`/`$23`,
  its four cells from the four-byte records at `$93AF` into `$937E`,
  `$9380`, `$9382` and `$9384`, and the same pick hands to `place_hermit`.
  The second places the seller: its screen from `$938F` into `$20`/`$21`
  and its four cells from the four-byte records at `$9397` into `$9387`,
  `$9389`, `$938B` and `$938D`, read with the pick times four:

  | pick | hut's screen | hut's cells | seller's screen | seller's cells | band |
  |---|---|---|---|---|---|
  | 0 | row 1 column 7 | `$09 $0A $29 $2A` | row 2 column 0 | `$0A $0B $2A $2B` | x 40 to 79 |
  | 1 | row 1 column 7 | `$09 $0A $29 $2A` | row 2 column 6 | `$0C $0D $2C $2D` | x 80 to 119 |
  | 2 | row 2 column 12 | `$0C $0D $2C $2D` | row 6 column 3 | `$09 $0A $29 $2A` | x 20 to 59 |
  | 3 | row 19 column 2 | `$0A $0B $2A $2B` | row 9 column 14 | `$0A $0B $2A $2B` | x 40 to 79 |

  In `work/play.vsf` the hut's pick was 3 and the seller's 1, so `$9387`
  holds `$0C`. Every cell in both tables is `$09` to `$0D` or `$29` to
  `$2D`, block columns 1 to 5 on character rows 1 and 5, so each record
  says where a landmark stands on its screen.
- **Three landmarks, each drawn onto its own screen.** `draw_mark_home` at
  `$945E` draws one on the screen saved in `$24` and `$25`,
  `draw_mark_picked` at `$9478` one on the screen in `$22` and `$23`, and
  `draw_mark_shop` at `$9492` one on the screen in `$20` and `$21`, each
  by handing `draw_list` a nine-byte script: a count of four, then four
  pairs of a cell and a picture block, which `draw_picture_block` draws
  with the cell's low three bits as the block column (five character
  cells wide) and the rest as the character row. The scripts sit at
  `$9374`, `$937D` and `$9386`. The first landmark is blocks `$20` to
  `$23` at cells `$0B`, `$0C`, `$2B` and `$2C`, a script nothing patches;
  the hut is blocks `$24` to `$27` and the seller blocks `$1C` to `$1F`,
  at the cells `random_spot` writes. Each is two blocks wide, its second
  pair four character rows below its first, and the three are different
  pictures.
- **The seller is drawn where the shop is, not built into the screen.**
  The montage of all 320 screens shows the face on one screen only, row 2
  column 0 (`work/shop-a.png`); move the pick in `$20`/`$21` to row 2
  column 6, draw that screen, and the same face appears there
  (`work/shop-b-shop.png`) on a screen whose capture holds nothing but
  trees. So the contributor's reading holds: the seller is a character the
  game draws, the Ent of the instructions, and the place where gold buys
  weapons is exactly the screen the three counters demand.
- **The band is the seller's own width.** The byte `seller_box_test`
  reads, `$9387`, is the cell of the seller's first block, and its low
  three bits are the block column. A block column is five character cells,
  forty pixels, and twenty of Robin's x units, since his sprite x is
  (`$75` + `$0C`) times two. So the band starts at the seller's left edge
  and is the two block columns the seller covers, and because
  `draw_screen` clears the mirror flag `$86` before it draws the
  landmarks (`$9244`), the seller is never flipped away from it. The live
  runs agree: with `$0A`, buying worked at his x of 60 and not at 88 or
  100, with nothing else changed.
- **A table of twenty-six screens.** `screen_is_recoloured` at `$9442`
  builds row times sixteen plus column and searches the twenty-six
  entries at `$9428` for it, skipping row `$13`, and comes back with the
  carry set when the screen is one of them. `draw_screen` calls it at
  `$9251`, after the landmarks, and on a match calls
  `colour_numbers_to_vic` (`$94CC`), which translates the colour numbers
  in both shadows through the tables at `$94AC` and `$94BC` before the
  shadows are copied to the screen.
- **The three landmarks are three drawn structures.** Drawn one at a time
  onto the same screen, the three scripts give `work/figures.png`: the
  first, blocks `$20` to `$23`, is a tall tree with a dark opening in its
  trunk, a hollow; the second, blocks `$24` to `$27`, is a hut with a
  pointed roof and a door; and the seller's, blocks `$1C` to `$1F`, is the
  tree with a face. So the wood has three drawn structures on three of its
  screens - the hollow on the screen the game started on, the hut on the
  screen the set-up picked, and the face tree on the shop's screen - and
  the set-up's random picks move the hut and the seller within their
  screens; the hollow's script is never changed.
- **Colour is the block's, not the screen's.** `draw_picture_block` writes
  each block's own colours - the colour-RAM colour and the matrix bytes
  its header gives - into the shadows for every cell it covers, and
  `draw_screen` draws the landmarks before the recolouring pass, so a
  landmark's colours change only on the twenty-six screens
  `screen_is_recoloured` lists. None of the seller's four screens is one
  of those. Run through `draw_screen` in the simulator, the seller's 80
  cells come out with matrix byte `$85` and colour RAM 9 - orange, green
  and brown - on row 2 column 0 and on row 2 column 6 alike.
- **A cell is a column, not a place on the screen.** Both tables hold
  cells from 5 to 31, all below 40, and `place_small_items` writes at
  `$05E0 + cell` in the screen and `$D9E0 + cell` in colour RAM, which is
  character row 12, and at the same cells of row 13; its 32 bitmap bytes
  go 16 to `$2F00 + cell × 8`, the same cell of row 12 of the picture at
  `$2000`, and 16 to the row below. So a small thing is drawn two cells
  wide on rows 12 and 13 of the screen whatever its spot, and a big one
  three cells wide on row 12 alone. The collect test's window sits on his
  body: the game puts his sprites at `$76` + `$32`, so `$76` is the
  screen line of his top, and his two sprites of 21 lines are stacked,
  so he covers lines `$76` to `$76` + 41. Anywhere in the window from
  `$35` his lowest line is 94 or further down, no more than two lines
  above the picture's top at line 96.
- **The weapons and the carried things sit in the status strip.** Columns
  26 to 39 of rows 21 to 24 hold the two carried weapons: `draw_weapon`
  at `$CA7B` clears the 112 bytes of four character rows from `$3B10`,
  gives the cells the screen-matrix colours of the four 14-byte rows at
  `$CA43`, `$CA51`, `$CA5F` and `$CA6D` and colour `$0B` in colour RAM,
  copies the sword in when `$A9` bit 0 is set and adds the bow when bit 1
  is; and `draw_carried_items` at `$CB51` draws the eight slots of the
  carried list, each placed by the eight-byte record at `$CB11` and
  pictured from the four-byte records at `$CAFD`, one a kind: the
  picture's address, then its colour pair.
- **How the weapons are composed.** `draw_weapon` at `$CA7B` clears
  four 112-byte bitmap runs at `$3B10`, `$3C50`, `$3D90` and `$3ED0`,
  copies the four 14-byte rows of matrix colours at `$CA43`, `$CA51`,
  `$CA5F` and `$CA6D` into `$0762`, `$078A`, `$07B2` and `$07DA`, sets
  those cells to `$0B` in colour RAM, and then fills the runs from five
  stored pictures: with the sword held (`$A9` bit 0) `$C8FB`, `$C96B` and
  `$C9DB` are copied to the lower three rows, and with the bow held (`$A9`
  bit 1) `$C81B` is copied to the top row and `$C88B` is ORed into the
  second. The OR is what lets both weapons share the row, and it is an
  OR, not an exclusive-or.
- **What the Witch is drawn from.** `draw_witch_figure` at `$C127` copies
  four 24-byte rows of bitmap from `$FD28`, `$FD40`, `$FD58` and `$FD70`
  into `$2BD8`, `$2D18`, `$2E58` and `$2F98` and then gives those twelve
  cells colour 7 in colour RAM and `$AE` in the screen matrix: the figure
  that appears on a witch screen is pictures in the bitmap, not a sprite.
- **The special screen's figure.** `special_figure_step` at `$BF0F` steps
  it once a pass of the play loop: `$DA` says whether it is being
  animated and `$DB` which of the five 128-byte frames it is on, the
  pacing counter `$A5` counts down, and the next frame goes through
  `bitmap_blit` from the table at `$75BD` to the address in the pointer
  at `$FD22`. When the frame drawn is 4 it calls `special_figure_done`,
  which sends two characters towards Robin, and on later passes a frame
  of 4 jumps to `character_facing` at `$BF9B`.
- **Robin dissolving.** `dissolve_robin` at `$A00F` is what plays each
  time a life is lost (`lose_life` calls it at `$9FBB`): it walks the 48
  index bytes at `$9FDF`, the numbers 0 to 47 in a shuffled order, and
  ANDs the byte at `$0820,y` and the byte at `$0850,y` of his sprite
  pictures with a fresh number from `random` each, so the figure wears
  away a pixel at a time, `busy_wait` (`$4111`) pausing two rounds between
  entries. The pass count is the immediate of the `lda` at `$A039`, which
  `$A011` sets to 2 and `$A036` decrements, so this pass runs twice. Then
  it walks the same list again and zeroes those bytes in `$0800`, `$0820`
  and `$0850`, which is the figure going.
- **The screen shadows are cleared on every draw.** `clear_screen_shadows`
  at `$4332` clears 1,440 bytes at `$1394` - the screen-matrix shadow
  (`$1394`-`$1663`) and the colour-RAM shadow (`$1664`-`$1933`) that
  `draw_picture_block` fills - and then 720 bytes at `$0400` and 720 at
  `$D800`, the first eighteen rows of the screen matrix and of colour RAM.
  `draw_screen` calls it at `$9203`, its one caller.
- **The small things' tables are two word tables.** `place_small_items`
  reads `$78AF,x` into `$02` and `$78B0,x` into `$03`, with X twice the
  kind less one, so `$78AF` is a table of four words naming the pictures
  at `$78B7`, `$78D7`, `$78F7` and `$7917`; and it reads `$78A7,x` into
  `$28` and `$78A8,x` into `$29`, the two colour bytes it writes into
  colour RAM at `$D9E0` and the screen matrix at `$05E0`: `$05 $27`,
  `$05 $18`, `$05 $34` and `$07 $98` for kinds 1 to 4. The big things are
  the same shape: `$C47B` names the pictures `$C483` and `$C49B`, and
  `$C47F` holds the colour pairs `$08 $27` and `$09 $78`.
- **Four row entries nothing follows.** The word `build_wood_row_table`
  makes for map rows 16 to 19 points at `$F04E`, `$F3C8`, `$F5D6` and
  `$F754`, and `draw_screen` draws no second list for those rows (`$9224`
  sends a row of 16 or more to `$9244`), so the drawing never follows the
  four. `$F04E` lies in the 82 bytes between the last row list and the
  letter picture table at `$F0A0`; `$F3C8` is the letter W, and `$F5D6`
  and `$F754` fall inside the pictures of the full stop and the left
  arrow. `build_wood_row_table` itself reads count bytes from the first
  three as it steps on to the next row's word.
- **The block and row pointer tables.** Five word tables give the
  addresses picture blocks and rows are drawn at: `$8F75`, eight words,
  the bitmap address of each of the eight block columns, `$2000`, `$2028`
  and on forty bytes (five cells) apart, which `draw_picture_block` reads
  at `$8FE3`; `$8F85`, eight words, the screen-matrix shadow's address for
  the same eight block columns, `$1394`, `$1399` and on five apart, read
  at `$9115`; `$8F95`, twenty words, the offset of each character row, 0,
  40, 80 and on to 760, added to it at `$9126`; `$976D`, twenty-four
  words, the colour RAM rows from `$D800` forty apart, read at `$999D`,
  `$9CB9`, `$9E38`, `$9F26` and `$A7E8`; and `$982D`, twenty-four words,
  the bitmap rows, `$2000`, `$2140` and on 320 apart, read at `$9C94`,
  `$9E33`, `$A7DE` and in `pixel_plot` at `$A9D6`.
- **A cell's two colours come from two bytes, and the third from a
  third.** The ground band at character rows 18 and 19 shows it:
  `status_panel_draw` copies twenty bytes from `$696D` and `$6981` into
  the screen matrix at `$06D0` and `$06F8`, and twenty from `$6995` and
  `$69A9` into colour RAM at `$DAD0` and `$DAF8`. In multicolour bitmap
  mode the matrix byte's high nibble is the %01 colour and its low nibble
  the %10 colour, while colour RAM's low nibble is the %11 colour
  (`c64-reference`, "VIC-II essentials"). The bytes read `$08` and `$88`
  for the first cell of row 18, which draws it in black, orange and
  orange. `status_panel_draw` copies the same four tables again backwards
  into the right half, at `$06E4`, `$070C`, `$DAE4` and `$DB0C`, and the
  bitmap again cell by cell in reverse order through the pixel-pair
  reversal table at `$0300`, so the band is mirrored.
- **The Hermit's window is built, not copied.** `hermit_picture_build` at
  `$B9B0` writes 32 zeros into the 32 bytes at `$1BDC` (the `txa` at
  `$B9B2` runs with X = 0) and then copies the 96-byte picture that
  `$1C8F & 7` picks from the table at `$69ED` into `$1BFC`; when he walks
  left, `hermit_mirror` at `$B9DA` translates every byte from 24 on
  through `$0300` and reverses each three-byte row, skipping byte 63, the
  byte a sprite does not display. So the figure is a window of two
  sprites, 128 bytes, whose top 32 bytes are blank; the characters'
  windows are built the same way by `copy_character_picture`, 24 zeros
  and a 104-byte picture.
- **Two tables the attack can be drawn from.** `choose_attack_picture` at
  `$9B90` doubles `$AA`, reads `$981B` and patches the operand at
  `$9E1A`/`$9E1B` with a pointer from `$83E5` or, when that byte is 2,
  from `$8401`. The copier at `$9E17` copies 128 bytes from the patched
  address into Robin's sprites at `$0800`, so one routine serves both.
- **How the figures are rebuilt each pass.** `rebuild_figures` at `$B1CA`
  runs once a pass of the play loop (`$8EAE`): it sets `$99` to 1, which
  keeps the interrupt from placing the sprites (`$8D04`), zeroes the
  twenty-four bytes of sprite records at `$B0AB`, points `$97`/`$98` at
  `$1934`, calls `character_a_draw`, `hermit_draw` (`$BA21`) and
  `draw_character_slots` to fill the records and their pictures in again,
  and clears `$99`.
- **The key definition screen.** `redefine_keys` at `$AC26` is run from
  the title menu: when the choice is 2, `$A8E2`-`$A8EB` patch the third
  word of the table at `$A905` into the `jsr` at `$A8EE`. It clears
  `$45`, calls `$41CE` with X = `$12`, and draws the number of rows the
  byte at `$AE19` gives (seven) from the pointer table at `$AE1A`/`$AE1B`
  through `draw_row` (`$A7D8`). The five key codes it collects go to
  `$1CD6`, filled with `$FF` first, which `key_match` compares a new key
  against.
- **Where the row table comes from.** `build_wood_row_table` at `$92F1`
  builds the twenty words at `$126C` once, before the first game
  (`screen_setup`, `$8D46`): the pointer starts at `$EB28`, is stored for
  each row, and `list_next` is called sixteen times between one row and
  the next, once past each column's list, so a row's pointer steps over
  all the lists it holds. `draw_screen` reads the table at `$922C` for
  rows 0 to 15.
- **What the attack is picked by.** `choose_attack` at `$9B23` sets `$AA`:
  with the bow held and an arrow left it writes zero and takes an arrow
  off (redrawing the count with `draw_arrow_indicator`); otherwise with
  the sword it writes 8, and with neither it writes 4 - so `$AA` names the
  picture run the attack is drawn from, and the unarmed swing is its own
  run.
- **The strike picture is mirrored in place.** `mirror_strike_picture` at
  `$9D88` translates the eighty bytes at `$FD90` through the pixel-pair
  reversal table at `$0300` and then, in each of the five 16-byte rows,
  swaps the first eight bytes with the second eight, `$FD90,y` with
  `$FD98,y`, parking each byte in the patched immediate at `$9DA9` - so
  the picture faces the other way.
- **The energy bar is a run of screen cells.** `draw_energy_bar` at
  `$CC69` writes the colour byte `$A2` (light red and red) into the
  screen matrix from `$0720`, row 20, once for every point of energy in
  `$F7`, stops at `$27` cells, and below that fills the rest of the forty
  with zeros; at thirty-nine points or more it leaves the fortieth cell
  alone. A negative energy is set to zero at `$CC8D` and the bar is drawn
  empty. `draw_energy_bar_pattern` at `$CC48` draws the bar's pixels on
  the same row, copying the sixteen-byte pattern at `$CC94` twenty times
  from `$3900`.
- **The Hermit's placement.** `place_hermit` at `$B90C` takes the hut
  choice in A: it reads that choice's map row from `$B8F8` into `$1C8C`,
  copies the choice's four bytes from `$B8FC` into `$1C90`-`$1C93` for the
  two ends of his walk, seeds `$1C8D`/`$1C8E` from the first end and sets
  `$1C8F` to `$80`, which is frame 0 facing one way.
- **The picture copier and the shot.** `copy_character_picture` at `$B44A`
  copies 104 bytes into the window `($97)` after 24 zeros, moves
  `$97`/`$98` on by `$80` to the next slot, and then reads the record at
  `$1BA9`/`$1BAA` and calls `fire_shot_right` or `fire_shot_left` by its
  direction bit - so a soldier drawn on the screen gets his chance to
  shoot in the same call.
- **The block mirror.** `mirror_picture_block` at `$9597` is called from
  `$90D1` when a block's bit 7 differs from the screen's mirror flag
  `$86`: it multiplies `$64` and `$65` and eight into the length compare
  at `$95CE`, translates every byte of the block in the buffer at `$1000`
  through the pixel-pair reversal table at `$0300`, and jumps through the
  entry the block's width picks from the table at `$958D`, patched into
  the `jmp` at `$95D9`, to the tail that reverses the order of the matrix
  bytes and of the cells in each row. At `$95D1` it stores `$C8` and then
  `$10` to `$70`; `$71` is not written. `clear_workspace` at `$4229`
  clears `$1000`-`$1FFF` once, before the first game, by patching its own
  store operand.
- **The start-up's sprite clear and line table.** `clear_sprite_registers`
  at `$424B`, which `start_play` calls at `$8D4D` as each game starts,
  zeroes `$D000`-`$D010` and then the sprite enables, the X and Y expand
  bits, the X high bits again and the multicolour bits, and returns at
  `$4266`; the `inc $D020` loop after its `rts` is reached by no
  instruction but its own `jmp`. `build_line_table` at `$426D`, which
  `screen_setup` calls once at `$8D37`, builds a table of 128 bitmap
  addresses at `$10EC`-`$11EB`, one for each pixel line of the play area
  from `$2280`: eight words a round, then `$138` added so the next round
  starts one character row lower, for sixteen rounds.
- **The random generator walks the game's own bytes.** `random` at
  `$4003` adds one to the address in the operand of its own `lda` at
  `$401F` (`$4020`/`$4021`), sending it back to `$8000` when it reaches
  `$CF00`, and exclusive-ORs the byte there with CIA 1's timer A low byte
  `$DC04`. So each number mixes the timer with the next byte of the game's
  code and data in `$8000`-`$CEFF`; in `work/play.vsf` the address stands
  at `$80D0`.
- **Two patched operands in the colour translation.** `$94EC` and `$951A`
  are the operands of the `ora #$BB` at `$94EB` and `$9519` in
  `colour_numbers_to_vic`, which `$94DA` and `$9508` patch with the
  translated colour of the low nibble of the screen-matrix shadow byte
  being converted; neither belongs to `draw_mark_shop`.
- **The special figure's mirror, and the Witch's row offsets.**
  `draw_special_figure` at `$BE5D` sets `$F1` to zero and then to 1 when
  Robin's x `$75` is `$50` or more, and `bitmap_blit` mirrors the frame
  through `mirror_frame` when `$F1` is set, so the figure is drawn facing
  the other way when he enters on the right. `$C01B` holds the Witch
  picture's 32 line offsets - 0 to 7, `$18` to `$1F`, `$30` to `$37` and
  `$48` to `$4F` - which `witch_scene` reads twice a round, once for the
  source line and once for the line in the buffer; the loop at `$C064`
  stores X and Y into the operands of its own `ldx` and `ldy` at `$C085`
  and `$C087` only to keep them across those reads.

## The game's own words

The lettering is not a character set: each letter is a picture, and a row of
text is a list of picture numbers.

- **The alphabet.** A letter is a number: 0 to 25 are A to Z, 26 to 35
  the digits 0 to 9 and 36 the blank, so every string in the game can be
  read straight out of memory. `letter_picture_table` at `$F0A0` is 52
  words, one a number, each naming a 32-byte picture two cells wide and
  two character rows tall; the 52 pictures fill `$F108`-`$F787`. The
  words for the digits start at `$F0D4` (the numeral table the panels
  use), and the sixteen from `$F0E8` name the blank (36, all zero at
  `$F588`), the copyright sign (37) and punctuation, among it the full
  stop (38) and the colon (42). `draw_row` at `$A7D8` draws a row of
  them: each letter's first 16 bytes go to its two cells on the row and
  the next 16 to the two cells below, so a letter steps two columns.
- **A row of lettering is a descriptor**: a column, a row, a count, four
  colour bytes, then the letters. The colour bytes are a screen-matrix
  byte and a colour-RAM byte for the letters' upper cell row, then the
  same pair for the lower one (`$A821`-`$A844`, written by
  `fill_row_colours` at `$A90D`): `$A7 $01 $A2 $0B` on the end panel's
  rows and the key screen's last row, `$E3 $01 $E6 $0B` on its five key
  rows, `$D7 $01 $D5 $0B` on the title row at `$A733`. Every row the game
  draws has colour RAM `$01` (white) above and `$0B` (dark grey) below.
- **The game-over panel's five rows**, pointed at by the count and five
  words at `$AE77`: `$AE98` "GAME OVER" at column 11 row 2, `$AEA8`
  "MAGIC ARROWS" at column 4 row 8, `$AEBF` "AREA COVERED" at column 4 row
  11, `$AED6` "OVERALL" at column 4 row 14 and `$AEED` "PRESS FIRE" at
  column 10 row 21. `$AE82` holds a sixth descriptor, column 5 row 2
  count 15, that reads "CONGRATULATIONS"; the ending puts it in the first
  word in place of "GAME OVER".
- **The key definition screen's rows.** `redefine_keys` at `$AC26` copies
  the count at `$AE19`, 7, over its loop's `CPX` operand at `$AC4C` and
  draws the seven rows the words at `$AE1A` name: the title "ROBIN OF THE
  WOOD" at `$A733` (column 2, row 0, the title menu's own first row), then
  `$ADAF`, `$ADBF`, `$ADCF`, `$ADDF` and `$ADEF`, nine letters each at
  column 8 of rows 3, 6, 9, 12 and 15, reading "LEFT", "RIGHT", "UP",
  "DOWN" and "FIRE", each with a colon (`$2A`) as its seventh letter, at
  column 20, and last `$ADFF`, "PRESS RETURN TO END", nineteen letters
  (count `$13`) at column 1 of row 21.
- **The names of the keys.** `key_name_glyphs` at `$AD7A` holds 48 letter
  numbers, one for each key in the order `key_scan` numbers them: 1 to 0
  and three signs, Q to P and two, A to L and three, Z to M and three,
  then the space bar as the blank (the Q, A and Z rows begin at `$AD87`,
  `$AD93` and `$AD9F`). `draw_key_name` at `$AE32` takes the code of the
  key just pressed, looks its letter up there and copies that one
  picture to the bitmap address the next of the five words at `$AE28`
  gives (`$2480`, `$2840`, `$2C00`, `$2FC0`, `$3380`: column 24 of rows
  3, 6, 9, 12 and 15, beside the colon), 16 bytes there and 16 one
  character row lower.

## The game-over panel

- **Its lettering is a table, and the table says what the numbers are.**
  `$AE77` holds five, the number of rows, and `$AE78`-`$AE81` five words,
  one a row, low byte first. Each row is a descriptor `draw_row` reads: the
  column, the row, the letter count, four colour bytes, then letters that
  index the letter pictures at `$F0A0`. Read out of the image's own bytes,
  the rows are `GAME OVER` at `$AE98`, `MAGIC ARROWS` at `$AEA8`, `AREA
  COVERED` at `$AEBF`, `OVERALL` at `$AED6` and `PRESS FIRE` at `$AEED`.
  So the three numbers are the magic arrows, the area covered and the
  overall, and there is no gold on the panel: the gold the documentation
  sells the arrows for is the carried list's kind 4, shown in the strip at
  the bottom of play and spent three at a time in the shop.
- **The area is the covered map.** `$1C70`-`$1C83` is twenty bytes, one a
  map row, and each byte's eight bits stand for the row's sixteen map
  columns two at a time: `mark_area` at `$CDA6` sets the bit for the
  screen being drawn (the map column halved picks the mask at `$402E`,
  `$80` down to `$01`), and its only call is at `$936D` in `screen_arm`,
  which runs on every screen draw, so the bit is set the first time a pair
  of columns is visited and nothing changes on a second visit. Held live:
  at map column 1 of row 16 the row's byte read `$80`, and after crossing
  to column 2 it read `$C0`, one bit added and no other byte touched.
- **The percentage is five points for every eight bits.** `area_percent`
  at `$CDB6` counts the 160 bits, divides by eight and multiplies by five,
  so a bit (two screens) is worth 0.625 points and the figure only moves
  in fives; all 160 bits make 100. `counters_draw` at `$B00D` shows 100 as
  99 and draws two digits, the tens and units `split_digits` at `$4162`
  makes; the hundreds digit is never drawn.
- **The overall multiplies.** `overall_score` at `$CDDF` adds the area
  divided by four once for each magic arrow held plus one: (arrows + 1) x
  (area / 4), both divisions dropping the remainder, so it reaches 100,
  which `overall_draw` at `$B05C` also shows as 99. With two arrows and
  10 % covered it is 6, and the panel drew `06` beside `10`.
- **Each game starts with an empty covered map.** `clear_area_map` at
  `$CD9A` zeroes the twenty bytes, and `start_play` calls it at `$8D68`;
  the loop at `$8E44`-`$8E51` runs `start_play` before every title menu,
  so the map does not carry over from one game to the next.

## The carried weapon and its count

- Two kinds of pickup go through the same routine, `collect_big_item` at
  `$C5FB`-`$C667`, which the play loop calls once a pass (`$8EC3`). It
  acts when `$40` is not zero and Robin's position falls inside the
  object's box: `$42` and `$43` bound his x (`$75`, tested at `$C602`
  and `$C606`) and the immediates `$35` and `$46` his y (`$76`,
  `$C60C`-`$C612`). It clears the object's three cells from screen RAM
  at `$05E0` and from colour RAM at `$D9E0`, the offset for the slot in
  `$41` coming from the table at `$C4F3`, and sets the sound seed `$5A`
  to `$0E`.
- What the pickup gives depends on `$40` (`$C632`): `$01` takes the
  branch at `$C64C`, which puts a new kind-1 item at a random free spot
  of `$1CA8` (`spawn_extra_life`, `$C533`), frees this one's slot and
  adds one to `$5D`, stopping at nine (`INC $5D` at `$C656`, `CMP #$0A`,
  `DEC $5D` at `$C65E`), then redraws the head and the lives (`$C67B`);
  any other value falls through to `$C638`, which puts a new kind-2 item
  at a random free spot (`spawn_arrows`, `$C54C`), frees the slot and
  puts `$D7` to ten (`$C642`-`$C644`). Arrows are spent only while `$A9`
  bit 1 is set (below); without it the ten are drawn and never used.
- `$A9` holds the weapons in bits 0 and 1. Two sites set a bit, and they
  are one routine written twice: `$CCD7` sets bit 1 together with
  `$D7` = ten (`$CCDD`-`$CCDF`, `$CCE1`-`$CCE5`), and `$CE25` sets bit 0
  with no count. Both begin `JSR $CD37` (`spend_three_gold`, which takes
  three kind-4 entries out of the carried list at `$1C84`) and
  `JSR $CB51`, both call `draw_weapon` at `$CA7B`, and both seed the sound
  `$5A` with `$DF`. The arrow pickup's store at `$C644` also puts `$D7`
  to ten, without touching `$A9`.
- The bow's attack spends one arrow: `choose_attack` at `$9B23` takes
  `$A9`, masks `$02`, and if `$D7` is not zero sets `$AA` to zero, does
  `DEC $D7` (`$9B31`), calls `$C7C0` (`$9B33`) and returns; otherwise it
  goes on to the other two attacks at `$9B37`.
- Five instructions change `$D7`, and all but the clear at the start of a
  game are followed by a call of `$C7C0`: `$C646` and `$CCEA` after
  setting it to ten, `$9B33` after spending one, and `$C0A2` after
  clearing it on the Witch's empty-handed path (`$C099`-`$C0A2`). Each
  clear sits beside a store that empties `$A9`: `$8E24`/`$8E2C` in
  `reset_play_counters` at `$8E22`, which also sets `$5D` to three, and
  `$C09B`/`$C09D`. The start of a game draws the indicator through
  `status_strip_draw` (`$C668`, its call of `$C7C0` at `$C66E`), which
  `play_game` runs at `$8E6B`; those five are all the calls of `$C7C0`.
- `$C7C0` (`draw_arrow_indicator`) draws or erases one thing. It clears
  24 bytes at each of `$3A90`, `$3BD0`, `$3D10` and `$3E50`, writes `$09`
  to the twelve colour cells at `$DB52`, `$DB7A`, `$DBA2` and `$DBCA`,
  writes `$BC` to the twelve screen cells at `$0752`, `$077A`, `$07A2`
  and `$07CA`, and then copies four 24-byte patterns from `$C760`,
  `$C778`, `$C790` and `$C7A8` into those four rows. The copy is skipped,
  and the rows are left zero, when `$D7` is zero (`$C7F7`-`$C7F9`), so
  the shape says whether arrows are held, not how many.
- The three addresses name the same twelve cells. `$2000 + 168 * 40 + 80`
  is `$3A90`, `$0400 + 21 * 40 + 10` is `$0752`, and
  `$D800 + 21 * 40 + 10` is `$DB52`: character rows 21 to 24 and columns
  10 to 12, which is pixels x 80 to 103 and y 168 to 199 of the bitmap
  at `$2000`. The four patterns make one 24-by-32 shape there, in colour
  `$09` over the two colours `$BC` names.
- The play snapshot holds the empty case, as the code says it should:
  `$D7` is zero in `work/play.vsf`, the 96 bytes at those four bitmap
  rows are zero, the twelve screen cells read `$BC` and the twelve
  colour cells read `$09`, as `$C7C0` left them.
- What the 24-by-32 shape depicts is not named anywhere in the game. It
  appears only while `$D7` is not zero, so it stands for the ordinary
  arrows; the magic arrows have their own pictures (`$C705`, below).
- The four patterns at `$C760`-`$C7BF` are 96 bytes of picture data,
  typed as data in the listing (`arrow_indicator_row_1` to
  `arrow_indicator_row_4`).

- **The bow's arrow is one painted line.** `arrow_picture_left` (`$9C80`)
  and `arrow_picture_right` (`$9C88`) are eight bitmap bytes each, all zero
  but the sixth, `$FF`: one grey line across a cell. The flying object
  paints that cell into the picture and moves it a cell a frame along the
  row.

## The three weapons, and the shop that sells them

- Three attacks, one per stage. `choose_attack` at `$9B23` (its second
  half at `$9B37`) chooses `$AA` from `$A9` and `$D7`: bit 1 with a count
  gives `$AA` = 0, bit 0 gives `$AA` = 8, no bit gives `$AA` = 4.
  `$9AF2`-`$9B22` turns that into a stepper through the table at `$9AB8`,
  whose word it patches into the `JMP` at `$9CEF`: `$AA` = 0 runs `$9CF2`
  (the bow), `$AA` = 4 runs `$9D44` (no weapon) and `$AA` = 8 runs
  `$9EDB` (the sword).
- The steppers are one routine with three ends: the three are identical for
  their first 49 bytes and differ first in the immediate `$AA` is compared
  with after `INC $AA` — `$04` at `$9D23`, `$08` at `$9D75`, `$0E` at
  `$9F0C`. Each counts `$E5` down from six, one a frame, and at zero
  redraws through `$9DBF`, `$9B90` and `$9B47` (and `$9D88` when Robin
  faces left) and reloads `$E5`, so the attacks show four pictures from
  `$AA` = 0, four from `$AA` = 4 and six from `$AA` = 8, six frames each.
  After the last, `$E6` holds the picture six frames more, and each
  stepper's own tail (`$9D2B`, `$9D7D`, `$9F14`) takes the strike picture
  off, puts back the ten screen-matrix and ten colour-RAM cells saved at
  `$1B94` and `$1B9E` (`$9EB6`) and clears `$A8`. Only the bow's tail does
  more: it launches the flying object, through `$9C34` when `$981B` is 1
  (facing right) and `$9BE3` otherwise, which turn Robin's position
  `$75`/`$76` into a start column and row and raise `$DF`; `run_object`
  at `$9CE3` then steps it a cell a frame, exclusive-ORed into the bitmap
  (`$9C59`), until it leaves the screen at either side. The other two
  steppers create nothing and move no sprite.
- **The shop is polled, not entered.** `buy_sword` (`$CDF8`), `buy_bow`
  (`$CCA4`) and `buy_magic_arrow` (`$CCF2`) are called once a pass of the
  play loop, from `$8EB7`, `$8EBA` and `$8EC0`, so standing on the spot
  buys whatever the gates allow and nothing is asked.
- All three ask the same things: Robin on the seller's screen (`$88` equal
  to the byte at `$20` and `$87` to the byte at `$21`, one of four screens
  `random_spot` takes from the table at `$938F` when a game starts) - the
  documentation's "old Forest Ent" - the box test at `$CD6F`, and three
  entries of kind 4 in the carried list at `$1C84`. `spend_three_gold` at
  `$CD37` then takes three of them out, which is the price of three sacks
  of gold; the list holds eight entries with the newest first,
  `carried_list_add` at `$CBF1` shifting the seven old ones down and
  dropping the last. The documentation gives the price its story: the gold
  is the tithes "stolen from the holy church by the evil Bishop of
  Peterborough", which the Ent takes to give back to the poor.
- What separates them is what each refuses. `$CDF8` returns once `$A9` bit
  0 is set, and asks for nothing else. `$CCA4` returns unless bit 1 is
  clear **and bit 0 is set**, so the first weapon has to be in hand before
  the second can be bought. `$CCF2` returns unless both bits are set and
  `$D6` is below three. The order is therefore fixed by the gates: nothing,
  then bit 0, then bit 1, then the magic arrows.
- What each hands over fits its gate. Bit 0 costs three sacks and adds no
  counter. Bit 1 costs three sacks, puts ten in `$D7` and redraws the
  count's indicator (`$CCDD`-`$CCEA`). A magic arrow costs three sacks,
  does `INC $D6` (`$CD2A`) and redraws the magic-arrow pictures (`$CD2C`).
- **Two kinds of arrow, in two counters.** The ordinary ones are `$D7`: ten
  to a quiver, one spent per bow attack, and worth nothing once it reaches
  zero, when the attack falls back to the sword. The magic ones are `$D6`:
  only ever incremented (`$CD2A`), never spent — no other instruction names
  `$D6` as its target, and `clear_zero_page`'s loop at `$421E`, which
  zeroes `$02`-`$FF` when a game is armed, clears it — and it tops out at
  three, which is what `$CCFE` refuses to pass.
- **The win.** `win_test` at `$8F2C`-`$8F44` puts `$D3` = 1 and `$D4` =
  `$FF` when `$D6` reads three and Robin stands at `$88` = `$07` and `$87`
  = `$09`. Losing the last life puts `$D3` = 1 and `$D4` = 0 instead
  (`$9F9D`-`$9FA5`), and so does holding CTRL (`ctrl_ends_run`,
  `$8F17`-`$8F29`), so the pair says which ending to run, and three magic
  arrows at one place in the forest is the winning one. Its three tests are
  the whole of it: `$8EF6` calls it once a pass of the play loop, and
  nothing else is asked - not a life, not the sword, not the bow. The
  documentation says what the room is: the tournament at Nottingham
  castle, where the prize is the Sheriff's silver arrow and the three
  charmed arrows keep Robin from being recognised. The map names picture
  33 for that cell (`$EA61` reads `$21`), and the emulator's capture of the
  screen (`work/screens/07_09.bin`) shows a masonry wall with a green
  arched door, inside the built-up region the montage reads as rooms (rows
  2 to 10, columns 5 to 12).
- **Nothing else in the ending is conditional.** Nine scenarios were run
  from a play snapshot with `work/win_condition.py`, which pokes the
  three values the test reads and arms a checkpoint on every store to
  `$D4` (*live*). With 0, 1 or 2 arrows on the cell nothing happens at
  all: no message, no barrier, no death, and `$D3` stays 0, so the play
  loop runs on. One column short (8, 7), one row short (9, 6) and three
  arrows anywhere else are the same nothing. Three arrows on the cell is
  the win, and the pass that wins stops at `$8F46`, the instruction after
  the store. Three arrows with no energy left on the last life also wins:
  `$8EF6` calls the win test after the death test in the same pass, so
  `lose_life` writes 0 to `$D4` at `$9FA5` and `$8F44` writes `$FF` over
  it before the loop compares `$D3`.
- **The winning room's picture is on nine screens.** Picture 33 is the
  map cell's content at six places - row 3 columns 8 and 12, row 4 column
  6, row 7 columns 6 and 9, row 9 column 8 - and its mirrored twin `$A1`
  at row 4 columns 10 and 11 and row 7 column 7; `$E7D5` is the 31 (cell,
  block) pairs that build it wherever it is named, and each of the nine
  screens draws its own column list over it (row 7 column 9's adds one
  block). Only row 7 column 9 wins, so what marks the winning room is its
  place in the map, not its picture.
- **The ending screen is the game-over panel with its first row changed.**
  `end_of_run` at `$AEFE` reads `$D4` at `$AF16`; non-zero and it moves
  the panel's first word at `$AE78`/`$AE79` to `$AE82`, the
  "CONGRATULATIONS" descriptor, and jumps to `game_over_panel` at `$AF31`;
  zero and it puts `$AE98`, "GAME OVER", there and falls into it. The
  panel draws the same five rows, the same frame, the magic-arrow count,
  "area covered" and "overall", then the "press fire" wait. So a winning
  run ends on the panel a lost one ends on, with "GAME OVER" replaced by
  "CONGRATULATIONS" - nothing else is drawn, which is what the *longplay*
  shows: the screen changes and the run is over.
- **The panel's five rows, and the frame round them.** `$AE77` holds the
  count, 5, copied over the `CPX` operand at `$AF4E`; `$AE78`-`$AE81` hold
  the five row addresses as words, low byte first, which the loop reads at
  `$AF3D` and `$AF42` with X stepping by two. The call after the loop,
  `ending_lines` at `$AF77`, paints the frame: `$0C` into the forty
  colour-RAM bytes of the top screen row at `$D800` and of the bottom at
  `$DBC0`, then into the first and last byte of each of the first
  twenty-four rows, and then four lines through `line_draw` from the
  endpoint pairs at `$AF61` - (0,0) to (159,0), (0,199) to (159,199),
  (0,0) to (0,199) and (159,0) to (159,199), the four edges of the bitmap
  at `$2000`. The plotter writes a lit pixel only here: `pixel_plot` at
  `$A9CF` masks a pixel's two bits away, so the lines of the title menu's
  wipe, `title_fan_wipe` at `$AA19` (`line_draw`'s only other caller), rub
  pixels out, and `ending_lines` patches the mask instruction at `$AA0B`
  to `ORA $AA11,X` before its first line and back to `AND $AA15,X` after
  its last.
- The two mask tables sit beside the plotter: `$AA11`-`$AA14` is `$C0`,
  `$30`, `$0C`, `$03`, one per pixel of a byte, and `$AA15`-`$AA18` is
  their complement, `$3F`, `$CF`, `$F3`, `$FC`. The instruction at `$AA0B`
  picks the table and the column's low two bits the mask in it.
  `pixel_plot` reaches its byte with the column shifted right twice and
  multiplied by eight (a column of 128 or more first loses 128 and moves
  the address on by 256), so the bitmap is held as 40 four-pixel strips of
  eight rows each; the row divided by eight chooses one of the 25 words at
  `$982D`, 320 bytes apart from `$2000` to `$3E00`, and its low three bits
  are added to that base.
- The magic-arrow count is drawn through the numeral table at `$F0D4`,
  indexed by `$D6` times two (`$AFE2`-`$AFF0`), so the display changes with
  every arrow bought: entries 0 to 3 of that table are the digits 0 to 3,
  drawn at rows 8 and 9 from column 34. `$C705` prints the same count a
  second way, as one arrow picture per arrow held, stacked at the bottom
  left (`facts.md`, "The status panel").
- `$5D` is the lives counter. `$8E28` sets it to three, `$9F99` takes one
  off when the energy `$F7` runs out (above), and `$C656` adds one back at
  the extra-life pickup, `$C658`-`$C65E` stopping it at nine.
- The documentation names the stages this order produces: the Ent sells the
  sword, then the bow and the quiver, and the three magic arrows are three
  sacks of gold each and the win condition (`features.md`). The code agrees
  on the order, on three, and on three sacks. No name in the binary says
  which bit is which: the order makes bit 0 the sword and bit 1 the bow,
  and the code agrees, bit 1 being the weapon that spends `$D7` and whose
  attack ends by launching the flying object.
- **The staff and the sword kill alike.** `$AA` = 4 (no weapon) and
  `$AA` = 8 (the sword) run steppers that share their first 49 bytes and
  the same strike block, ten cells at the same place beside Robin, so the
  only difference is the pictures shown. *Live* (`test_scenes.js`, check
  3b): the swing scene run with `$A9` = 0 and with `$A9` = 1, a soldier
  walking in from the left, fells him on the same frame both times. The
  unarmed pictures (entries 4 to 7 of the table at `$83E5`) show a brown
  staff, which Computer Gamer's review (February 1986, page 78) calls a
  quarterstaff.
- **A swing reaches a soldier only from the path's height.** The
  soldiers' death test reads character row 12, and the strike block is
  placed from Robin's y at `$76`, so a kill needs y from 56 to 95. *Live*:
  with `RW.goto` putting Robin at y 46 (the bank above the path; y 42 to
  46 settle at 46), the soldier walks under the blade unhurt and Robin's
  energy stays 38, since neither the bolt test nor the hedgehog's reaches
  him there.

## Data tables

- `symbols.json` holds 169 blocks and 1,885 symbols: 1,013 named, and 872
  with the disassembler's own `b_`, `f_`, `a_`, `r_` and `j_` names.
- `$D000`-`$DFFF` is the I/O area to the CPU at play, not memory, and no
  buffer is ever read from under it. `$01` reads `$35` in `work/play.vsf`
  (the port holds `$35` with direction `$2F`) — LORAM on, HIRAM off,
  CHAREN on — so a read in the range answers from the chips: the VIC's
  registers at `$D000` to `$D02E`, mirrored every 64 bytes through
  `$D3FF`; the SID's at `$D400` to `$D41C`, mirrored every 32 through
  `$D7FF`; colour RAM at `$D800`-`$DBFF`, which holds the screen's colour
  cells; the two CIAs at `$DC00` and `$DD00`; and the expansion port's
  pages at `$DE00` and `$DF00`. The `STA $01` at `$8CBE` is the only one
  in the game's own code: it turns the `$37` it finds into `$35`, clearing
  HIRAM, setting LORAM and leaving CHAREN alone, so the machine never
  banks the I/O out. The image's other stores to `$01` lie in code the
  game never runs: the loading stages at `$0175`, `$0924` and `$09DE`, and
  the loader's leftovers at `$FF3F`, `$FF67`, `$FFAD`, `$FFB5` and
  `$FFC0`.
- The RAM under the I/O area holds bytes the CPU cannot see in play, there
  already at the hand-over (`work/entry.vsf`): the 1,512 bytes at
  `$D639`-`$DC20`, the same as `$BCCE`-`$C2B5` (`$196B` lower; "The things
  lying in the wood"), and at `$DDFB`-`$DFFF` the same bytes as
  `$C4A6`-`$C6AA`, `$1955` lower. An address in those ranges that a byte
  search turns up, such as a `JSR $C7C0` at `$DF9B` or an `INC $5D` at
  `$DFAB`, is one of these copies, not code the game runs.

## The map, and how a screen is drawn

The forest is one 16 by 20 grid of screens, and every screen is drawn from
a list of picture blocks out of a library the whole game shares. The map,
its row pointers, the picture lists and the wood's row lists live in the
RAM under the KERNAL ROM (`$E000`-`$F04D`), which the game banks out
(`$01` = `$35`); `$FFFA`-`$FFFF` there holds the game's own three vectors
(`$8C80`, `$8C80`, `$8CCC`), not the KERNAL's. The two pointer tables at
`$126C` and `$1294`, the block table and the blocks (`$43BC`-`$682C`) are
in ordinary RAM.

| Thing | Where | What |
|---|---|---|
| The map's row pointers | `$E9C0`-`$E9E7` | 20 words (`map_row_pointers`), one per row of the map, each pointing at that row's 16 bytes: `$E9E8` + 16 × row |
| The map | `$E9E8`-`$EB27` | 16 bytes a row for 20 rows, 320 screens (`wood_map`, row 0, then `wood_map_row_01` to `wood_map_row_19`): the number of the picture the screen is drawn from, with bit 7 asking for the mirrored copy. 37 of the 41 pictures are named (29, 30, 39 and 40 never are), 114 screens name theirs with bit 7 set, and two cells read `$FF`, which names picture `$7F` |
| Screen pictures | `$1294`-`$12E5` | 41 words, one per picture, pointing into the lists from `$E000` to `$E9BC`, each a count and that many (cell, block) pairs (`picture_list_00` to `picture_list_40`) |
| The wood's row lists | `$126C`-`$1293`, `$EB28`-`$F04D` | 20 words at `$126C` (`wood_row_table`), one a map row, pointing at that row's 16 column lists from `$EB28`; a column list is a count and that many (cell, block) pairs (`wood_row_00` to `wood_row_15`) |
| Picture blocks | `$43BC`-`$4465` | 85 words, block 0 to 84, pointing into the blocks at `$4466`-`$682C` |
| The covered map | `$1C70`-`$1C83` | 20 bytes, one a map row, a bit per pair of map columns: what the game-over panel's "area covered" counts |
| The panel's lettering | `$AE77`-`$AEFD` | a count, five words, and six descriptors (the five rows and the win's first row): column, row, letter count, four colour bytes, then indexes into the letter pictures at `$F0A0` |

- **The index pair.** `$87` is the map's column, 0 to 15, wrapped with
  `AND #$0F` when a step right or left carries Robin off the screen
  (`$9946`-`$994D` and `$9966`-`$996D`); `$88` is its row, 0 to 19,
  wrapped against 20 going down (`$992A`-`$9932`) and from below 0 to 19
  going up (`$990C`-`$9914`). `$8C` and `$8D` are the position within the
  screen: `$8C` wraps from 148 to 1 going right and from 0 to 147 going
  left, `$8D` from 100 to 11 going down and from 10 to 99 going up.
- **Choosing the picture.** `$9206`-`$921D` takes the row's pointer from
  `$E9C0`, adds the column `$87`, reads the byte there and stores it in
  `$89`; `$929C`-`$92C0` then turns `$89` into a list, its low seven bits
  as the picture number and bit 7 as a mirror flag kept in `$86`.
- **A list.** A count, then that many pairs of a cell and a block number.
  `draw_list` at `$92C1` walks them and `draw_picture_block` at `$8FC7`
  draws each one: the block in A, the cell in X, whose high five bits are
  the character row and low three bits one of eight block columns, each
  five cells wide. On a mirrored screen the block column is turned round
  (7 minus it, `$8FD4`-`$8FDD`), and the block's picture is flipped when
  the screen's flag in `$86` exclusive-or'd with bit 7 of the block's own
  number is set, so a mirrored screen flips every block it names and a
  block can flip itself (`$9011`-`$9021`).
- **A second list a wood screen draws.** `$9222` sends a map row below 16
  on to `$9228`, which reads that row's word from `wood_row_table` at
  `$126C`, steps the pointer past one whole column list per map column
  with `list_next` (`$92DE`, called from the loop at `$9238`; a list is its
  count byte and two bytes a pair) and then draws the one it lands on
  through `draw_list` (`$9241`): so a row's 16 lists are one per column,
  drawn over the picture with the screen's mirror flag still in `$86`, and
  before the marks the game puts on (`$9244` clears `$86` first). Rows 16
  to 19 branch to `$9244` instead and draw no second list, which is why
  their words in the table, `$F04E`, `$F3C8`, `$F5D6` and `$F754`, can
  point past the end of the row lists - into the small digit pictures at
  `$F04E` and the letter pictures from `$F108` - without any harm.
- **A block.** Its first byte holds two counts: the high nibble is the
  block's width in cells, eight bytes each, and the low nibble the number
  of rows. The high nibble is 5 in all 82 blocks, so a row is always 40
  bytes and a block is 1 to 4 rows. Then a colour byte. Below `$10` it is
  the colour-RAM colour (the %11 pixels) of the whole block, and 5 × rows
  screen-matrix bytes follow, one a cell (27 blocks); from `$10` its low
  nibble is that colour and a single screen-matrix byte follows for every
  cell (55 blocks). A screen-matrix byte gives the %01 pixels its high
  nibble's colour and the %10 pixels its low nibble's. Then come 40 × rows
  bytes of picture. Header plus picture lands every one of the 81 block
  boundaries exactly on the next block, which is what makes the lengths
  certain; blocks 40, 41 and 42
  share one picture at `$57EA`, and blocks 83 and 84 another at `$67D1`,
  so 85 numbers name 82 pictures.
- **The lists are contiguous, and name nothing past the library.** The 41
  picture lists hold 1,226 pairs and the last one ends on `$E9BD`, the
  byte after them, where three `$FF` bytes sit: `$8DA2` stops there when it
  rebuilds the table at `$1294` from the lists themselves, which is why that
  table is junk in the hand-over image and pointers in play. The 256
  column lists of map rows 0 to 15 hold 531 pairs, and every row's last
  list ends on the next row's first byte, from `$EB28` to `$F04D`. The highest block number
  in either is 83, so no list asks for a block past the 85-word table:
  masking bit 7 off a number could name 85 to 127, and nothing does.
- **Drawing it.** `draw_picture_block` at `$8FC7` draws one block: it
  copies the block's rows to `$1000` (the store at `$90A7`, whose operand
  `$9099`-`$90A0` sets to `$1000`) and its cell bytes to `$10C8`, flips the
  rows through `mirror_picture_block` (`$9597`) when the block is to be
  mirrored, copies them into the picture at the address the cell gives,
  forty bytes to a character row of five cells, and writes the colours
  into the shadow video matrix at `$1394` and the colour-RAM shadow at
  `$1664`, `$02D0` above it. `draw_screen` at `$918F` copies the first 18
  rows of both shadows to `$0400` and `$D800` at the end of a screen's
  draw (`$9261`-`$928A`), unless a wipe is pending (`$F9`, `$925C`). The
  word tables from `$8F75` to `$8FC6` give the block a bitmap address and
  a matrix-shadow address for each of the eight block columns, and the
  matrix offset of each of the 25 character rows; `$8FC0` lies inside them
  and is not a routine. Before any block is drawn, `draw_screen` zeroes
  `$2280`-`$367F`, character rows 2 to 17 of the bitmap, with the 32
  stores of its loop at `$919E`-`$91FB`.
- **The picture is stored a tile at a time, not a scanline at a time.** One
  byte written at `$2005` with the processor stopped changes the eight pixels
  of the sixth line of the tile at row 0, column 0, and a byte at `$2000 + 41
  x 8` does the same for the first line of the tile at row 1, column 1. So
  tile (row, column) is the eight bytes at `$2000 + (row x 40 + column) x 8`,
  one byte to a line of it, four fat pixels across, and `$2000 + 40 x 40` is
  the first line of the tile at row 5, column 0. Each tile's %11 colour is
  the colour RAM byte at `$D800 + row x 40 + column`: setting that byte to 6
  turned the twelve %11 pixels of tile 0, 0 blue and nothing else. The %01
  and %10 pixels take the high and low nibble of the screen-matrix byte at
  `$0400 + row x 40 + column`, which the blocks' cell bytes fill, not
  `$D022`/`$D023`: written into the picture, a byte of `$55` shows one colour
  and `$AA` another across the whole tile, and poking `$D022` or `$D023` at 6
  changes neither. Measured on the play snapshot with the processor parked
  in a `JMP` of its own.
- **The pages run the game, not a copy of it.** `reference/robin-page.js`
  draws a screen by calling `screen_setup` (`$8D31`) once and `draw_screen`
  (`$918F`) for the screen asked for, on the kit's 6502 over the listing's
  bytes, with the three landmarks' screen records (`$20`-`$25`) set to `$FF`
  so that no hut, Ent or start hollow is drawn: 318 of the 320 screens draw,
  and the two `$FF` cells below do not. Its scenes boot the whole game from
  `$4000` in `kit/c64/machine.js` after putting back 86 bytes the game had
  written into its own code by the time of the play snapshot
  (`RW.HANDOVER`, read off `work/entry.vsf`): from the listing's bytes alone
  the start-up builds the hedgehog's row table a row too low. `test_scenes.js`
  holds every scene to the outcome its page reports.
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
- **The two `$FF` cells could not be drawn.** Two cells of the map read
  `$FF`, rows 5 and 6 of column 9, and name picture `$7F`, which has no
  list: its word would sit at `$1392`, past the 41 at `$1294`, and reads
  `$0000`. Put on either cell, the whole machine runs `draw_list` on the
  zero page and stops on the undefined opcode `$42` at `$958D`, which locks
  the processor until a reset. No walk reaches them: every neighbour's
  scenery closes the side that faces them (Maps, Discoveries "crash-cells").
- **The four pictures the map never names.** Pictures 29, 30, 39 and 40
  have complete lists, and `draw_screen` draws each when a map byte is
  made to name it (`levels.html`, "Unused pictures"). 29 and 30 are the
  castle's brown wall over a riverbank with a red door and blue windows,
  39 the same wall with a green door in a grey arch; the brown wall the map
  uses, pictures 25 to 28 on row 11, has no door. Picture 40 is four
  pairs, blocks `$1C` to `$1F` at cells `$1B`, `$1C`, `$3B` and `$3C`:
  the seller's four blocks, the ones `draw_mark_shop` draws from its
  script at `$9386` onto the shop's screen.
- **The winning room's picture is used nine times.** Picture 33 is the
  picture of nine castle screens, and the only scenery that sets row 7,
  column 9 apart from the other eight is its extra list's block `$50`, a
  strip of rubble across the foot of the door at cell `$43`; block `$50` is
  used on four other screens of the wood too.

## The wood as a map

- **Every screen can be drawn on its own.** `draw_screen` (`$918F`) needs
  only the map column `$87` and row `$88`. `work/woods.py` pokes the two,
  sets `$8F` so that `redraw_if_asked` (`$8F01`) calls it, waits while
  `$99` is 1 (`draw_screen` raises it at `$9196` and clears it at `$9299`),
  and keeps the bitmap, the video matrix, colour RAM and the three
  multicolour registers in `work/screens/`; `--render` lays them out 16 by
  20 with the north at the top, in `work/woods.png`, each cropped to
  character rows 2 to 17. Each draw ends in `screen_arm` (`$9319`), which
  draws the small and the big thing lying on the screen
  (`place_small_items` at `$C357`, `place_big_items` at `$C565`) and the
  special screen's figure (`draw_special_figure`, `$BE5D`), so those are
  in the picture, and sets the screen's bit in the covered map
  (`mark_area`, `$CDA6`). The two `$FF` cells, rows 5 and 6 of column 9,
  name picture `$7F`, which has no list ("The map, and how a screen is
  drawn", "The two `$FF` cells could not be drawn").
- **Rows 0 and 1 are drawn into without being cleared.** `draw_screen`
  zeroes bitmap rows 2 to 17 (`$2280`-`$367F`) and, through
  `clear_screen_shadows` (`$4332`), the first eighteen rows of the matrix
  and colour RAM and their shadows. Its lists also put blocks in rows 0
  and 1 - 290 of the picture lists' pairs and 60 of the column lists'
  start there - and those two bitmap rows are never cleared, so where no
  block covers them they keep the previous screen's bytes, under matrix
  and colour-RAM bytes of 0: black, on the black background (`$D021` = 0).
  No list reaches below row 17, so rows 18 to 24, the ground band and the
  status strip, are left alone by a screen's draw.
- **What the map shows.** The map holds 70 different bytes: 37 of the 41
  picture numbers, most of them both plain and with bit 7 set (29, 30, 39
  and 40 are never named), and the two `$FF` cells; 114 cells besides
  those two name their picture with bit 7 set. Drawn by the game's own
  `draw_screen`, most of the wood is forest. One built-up region stands
  out: map rows 3 to 10, columns 6 to 13, the only cells that name
  pictures 31 to 38 (`$1F`-`$26`, plain or mirrored), drawn as walls of
  stone and brick outlining rooms with arched doors. Below it, row 11 of
  columns 6 to 13 (pictures 25 to 28, named nowhere else) is a band of
  stone wall, with a gate at column 11 that the column list of that screen
  draws (blocks `$48`-`$4B`). The region is drawn in two colourings: the
  twenty-six screens `screen_is_recoloured` (`$9442`) finds in its table at
  `$9428` - rows 4 to 8 of columns 10 to 13, and columns 12 and 13 of rows
  3, 9 and 10 - go through `colour_numbers_to_vic` (`$94CC`), which turns
  their colours to blue and purple, and the rest keeps grey stone with
  green, red and blue doors. The ending's cell, row 7, column 9 (picture
  33), is in the grey part. The code names neither part: whether the blue
  part is C64-Wiki's blue castle, where its yellow-red castle is, and
  where the archery ground sits, is open.
- **The first figure of the pair, drawn.** `character_a_draw` (`$B4E4`)
  returns at once unless `$1D17` is Robin's row (`$B4E4`-`$B4EB`), and
  draws the first figure only when the low nibble of `$1D19` is his column
  (`$B4EC`-`$B4F3`); otherwise it goes on to the second. It fills a sprite
  record at `$B0AB` with kind 2, the x from `$1D18`, y `$78` and colour
  `$02`, red, which the sprite multicolours brown (`$D025` = 9) and light
  red (`$D026` = 10) join: a figure 24 pixels wide and 34 lines tall, two
  sprites one above the other. Its picture goes into the window
  `sprite_window_low` (`$97`) points at: `$B52C`-`$B534` zero the window's
  first 24 bytes, `$B536`-`$B544` copy `$68` (104) bytes after them from
  the picture whose address `$B520`-`$B529` patch into the `lda` at `$B53B`
  out of the word table at `$69E5`, `character_mirror` (`$B622`) turns it
  round, and `$B549`-`$B554` move the pointer on `$80`, so the second
  figure's draw that follows (`character_b_draw`, `$B704`) fills the next
  window. The windows are the 128-byte buffers at `$1934`, `$19B4` and
  `$1A34`, one a pair of sprites, which `place_figure_sprites` copies to
  the sprite data at `$0880`, `$0900` and `$0980`. The four pictures are at
  `$6EDD`, `$6F45`, `$6FAD` and `$7015`, 104 bytes each, 3 bytes a row
  ("The second character, and the others").
- **The pair in `work/play.vsf`.** `$1D17` = 2 (row 2), `$1D18` = `$60`,
  `$1D19` = `$3B` (column 11, picture 3, so `$7015`) and `$1D1A` = `$84`;
  `$1BCC` = `$0B` (column 11), `$1BCD` = `$56` and `$1BCE` = `$B0`; `$FB`
  = 0 and `$FC` = 1. Robin is on row 13, column 2, so neither figure is on
  his screen.
- **The Bishop's two sacks of gold are a flag, and the pair's placing
  sets it.** `place_characters` (`$B48D`) places the pair - a row from one
  random byte, one of that row's six records for its column and x ("The
  second character, and the others") - and then sets `$FC` = 1 and `$FB`
  = 0 (`$B4DB`-`$B4E1`). The one instruction that reads `$FC` is `$CF7F`,
  in the second figure's corpse draw (`$CF0D`, reached from
  `character_b_draw` through `$CED6` when `$FB` is 7): it clears `$FC` and
  calls `carried_list_add` (`$CBF1`) twice with 4 (`$CF87`-`$CF8E`), which
  puts two kind-4 entries - two sacks of gold - at the front of the
  carried list at `$1C84`. So the pay is for the second figure's death,
  at most once a placing. `character_a_step` places the pair again at a
  screen edge when `$FB` is 7 (`$B578`, `$B5BE`) and at the end of the
  first figure's walk while `$FB` is not zero (`$B615`), and each placing
  sets the flag again.
- **Which figure can die, and to what.** Only the second.
  `character_b_column_test` (`$CE8B`), once a pass from `$8E9F`, calls
  `character_b_hit_test` (`$CE9C`) when the low nibble of `$1BCC` is
  Robin's column and `$FB` is zero. That test reads the screen-matrix cell
  of row 12 under the figure (`$05E0` + `$1BCD` / 4, less one when that is
  not zero) and starts the fall (`$FB` = 1) when it holds `$A9`, the byte
  `strike_block` writes into the ten cells a swing covers (`$9E07`-`$9E0C`),
  or when Robin's flying object is in that column or one either side, on
  rows `$0B` to `$0F`, with `$DF` set. So any swing that covers it, and
  the bow's object, kill the second figure. `hit_test_characters`
  (`$BA70`) walks only the three slot records at `$1BB4`, `$1BB8` and
  `$1BBC`, and the first figure has no hit test at all ("The second
  character, and the others"). *Longplay*: killing the guard and not the
  Bishop was paid two sacks, which is what `$FC` says.
- **A capture is not a walk.** A picture holds what one draw of the
  screen puts in the bitmap. The figures - Robin, the slot characters, the
  pair and the Hermit - are sprites, and the hedgehog and the soldiers'
  shots are painted into the bitmap by the play loop and the interrupt as
  they move, so none of them is in these images.

## Sound

- `sfx_voice3` at `$A62B` drives **SID voice 3** only: `$D412` control,
  `$D413` attack/decay, `$D414` sustain/release, `$D40E`/`$D40F`
  frequency low and high (`$A63A`-`$A675`). It is a stepped effect, not a
  tune: a sound number in `$5A` seeds it once, and on every call the
  frequency's high byte, kept at `$A679`, has the step at `$A67A` added
  until it reaches zero. The interrupt calls it at `$8CF0`, once a frame.
- **The music is two voices over twenty-one tunes.** `music_frame` at
  `$A0F2` runs from the interrupt at `$8CF3`, once a frame (`$8D24` puts
  the raster interrupt on line `$C8`). It moves the tune on only when
  `$46` holds a tune number: `music_tune_setup` at `$A083` then takes that
  tune's ten-byte record from `$A235` at ten times (tune - 1) and patches
  the player's own operands and zero page - voice 2's note table pointer
  (`$A147`/`$A148`), voice 1's (`$A12C`/`$A12D`), the steps `$4A`, the
  frames a step lasts `$48`, both attack/decay registers (`$D40C`,
  `$D405`), the flags `$47` and the tune to come `$A169` - after which
  `$46` is `$80`, so a record is read once. The per-frame part then counts
  frames against `$48` and, on each step, writes **voice 1**'s frequency
  (`$D400`/`$D401`) and control (`$D404`) and **voice 2**'s
  (`$D407`/`$D408`/`$D40B`), each followed by an `INC` of its control
  register to retrigger the gate. `$47` at zero stops the stepping:
  `music_frame` clears it itself when voice 2's waveform byte `$4F` has
  the pulse bit and `$53` is zero (`$A0F2`-`$A0FE`), and at the end of
  every tune (`$A170`), before the next record applies.
- **Two things outside the player decide whether a tune is heard.** The
  first is the volume: the player writes `$D418` nowhere. `sound_init` at
  `$8DD3` writes it twice, zero in its loop over `$D400`-`$D41C` (`$8DDA`)
  and then `$1F` (`$8DE9`), and the only other store is `$094B`, in the
  leftover tape-save code in the sprite windows, which nothing runs. So a
  run of the player without the set-up is silent whatever notes it
  writes. The second is the gate: the `INC` that retriggers a voice reads
  its control register before it writes, and the chip answers no register
  in `$D400`-`$D418`, so the read hands back the data bus, the last value
  written, which is the waveform byte the `STA` at `$A140` (voice 1) or
  `$A159` (voice 2) has just stored. A player whose read answers 0 leaves
  the control register at `$01` - gate on, no waveform chosen, silence -
  where the chip gets `$41`, pulse with the gate on. `sound_init` leaves
  `$4A` = `$80`, `$4E` = `$20`, `$4F` = `$40` and `$50` = `$10` behind
  it, and every record then sets `$4F` and `$50` to `$40`, the pulse
  waveform, since all twenty-one have bits 0 and 1 of their flag byte
  clear (`$A0CF`-`$A0E5`). `title_menu` primes the rest at
  `$A8B8`-`$A8C2`: `$47` = 1, `$53` = `$FF` and `$46` = 1.
- **The frequencies are one table of 77 semitones**, high bytes at
  `$A19B` and low at `$A1E8`, from `$0226` (32.3 Hz) upward, with entry
  12 exactly twice entry 0. The player reads both twelve entries in - the
  loads at `$A130` and `$A14B` take the low byte from `$A1F4`, those at
  `$A138` and `$A151` the high byte from `$A1A7` - so note number n plays
  entry n + 12. Entry 12, `$044C`, is C2 and 22 cents flat on the PAL
  clock; note 1, the lowest a tune names, is the semitone above it, and
  the highest is `$25`. On the PAL clock every entry is 11 to 24 cents
  flat of the equal-tempered note at A = 440 Hz; the NTSC clock runs 3.8 %
  faster, which puts every entry 41 to 53 cents sharp, so PAL is the clock
  the table is tuned for. Voice 1's low byte goes through `EOR #$10` and
  voice 2's does not, which detunes the two voices against each other by
  up to 24 cents each way over the notes the tunes use, the sign following
  bit 4 of the value.
- **A note table is one byte a step**: a note number into the frequency
  table, or a 0 for a step that leaves that voice on the note it already
  has. Tunes share them - `$A307` and `$A31F` are voice 2's and voice 1's
  line for tunes 1, 2, 4, 8 and 10 - and the 21 tables run from `$A307` to
  `$A62A` with no gap between them, each named in `symbols.json`.
- **The tunes chain.** Each record's last byte is the tune to play next,
  and the bytes make two loops, tunes 1 to 10 back to 1 and 12 to 20 back
  to 12; tune 21 hands on to 12. Tune 11 is twelve steps that name no note
  and hands on to 1, but no record names it and no store sets it, so it is
  never played. Two stores set a tune number from outside the player:
  `title_menu` sets `$46` to 1 at `$A8C2` as it draws the menu, and
  choosing 4 START GAME sets it to `$15`, tune 21, at `$A8FC`, before
  `title_fan_wipe` and `play_game`. So the first loop plays at the title
  menu and the second through a game. A step lasts `$48` frames - 6 for
  tunes 1 to 11, 8 for 12 to 20, 9 for 21 - so a 24-step tune of the first
  loop runs about 2.9 seconds and tune 7, at 96 steps, about 11.5.
- **The play snapshot is playing tune 13.** In `work/play.vsf` the reader
  operands hold `$A4F3` and `$A493`, the lines tunes 12 and 13 share, its
  `$A169` holds `$0E`, the next-tune byte record 13 alone has, and its
  `$46` is `$80`, so a record has been applied and none is waiting. The
  hand-over snapshot holds `$A307` in both operands - the image's own
  bytes - with `$A169` and `$46` at zero: nothing plays until a store
  names a tune.
- Who wrote the music is open: the code names no author, Gamebase64
  credits Fred Gray and the retrogames.biz page names Odin Computer
  Graphics.

## The code the executed-address map found

- **The listing types 14,677 bytes as code** (the ledger's count,
  `kit/scripts/coverage.py`). A VICE session that booted, started a
  game, walked across four screen edges and fought recorded 6,678 bytes
  executed in 134 runs (`codemap.json`, `kit/c64/codemap.py`), and
  `check_listing.py` finds none of them typed as data.
- **What runs a game.** `play_game` (`$8E54`) starts a game and runs it,
  and its only caller is the title menu at `$A901`. `new_game` (`$9A0D`)
  clears the two sprites and puts Robin at one of the four places the
  table at `$975D` names, chosen by `$4003 & 3`; then `random_spot`
  (`$93BF`) chooses the screens the three landmarks and the Hermit stand
  on, `reset_characters` (`$B1F2`) spawns the characters of the three
  rows, `status_panel_draw` and `status_strip_draw` (`$C668`) draw the
  ground band and the status strip, `draw_screen` (`$918F`) the picture,
  and `screen_wipe` (`$AA66`) follows with `hedgehog_seek_by_row`
  (`$BDFC`) and `screen_arm` (`$9319`). `$8CFE` (`play_tick_gate`) is 1
  except while a screen is drawn: it is the operand byte of the
  `LDA #$01` at `$8CFD`, and the `BEQ` at `$8CFF` tests it, so a 0 skips
  the `JSR` to `play_tick` and a 1 takes it. Three pairs of writes turn
  it: `$8E61`/`$8E89` around the first `draw_screen`, `$8F07`/`$8F13` in
  `redraw_if_asked`, and `$BF97` in `special_figure_done`, which closes it
  when the special figure's scene sends two characters for Robin, with
  `$BFFF` at the end of `warp_place`, which opens it again after the blank
  and the move to column 11, row 6. The loop that follows is the game:
  each update in turn, once a pass, with `redraw_if_asked` (`$8F01`)
  between them to redraw when `$8F` asks, until `$D3` is set - `$D4` =
  `$FF` from `win_test` (`$8F44`), 0 from `lose_life` on the last life
  (`$9FA5`) or from `ctrl_ends_run` (`$8F29`). A new screen is not a call
  of `play_game`: `request_screen_draw` (`$9185`) sets `$8F` when Robin
  steps over an edge (`$98CC` is the only caller) and `redraw_if_asked`
  then calls `draw_screen` alone. `screen_wipe` copies column n and column
  `$27`-n in from both edges, twenty passes, `column_copy` (`$AA9F`)
  copying one 18-cell column of the screen matrix and of colour RAM from
  their shadows at `$1394` and `$1664`, a row at a time (four pointers
  stepped 40 bytes), and `$5A` = `$80` is its sound.
- **`play_tick` at `$985F` is the frame of play.** The interrupt reaches
  it at `$8D01`, once a frame, when `$8CFE` lets it and `$B8` is set. It
  zeroes `$37`, runs `harm_test`, and then branches three ways: with `$DF`
  set the flying object runs through `run_object` and the tick jumps to
  its walking tail; otherwise a swing under way (`$A8`) runs through
  `run_attack` and the tick returns; otherwise, with bit 4 of `$2F` held,
  `start_attack` starts one. The tail writes the four direction bits of
  `$2F` into the immediates at `$9896` and `$98AE`. When they differ from
  `$94` it keeps them there, sets `$74` to `$FF`, takes the walk's kind
  from `walk_kinds` (`$97DF`) into `$93` and its frame list from
  `$97BF`/`$97C0` into `$95`/`$96`. Either way it patches the step routine
  for the direction from `$979F`/`$97A0` into the `jsr` at `$98C5` and
  runs it on copies of `$75` and `$76` in `$8C` and `$8D`; a step over an
  edge asks for a new screen, and otherwise the next walk picture is drawn
  and the step kept unless `read_cells_at_feet` refuses it (`$98EA`).
- **The ground band is copied, not drawn.** `status_panel_draw` at `$A67C`
  draws character rows 18 and 19, the band at the foot of the play
  screen, with its right half the mirror of its left: 20 colour bytes each
  from `$696D` and `$6981` into the screen matrix at `$06D0`/`$06F8` and
  from `$6995` and `$69A9` into colour RAM at `$DAD0`/`$DAF8`, and 160
  bitmap bytes each from `$682D` to `$3680` and from `$68CD` to `$37C0`,
  the left half of each row. `panel_shift_copy` (`$A710`) then copies the
  same 160 bytes again a cell at a time from `$37B8` and `$38F8` down, so
  the cells land in reverse order in `$3720`-`$37BF` and `$3860`-`$38FF`,
  the right halves; those 320 bytes go through the 256-byte table at
  `$0300`, which reverses the pixels in each byte; and the colour bytes
  go in reversed at `$06E4`, `$070C`, `$DAE4` and `$DB0C`. The band is
  orange, white and dark grey (colours 8, 1 and 11).
- **The title menu is a loop with a keyboard decode in front of it.**
  `title_menu` at `$A8A0` clears `$B8` and the sprite enable, fills colour
  RAM and the matrix and clears the bitmap (`$40F1`, `$40D2`, `$4190`),
  primes the music and sets tune 1, and draws the menu's text rows, the
  picture of the chosen control (`input_icon_draw`, `$AB38`) and the
  ground band. It waits for fire to be released, then polls `key_or_fire`
  (`$ABC2`) for a code in `$EB`: 0 keeps polling; 4, the 4 key or fire,
  sets tune 21 and calls `title_fan_wipe` (`$AA19`) and `play_game`; 1, 2
  and 3 call `keyboard_mode` (`$AC16`), `redefine_keys` (`$AC26`) and
  `joystick_mode` (`$AC1E`) through the word table at `$A905`, whose entry
  `$A8E2`-`$A8EB` patch into the `jsr` at `$A8EE`, and after 2 the menu is
  drawn again. `key_or_fire` writes `$DC00` to pick a row and reads
  `$DC01`.
- **The keys can be redefined.** `key_scan` (`$ACE3`) walks the whole
  keyboard, X from `$2F` down, selecting each row from `$AD1A` inverted
  and testing `$DC01` against the mask at `$AD4A` with interrupts off, and
  leaves the first key's code in `$44`; `key_match` (`$AD0A`) compares that
  with the five codes at `$1CD6`. `redefine_keys` fills those five: it
  sets them to `$FF`, then five times waits for a key, turns away one
  already taken, and stores its code at `$1CD6`, its column bit at
  `$4154` and its row bit at `$414F`, one for each of the screen's lines
  LEFT, RIGHT, UP, DOWN and FIRE. The keyboard reading at `$412E`, which
  `read_controls` takes when `$30` is 0, tests those five keys and sets
  `$08`, `$04`, `$01`, `$02` and `$10` in `$2F` for them (`$4159`): the
  bits the walk reads as left, right, up and down, and fire.
- **A line drawer and a pixel plotter.** `line_draw` (`$A923`) draws a
  line between (`$B9`,`$BA`) and (`$BB`,`$BC`) a pixel a step through
  `pixel_plot` (`$A9CF`), which picks the bitmap row from the words at
  `$982D` and the pixel's mask from `$AA15` and ANDs it in, so each line
  clears what it crosses. `title_fan_wipe` (`$AA19`) rubs out the title
  menu with two such lines pivoting on the top centre of the screen, until
  both its counters reach zero or fire is held, then clears the bitmap;
  `ending_lines` (`$AF77`) puts `$0C` in the colour RAM of the screen's top
  and bottom rows and of the first and last cell of each of the first 24
  rows, and draws the four edges of the bitmap with the plotter's `AND`
  patched to an `ORA`.

## Data the ledger does not count

None. The ledger counts 45,117 bytes of the image and every one of them
is described: 14,677 bytes of code and 30,440 of data
(`kit/scripts/coverage.py`), and the listing's last build found no loaded
data outside it (`listing.json` holds no `uncounted` stretch). What it
leaves out it leaves out on purpose, and `game.json` says why for each
range: the release's loading stages at `$080B`-`$08A0`, the zero page,
the tables the game builds at `$0200`-`$03FF` and `$0A00`-`$0FFF`, the
work area at `$1000`-`$1FFF`, the screen matrix at `$0400`, the bitmap at
`$2000` and the I/O area at `$D000`-`$DFFF`.

A counting checkpoint on the stretches the listing named at the time, held
through ten seconds of play from a snapshot with Robin walked up and down
the wood and made to fight, and a second pass of about twenty seconds with
him walked off two screen edges, never touched `$A6BA`-`$B0AA`. The code
agrees: that stretch holds the tail of `status_panel_draw`, the title
menu, the key definition, the line drawer and the screen a run ends on,
and play reaches into it only through `screen_wipe`, which `play_game`
calls as a game starts (`$8E75`) and `warp_draw` after a warp (`$C1D8`).

## The listing's error rate

The contributor's run was made on DeepSeek v4.1 Flash
(`deepseek/deepseek-v4.1-flash`, hosted by Mistral), which is not a
proven model, so the listing was checked by a maintainer (`kit/CHECKING.md`), with checkers on
claude-opus-5-5 that wrote none of it.

- **Sample, seed 61219.** 65 of the listing's 1,032 comments: 60 of the
  951 written one by one and 5 of the 81 comments one script wrote for
  the picture blocks. 36 were wrong, 55.4 % (95 % interval 43.3 % to
  66.8 %). All five picture-block comments listed the wrong pictures and
  rows as the ones that place their block, because the script had misread
  the picture lists' layout; the written ones were wrong in callers,
  counts, colours and what a table holds, and several called the
  release's start-up code what is the game's own. All 36 were corrected.
- **Audit.** Checkers read all 1,032 comments in six address ranges and
  corrected 580 of them, with their labels where a label said less than
  the code; the 81 picture-block comments were rewritten from the lists
  themselves, 661 in all. Every claim in this file, `features.md` and
  `orientation.md` was read against the bytes the same way and corrected
  in place.
- **Sample, seed 61220.** 65 comments drawn the same way after the audit:
  4 were wrong, 6.2 % (95 % interval 2.4 % to 14.8 %): a key counter's
  readers missing one, a sound byte's writers missing two, the special
  screen called the warp's destination, and a hedgehog step said to
  count its phase bits on the step that wraps, which leaves them alone.
  All 4 were corrected, with two more comments that called the special
  screen the warp's destination.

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
| No patch armed | `CR` past the loading sequence's three options | the game runs and its own menu appears. The original tape's game at its title menu (`work/orig-menu.vsf`) holds the same code from `$4000` to `$CF95` as the hand-over (`work/entry.vsf`) but for 39 bytes in 20 runs: the operands and work bytes the game writes as it runs, and the cartridge signature at `$8000`-`$8008`, zeroed in this release; so no trainer patch sits in the code |
| The covered map counts the screens walked | `work/area_probe.py`: `work/play-forest.vsf`, read `$1C70`, hold right across one edge, read it again | at map column 1 of row 16 the row's byte was `$80`; after the crossing to column 2 it was `$C0`, one bit added and every other byte unchanged |
| The map has a screen above and below | `work/rows_probe.py`: `$88` poked to 14, 15, 16 and 17 at column 1, `$8F` set so `$918F` draws it | four different pictures: `$03`, `$96`, `$17` and `$00` |
| Walking north and south | `work/north_probe.py` and `work/ns_probe.py`: up and down held for up to eight presses from `play-forest.vsf` and `play-safe.vsf` | he moved from y 66 to 48 on the first and from 66 to 40 on the second, and down to 86 on the second, then stopped: the scenery refused the edge on both screens, so these two walks did not cross |
| The panel's two counters are `$3E` and `$3F` | `work/area_panel.py`: 16 bits of `$1C70` poked in and `$D6` to 2, the energy and the lives poked down until the run ended, screenshot `work/shots/area-panel.png` | `$3E` 10, `$3F` 6, and the panel drew `area covered 10` and `overall 06` beside `magic arrows 2` |
| The win needs three arrows and one cell | `work/win_condition.py`: `$D6`, `$88` and `$87` poked to each of nine combinations from `work/play-safe.vsf`, a checkpoint armed on every store to `$D4` | 0, 1 and 2 arrows on the cell wrote nothing to `$D4`, so the loop ran on with nothing drawn, said or taken; 3 arrows on it wrote `$FF` at `$8F44` and stopped at `$8F46`; one column short, one row short and three arrows at the start of the wood wrote nothing |
| A win on the last life still wins | `work/win_condition.py`, its last two scenarios: energy `$F7` at 0 and `$5D` at 1, then `$5D` at 2, three arrows on the cell | both won. On the last life the first store to `$D4` in the pass is `lose_life`'s 0 at `$9FA5`, and the win test's `$FF` at `$8F44` follows it before the loop reads `$D3` |

## Operands the routines write into themselves

Seven bytes inside the code are not instructions of their own: each is
the immediate or address operand of an instruction that a store earlier
in the routine overwrites, so read as instructions of their own they
give nonsense:

| Byte | Written by | Sets |
|---|---|---|
| `$B408` | `$B3F9` | the `ldx` at `$B407`: the record offset of the character being drawn, its number times four; `character_fall` (`$BAF1`) and `draw_corpse` (`$BB1E`) load the same byte for the one that is falling |
| `$B7B2` | `$B79A` | the `ldy` at `$B7B1`: the column a shot fired leftwards starts in, so the `lda $D9E0,y` after it reads that cell's colour on row 12 |
| `$B80A` | `$B7F2` | the same for a shot fired rightwards |
| `$B53D` | `$B529` | the high byte of the first figure's picture address in the `lda` at `$B53B`, from the table at `$69E6`; `$B523` writes the low byte beside it at `$B53C` |
| `$AA7D` | `$AA76` | the `sbc` at `$AA7C`: the column the screen wipe mirrors to the other side, `$27` less it |
| `$C087` | `$C067` | the `ldy` at `$C086`: the row of the Witch's figure buffer the round works on, kept across the table lookups that use Y |
| `$C5CF` | `$C5B4` | the `lda` at `$C5CE`: the cell of the big item's spot, from which `$C5D2` sets the operand at `$C5EF` |

Two more are written the same way: `$C085`, the `ldx` beside `$C087`
(`$C064`), and `$C5EF` (`$C5D2`). A search for code that reads such a
byte finds, for all but `$B408`, nothing, because the reader is the
instruction the byte sits inside; the reference to look for is a store to
the byte's own address.

## The walk routines are patched in, not called

`play_tick` has no branch over the directions. Its tail writes the
direction, the low nibble of `$2F`, into the immediates of the `lda #$00`
at `$9895` and at `$98AD` (`$9885`, `$9888`), and either path loads it
back and doubles it into Y. A change of direction first reads the walk's
kind from `walk_kinds` (`$97DF`) and its frame list from
`walk_frame_list_low`/`walk_frame_list_high` (`$97BF`/`$97C0`) into
`$95`/`$96` (`$9898`-`$98A8`). Both then read the address of that
direction's step routine from `walk_step_low`/`walk_step_high`
(`$979F`/`$97A0`), and `$98B4` and `$98BA` store it over the operands of
the `jsr` at `$98C5`, which in the image names `$98FF`, an `rts`. So a
search for a call to a step routine finds none; the stores to look for
are those at `$98B4` and `$98BA`.

`mirror_attack_pictures` (`$96FA`) is called once, by `screen_setup` at
`$8D43` before the first game, and makes the mirrored copies of the
thirteen attack pictures.

## Patched entries, leftover code and stray pointers

- **The attack has three handlers, and the code patches which one runs.**
  The four words at `attack_routines` (`$9AB8`) name `$9CF2`, `$9D44`,
  `$9EDB` and `$9EDB`, and `$9B06` chooses between them with
  (`$AA` >> 2) & 3, `$AA` being what `choose_attack` (`$9B23`) set: the
  bow's 0 takes the first, the unarmed swing's 4 the second and the
  sword's 8 the third. `$9B0E` and `$9B14` patch the pair into the `jmp`
  at `$9CEF` (`run_attack`), which is why no instruction names `$9CF2`.
  Each handler steps `$AA` every sixth frame of `$E5` - the bow's
  (`attack_with_bow`, `$9CF2`-`$9D43`, eighty-two bytes) from 0 to 3, the
  swing's (`swing_stepper`, `$9D44`) from 4 to 7, the sword's
  (`sword_stepper`, `$9EDB`) from 8 to 13 - taking the strike picture off
  and putting the next one on through `strike_block`, mirrored through
  `mirror_strike_picture` (`$9D88`) unless `$981B` is 1, which the step
  right sets. After the last step it sets `$E6` to 6 and ends the swing six
  frames later; the bow's handler then launches the flying object left or
  right (`$9D3C`, `$9D40`).
- **The walk is sixteen direction codes, not eight.** `$979F`/`$97A0`
  hold sixteen words, the step routine each code is sent to;
  `$97BF`/`$97C0` sixteen more, the frame list it draws from; `$97DF`
  sixteen bytes, the kind of walk picture, which `copy_walk_picture`
  (`$99E8`) uses as the index into the five bases at `$97EF`. Eight of the
  codes - 0, 3, 7 and 11 to 15, the ones no direction or diagonal of the
  stick makes - point at `$98FF`, an `rts`, so they move him nowhere; the
  other eight are up (`$9900`), down (`$991C`), right (`$993A`), left
  (`$995A`) and the four diagonals (`$997A`, `$9981`, `$9988`, `$998F`).
- **A tape-save routine left in the sprite windows.** `$0900`-`$09FF`
  holds a routine built to run at `$CB00`, whose calls to `$CBEB`, `$CBF6`
  and `$CBA2` would be `$09EB`, `$09F6` and `$09A2` here. It sets device 1
  (SETLFS), names the file from `$CD04` (SETNAM) and saves `$CC49`-`$CD04`
  through the KERNAL, then banks the KERNAL out (`$01` = `$05`), stops the
  CIA interrupts and points the interrupt vector at `$FFFE` to `$CC07`.
  `tape_save_setup` (`$0941`) puts `$F0` in voice 1's frequency low byte
  and sustain/release and `$0F` in `$D418`, zeroes the three voices'
  control registers, then gives voice 1 `$21` and starts CIA 1's timer;
  from `$0989` it writes a leader and then memory to tape a byte at a
  time, and `tape_save_tail` (`$09C0`) ends with a checksum, a trailer,
  `$01` = `$37` and the KERNAL's `$FF84`. Nothing refers to it: the game's
  entry is `$4000`. The windows are the second and third character slots'
  sprite data (`sprite_slot2`, `sprite_slot3`, behind the sprite pointers
  `$24` to `$27`), so a character drawn in either overwrites the code.
- **One clear loop on the support page is called by nothing.**
  `clear_from_1680` (`$41AF`) fills ten runs of `$E0` bytes from `$1680`
  with zero, `$1680`-`$1F3F`, and no instruction names it. The loop after
  it, from `$41CE`, clears X character rows of the bitmap from `$2000`,
  320 bytes a row, its address patched into its own operands at
  `$41E0`/`$41E1` and `$41F9`/`$41FA`; `redefine_keys` calls it at
  `$AC2C` with X = `$12`, the eighteen rows `$2000`-`$367F`.
- **`$BBBB` is a placeholder, not an entry.** The image ships its
  self-modified operands holding `$BB`, and three of them make `$BBBB`
  look like a target - the `jmp` at `$9CEF`, the `jsr` at `$A8EE` and the
  `jmp` at `$C0D6` - but each is overwritten from its table before it runs
  (`$9B0E`-`$9B17`, `$A8E2`-`$A8EB`, `$C0CA`-`$C0D3`). `$BBBB` itself
  is the middle of `hedgehog_hit_test`, the `bcc`
  after its test of `$76` against `$35`, and nothing jumps there.
- **Every picture after the numerals has a table entry.** `numeral_table`
  (`$F0D4`) names the ten 32-byte digit pictures, 1 to 8 from `$F448` to
  `$F528`, 0 at `$F548` and 9 at `$F568`, and the sixteen words after it
  (`letter_picture_table_symbols`, `$F0E8`), entries 36 to 51 of the
  letter table at `$F0A0`, name the sixteen 32-byte pictures from `$F588`
  to `$F787`: the blank at `$F588`, the copyright sign, punctuation and
  the rest.
- **The row table's last four words point into the lettering.**
  `build_wood_row_table` (`$92F1`) walks on past row 15's lists and
  stores `$F04E`, `$F3C8`, `$F5D6` and `$F754` as the words of rows 16 to
  19: the byte before the eight-byte digit pictures at `$F04F`, the
  letter W, fourteen bytes into the full stop at `$F5C8` and twelve into
  the left-arrow picture at `$F748`. Rows 16 to 19 draw no second list
  (`$9222`), so the drawing never reads them.
