# Varmit on a PAL Commodore 16

## Image

The supplied `varmit.prg` is 6,946 bytes. SHA-256 is
`9cc3496fc60509ef134893fa07c27e9a4d5cb37cb865c83323350fbc9e1c547a`.
The header is 01 10, a little-endian load address of $1001. BASIC line
311 says SYS 4109. There is no trainer menu on this route. The high
score test at $33CD is the faulty comparison. The provenance of this
particular packing is unknown.

## From power-on to play

Put the file in `work/`. Install the C16 tools as in `kit/c16/INSTALL.md`.
The PAL 16 KB model passed all 47 checks in `check-emulator`, including a
restart. No workarounds were needed. Run these from the repository root,
using the same KIT_PLUS4EMU_PORT for the launcher and Python if setting one.

```sh
python3 kit/scripts/tools.py plus4emu
PYTHONPATH=kit/c16 python3 - <<'PY'
from plus4emu import connect
w = 'games/c16/varmit/work/'
m = connect()
m.delete()
m.release_keys()
m.reset()
m.frames(150)
m.program(w+'varmit.prg')
m.type('RUN\n')
assert m.until(0x100d)['reason'] == 'until'
assert m.until(0x2b95, max_cycles=3556800)['reason'] == 'until'
m.save(w+'entry.p4emu')
m.frames(120)
m.save(w+'title.p4emu')
m.joystick(2,fire=True)
m.frames(8)
m.release_keys()
m.frames(198)
m.save(w+'later.p4emu')
m.until(0x3000)
m.save(w+'still.p4emu')
PY
python3 kit/scripts/tools.py r2000 games/c16/varmit/work/entry.p4emu
python3 kit/scripts/listing.py games/c16/varmit games/c16/varmit/work/entry.p4emu
```

The title has a cemetery and a striped border. The welcome colours cycle
before the miner appears on the left of the upper gallery. At the next
$3000 he stands at (1,9). Use the entry image for the listing. Play
changes the glyphs at $22E8 and the raster operand at $2A8A. Starting
again from a hard reset gave the same $1000–$3FFF at entry.

## The loader and the single load

| File | Payload in memory | At entry and in play |
|---|---|---|
| varmit.prg | 6,944 bytes at $1001–$2B20 | 47 bytes agree in place in each comparison. Of sliding 16-byte matches the largest group has 179 starts at offset −6,477 from payload index to RAM address, in the relocated unpacker. |

The SYS routine moves a decoder into the stack page, jumps to $29FC
for its setup and expands the game in RAM. The last jump is $01AF to
$2B95. The code, sixteen room backdrops and all sixteen sets of mine
data then fit in one image. Play changes rooms by indexing RAM. There
is no disk or tape attached.

## Steady state

ROM bank zero is visible, CPU port $0F/$C8. The hardware IRQ vector
$FFFE reads $FCB3. The KERNAL vector $0314 goes from $CE0E to $2A33,
which jumps on to $CE0E via $2A46. $0312 stays at $CE42 and $0316 at
$F44C. Ten frames from the stationary scene gave 20 visits apiece at
$FCB3, $2A33 and $CE0E, with no writes to $0314–$0315. The main loop
polls at $3000 separately from these interrupts. TED displays 38 columns
from a 40-cell stride, attributes $0800, codes $0C00, RAM font $2000.
