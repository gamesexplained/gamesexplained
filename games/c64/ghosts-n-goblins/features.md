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
| Four levels, each of two areas: graveyard and forest; ice palace and ghost town; caverns and bridge; subterranean passages and the Demon King's castle (ZZAP!64) | live | level byte `$3536` (0-3) indexes the per-level tables read at `$0FD7` and `$297A`; all four seen |
| The screen scrolls smoothly through each level; some areas are several screens high (C64-Wiki) | open | |
| Time limit of three minutes per area; running out costs a life (ZZAP!64; the clock starts at 2:59) | live | |
| Five lives at the start (C64-Wiki); the panel shows four spare | live | `$359A` set to 5 at `$087E` |
| First hit takes the knight's armour; he is briefly safe; a second hit kills him (ZZAP!64) | open | |
| After a death the area restarts (C64-Wiki) | open | |
| Weapons: lance (start), torch, sword (dagger), axe, shield; only the latest one picked up is held (ZZAP!64, C64-Wiki) | open | torch pickup seen live |
| Pots carried by zombies, ghostly knights and faeries hold a bonus or a weapon, left behind when the carrier is shot (ZZAP!64) | open | |
| Enemies: zombies, red ravens, carnivorous plants, demons, ghostly knights, ghostly monks with spears, fat ogres, faeries, Bomb Jacks, fat ghouls, bats, two-headed statues, a Chinese dragon (ZZAP!64) | open | |
| An ogre guards each level's end; shooting it drops a key that opens the way to the next level (ZZAP!64) | open | |
| Points per enemy and bonus (C64-Wiki table: zombies 100 ... dragon 2,300) | open | |
| Moving platforms in the caverns (ZZAP!64) | open | |
| After the last level, "WELL DONE YOU HAVE SAVED THE PRINCESS", and play starts again at level 1 (C64-Wiki, ZZAP!64) | live | `$092B` calls `$0DA1` when `$3536` reaches 4 |
| High score table of seven names, entered with the joystick; "ED" ends the entry (C64-Wiki) | live | table seen; default names CHRIS, MUSICMAN, ELITE, CAPCOM, ALISTAIR, DAVE, KAY |
| Music and sound effects by Mark Cooksey (title screen credit) | open | |
| No pause and no restart option (ZZAP!64, Presentation) | open | |
| Controls: left/right walk, up jumps (diagonals jump sideways), up climbs ladders, down crouches, fire throws (C64-Wiki) | open | |

## Beyond the documentation

Found in the code, not in the manual.

## Open questions

- C64-Wiki prints 64'er POKEs at 7086 (`$1BAE`) that turn zombies into
  birds, plants and other creatures. What table is that byte in?
- C64-Wiki reports a bug: standing right next to the gate before the last
  enemy, the knight cannot be hit. Which collision test misses?
- What does the game do left alone at the title, and in play?
