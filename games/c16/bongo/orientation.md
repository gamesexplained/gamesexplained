# Bongo on a PAL Commodore 16

## Image and tools

The supplied `bongo.prg` has 12,289 bytes. Its first two bytes are 01 10 and BASIC line 1 says SYS 4109. The SHA-256 is in media.json. This is the Winter Events edition with LOAD SAVE. The exact cassette or disk release is unknown. There is no trainer menu. See facts.md for the incomplete file menu.

The kit's plus4emu on a PAL C16 with 16 KB passed all 47 checks including deterministic restart. No check failed. Regenerator 2000 in Plus/4 mode answered on the relocated snapshot. Set KIT_PLUS4EMU_PORT and KIT_R2000_PORT if sharing the host. This run used 7616 and 3616.

## From power-on

With the PRG in this folder's ignored work directory, start `python3 kit/scripts/tools.py plus4emu`. From the repository root run this with Python 3. The count after each press includes frames with the key held. Take the two branches from entry independently.

```python
import sys
sys.path.insert(0, "kit/c16")
from plus4emu import connect
m = connect()
w = "games/c16/bongo/work/"
m.delete()
m.reset()
m.frames(150)
m.program(w+"bongo.prg")
m.type("RUN\n")
m.until(0x100D)
m.save(w+"entry.p4emu")
m.until(0x1018)
m.save(w+"relocated.p4emu")  # listing
m.load(w+"entry.p4emu")
m.frames(25)
m.frames(100)                # credits
def press(key, held, rest):
    m.key(key)
    m.frames(held)
    m.release_keys()
    m.frames(rest)
press("SPACE", 8, 80)
m.save(w+"title.p4emu")
press("LEFT", 29, 21)        # PLAY GAME
press("RETURN", 15, 90)
m.save(w+"play.p4emu")       # PLAYER 1
m.joystick(2, fire=True)
m.frames(20)
m.release_keys()
m.frames(40)
m.frames(35)
m.save(w+"playing.p4emu")    # two figures moving
```

## What survives

| Program file | Placement from 16-byte chunks | Equal bytes there |
|---|---|---|
| bongo.prg after header | $1001–$3FFF, 767 complete chunks at entry and after relocation | 12,287 / 12,287 in both |
| Same file in playing.p4emu | $1001, 627 complete chunks | 10,872 / 12,287 |

The loader is BASIC's SYS. At $100D the program sets a black border and background and calls $10D4. The descending copies place the object interpreter, notes and other data below BASIC. At $1018 these copies and the whole loaded file coexist. This is the source snapshot. The credit font will overwrite part of the file and the moving figures later reuse even the SYS line. All six pictures live inside the one load. Editor files are a separate user operation.

## Interrupts and video

At entry the ROMs are in, bank 0, CPU port $0F/$C8. The vectors at $0312, $0314 and $0316 read $CE42, $CE0E and $F44C. In play only the middle one changes to $280F. Counting from playing.p4emu for 100 frames gave 100 entries at $280F, 100 writes to $FF0B (last $F8), and zero stores to $0314–15. The interrupt acknowledges TED, services the game and calls $DB11 before returning through $FCC3. The display uses multicolour characters from RAM with pattern data starting at $2000, attributes at $0800 and codes at $0C00. The ROMs stay visible at the photographed stops.
