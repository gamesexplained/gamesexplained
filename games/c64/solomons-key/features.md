# Solomon's Key — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Solomon's Key", https://www.c64-wiki.com/wiki/Solomon's_Key,
  read 2026-12-21. The page mixes the U.S. Gold original (this image's
  release) with the later "Nostalgia" re-release; rows below say which
  they come from. Its screenshots were saved to `reference/wiki-*.png`.
- ZZAP!64 issue 31 (November 1987), page 14, review of Solomon's Key
  (U.S. Gold, £9.99 cassette / £14.99 disk, "joystick only" header),
  read 2026-12-22 from the contributor's saved page scan in `work/`
  (the scan itself is not committed — magazine copyright). Scores:
  Presentation 67 %, Graphics 73 %, Sound 61 %, Hookability 90 %,
  Lastability 79 %, Overall 86 %. Rows below marked (ZZAP) come from
  it; its screenshots show rounds 4 and 5 mid-play.
- The contributor's ground truths on the block mechanics, given
  2026-12-22 (rows marked (contributor)).
- The game's own screens (title, attract cycle, bonus-items table), read
  live in the emulator 2026-12-21; captures in `reference/`.

The image is the Dominators crack of the U.S. Gold release: Probe
Software Ltd., published by U.S. Gold, 1987, music by David Whittaker
(C64-Wiki infobox; the title screen shows `(C) TECMO LTD 1986` and
`(C) PROBE SOFTWARE LTD 1987`).

## Features

| Feature | Status | Where |
|---|---|---|
| Single-screen rooms; one static screen per room | live | round 1 play, `reference/play-round1.png` |
| Objective: get the key, then reach the door to advance | traced (full chain read 2026-12-22) | key and door markers identified in every room record ($03/$11/$2B/$31 = key, $04/$05 = door, one of each per room; `facts.md`, Cell-value semantics); walking into a key runs `walkinto_key` $1EB0 — erases the key cell, sets $58=1, animates the door open through values 6/7 and writes $08 into it, sound 3; walking into the open door runs `walkinto_open_door` $1D50 (`inc $2C`, clears $58) and the main loop advances the room by $4A; the spell key $31 sets $4A=2 first, so its door skips one room (`facts.md`, The walk-into dispatch) |
| Treasures yield bonus points when run into; breaking a block can reveal treasure | traced (2026-12-22) | ZZAP: "valuable treasures lying around which yield large bonus points when run into. Sometimes breaking a block reveals an item of treasure"; solved by the walk-into dispatch: cells $12-$22, $28, $29, $2D, $2E are score items worth 100 to 100000 panel points (amounts from `walkinto_score_amounts` $1DDA via `score_add_bcd` $1F39; the panel appends a trailing '0' to the score bytes, so panel values are 10x the stored bytes), each erased on collection with sound 1 — matching the game's own attract-cycle bonus-items table exactly; $5B/$5C hidden-content blocks reveal $1B/$1C items when zapped (`facts.md`, The walk-into dispatch) |
| Time limit per room; bonus time counts down; timeout costs a life; the exit converts remaining time to bonus | live (countdown + per-room limits) / traced (conversion) | solved 2026-12-22: `room_time_bonus_table` $1B43 gives each room's limit in units of 10000 (low 7 bits; bit 7 = the BONUS PRISON flag), loaded by `bonus_timer_init` $12F7 into the 24-bit BCD countdown $3B:$3A:$39 and ticked by `bonus_timer_tick` $1307 (subtracts 2; at 0 sets $2E=1 and calls `room_draw` $22AE). Live: room 2 BNS=10000, rooms 3/5/12 BNS=20000. ZZAP: "failure to leave a screen before the time limit expires results in a loss of life. Going through the exit door converts all the remaining time into bonus points" |
| Room-start message flash: "ROOM L-R" for ~1.2 s, plus "BONUS PRISON" in four rooms | live | `room_message_plot` $1AC4 in `room_start_script` $126E: plots the patched `str_room_template` $1B16 at bitmap $6E40 (digits from `room_level_room_table` $1B1F) and `str_bonus_prison` $1B09 at $6930 when the time/bonus table's bit 7 is set (rooms 3, 12, 21, 30 = 3-2, 5-4, 6-6, 8-3); shown between two background render passes, the second erasing it. Live-verified per room (room 2 "ROOM 3-1", room 3 "ROOM 3-2"+"BONUS PRISON", room 5 "ROOM 3-4", room 12 "ROOM 5-4"+"BONUS PRISON") |
| Top panel: PL (player), SCR (score), BNS (bonus time left), PTS (bonus points) | live | every play capture; template string at $17F0, plotter $18F5 (`facts.md`) |
| Bottom panel: lives as yellow idol icons (five at round 1 start), three item slots, ROUND n, FAIRY n | live | `reference/play-round1.png`; the idol icons read as "9999" at a glance — they are icons, not digits. ZZAP confirms five lives; its round-4 shot shows four icons and three dark hexagon items in the slots, its round-5 shot three icons, two dark hexagons and one blue flame item — what the slots display is open |
| Walk left/right (joystick port 2) | live | sprite walked ~60 px right and up a step in 40 frames (`work/cc-*.png`); also walked left through a dug gap (`work/rb-3-walkL.png`) |
| Jump (up, or up+direction) | open | wiki lists it; my mid-hold reads showed no Y change, but the player was under a ceiling — conditions not yet isolated |
| Conjure up / remove a block in the facing direction (fire) | live | reproduced from `work/fbtest` state and verified cell-by-cell 2026-12-22 from `play-round1.vsf` (player at cell (3,8)): fire facing left erased cell (2,8) $02→$00, facing right erased (4,8) $02→$00, and fire on the emptied cell conjured $02 back — all through the shared writer `cell_write` $228B (`STA $0510,X`), reached from the player dispatcher $3AA2 (fire bit → handler $37CC; the write itself runs in the player state code at $3ABD-$3AED, `facts.md`). ZZAP: "Pointing the joystick left or right in conjunction with fire makes a block appear, and the hero can leap forward. Completing this action when next to a block destroys it." Note fire is rising-edge detected (`facts.md`, Controls), so a held button registers once |
| Conjure/remove diagonally downwards (fire+down) | open | wiki lists it; not yet exercised |
| Not all blocks can be removed; zapping an indestructible block fails | live | verified 2026-12-22 both ways: head-bumps on the $01 white block produced no cell change across two jumps, and fire down-left at a $01 block also produced no change, while $02 blocks erase ($02→$00 by fire, $02→$0A→$00 by two bumps) — `zap_table` $24C0[$01]=$01 and `block_damage_table` $2700[$01]=$01 are identity (`facts.md`); consistent with StrategyWiki's claim that the grey blocks cannot be destroyed (second-hand, read 2026-12-21) |
| Zapping a space occupied by an enemy fails | traced | (contributor) the fire action checks object occupancy of the target cell; confirmed in code 2026-12-22: `fire_start` $37CC calls `object_in_rect` $21CE on the target rectangle, and any object found aborts the fire (state restored, no write) — type≠2 simply aborts, type 2 (flame) gets sub-state $64 and a sound instead (`facts.md`); a live probe that poked a creature into the target cell still erased it, but ambiguously — the creature's handler moves it each frame and zaps blocks itself ($30BA), so the erase may have been the creature's own; the same probe demonstrated the collision system live the other way (next row) |
| Blocks can also be destroyed by jumping up into them — twice | live | verified cell-by-cell 2026-12-22: jumping into the block above the player changed it $02→$0A on the first bump (damaged, still solid per `cell_flags`) and $0A→$00 on the second — both writes through `cell_write` $228B from the `JSR` at $3AE2 in the player state code (`facts.md`) |
| Items are revealed by zapping certain blocks, sometimes blocks that were themselves conjured | live (reveal) / traced (conjured case) | (contributor); verified live 2026-12-22 by poking a $5B hidden-content block next to the player and firing: it became $1B in one press — `zap_table` $24C0 maps $5B→$1B, $5C→$1C (the low 6 bits are the hidden item; $1C is the identified blue-oval item). The attribute flags rotate down one step per zap ($C0+v→$80+v→$40+v→v), which is the multi-zap reveal the wiki describes for conjured blocks (`facts.md`, The fire, conjure and head-bump handlers) |
| Touching a monster kills the player; an 80-frame death animation follows, then a life is lost; at zero lives the game is over | live (hit reaction) / traced (death, lives) | demonstrated live 2026-12-22 (`work/s13-probe2.py`): poking the creature onto the player's cell with no input drove the player into state 4 within 1.5 s. Code: `object_behavior` $2220 probes bounding-box overlaps every frame via `object_in_rect` $21CE; any overlapping object of type other than 5 (fireball, ignored) or $0B (collectible) jumps to `object_hit_reaction` $37AE, which sets state 4, sprite $1C and an 80-frame timer and starts tune 2; `player_death_anim` $3B50 runs the animation and sets flag $2E; the main loop at $087C then decrements the lives counter $3F (5 at start, capped at 5) and enters the game-over path at $08AC when it goes negative (`facts.md`, The collision probe, death and lives) |
| Collecting a fairy (type-$0B object); every 10 collected grants an extra life | traced (identity solved 2026-12-22) | `object_behavior` $2220: an overlapping type-$0B object with sub-state 0 is collected (sub-state→3, fairy counter $40++ plotted as the panel's 'FAIRY n' by `fairy_counter_plot` $20B0); every 10th collection increments $3F (extra life, capped at 5) with sound $0D, plus 5000 panel points (score_add_bcd X=$0F) and sound 3; the collected object is then deactivated by `item_remove` $29DD. Identity: the fairy — the attract table's 'FAIRYS' row names the $0F/$10 spawner cells, and the ZZAP screenshots show 'FAIRY 2'/'FAIRY 4' (`facts.md`, The attract bonus-items table and the fairy) |
| Fireballs: shoot with C= once collected; the orb flies, ricochets off walls and turns monsters into blocks | traced (full chain read) / open (live) | read in full 2026-12-22 (`facts.md`, The fireball in flight and the stock queue): `fireball_start` $3877 needs no fireball in flight ($4F=0) and stock head $42≠8, sets the player to casting state 7 and spawns a type-5 fireball with lifetime $0450,Y ($64/$C8 by the consumed stock value); `fireball_flight` $2D2B counts the lifetime down, animates, probes ahead with up to 3 patterns and bounces off solid cells (two banks of probe/bounce tables selected by the cast direction), moves 2px/frame in four directions, and on touching another object sets its phase to 1 — a monster then enters `falling_mode` $298F, falls, lands and leaves a block behind (`block_left_on_landing` $29E3, value cycling through 16 values by frame-counter window). The stock is an 8-slot queue at $42-$49, shifted by `stock_queue_shift` $2293 after each cast; round 1 starts empty ($42=8) so C= was not exercised live. ZZAP: the hero can defend himself "only when a pot emboldened with a flame has been collected", giving "one chance to fire a deadly bomb"; the orb "flies around the screen turning every guard it touches into a score-boosting item of treasure" — the code chain matches (guard → falls → leaves an item-valued block) |
| Monsters can be locked into blocks | open | wiki |
| Monsters: some follow preset patterns, others track the player | traced (patterns) / open (tracking) | ZZAP: "Some follow preset patterns and are easily dodged, but others are more intelligent and try to track down the hapless adventurer"; the walker/ghost/ricochet behaviors are read (`facts.md`, The full cast across all rooms) — which of the unread types ($09/$0A) tracks the player is open |
| The full cast across all 35 rooms: 14 object types plus the spawned child — player ($00), fairy ($01), flame ($02), two ghost-cycle creatures ($03/$04), ricochet ball ($06), block-breaker walker ($07), creature ($08), two nine-phase machines ($09/$0A), diagonal collectible ($0B), vertical walker ($0E), spawner ($11) and its type-$10 child | live (every room loaded and dumped) / traced (handlers) | every room's objects come from a 128-byte template at $EA00+record×$80 copied by the room loader `j_1530` $1530 (record chosen by `room_to_record` $208C); all 36 templates censused statically and all 35 rooms loaded live (poke $1C/$3F/$2E, `work/s14-rooms.py`) with sprite pointers and colours dumped per type — the full table with handlers, rooms, colours and pointers is in `facts.md`, The full cast across all rooms (2026-12-22) |
| Ghost-cycle creatures ($03/$04): dormant and invisible, then wake, live about four seconds, vanish and respawn at their template position | traced | `ghost_cycle_a` $2ADD / `ghost_cycle_b` $2C0C read 2026-12-22: state<>0 keeps sprite $7F while lifetime $0450,X counts down; awake, the lifetime cycles spawn animation (sprites $3E-$40) → active ($6B-$70 / $67+, falling when unsupported) → vanish → reset to the saved position (`facts.md`, The full cast across all rooms) |
| Ricochet balls ($06) bounce around the room like the fireball | traced | `ricochet_ball` $2E29 read 2026-12-22: the fireball's probe/bounce movement with its own tables, sprite $61/$62, colour alternating $0E/$0A by frame parity (`facts.md`) |
| Walkers ($01 fairy, $07, $0E vertical) break the block in front of them and turn around | traced | `fairy_walker` $2A2D, `block_breaker_walker` $2EFB, `vertical_walker` $351B share one skeleton: on a solid probe they save the cell, run a 3-frame break sequence (redraws $2F/$30) and write `zap_table`[cell] through `cell_write`, then flip direction — the contributor's monster block-breaking ground truth, now in three handlers (`facts.md`) |
| Spawners ($11) produce type-$10 children that swarm the room | traced | `spawner_11` $3652 read 2026-12-22: sub-state 2 activates a free slot as a type-$10 child at its position (colour $08, sprite $63+facing, sound 0); record 15's room shows the swarm live (`facts.md`) |
| Monsters can break destructible blocks | traced | (contributor) seen during emulator drives; confirmed in code 2026-12-22: monster handlers call `cell_write` $228B with values from `zap_table` $24C0 (e.g. $30BA: `LDA $24C0,Y` before the write) — the same table the player's fire uses, so a monster zapping a $02 block erases it ($24C0[$02]=$00) (`facts.md`) |
| Bonus items: points (100 to 100000), extra life, fire, big fire, fire grows, scroll, extra range, destruction, time x2 / x5 / 50% / 100%, fairy | live (table) / traced (most effects, 2026-12-22) | the game's own bonus-items table, shown in the attract cycle (`reference/attract-bonus-items.png`); the walk-into handlers now identify the effects: TIME×2 ($0B), TIME×5 ($0C), conditional TIME×2 ($0D/$0E, gated on the low-time flag $4E), extra life ($23), fire ($24), big fire ($25), fire upgrade ($26), fire grows ($27), score items ($12-$22, $28, $29, $2D, $2E), collectible spawner ($0F/$10), ghost-phase ($2A) — scroll, extra range, destruction, 50%/100% and fairy remain unmapped (`facts.md`, The walk-into dispatch) |
| Invisible items revealed by conjuring a block at their place and removing it again | open | wiki; the invisible $80+v cell markers ($8E/$9D/$A1…) do nothing when walked into (the walk-into dispatch ignores values ≥ $40), so if they are item triggers their reader is elsewhere — open |
| Caught fairies give an extra life; FAIRY counter in the bottom panel | live (counter visible) / open (effect) | `reference/play-round1.png` bottom right "FAIRY 0"; ZZAP's round-4/round-5 shots show FAIRY 2 and FAIRY 4 |
| Title attract cycle: logo screen (blinking PLAYERS = ONE/TWO line vs the copyright lines) → bonus-items table → high score table, roughly 10–20 s each | live | `reference/title-logo.png`, `reference/attract-bonus-items.png`, `reference/attract-highscores.png` |
| C= on the title toggles PLAYERS = ONE / TWO (1–2 players in turns) | live | `reference/title-logo.png` vs `reference/title-players-two.png` |
| FIRE on the logo screen starts the game; FIRE on the other attract screens does not | live | `work/fe-9/fe-10*.png` |
| High score table with name entry; default table filled with SOLOMON entries at ROOM 3-1 | live (table) / open (entry) | `reference/attract-highscores.png`; entry after game over not yet reached |
| Built-in level editor | traced | the editor code is in this image and all 14 keys are read (`facts.md`, Level editor): F1-F4 move the cursor, N/P change the value, * writes the cell, F/B change room, C clears the activation flag $5A, space erases, Q exits the loop, 1/2 set attribute bits $40/$80 — solved
2026-12-22 as visual states: $40+v is a solid block that looks orange,
$80+v an invisible walk-through cell, $C0+v a solid cracked-looking block
(`facts.md`, Attribute bits are visual states); the stick moves the
cursor and fire writes. Activation fully solved: entering ASSISTANCE as the high-score name sets $5A=1 (check $0D5C), and holding RUN/STOP sets $13 bit 7 (keyboard_merge $199F, matrix row 7 col 7 per the c64-reference) — the editor loop runs when both hold, matching the wiki's RUN/STOP note; not yet exercised live end-to-end (needs a game over first) |
| 33 levels on the C64 | open | three sources disagree: C64-Wiki says 33, ZZAP says "Solomon's mine comprises 20 screens" (and its Lastability box: "Twenty screens"), and the code holds 36 records named 1..30, HI×4, TP, HS with the main loop wrapping room progression at 34 (`facts.md`, Room data) — how these map is open |
| Hidden extra rooms in levels 5, 14, 22, 30 (cast a spell on the key at room 3-3 first) | solved (contributor) | the HI rooms are the bonus prison rooms; `zap_table` $24C0 maps $03↔$31 — zapping a key toggles between two key graphics, the "spell on the key" (`facts.md`) |
| Music by David Whittaker; sound effects and background music | traced | driver identified in the code: IRQ-driven tick $C135 → sequencer $C154 → voice steps, tune init $C000 from $119C, tune table $C720, SFX starter $CA78 from $11A8 (`facts.md`, Sound); the note data format is still open |
| Cheats: POKE 2213,234 and POKE 2214,234 (lives); restart with SYS 2063 | open | C64-Wiki, marked "not tested" there. SYS 2063 = $080F is exactly the game's init entry the depacker jumps to (`orientation.md`) — a useful cross-check; the POKEs not tested |
| Keyboard controls (cursor keys walk/jump, per the wiki's control list) | traced (reader) / open (mapping) | the play-mode reader `play_input_read` $1982 (from the main loop $0857) merges joystick port 2 and keyboard matrix bits into the input state $13 via `keyboard_merge` $199F and the tables $19B7/$19BF/$19C7 (`facts.md`, Controls); which keys map to which actions is not yet read |

## Beyond the documentation

- The attract cycle doubles as the game's instruction screens: the
  bonus-items table names every collectable with its point value, and the
  high score table shows the room format ("ROOM 3-1").
- During play the hardware sprites are multiplexed across four raster
  bands (a frame capture, `work/frame-play.json`, shows `$D015` written
  `$80`→`$83`→`$C3`→`$80` with sprite X/Y, pointer and colour writes at
  lines 41–209); a single register sample sees only one band, which
  initially read as "software sprites". The bands are switched by the
  game's four-band raster interrupt (see `facts.md`, Timing), and the
  object pass in band 3 rebuilds all four band tables from the object
  slots every frame — which sprite draws which creature is solved: the
  round-1 cast is the player (slot 0, type $00), a fairy (slot 1,
  type $01), two flame creatures (slots 2-3, type $02) and a brown
  creature (slot 4, type $08), each verified pixel-exact against the
  capture (`facts.md`, The sprite band system and the cast). The room
  itself is the multicolour bitmap at `$6000`.
- The room data is a single blob at $8000-$941B (36 records × 143
  bytes, 13×11 cells each; the live room buffer $0510 matches record 0
  byte for byte), and the game carries a built-in room editor activated
  by entering ASSISTANCE as the high-score name (`facts.md`, Room data
  and Level editor).
- The crack leaves its depacker resident on the stack page $0100–$0180
  during play (identical bytes in entry/title/play snapshots); the game's
  own stack stays above $01E7.
- **Port family research for the Overview copy** (2026-12-22, contributor
  find on MobyGames): the 1987 home computer ports — Commodore 64,
  Amstrad CPC, Atari ST, ZX Spectrum — were all developed by **Probe
  Software Ltd.** and published by U.S. Gold, based on the arcade
  original; the **Famicom/NES version was developed in parallel with the
  arcade original** (Famicom Japan July 1986, NES North America July
  1987), not ported from it. Source: MobyGames, read by the contributor;
  the agent's automated access to mobygames.com is blocked, so the page
  itself was not read — the claims are corroborated the same day by web
  search summaries of Wikipedia, GamesNostalgia and Kotaku (which add:
  arcade 1986 by Tecmo, designed by Michitaka Tsuruta; other ports
  Master System 1988 Japan, PC Engine 1990 as "Zipang", Game Boy 1991 as
  "Solomon's Club"; one summary also lists an IBM PC port among Probe's —
  single-source, unverified). These are recorded in `game.json` credits,
  and the releases page URL the contributor provided
  (https://www.mobygames.com/game/13104/solomons-key/releases/) is in
  `game.json` links — the site blocks automated reads with a Cloudflare
  check, so the agent still has not read the page itself.

## Open questions

- The enemy-occupied fail case live: the probe that poked a creature into
  the fire target cell still erased it, ambiguously (the creature moves
  itself and zaps blocks through `zap_table` at $30BA) — a cleaner live
  demonstration would need the creature's patrol state frozen, or a
  different monster.
- The slot display itself is solved: $41 icons drawn from the queue by
  `fire_slots_draw` (8 = empty socket, 0-7 = fire-power icons), colours animated
  by `panel_update` $1FF3 — the ZZAP phases (dark hexagons, blue flame,
  yellow) are phases of that cycle (`facts.md`, The bottom panel). The
  queue refill is solved too (2026-12-22): the four walk-into fire
  handlers fill/upgrade sockets and `walkinto_fire_grows` $1E76 is the
  only writer of the count $41 besides init (`facts.md`, The walk-into
  dispatch). What remains open is how the queue maps to the three
  bottom-panel slots.
- The unread object handlers: the nine-phase sub-handlers of $09/$0A
  ($315A-$331A, $335D-$3444), the type-$10 child's full behavior
  ($3595), the fairy's and flame's remaining sub-state paths, and types
  12-19 (mostly stubs — $0F is a bare RTS); what else sets an object's
  phase non-zero in the first place (the falling modes are entered from
  the fireball hit, but other entries are open).
- The type-8 creature handler $2F8B is a self-modifying sub-state machine
  (sub-state $0480,X indexes the pointer tables $2F9D/$2FA6 patching a
  JMP; sub-handlers at $2FAF-$3107, one of which — $30BA — applies
  `zap_table` to break blocks, the contributor's monster block-breaking
  ground truth); the sub-handlers are not yet read in full.
- The hidden-content block transition ($5B/$5C → item on zap) is solved
  in the table; the invisible-marker items ($8E/$9D/$A1… are $80+v
  cells — invisible and walk-through per `graphics_remap`/`cell_flags`)
  still need their walk-into behaviour found.
- Does this crack patch the game's code (trainer-style)? Only this image
  is available; comparing with an original release would settle it — a
  question for the contributor.
- The identity of cell values $09 (maroon mushroom/tree-cap graphic,
  two per room, top row — graphic identified 2026-12-22, meaning open),
  $0F (yellow diagonal streak), $1C/$2E (blue oval / blue diamond
  flanking the key vertically in room index 4), $4D/$6E (block-like in
  round 4) — see `facts.md`, Cell-value semantics.
- Where the high-score name-entry screen takes its selectable
  characters from: the bytes at $1B20 read as the ASCII string
  "!1234ABCQRSTUVWabcdefqrstuv" + glyph codes, but no disassembled code
  reads $1B1F-$1B66 as a charset — the verified readers of those bytes
  are `room_level_room_table` $1B1F and `room_time_bonus_table` $1B43
  (live-verified 2026-12-22); the name-entry code is only partly read.
- What the TP and HS room records (34/35, outside the progression wrap
  at 34) contain — the attract screens live in the room system.
- The "HI" rooms (after levels 5, 14, 22, 30) are the bonus prison
  rooms — solved. The wiki warns they crash the game; whether the
  release patched that is not verified.
- The room-count discrepancy: wiki 33 levels, ZZAP 20 screens, code 36
  records with progression wrapping at 34.
- ZZAP's header says "joystick only", yet the code merges keyboard
  matrix bits into the play input state $13 (SPACE = fire bit 4, C= =
  bit 5, A/Z and two row-5 keys = direction bits) — whether the game is
  fully keyboard-playable is open (the merge mapping is read, the
  action dispatch is not).
