---
name: steps
description: Which of the kit's tools each core step uses on the ZX Spectrum - the snapshot, the tape's files, the control file, the port census, the references search, the processor's idioms, the simulators, the whole machine, the lockstep, the frame, the sound, the tape load, the checker's fixes and the page's scripts. Read it beside the core skill that names a row.
---

# The core steps on the ZX Spectrum

The core skills (`kit/skills/core/`) say what each step needs and name a
row of this table where a tool does it; this says which tool does it on
the ZX Spectrum, 48K and 128K. The machine's facts are in
`zx-spectrum-reference`, and how to drive the emulator and the
disassembler in `tool-zesarux` and `tool-skoolkit`. Every script prints
its usage with `-h`, and every JavaScript file's header is its manual.

| Row | Core step | On the ZX Spectrum |
|---|---|---|
| `snapshot` | `10-orient`, `15-parts`, `50-coverage`: the image everything is read from | a `.sna`, saved by ZEsarUX (`tool-zesarux`, "Snapshots"); the hand-over is `work/entry.sna`. A 128K game's is the 128K `.sna`, and `python3 kit/spectrum/banks.py parts` makes a part of each bank the processor did not see |
| `media` | `10-orient`, step 7; `12-media`; `15-parts`, step 6: the files on the tape | `python3 kit/scripts/media.py scan <game dir> <name>=<image> ...` lists a `.tzx` or `.tap`'s blocks into `media.json`, numbered as SkoolKit's `tapinfo.py` numbers them: a header and the block it describes are one file, and every other block that carries bytes is an item of its own (`python3 kit/spectrum/media.py <image>` prints them). A block a loader of the game's own decodes as it loads is in no listing as it lies on the tape: answer it `part` with `--packed`. A disk image and a snapshot have no reader. Prefer a tape image (`.tzx`, `.tap`) over a memory snapshot (`.z80`, `.sna`) so the run can scan `media.json` and render the live tape loader ("The tape load", below) |
| `disassembler` | `10-orient`, step 6; `50-coverage`, the loop | SkoolKit's control file, `work/<slug>.ctl`, written and read rather than a live session (`tool-skoolkit`); `symbols_export.py <game> --ctl work/<slug>.ctl` exports it. `50-coverage`, "When the disassembler does not follow control flow", applies from the start: `kit/spectrum/codemap.py` holds the typing against what ran |
| `census` | `40-sweep`, the register census | none: the machine's I/O is ports, not addresses (`zx-spectrum-reference`, "Ports"), and `kit/cpu/census.py` refuses it. List every `IN` and `OUT` in the code and the port each reaches, from its operand or from `BC` for `IN r,(C)` and `OUT (C),r`; a game reads few, usually `$FE` and a joystick's |
| `references` | `50-coverage`, step 2; `60-verify`, "Negative results" | `python3 kit/spectrum/codemap.py <game> <snapshot.sna> --refs <address>`, which also lists where the address is stored as a word |
| `cpu` | `50-coverage`, inline arguments and jump tables | the Z80 has no note of its own yet. A routine that takes arguments from the bytes after its call reads its return address with `POP HL` or `EX (SP),HL`, and `codemap.py --inline ADDR:N` tells the trace (`tool-zesarux`). An address pushed for `RET`, or jumped to with `JP (HL)`, is the handler's own, not one less as on the 6502 |
| `simulator` | `60-verify`; `70-minisite`, a widget's test | `kit/spectrum/z80.js` in node; `python3 kit/spectrum/simulate.py <snapshot.sna> <addr> [REG=hex ...]` runs one routine in SkoolKit's simulator; `kit/scripts/port_check.py` holds a page's block against a simulator in Python |
| `machine` | `60-verify`, "Unreachable"; `70-minisite`, Play | `kit/spectrum/machine.js` ("The machine", below) |
| `lockstep` | `70-minisite`, Play (`play.md`) | `kit/spectrum/lockstep.js`: `standIn` and `irqBytes`; a wait for the display is a `HALT`. A random number made from the refresh register goes through `readsR`, and the bytes a generator reads as it walks through all of memory go through `readsAt`, because the stack's bytes among them are never compared and no port keeps them |
| `frame` | `10-orient`, step 3; `70-minisite`, "One frame, rebuilt from memory" | the screen is one bitmap and its attributes at `$4000`, the same for the whole frame: `Spectrum.drawScreen` in `site/lib/spectrum.js` draws it from memory, and `python3 kit/spectrum/frame.py test` holds that drawing to ZEsarUX's picture, in both FLASH phases. A game that changes the border or the attributes as the beam passes has no frame recorder yet |
| `sound` | `70-minisite`, "The sound" | `site/lib/ay.js` ("The sound", below); a Play tab hands it its game's writes with `SpectrumAY.host` and `push`, each at its T-state in the game's frame: a 48K game passes `SpectrumAY.host({ frame: 69888 })`, and the model puts its T-states in place in the 128's frame of 70,908 |
| `fixes` | `60-verify`, the checker's corrections | no live disassembler takes them: correct the control file by address, matched on the old text, then export it and build the listing again (`symbols_export.py --ctl`, `listing.py`) |
| `page` | `70-minisite`, "Building it" | `site/lib/spectrum.js` (`Spectrum.load`, `drawScreen`, `drawCharset`), `site/lib/ay.js`; a game on tape also loads live on How it works ("The tape load", below) |

## The machine

`kit/spectrum/machine.js` is the Z80 with the frame's interrupt, the
keyboard read through port `$FE` and contended memory around it, started
from a `.sna` or the listing's memory, counting passes where the main
loop begins. Given `model: 128` it is the 128 instead, with its frame,
its banks paged through `$7FFD` and its sound chip, and the lockstep
compares the banks out of view as well. `kit/spectrum/lockstep.js` runs a
port beside it.

It also runs a game headless much faster than real time, with typing
through the keyboard matrix, which makes it a way to play a game that
keeps its text in memory for hours in minutes and read what it printed
from RAM.

## The sound

`site/lib/ay.js` is the site's model of the 128's AY-3-8912 and of the
beeper, measured against ZEsarUX's own output, with a player that shows
each channel as a bouncing ball or on a piano roll. It plays a recording of what the game's sound driver wrote to the
chip, one call of the driver at a time (the format is in its header).
Make the recording by running the game's own driver on the kit's Z80 from
the listing, one call for each time the game makes one, and keep a test
beside the page that makes it again from the listing and holds the
page's recording to it. Check a stretch against the emulator: ZEsarUX's
`get-io-ports` shows the AY's registers, and `--aofile` records what it
played (`tool-zesarux`). Say in the caption that the page plays the
game's own driver's writes.

The envelope (registers 11 to 13, and bit 4 of a volume) follows the
chip's data manual and has not been measured against an emulator, so
check a tune that uses it against ZEsarUX before saying it plays as the
128 did. The beeper is a level for
each call, so a tune made by toggling the speaker inside a timing loop
needs the times of its edges, which no shared script plays yet.

Head the section about the tunes `Music`, and add to it (`Music: ...`)
only what is truly unusual on this machine, as
`games/spectrum/where-time-stood-still/index.html` does for a tune that
comes back a semitone higher every time round. Nearly every Spectrum
game does the following, so none of it goes in a heading:

- on the 48K, a speaker of one bit that the program turns over in a
  timed loop, a click at each turn;
- the game standing still while a tune plays, often with the interrupts
  off, so its clock stops too;
- two or three voices on that one bit, by interleaving their clicks or
  by taking turns;
- the border flashing with the notes, because its colour and the speaker
  share port `$FE`;
- a note kept in one byte, its pitch from a table and its length;
- any key stopping the title tune;
- on the 128, the sound chip written once a frame from the interrupt,
  with chords played as fast arpeggios, drums from its noise and each
  note's volume shaped by the driver rather than by the chip's envelope.

## The tape load

**Prefer a tape image (`.tzx` or `.tap`) over a snapshot (`.z80` or
`.sna`).** A memory snapshot has no tape blocks, pulse timings, or
loader, so it cannot build `media.json` or render the live loader below
(loading picture, border stripes, and tape audio). If the contributor
supplies a `.z80` or `.sna` snapshot, tell them this before starting
`10-orient` and ask whether they have a `.tzx` or `.tap` image instead.

A game that came on tape loads live on How it works, in a section of
its own: the first, when "The game" is on the Overview tab
(`70-minisite/overview.md`), and otherwise the one after it. A 48K
Spectrum switched on a moment before types `LOAD ""` and plays the start
of the tape, with its sound and the border's stripes in step, because
readers remember the noise and the stripes as much as the loading
picture. Head it `Listen to the loader` on every game: every tape loads
in much the same way, so a heading of its own tells the reader nothing,
and only a loader that does something truly unusual earns one that says
what.

The page carries the tape only up to a cut before the game's code,
because the whole tape is the game (AGENTS.md, "No binaries, ever"):
the end of the loading picture, or the end of the tone before the first
block of code when the tape has no picture. Build it from the image in
`work/`:

```
node kit/spectrum/tapeload.js work/<tape>.tzx --cut <block>[:<bytes>] \
  --live 0x0556:0x053F [--live <loader>] [--after <seconds>] [--model 128] \
  --out work/tape-load.json
```

`--cut 6:6913` cuts inside a block that starts with the picture and
goes on into the code: the count includes the block's flag byte, so a
picture of 6,912 bytes is 6,913. `--cut 4:0` keeps only a block's tone. A
loader that shows the picture only once the next block has begun gets
the fewest of that block's bytes that show it (`--cut 15:8`). Every
loader that reads the tape runs live: the ROM's `LD-BYTES`, and each
loader of the game's own from the address where it starts, which the
builder's `NOTE` names. `--after` lets the picture reach the screen
after the cut; keep it short of the moment a loader left waiting gives
up and runs on into memory the excerpt does not hold, which shows as a
ROM excerpt beyond `LD-BYTES`. The builder writes nothing unless the
page's run matches the whole-ROM run. Put the JSON in the page as
`<script type="application/json" id="tape-load-data">` and start it
with `SpectrumTape.player`, as `games/spectrum/valhalla/index.html`
does. When the game has a Play tab, the section ends with a link to
it, the next thing a reader wants after the load
(`games/spectrum/driller/index.html`). `kit/spectrum/test_tapeload.js`
finds the page, holds it to the hashes the builder stored, and checks
the link. A tape that loads only on the 128 takes
`--model 128`: the 128 starts at its menu and takes Tape Loader.

A test that needs the game in the state its own loader leaves it in
(a crash in play on the 128, a loader's checks) loads the whole tape with
`loadWhole()` from `kit/spectrum/tapeload.js`, rather than writing a
harness: it plays every kind of TZX block, which a hand-made harness
easily drops, and returns the machine to run on from there.

```
const { loadWhole } = require('./kit/spectrum/tapeload.js');
const { m } = loadWhole('work/<tape>.tzx', { model: 128 });
```
