# Head Over Heels — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The game's own menu screens (joystick, main menu, keys, sound, sensitivity), seen in VICE on 16 December 2026.
- Instructions from Ocean's "The Magnificent Seven" compilation, transcribed at spectrumcomputing.co.uk/pub/sinclair/games-info/h/HeadOverHeels.txt (Spectrum, Amstrad and Commodore sections), read 16 December 2026.
- Zzap!64 issue 28 (August 1987), pages 14-15, review of the C64 version, text from archive.org/stream/zzapp_64_issue_028_600dpi, read 16 December 2026.
- Wikipedia, "Head over Heels (video game)", read 16 December 2026 (no C64-Wiki page exists).

## Features

| Feature | Status | Where |
|---|---|---|
| Joystick or keyboard choice at start ("Select joystick") | live | init_stick $6060 |
| Menu: Cursor up/down moves, Commodore key selects; Left Shift leaves the key menu | live | menu_step $627B |
| Main menu: play, select the keys, adjust the sound, control sensitivity | live | strings_table $6362 |
| Key redefinition: several keys per control, shown as typed | traced (read edit_controls; not exercised) | edit_controls $A00D |
| Default keys: Commodore = jump and carry, F3 carry, Left Shift fire, F5 swap; joystick in port 1 (fire = jump) | live (menu shows them; port 1 read) | key_map $9E7D |
| Hold key (manual says ESC, the C64 has none): abort or continue | differs: RUN/STOP is the hold key (traced) | check_pause $5C7D, is_run_stop_pressed $A0B8 |
| Three sound levels: all music and sounds, useful sounds only, none | traced | play_other_sound $80D5, enter_room2 $A22B |
| Two sensitivities: how diagonals are interpreted | traced | low_sens_fn $5D27, high_sens_fn $5D16 |
| "Blacktooth Empire" screen of five planets with a crown above each; collected crowns bright | live (start); traced (lit crowns) | crown_screen $AB1E |
| Two characters start in separate rooms; Head first | live | init_new_game $A186 |
| Swap key: alone, toggles Head/Heels; joined, cycles Heels, both, Head, both | live (toggle); traced (joined) | switch_character $5D92 |
| Join: Head lands on Heels, both icons lit | traced | switch_character $5D92 |
| Head: jumps higher, steers in the air, fires doughnuts from the hooter | traced (jump height, firing) | set_jump_height $7F99, fired_obj $768D |
| Heels: runs twice as fast, carries one object in the bag | traced | move_char $7E63, do_carry $7FD4 |
| Hooter and bag must be picked up first | traced | inventory_bits $766F |
| Doughnuts: trays of six, count above the doughnut icon; a hit freezes a monster | traced (count, one shot); freezing open | boost_donuts $72FF |
| Bag: object shown above the bag icon; cannot drop in a doorway | traced (shown); doorway open | do_carry $7FD4 |
| Rabbits: two extra lives, invulnerability (shield), jump higher (Heels only), go faster (Head only) | traced | def_counts $7594, special_fns $72C8 |
| Reincarnation fish: live fish saves a restart point; dead fish kills | traced (save, restore); dead fish is a deadly object | save_continue $739A, do_continue $7425 |
| Lives: shown under each character's icon; start at 8 | live (8 shown); traced | status_reinit $7665 |
| Teleports: siren when stood on, jump teleports, some one-way | traced (hum, jump); one-way open | obj_fn_teleport $AFA9, teleport_pairs $67BC |
| Springs, switches, conveyor belts | traced (springs, switches); conveyors open | do_jump $7F20, obj_fn_switch $B0B3 |
| Hush puppies vanish when Head enters a room | traced | obj_fn_hush_puppy $B164 |
| Emperor's guardian blocks the throne room, ignores doughnuts | traced (an object that backs away after four crowns); doughnuts open | obj_fn_crowny $B23D |
| Crowns on Egyptus, Penitentiary, Safari, Book World and Blacktooth; escape to Freedom ends the game | traced | get_crown $737E, do_victory_room $5B8E, switch_obj_to_fire $AFC2; the victory room run to the game-over screen on the page machine (Gameplay, "The end") |
| Over 300 rooms; worlds: Blacktooth castle and market, Moonbase, four slave planets | confirmed (301 rooms decoded, 8 worlds) | find_room $8CCF |
| Final score screen; any key skips display screens | traced | game_over_screen $61CE |
| No save; restart from last fish | traced | do_continue $7425 |

## Beyond the documentation

Found in the code, not in the manual.

| Feature | Status | Where |
|---|---|---|
| Room count shares bits: list-2 rooms tick list-1 rooms, at most 230 counted | traced | find_room $8CCF, find_room_inner $8CE9 |
| Anti-reset memory wipe present but never installed (CBM80 header at $7F90) | traced | cbm80_header_leftover $7F90, memory_wipe_reset $B596 |
| Jump sound $85 never requested (branch one byte short) | traced | jump_sound_unreached $7FC0 |
| Nothing kills once all five crowns are held | traced | deadly_contact $91CC |
| Crown fanfare uses frequency entries 0-9, outside the scale | traced (test_music.js plays it) | freq_table_hi $09B2 |
| Prison has no world tune; replays the last one | traced | enter_room2 $A22B |
| Stale code copy and unused areas | traced | set_facing_dir_stale $B616, any_voice_sounding $1578 |
| Score and rank formula | traced | get_score $8F9A |

## Open questions

- What does the game do with nobody touching it at the menu? (Not tested.)
- Which effects requests 1, 6, 7 and 8 belong to (their requesters were not found).
- Whether a doughnut touched by Heels is wasted, as the manual says of the bunnies.
