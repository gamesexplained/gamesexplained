# Alien Syndrome — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Silver run, 21 to 22 December 2026 (claude-opus-5-5)

- The disk hides 54 of its 56 files as directory entries of type 0 named
  by one byte. The first guess at the drive's search order (sectors 1, 3,
  5 ...) was wrong; the drive code reads 18/1, 4, 7, 10, 13, 16, then 2.
- The game is fifteen loads, each made a part: the title, rounds 1 to 7,
  bosses 1 to 6 and the ending. Round 1, boss 1 and the title were read
  from the code; the other rounds and bosses were carried from them with
  `carry.py` and read again routine by routine for what differs.
- The title's pictures were first labelled at the end values of
  self-modified operands; the real data starts were found later. The title
  itself is file G, not F (F is the loading-picture program).
- Sample, seed 2212, 65 comments, one checker: 17 wrong in a detail. Two
  families of wrong came from carrying: round 1's packed-file name and end
  copied into every round, and the bosses' `player_dx`/`player_dy` and the
  score-offset table names swapped. All were corrected, 144 copies in all.
- Drawing every part's sprite bank for the Graphics tab showed the six
  arrival words (ASOPHY, HUGGER, TACAPY, MINNOW, YOCOTIE, MINENOR); drawing
  round 7's whole map showed the word Stoat beside its room.
- Reader review (claude-opus-5-5, one reader): ten findings. Held and
  fixed: the clock running out restarts the round (it does not end the
  game), and only then is the map put back; every points figure was out
  by ten (the status bar prints two zeros after five stored digits), and
  the round-complete comrade bonus is 200, not 2,000; one alien bullet at
  a time; boss weapon damage added; the ending tune's label renamed;
  process wording and three hard sentences rewritten. Declined: a sound
  effects player (Silver asks for every tune, and the effects are short
  track lists that need each round's effect numbers to name them); boss
  character frames as pictures (the Gameplay tab's screenshots show each
  boss as drawn). The MAP panels stay an open question.
