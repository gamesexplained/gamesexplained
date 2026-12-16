# Hawkeye — features

Statuses: **open**, **traced**, **confirmed**, **live**, **differs**.

Sources:

- Zzap!64 issue 40 (August 1988), review, page 20; archive.org scan `zzapp_64_issue_040_600dpi`, read 16 December 2026
- C64-Wiki, "Hawkeye", read 16 December 2026
- The game's own menu screen and the "TALK to me" program (side 1)

## Features

| Feature | Status | Where |
|---|---|---|
| Menu: play, the alien's talk, the monster show | live | menu part, menu_loop $C046 |
| Loading picture with a music mixer ("mix-e-load", Zzap!64): choose bass, lead, drum and effects per channel while the game loads | live | loading part, mixer at $C923, player $AB46 |
| Twelve levels, each loaded from side 2 between levels | live | level_load $5E14, level parts |
| Four puzzle pieces per level open the exit on the far right | traced | item_pickup $1B6D (kind 1, fourth piece sets $0127) |
| Four weapons (pistol, machine gun, laser, rocket launcher); pistol unlimited | traced | ammunition $020C-$020F, shot strength $0208-$020B; weapon keys read in irq_mid $20CA |
| Weapon chosen with function keys | traced | irq_mid matches the keyboard row against $2A5D |
| Raw materials give extra lives (more cyborgs) | traced | item kind 7 (mystery) can give a life; see item_pickup |
| Ammunition refilled on level completion | traced | level_complete copies 23 shots each from $77AB to $020C-$020F at $5DFE, except before the ending |
| Practice mode | confirmed | "PRACTICE / YES OR NO" after game over, $1D50; the level restarts and the game ends after it |
| Secret level after level 5 with no life lost | live | level_finished $1528; secret part (countdown clock) |
| Title keys: music, effects, demo | differs | C64-Wiki says F1 music, F2 effects, F3 demo; the code reads F1, F3 and F5 (key codes 4, 5, 6) to flip $98DB, $98DC and $6CDB |
| Cheat: VALSSPELER on the title | confirmed | key codes at $74DE, title_irq_main $70DF; lives never lost, game ends after level 9 |
| High scores saved to disk | traced | hiscore_check $7327 sends the table with serial_send |
| Parallax: background characters shifted per fine-scroll position | confirmed | four character sets at $E000-$FFFF, $D018 chosen by fine scroll |
| Bonus room between levels with its own tune | live | level_complete $5C0C |
| Ending: the cyborg turned flesh by lightning, 100,000 points | live | ending part, end_start $A000, end_bonus $A418 |
| Alien's story in ten pages | live | talk part, page_text_ptrs $1528 |
| Monster show: eight monsters by name | live | monsters part, monster_routines $1306 |

## Beyond the documentation

- Level 12 complete prints "GIVE THIS MAN A" / "CIGAR".
- The secret level has a countdown clock that kills the player when it runs out; from the ninth start it stops.
- The talk program's colour write misses colour RAM; after page 10 it halts until a reset.
- The menu says "this game incorporates dodgy load"; the boot carries "MVZ1988", the ending's file "MARIO VAN ZEIST".

## Open questions

- Which side-2 track holds which file.
- Whether the "M" file sets the start vector at $01FF/$0200 the loading program jumps through.
