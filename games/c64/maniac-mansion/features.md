# Maniac Mansion — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Scripts are numbered as the disk's index numbers them ("s37" is global
script 37, "r7 o52" the scripts of object 52 in room 7), decoded with
`kit/scumm/`.

Sources:

- The 1987 manual, scanned at the Internet Archive,
  https://archive.org/details/Maniac_Mansion_1987_Lucasfilm_Games, read
  31 December 2026.
- The hint book, https://archive.org/details/hint_book, read 31 December
  2026.
- C64-Wiki, "Maniac Mansion", https://www.c64-wiki.com/wiki/Maniac_Mansion,
  read 31 December 2026.
- Ron Gilbert and Gary Winnick's pitch of 9 February 1986,
  https://grumpygamer.com/maniac_mansion_design_doc, read 31 December 2026.
- The Cutting Room Floor's page on the game, seen only as quoted by a
  search engine on 31 December 2026: the site did not answer.
- The game itself, in VICE and in ScummVM, 31 December 2026
  (`reference/`).

## Features

| Feature | Status | Where |
|---|---|---|
| Two disk sides; the game asks for side 2 once, after the credits | live | `orientation.md`; rooms, scripts and sounds of both sides in `media.json` |
| Seven kids: Dave always, two more chosen from six | live | s1; the six portraits are r45 o243-o248, script 109 marks and unmarks them |
| Joystick or keyboard moves the cursor | live | read_joystick, main `$21A6`; the keyboard scan, `$20A9` |
| Fifteen verbs, "New Kid" and "What is" among them | live | verb_text, main `$F1AC` |
| A click on the last word again, or on the sentence line, carries out the sentence | confirmed | `$CB8A`, and `$0095` set by a click on the line |
| F1, F3 and F5 bring the first, second and third kid | confirmed | handle_key, main `$28C2` |
| F2 saves and loads; one saved game to a disk | confirmed | s2, room 50; save_game writes from fixed tracks (`$5C3B`), so there is room for one |
| F7 skips a cut-scene; F8 starts again | live | handle_key, main `$28C2`; `beginOverride` in each cut-scene |
| Space pauses; the game pauses by itself after two minutes without input | confirmed | the idle count is 7,200 frames, two minutes at 60 frames a second and 2 minutes 24 at 50; C64-Wiki's "five minutes" differs |
| `+` and `-` change how long a message stays | confirmed | handle_key, main `$28C2` |
| "There is no limit to the number of objects a character can carry" | differs | the three kids share one list of 44 places (find_inventory_place, main `$5FCF`); the 45th object is taken and never listed (main `facts.md`, "Mechanics") |
| The kids can be caught and put in the dungeon, by Edna, Weird Ed or Purple Tentacle | live | s31, s84, s43; s141 gives each of the three kids a spot of their own |
| A loose brick in the dungeon opens its door for one kid | confirmed | r4 o446, s132: three seconds, then it shuts |
| The hamster in the microwave | live | s11; only Syd or Razor will put it in (r7 o52, s54) and only they will pick up the remains (r7 o54) |
| Weird Ed kills the kid who hands him the remains | confirmed | r7 o54, s56 with `Var[76]` = 3 |
| Up to three tombstones by the drive | live | s56, r1 o29-o31; the third death ends the game with s57 |
| Dr. Fred's phone, the doorbell and the package that bring Edna and Ed out of their rooms | live | s24-s29 (phone), r1 o386 and s82 (doorbell), s106 (package) |
| The Meteor Police, called by radio | live | s35-s37; called four times, they say "Forget it!" |
| The meteor's book contract | live | s101, s113 |
| A recording contract, for a kid or for Green Tentacle | confirmed | s101, s105, s127 |
| Sending the meteor into space in the Edsel | live | r16 o330, s125 |
| "You can win the game with any team" | traced | won with Dave, Bernard and Razor (police, and the Edsel) and with Dave, Bernard and Wendy (the book). In the scripts each of Bernard (badge), Syd or Razor (Green Tentacle's contract), Michael (Ed's raid) and Wendy (the meteor's contract) has a way past Purple Tentacle (s43, s101, s105, s127), Jeff alone has not, and Dave brings two friends, so all 15 pairs can reach the Edsel ending |
| The codes change from game to game | confirmed | s1 picks one of five for Edna's phone, the safe and the police; s97 picks one of four for the lab each time Dr. Fred plays Meteor Mess |
| The chainsaw has no fuel | confirmed | r7 o61; Syd alone says "Let's go find some gas!" |
| The staircase in the library is out of order | confirmed | r5 o318, o440; no script ever clears it |

## Beyond the documentation

- The four numbered buttons on the lab's control panel do nothing but say
  so (r30 o418-o421), under a panel that asks for them "in proper order".
- The lab's code does not exist when the game starts: `Var[40]` is set to
  100, a digit no key gives, until Dr. Fred has played (s126, s97).
- Which of the kids is caught decides what Edna says (s31): the girls
  hear "You're lucky you're not a boy", the boys that she "should have
  tied you to my bed".
- Calling the police even once changes the talk-show ending: the officer
  comes for the meteor on air (s119).
- If Dave has died, the ending changes and Dr. Fred offers to "build a
  machine that would bring him back to life" (s58).
- Without a move from the player, the story runs on its own clock: see
  `facts.md`, "Timers".

## Open questions

- Which of the 15 pairs can reach which ending, played rather than read:
  two pairs were played.
- Whether the player can carry 45 objects at once: 49 can be picked up
  altogether, but some are used up to get others (main `facts.md`,
  "Mechanics").
