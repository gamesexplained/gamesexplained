# Fist II: The Legend Continues — TODO

Tier: **Gold**. unorig curated every tab, section by section, in two passes: the first
(pull request #156) and a second on 2 November 2026, which added the
sample player on the Music tab (copy `human-edited`).

For Platinum: a Play tab that ports the whole game (`kit/skills/core/70-minisite/play.md`).

Worth doing, found in the run and not done:

- Sample 10 (`$2BCA`) reads its entry from `$FFEF`, where the table runs
  into `$FF`/`$00` fill: check in the emulator what it sounds like in play,
  and what the bytes at `$FFEF-$FFF2` are while the game runs.
- Live tests not run: area 5 without scroll 8; setting `$0455` to 0 for a second joystick.
- The solution: drive the legs the search found and the emulator has not
  run: scroll 3 (room 114, from the stairs of room 113), the crevice in
  room 79 (from room 43's ladder at 88, somersault over 18-24 with scroll
  6), scrolls 7 and 5 and the ending; then win the fights instead of
  switching them off. The route is on the Solution tab;
  `solver/README.md` has the tools.
- Maps: the world map draws every room's scenery from the game's tables;
  only the outdoor sets were checked against screenshots (rooms 94 and
  100). Compare a set 0 room (caves, rooms 0-59) with the emulator, and
  draw the barriers that a scroll or a kick removes in their broken state
  once that is known (`restore_item_shapes`, `$0B2B`).
- The Overview has no reception or developer quotes: the review pages
  were refused in this environment. Commodore User, November 1986 (Ken
  McMahon, 8/10) and Zzap!64's interview with Gregg Barnett (October 1986)
  are known to exist; scans are needed to quote them.
- Compare the cassette release with the disk: a Lemon64 player
  describes the late-game respawns on the tape version, and the code read
  here is the disk's.

## From the disk's ledger

`media.json` lists everything on the Mindscape disk (11 November 2026).
What it found is here for the steward: no page was changed.

- **Two pictures are on the disk and drawn by no page.** `M` is the
  Mindscape logo and `T` is the title picture (the fighter's high kick,
  "FIST THE LEGEND CONTINUES", "COPYRIGHT © 1986 BEAM SOFTWARE"), which
  the overview shows as a screenshot. Each unpacks to 10,001 bytes: 8,000
  of bitmap, 1,000 screen colours, 1,000 bytes of colour RAM and a
  background byte, a multicolour picture. The packing is a count byte:
  `$00` ends the file, `$81`-`$FF` repeats the next byte that many times
  less `$80`, and `$01`-`$7F` copies that many bytes as they are
  (`LL`, `$9B0E`). The menu shows the logo first, and the title picture
  while the chosen program loads. A loading picture belongs on the
  Graphics tab, drawn from the disk's bytes (`kit/skills/core/70-minisite`,
  "Graphics").
- `TSETUP` and `DUMMY`, the leftovers of an earlier loader, are on
  Discoveries `#leftovers`, read from the code of `LL` and `LOADALL`; not
  run in the emulator.
- **The Training files are answered from the part `training`.**
  `TNK12A`, `TNK2B` and `TNK3` are in its listing whole, `TNK4A` and
  `TNK4B` in every byte the listing holds, `TOLOR` is its colour RAM and
  `LOADIT` its loader. One item is left open, the two sectors below.
- **Track 2, sectors 10 and 11** are marked used, belong to no file and
  hold 512 bytes with no pattern. The protection's drive program reads
  sector 0 of that track; whether it reads these two is not known.

## Training, analysed as a second part

The disk's Training program is the part `training` (`parts/training/`):
58,291 bytes, 100 % explained, its own listing, `facts.md` and sample.
The sample of 80 comments found 8 wrong (10 %, 5.2 % to 18.5 % at 95 %),
over the mark of 2 in 60; they and one repeat were corrected, and the
details are in `parts/training/facts.md`. An audit of every Training
comment by checkers that wrote none of them, then a new sample, is
recommended (`kit/skills/core/60-verify`), and the Adventure's listing
has had no sample at all. Every page is unorig's, so nothing on them
was changed but the About tab's links to the data, which now name both
parts. Training's findings are on the pages: Discoveries `#training` lists them,
and Gameplay gives the two-player rules the code plays. Still open there:

- The fifth sound (`$FCD3`-`$FED2`) has no table entry, so no rate or
  loudness the game would use is stored; playing it would mean guessing
  them, so the Music tab leaves it out.
- Tune 4 is in Training's music data and never played; a player for it
  needs Training's tune driver ported beside the Adventure's.
- Training's 26 spare body images and 34 unused sprite images are drawn
  on Discoveries `#training`.

- For unorig, 17 December 2026 (the endings pass Aaron asked for): the
  Solution tab gained a section, The ending, that plays the last two
  volcano rooms and room 122 on the page machine with the fights switched
  off. The route's wording for exits of type 3, on the Solution and Maps
  tabs, changed from "push the
  joystick up and right" to "fall into the hole": `scan_room_exits` sends
  type 3 down the hole path (`$06E3`, with type 11), and the hero fell
  through the type-3 exits of rooms 62 and 63 live. The game has fifteen
  type-3 exits, several on the route. The Warlord fight and the final leg from room 72 are
  still not played.
