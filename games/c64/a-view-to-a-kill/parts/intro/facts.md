# The intro: facts

The intro program of Domark's cassette (file A on the disk). Every fact names the routine or table it
comes from, in this part's listing.

## Memory

| Range | What |
|---|---|
| `$0800`-`$17FF` | sprite shapes: `$20` the rolling dot, `$22`-`$39` Bond walking (eight frames of three stacked sprites), `$3A`-`$3F` Bond turning, `$40`-`$45` the six pieces of the Domark logo, `$46`-`$48` the sparkles; `$21` and `$49`-`$5F` are never pointed at |
| `$1800`-`$1BFF` | the credits' character set, 128 glyphs, copied to `$4800` |
| `$2000`-`$3F3F` | the gun barrel, a multicolour bitmap, copied to `$6000` |
| `$9000`-`$9B9F` | the credits: printer, 85 entries (`credit_lines`), their strings, the title rows |
| `$A000`-`$AA82` | `speech_play` and its samples |
| `$B000`-`$B9FF` | a hires fragment with "A VIEW TO A KILL" lettering that nothing shows |
| `$C000`-`$CEFF` | the intro's code, its interrupt handler at `$CC00` and the music driver (`$C640`-`$C7B5`, state at `$C600`) |
| `$E000`-`$E9FF` | the tune, the James Bond theme (heard by the contributor): three note lists, in the RAM under the KERNAL |

## Start and interrupts

- The file's depacker hands over at `intro_init` (`$C5A0`), with the tune
  already unpacked to the RAM under the KERNAL at `$E000`-`$E9FF`.
- `irq_handler` (`$CC00`, installed at `$C5B5`) takes the raster interrupt
  only (`$D01A` = 1) and dispatches on `$0313`: 0 music only, 1 the gun
  barrel (`irq_mode1`, `$CC30`), 2 the credits (`irq_mode2`, `$CCD0`). Every
  mode ends in `irq_music` (`$CCF7`), and every interrupt goes on to the
  KERNAL's `$EA31`.
- Nothing in the part reads the joystick (`opcodes.py --refs $DC00`,
  `$DC01`). `sparkle_loop` (`$C476`) waits for the
  80th credit line (`$8D` = `$50`), then `load_next_program` (`$C4A7`)
  puts the IRQ vector back to `$EA31`, silences the SID, loads the next
  file from the tape (SETLFS 1, 1, 0, no name) and jumps to `$0800`. On the
  disk the intro prints 84 lines, plays on for about 15 seconds (*live*,
  928 jiffies) and loads the file MENU, then jumps to `$28C0`.

## The running order

In frames of a whole-part run in `kit/cpu/cpu6502.js` (no bad lines, so the
real machine runs a little longer):

| Frame | What |
|---:|---|
| 14 | two white dots roll across the screen (`rolling_dots`, `$C000`) |
| 226 | the barrel is wiped in from the right (`white_wipe`, `$C100`) |
| 269 | it scrolls left while Bond walks in (`barrel_step`, `$C809`; `bond_step`, `$C200`) |
| 551 | the gunshot (`gunshot`, `$CABC`) |
| 559 | blood runs down (`blood_step`, `$C840`) |
| 782 | the screen shakes (`shake`, `$C900`) |
| 1053 | the speech (`speech_play`, `$A000`) |
| 1163 | the picture dissolves (`speech_and_fade`, `$CA80`; `bitmap_mask`, `$CA50`) |
| 1215 | the Domark logo flies together from six sprites (`logo_assemble`, `$C430`) |
| 1485 | "D O M A R K / presents you / as / JAMES BOND 007" (`title_print`, `$90A0`) |
| 1850 | the credits begin to scroll (`credits_scroll`, `$C54E`) |
| 5055 | the 80th and last credit line, about 101 s in; the next program loads at once (kit's `machine.js`, cassette listing, 15 December 2026) |

- The barrel scrolls by fine scroll one pixel every two frames, over two
  VIC banks double-buffered: `scroll_copy` (`$CD00`) and `swap_bank`
  (`$C170`) move the picture two cells per swap, and `barrel_colour`
  (`$CE00`) whitens the columns as they come in.
- The gunshot is voice 3's noise at frequency `$BAAA`, played with
  interrupts off. The blood is an EOR of one bitmap line with `$55` every
  second frame, turning white pixel pairs red, 192 lines in all.
- 85 credit entries are stored and 84 printed (`CMP #$54` at `$C4A3`), a new
  line every 40 frames.

## Music

- A three-voice driver of pulse waves (`$C640`-`$C7B5`). A note is three
  bytes, frequency high, frequency low and length (`voice_step`, `$C723`).
- The notes step after three frames and then two, in turn: 20 steps a
  second on PAL (`tune_tick`, `$C6AB`). The phase byte `$C609` flips after
  each step and picks the wait (on the disk both paths compare with 3).
  The port in `reference/avtak-music.js` matched every SID write of a whole
  pass (5,106 frames) of the cassette's driver, 15 December 2026. Vibrato adds 0, 4, 8 or 12 to the low
  frequency byte each frame (`$C798`). Voice 1 alone goes through the
  low-pass filter (`$C66D`-`$C67E`).
- The driver reads its notes with `$01` = 0, all RAM (`$C773`), and
  restarts the tune when voice 1 reaches `$E1EC` (`$C786`). One pass is
  6,128 frames, about 122 s (the driver's port in `avtak-music.js`, checked
  against this code in `kit/cpu/cpu6502.js`).
- `music_save` (`$C1B0`) and `music_restore` (`$C1C0`) park the driver's
  state at `$9F00` during the gunshot and the speech.
- The driver's bytes `$C621`-`$C7FE` are the same, at the same addresses,
  in City Hall, and City Hall's `$E000`-`$E9FF` is this tune.

## Speech

`speech_play` (`$A000`) plays one bit at a time by switching the SID's
volume, `$D418`, between 0 and 15. Its data is a length word at `$A090`
and samples at `$A092`-`$AA81`; in the simulator it ran 2,149,012 cycles
(about 2.2 s, some 9,400 bits a second) with 20,355 writes to `$D418`.
`$A453`-`$A715` is zeros, a silence of about 0.6 s. It runs with BASIC
banked out (`$01` = `$36`, `$CA90`).

## Code nothing reaches

`$9A00` (it sets the BRK and NMI vectors to `$9A2A`, ten bytes past its
own return), `$9D00`, `$C500` and `$C5C3`. `$9FAB`-`$9FFF` holds stale
bytes ending in the text "MOZOOM1000" ("MOBOTIMON*" on the cassette),
probably a file name held in a BASIC string when the file was saved
(`../../facts.md`, Leftovers).

## The credits

The original credits name David Aubrey-Jones for the speech synthesis
and thank Malcolm "for further help" (`$9427`). `blank_top_colour`
(`$9FA0`), called from `title_print` at `$90CD`, blacks the colour of the
top six rows, so a credit line that scrolls into them goes dark.

## The credits that sometimes never scroll

`credits_setup` (`$CB50`) writes `$97` to `$D011`, whose top bit is bit 8
of the raster line the interrupt is asked for: line `$1F0`, which a PAL
screen never reaches. The only thing that clears it is the read, AND and
write of `$D011` at `$C540`, and a read of that bit gives the line the
beam is on. If `$C540` runs while the beam is below line 255, the bit is
written back set, no raster interrupt comes again, and the credits, the
music and everything else driven from `irq_handler` stop.

Live, 8 October 2026, four boots with the start moved by a tenth of a
second each time: all four reached `$C545` with the beam on lines 25 to
29 and read `A` = `$17`, and the credits scrolled. Whether the stall can
happen on a real machine is not known (the cassette's code here is the disk's).
