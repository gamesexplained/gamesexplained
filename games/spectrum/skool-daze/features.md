# Skool Daze — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- Spectrum Computing, entry 4549 (https://spectrumcomputing.co.uk/entry/4549/Skool_Daze): credits (David S. Reidy, code and design; Keith Warrington, graphics and loading screen), the two tunes, the instructions as typed from the inlay, the inlay scan, the in-game screenshot and the POKEs file, read 12 December 2026
- The same entry's "known errors" list, which credits Richard Dymond's disassembly; Dymond's site (skoolkit.ca) answered HTTP 503 on 12 December 2026, so his disassembly was not read and nothing here comes from it
- TOSEC "Skool Daze (1984)(Microsphere).tzx" from the Internet Archive's ZX Spectrum TOSEC set (2017-11-01), the image this run analysed (`orientation.md`)

## Features

| Feature | Status | Where |
|---|---|---|
| Eric's report is in the staffroom safe; the combination is four letters, the Headmaster's first | traced | `new_combination` `$F855` puts Mr Wacker's letter first; the safe at row `$A1`, column `$0A` (`jump_reach` `$F726`) |
| Hitting all 15 shields makes them flash | traced | `hit_shield` `$6DEF` flips each shield's FLASH bit; the 15th starts phase 2 (`next_phase` `$F8B4`) |
| A shield can be hit by jumping, by a pellet bounced off a teacher sitting on the floor, or by standing on a knocked-down boy and jumping | traced | jump: `eric_jumping` `$F533` and `jump_reach` `$F726`; pellet: `pellet_rise` `$6DC6` (a pellet that meets a teacher lying down rises); standing on a boy: `eric_on_a_boy` `$F563` |
| With the shields flashing, a teacher knocked over says his letter | traced | `show_letter` `$F970`, from `knocked_down` checks in phase 2 |
| The history master gives his letter only when he finds his birth year written on a clean board in his classroom; the year changes every game | traced | `birth_year_check` `$F6D7`; the year is one of the 21 battles' (`new_combination` `$F855`); Eric's record of a board is kept only when it was clean (`key_write` `$F650`) |
| The combination is written on a clean board, then Eric jumps up to the safe; a wrong order does nothing | traced | `jump_reach` `$F726` compares each board's first four letters with `$7F9F-$7FA2` |
| Opening the safe stops nothing: every shield must be hit again to stop the flashing, then everyone moves up a class | traced | phases 2, 3 and 4 in `next_phase` `$F8B4`; "WELL DONE! GO UP A YEAR" at `$FEE0` |
| Lessons follow the timetable shown at the bottom of the screen; Eric goes where the swot goes | live | the timetable at `$FE00`, the lesson box (`lesson_box` `$7940`); seen in play and in the demonstration |
| Lines for being in the wrong place, for being in the staffroom or the head's study, for running or sitting in corridors, for hitting and firing | traced | `eric_misbehaving` `$77AC` (stairs, private rooms, late, not seated, on the floor), `eric_firing` `$F41F`, `eric_hitting` `$F4A4`, `eric_jumping` `$F533`; no reason for running was found: the 16 reasons are at `$DB80-$DEFF` |
| Over 10,000 lines and Eric is expelled | traced | `expel_check` `$F9BB` at 1000 stored (10000 shown); the message at `$F1E6` |
| Playtime: boys must not be in a classroom | traced | reason 2 "GET TO WHERE YOU SHOULD BE" when Eric is not in the lesson's room (`eric_misbehaving` `$77AC`, `room_columns` `$7790`) |
| School dinners are compulsory | traced | `cmd_check_eric_present` `$7C6E`: the teacher on dinner duty fetches Eric to the dining hall |
| Keys: O left, P right, Q up the stairs, A down, Caps Shift for fast; S sit or stand; H hit; W write; J or L jump; 0 or F fire | live | the key table at `$6800`/`$6820`; capitals run, small letters walk (`$7FFC` bit 5); C fires too |
| Joysticks: at the names prompt, N keyboard, K Kempston, I Sinclair Interface 2, C cursor | live | `choose_controls` `$68A0`, after Y to the names question; K chosen and played with the joystick |
| Your own names for the cast | live | `change_name` `$B868`, `type_name` `$B8E8`; names kept at `$D980` |
| Scoring: shields by difficulty, a bonus for all 15, a bonus for the safe, the swot's and the bully's lines add to the score, hitting the bully scores | traced | 10/20/40 a shield by its row, 200, 100, 500 (`next_phase` `$F8B4`), Angelface's and Einstein's lines (`give_lines` `$7700`), 3 for hitting Angelface (`eric_hitting` `$F4A4`); all shown ten times larger |
| A tune as the game starts ("Girls and Boys Come Out to Play") and another ("Au clair de la lune") | traced | `tune_opening` `$7E61`, `tune_au_clair` `$7EB2`, played by `play_tune` `$7E17` |

## Beyond the documentation

Found in the code, not in the manual.

- **The jump is silent.** `jump_sound` `$EAEB` calls `$F562` where `$FE62` was meant; only a click is heard (live, `facts.md`, "Bugs").
- **Three special playtimes.** Once a game is under way, 3 playtimes in 8 become a story: Angelface has mumps and must not touch Eric; Einstein is going to tell the Headmaster and must be stopped; Boy Wander has hidden a pea-shooter on the fire escape (`lesson_id` `$F905`, `special_playtime` `$6E33`, stories at `$FF00`). Failing ends the game or costs 2000 lines (traced).
- **Mr Creak's birth year** is the year of one of the 21 battles in his own question table, and Einstein names that battle when asked "WHAT HAPPENED IN THE YEAR THAT I WAS BORN" (`creak_question` `$F923`, traced).
- **Tales.** Einstein tells a teacher who hit him or wrote on the board; a teacher punishes the tale-teller with a chance that grows from Mr Wacker (never) to Mr Creak (traced, `$7CE0`).
- **The demonstration** plays Eric by computer, following the last little boy about (`read_eric_key` `$F5DA`, live).
- **Pellets never hit the little boys**: the pellet's test looks only at Eric and the named boys and teachers (`pellet_flight` `$6D1C`, traced).
- **Lines are given only where the player can see them**: a teacher out of the view gives none (`give_lines` `$7700`, traced).
- **Boards in Eric's name.** Eric's board record is kept only on a clean board: on a board someone wrote on and nobody wiped, what he types is not kept for the combination (`key_write` `$F650`, traced).

## Open questions

- Whether any test of the code rejects the combination when the letters are in the right order but on a board another character wrote on first: the record rule above suggests it does; not tried live.
