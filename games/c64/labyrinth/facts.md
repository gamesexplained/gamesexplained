# Labyrinth — established facts

This Bronze contribution describes the playable text opening. The graphical continuation has partial gate, corridor, Brick Hallway, and Alph and Ralph analyses plus captured room images; its source partition and annotations are incomplete. The opening listing is in `parts/opening/listing.json`; the partial gate listing and its checked approach/transition facts are in `parts/scene-01/`.

Live screenshots establish the slot menu, character-setup questions, verb/object commands, several city locations, and the transition to a graphical gate scene. Controlled input also demonstrates movement and entry through the gate into the first graphical corridor. The later forced-room images do not establish player reachability or puzzle solutions. See `features.md` for the distinction between documented and observed behavior.

The opening’s code, alphabet, hardware census, and literal string sweep are documented in `parts/opening/facts.md`. The opening ledger describes 48,261 of 48,261 tracked bytes (100%); this includes explicit provenance-only descriptions of 2,365 opaque retained bytes whose purpose is unknown.

## Error rate

An independent fixed-seed sample on 19 October 2026 checked 60 of the 1,303 line comments across the two analysed images (59 opening, one gate), finding two wrong details in the opening; both were corrected after original-code confirmation. A full audit remains recommended.

## Scope

The complete game stays Bronze: the gate, first corridor, Brick Hallway, Alph and Ralph, Wall of Hands, and Stone Corridor are partially analysed and 15 other graphical parts have no analysis, and Silver also needs complete coverage and feature verification across its parts. Shared resident ownership is unresolved, so the combined 16.6% ledger is provisional rather than whole-game progress.

## First corridor

The natural first-corridor image has a partial listing (1,113/48,021 bytes). Its eight captured opening columns select scene 3, The Brick Hallway, across four entry-position banks. Ordinary movement through column 8 loaded scene 3 with entry 35, placing the player at world X=2272/depth 6. The remaining approaches remain open; see `parts/scene-02/facts.md`.

## Published player name

The opening, gate, and first-corridor listings use `work/publish-anonymous.vsf`; the Brick Hallway uses an anonymized `work/play.vsf` copy. Each replaces the entered player name with ANON (or lowercase anon). Original emulator captures remain private. The opening’s named fields fall outside its published records; the gate and corridor listings change only cached name bytes, including the gate speech field. Code, route tables, and measured movement values are unchanged. The two setup screenshots containing the entered name were removed from publication.

## Brick Hallway arrival checks

Ordinary-input trials restored the natural scene-3 play capture at world X=2272/depth 6 before each case. Idle for 120 frames retained depth 6; up for 300 frames reached depth 24; down for 300 reached depth 0. X stayed 2272, current scene stayed 3, and pending scene stayed $FF. Positive execute checkpoint $3423 recorded 12/30/30 hits respectively; $4115 and loader $5098 recorded zero hits in every trial. These bounded observations do not establish the absence of another return route.

The arrival map cell at column 35 ($0623) is zero, translated through $073E to type zero with depth bound 24 at $41F0 and negative exit flag $FF at $4200. Classifier/bound-table bytes $4171-$420F match the first corridor’s retained copy. This is captured scene-3 data, not the first corridor’s map. The direction trials confirm the wall/foreground behavior at this arrival; other positions remain open.

An ordinary keyboard trial typed OPEN, Space, DOOR, Return from the same arrival. Prefixes reached OPEN and DOOR; dispatch fields $6691/$6692 became [37,45]. The wheel service $5D36 ran 52 times and command dispatcher $5F43 once. After another 120 frames, the screenshot showed “Nothing happens.” with OPEN DOOR selected. Current scene remained 3, pending scene $FF and player X=2272/depth 6. This response is established only at the arrival position, not at the visible doors. The original emulator state and normal speed were restored after both batches. Screenshots: `reference/brick-up.png`, `reference/brick-down.png`, `reference/brick-open-door.png`. Raw observations remain private in work/.

## Opening the neighboring Brick Hallway door

The ordinary approach to column 36 (X=2348/depth 24) lets OPEN DOOR change map cell 7 to 6 and refresh the visible door from closed to open, retaining scene 3. The same door has a verified traversal to column 12 within the Brick Hallway; a route back to the first corridor remains unverified. `parts/scene-03/facts.md` records the handler, mutation and original-code tests. The new part has 1,123/48,587 described bytes; seven provisional scopes total 56,118/335,949 (16.7%). Their retained resident ownership overlaps and is not whole-game completion.

`reference/opening-anonymous.png` is an emulator capture of the anonymized publication state, with ANON/anon as the entered name. The original screenshot is private in work/.

## A door within the Brick Hallway

Holding up through the opened column-36 door produced request 0 / entry 12 while current scene stayed 3. The resident path retained that room and placed the player at X=800/depth 6, column 12. The live journey and all 256 selector-source bytes are checked as described in `parts/scene-03/facts.md`. Other entry variants and reverse travel remain unverified.

## Door-shaped panel at column 12

At the checked doorway destination, map cell1 translates to type11. Ordinary OPEN DOOR replied “Nothing happens.” and ASK DOOR replied “There's no door here.” The ASK prerequisite accepts types2/3 in the captured negative map mode and bypasses the remaining handler on rejection. A 300-frame up approach retained scene3 and reached depth24 with positive movement hits and no exit/loader hits. The panel's artwork does not establish acceptance by these commands; other actions and return paths remain open. `parts/scene-03/facts.md` records the live observations and original-code comparison.

## Alph and Ralph opening conversation

Inside a controlled scene-four load with the female avatar, ordinary movement beside the left door followed by CALL ALPH made Alph visible. Three ASK ALPH commands produced the two-door warning, the request to open every Brick Hallway door, and the refusal to say more. The shared conversation index changed0→1→2→2 with progress3. Handler checkpoints, four live captures, 45 original-code decisions and three original reply parses support the bounded stepper. The shared opening conversation is checked for both speakers below; the connecting journey and door puzzle's solution remain open. See `parts/scene-04/facts.md`. Its partial listing adds1,883/48,705 described bytes; seven overlapping scopes total56,118/335,949 (16.7%), not whole-game completion.

The scene-four publication snapshot also replaces the entered name with ANON/anon. Its original forced reference captures remain private.

## Switching from Alph to Ralph

Inside the same controlled room, ordinary CALL RALPH and three ASK RALPH commands beside the right door produced the same three opening replies as Alph, with shared index0→1→2→2. A separate trial restored Alph's first answer, walked to the right door and called Ralph. The call preserved index1; ASK RALPH then gave reply2 and advanced to2. Positive call/ask checkpoints accompany the live captures. The page's switch is checked against both real ASK prerequisite branches and the CALL RALPH path with the query intercepted. Later dialogue and door outcomes remain open. See `parts/scene-04/facts.md` and `test_ralph.js`.

## Guards acknowledge a door count of fifteen

The initial Brick Hallway strip has15 door cells:3 open and12 closed. New-game initialization sets $0569 to3; the checked closed-door OPEN DOOR path increments it. A repeated command at the already-open neighboring door kept count4 and replied “It's already opened.” In the controlled scene-four opening conversation, ASK ALPH at count14 retained the refusal and unacknowledged state; count15 produced thanks and stored15 as the acknowledgement. Each trial restored the same refusal state before changing only the count. Live handler/store checkpoints and1536 original-code comparisons support the page's threshold example; a complete ordinary fifteen-door journey remains unverified. See `parts/scene-04/facts.md` and `test_guard_progress.js`.

## Closing a door reduces the count

At the naturally reached neighboring Brick Hallway door, ordinary CLOSE,CLOSE,OPEN,OPEN produced counts4→3→3→4→4 and map cells6→7→7→6→6. Each command dispatched; only the successful close and reopening mutated the map. Repeats displayed already-closed/opened replies. The new example is compared with65,536 original CLOSE decisions and20 complete classifier/mutation calls, including the page's exact state and sequence. The repeated cycle restores its starting count; other commands, room crossings and disk persistence remain open. See `parts/scene-03/facts.md` and `test_brick_close.js`.

## Alph's reply after the thanks

Three ordinary follow-up ASK ALPH commands after the controlled count15 thanks selected “Figure it out for yourself.” The count, acknowledgement, phase1 and index2 stayed unchanged. This is an in-room continuation of the controlled threshold test. The phase-one decision and two response texts are checked against the original code; the left-door cycle below establishes the local flag changes. The checked left-door continuation is described below. Later phases, other door outcomes and the complete ordinary door-opening journey remain open. See `parts/scene-04/facts.md` and `test_guard_after.js`.

## Opening the guard's door changes the answer

An ordinary approach to X99/depth24 from the controlled thanks state allowed OPEN DOOR to change the left door cell1→2 and the local byte$FF→0. ASK ALPH then gave the unsure reply. CLOSE DOOR restored cell1/byte$FF; another ASK restored “Figure it out for yourself.” Positive command/mutation hits establish the cycle, while the Brick Hallway count, acknowledgement, phase1 and index2 stayed unchanged. Original-code comparisons cover262,144 bounded left-door/depth/flag cases and the actual four-command page sequence. The left-door continuation below reaches The Wall of Hands for the captured selector. Other outcomes, higher phases, complete ordinary entry and persistence remain open. See `parts/scene-04/facts.md` and `test_guard_door.js`.

## The checked left-door continuation reaches The Wall of Hands

Ordinary up input from the controlled opened-left-door state at X99/depth24, selector1 and phase1 reached depth45 and displayed “How did she figure it out?” The successful callback sequence advanced phase1→2 and loaded scene5/entry1, then arrived at X84/depth6 among the Wall of Hands. Positive phase/loader checkpoints and a separate arrival capture establish this local route. Original-code comparisons cover the entry choice, phase advance, successful countdown and reaction text. Ordinary entry to the guards, other selector/door outcomes, complete later-phase routes and Wall of Hands mechanics beyond the checked ASK conversation remain open. See `parts/scene-04/facts.md` and `test_guard_entry.js`.

## The checked right-door route ends in a loss

Within the same controlled guard-room/count15/phase1/selector1 setup as the checked left-door route, ordinary movement and OPEN DOOR opened the right doorway (cell1→3). Up input reached column3/X224/depth42 and scene-04's$8EAE losing branch. The subsequent$8EC1 sequence displayed the falling and “we lied” messages, then the purple loss panel. Original-code tests cover entry initialization, all255 nonzero outcome bytes through the countdown and the three text expansions. The opposite left doorway in this setup leads to The Wall of Hands. Other selector setups and restarting after the loss remain open. See parts/scene-04/facts.md and test_guard_right.js.

## A stored random bit chooses the guard entry branches

Scene-04's$8F15 setup prefix generates$8F06 from the first of two random-generator results, masking the returned high byte to one bit. It changes a negative guard at$8F03 to0; with a nonnegative guard, it returns without regenerating the bits. A saved controlled room entry and two explicitly seed-poked comparisons confirm the stored values. In the checked entry rule, selector0 reverses the column1/column3 continuation/loss choices seen with selector1. The page compares all65,536 random states and all256 guard bytes with the original prefix. Complete ordinary return-visit reset behavior and full selector0 traversals remain open; parts/scene-04/facts.md records the exact scope.

The Wall of Hands is a sixth started scope: its automatic opening question, five-reply ASK cycle, and manicure sequence through the ninth-command departure to the Stone Corridor are checked in parts/scene-05/facts.md. The combined provisional scopes are56,118/335,949 (16.7%); the larger denominator includes this newly started part and retains overlapping resident ownership. Fifteen parts have no analysis.

The Stone Corridor has a seventh started listing scope,730/48,410 bytes described. Its arrival OPEN DOOR refusal, ordinary approach to column2, cell1→7 opening, and repeated-open reply are checked in parts/scene-06/facts.md. The denominator grows to include this part; shared ownership and seven retained uncounted stretches remain unresolved.

The same scene6 door also closes7→1, then refuses a repeated CLOSE. Ordinary up input from the restored opened state requests refresh0/entry30 and reaches X1952/depth6 in scene6. This local crossing retains the earlier controlled setup; other destinations and return traversal remain open. See parts/scene-06/facts.md and test_stone_close.js.

Continuing up through the scene6 arch at column30 requests refresh0/entry26 and reaches X1696/depth6, with a ladder visible to the left. The first door’s cell remains7 through this in-room refresh. A no-input control stays at the arch. The shared nonnegative placement prefix matches the corridor image and computes64*entry+32. A return to the first door and persistence across actual disk loads remain open. See parts/scene-06/facts.md and test_stone_arch.js.

The scene6 column25 ladder accepts the checked centred approach at X1633, then completes its climb without held movement input. Its actual exit requests scene5/entry1 and returns to the Wall of Hands at X84/depth6; the hands’ opening question appears again. Off-centre X1641/1637 approaches stopped at depth24 in the checked trials. See parts/scene-06/facts.md, parts/scene-05/facts.md and test_stone_ladder.js.

## Figures drawn as sprites

The player and a few other figures are sprites; the rest of each scene is the scenery picture.
The routine at `$26E4` builds the scale tables for a figure's depth (`build_costume_scale_tables`),
sorts the figures into drawing order, allocates their sprite buffers and draws them. Running each
scene's saved state on the kit's C64 model (`kit/c64/machine.js`, CIA 2 set to video bank 3 by
hand, joystick on port 1) for 240 frames with the stick left alone, sprites other than the
player's appeared in scenes 2, 5 (the player's raised-arm poses), 8, 9 (the Wise Man), 16, 18 and
21. Scenes 25 and 26 had no sprite pixels. In scene 4 the player's figure stayed 63–68 pixels tall
walking up and down; in scenes 8 and 9 it was 41 and 28 pixels tall. The recordings are on the
Graphics tab (`reference/lab-figures.js`, checked by `test_figures.js`).

## Checks behind the pages

How the pages' widgets, pictures and sounds were checked against the game, and which emulator showed what the pages describe. The pages themselves say only what the reader is looking at.

### discoveries.html

- The three outcomes are ports of `$9485`, `$9023` and `$906E`; `test_nickel.js` runs the game's own code at `$9023` and `$906E` for every value of `$0575` and every debt from 0 to 3, and `test_workflow.js` runs `$9485`.
- The pick-up and the hand-back were played in the emulator; the theater offer and the Wise Man were checked in the code only.
- Both orders, collecting the change first or complaining first, were played in the emulator and end with three quarters.
- Both doorways were walked through in the emulator with the bit at 1.

### how-it-works.html

- The lookup is a port of the engine's loop at `$5F63`, and `test_dispatch.js` checks it against that loop running on the kit's 6502 for every scene, every verb and every object the scene names, plus objects it does not.
- The block lookup is a port of `$4C01`, and `test_room.js` checks it against the routine itself on the kit's 6502: 574,720 screen cells across every scene, all equal.
- The step is state × 37 + 17, kept to 16 bits; `test_dispatch.js` checks the port against `$4210` for all 65,536 states.
- The first line starts from `$435B`, the state recorded at the moment an ordinary walk through the corridor's opening at column 8 reached the exit; its next number, `$BC38`, gave bank 1 and entry 35 of the Brick Hallway in the emulator.

### levels.html

- In an emulator test with the goblin forced into reach, “avocado” gave “Save it for when you REALLY need it.”, while “owl”, “jaggies”, and “plastics” gave only “Nothing happens.” Why those three differ is not known.

### music.html

- Stream 0 is a filter stream, but request 0 files it in voice slot 0, which expects a voice stream, and the simulator ends up running code at `$0000`.

### about.html

The About tab printed these notes from `features.md`, from "Checked gate approach" to the end.

#### Checked gate approach

Observed with ordinary joystick input: aligned up from the natural gate starts the scripted corridor entry; left and right approaches stop at depth 24. The classifier, depth threshold, sound/delay sequence and deferred scene request are traced and tested in `parts/scene-01/facts.md` and `test_gate.js`. Remaining graphical movement and puzzles are open.


The gate resource’s seven stored introduction messages and phase/countdown selection are traced and checked against original-code execution. The player-name insertion is tested. Ordinary presentation of the complete speech and its early-phase fire skip remain open.


Joystick-port-one fire is **live** as the producer of the introduction interruption latch: press/hold/release/re-press checked. Its phase-below-seven skip is traced and tested in isolation; full speech replay remains open.

#### First-corridor route evidence

- Confirmed live: ordinary movement along the corridor and into opening column 8 loads the Brick Hallway with entry 35, at X=2272/depth 6.
- Traced and original-code checked: eight opening columns, wall/opening approach bounds, four route banks, and the PRNG bank selector. Every stored opening selects the Brick Hallway.
- Open: the other seven complete walking approaches, other destination entry positions, reverse links and remaining corridor interactions.

#### Brick Hallway arrival behavior

- Live: up from the checked arrival reaches depth 24; down reaches depth 0. Both trials retain scene 3.
- Live: OPEN DOOR at X=2272/depth 6 displays “Nothing happens.” One command dispatch was observed.
- Live: approaching the neighboring door at X=2348/depth 24 and using OPEN DOOR changes it from closed to open. The room stays scene 3.
- Live: walking through that doorway reaches entry 12 / column 12 in the same Brick Hallway.
- Open: the alternate entry 44, other door positions, and the route back to the first corridor.

#### Column-12 panel

- Live: ASK DOOR says “There's no door here.” OPEN DOOR says “Nothing happens.” Up reaches depth24 while retaining scene3.
- Traced and original-code checked: cell1/type11 fails ASK's type2/3 prerequisite; failure bypasses the handler continuation.
- Open: other interactions at the panel and the route back.

#### Alph and Ralph controlled-room check

CALL ALPH beside the left door made Alph visible; three ASK ALPH commands gave the opening warning, the Brick Hallway door request, and the refusal to continue. Positive call/ask checkpoints accompany the live captures in `reference/alph-0-call.png` through `alph-3-ask.png`. The room was selected in memory, using the female avatar; ordinary entry, later progress and door outcomes remain open. Ralph's corresponding opening exchange and the shared index across a speaker switch are checked in the continuation below. `parts/scene-04/facts.md` gives the bounded original-code comparison.

#### Shared Alph and Ralph opening exchange

Ordinary CALL RALPH and three ASK RALPH commands beside the right door displayed the same three opening replies. Calling Ralph after Alph's first answer kept the shared index1; the next ASK RALPH gave the second reply and advanced it to2. Both trials started inside the forced scene-four reference. Positive handler hits, captured command IDs and the four images `ralph-0-call.png`, `ralph-1-ask.png`, `shared-0-call.png`, and `shared-1-ask.png` support these observations. The later puzzle remains open.

#### Opened-door response threshold

The captured Brick Hallway strip has15 door cells, three initially open, and the new-game counter starts at3. The checked first opening raises it to4; repeating OPEN DOOR at that opened door leaves4 unchanged. In a controlled scene-four comparison restoring the same refusal state, count14 retained Alph's refusal and count15 gave thanks for opening the doors. Positive ASK/acknowledgement-store checkpoints and an original-code comparison accompany the captures. The counter was set directly for this response comparison; the complete ordinary fifteen-door journey remains open.

#### Closing and reopening a Brick Hallway door

Ordinary CLOSE,CLOSE,OPEN,OPEN at the naturally opened column36 door changed counts4→3→3→4→4 and cells6→7→7→6→6. Successful actions had map-mutation hits; repeated commands had positive handler hits and already-closed/opened replies without another mutation. The page's cycle and CLOSE decision are checked against the original code. This establishes the checked door sequence, while other commands and complete persistence remain open.

##### Post-thanks conversation

Confirmed in a controlled room: after the count15 thanks, three ordinary ASK ALPH commands gave “Figure it out for yourself.” Phase1, index2 and the nonzero local flag were retained. Original-code comparisons check every phase-one index/flag pair and the two new texts. The ordinary left-door cycle below reaches the zero flag. The complete ordinary door route and later phases remain open. Evidence: `parts/scene-04/facts.md`, `test_guard_after.js`, and the two `guard-after-thanks` reference captures.

##### The guard door changes the answer

Confirmed within the controlled thanks room: walking up to depth24, opening the left door, asking Alph, closing it and asking again gives the unsure response then “Figure it out for yourself.” The local flag changes while the Brick Hallway count remains15. Original-code tests check the bounded left-door decision for all flag/depth bytes and the actual page sequence. The checked selector1 left-door continuation reaches The Wall of Hands, as recorded below. Other outcomes and higher phases remain open. Evidence: `parts/scene-04/facts.md`, `test_guard_door.js`, and five `guard-door` captures.

##### Left doorway continuation

Confirmed inside the controlled guard-room setup: ordinary up input through the opened left door with selector1 gives the entry reaction, advances guard phase1→2 and loads The Wall of Hands at entry1. Arrival at X84/depth6 is captured. The entry choice, phase advance, successful countdown and reaction text are compared with original code. Other door/selector outcomes, ordinary entry to the guards and Wall of Hands mechanics remain open. Evidence: `parts/scene-04/facts.md`, `test_guard_entry.js`, and the three `guard-entry` reference captures.

##### Right doorway in the controlled guard setup

Live-confirmed: ordinary movement and OPEN DOOR at the right doorway from the count15/phase1/selector1 setup reaches the falling message, “Ok, we lied. It wasn't endless,” and the loss panel. Original entry/countdown routines and all three text records are checked by test_guard_right.js. This complements the left-door Wall of Hands route within that setup. Other selector setups, the ordinary arrival from the Brick Hallway and post-loss restart remain open.

##### Guard doorway selector

Traced and live-checked in the controlled scene4 entry: a guarded setup prefix stores one bit from a random result at$8F06, then a second bit at$8F07. The guard changes$FF→0 and the bits stay fixed over240 idle frames while random state advances. Explicit seed0/seed7 comparisons give selectors0/1. Original-code tests sweep65,536 states and256 guard bytes. The second bit changes the later answer described below. Reset on ordinary return visits and complete selector0 door traversals remain open.

##### Later guard answer

Traced: the later ASK branch has three fixed replies followed by a capped castle/death answer, selected by equality of the two stored random bits. Live controlled phase4/index3 ASK ALPH trials with doorway selector1 show death for second0 and castle for second1. The marked speaker flag and answer pointers are checked against original code for32 valid combinations, with five original text expansions. The congratulations command is checked below. The controlled phase4 departure reaction is checked below; ordinary phase4 arrival remains open. Evidence: parts/scene-04/facts.md, test_guard_late.js and guard-later reference captures.

##### Congratulating a guard

Live-checked with Alph in controlled room trials: phase4 requires his fourth later ASK before congratulations selects the lying/truth reply and remembers speaker0. Before asking, he says he hasn't done anything yet. INSULT then CONGRATULATE gives fickle and clears the insult flag. Earlier phase1 gives Don't mention it. Original-code comparisons cover both accepted speaker prerequisites and byte boundaries; live Ralph congratulations, ordinary phase4 arrival and the ordinary phase4 departure route remain open. Evidence: parts/scene-04/facts.md, test_guard_congratulate.js and guard-congratulate reference captures.

##### Reaction after congratulating Alph

Live-checked: ordinary left-door movement inside the controlled phase4 snapshots gives the generic reaction when no guard is selected. After congratulating Alph, the other speaker gives the lying/truth accusation according to the second bit. All three queue at depth42 and complete before phase advancement. These snapshots retain40/44 thresholds from earlier setup; the original setup prefix writes54/64 when entry phase is at least2. The reaction gates, output selection and setup prefix are compared with original code. Ordinary phase4 arrival, remembered-Ralph live departure and other complete destinations remain open. The three controlled left-door loads are checked below. Evidence: parts/scene-04/facts.md, test_guard_reaction.js and guard-reaction captures.

##### Later left-door destination

Live-confirmed from the three controlled phase4 reaction snapshots: unselected, Alph-lying and Alph-truth departures all request scene5/entry1 and arrive at the Wall of Hands at X84/depth6. Phase4 is retained by the capped increment. The resident request hand-off is compared with original code; the three real completed loads establish the destination. Ordinary phase4 arrival in the guard room, other full traversals and Wall of Hands mechanics remain open. Evidence: parts/scene-04/facts.md, test_guard_load.js and guard-later-arrival.png.

##### Wall of Hands: interaction checklist

At the checked scene5/entry1 arrival, the live word wheels offer ASK and MANICURE, and the WALL object. ASK WALL and its automatic first question are checked below. The first MANICURE WALL comparison is checked below. Its stages after the ninth command, the command gate’s producer, other hand movement, exits and destinations remain open; the ninth-command Stone Corridor route is checked below. The steady snapshot remains scene5/X84/depth6 after120 idle frames; this follows the controlled phase4 guard departure. The arrival image and the available words establish the starting state, not the complete room's mechanics.

##### The hands’ conversation

Live-confirmed: the room automatically asks the first of five questions, then five isolated ASK WALL commands cycle through the remaining replies and back to the opening. The original ASK handler, rejection gate, automatic prefix and all reply text are compared with the page. The part has its own snapshot/listing. MANICURE WALL stages after the ninth command, the gate’s producer, other movement and exits remain open; the ninth-command route is checked below. Evidence: parts/scene-05/facts.md, test_wall_ask.js and wall-ask captures.

##### First MANICURE WALL

Live-checked missing shears at the unchanged arrival, explicitly added usable shears, and explicitly added shears with a negative damage flag. Replies are no tools, A manicure? How nice of you!, and Your shears were damaged. Only the accepted first command advances the counter0→1; both item-present trials retain item0. Original-code comparisons retain the real gate and inventory reader. Ordinary shears acquisition/damage and counter stages after the ninth command remain open. Evidence: parts/scene-05/facts.md, test_wall_manicure.js and wall-manicure captures.


##### Seven MANICURE WALL replies

Live-confirmed in one controlled item-present session: seven ordinary commands advance counts0–7 and select the seven documented replies, ending with the green-liquid question. All retain the supplied shears unit. The original-code comparison covers initial counts0–6, gate/item/damage refusals, all byte values in the bounded selection prefix, and seven original text parses. The eighth-count path and ninth-command local departure are checked below; other room progression remains open. Evidence: parts/scene-05/facts.md, test_wall_manicure_sequence.js and wall-manicure-2..7 captures.


##### Eighth MANICURE WALL: one hour later

Live-confirmed from the saved seventh-command sequence: the eighth command advances count7→8 and displays One hour later... . Hours12 become11 while minutes51 and the supplied shears unit remain unchanged at the decrement. The room is visible again after the event with counter8. A separate explicit zero-hour control just before the decrement reaches the time-expired panel. Ordinary acquisition and restart persistence remain open. The ninth-command departure is checked below. Evidence: parts/scene-05/facts.md, test_wall_eighth.js and the hour/return/expired captures.


##### Ninth manicure: release into the Stone Corridor

Live-confirmed from the saved eighth-command return: the ninth ordinary command repeats the first reply, advances count8→9 and sets movement state12. No further input is needed for the captured descent and scene6/entry7 request. The actual loader reaches X480/depth6 in the Stone Corridor. The command retains the supplied shears unit. This is a local route with controlled item supply and the earlier controlled guard-room setup; ordinary acquisition, other hand interactions, and Stone Corridor gameplay beyond the checked first door remain open. Evidence: parts/scene-05/facts.md, test_wall_release.js and the ninth-command/Stone Corridor arrival captures.


##### Stone Corridor: arrival checklist

Live arrival from the ninth-manicure route is scene6/entry7, X480/depth6. The screenshot shows a closed door to the left and an archway to the right. The captured resident word wheels offer OPEN, CLOSE, ASK, and DOOR among their general entries; availability alone does not establish a useful local action. Confirmed: arrival and nearby OPEN DOOR, followed by its already-open response. The first-door crossing is checked below. Open: other door/archway traversals, NPC encounters, items, and other routes. The shears and prior controlled setup remain part of this local route’s provenance.


##### Stone Corridor: first door

Confirmed: OPEN DOOR at X480/depth6 gives Nothing happens. Ordinary movement stops at X147/depth6, column2, where OPEN changes cell1→7 and the door visibly opens. Repeating OPEN gives It’s already opened. The original query and mutation run in the comparison. The first door’s CLOSE and local crossing are checked below. The separate column24 check and persistence remain open. Evidence: parts/scene-06/facts.md, test_stone_door.js and stone-door captures.


##### Stone Corridor: close and cross the first door

Live-confirmed from the opened X147/depth6 state: CLOSE changes cell7→1 and visibly shuts the door. Repeating CLOSE gives It's already closed. A separate continuation restores the opened state and uses up input, reaching X159/depth40 before requesting refresh0/entry30. The completed arrival is X1952/depth6 in scene6, beside an arch and bars. This route retains the earlier controlled setup and stored selector96. Other doors, return traversal, entry initialization and save/reload persistence remain open. Evidence: parts/scene-06/facts.md, test_stone_close.js and stone-door-closed/already-closed/crossed captures.


##### Stone Corridor: through the archway

Live-confirmed: up input at the reached column30 archway leads through depth70 to refresh0/entry26 and arrival X1696/depth6 in scene6, with a ladder visible on the left. A300-frame no-input control stays at the arch. The first opened cell remains7 across this in-room refresh. The original exit and nonnegative placement prefix agree with the page’s recorded route and reused placement calculation. A return to the first door and save/disk-load persistence remain open. The ladder is checked below. Evidence: parts/scene-06/facts.md, test_stone_arch.js and stone-arch-threshold/arrival captures.


##### Stone Corridor: climb the ladder

Live-confirmed: ordinary movement aligns at X1633 in column25, then up input starts a ladder climb at depth24. Releasing input at the accepted branch still completes it. The actual exit requests5/1 and loads the Wall of Hands at X84/depth6, where the opening question reappears and the manicure counter is0. Off-centre X1641 and1637 trials remain at depth24 after600 up frames. The original alignment gate accepts offsets28–35 inclusive within this ladder column; its state dispatcher, climb completion and actual exit are checked. Ordinary acquisition, a complete return to the first door, and save/restart persistence remain open. Evidence: parts/scene-06/facts.md, parts/scene-05/facts.md, test_stone_ladder.js and ladder captures.
