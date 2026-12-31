# Maniac Mansion — verified technical facts

What is true of the game as a whole. Each part's own facts are in
`parts/<id>/facts.md`.

## The parts

- **main**, the program (`parts/main/facts.md`): loaded once at start-up,
  with everything it copies away, and the resource heap at `$7B7B`-`$C7FF`
  that rooms, scripts, costumes and sounds are read into during play.
- **music**, the music's own program (`parts/music/facts.md`): sound 2 on
  side 2 (sound 1 on side 1 is the same bytes), 1,471 bytes of 6502 code and tables,
  loaded into the heap wherever there is room. The listing has it at
  `$B5AC`-`$BB6A`, where the snapshot caught it.
- The SCUMM scripts, about 48,000 bytes on the two sides, are programs for
  main's interpreter: a `coverage.virtual` row in main's `part.json`.

## The story's scripts

Read from the scripts with `kit/scumm/world.py` and `scode.py`, and played
in the kit's ScummVM (seed 1) from the gate to all three endings:
`work/play/police.txt`, `edsel.txt` and `book.txt`. `strace.py check` on
the three traces: 133,092, 141,612 and 82,965 instructions, and none where
the decoder and ScummVM disagree. "s37" is global script 37, "r7 o52"
object 52 of room 7. Times are in script ticks, 60 to the second on an
NTSC machine and 50 on a PAL one; the minutes below are NTSC.

### The kids

- Actors 1 Syd, 2 Razor, 3 Dave, 4 Michael, 5 Bernard, 6 Wendy, 7 Jeff.
- What only some of them do. Bernard: takes and fits the radio tube (r3
  o40, r21 o390). Bernard or Jeff: mends the library phone with the tools
  (r5 o103). Michael: develops the film (s72; the others say "I don't know
  how."). Wendy: improves the manuscript (s10); anyone else makes it
  worse. Syd or Razor: put the hamster in the microwave (s54), take the
  remains out (r7 o54) and play the piano for the recorder (s95). Dave,
  or anybody else who has used the Hunk-O-Matic: `ActorBit` 1, strong enough for
  the garage door (r16 o111), the grating (r1 o20) and the weights.
- Bernard runs from Green Tentacle when they come within ten columns
  (s45): "AAAAAAAAAAAAAAAAAAAEEEEEEEEEEEEEEE!".
- Only Syd says "Let's go find some gas!" about the chainsaw (r7 o61).
- Edna's line in the dungeon (s31): Wendy and Razor hear "You're lucky
  you're not a boy, or you'd be in BIG trouble now!", the others "How
  silly of me! I should have tied you to my bed!" (*live*, Bernard).

### Codes

- s1 picks, once a game, one of five each for the police (`Var[57]`:
  3412, 1138, 9111, 1977 or 0525, read off the poster in Dr. Fred's room),
  Edna's phone (`Var[32..35]`) and the safe (`Var[36..39]`, seen through
  the telescope).
- The lab's keypad (`Var[40..43]`): `Var[40]` is 100 until Dr. Fred has
  played Meteor Mess, and no key gives 100, so the inner door cannot be
  opened before. Each time he plays, s97 picks one of 7572, 5858, 3301 and
  8640, shown as the high score. s96 is one visit: it waits 14,400 ticks,
  four minutes, and then until every kid is out of rooms 18, 13, 19 and 26,
  plays and ends. Four things start it: the mended wires (r15 o204), Purple
  Tentacle's catch with the inner door open (s43), the end of Dr. Fred's
  own power cut (s138) and Ed's hamster scene (s140). With the wires still
  broken he only says "I guess the power's out." A kid left in the arcade
  keeps him waiting (*live*). Entering the lab stops it.
- A kid whom Purple Tentacle catches with the inner door open hears "And
  this time I'll make sure you won't get out!" and s96 starts: a new code.

### Timers

- First time through the front door: Edna is put in the kitchen (r1 o28);
  she goes up to her room after 18,000 ticks, 5 minutes (s147), or at once
  when she has caught or missed a kid there (s148). s143 plays Dr. Fred and
  Sandy after 3,600 ticks, then s151 waits 162,000, 45 minutes, for Purple
  Tentacle's scene (s150), which changes nothing.
- First climb past Green Tentacle: the package (s106) comes 18,000 ticks
  later, when Ed is in his room and the screen shows neither the porch
  nor his room. 480 ticks later he starts down for it (s82, s90), a floor at
  a time, and catches any kid standing where he passes (*live*: Razor, in
  the entrance hall).
- Opening the fridge sends Ed down for his cheese (s82, s146), after
  3,600 ticks, but only while Green Tentacle has not had his drink
  (`Var[80]`): afterwards s82 stops itself (*live*).
- Safe opened (s136): 18,000 ticks to Dr. Fred's "5 or 6 minutes" (s137),
  14,400 more to s138, in which he turns the house's power off for 18,000
  ticks (*live*). This power cut does not start the reactor's countdown.
- Pool drained, or the power turned off at the fuse box (s6): an alarm
  after 600 ticks (Purple Tentacle: "Hmm. There's no one here!"), 7,200 ticks more and the
  house blows up (s57). s6 stops at once when the dungeon's inner door is
  open.
- Envelope posted (s100): collected after 5,400 ticks, read by Mark Eteer
  after 10,800 (s101), his answer in the mailbox after 18,000 more.
- Police called (s36, s131): there in 18,600 ticks (s37).
- Switch in the meteor's room (r51 o143, s121): unless the police have
  the meteor, s118's two minutes to the end.
- The old batteries (o100, in the refrigerator) last 60 seconds of light
  (s145, `Var[126]`), and 0 as soon as the flashlight is in room 15, the
  attic with the wires (*live*: `side.py batteries`, "Looks like the
  batteries went dead."). The pool radio's (o134) are not counted.
- Water left running in the shower: the hamster and card key scenes, s139,
  s140, 36,000 ticks.

### The three endings, played

- **Meteor Police** (Dave, Bernard, Razor): called with the lab open, the
  officer pushes past Purple Tentacle and Dr. Fred and takes the meteor
  (`Var[18]` = 3). He drops a badge in the dungeon (r4 o193); Purple
  Tentacle runs from it (s154); the card key, the switch, "I did it!".
- **The Edsel** (same three): called with the inner door shut, the officer
  leaves ("Oh well, maybe next time.") and the badge stays. In the
  radiation suit (r30 o253; the game then has one actor, 8, and every
  object another kid holds is gone) the kid pulls the switch, takes the
  meteor (r51 o252, only after the switch), puts it in the trunk (r16
  o118), shuts it and uses the yellow key on the car: s125, "Wheeeee!".
- **The book** (Dave, Bernard, Wendy): the envelope from the safe,
  steamed open in the microwave over tap water, the manuscript
  typed again by Wendy, the address from the television (r17 o157, known only to the kid who
  watched, `ActorBit` 4), stamps off Ed's package. Mark Eteer sends a contract;
  it gets a kid past Purple Tentacle (s114), and given to the meteor it
  ends the game on a talk show (s113, s119).
- The switch or the contract starts s58, the farewell on the steps. With
  Dave dead (`Var[96]`) the scene has other words.
- The talk show has a second half if the police were ever called
  (`Var[56]` not 0): the officer walks on: "I don't care if you've
  reformed, you're still coming with me!" (s119; read, not played).

### Deaths (s56, `Var[76]`)

1 a jar of pool water boiled in the microwave and the door opened
("Oh no! Radioactive steam!", *live*); 2 the pool filled over a kid
("Glug! Glug! Glug! Glug!", *live*); 3 the remains given to Ed; 4 Green
Tentacle, for his own recording (tape 25), a contract that is not his or
the meteor's contract; 6 the plant, "YUM!!". Up to three tombstones by the
drive (r1 o29-o31).

- Death 6 cannot happen. r28 o232, the way down from the observatory,
  starts it when the plant is alive (`Var[30]` is 255 when developer has
  killed it: "The plant's gone. I'm stuck here!") and s48 is not running.
  A kid gets up there only past a plant that has drunk Pepsi, which is
  s48, and s48 never ends: it waits 360,000 ticks, for ever.
- The meteor's radiation reaches a kid without the suit within three
  columns: "YOWL!" and the house blows up (s123, s57).
- The red button at the bottom of the pool ("DO NOT PRESS UNDER ANY
  CIRCUMSTANCES!", r2 o275) blows the house up (*live*).

### Left over

- Scripts no script starts: s44 and s152 (s1, s2 and s3 are the
  interpreter's).
- the three lines a kid says when the
  microwave already holds something else (s54) are a stray character or two
  each (*live* for `<`: Razor, a hamster, a jar already inside).
- The lab's four buttons say only "Button N pushed." under a panel that
  asks for them "in proper order" (r30 o418-o421). Dr. Fred uses the
  same panel (s120, s121): twelve beeps and the clock (s118), and his
  buttons are never read either.
- Telescope position 0 (s17) shows something alive, once.
- The staircase in the library is out of order and has no script to mend
  it (r5 o318, o440).

## Checks behind the pages

How the pages' scenes, pictures and sounds were checked against the game.
The pages themselves say only what the reader is looking at.

### index.html

- The two pictures of play are VICE's own frames (PAL), and the porch is
  the frame that `test_rooms.js` rebuilds pixel by pixel.
- The quotations were read on the pages linked: the 1986 proposal and the
  magazines off the scans by eye, the interviews off the articles' text.
- "Staircase out of order." is r5 o318; the two tuna heads are Dr. Fred's
  in s58 and Dave's in s126.

### how-it-works.html

- The replayed night is the trace of the police win (`work/play/police.py`,
  seed 1): each person's room and place whenever a script or a door set
  them, and the camera's room, taken from the 133,092 traced instructions.
  The captions' minutes are the trace's own ticks at 60 to the second.
- The timers are "Timers" above; the European column is the same number
  of ticks at 50 to the second.
- The porch's scripts are r1 o28, o21 and o22 and the global scripts that
  they start, in words. The flashlight's window is flashlight_patch.
- The sizes are the resources' own, off the disk: 217,288 bytes in all
  (rooms 145,173, costumes 32,592, scripts 24,106, sounds 15,417) against
  a heap of 19,589.

### discoveries.html

- The microwave: "<" seen live for a hamster with the jar inside, "+" for
  the jar with the hamster inside (*live*, `work/play/side.py stray`), and
  "£" from the message code, which puts a character straight on the
  screen.
- The German release's scripts are the English ones instruction for
  instruction, but for script 44, which is gone, and one more credit
  ("Deutsche Übersetzung von Boris Schneider"). In the three microwave
  lines it has "I", "^" and `$18`.
- The plant: s48 waits 360,000 ticks and jumps back to the wait. The
  portraits' second pictures: a search of every script for the state of
  objects 150 and 151.
- The flashlight's batteries follow s145, played live in the attic.
- The telescope, the talk show, the keypad and the panel follow s17, s119,
  s97 with s38, and r30 o418-o421.

### solution.html

- The route is `work/play/police.txt` and `edsel.txt`; the talk show is
  `book.txt`. The four ending pictures are drawn from the rooms and the
  costumes the scripts put in them.

### levels.html, graphics.html, sound.html

- `test_rooms.js`, `test_costumes.js` and `test_music.js` beside the pages
  run the game's own decoder, limb drawing and sound code on the listing's
  memory and compare every byte.
- The frame on Graphics is one frame of the porch recorded in VICE and
  drawn again from the bytes the video chip read.
- `pages-browser.js` clicks through every scene in Chromium.
