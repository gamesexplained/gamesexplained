# Road Runner — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The disk

Eight files looked like garbage in the directory: 252 bytes, odd load
addresses, and dozens of sectors that belonged to no file. The fast loader
undoes an EOR with `$FF` on every byte, the sector links included, so the
DOS follows a wrong link after the first sector. Following the links with
the EOR gave whole files, and the loose sectors turned out to be their
bodies.

A sprite file loads its own last picture and RUNLOADER then loads over it.
The game's memory no longer holds Wile E.'s third shrug. It came back from a
snapshot taken before RUNLOADER.

## Reading the code

- Scenes that exist and are never started were found by asking, for every
  flag, who writes it. Two flags are read and never set.
- `BIT` used to skip two bytes made the disassembler put labels inside
  instructions. They are explained in place.
- Tune 21 was called unused because no code asks for it by number. The driver
  goes on to it by itself after tune 28. Playing every number until it ended
  settled which are truly unused.
- A script named `dis.py` in `work/` shadowed Python's own module and broke
  others. It is called `rdis.py`.

## Checking

- The checker found 7 wrong details in 60 comments.
- The test of the chase showed that the taunt measures distance in eight bits
  and wraps round, so far apart can count as near. The port follows it. An
  attempt to show it with the stick alone failed: Wile E. arrives first.
- The test of the levels failed in one cell of level 10. The first thought was
  a mistake in the page. It was the game: a mine that is never laid, now a
  section on Discoveries.
- The reader who reviewed the pages ran the game's routines instead of
  trusting the notes, and found twelve wrong statements and several better
  rules than the ones on the page. Most had one cause: a routine was read at
  its main path, and the test of the port called that routine alone, so a
  caller that resets the count, or skips the catch, went unseen. All were
  settled, the largest by trying them in VICE: ten new or rewritten sections,
  a demonstration of the rocket, and stacked tables on a phone. Left out: a
  piece of what looks like a railway on the trails, since nothing says what it
  was for. The rescue and the helicopter have no demonstration, because the
  rule is one sentence each. The reader ran on the model `game.json` names.
- Writing the rocket's port showed that the byte that should alternate its
  lanes is never cleared. The comments had said "by turns" because the code
  for both ways is there.
- The music test passed while the players were silent. The driver starts a note
  with `INC` on the SID's control register, which reads a write-only register.
  The page and the test both answered 0 to that read, so both lost the
  waveform and agreed. A SID answers with the last byte written.
  `kit/c64/sid_check.js` caught it by listening.
