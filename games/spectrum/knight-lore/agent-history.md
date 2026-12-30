# Knight Lore — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026 (claude-opus-5-5)

**Load and orientation.** The TOSEC original (`Knight Lore (1984)(Ultimate
Play The Game).tzx`) loaded in ZEsarUX 13.0 as a 48K; the hand-over at
`$6100` was caught with a PC checkpoint and saved as `work/entry.sna`.
Speedlock 1 decodes the 30,720-byte block as it arrives, so the listing
starts from memory at the hand-over, not from the tape.

**Annotation.** One agent, SkoolKit 10.2 control files generated from
hand-written annotation files kept in the cloud session's own
scratch folder, not in the repository (the control file in `work/` is
what they made), to 100 % coverage: 717 symbols, 722 comments. The sample
of 65 found 6 wrong in a detail, over the mark; all were corrected with
the comments that shared each belief.

**The port.** All 230 labelled routines were written again in JavaScript
(`port/src`), run in lockstep with the game's code on the kit's Z80
(`port/test/lockstep.js`) from boot, from states in every room and over
recorded and scripted games, identical at every routine's end. The port
showed four more comments wrong (`door_guide`, `player_turn`,
`turn_rotational`, `charm_in_cauldron`). The page's clock is fitted to
the machine's T-states (`port/cost.json`). `test_play.js` holds the
published Play page.

**Pages.** Merged main (kit 0.0.369) before the pages, so the Overview is
`index.html` and How it works `how-it-works.html`. `port/scripts/build-pages.js`
writes How it works, the Map, Graphics and the Overview from templates in
`port/`. How it works opens with the live tape load, as the Spectrum
steps skill says for a game with an Overview; its data comes from
`node kit/spectrum/tapeload.js work/knight-lore.tzx --cut 136:6913 --live 0x0556:0x053F --live 0x60A8 --after 0.1 --out work/tape-load.json`
("the page's run matches the whole-ROM run"; without the tape the
builder keeps the data `how-it-works.html` already carries). The load
was first built on the Overview, after "The game", and moved when main's
skill placed it on How it works (13 December 2026). `port/scripts/build-play.js`
writes the Play tab. Reviews were read off archive.org's scans: Crash 12
pages 16 and 17, Sinclair User 35 page 23, Your Spectrum 12 page 33, and
Roger Kean's interview with the Stampers in Crash 51, pages 35 to 38.
C&VG 39's text layer never found its review, so it was left out rather
than quoted from a database's summary.

**Wrong turns.** The first harness for a whole-tape load dropped the
TZX's pulse-sequence blocks and loaded nothing on either machine; with
every block it reached the menu on both, and the 128 crashed on the first
pass of play. A first test of the start room pressed 0 during the title
tune, which starts the game before the menu turns, so all 24 starts gave
room $8F; waiting for the tune to end gave all four rooms. The notes had
said the key that stops the title tune is not seen by the menu, which is
wrong (the reader review found it). `orientation.md` had Speedlock's
speed as twice the ROM's; it is about one and a half times. The "charm
destroyed inside another object" lead was taken off Discoveries because
it was not shown in normal play.

**Reader review** (claude-opus-5-5, a separate agent given
`kit/skills/core/75-review/reader.md`; report in
`work/reports/reader-review.md`). It found: the four-of-each charm
placement and that the start room fixes the first game's charm order
(both checked in the code and on 24 live starts, now Discoveries
"charms"); the title-tune key claim (fixed in `facts.md`, How it works,
Discoveries); the 128 section's "menu reads with A = 0" (the title
tune's check does; fixed); the dice section's missing wrap at 65,536
passes (fixed); the Overview's panel colour sentence (fixed); "Rooms
tab" for Map (fixed); a heading that said "stands still" (fixed); the
load_movables lead, which drops cannot reach (How it works and
`facts.md` corrected); the day's length (784 passes, added); Graphics'
grouping, which filed the crystal ball with the creatures and a block
with the sparkles (fixed), and its 103 against 104 sprites (the 104th is
empty; said on the page); tables cut off on a phone (now scroll). Left,
in `TODO.md`: a figure for the depth sort, the scenery lists on the
rooms section, doorways and charm places on the Map, animation and head
facings on Graphics, the odd rooms' rules.

## 30 December 2026: the Sound tab

The music section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
