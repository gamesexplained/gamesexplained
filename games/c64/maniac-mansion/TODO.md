# Maniac Mansion — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Silver: 100 % coverage of the program and of the music's own player,
`facts.md`, all 298 items on the two disk sides answered, a checked sample of
the listing's comments, every feature confirmed or traced but for the two open
questions below, the minisite and its reader review.

- **Gold** needs a person's pass over the pages, section by section.
- **An audit of the whole listing** is recommended: the sample found 14 of
  60 comments wrong or with a wrong detail (23 %, `parts/main/facts.md`, "The
  listing's error rate"). All 14 were corrected; the rest of the listing
  has not been read against the code a second time.

## Coverage

The program (main) and the music's player (music) are at 100 %. The scripts,
SCUMM code on the disk sides, are counted in `coverage.virtual` in main's
`part.json` and decoded by `kit/scumm/scode.py`.

## Open questions

- Which of the 15 pairs of kids can reach which ending. The scripts say that
  any pair can finish; two pairs were played to the end.
- Whether a kid can carry 45 objects at once. Filled by hand, the 45th leaves
  the room and never shows in the list (`parts/main/facts.md`, "Mechanics").

## Leads that are on no page

- A saved game that the drive refuses to write goes unnoticed
  (disk_write, `$4547`): read in the code, not tried on a write-protected disk.
- A seventh sentence in the queue stops the machine
  (sentence_overflow_stop, `$0F14`): no way to queue seven by playing was found.
- With the heap full, the game moves a kid the player is not using to the gate
  (exile_a_kid, `$568D`). How it works tells it from the code; it has not been
  seen in play.
- The game pauses itself after two minutes without the stick (`$FE4D`).
- A table of pixel patterns at `$D400` (third_colour_pixels) that no routine reads.
- Scripts 44 and 152 are never started and do nothing a player would see.

## Ideas

- The Apple II release, the other game in this version of SCUMM, beside this one.
- The demo's own script, which plays a scene by itself (`work/scripts-demo.txt`).
