#!/usr/bin/env python3
"""The kit's SCUMM decoder (kit/scumm/scode.py) and disk reader (kit/scumm/game.py), on bytes
made here and on the kit's test games (kit/scumm/testgame.py, testgame_v0.py). Needs nothing
installed; what ScummVM runs is checked by test_scummvm.py.

  - every handler, assembled with its parameters as constants and as variables, decodes to itself,
    reads every byte it was given, and gives each parameter back as it was written;
  - instructions whose bytes are fixed here by what ScummVM's handlers read decode to the lengths,
    targets and text worked out by hand, $AB among them: switchCostumeSet reads a byte on the C64
    and the NES only;
  - version 0's instructions, whose table and reads are its own, decode to the lengths and text
    worked out by hand from script_v0.cpp, and every opcode of it decodes;
  - a version 0 disk made here, one room with one object, reads back under any name;
  - each test game's disks read back: the index, both rooms, their objects and scripts, and every
    byte of every script is reached by scode.listing.
"""
import os
import shutil
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game  # noqa: E402
import scode  # noqa: E402
import testgame  # noqa: E402
import testgame_v0  # noqa: E402
from game import Game, HEADER  # noqa: E402
from testgame import Asm, Var  # noqa: E402

SPECIAL = {"actorOps", "doSentence", "verbOps", "setVarRange", "pseudoRoom", "switchCostumeSet", "beginOverride",
           "delay"}


def operands_for(spec, as_vars):
    """Operands for a READS spec: each parameter a constant (k*3+1) or variable k+10."""
    out = []
    for k, r in enumerate(spec.split()):
        if r[0] in "BW" and len(r) == 2:
            out.append(Var(k + 10) if as_vars else (-(k * 3 + 1) if r[0] == "W" else k * 3 + 1))
        elif r in ("V", "R", "RI", "b"):
            out.append(k + 20)
        elif r == "sb":
            out.append(-2)
        elif r == "w":
            out.append(0x1234)
        elif r == "J":
            out.append("end")
        elif r in ("S", "N"):
            out.append("TEXT")
    return out


class Decoder(unittest.TestCase):
    def test_every_handler_round_trip(self):
        for name in sorted(set(scode.OPCODES_V12) - SPECIAL):
            spec = scode.READS[name]
            for as_vars in (False, True):
                with self.subTest(handler=name, variables=as_vars):
                    a = Asm()
                    a.op(name, *operands_for(spec, as_vars))
                    a.label("end")
                    code = a.assemble()
                    ins = scode.decode(code, 0)
                    self.assertEqual(ins.name, name)
                    self.assertEqual(ins.end, len(code), "bytes left over or read past")
                    params = [r for r in spec.split() if r[0] in "BW" and len(r) == 2]
                    self.assertEqual(len(ins.params), len(params))
                    for k, (o, r) in enumerate(zip(ins.params, params)):
                        if as_vars:
                            self.assertEqual((o.kind, o.value), ("var", spec.split().index(r) + 10))
                        else:
                            want = spec.split().index(r)
                            self.assertEqual(o.value, -(want * 3 + 1) if r[0] == "W" else want * 3 + 1)
                    if "J" in spec:
                        self.assertEqual(ins.target, len(code), "the jump's target")

    def test_every_opcode_decodes(self):
        """Each of the 256 opcodes, followed by enough bytes, decodes to the handler the table names."""
        for op in range(256):
            code = bytes([op]) + bytes([1, 1, 1, 0, 1, 0, 0, 0]) + bytes(600)
            ins = scode.decode(code, 0) if scode.OPCODES_V12[op] != "beginOverride" else None
            if ins:
                self.assertEqual(ins.name, scode.OPCODES_V12[op])

    def test_switch_costume_set_ab(self):
        """$AB reads one byte on the C64 and the NES, none elsewhere (script_v2.cpp, o2_switchCostumeSet)."""
        code = bytes([0xAB, 0x05, 0x80])
        self.assertEqual(scode.decode(code, 0, platform="c64").end, 2)
        self.assertEqual(scode.decode(code, 0, platform="nes").end, 2)
        self.assertEqual(scode.decode(code, 0, platform="pc").end, 1)
        listed = scode.listing(code, 0)
        self.assertEqual([i.name for i in listed], ["switchCostumeSet", "breakHere"])

    def test_known_bytes(self):
        cases = [
            # isEqual Var[100], 7: goes on when equal, else 3 bytes on from its end
            (bytes.fromhex("48 64 07 00 03 00"), 6, "unless (Var[100] == 7) goto 0009"),
            # the same, the value from Var[101] (bit $80)
            (bytes.fromhex("c8 64 65 03 00"), 5, "unless (Var[100] == Var[101]) goto 0008"),
            # isGreater: ScummVM's jumpRelative(b > a) goes on when the parameter is the greater
            (bytes.fromhex("78 64 07 00 00 00"), 6, "unless (Var[100] < 7) goto 0006"),
            # delay: three bytes, $FFFFFF less the frames
            (bytes.fromhex("2e fb ff ff"), 4, "delay(4)"),
            # beginOverride, its jump's three bytes skipped
            (bytes.fromhex("58 18 05 00"), 4, "beginOverride (on escape, goto 0009)"),
            # doSentence $FB: the verb alone
            (bytes.fromhex("19 fb"), 2, "doSentence(251)"),
            (bytes.fromhex("19 01 64 00 00 00 01"), 7, "doSentence(run, 1, 100, 0)"),
            # verbOps: delete slot, verb on/off, new verb with a name
            (bytes.fromhex("7a 00 03"), 3, "verbOps(delete, slot 3)"),
            (bytes.fromhex("7a ff 01 01"), 4, "verbOps(verb 1, mode 1)"),
            (bytes.fromhex("7a 02 08 00 03 00 55 53 45 00"), 10,
             'verbOps(new verb 2, x 8, y 0, slot 3, preposition 0, "USE")'),
            # actorOps name: an $FF and a code taken with the byte after it, two more after code 4
            (bytes.fromhex("13 01 00 03 41 ff 04 01 02 42 00"), 11, 'actorOps(1, name, 0, "AB")'),
            # a message: code 4 takes a byte (a variable's number)
            (bytes.fromhex("14 01 48 04 05 69 00"), 7, 'print(1, "H{var 5}i")'),
            # setVarRange in words (bit $80) and in bytes
            (bytes.fromhex("a6 6e 02 d4 fe 90 01"), 7, "Var[110][0..1] = -300, 400"),
            (bytes.fromhex("26 6e 03 01 02 03"), 6, "Var[110][0..2] = 1, 2, 3"),
            # setBitVar, getBitVar: the word first
            (bytes.fromhex("1b c0 12 03 01"), 5, "Bit[4800 + 3] = 1"),
            (bytes.fromhex("31 73 c0 12 03"), 5, "Var[115] = Bit[4800 + 3]"),
            # loadRoomWithEgo: object, room, then two signed bytes
            (bytes.fromhex("24 67 00 02 ff ff"), 6, "loadRoomWithEgo(103, 2, -1, -1)"),
            # pseudoRoom: bytes to a 0
            (bytes.fromhex("cc 01 bc bd 00"), 5, "pseudoRoom(1, 188, 189)"),
            # resourceRoutines that ScummVM does nothing for, and one it does
            (bytes.fromhex("0c 03 50"), 3, "resourceRoutines($50, 3)"),
            (bytes.fromhex("0c 03 51"), 3, "resourceRoutines(load script 3)"),
            # variables 14 to 16 point: a read goes through to the variable each holds the number
            # of, a write does not; increment reads through and writes the pointer itself
            (bytes.fromhex("a5 0e 07 78"), 4, "drawObject(Var[Var[14]], 7, Var[120])"),
            (bytes.fromhex("48 0f 07 00 03 00"), 6, "unless (Var[Var[15]] == 7) goto 0009"),
            (bytes.fromhex("5a 0e 44 00"), 4, "Var[14] += 68"),
            (bytes.fromhex("46 10"), 2, "Var[16] = Var[Var[16]] + 1"),
        ]
        for code, end, text in cases:
            with self.subTest(code=code.hex(" ")):
                ins = scode.decode(code, 0)
                self.assertEqual((ins.end, ins.text), (end, text))

    def test_actor_ops_palette(self):
        """actorOps' palette (2) reads one more byte in version 2 only."""
        code = bytes.fromhex("13 01 06 02 09 80")
        self.assertEqual(scode.decode(code, 0, version=1).end, 4)
        self.assertEqual(scode.decode(code, 0, version=2).end, 5)


class Version0(unittest.TestCase):
    """Maniac Mansion on the C64 and the Apple II: no game of the kit's own runs it in ScummVM, so
    these cases are worked out from script_v0.cpp; strace.py check on a game's trace is the oracle."""

    def test_every_opcode_decodes(self):
        for op in range(256):
            code = bytes([op, 1, 1, 1, 0, 1, 0, 0, 0]) + bytes(16)
            if scode.OPCODES_V0[op] == "beginOverride":
                continue
            with self.subTest(opcode=f"${op:02X}"):
                self.assertEqual(scode.decode(code, 0, version=0).name, scode.OPCODES_V0[op])

    def test_known_bytes(self):
        cases = [
            # an object is a byte; bit $80 (first) or $40 (second) makes it the scenery's, 256 more
            ("43 0b 05 06", 4, "doSentence(11, 5, 262)"),
            ("83 0b 05 06", 4, "doSentence(11, 261, 6)"),
            # $FE and $FF are the sentence's own two objects
            ("03 0b fe ff", 4, "doSentence(11, activeObject, activeObject2)"),
            ("76 01 05", 3, "walkActorToObject(1, 261)"),
            # a state handler with bit $40 takes the sentence's object and reads no byte for it
            ("0f 05", 2, "clearState(5, Untouchable)"),
            ("4f", 1, "clearState(activeObject, Untouchable)"),
            # a value is a byte where versions 1 and 2 read a word, and Var[14] does not point
            ("48 14 07 03 00", 5, "unless (Var[20] == 7) goto 0008"),
            ("c8 14 0e 03 00", 5, "unless (Var[20] == Var[14]) goto 0008"),
            ("60 02", 2, "setMode(no new kid)"),
            ("05", 1, "stopCurrentScript()"),
            # a message has no codes that take a byte; / starts a new line
            ("14 01 48 04 2f 69 00", 7, None),
        ]
        for text_bytes, end, text in cases:
            with self.subTest(code=text_bytes):
                ins = scode.decode(bytes.fromhex(text_bytes), 0, version=0)
                self.assertEqual(ins.end, end)
                if text:
                    self.assertEqual(ins.text, text)

    def test_disk(self):
        """A side with version 0's index, a room and an object whose header lacks the class byte."""
        _, version, _, objects, rooms, costumes, scripts, sounds, _ = game.GAMES["maniac"]
        self.assertEqual(version, 0)
        obj = bytearray(20)
        obj[4], obj[6], obj[7], obj[8], obj[10], obj[11], obj[12] = 9, 3, 5, 2, 4, 7, 16
        obj[13] = 17                                    # its name
        obj[14:17] = bytes([1, 22, 0])                  # verb 1's script
        obj = obj[:17] + b"LAMP\0" + bytes([0x46, 0x14, 0x00])         # Var[20]++, end
        obj[0] = len(obj)
        room = bytearray(32) + obj
        room[0], room[20], room[30] = len(room), 1, 32
        script = bytes([7, 0, 0, 0, 0x46, 0x15, 0x00])
        index = bytearray(b"\x31\x0a") + bytes(objects)
        index += bytes([0, ord("1")] + [0] * (rooms - 2)) + bytes([0, 0, 0, 2]) + bytes(2 * (rooms - 2))
        for count in (costumes, scripts, sounds):
            mine = count == scripts
            index += bytes([0, 1 if mine else 0] + [0] * (count - 2))
            index += bytes([0, 0]) + (len(room) if mine else 0).to_bytes(2, "little") + bytes(2 * (count - 2))
        disk = bytearray(testgame.D64_SIZE)
        disk[:len(index)] = index
        at = testgame.sector_at(2, 0)
        disk[at:at + len(room) + len(script)] = room + script
        with tempfile.TemporaryDirectory(prefix="scumm-v0-") as folder:
            path = os.path.join(folder, "any name.d64")
            with open(path, "wb") as f:
                f.write(disk)
            g, side = game.identify(path)
            self.assertEqual((g.id, g.version, side), ("maniac", 0, 1))
            lamp, = g.objects(1)
            self.assertEqual((lamp.number, lamp.name, lamp.verbs), (9, "LAMP", {1: 22}))
            self.assertEqual((lamp.x, lamp.y, lamp.width, lamp.height), (24, 40, 16, 16))
            self.assertEqual((lamp.walk_x, lamp.walk_y), (32, 56))
            self.assertEqual([i.text for i in scode.listing(g.script(1), HEADER, version=0)][:1], ["Var[21]++"])
            self.assertEqual([label for _, _, label in g.layout(1)], ["index", "room 1", "script 1"])


class Disks:
    """What holds of both test games' disks: made is the module that writes them."""

    @classmethod
    def setUpClass(cls):
        cls.work = tempfile.mkdtemp(prefix="scumm-testgame-")
        cls.made.write(cls.work)
        cls.game = Game(cls.work)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.work, ignore_errors=True)

    def test_index(self):
        g = self.game
        self.assertEqual((g.id, g.version, g.platform), self.is_game)
        self.assertEqual(sorted(n for n, (r, o) in enumerate(g.index["script"]) if r),
                         sorted(self.made.GLOBAL_SCRIPTS))
        self.assertEqual([n for n in range(1, g.n_rooms) if g.has_room(n)], sorted(self.made.ROOM_SCRIPTS))

    def test_rooms_and_objects(self):
        g = self.game
        for room in self.made.ROOM_SCRIPTS:
            want = {o: row for o, row in self.made.OBJECTS_AT.items() if row[0] == room}
            got = {o.number: o for o in g.objects(room)}
            self.assertEqual(sorted(got), sorted(want))
            for n, o in got.items():
                self.assertEqual(o.name, want[n][6])
                self.assertEqual(sorted(o.verbs), sorted(self.made.verb_scripts(n)))
                if g.version:           # version 0's sixth column is the object's preposition
                    self.assertEqual(o.klass, want[n][5])
        b, start, end = g.code("i", self.made.KEY)
        self.assertEqual((b[4] | b[5] << 8, start), (self.made.KEY, 0))

    def test_every_byte_decodes(self):
        """Each script's listing reaches every byte of its code: nothing is skipped or read twice."""
        g = self.game
        for where, num, room, b, start, entries in g.scripts():
            _, s, e = g.code(where, num, room)
            listed = scode.listing(b, min(entries.values()), e, g.version, g.platform, entries=list(entries.values()))
            with self.subTest(where=where, number=num, room=room):
                self.assertTrue(listed, "nothing decoded")
                covered = sum(i.length for i in listed)
                first = min(entries.values())
                self.assertEqual(covered, e - first, "bytes not reached")
                for x, y in zip(listed, listed[1:]):
                    self.assertEqual(x.end, y.at, f"a gap or an overlap at {x.end:04X}")

    def test_assembled_scripts_match(self):
        """The global scripts on the disks are the bytes testgame assembled."""
        for n, make in self.made.GLOBAL_SCRIPTS.items():
            self.assertEqual(self.game.script(n)[HEADER:], make().assemble())


class TestGame(Disks, unittest.TestCase):
    made, is_game = testgame, ("zak", 1, "c64")


class TestGameV0(Disks, unittest.TestCase):
    made, is_game = testgame_v0, ("maniac", 0, "c64")


if __name__ == "__main__":
    unittest.main()
