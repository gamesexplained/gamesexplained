# Solomon's Key — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Tier: bronze (run of 2026-12-20/21, chosen by the contributor). The model
was Mistral 5 Flash (Preview)[max], not on the proven list, so the game
also waits on the maintainer's check in `kit/CHECKING.md` before any
later tier.

Done: orient (`orientation.md`, snapshots `entry`/`title`/`play-round1`),
media list (`media.json`, one file, answered `part --packed`: boot stub,
loader, packed cracktro and packed game in one), features (`features.md`,
`reference/`), text question settled (no charset; all text is ASCII drawn
into the bitmap), sweep (`facts.md`: string list, register census, dispatch
table, data regions), `symbols.json` and `listing.json` built from
`work/play-round1.vsf` (coverage 79.0 % explained of tracked bytes, code
57.8 %, data 84.0 %, after the coverage sessions named the object system,
music driver, input readers, screen drawing, the room data format, the
level editor, the room loader with its mapping tables, and the room
graphics system), Bronze
cut (`index.html`, `how-it-works.html` deleted), retrospective
(`kit-feedback.md`, lesson file).

What Silver needs, in workflow order:

- media answers: done — the one file is answered `part --packed`
- annotation and coverage (`50-coverage`): the decode is partial
  (traced from $080F and $1569); the untracked data regions are listed by
  `coverage.py --live` (62 stretches, 14.5 KB — the largest $E9F7-$FAF2
  under the KERNAL and $BA26-$BB43 after the attribute blob; the rest are
  small gaps between decoded routines); the coordinate/movement
  tables under the KERNAL ($E6BE-$E91C) are
  named leads; the save routine
  that uses FRONTSCREENDATA ($3E0A, no decoded reader yet) is open; the
  room-cell value semantics (which marker is the key, door, items,
  creatures), and the meaning of cell attribute bits 6/7 are open
- verify (`60-verify`): every fact traced or observed live; `facts.md`
  rows marked *open*; the listing sample and accuracy record
- inputs (`65-inputs`) if a step needs a recording
- the full minisite (`70-minisite`): How it works, Discoveries, Source
  tab from `listing.json`, Levels, Graphics (the game has moving
  things), optional Play
- reader review (`75-review`)

Open questions for the code (from `features.md`): the key-to-door
transition; which blocks can be removed (StrategyWiki says the grey
ones cannot, second-hand); jumping and fire+down (live probes from
`play-round1.vsf`'s position showed no input response — position
matters; needs code reading or a better-placed snapshot); fireballs and
the three bottom-panel slots; fairies' effect; invisible items; extra
rooms in levels 5, 14, 22, 30; what the disk-save routine saves as
FRONTSCREENDATA (the filename at $3E0A has no decoded reader yet); which
room-cell values mean which objects; what cell attribute bits 6/7 mean;
which multiplexed sprite draws
which creature; the font routine and glyph data; whether the crack
patches the game (needs an original release to compare — ask the
contributor); what the credits string at $08DA is (cracker or developer
addition); which keyboard keys map to which actions (the matrix scanner
$3E42 and its key table $3E85 are found, the mapping is not read).

Open questions on the interrupt path, objects and sound: the write that
enables the raster IRQ ($D01A=$F1 live, writer not yet traced); what the
band-3 routines update in detail ($15D7 object dispatch, $1FF3 panel
update); the coordinate/movement tables under the KERNAL ($E6BE/$E74D
coordinates, $E7CC-$E91C movement) — their format; the music driver
$C35E-$C613 and its note data (decoded, not read); the sound-effects parameter format ($CBF4 block, pointers $CC2A);
how the game detects sprite hits (the $D019 collision bits latch but no
reader of $D01E/$D01F is decoded — hits may be software position checks
in the object code); the bytes at $E9A4-$E9DB under the KERNAL; the main
loop's game logic (partially decoded — the object loop $2900 and the
scripted sequences $126E/$0F94 are named but not read in detail); how
BASIC's parser walks the deliberately awkward boot stub (the SYS to
$0812 is verified live; the byte-level parse was not chased).
