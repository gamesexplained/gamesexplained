# Switchblade — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum (12 December 2026): 100 % coverage in every part, the listing
sampled (65 comments, 19 wrong in a detail, all corrected), the minisite
built, and a Play tab that is the whole game, ported and run in lockstep
with the game's own code (`facts.md`, "Live tests").

Diamond needs Gold as well: a person's pass over every section of the
copy, which records `steward` and moves `copy` on from `agent-draft`.

## The listing

- The sample found 29 % of comments wrong in a detail, well over the
  mark. An audit of every comment by a model that wrote none of them
  (`kit/CHECKING.md`) is recommended before the listing is relied on.

## Leads that stay open

- **Leaving room 123.** `final_room_in` stores the panel's strings at
  `$6D00` and `$6E00`, over the first rooms' taken and visited bits, and
  `final_room_out` puts them back and clears those bytes. With the door
  forced open in the moment saved as `r-13-14`, walking left into room
  122 left `$6D00`-`$6D8F` and `$6E00`-`$6E5F` zero. No game leaves room
  123 (its door never opens), so it shows in no normal play.
- **Room 8's door** (column 72, facing left) lies beyond a hole that
  drops Hiro into room 9. Whether a player can reach the door, and from
  where, is untested.
- **The sixth door, room `$88` (136)**, is past the map's 127 rooms. Its
  entry is never met; whether it was meant for another room is unknown.
- **Effect `$0B` in a strike.** `strike` (`$90EC`) asks for effect `$0B`
  and falls straight into `strike_anim` (`$9104`), which asks for `$0A`.
  The driver starts only the last asked for, so a strike may never sound
  `$0B`; the attract mode's title sounds it with each stroke. Not yet
  listened to on the game.
- **Names.** The booklet's seven weapon names and eleven creature names
  are not matched to the types `$40`-`$46` and `$2A`-`$3F` (`features.md`).
- **Type 6** gives 7,000 points and is in no room's lists; whether it
  is the booklet's 700-point flask is unknown.
- **Room 112's door** is held only by its door creature's knock-back,
  since room 112 is not in the list of doors. Whether a player can get
  past it without killing the guardian is untried.
- **The 48K story.** The start-up's older story (`$5D4F`) is not drawn on
  any page: the port is the 128 game, and the 48K story's code is not
  ported. A widget that draws it would show what the 128's replaced.
- **SLOPPY's starts.** Rooms 40, 66 and 113 lie beside guardian rooms 39,
  58 and 112. Which guardians each start skips is untried.
- **The first channel's octave** (How it works 02): a switch on the
  music player that plays channel A as its patterns write it, then an
  octave lower as the game plays it.
- **The loader's copyright line.** The strip the loading screen takes
  LOADING from (`$673F` in block 4) also holds COPYRIGHT GREMLIN GRAPHICS
  1991. The screen at block 6 does not show it; whether the loader prints
  it anywhere (an error, the 48K path) is not traced.

## Article ideas

- The title's SWITCHBLADE built stroke by stroke in the attract mode
  (`attract_cast`, `$A7D7`, seven bytes a stroke): a widget that plays
  the strokes one at a time.
