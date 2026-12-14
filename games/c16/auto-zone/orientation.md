# Auto Zone on the Commodore 16

## The image

Use the single 6,411-byte auto_zone.prg identified by SHA-256 in media.json.
The two-byte header is 01 10. The following 6,409 bytes load at $1001.
This copy goes straight from BASIC to the game. Its route from the
cassette to this packed program is unknown.

## From power-on to play

Start the kit's plus4emu server in PAL C16 mode with 16 KB of RAM.
Run this from the repository root with kit/c16 on PYTHONPATH. Use the
program from your own copy in the game's ignored work directory.

```python
from pathlib import Path
import plus4emu
work = Path('games/c16/auto-zone/work')
m = plus4emu.connect()
m.delete()
m.release_keys()
m.reset()
m.frames(150)
m.program(work / 'auto_zone.prg')
m.type('RUN\n')
assert m.until(0x100d, 35568*30)['pc'] == 0x100d
assert m.until(0x01b9, 35568*150)['pc'] == 0x01b9
assert m.read(0x01b9, 3).hex() == '4cc529'
assert m.step()['pc'] == 0x29c5
m.save(work / 'entry.p4emu')
m.frames(300)
m.save(work / 'title.p4emu')
m.joystick(2, 16)
m.frames(8)
m.release_keys()
m.frames(515)
m.save(work / 'play.p4emu')
```

The title scrolls in two bands. Fire brings up a line beginning MEANWHILE,
then ZONE AREA 01, then the buggy drops on to the first platform. To
catch the first driving pass, stop at $1909 after releasing fire in
place of the 515-frame wait. $1B0C starts the game after the interlude,
$23FA starts placing the road and $2430 catches a crash.

## The loader and the listing

BASIC line 20 calls SYS 4109. The stub at $100D copies code to the
stack page and hands control to $27EB. The unpacker finishes with the
jump at $01B9. Two hard boots agreed on every byte of the 16 KB at
$29C5 (A=X=0, Y=$11, S=$F6, P=$33). The image at entry preserves the
original character patterns and the operands the game changes in play.
The play capture differed in 1,752 bytes of the 16 KB. Rebuild the
listing from the repository root with

```sh
g=games/c16/auto-zone
python3 kit/scripts/listing.py "$g" "$g/work/entry.p4emu" --entry "$g/work/play.p4emu"
```

## Steady state

The processor port reads $0F,$C8, with ROM enabled. $FFFE points at
$FCB3. The three words starting at $0312 are $CE42, $CE0E, $F44C at
entry. The middle word becomes $1C17 in play. The first instructions
there read and acknowledge $FF09 and read $FF0B. The handler changes
the raster comparison and chains to $CE0E at $23E3. The screen starts
at $0800 with characters at $0C00, 38 columns visible, the RAM font at
$1000. Code and tables alternate from $1800 to $2AFF. All sixteen
courses and their artwork are resident from $2B00 through $3FFF.
