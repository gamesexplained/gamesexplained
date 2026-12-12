# The Lords of Midnight — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The game's manual (Beyond, 1984), the English scan on Spectrum
  Computing, https://spectrumcomputing.co.uk/entry/6604, read 12 December 2026
- The entry's instructions file and Einar Gattoni Saukas's technical
  notes ("Hacked" by Einar Gattoni Saukas), downloads of the same entry,
  read 12 December 2026
- The keyboard overlay and the map of the Land of Midnight, scans on the
  same entry (`reference/web-keyboard-overlay.jpg`,
  `reference/web-map-land-of-midnight.jpg`)

## Features

| Feature | Status | Where |
|---|---|---|
| Keys: 1-8 look in a direction, Q move, E look, R think, T choose, U night, S save, D load, Z copy, M select, C V B N select the four lords | live | `main_loop` $61B6, `turn_key` $629F |
| Select mode: a key for each of the 32 lords (the overlay's list) | confirmed | `select_lord` $607E, `select_keys` $FD22 |
| G answers yes, J no | confirmed | `load_game` $6134 and `save_game` $60F2 take G and J; "Do you want dawn?" (`night` $621F) waits for G alone (live) |
| After loading, a choice of NEW GAME or OLD GAME | differs | the game starts on Luxor's view at once (`start` $6075); the overlay's NEW GAME key (A) has no handler in `main_loop`; OLD GAME is D, the load |
| SAVE writes the game's data to tape without a header; OLD GAME loads it back | confirmed | a failed load ends the war in progress: "Loading failed! Press OLD GAME to try again.", then only D (`load_game_now` $614B; *live* on the page); `save_game` $60F2, `load_game` $6134, `tape_args` $60D1: the ROM's SA-BYTES and LD-BYTES on 6,290 bytes from $676E to $7FFF (the state, the terrain map and the first three rows of the domains map); the save is verified |
| COPY prints the screen on a Spectrum printer | confirmed | `copy_screen` $F64D (the ROM's COPY-BUFF); also run by the night and by the end of the war |
| 32 lords, 32 bytes each, at 27648 (Saukas) | confirmed | `lords` $6C00 |
| The map: 61 rows of 64 columns, terrain at 28672 and domains after it; everything off the map is Frozen Wastes (Saukas) | confirmed | `terrain_map` $7000, `domains_map` $7F40, `read_map` $F3E4 |
| Two hour units to the hour (Saukas) | confirmed | `working_lord` $FF63, `say_time` $F97B |
| Movement: forests slow all but the Fey, mountains take many hours, downs slow travellers slightly | confirmed | `move_ahead` $6303 |
| The Frozen Wastes cannot be crossed | confirmed | `move` $62C0 (`move_blocked`) |
| Lakes, liths, henges, towers and ruins may hold help or creatures | confirmed | `choose_seek` $63DF: what a square holds is in the terrain map's top four bits |
| Win: take Ushgarak, or destroy the Ice Crown | confirmed | `end_check` $8EAF |
| Lose: Luxor and Morkin both dead, or Morkin dead and Xajorkith taken | live | `end_check` $8EAF; one game of random keys ended "Luxor is dead and Morkin is dead. Victory to Doomdark!" |
| Luxor killed: the other lords fall out of command until Morkin takes the Moon Ring | confirmed | `end_check` $8EAF, `change_allegiance` $8E8C |
| Only Morkin is immune to the ice-fear and can take the Ice Crown | confirmed | `choose_seek` $63DF (only Morkin takes the Crown or the Ring); `ice_fear` $E7FD |
| Doomdark senses whoever wears the Moon Ring, and the Ring on Morkin shields the lords near him | differs | `ice_fear` $E7FD counts Luxor's distance from the place whoever wears the Ring, 127 once Luxor is dead; three armies hunt Morkin from the start, and every hunter turns to Luxor and then Morkin when its own lord dies (`hunt_lord` $EBDF). *Live*: with the Ring on Morkin after Luxor's death, Corleth's fear on day 3 was 306, "quite cold" (`facts.md`, Mechanics) |
| Recruiting lords; Corleth persuades the Fey | confirmed | `choose_recruit_lord` $64CB, `find_recruit` $FEC0: each lord has the kinds he recruits ($FF77) and the kind he is ($FF78) |
| Battles at night where enemies meet | live | `unmark_place` $6657, `battle` $E87D; battle reports seen in four games |
| Doomdark's armies move at night | live | `move_armies` $EC5D |
| Hide, fight a creature, recruit men, post men on guard | confirmed | `choose_options` $FDA8 and the routines of `choose_table` $6758; Hide is never offered to Morkin (*live*, first morning) |

## Beyond the documentation

Found in the code, not in the manual.

- The night copies the screen to the printer, so a game with a printer
  attached prints every night's message without a key being pressed
  (`night_moves` $66F7); so does the end of the war (`end_check`).
- A random number adds in a byte of memory whose address wanders through
  all 64 KB by the frame counter (`random` $FD99).
- The text font's unprinted characters hold variables in play
  (`game_font` $D91B).
- Spare bytes and routines nothing reaches: `unused_fb72` (would paint
  part of the view blue), `unused_append_space`, `unused_crown` (a
  message about the Ice Crown), and NOPs in `choose_fight`.
- An army hunting a lord when Luxor and Morkin are both dead would loop
  for ever; the end check, which runs first each night, ends the war
  before that can happen (`hunt_lord` $EBDF).

- Eight words of the dictionary are printed by nothing: "successful",
  "midnight", "land", "first", "between", "many", "others" and "all"
  (`dictionary` $5CB0). Every message after a CALL $F689, every token
  list a table or HL points to, the lords' names and every word number
  an instruction loads or computes were checked against the 251 words.

## Open questions

None left open.
