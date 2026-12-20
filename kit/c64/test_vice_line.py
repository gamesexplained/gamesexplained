#!/usr/bin/env python3
"""to_line() in kit/c64/vice.py, on a stand-in for the emulator (#1158): a stopped machine stepped
on until the video chip is on the raster line asked for, read from $D012 and bit 7 of $D011
through the io bank. The stand-in's instructions take from two to seven cycles, and on the
slowest the video chip holds the processor for over a third of each line, as a bad line with all
eight sprites does; no batch of steps may carry the beam past the line asked for, which would
cost a whole frame of stepping. A running machine is refused, and so is a line outside the frame.
No emulator: to_line() itself reached lines 0, 2, 7, 77, 100, 250, 287, 311 and 50 in the
v4.0.0 release on 20 December 2026."""
import os, sys, unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vice

LINES, CYCLES = 312, 63


class Fake:
    """The beam as to_line sees it: a cycle count from the top of the frame, moved on by steps."""
    def __init__(self, cycle=0, per=lambda i: 4, running=False, stuck=False):
        self.cycle, self.per, self.running, self.stuck = cycle, per, running, stuck
        self.steps, self.batches, self.passed = 0, 0, False

    def line(self):
        return self.cycle // CYCLES % LINES

    def paused(self, rpc):
        return not self.running

    def read_mem(self, rpc, a, n, bank=None):
        assert (a, n, bank) == (0xD011, 2, "io"), (a, n, bank)
        ln = self.line()
        return bytes(((ln >> 1) & 0x80 | 0x1B, ln & 0xFF))

    def ask(self, rpc, tool, args):
        assert tool == "vice_execution_step" and not self.running, tool
        self.batches += 1
        if self.stuck:
            return {"status": "ok"}
        for _ in range(args["count"]):
            self.cycle += self.per(self.steps)
            self.steps += 1
        return {"status": "ok"}


def run(fake, target, **kw):
    with mock.patch.multiple(vice, paused=fake.paused, read_mem=fake.read_mem, ask=fake.ask):
        return vice.to_line(None, target, **kw)


class ToLineTests(unittest.TestCase):
    def test_every_line_from_every_start(self):
        for start in (0, 5, 100, 300, 311):
            for target in (0, 2, 7, 77, 255, 256, 287, 311):
                fake = Fake(cycle=start * CYCLES + 17)
                run(fake, target)
                self.assertEqual(fake.line(), target, (start, target))

    def test_never_past_the_line_on_the_slowest_code(self):
        # seven cycles an instruction, and a stall of 24 cycles a line: the beam runs ahead of the
        # steps by the most it can, and must still stop on the line and not go round again
        for target in (1, 100, 311):
            fake = Fake(per=lambda i: 7 + (24 * 7 // 39))
            run(fake, target)
            self.assertEqual(fake.line(), target)
            self.assertLess(fake.cycle, LINES * CYCLES, "it went round the frame again")

    def test_fast_code_in_few_batches(self):
        fake = Fake(per=lambda i: 2 + i % 6)
        run(fake, 250)
        self.assertEqual(fake.line(), 250)
        self.assertLess(fake.batches, 120, "a request for each instruction is slow over the network")

    def test_already_there(self):
        fake = Fake(cycle=77 * CYCLES)
        self.assertEqual(run(fake, 77), 0)
        self.assertEqual(fake.batches, 0)

    def test_a_running_machine_is_refused(self):
        with self.assertRaises(vice.ViceError):
            run(Fake(running=True), 10)

    def test_a_line_outside_the_frame_is_refused(self):
        for bad in (-1, 312):
            with self.assertRaises(ValueError):
                run(Fake(), bad)

    def test_a_beam_that_never_gets_there_gives_up(self):
        with self.assertRaises(vice.ViceError) as e:
            run(Fake(stuck=True), 200, limit=5000)
        self.assertIn("not 200", str(e.exception))

    def test_the_ninth_bit(self):
        fake = Fake(cycle=300 * CYCLES)
        with mock.patch.multiple(vice, read_mem=fake.read_mem):
            self.assertEqual(vice.line(None), 300)


if __name__ == "__main__":
    unittest.main()
