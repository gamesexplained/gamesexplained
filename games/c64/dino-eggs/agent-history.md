# Dino Eggs — agent history

One agent on `claude-opus-5-6` did the run on 24 December 2026, in a cloud
container. A second agent checked the listing's sample, and a third read
the finished site.

- **Loading.** The disk is the original, and the program checks it: it
  resets unless reading track 18, sector 18 fails with error 23. The G64
  passes the check in VICE as it is. The file is one load, so the listing
  is built from memory at `$0882`, before anything changes.
- **Dynamic calls.** The ledges are drawn by routines reached through an
  address pushed on the stack. Their entries were read from the table at
  `$6D0E` and `$6D92`.
- **The leg.** The bytes at `$1C55` first decoded as `ASL $0C0D` seven times.
  They are high bytes, `$0E`, `$0D`, `$0C`, that send the leg's drawing to the
  program's own pages.
- **False negatives.** Tests on snapshots saved during the arrival by warp
  found that buttons did nothing. The game ignores the controls then. All
  were run again from settled states.
- **A point for a crushed snake** came only on the third attempt: a snake
  that has not turned yet is passed over by boulders.
- **The sample** (seed 24121) found 13 of 60 comments wrong in a detail,
  far over the mark. All were corrected, with six others that shared
  their errors.
- **Sources.** The C64-Wiki page and the Internet Archive's scans could not
  be fetched, so the two magazine quotations rest on Wikipedia, and the
  page says so. No manual was found.
- No `codemap.json` was recorded.
- **The reader review** found four wrong statements (the flower's limit, the
  supply of wood, a fire under a falling foot on level 9, the horizons),
  three findings that no page had (leaving drops the boulders, the foot does
  not aim, wood is lost in the warp), and eleven weaknesses. The statements
  were checked in the code, and all 18 points were answered: the four were
  corrected, the findings have their places on the pages, and the rest were
  changed as proposed, with the disk check given a section. A key of the
  objects' pictures went under the level map and not into the tables.
