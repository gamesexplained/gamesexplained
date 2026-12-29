# Yie Ar Kung-Fu — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The instructions, Internet Archive, <https://archive.org/details/Yie_Ar_Kung-Fu_1985_Imagine_2913_Instructions>, read 24 December 2026
- C64-Wiki, <https://www.c64-wiki.com/wiki/Yie_Ar_Kung-Fu>, read 24 December 2026
- Zzap!64's review, as text, <https://gb64.com/oldsite/gameofweek/12/gotw_yiearkungfu.htm>, read 24 December 2026
- Games That Weren't, on the conversion that was dropped, <https://www.gamesthatwerent.com/gtw64/yie-ar-kung-fu-v1/>, read 24 December 2026
- Wikipedia, on the arcade game, <https://en.wikipedia.org/wiki/Yie_Ar_Kung-Fu>, read 24 December 2026
- The original tape, Internet Archive, <https://archive.org/details/uta_Yie_Ar_Kung-Fu_1985_Imagine_2913>, loaded 24 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Ten opponents: Buchu, Star, Nuncha, Pole, Chain, Club, Fan, Sword, Tonfun, Blues | live | `opponent_records`, `names_text` |
| After the tenth the tournament starts again | confirmed | `next_opponent`; the second round is the same as the first |
| "10 different attack moves" | differs | `test_player_attack`: four never land on an opponent, and two more, the leaping punch and the rising kick, pass over |
| The points for each move | differs | `pose_points`: the leaping punch scores 1000, not 1500, and the ankle kick would score 1500, not 1000; the other eight agree |
| Each blow takes an eighth of the energy (Zzap!64) | live | `finish_opponent_hit`, `finish_player_hit` |
| Bonus life at 20,000 points | differs | `award_bonus_life`: at every 20,000 but the hundred thousands, up to eight in reserve |
| PERFECT scores the stage number times 10,000 | live | `check_bout_end`; the bonus life that goes with it is sometimes missed |
| Five lives | live | `start_game` |
| Two players, in turns | confirmed | `change_player` |
| The Club's shield deflects blows | confirmed | a face punch at a standing Club: `score_clash`; `opponent_attacks` marks standing as striking for Club, and for Tonfun and Blues, who have no shield |
| Joystick in port 2 | live | `read_stick`; the title and the menu read both ports |
| A direction shown under Oolong | live | `draw_direction_arrow`, `band_arrow` |
| High-score table with names | live | `record_high_score`, `enter_name` |

## Beyond the documentation

Found in the code, not in the manual.

- Buchu flies across the screen at random moments, always at the same height;
  the others follow fixed lists.
- An attack that lands is repeated by the opponent.
- The four attacks that miss opponents do knock stars and fans away.
- A blow that meets the opponent's own should score points and take no
  energy; against the first four opponents it lands instead.
- Facing left, the ground kick is a leg sweep.
- The stick is obeyed at once, except during an attack, when it is not read.
- A PERFECT scores the last blow's points a second time.
- 20 seconds a letter for the name in the high-score table.
- Code that worked out a difficulty, disconnected.
- Three releases, three different traps for copies.

## Left alone

With nobody touching the stick the title swaps with the high-score table
every five seconds. On the menu it waits for ever. In a bout the opponent
walks in and beats Oolong; five lives go in a few minutes.

## Open questions

- Two tables of the opponents' timing have an eleventh entry. The arcade
  game has an eleventh opponent, Feedle, who is missing here. Was he
  planned for this version, and does anybody have a trace of him?
- Was the C64 version by the outside programmer, which Games That Weren't
  says was dropped, ever shown to the press?
