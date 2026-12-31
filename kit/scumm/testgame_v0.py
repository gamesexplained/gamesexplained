#!/usr/bin/env python3
"""The kit's test game in SCUMM version 0, Maniac Mansion's on the C64: two rooms, two actors who
share a small costume, a few objects of the game's own and two pieces of scenery, and scripts that
run every version 0 instruction ScummVM can run without a tune. kit/scumm/test_scummvm.py runs it
in the kit's ScummVM, as it runs kit/scumm/testgame.py's version 1 game, whose parts it is made of.

  write(folder)       maniac1.d64 and maniac2.d64 into folder (ScummVM takes them for the C64 game)
  expectations()      where each conditional jump it checks must go
  NOT_RUN             the handlers it leaves out, and why

The verbs are the interpreter's own, and so is what happens when one is clicked: the kid walks to
the object, and then the object's script for the verb runs, or script 3 when it has none. Script 1
runs through the instructions and then waits for the input's clicks, the last of them on New Kid;
that makes actor 2 the one the player moves, and the game starts again.

Run as a script: testgame_v0.py <folder>
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import testgame  # noqa: E402
from testgame import Active, Asm, Var  # noqa: E402

# How many resources ScummVM reads for each room (engines/scumm/file.cpp, maniacResourcesPerFile):
# the rooms used are two with space for the rest
FIRST, SECOND = 5, 7
RESOURCES_PER_FILE = {FIRST: 12, SECOND: 13}

NOT_RUN = {"startSound": "needs a tune, which the test game does not have",
           "startMusic": "needs a tune, which the test game does not have"}

OPEN, FIX, PUSH, USE, WALK_TO, PICK_UP, ANY_OTHER = 1, 6, 9, 11, 13, 14, 15     # the verbs' numbers (verbs.h)
SCENERY = 256
LAMP, BOX, KEY, DOOR, SINK, RUG = 10, 11, 12, 13, SCENERY + 10, SCENERY + 14
# where each object is: room, x, y, width, height (in 8-pixel cells), its preposition (2: with), name
OBJECTS_AT = {
    LAMP: (FIRST, 4, 8, 2, 2, 0, "LAMP"),
    BOX: (FIRST, 34, 12, 3, 2, 0, "BOX"),
    KEY: (FIRST, 18, 12, 1, 1, 2, "KEY"),
    SINK: (FIRST, 24, 8, 2, 2, 0, "SINK"),
    RUG: (SECOND, 20, 12, 2, 1, 0, "RUG"),
    DOOR: (SECOND, 10, 6, 2, 4, 0, "DOOR"),
}
# the variable each object's script for each verb counts in
COUNTS = {LAMP: {OPEN: 170, ANY_OTHER: 171}, BOX: {PUSH: 172}, KEY: {PICK_UP: 173, USE: 174},
          SINK: {OPEN: 175}, RUG: {OPEN: 176}, DOOR: {OPEN: 177}}
ROOM_SCRIPTS = {FIRST: (141, 142), SECOND: (143, 144)}      # room: (variable its entry counts, its exit)
BOX_V0 = bytes([0, 39, 20, 60, 0, 0xFF]) + bytes([0, 0, 0, 0, 0xFF])     # one walk box, and its matrix


def verb_scripts(number):
    out = {}
    for verb, var in COUNTS[number].items():
        a = Asm(0)
        if verb == PICK_UP:
            a.pickupObject(Active(1))
        a.increment(var)
        a.stopObjectCode()
        out[verb] = a
    return out


def block(number):
    """An object's code block: version 1's without the class byte, so all after it is a byte earlier."""
    _, x, y, w, h, prep, name = OBJECTS_AT[number]
    b = bytearray(testgame.obcd(number, x, y, w, h, 0, name, verb_scripts(number)))
    del b[6]
    b[0:2] = len(b).to_bytes(2, "little")
    b[11] |= prep << 5                          # the walk-to row's high bits
    b[12] |= 2                                  # an actor faces the player when it arrives
    b[13] -= 1
    p = 14
    while b[p]:
        b[p + 1] -= 1
        p += 2
    return bytes(b)


def boot():
    """Script 1."""
    a = Asm(0)
    n = iter(range(1000))

    def check(op, *args, expect, opcode=None):
        """A conditional jump to a label just past one instruction: expect is where it must go."""
        label = f"check{next(n)}"
        a.op(op, *args, label, expect=expect, opcode=opcode)
        a.increment(199)
        a.label(label)

    def wait(var, value):
        """Give way to the interpreter until the variable is the value."""
        label = f"wait{next(n)}"
        a.label(label)
        a.breakHere()
        a.isEqual(var, value, label)

    # -- the interpreter's own state and the actors
    a.move(0, 1)                             # VAR_EGO: actor 1
    for i, kid in enumerate((1, 2, 1)):      # the three names New Kid offers
        a.move(97 + i, kid)
    a.screenPrepare()
    a.op("nop")
    a.op("dummy")
    a.setMode(3)                             # normal play
    a.move(120, 2)
    a.lights(Var(120))                       # on
    for kind, number in (("Room", FIRST), ("Script", 6), ("Costume", 1), ("Sound", 1)):
        a.op("load" + kind, number)
        a.op("lock" + kind, number)
        a.op("unlock" + kind, number)
    # -- into a room: the camera follows an actor there, and the entry script runs
    a.putActorInRoom(1, FIRST)
    a.putActor(1, 10, 40)
    a.move(150, 30)
    a.putActorInRoom(2, Var(121))            # nowhere
    a.actorFollowCamera(1)
    check("isEqual", 141, 1, expect="next")
    a.putActorInRoom(2, Var(4))              # VAR_ROOM
    a.putActor(2, Var(150), 40)
    a.setCameraAt(20)
    a.panCameraTo(20)
    # -- actors walking
    a.walkActorTo(1, 20, 40)
    a.walkActorToActor(1, 2, 3)
    a.walkActorToObject(1, LAMP)
    a.walkActorToObject(Var(0), SINK)
    a.getActorMoving(209, 1)
    a.putActorAtObject(2, KEY)
    a.putActorAtObject(2, SINK)
    a.animateActor(1, 6, 1)                  # stand facing the player
    a.animateActor(1, 0xFF, 0)               # stop
    a.getActorMoving(209, 1)
    check("isEqual", 209, 2, expect="next")  # version 0's mark for an actor that has arrived
    for i, h in enumerate(("getActorX", "getActorY", "getActorRoom", "getActorFacing")):
        a.op(h, 200 + i, 1)
    check("isEqual", 202, FIRST, expect="next")
    a.actorFromPos(208, Var(150), 40)       # version 0 has no form with the column a constant
    a.getClosestActor(210, 1)
    a.getDist(211, 1, 2)
    a.getDist(211, Var(0), LAMP)
    # -- an actor's own flags, and the bit variables, a byte's number and a bit's
    a.setActorBitVar(1, 2, 1)
    a.getActorBitVar(212, 1, 2)
    check("isEqual", 212, 1, expect="next")
    a.setActorBitVar(1, Var(120), 0)
    a.getActorBitVar(212, Var(0), 2)
    check("isEqual", 212, 0, expect="next")
    a.setBitVar(30, 3, 1)
    a.getBitVar(213, 30, 3)
    check("isEqual", 213, 1, expect="next")
    a.setBitVar(30, 3, Var(121))
    a.getBitVar(213, 30, 3)
    check("isEqual", 213, 0, expect="next")
    # -- a sentence: the kid walks to the object, then its script runs; what it named stays the
    # sentence's object for the instructions after
    a.doSentence(OPEN, LAMP, 0)
    wait(170, 1)
    states = [("IntrinsicOn", "IntrinsicOff"), ("Locked", "Unlocked"), ("Untouchable", "Touchable")]
    for on, off in states:                   # an ifState handler goes on when the state is the other way from its name
        for mine, other in ((LAMP, Active(1)), (Active(1), LAMP)):
            a.op("setState" + on, mine)
            check("ifState" + on, other, expect="jump")
            check("ifState" + off, mine, expect="next")
            a.op("setState" + off, other)
            check("ifState" + on, mine, expect="next")
            check("ifState" + off, other, expect="jump")
    a.setObjectName(Active(1), "LANTERN")
    a.setObjectName(BOX, "CRATE")
    a.setObjectName(SINK, "BASIN")
    a.doSentence(PUSH, Active(1), 0)         # a verb the lamp's fallback answers
    wait(171, 1)
    a.doSentence(FIX, BOX, 0)                # one the box has no script for: script 3
    wait(183, 1)
    check("isEqual", 184, FIX, expect="next")
    a.doSentence(OPEN, SINK, 0)              # scenery
    wait(175, 1)
    a.doSentence(PICK_UP, KEY, 0)            # its script picks up the sentence's object
    wait(173, 1)
    a.getObjectOwner(214, KEY)
    check("isEqual", 214, 1, expect="next")
    a.pickupObject(KEY)                      # already carried: nothing
    a.doSentence(USE, KEY, BOX)              # its script runs from the inventory
    wait(174, 1)
    check("isEqual", 5, BOX, expect="next")  # VAR_ACTIVE_OBJECT2
    check("ifEqualActiveObject2", BOX, expect="next")
    check("ifNotEqualActiveObject2", BOX, expect="jump")
    check("ifEqualActiveObject2", LAMP, expect="jump")
    # -- a cutscene; it also clears the count of sentences, of which ScummVM drops the seventh in a
    # row that comes from scripts alone (checkAndRunSentenceScript)
    a.cutscene()
    a.beginOverride("overridden")
    a.increment(133)
    a.label("overridden")
    a.op("endCutscene")
    a.doSentence(USE, Active(1), Active(2))
    wait(174, 2)
    a.doSentence(USE, KEY, SINK)
    wait(174, 3)
    check("ifEqualActiveObject2", SINK - SCENERY, expect="jump", opcode=0x64)      # a game's object 10 is not it
    check("ifEqualActiveObject2", SINK - SCENERY, expect="next", opcode=0xE4)      # scenery's 10 is
    check("ifNotEqualActiveObject2", SINK - SCENERY, expect="next", opcode=0x24)
    check("ifNotEqualActiveObject2", SINK - SCENERY, expect="jump", opcode=0xA4)
    a.setOwnerOf(KEY, 2)
    a.getObjectOwner(214, KEY)
    check("isEqual", 214, 2, expect="next")
    a.setOwnerOf(KEY, 1)
    # -- text
    a.print(1, "HELLO/THERE")
    a.op("print", 1, "HELLO", opcode=0x94)   # ScummVM's version 5 handler, whose actor can be a variable
    a.printEgo("BYE")
    # -- variables; a value is a byte
    a.move(100, 5)
    a.move(101, Var(100))
    a.add(100, 3)
    a.add(100, Var(101))
    a.subtract(100, 2)
    a.subtract(100, Var(101))
    a.increment(100)
    a.decrement(100)
    check("isEqual", 100, 6, expect="next")
    a.move(14, 130)
    check("isEqual", 14, 130, expect="next")  # variable 14 does not point, as version 1's does
    a.getRandomNr(116, 9)
    a.move(117, 5)
    for op, holds in (("isEqual", (False, True, False)), ("isNotEqual", (True, False, True)),
                      ("isGreater", (False, False, True)), ("isGreaterEqual", (False, True, True)),
                      ("isLess", (True, False, False)), ("isLessEqual", (True, True, False))):
        for value, h in zip((4, 5, 6), holds):
            check(op, 117, value, expect="next" if h else "jump")
    check("isLess", 117, Var(100), expect="jump")         # 5 > 6 does not hold
    check("equalZero", 198, expect="next")
    check("notEqualZero", 198, expect="jump")
    check("equalZero", 117, expect="jump")
    check("notEqualZero", 117, expect="next")
    a.jumpRelative("over")                   # forward, back, and forward again
    a.label("back")
    a.increment(199)
    a.jumpRelative("done")
    a.label("over")
    a.jumpRelative("back")
    a.label("done")
    # -- scripts
    a.startScript(6)                         # a background loop
    a.breakHere()
    a.isScriptRunning(130, 6)
    check("isEqual", 130, 1, expect="next")
    a.delay(3)
    a.stopScript(6)
    a.isScriptRunning(130, 6)
    check("isEqual", 130, 0, expect="next")
    a.startScript(8)                         # on the other disk
    check("isEqual", 181, 1, expect="next")
    a.move(132, 7)
    a.startScript(Var(132))                  # stops itself
    check("isEqual", 182, 1, expect="next")
    # -- sounds that are not playing
    a.isSoundRunning(134, 1)
    a.stopSound(1)
    a.stopMusic()
    # -- through a door to another room, on the other disk, and back
    a.loadRoomWithEgo(DOOR, SECOND)
    check("isEqual", 143, 1, expect="next")  # its entry script ran
    a.doSentence(OPEN, RUG, 0)
    wait(176, 1)
    a.doSentence(OPEN, DOOR, 0)
    wait(177, 1)
    a.putActorInRoom(1, FIRST)
    a.putActor(1, 2, 24)                     # far from the box: the way there runs down and across
    a.actorFollowCamera(1)
    check("isEqual", 144, 1, expect="next")  # room 2's exit script ran
    a.saveLoadGame(135, 2)                   # save
    a.move(190, 1)
    # -- clicks, until the last of the input's makes the player's kid actor 2
    wait(0, 2)
    a.restart()
    return a



def no_script_for_the_verb():
    """Script 3: ScummVM runs it for a verb the object has no script for, in VAR_ACTIVE_VERB."""
    a = Asm(0)
    a.increment(183)
    a.move(184, Var(9))
    a.stopCurrentScript()
    return a


def background():
    a = Asm(0)
    a.label("loop")
    a.increment(160)
    a.breakHere()
    a.jumpRelative("loop")
    return a


def stops_itself():
    a = Asm(0)
    a.increment(182)
    a.stopScript(0)
    return a


GLOBAL_SCRIPTS = {1: boot, 3: no_script_for_the_verb, 6: background, 7: stops_itself,
                  8: lambda: testgame.counting_script(181, 0)}


def costume():
    """An actor of one picture, a block 24 pixels wide and 40 high, on the first of its eight limbs.
    From byte 9 on (site/lib/scumm.js): the low bytes of the two pictures' addresses at 2, a
    frame's place in them at 6, the high bytes at 9, the limbs' commands at 12, and at 26 the 20
    animations, all the same."""
    animations = 20
    block, nothing = 26 + 8 * animations, 26 + 8 * animations + 6 + 3 * 40
    body = bytearray([0, 0, block & 255, nothing & 255, 0, 0, 0, 1, 0, block >> 8, nothing >> 8, 0])
    body += bytes([8] + [9] * 7) + bytes([10, 12]) + bytes([6, 0xFF, 7, 0xFF])       # limb 0's run at 10, the others' at 12
    body += bytes(8 * animations)
    body += bytes([3, 40, 0, 0, 0, 0]) + bytes([0xAA] * 120) + bytes([1, 0, 0, 0, 0, 0])
    head = bytes([0, 0, 0, 0, 9, 12, 0, 26, 0])
    return testgame.script_resource(head[4:] + bytes(body))


def files():
    def make(number):
        return testgame.room(number, OBJECTS_AT, block, BOX_V0, ROOM_SCRIPTS, 0)
    rooms = {r: [("room", r, make(r))] for r in (FIRST, SECOND)}
    rooms[FIRST] += [("costume", n, costume()) for n in (1, 2)]
    rooms[FIRST].append(("sound", 1, testgame.script_resource(bytes(16))))       # loaded, never played
    for n, script in sorted(GLOBAL_SCRIPTS.items()):
        rooms[SECOND if n == 8 else FIRST].append(("script", n, testgame.script_resource(script().assemble())))
    return testgame.pack(rooms, RESOURCES_PER_FILE)


def write(folder):
    return testgame.disks(folder, "maniac", *files())


def expectations():
    return testgame.expectations(GLOBAL_SCRIPTS, 0)


def main(argv):
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0
    print(f"wrote {os.path.join(write(argv[0]), 'maniac1.d64')} and maniac2.d64")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
