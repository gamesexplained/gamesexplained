#!/usr/bin/env python3
"""scummvm.py's download of ScummVM's source tries again when the network drops out, and gives up in
the end. Nothing is fetched: urlopen is replaced by one that fails as often as it is told to."""
import contextlib
import hashlib
import io
import os
import sys
import tempfile
import unittest
import urllib.error
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import scummvm  # noqa: E402

DATA = b"the release's source"


class Download(unittest.TestCase):
    def run_it(self, failures):
        asked = []

        def urlopen(url, timeout):
            asked.append(url)
            if len(asked) <= failures:
                raise urllib.error.URLError(OSError(101, "Network is unreachable"))
            return io.BytesIO(DATA)

        with tempfile.TemporaryDirectory() as folder, \
                mock.patch("urllib.request.urlopen", urlopen), mock.patch.object(scummvm, "DIR", folder), \
                mock.patch.object(scummvm, "SHA256", hashlib.sha256(DATA).hexdigest()), \
                contextlib.redirect_stdout(io.StringIO()):
            try:
                with open(scummvm.download(wait=0), "rb") as f:
                    return len(asked), f.read()
            except urllib.error.URLError:
                return len(asked), None

    def test_tries_again(self):
        self.assertEqual(self.run_it(failures=2), (3, DATA))

    def test_gives_up(self):
        self.assertEqual(self.run_it(failures=9), (4, None))


if __name__ == "__main__":
    unittest.main()
