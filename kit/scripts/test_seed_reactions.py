#!/usr/bin/env python3
"""seed_reactions.py: the catalogue's game folders are read from the home page's
links, a platform's own page is left out, and pages go to the seed in batches
the Worker takes."""
import importlib.util
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("seed_reactions", os.path.join(HERE, "seed_reactions.py"))
seed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seed)

home = """
<a href="c64/">Commodore 64</a>
<a href="c64/wizball/">Wizball</a>
<a href='spectrum/ant-attack/'>Ant Attack</a>
<a href="c64/wizball/">Wizball again</a>
<a href="about.html">About</a>
<a href="https://example.com/c64/wizball/">elsewhere</a>
"""
assert seed.game_hrefs(home) == ["c64/wizball/", "spectrum/ant-attack/"], seed.game_hrefs(home)

pages = [f"/c64/game-{i}/index.html" for i in range(85)]
assert [len(b) for b in seed.batches(pages)] == [40, 40, 5]
assert seed.batches([]) == []

print("OK - seed_reactions: reads the catalogue's games and batches pages for the seed")
