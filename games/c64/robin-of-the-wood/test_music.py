#!/usr/bin/env python3
"""Does the page's music player make a sound?

The How it works tab carries the game's own player at $A0F2 as a driver (`how-it-works.html`, the
`/* robin-music */` block) and runs it through the kit's SID model, a frame at a time. Two things
the game does outside the bytes the page carries decide whether any of it is heard:

- `sound_init` at $8DD3 writes $D418 = $1F, which is volume 15. The tune's own code writes $D418
  nowhere, so a driver started without it runs, counts, writes notes to the chip and is silent.
- $A13D loads a waveform byte, stores it in the voice's control register and then does `INC` on
  that same register to switch the gate on. The `INC` reads the register first, and the chip
  answers no register in $D400-$D418: the read hands back the data bus, the last value written.
  A player whose read says 0 leaves the gate on with no waveform chosen ($01, not $11), which is
  silent too, and no note is heard however loud the volume is.

This renders two seconds of tune 1 through the model and holds the page to both: the sound has to
be there, and it has to go away when the volume is put back to 0, which is the fault a reader
reported. Usage, from this folder or anywhere:

  python3 games/c64/robin-of-the-wood/test_music.py

Needs node. Without it the test skips, or fails under KIT_REQUIRE_TOOLS.
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
MUSIC = (0xA083, 0xA62B)          # the bytes the page hands its driver, base $A083
TUNES = [1, 21]                   # the two loops the page plays: the title (1) and the wood (21)

PROGRAM = r"""
'use strict';
// Render two seconds of the page's driver through the kit's SID model, twice: as the page starts
// it, and with $D418 forced back to 0.
const fs = require('fs'), path = require('path'), vm = require('vm');
const [html, listing, root, tunes] = process.argv.slice(2);
require(path.join(root, 'site/lib/sid.js'));
const C64Cpu = require(path.join(root, 'kit/cpu/cpu6502.js'));
const { C64Sid } = globalThis;
const E = C64Sid.engine();

const L = JSON.parse(fs.readFileSync(listing, 'utf8'));
const ram = new Uint8Array(0x10000);
for (const r of L.records) if (r.b) for (let i = 0; i < r.b.length; i++) ram[r.a + i] = r.b[i];

const text = fs.readFileSync(html, 'utf8');
const m = text.match(/\/\* robin-music \*\/([\s\S]*?)\/\/ end of robin-music/);
if (!m) throw new Error('how-it-works.html has no /* robin-music */ block');
const createDriver = new Function(m[1] + '\nreturn createDriver;')();
// The same driver with the bus taken out, which is what a read that answers 0 is: the page as it
// was when the gate came on with no waveform chosen.
if (!m[1].includes('? bus : 0')) throw new Error('the driver no longer reads the bus as "? bus : 0"');
const createNoBus = new Function(m[1].replace('? bus : 0', '? 0 : 0') + '\nreturn createDriver;')();

const data = { mem: Array.from(ram.subarray(MEM0, MEM1 + 1)), base: MEM0,
               tunes: JSON.parse(tunes) };

function render(volume, make) {
  const drv = (make || createDriver)(data, C64Cpu);
  const P = E.createPlayer(drv, 48000, {});
  P.command({ cmd: 'start', tune: 1, run: 0, at: 0 });
  if (volume !== null) { drv.sid[24] = volume; }        // 0 is the page as it was: no $D418
  const out = new Float32Array(96000), block = 4096;
  for (let i = 0; i < out.length && drv.playing(); i += block)
    P.render(out.subarray(i, i + block), Math.min(block, out.length - i), i / 48000, null);
  let peak = 0, sum = 0;
  for (const v of out) { peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  return { peak, rms: Math.sqrt(sum / out.length), vol: drv.sid[24] & 15, playing: drv.playing() };
}
console.log(JSON.stringify({ loud: render(null), silent: render(0), nobus: render(null, createNoBus) }));
"""


def node():
    """The node to run the program with, or None."""
    found = shutil.which("node") or os.path.join(ROOT, "tools", "node", "bin", "node")
    return found if os.path.exists(found) else None


def main():
    fails = 0

    def check(what, ok, more=""):
        nonlocal fails
        print(("ok   " if ok else "FAIL ") + what + ("" if ok else f"  {more}"))
        fails += 0 if ok else 1

    exe = node()
    if not exe:
        if os.environ.get("KIT_REQUIRE_TOOLS"):
            sys.exit("test_music.py: no node, and KIT_REQUIRE_TOOLS is set")
        print("no node: test_music.py is skipped")
        return 0

    program = PROGRAM.replace("MEM0", hex(MUSIC[0])).replace("MEM1", hex(MUSIC[1]))
    with tempfile.TemporaryDirectory() as tmp:
        script = os.path.join(tmp, "render.js")
        with open(script, "w") as f:
            f.write(program)
        run = subprocess.run([exe, script, os.path.join(HERE, "how-it-works.html"),
                              os.path.join(HERE, "listing.json"), ROOT, json.dumps(TUNES)],
                             capture_output=True, text=True, timeout=600)
    if run.returncode != 0:
        sys.exit("test_music.py: the render failed\n" + run.stderr.strip())
    got = json.loads(run.stdout.strip().splitlines()[-1])
    loud, silent, nobus = got["loud"], got["silent"], got["nobus"]

    check(f"tune 1 plays: peak {loud['peak']:.3f}, rms {loud['rms']:.4f}",
          loud["peak"] > 0.1 and loud["rms"] > 0.005, "the player makes no sound")
    check(f"the chip's volume is 15, as $8DD4 sets $D418 = $1F ({loud['vol']})",
          loud["vol"] == 15, "the volume is not the game's")
    check("with $D418 at 0 it is silent, which is one fault this catches",
          silent["peak"] == 0, f"peak {silent['peak']}")
    check("and silent again where a read of $D400-$D418 answers 0, so the INC's gate has no waveform",
          nobus["peak"] == 0, f"peak {nobus['peak']}")
    print(f"{'FAILED' if fails else 'OK'} — the player sounds, and only because $8DD4 and the bus are there")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
