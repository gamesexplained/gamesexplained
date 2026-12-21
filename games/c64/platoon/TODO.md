# Platoon — TODO

Tier: Gold (every page read and edited by unorig). All four loads at 100 % coverage; minisite with Overview, Maps, Music and
Discoveries.

## Next

- Audit the listing: the first sample found 15 of 60 comments wrong (`facts.md`), well over
  the mark, so a full audit is recommended before the Source tab can be called checked.
- Draw the tunnel map windows with the game's own characters, and the tunnel and dugout
  screens.
- A rebuilt frame of the jungle screen from memory (`kit/c64/frame.py`).
- Music: which part of play each of the nine tunes belongs to (only the first load's title, start and name entry are placed).
- Reception: only Zzap!64's score was found (through a search summary); read the C64 reviews
  themselves.
- What opens the CHOOSE YOUR MAN panel when no man is lost.
- A Play tab.

## Loading picture and tune

- Two new sections await the steward's pass: the cassette's loading picture, drawn as it
  fills in, on a new Graphics tab (section 01), and the cassette's tune, the jungle and
  village title tune, at the foot of the Music tab (section 02).
- The Graphics tab holds only the loading picture. It should also draw every shape the
  game's moving things are drawn with.

From the reader review of 21 December 2026 (left for a later pass):

- Music: button names (Tunnels, Dugout, Barnes's bunker...) name places the code has not tied to each tune; label untraced tunes by load and number. Settle whether the player runs the game's driver or a port (facts.md says port).
- Discoveries: a section on the maze exits that rotate the four directions (load4 `$344A`, `$34A0`), with a two-room demonstration.
- Discoveries: the digitised samples (load4 heartbeat that speeds up with each wound, `$F04D`/`$F051`; load3 scream at `$F200` and its 160 unplayed values).
- Discoveries: NTSC v1.1 teleport keys 0, 9, 8, 7 (`$0832`) and the P/G pause (`$1E55`).
- Discoveries #leftover: draw the ICON sprite `$A7` from its bytes at `$69C0`; draw the hidden game's screen from its bytes so all 24 invaders show.
- Graphics: the moving figures (soldier, villagers, Viet Cong, tunnel attackers, crosshair, Barnes), animated; needed for Silver.
- Maps #tunnels: draw with the game's characters and mark flares, compass, medical kits and the exit. Maps #jungle caption: the "two block rows below the huts" sentence; the empty black band on a phone. Maps #maze on a phone: room cropped at the right.
- features.md: the cheat row is garbled and still says the effect is open.
