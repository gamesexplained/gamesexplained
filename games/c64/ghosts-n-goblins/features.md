# Ghosts 'n Goblins — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- C64-Wiki, "Ghosts'n Goblins", https://www.c64-wiki.com/wiki/Ghosts'n_Goblins, read 16 December 2026
- ZZAP!64 issue 17 (September 1986), review on page 18, from the scan's text at
  https://archive.org/stream/zzapp_64_issue_017_600dpi/Zzap640017Hi_djvu.txt, read 16 December 2026
- GameBase64 "Game of the Week" page, which reproduces the ZZAP!64 review,
  https://gb64.com/oldsite/gameofweek/17/gotw_ghostsngoblins.htm, read 16 December 2026
- the game's own screens: title, credits, high score table, play on all four
  levels, the ending (`reference/`)

## Features

| Feature | Status | Where |
|---|---|---|
| Four levels, each of two areas: graveyard and forest; ice palace and ghost town; caverns and bridge; subterranean passages and the Demon King's castle (ZZAP!64) | live | `level_number` `$3536` (0-3) indexes the per-level tables read by `set_level_limits` `$0FD7` and the spawn lists from `$1E93` |
| The screen scrolls smoothly through each level; some areas are several screens high (C64-Wiki) | confirmed | `scroll_or_walk_x` `$2FE8` and `scroll_or_climb_y` `$2F79`; the second and fourth levels (`level_number` 1 and 3) scroll vertically between `level_row_top` and `level_row_bottom` |
| Time limit of three minutes per area; running out costs a life (ZZAP!64; the clock starts at 2:59) | live | `tick_timer`; the clock is reset by `start_life` for every life |
| Five lives at the start (C64-Wiki); the panel shows four spare | live | `new_game` `$087E` sets `$359A` to 5 |
| First hit takes the knight's armour; he is briefly safe; a second hit kills him (ZZAP!64) | confirmed | `check_knight_hit`: 150 frames of flashing after the first hit |
| After a death the area restarts (C64-Wiki) | confirmed | the knight restarts at the level start or the last restart point passed (`spawn_restart_point`) |
| Weapons: lance (start), torch, sword (dagger), axe, shield; only the latest one picked up is held (ZZAP!64, C64-Wiki) | confirmed | `weapon_handlers`; torch pickup seen live |
| Pots carried by zombies, ghostly knights and faeries hold a bonus or a weapon, left behind when the carrier is shot (ZZAP!64) | confirmed | `spawn_carried_pot`, `obj_pot`, `pot_contents`: money bag 2 in 4, statuette 1 in 4, the next weapon 1 in 4 |
| Enemies: zombies, red ravens, carnivorous plants, demons, ghostly knights, ghostly monks with spears, fat ogres, faeries, Bomb Jacks, fat ghouls, bats, two-headed statues, a Chinese dragon (ZZAP!64) | confirmed | `object_handlers`: thirteen enemy kinds; the giant at the end of levels 1-3 is ZZAP!64's ogre guarding the level |
| An ogre guards each level's end; shooting it drops a key that opens the way to the next level (ZZAP!64) | confirmed | `obj_giant` (7 hits) and the dragon (10 parts) call `drop_key` |
| Points per enemy and bonus (C64-Wiki table: zombies 100 ... dragon 2,300) | confirmed | dragon 10 parts at 200 plus 300 = 2,300; values in the Gameplay tab's enemy table |
| Moving platforms in the caverns (ZZAP!64) | confirmed | `obj_slide_platform`; also shuttle, falling and lift platforms on levels 1 and 2 |
| After the last level, "WELL DONE YOU HAVE SAVED THE PRINCESS", and play starts again at level 1 (C64-Wiki, ZZAP!64) | live | `$092B` calls `$0DA1` when `$3536` reaches 4; score and lives are kept |
| High score table of seven names, entered with the joystick; "ED" ends the entry (C64-Wiki) | live | table seen; default names CHRIS, MUSICMAN, ELITE, CAPCOM, ALISTAIR, DAVE, KAY; the letter grid ends with rub-out and END |
| Music and sound effects by Mark Cooksey (title screen credit) | differs | the title screen credits Cooksey with the sound effects only; ZZAP!64 credits him with the music too |
| No pause and no restart option (ZZAP!64, Presentation) | confirmed | the keyboard is never read; the NMI vector points at an RTI, so RESTORE does nothing |
| Controls: left/right walk, up jumps (diagonals jump sideways), up climbs ladders, down crouches, fire throws (C64-Wiki) | confirmed | `knight_control` `$2BAA`, joystick in port 2 |

## Beyond the documentation

Found in the code, not in the manual.

- `show_game_over` `$0E34` and `scroll_knight_to_column` `$0FF8` are never
  called: traced.
- The extra life comes only when the score reaches exactly 50,000
  (`add_score`): confirmed.
- The shield flies through walls and through enemies: confirmed.
- The panel font has no O; the digit 0 stands in: live.
- The music is tuned for NTSC machines and plays about 4 % flat on PAL:
  confirmed (`note_freqs` `$C525`).
- Of twelve sound effects the game asks for five: confirmed
  (`effect_table`).
- Track 1 sector 0 is a C128 boot sector: confirmed (`media.json`).

## Open questions

- C64-Wiki prints 64'er POKEs at 7086 (`$1BAE`) that turn zombies into
  birds, plants and other creatures. Answered: `$1BAE` is the operand of
  `LDA #4` at `$1BAD` in `obj_zombie_rising`, the object type a risen
  zombie becomes, so any other type number turns it into that creature.
- C64-Wiki reports a bug: standing right next to the gate before the last
  enemy, the knight cannot be hit. Which collision test misses?
- What does the game do left alone at the title? Answered: `title_screen`
  alternates the title with the high score table on a timer; there is no
  demo of play.
