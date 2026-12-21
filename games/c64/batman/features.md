# Batman — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Zzap!64 issue 47 (March 1989), review on page 32, read 21 December 2026 in the Internet Archive's text of the scan (item zzapp_64_issue_047_600dpi)
- Zzap!64 issue 49 (May 1989), the index of reviews ("Batman Ocean 92% 47 (32)"), read 21 December 2026 on the Internet Archive (item zzapp_64_issue_049_600dpi)
- Games Base 64, entry 652, read 21 December 2026
- Wikipedia, "Batman: The Caped Crusader", read 21 December 2026

Addresses are part 1's (`parts/bird`) unless the row names part 2
(`parts/fete`).

## Features

| Feature | Status | Where |
|---|---|---|
| Two separate adventures on one disk, chosen at a menu: the Penguin's (part 1) and the Joker's (part 2) | live | F's menu; BAT1, BAT2 (`media.json`) |
| Batman moves through a series of comic-book panels that overlap each other in different shapes and sizes | live | `draw_room_panel` `$1F56`, `read_room` `$1DB8`, `view_rooms` `$7B` |
| Objects picked up and used through the Batbelt utility screen | live | `icon_use` `$13C8`, `belt_take_object` `$0F36`, `icon_drop` `$1825` |
| Fighting: punches, kicks and the batarang | confirmed | `attack_left` `$2BF2`, `attack_high_left` `$2AC1`, `attack_low_right` `$2998`, `move_batarang` `$0EF9` |
| Energy that runs down; GAME OVER when it is gone | confirmed | `check_energy_out` `$0677`, `drain_energy` `$7D86`, `energy_bars` `$3B` |
| A percentage of the adventure done | confirmed | `percent_done` `$1A32`, `item_points` `$1475` |
| The Penguin plot: robot penguins, an umbrella factory near his mansion | traced | rooms on floors 1-3, `spawn_types` `$323D`; the ending prints COMPUTER STOPPED (`end_script` `$1569`) |
| The Joker plot: Robin kidnapped, a playing card as a clue, a fairground of clowns and jack-in-the-box robots | traced | part 2: `use_rope` `$1879` prints YOU HAVE RESCUED ROBIN; JOKER CARD is item 0 |
| A reworking of the Batman theme | live | tune `$12`, sections `$13-$26` (`music_frame` `$F197`) |
| Joystick in port 2 | live | `read_controls` `$0A10` |

## Beyond the documentation

- The keyboard plays too: Z, X, ; and / and RETURN stand in for the
  joystick's left, right, up, down and fire (`read_controls`,
  `key_rows` `$46F7`) (*traced*).
- The item percentages add up to exactly 100 in each part, but the TRUMPET
  (part 1) and the HARMONICA (part 2) only play tune `$0F` and report
  failure, so their 1 and 7 per cent are never given (`use_tune` `$157F`;
  part 2 `use_harmonica` `$16EC`) (*confirmed*).
- An enemy that is beaten runs off and gives Batman a point back on each
  energy bar that is not full (`enemy_run_off` `$3310`) (*traced*).
- The music driver holds a whole tune nothing asks for (sections 3-9,
  reached as tune 2 or 3) and a short one (tune `$10`) (*confirmed*, kit
  simulator).
- An unused sprite-mirroring routine (`$2180`) and two enemy routines no
  enemy type uses (`enemy_unused_a` `$3935`, `enemy_unused_b` `$39CB`)
  (*traced*).

## Open questions

- What the MAGNET's flag (part 1, `item_flags` bit 2) does: no instruction
  found tests it by name.
- The part 2 hopper's state 7 branches into its own operand; what that does
  in play was not watched.
