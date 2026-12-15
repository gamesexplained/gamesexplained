# Tir Na Nog — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The inlay text and a player's solution, as kept by the Spectrum games
  database: https://sunsite3.icm.edu.pl/packages/sinclair/docs/game-database/T/TIRNANOG.TXT,
  read 15 December 2026
- World of Spectrum's entry (inlay scans, maps, adverts, re-releases):
  https://worldofspectrum.org/software?id=0005292, read 15 December 2026

"Confirmed" below means the routine is in the code and the JavaScript
port of it ran in lockstep with the game's own code over the saved
states in `work/states` (`port/test/lockstep.js`).

## Features

| Feature | Status | Where |
|---|---|---|
| Options screen: 1 enter the game, 2 save, 3 restore | confirmed | `options` $8EC0, `options_wait` $8F21 |
| Returning to the options keeps the game as it was | confirmed | `main_loop` $F489 resumes when the hero's X is not 0 (`resume_game` $60EF) |
| A version letter for each save, checked on load | confirmed | `version_letter` $8FFF, header at $8EAF ("TNN" + letter); `load_game` compares 17 bytes |
| Microdrive drive number on save | differs | this tape release asks for no drive number and uses only the ROM's tape routines |
| The hero is 56 pixels tall | confirmed | poses $01-$14 in the shape table at $9034: walking poses 32x56 |
| 64 animation frames for the hero | differs | the shape table holds 20 poses and 10 masks for him ($01-$14, $1F-$28); each is drawn either way round, which makes 40 pictures |
| Camera from any of four directions, the view redrawn | confirmed | turn keys, `draw_scene` $638A, camera $DFD2 |
| Scenery in the fore- and middle-ground scrolls as he walks | confirmed | `scroll_step` $5ECF: one column drawn every second step, the buffer shifted four pixels |
| Animated scenes on the horizon | confirmed | `sky_motion` $7BDF: a shape cycling at the top (frames $D7-$DA) or birds ($DE, $DF); the horizon moves a pixel a step outdoors |
| Carry up to four objects, shown in the status area | confirmed | `take_object` $7DC5, `show_carried` $7C63; `carried_n` $DFC9 |
| Thrust with the chosen object in combat | confirmed | control bit 4, pose $14; `sidhe_struck` $826E stuns the Sidhe with a strength of 2 or more |
| Combat rules use all objects carried and the one chosen | differs | `strength` $DFCF adds bits 0-1 of every carried object's flags and `sidhe_struck` reads only that total; which object is chosen plays no part |
| Location shown in the status area | confirmed | `show_name` $6236 |
| Compass showing the camera's direction | confirmed | shape $C9 and `compass_letters` $6372 in `draw_scene` |
| Messages from other creatures | confirmed | `message` $89AF, `face_says` $6C2F |
| Keys: four corner keys thrust | confirmed | CAPS SHIFT, SPACE, 1 and 0 set bit 4 (`read_controls` $770D) |
| Keys: alternate bottom-row keys walk left and right | confirmed | Z C B M walk left, X V N and SYMBOL SHIFT walk right |
| Keys: alternate second-row keys turn the camera | confirmed | A D G J L one way, S F H K ENTER the other |
| Keys: alternate third-row keys take and drop | confirmed | Q E T O U take, W R Y I P drop |
| Keys: top row chooses an object, marked with * | confirmed | 2-5 and 9-6 choose; 2 and 9 together cancel each other (`read_controls`) |
| Symbol shift and 4: auto-run until pressed again | differs | key 4 alone does it: `main_loop` reads the half-row $F7FE and never reads SYMBOL SHIFT ($7FFE bit 1) for these keys |
| Symbol shift and 5: freeze until pressed again | differs | key 5 alone |
| Symbol shift and 6: back to the options | differs | key 6 alone |
| The hero cannot die; his shade re-forms at the Gateway, dropping all he carries | confirmed | `reform_step` $690A; `reform` $E003 |
| Creatures cannot be killed, only deterred | confirmed | the Sidhe is stunned for a while (`sidhe_struck`); no routine removes a creature for good |
| Everyone moves only along the paths | confirmed | `find_path` puts the hero on a path record; `choose_course` $8456 moves the Sidhe along the path lists |
| Doors to caves and tunnels, doors that move you elsewhere, locked doors, invisible doors | confirmed | door kinds 0-4 in `through_door` $8A93; locks in `exits` $89E0 (the door's +5 names the key's shape); seven doors drawn as wall unless the crystal is carried (+4 bit 7), and walked through without it |
| A door must be on your pathway | confirmed | `exits` looks only at the two doors the hero last stood by, 12 units ahead |
| Objects buried under the ground | confirmed | `hidden_treasure` $F395 and `treasures` $F34B: the half torc, Calum's hammer, the stone of Fal and the oak leaf |
| Objects in the keeping of other creatures | confirmed | the two speaking faces give the harp and Nuada's sword (`gift_harp` $6A41, `gift_sword` $6A4D) |
| The Seal of Calum: four pieces reunited, then activated | confirmed | `seal_stone` $8DB6 and `seal_objects` $8DA7: the sword, the spear, the stone of Fal and the cauldron cut "ogam", Calum's hammer completes it and "gu leir" flashes (`seal_flash` $6CCC) |
| Solution: the feather dropped at the shrine gives the oak leaf | confirmed | the feather has flag bit 4, so `hidden_treasure` takes it as a digging tool where the oak leaf is hidden, when it is the last object picked up |
| Solution: the antlers to Cern give the harp; the oak leaf to Dhomnuil gives the sword | confirmed | `face_asks` $6B7A asks for shapes $79 and $7E |
| Solution: the harp lets the hero pass the Sidhe in the forest | confirmed | `sidhe_close` $83D8: in area 3 with flag bit 5 (only the harp has it) the Sidhe is sent home |
| Solution: the spade nine paces north of the cross in Stormbase gives Calum's hammer | traced | `hidden_treasure` with the spade (flag bit 4); not walked to in a run |
| Solution: with the daisy the serpent does no harm | confirmed | by another way than it says: the daisy has flags 0 and no instruction tests for it outside the door table. It is the key of the hidden door in the Slige Warrens ($EB1F), whose passage comes out at (428,268), beside the cauldron and past the serpent's line (Y 244). The serpent wakes within 33 units whatever is carried, but its coils strike only within three units of their line, so he takes the cauldron and leaves unharmed (live, facts.md). From the front, the daisy does not help; the whole torc, chosen, keeps the serpent asleep |
| Solution: the ogham alphabet translates the scrolls in the library | confirmed | one scroll's description is printed in the font's ogham strokes (characters Q to `) |

## Beyond the documentation

- The torc: two half torcs make a whole one (`torc` $7DBA). With the torc
  chosen, and nothing carried with flag bit 3 (the cauldron or the
  crystal), only the hero's mask is cut out of the scene, so he shows as a hole the colour of the ground
  (`hero_or` $80BC), and the serpent does not wake.
- The wraith (`wraith` $88C7) is drawn only in the first 51 frames of
  every 512, about one second in ten, and strikes the hero within five
  units unless he carries the book (flag bit 2): he is knocked back, and
  loses an object, or his life when he carries nothing (`reform_step`
  $690A).
- The room guardians ($87BF, six rooms): rise at Y $B7 and strike at $B6
  as the hero walks back towards the door, knocking him back and taking
  an object (killing him with none); carrying the gem of shape $28 plus
  the floor's colour makes the blow a stun (live, facts.md). Gem shapes
  $2D (cyan) and $2E (yellow) have no object.
- Seven doors are hidden: drawn as wall unless the crystal is carried,
  and open to anyone with the key, crystal or not (facts.md, Mechanics).
- The Plain of Lies, Lon Liath, Tir Clachan and the Slige Warrens are one
  map, turned and dressed differently (facts.md, Mechanics).
- The shifter (`shifter` $7A64) changes shape with the frame counter.
- The face of Cern asks for its crown, and the object it takes is the
  antlers: the crown in the game is another object.
- One object has no name: a scorpion (shape $5A) in the room behind the
  snowflake door in the Slige Warrens (`obj_nameless` $F17D). It lies at
  204, past the end of the room's path (196), and cannot be taken.
- The game's font carries its own copy of the ROM's characters from the
  space to P; the play buffer is drawn over them, and `print_char`
  $8CFE takes those characters from the ROM.
- No joystick: the only port the game reads is $FE, the keyboard.

## Open questions

- Whether the scroll "ykwbik mk koibr qehi eixvq hbtxvq" is a cipher and
  what it says.
