#!/usr/bin/env python3
"""The kit's SCUMM decoder reads the kit's test games as ScummVM runs them.

The test writes the version 1 game (kit/scumm/testgame.py) and the version 0 one
(kit/scumm/testgame_v0.py), plays each in the kit's build of ScummVM with a trace, and checks:

  - every instruction that ran decodes, in kit/scumm/scode.py, to the opcode, the parameters
    (variable or constant, and the constants' values) and a way on that ScummVM's trace shows
    (strace.check finds nothing);
  - every conditional jump the test game checks went where the condition scode.py writes for it
    says, so the conditions' text is ScummVM's, not only their length;
  - every handler ran but the ones the game's NOT_RUN names, and every script, room script and object
    script, one from the inventory among them; restart started the game again;
  - the opcode tables are ScummVM's: each opcode names the handler engines/scumm/script_v2.cpp gives
    it, and in version 0 script_v0.cpp;
  - a run repeats: the same input gives the same trace, and a screenshot is the screen's size;
  - the input's until, verb, object and sentence lines: each until held, and each click hit what
    it named, as the test game's input script saw it;
  - until ready: in version 0 the kid's walk to an object, and the object's script after it, are over
    when it holds, and in a room that has just come up the click after it reaches the game.

The test needs the build `python3 kit/scripts/tools.py get-scummvm` makes; without it, it skips,
and with KIT_REQUIRE_TOOLS set it fails.
"""
import collections
import os
import re
import shutil
import sys
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import scode  # noqa: E402
import scummvm  # noqa: E402
import strace  # noqa: E402
import testgame  # noqa: E402
import testgame_v0  # noqa: E402
from game import Game  # noqa: E402

STOP = 12          # seconds of the game's clock: the whole version 1 game runs in about 4.5
STOP_V0 = 40       # the version 0 one, with the input's clicks, in about 20

# Clicks by a thing's number, once the test game waits for them (testgame.boot, "clicks"); each
# until waits for what the test game's input script, 4, kept of the click before it
INPUT = f"""+0 until var 190 = 1 within 11000
+0 until ready 200 within 2000
+0 verb 1                          # LOOK
+0 until var 186 = 1 within 2000
+0 object {testgame.LAMP}                       # in the room
+0 until var 187 = {testgame.LAMP} within 2000
+0 object {testgame.KEY}                       # in the inventory
+0 until var 188 = {testgame.KEY} within 2000
+0 sentence
+0 until var 184 = 1 within 2000
+0 show var 186 3                  # what script 4 kept of the three clicks
+0 until state {testgame.LAMP} lacks 2 within 2000     # script 1 set its state bits and cleared them
"""

# Version 0's verbs and sentence line are the interpreter's own, so no variable says that a click on
# one was taken: 500 ms between two clicks. The kid starts across the room from the box, on a way
# that runs down and across.
INPUT_V0 = f"""+0 until var 190 = 1 within 30000
+0 until ready 200 within 5000     # the room has just come up
+0 verb {testgame_v0.PUSH}
+500 object {testgame_v0.BOX}
+500 sentence
+300 until ready 200 within 10000
+0 show var 172 1                  # the box's script for Push has run
+0 verb {testgame_v0.USE}
+500 object {testgame_v0.KEY}                    # in the inventory
+500 object {testgame_v0.BOX}                    # in the room
+500 sentence
+0 until var 174 = 4 within 9000
+500 verb 7                        # New Kid
+500 sentence                      # its middle name
+0 until ego 2 within 3000
"""


class Runs:
    """What holds of both games, each played once: made is the module that writes the game."""
    @classmethod
    def setUpClass(cls):
        if not scummvm.available():
            if os.environ.get("KIT_REQUIRE_TOOLS"):
                raise AssertionError(f"no ScummVM for the test ({scummvm.build_line()}), and KIT_REQUIRE_TOOLS is set")
            raise unittest.SkipTest(f"no ScummVM: {scummvm.build_line()}")
        cls.work = scummvm.scratch("test-scummvm-")
        cls.game_dir = cls.made.write(os.path.join(cls.work, "game"))
        cls.game = Game(cls.game_dir)
        cls.trace = os.path.join(cls.work, "run.trace")
        cls.out = scummvm.run(cls.game_dir, cls.input, cls.work, trace=cls.trace, stop=cls.stop)
        cls.steps = strace.steps(cls.trace)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.work, ignore_errors=True)

    def test_decoder_agrees(self):
        self.assertGreater(len(self.steps), 500, f"the trace is short; ScummVM printed:\n{self.out}")
        problems = [f"{strace.label(s)} at {s.at:04X}: {p}" for s, p in strace.check(self.game, self.steps)]
        self.assertEqual(problems, [], "the decoder and ScummVM read these differently")

    def test_conditions(self):
        ends = collections.defaultdict(set)
        for s in self.steps:
            ends[(s.where, s.number, s.room if s.where == "r" else None, s.at)].add(s.end)
        wrong = []
        for key, want in self.made.expectations().items():
            got = ends.get(key)
            if got != {want}:
                code, _, _ = self.game.code(key[0], key[1], key[2])
                ins = scode.decode(code, key[3], self.game.version)
                wrong.append(f"script {key[1]} at {key[3]:04X} {ins.text}: went on to "
                             f"{sorted(f'{e:04X}' for e in got or [] if e is not None) or 'nowhere'}, "
                             f"where the condition says {want:04X}")
        self.assertEqual(wrong, [])

    def test_everything_ran(self):
        table = scode.OPCODES_V12 if self.game.version else scode.OPCODES_V0
        ran = {table[s.opcode] for s in self.steps}
        missed = sorted(set(table) - ran - set(self.made.NOT_RUN))
        self.assertEqual(missed, [], "handlers that never ran")
        scripts = {s.script() for s in self.steps}
        want = {("g", n, None) for n in self.made.GLOBAL_SCRIPTS}
        for room in self.made.ROOM_SCRIPTS:
            want |= {("r", 10001, room), ("r", 10002, room)}
        want |= {("r", o, row[0]) for o, row in self.made.OBJECTS_AT.items() if o != self.made.KEY}
        want.add(("i", self.made.KEY, None))
        self.assertEqual(sorted(want - scripts), [], "scripts that never ran")
        starts = [s for s in self.steps if s.script() == ("g", 1, None) and s.at == 4]
        self.assertGreaterEqual(len(starts), 2, "restart did not start the game again")

    def test_input_clicks(self):
        """Each until held, in turn: the verb, the object in the room, the one in the inventory and
        the sentence line were each clicked where the game shows them."""
        with open(self.trace) as f:
            held = [ln.split(": ", 1)[1].strip() for ln in f if ln.startswith("# ") and " held: " in ln]
        want = [re.split(r"\+\d+ ", ln, maxsplit=1)[1].split(" #")[0].strip()
                for ln in self.input.splitlines() if re.match(r"\+\d+ until", ln)]
        self.assertEqual(held, want, f"ScummVM printed:\n{self.out}")


class Version1(Runs, unittest.TestCase):
    made, input, stop = testgame, INPUT, STOP

    def test_show(self):
        """A show line writes the values at that moment into the trace: the verb and the two objects
        clicked."""
        with open(self.trace) as f:
            shown = [ln.split(" on: ", 1)[1].split() for ln in f if ln.startswith("# ") and " var 186 on: " in ln]
        self.assertEqual(shown, [["1", str(testgame.LAMP), str(testgame.KEY)]])

    def test_opcode_table(self):
        """Each opcode names the handler ScummVM's version 2 table gives it (o2_, o4_, o5_ dropped)."""
        with open(os.path.join(scummvm.SRC, "engines", "scumm", "script_v2.cpp"), encoding="utf-8") as f:
            text = f.read()
        table = {int(op, 16): name for op, name in re.findall(r"OPCODE\(0x([0-9a-fA-F]{2}), o\d_(\w+)\)", text)}
        self.assertEqual(len(table), 256)
        wrong = [(f"${op:02X}", scode.OPCODES_V12[op], table[op]) for op in range(256)
                 if scode.OPCODES_V12[op] != table[op]]
        self.assertEqual(wrong, [], "opcodes the kit names differently from ScummVM")

    def test_repeats_and_screenshot(self):
        """The same input gives the same trace (the kit's clock moves only when the game waits), and
        a screenshot is 320 by 200."""
        traces = []
        for k in (1, 2):
            trace = os.path.join(self.work, f"repeat{k}.trace")
            scummvm.run(self.game_dir, "1000 shot screen.png\n3000 quit\n", os.path.join(self.work, f"shots{k}"),
                        trace=trace)
            with open(trace) as f:
                traces.append([ln for ln in f if not ln.startswith("#")])
        self.assertGreater(len(traces[0]), 100)
        self.assertEqual(traces[0], traces[1], "two runs with the same input gave different traces")
        with open(os.path.join(self.work, "shots1", "screen.png"), "rb") as f:
            png = f.read()
        self.assertEqual(png[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual((int.from_bytes(png[16:20], "big"), int.from_bytes(png[20:24], "big")), (320, 200))


class Version0(Runs, unittest.TestCase):
    made, input, stop = testgame_v0, INPUT_V0, STOP_V0

    def test_ready_waits_for_the_walk(self):
        """After the click on the sentence line, ready held only once the kid had crossed the room
        and the box's script had counted the push."""
        with open(self.trace) as f:
            shown = [ln.split(" on: ", 1)[1].split() for ln in f if ln.startswith("# ") and " var 172 on: " in ln]
        self.assertEqual(shown, [["1"]])

    def test_opcode_table(self):
        """Each opcode names the handler ScummVM's version 0 table gives it: o_, o2_, o4_ and o5_ ones."""
        with open(os.path.join(scummvm.SRC, "engines", "scumm", "script_v0.cpp"), encoding="utf-8") as f:
            text = f.read()
        table = {int(op, 16): name for op, name in re.findall(r"OPCODE\(0x([0-9a-fA-F]{2}), o\d?_(\w+)\)", text)}
        self.assertEqual(len(table), 256)
        wrong = [(f"${op:02X}", scode.OPCODES_V0[op], table[op]) for op in range(256)
                 if scode.OPCODES_V0[op] != table[op]]
        self.assertEqual(wrong, [], "opcodes the kit names differently from ScummVM")


if __name__ == "__main__":
    unittest.main()
