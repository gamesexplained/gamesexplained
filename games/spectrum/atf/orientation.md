# ATF: Advanced Tactical Fighter — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`ATF (1988)(Digital Integration)(48K-128K)[aka Advanced Tactical Fighter].tzx`
from the TOSEC ZX Spectrum set (V2017-11-01, the `[TZX]` folder; the entry
with no `[a]`, `[b]`, `[h]` or `[cr]` flag: Digital Integration's original
tape), 51,531 bytes, SHA-256
`de778eb6d391f74baef648794e1c7b301f18e7e23cf094d06f35ae407d25ab0b`.
The header is `ZXTape!` version 1.01. SkoolKit's `tapinfo.py` lists
fourteen blocks, which `kit/spectrum/media.py` reads as three items:

| Block | What |
|---|---|
| 1, 2 | the header and 992 bytes of the BASIC program `ATF`, auto-run from line 4096 |
| 3-8 | group "DI Block 1": a pilot of 8,190 pulses of 1,139 T-states, 256 of 2,084, one sync pulse of 644, then 1,283 bytes of pure data (bits 483 and 965 T-states) |
| 9-14 | group "DI Block 2": the same tones, then 49,139 bytes of pure data |

Neither turbo block lands in memory as it lies on the tape: the loader
decodes each byte as it arrives (`work/scripts/map_blocks.py` finds no
16-byte piece of either at any address of any snapshot). Block 13 fills
`$4000` to `$FFF2`: the loading screen and the whole game.

The TOSEC set also has a `.z80` of the game (`[Z80]` folder, the same
name, SHA-256
`ad37a1d32d096b1bab6491859a006b66808b5acb130575be1f75d62bf42e4b5e`), a
snapshot taken in play. It was not used.

## From power-on to play

1. ZEsarUX cannot play this tape. `smartload` reaches the BASIC and the
   first turbo loader, which then waits for ever at `$FF23`-`$FF25` for
   an edge the tape traps never give. With the tape played as sound
   (`realtape-open`), DI Block 1 loads, and DI Block 2 stalls with the
   loader's pointer at `$5E0D`: ZEsarUX rounds each pulse to a whole
   sample of its 15,600 Hz sound file (`kit/skills/spectrum/tool-zesarux`,
   "Tapes"), and 483 T-states is 2.16 samples.
2. SkoolKit's simulated load does it, in half a second:
   `tools/skoolkit/bin/tap2sna.py work/atf.tzx work/sim-endtape.z80`
   (SkoolKit 10.2; it names its accelerator `digital-integration`). It
   stops at the end of the tape with the PC at `$E0FB`, inside the
   loader's checksum of `$4000`-`$FFF0`.
3. Load `work/sim-endtape.z80` into ZEsarUX and let it run. The loading
   screen appears with `SECURITY CODE = nnn ?` on its bottom line: the
   Padlock code sheet. Type the three digits from the sheet and ENTER,
   through the keyboard matrix (`set_input`, each key 10 frames down and
   20 up; ZRCP's `send-keys-ascii` is not seen by the game's key scan).
   The question's number comes from the refresh register (`$E956`), and
   the answer is a function of it (`facts.md`, "The security code").
   `work/security.sna` is the machine at that prompt, asking 178; its
   answer is 221 (read off `DE` at `$E922`, where the game compares).
4. **The hand-over**: with the right code the protection clears the
   message line and jumps to `$8000` (`JP $8000` at `$E953`), with the
   stack at `$FFF0`. `work/entry.sna` (49,179 bytes, SHA-256
   `07147a74e4250810cd1ce9a43065735209db5c1d0b2be4d9129c74d5a99ec3b0`) is
   the machine stopped there. This is the image the listing is built
   from.
5. The title menu: START GAME, CONTROL, PILOT RATING, SOUND. `7` moves the
   bar up and `6` down (the cursor keys' arrows); `0` chooses. CONTROL offers KEYBOARD (chosen),
   KEMPSTON JOYSTICK and SINCLAIR INTERFACE 2. `work/title.sna` is the
   menu 150 frames after the hand-over.
6. START GAME: "ANALYZING WAR DATA", then the WAR REPORT - INTELLIGENCE
   map of the islands. Holding ENTER colours the targets on the map by side, `0`
   moves on to WAR REPORT - STATUS, and `0` again to the arming screen
   (`work/arming.sna`). `8` adds to the highlighted store and `5` takes
   from it; `0` takes off from the runway (`work/runway.sna`).
7. Hold `Q` (thrust) for about 300 frames and climb with `6`:
   `work/flying.sna` is the ATF in the air over the first island, the
   play snapshot. `work/scripts/covmap.py` drives every step above by
   frames, so it replays.

## Steady state

Interrupt mode 2, `I` = `$82`. The 257-byte table at `$8200`-`$8300` is
all `$FF`, so every interrupt goes through `$FFFF`. That byte is `$18`, a
`JR` whose offset is the ROM's first byte (`$F3`): it lands at `$FFF4`,
which holds `JP $831F`, the game's frame handler. `$8301` builds the
`JR` and the `JP` at start-up. The ROM's own interrupt never runs.

A 48K game, the same code on a 128K machine: no banking, nothing
reloaded. Code is spread from `$66A0` to `$F2DE`, with tables between;
the play screen's panels are drawn by the game. `$E000`-`$E7FF` is
reused once play starts: the protection's code at `$E800`-`$EA6F` stays,
and the area below it holds an off-screen buffer (`$8105` draws into a
buffer at `$E000`).

Emulator: ZEsarUX 13.0 (`ZEsarUX_linux-13.0-ubuntu24_x86_64.tar.gz`).
`check-emulator` passed 47 of 50 and failed `count-while-running`,
`load-keeps-frame-phase` and `warp`, the three the platform notes record
for this build.

## The loader, in a paragraph

The BASIC program holds its machine code in its own lines, behind line
numbers and numbers that are not what they print. The code decrypts
itself in layers, each keyed on the refresh register (`LD A,R` then an
`XOR` over the next layer), then plays Digital Integration's own turbo
loader from `$FF00`: two pure-data blocks, each byte decoded as it lands.
The first, 1,283 bytes, is a second stage that runs in `$E000`'s page
(SkoolKit's simulation stops there, at `$E063`, with 49,138 bytes to load
to `$4000` in the alternate registers); the second fills `$4000`-`$FFF2`
with the loading screen and the game. A checksum of `$4000`-`$FFF0`
(`$E0EA`) follows, then the Padlock code sheet question (`$E800`), then
the game.
