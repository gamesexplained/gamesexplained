#!/usr/bin/env python3
"""A SCUMM game's disks in the media ledger: kit/c64/media.py lists what the game's index names,
whatever the images are called, and side 2 through the side 1 beside it. The disks are the kit's
own test game (testgame.py), so nobody's images are needed."""
import os, shutil, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(os.path.dirname(HERE), "c64")]
import game        # noqa: E402
import media       # noqa: E402
import testgame    # noqa: E402


class ScummMedia(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp)
        testgame.write(self.tmp)
        for a, b in (("zak1.d64", "first.d64"), ("zak2.d64", "second.d64")):
            os.rename(os.path.join(self.tmp, a), os.path.join(self.tmp, b))

    def test_a_resource_is_an_item(self):
        first, second = (os.path.join(self.tmp, n) for n in ("first.d64", "second.d64"))
        g, side = game.identify(first)
        self.assertEqual((g.id, side), ("zak", 1))
        got = {i["label"]: i for i in media.items(first)["items"]}
        self.assertIn("index", got)
        rooms = [r for r in range(1, g.n_rooms) if g.has_room(r) and g.room_side[r] == ord("1")]
        self.assertTrue(rooms)
        for r in rooms:
            self.assertEqual(got[f"room {r}"]["raw"], g.room(r))
        self.assertEqual(game.identify(second)[1], 2)
        self.assertIn("side 2's mark", {i["label"] for i in media.items(second)["items"]})

    def test_side_2_alone_and_other_disks_are_ordinary(self):
        os.remove(os.path.join(self.tmp, "first.d64"))
        self.assertIsNone(game.identify(os.path.join(self.tmp, "second.d64")))
        plain = os.path.join(self.tmp, "plain.d64")
        with open(plain, "wb") as f:
            f.write(bytes(174848))
        self.assertIsNone(game.identify(plain))


if __name__ == "__main__":
    unittest.main()
