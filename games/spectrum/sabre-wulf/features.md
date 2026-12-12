# Sabre Wulf — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The cassette inlay, scanned at Spectrum Computing,
  https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0009408/SabreWulf(EN).pdf, read 12 December 2026:
  the story, the warning verse, the features list and the controls.
- Wikipedia, "Sabre Wulf", https://en.wikipedia.org/wiki/Sabre_Wulf, read 12 December 2026: release
  (Ultimate Play the Game, 1984), the price, the sequels.
- "Sabre Wulf Data Format", https://icemark.com/dataformats/sabrewulf/index.html, read 12 December
  2026: a fan's notes on the map and the graphics. Several of its labels are wrong (it calls code
  at $AF6D a table of orchid colours), so nothing here rests on it alone.
- The game's own screens, in ZEsarUX 13.0, 12 December 2026 (`reference/`).

## Features

| Feature | Status | Where |
|---|---|---|
| Find the four pieces of the amulet, which lie in the jungle | live | pieces placed by `$A255` from eight sets of rooms (`$A29D`); picked up by `$A1AB`; amulet screen `$A207` (`reference/amulet-first-piece.png`, `amulet-complete.png`) |
| The guardian of the cave lets Sabre Man pass only with the whole amulet ("for if no charm then none shall pass") | live | `$9F16`: without the pieces it knocks him straight down (`reference/guardian-blocks.png`); with all four it steps aside and he walks into the cave |
| Leave by the cave: the end of the game | live | `$A18C`, room $88 above y $80; end screen `$9F6A` ("will be continued in the Underwurlde", `reference/end-screen.png`) |
| The Sabre Wulf, whose lair must be passed | live | `$A858`: runs along Sabre Man's row of rooms, rears up when fought (`$A8F5`) |
| Hippos | live | `$9E72` and `$9EB3`: asleep until touched, then charge (`reference/room-with-hippo.png`) |
| Rhinos | live | `$AD07`: charge across the map, driven off by the sabre |
| Wart hogs, tarantulas, fruit bats, parrots, gorillas, scorpions, snakes, lizards | live | fourteen creatures of four frames each (types $60-$7B, $98-$9F, $B0-$C3), started by `$9A3C`; which inlay name fits which sprite is by eye, the code names none |
| Natives | live | `$AB74`: three that never die; they also hint at the amulet (below) |
| Native huts, lakes, trees, cliffs, "temples" | live | 41 jungle graphics (`$70BC`-`$9691`); the cliffs and rocks are yellow, the mountains round the map magenta; no graphic was found that reads as a temple |
| Objects to collect: gem stones, dubloons, supplies, amulets, a medallion, a chalice, a voodoo potion, spears, treasure chests, water flasks, statues, magic rings | confirmed | sixteen object types $80-$8F (`$A312`), placed by `$A2BD`, 150 points each; type $85 gives a life (`$A305`); collected by walking over them ("Automatic Collection") |
| Yellow sickness orchids | live | `$AE8F`: he sits sick, unable to move, for 96 counts (about 3.8 seconds) |
| White cure orchids | confirmed | `$A737`: white ends any effect at once |
| Red zombie orchids | confirmed | `$AFC1`: his speed held to 2 pixels a move |
| Blue super high energy orchids | confirmed | cyan in the game, `$AFC1`: 4 pixels a move, and double footsteps (`$BF4B`) |
| Purple de-orientation orchids | confirmed | magenta in the game, `$AF11`: left with right and up with down swapped |
| Combat button: realistic fighting | live | T, `$ADD0`: the sabre kills creatures he faces and holds off rhinos, the wolf and natives |
| Keys Q left, W right, E down, R up, T fight | differs | `$B0A3` reads Q, W, E, R and T as left, right, up, down and fire: in the game E moves him up the screen and R down, the reverse of the inlay (tested live from a standing start: E made y fall) |
| Kempston, cursor and Interface II joysticks | live | menu keys 4, 5 and 6; `$B0A3` reads port $1F, keys 5-8 and 0, or keys 6-0 (each played live) |
| Pause with CAPS SHIFT or SPACE | confirmed | `$AC28` reads the CAPS SHIFT and SPACE half-rows together, so either pauses (SPACE tested live); the border cycles magenta and blue while paused (`reference/paused.png`) |
| One or two players | live | menu keys 1 and 2; `$B235` swaps the players' whole state at each lost life (`$AA5A`) |
| Multi lives | live | five, of which four show; an extra life object adds one, up to nine (`$A2F8`) |
| On-screen scoring | live | `$B5A9`; amulet piece 7,500, object 150, creature 165 to 195 |
| Materialisations and explosions | live | the sparkle a creature appears in (types 1-6, `$A3C5`) and the puff it vanishes in (types 8-13, `$A42A`) |
| Hall of fame | live | `$B29F` shows it after the menu idles; `$B61E` and `$B6D7` take a new score and three initials (`reference/hall-of-fame.png`, `high-score-entry.png`) |
| 8-way movement | live | `$AECF`, with momentum (`$AFAC`) |

## Beyond the documentation

Found in the code, not in the manual.

- A native in line with an amulet piece still lying in the jungle flashes yellow and calls out
  (`$9D41`, `$ABB6`): the game's only hint where the pieces are.
- The bush fire (`$9ABC`, `$9D91`) starts after a delay in each room and chases Sabre Man; it
  cannot chase him upwards, because `$9E4E` writes the upward step into the x speed.
- Orchids keep their state by kind of room, not by room (`$A7F8`): the 45 kinds of room in use
  share 45 orchids among 256 rooms.
- The map has 48 kinds of room; kinds 1, 19 and 36 have scenery, orchid states and object spots
  but no room of the map uses them (`$6066`).
- Three sprites at `$DAA9` are in no type's entry of the sprite table.
- Unused code: `$AAF7`, `$B16A`, `$BB98` and a multiply at `$BC5A`.
- The game refuses to start unless the loader has left $7D in the high byte of FRAMES (`$995A`).
- The objects in each room are chosen at each new game from bit 7 of 512 bytes of the ROM, from
  a start that depends on the time (`$A2BD`).
- At game over, the share of the game seen counts the 256 rooms visited and the four pieces
  (`$9CC6`).
- A creature that hunts Sabre Man and comes level with him takes his y coordinate as its y speed
  (`$A509`-`$A51C`: the compare leaves his y in A, and A is stored), so at its next move it jumps
  3 to 7 pixels down, or 7 to 8 up, and the next passes pull it back (seen in ordinary play,
  `facts.md`, "Live tests").
- The wolf's speed after being held back can wrap from +$60 to $80, which turns a wolf running right
  round (`$A964`).

## Open questions

- Which inlay creature name belongs to which sprite: the code gives no names.
- No graphic reads as a "temple"; the rocky yellow blocks round the cave are the likeliest.
- Each keyboard read writes the half-row's byte to port $FD first. Two of those writes reach the
  Spectrum 128's paging port ($00 in the title tune and $7E in the pause check), which would
  page in the wrong ROM and then the 128's second screen; the tape only loads in 48K mode, where
  the paging is locked (`facts.md`, "On a Spectrum 128").
