---
name: steps
description: Which of the kit's tools each core step uses on the Commodore 64 - the snapshot, the disk's files, the game's loads, the disassembler, the register census, the references search, the processor's idioms, the simulator, the whole machine, the lockstep, the frame, the sound, the checker's fixes and the page's scripts. Read it beside the core skill that names a row.
---

# The core steps on the C64

The core skills (`kit/skills/core/`) say what each step needs and name a
row of this table where a tool does it; this says which tool does it on
the Commodore 64. The machine's facts are in `c64-reference`, and how to
drive the emulator and the disassembler in `tool-vice-mcp` and
`tool-regen2000`. Every script prints its usage with `-h`, and every
JavaScript file's header is its manual.

| Row | Core step | On the C64 |
|---|---|---|
| `snapshot` | `10-orient`, `15-parts`, `50-coverage`: the image everything is read from | a `.vsf`, saved by VICE without ROMs (`tool-vice-mcp`); the hand-over is `work/entry.vsf`, which `listing.py` takes as its `--entry` by default. The snapshot to build the listing from is always named: `listing.py <game dir> work/<state>.vsf`. The VIC-II's and the SID's registers as the game last wrote them (sprite colours, positions, multicolour flags) are `python3 kit/c64/snapshot.py io <state>.vsf` |
| `media` | `10-orient`, step 7; `12-media`; `15-parts`, step 6: the files on the disk or the tape | `python3 kit/scripts/media.py scan <game dir> <name>=<image> ...` lists a D64's or G64's files, the files a fast loader keeps outside the directory (chains of linked sectors, plain or EORed with one constant), and the sectors no file holds (on a SCUMM game's disks, what its index names: `kit/skills/cpu/scumm`), a CRT's banks, a PRG, a T64's files, or a TAP's files in the KERNAL's own format and its blocks in the turbo formats the kit knows into `media.json` (`kit/c64/media.py`). For a tape, `python3 kit/c64/tap.py <image>` lists those files from the pulses, with their types and addresses, before the emulator has loaded anything, lists the blocks in a turbo format of its table, and says where the stretches in any other format lie and their two commonest pulse lengths; `tap.py extract <image> <dir>` writes each program, each turbo block, and a header that carries code, into `work/` (`c64-reference`, "Tapes", has how a format joins the table). What a loader reads in a format outside the table comes from `loads` or from memory once it is in. `c1541` from the emulator's build reads a G64 or D64; `python3 kit/c64/disk.py extract <image> <dir>` writes every file, and `disk.py <image>` lists the sectors no file holds. A cartridge is `kit/c64/crt.py` (`c64-reference`, "Bank-switched cartridges") |
| `disassembler` | `10-orient`, step 6; `50-coverage`, the loop | regenerator2000, live, through `kit/c64/r2000.py` (`tool-regen2000`); once the game has a `codemap.json` (`tool-vice-mcp`, "Recording what ran"), `r2000.py --seed <game>/codemap.json` walks from every instruction that ran until each is in code, because a walk from the first address of a run stops at its first `RTS`, `RTI` or indirect `JMP`; `symbols_export.py <game>` reads the running session, and `coverage.py --live` its figure |
| `census` | `40-sweep`, the register census | `python3 kit/cpu/census.py <game or part dir> [<snapshot.vsf>] [--live]`: the chips at `$D000`-`$DFFF`, the expansion port's pages and the processor port at `$00`-`$01` |
| `loads` | `15-parts`, step 4: the files a game loads and the addresses each writes | `python3 kit/c64/loads.py <game>` with the emulator running the game: every call of the KERNAL's LOAD at `$FFD5`, with its file's name, device and secondary address and the RAM that changed before the next, in `work/loads.jsonl`. It gives the table of files for a disk `media` cannot read, a protected one whose directory points at decoys (`c64-reference`, "Loading a file") |
| `references` | `50-coverage`, step 2; `60-verify`, "Negative results" | `python3 kit/cpu/opcodes.py <game> [<snapshot.vsf>] [--live] --refs <address>`: by name, as a pointer, through an index, and through an index that wraps past `$FFFF`, undocumented opcodes included |
| `cpu` | `50-coverage`, inline arguments and jump tables | the 6510 runs the NMOS 6502's instructions: `kit/skills/cpu/6502`; its undocumented opcodes are in `c64-reference` |
| `simulator` | `60-verify`; `70-minisite`, a widget's test | `kit/cpu/cpu6502.js` ("The simulator", below); `kit/scripts/port_check.js` cuts a page's block out and hands it the same simulator |
| `machine` | `60-verify`, "Unreachable"; `70-minisite`, Play | `kit/c64/machine.js`, and for a game that reads typed lines or loads as it plays, `kit/c64/kernal_lines.js` and `kit/c64/c64run.js` ("The machine", below) |
| `lockstep` | `70-minisite`, Play (`play.md`) | `kit/c64/lockstep.js`: `checkGen`, `standIn`, `standInGen`, `irqBytes` and `timing` |
| `frame` | `10-orient`, step 3; `70-minisite`, "One frame, rebuilt from memory" | `python3 kit/c64/frame.py capture`, `compare` and `trim` ("The frame", below) |
| `sound` | `70-minisite`, "The sound" | the SID, `site/lib/sid.js`, playing the game's own driver run on the kit's 6502 or ported, or for a game with no driver a recording of its writes played by `kit/c64/sid_record.js` ("The sound", below); a Play tab hands it its game's writes with `C64Sid.host({ live: true })` and `push` |
| `fixes` | `60-verify`, the checker's corrections | `python3 kit/c64/r2000.py --apply fixes.json` sends them to the disassembler, keeps each comment's kind, and refuses a label given to two addresses before anything is sent |
| `page` | `70-minisite`, "Building it" | `site/lib/c64.js` (`C64.load`, the glyph, screen and sprite drawing, `C64.renderFrame`, `C64.drawFrame`, `C64.videoMemory`), `site/lib/sid.js`, `site/lib/collide.js`, `site/lib/scumm.js` for a SCUMM game's rooms and costumes, `lib/cpu6502.js` as `C64Cpu`, `lib/c64-machine.js` as `C64Machine` and `lib/c64-screen.js` as `C64Screen` ("The machine") |

## The simulator

`kit/cpu/cpu6502.js` is the kit's 6502, and its header is the manual.
Use it rather than writing one. `CPU.fromSnapshot(vsf, { io })` gives the
machine as the snapshot left it, the port's banking included, and
`call(entry, regs)` runs a routine to its return. The chips belong to the
test: `io.write` sees every write in order, which is how a music driver's
port is checked register by register, frame by frame. A read of a chip
the test does not answer stops the run, and so does a call into ROM
unless a hook stands in for the routine. `irq()` runs the game's
interrupt, `cycles` times a routine, and the `executed` map shows which
instructions the cases reached.

## The machine

`kit/c64/machine.js` is the simulator with a raster interrupt, the
keyboard, the joystick and colour RAM around it (with `collide: true`
the sprite collisions and their interrupts), started from the listing's
memory or, with `Machine.fromSnapshot`, from a snapshot of play with its
raster interrupt set as the game left it, counting passes where the main
loop begins. It takes interrupts as the processor does, a handler that
runs `cli` interrupted in turn and through the KERNAL's entry while the
KERNAL is banked in. A test leaves the taking to it, with `onInterrupt`
and `onReturn` to watch and a hook at the KERNAL's exit that ends with
`leave()` where the game needs one: a `tick` or `take` of the test's own
runs each handler whole, and the collisions a handler latches after its
`cli` are lost. A test that makes the game run one of its routines
calls `callAtPass(addr, regs)`, which puts the registers back as the
pass left them: a main loop that keeps a value in a register reads
another after a bare `cpu.call`, and the test then shows what the game
never does. `kit/c64/lockstep.js` runs a port beside it.

A page runs the same machine as `lib/c64-machine.js` (`C64Machine`,
loaded after `lib/cpu6502.js`, `lib/sid.js` and `lib/c64.js`) to show
what the game's own code draws on the listing's bytes, such as an ending
too long to rebuild by hand: `screen()` records each frame as
`C64.renderFrame` draws it, and `lib/c64-screen.js` (`C64Screen`) runs it
in real time in a canvas, with the SID heard through the widget's sound
switch.

A game that keeps the KERNAL and reads whole lines through `CHRIN` needs
neither: `kit/c64/kernal_lines.js` runs it a typed line at a time on the
simulator, with the KERNAL's line routines as hooks, and the test
compares the two sides at each line the game reads, with the same jiffy
clock handed to both. A game that loads from disk as it plays needs the
drive: `kit/c64/c64run.js` runs it from where its boot program hands
over, through every load, with the KERNAL's disk routines as hooks, on
the files `kit/c64/disk.py pack` reads off its images in `work/`.

## The frame

A screen split by raster interrupts changes the video registers, and
often the sprite pointers, several times a frame, so one read of them
draws the wrong picture. The kit records and draws the frame for you:
`python3 kit/c64/frame.py capture work/frame.json` records one whole
frame of the running game (every write to the video chip, the video bank
and the sprite pointers, with the line and cycle it happened on, and
memory as the frame began), `compare` draws it with `C64.renderFrame`
from `../../lib/c64.js` and counts the pixels that differ from the
emulator's picture of the same frame, line by line, and `trim` keeps only
the memory the drawing reads, which is what the page embeds
(`C64.drawFrame` puts it on a canvas). If the renderer lacks something
the game does, extend it in `site/lib/c64.js` and in `frame.py test`.
The handler that sets a raster interrupt's line writes `$D012` (and bit 7
of `$D011`); a frame's writes to the interrupt vector name every handler
in a chain (`10-orient`, step 3).

## The sound

The page plays through the site's model of the SID, `site/lib/sid.js`
(`../../lib/sid.js` on a page). Its header is the manual: the driver's
contract, `mount` and its options, and what the model leaves out.

Head the section about the tunes `Music`, and add to it (`Music: ...`)
only whose tunes they are, which they are, or what is truly unusual on
this machine, as `games/c64/spy-vs-spy/music.html` does for two voices
that loop at different lengths. Nearly every C64 game does the
following, so none of it goes in a heading, there or over the section
about the driver, because it tells the reader nothing about this game:

- tunes on all three of the SID's voices;
- a list of notes or patterns for each voice;
- one driver of the game's own, called once a frame, that plays every
  tune. That the page runs this driver goes in the player's caption.

- **Run the game's own driver on the kit's 6502, or port it.** Write no
  6502 of your own: load `../../lib/cpu6502.js` after `sid.js`, which
  hands it to `createDriver` as `C64Cpu`, in the AudioWorklet too. The
  test hands `createDriver` the same simulator,
  `require('<repo>/kit/cpu/cpu6502.js')`, and compares every write of
  every tune, frame by frame, with the game's own calls made on the
  simulator.
- **Make the test's `createDriver` from its source text alone**,
  `vm.runInNewContext('(' + createDriver + ')', {})`, as the worklet
  makes it: one taken from the page's scope passes a driver that uses the
  page's other names, and on the page that driver is silent.
- **Look for a driver that reads the chip back**, such as an `INC` of a
  control register to set the gate. Answer the read from the data bus in
  the page and in the test (`c64-reference`, "SID essentials"): two sides that both
  answer 0 agree on every write and play nothing.
- **Give the player each write's cycle, in `times`.** Without them a
  frame's writes land at one instant, and a driver that turns a gate off
  and on again a few hundred cycles later loses the note
  (`kit/lessons/2026-11-15-timed-sid-writes.md`).
- **A game that calls its driver from a CIA timer** passes the timer's
  period in cycles (the latch plus 1) to `mount` as `period`, and the
  port makes one call to each `play()`, so the player keeps the game's
  tempo.
- **A game with no driver**, whose routines each write the chip
  themselves, still plays its effects through `mount`, from a recording
  of what the port writes for each effect: `kit/c64/sid_record.js`
  reduces and encodes it and gives the `replayDriver` the page copies,
  and a test beside the page makes the recording again from the port, so
  the page cannot keep playing old sound. Record each effect alone: keep
  only the writes its own routines make to each voice's frequency and
  control registers, and start every voice with its waveform and gate
  off. `C64Sid.host({ live: true })` is for a picture that runs as the
  reader watches (a Play tab, an ending), not for a page of effects,
  where it would have no seek bar, no ball and no piano roll.
- **Find who sets the volume.** The chip plays nothing while the low four
  bits of `$D418` are 0, and many games set them once, at start-up,
  outside the driver. Find the writer (the register census) and run that
  step before each button, as the game ran it before the sound. Then
  `node kit/c64/sid_check.js _site [<page> ...]` plays every button of
  the built pages through the player's own worklet and fails one that
  stays silent, whose driver stops, or that plays on after Stop; CI runs
  it over the pages a pull request can affect. A button the game leaves silent says so in its
  label, "(silent)".
- **Pass `filter: '6581'` (or `'8580'`) to `mount` when the game sets the
  filter**, and say in the caption that the cutoff is one chip's.
  `C64Sid.engine()` renders writes through the model in node, to measure
  what a reader reports missing.
