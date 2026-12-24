# On-Court Tennis — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources, all read on 24 December 2026:

- The manual, http://www.stadium64.com/manuals/oncourttennis.htm
- The box, http://elisoftware.org/w/index.php/On-Court_Tennis_(C64,_5_1/4%22_Disk)_Gamestar_-_1984_USA,_Canada_Release
- Ahoy! 17 (May 1985), page 63, Arnie Katz, archive.org
- Zzap!64 2 (June 1985), pages 22 and 23; Zzap!64 32 (December 1987), page 138, archive.org
- Computer and Video Games 46 (August 1985), page 22, archive.org
- Compute!'s Gazette, September 1985, page 53, Kevin Martin, archive.org
- Happy Computer 5/85, stcarchiv.de
- Gamebase 64, https://gb64.com/oldsite/gameofweek/2/gotw_oncourtennis.htm
- Game Developer Research Institute, https://gdri.smspower.org/wiki/index.php/Gamestar
- San Francisco Chronicle on Scott Orr, https://www.sfgate.com/business/article/All-Madden-Team-Captain-Scott-Orr-s-work-on-the-2995232.php
- Wikipedia, Lemon64 and MobyGames, the game's pages

## Features

| Feature | Status | Where |
|---|---|---|
| Three surfaces: grass, clay, hard court | live | menu; `change_speed_on_bounce`, `bad_bounce` |
| One player, two players, demo | live | menu; `read_player1_shot`, `read_player2_shot`, `choose_computer_shot` |
| Four players with strengths of their own | confirmed | `stroke_accuracy`, `smash_accuracy`, `net_rush_odds`, `stroke_fatigue` |
| One set, best of three, best of five | live | menu; `sets_to_win` |
| Your player runs to the ball by himself | live | the near and far players' steps |
| Topspin, flat, slice, lob, drop shot | confirmed | `read_player2_shot`; lob and ground strokes live |
| The swing's moment aims the ball | confirmed | `aim_ground_stroke` |
| Smash, wider with fire | live | `aim_smash` |
| Normal and fast serves, corners or middle | confirmed | `strike_serve` |
| Players tire | confirmed | `lower_accuracy`, `win_set` |
| "Floating intelligence": the computer's skill follows yours | confirmed | `adjust_skill` |
| Hard court gives the truest bounce | confirmed | `bad_bounce` |
| Second serve, faults, deuce, tie break | confirmed | `award_point`; the tie break differs, below |
| Tie break | differs | ends at 7 points without a lead of two, `award_point` |
| F1 with F7 pauses, F3 with F5 restarts | confirmed | the key codes read in `run_frame` |
| Random shirt colours (Ahoy!'s picture) | differs | drawn by `draw_shirt_colours` and thrown away |

## Beyond the documentation

- The deep shot that is never drawn; the penalty that falls on the next
  stroke; drop shots from the back; the computer's serve table; its lobs;
  its unused second-serve columns; the clock mark; `play_effect`'s dead
  branch; the match saved on the disk; the leftovers of the tools. Each is
  in `facts.md` and on the Discoveries page.

## Open questions

- Who programmed the game? Stadium 64 and Gamebase 64 say Michael J.
  Archer. The game and the box do not name him.
- Does the PAL release sold by Activision, or Firebird's, draw the deep shot?
