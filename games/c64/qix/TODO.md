# Qix — TODO

Tier: Platinum: Silver, and a Play tab that is the whole game, held in step
with the game's own code (`test_play.js`). Copy is `agent-draft`.

## For Diamond (Gold as well)

- A human pass over the page, section by section (`kit/style.md`).
- The 375 generated comments ("part of a table, referred to by a routine",
  "variable N of game_vars") are true but thin: describe the variables of
  `game_vars` ($1550-$15D2) and `music_vars` ($E009-$E071) one by one.
- The sample found 13 % of hand-written comments wrong in a detail; the
  six were fixed and the edge-walk names audited. The Qix's movement
  routines, audited against the port, held six more wrong comments, so
  other families read only once may hold as many. Draw a second sample
  before calling the listing measured.

## Open questions

- What the 500 points for trapping a Spritz are: no such constant was found.
- Why the game loads `TAITO` between levels when nothing runs it.
- The purpose of the unreferenced bytes at `$B6A8` and `$C853`-`$C9FF`.
- What effect 2, which nothing plays, was meant for: play_sfx lets it cut
  into another effect, as it does the alarm and a death.

## Ideas for the page

- Any British review of the C64 version: the Overview pass of 21 December 2026
  searched only American magazines of 1989 (Compute!, Compute!'s Gazette, Commodore
  Magazine, RUN, Info, Computer Gaming World and VG&CE).
- The Overview's Reception section says the main loop makes "some 14" passes a
  second. It makes 25 on a European C64 and 30 on an American one (facts.md).
- The spiral death trap from the attract demonstration, replayed from
  `demo_spiral_dirs`/`demo_spiral_len`: the Play tab shows it when it is left alone.

## Leads that stay in the notes

- A slip in walk_choose (the third way is compared by its low byte twice) and one
  in reverse_dir (down turns into down): no moment of play was found in which a
  player could tell.
- The marker can also die by a line being erased with two Qix on the field, later
  than eight steps into a life: 5 of 128 such deaths. The cause was not traced.
- Trapping a Spritz clears a hit scored in the same pass (roam_lookup). Too rare
  to see.

## The Play tab

- Its sound, by someone who knows the C64's: its writes to the chip are the
  game's, and nobody has listened.
- The page is a PAL C64. An NTSC one, which the game was made for, needs the
  kit's machine and the site's frame renderer to know its 263 lines.
