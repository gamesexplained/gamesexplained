# Hawkeye — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 16 December 2026, Silver run (claude-opus-5-5)

- Orient: autostart side 1 runs the BWB/Thalamus menu at $C000; the game asks for side 2 after the loading picture. VICE's snapshot_load leaves the drive empty, so every level snapshot needed side 2 attached again before loads would work (they returned garbage until then).
- Parts: 19, from the loader's request ($5E14, file number (level & $3F) ^ $30): menu, talk, monsters, loading, resident, twelve levels, secret, ending. Level snapshots were reached by poking $0206 and entering at $5C00.
- Coverage: the side-1 programs annotated by three agents one at a time; the twelve level files and the secret level by a decoder of the level format plus hand comments for the code; 100 % in all parts.
- Sample (seed 1612): 41 of 100 wrong, most from one filler template; the templates were rewritten across every part.
- Pages: Music players run the game's own drivers (test_music.js); the map renderer first drew empty cells as character 0 and matched the game's screens 22-85 %; the far background at $B900 fills them, and matches rose to 93-97 % (test_map.js). The mirroring routines had been named as character recolouring until the Graphics port showed they build the right-facing player shapes; renamed in every part.
- Reader review (claude-opus-5-5): 23 findings. Fixed: the Music heading's tune count, three footnote numbers, the secret clock's wording and length, the "dodgy load" warning explained, the loader's exit rewritten and its guess removed, "SECRET / REVEALED" traced to the secret level's end ($1559), the mixer's effects digit noted at the widget, "not traced" phrases moved off the pages, the ammunition refill confirmed at $5DFE, and the high-score save added to Gameplay. Left for Gold (TODO.md): pictures and animations for the talk bug, the bat, items, creatures, the ending figure and map items. Answered: the "not complete" banner is the site's text for a Bronze tier and goes with the tier; the phone-width Contents button over the map is the site template's, not this game's; the F-key difference with C64-Wiki, the shared level tunes and the show's one-time tune stay as they are, each told once where it belongs.
