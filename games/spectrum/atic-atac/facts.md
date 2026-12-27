# Atic Atac • evidence

## Memory and conventions

At $6000 the game moves SP to $5E00 and uses $5E00 upward for settings and state. X is byte three and Y byte four of a record at IX. Its first byte selects both a handler and an illustration. $8D61 copies $600D–$757C to $EA90–$FFFF. The first three slots are hero, projectile and sound. $EAA8 starts the other eight-byte records. $EE60 starts eight larger slots, 16 bytes each. $EEE0 starts scenery pairs. The table at $757D maps a room to its zero-ended list of pointers to those pairs in the template. Subtract $757D for the live address, adding eight if the first face belongs to another room. $7E90 jumps through $5CB0, a JP (HL) byte. No inline call arguments found.

## Input and sound census

| Ports | Sites and effect |
| --- | --- |
| $FE input | $7C36 and $7C66 read number rows. $938F reads action. $939C and $93B5 read cursor controls. $93D1 reads QWERT. $948E, $949B, $94A5 and $94AF implement pause. |
| $FD output | Each keyboard scan above first outputs its row selector on $FD. The purpose of these writes on external hardware is unknown. |
| $1F input | $93C9 complements Kempston bits to match the active-low keyboard convention. |
| $FE output | $80B1 clears border and sound. $A3AC and $A3B4 alternate speaker levels. $A47C plays the door noise with bits from ROM. |

## Text

$A1F3 takes an attribute byte then glyphs with bit seven on the final character. $A1D3 indexes eight-row glyphs from $BE4C for the menu. Space is $20, copyright $25, digits $30–$39 and capitals $41–$5A. $BFCC is the same digit region addressed from zero. $B03A is a separate scroll font, indexed by $B32A. $96AF marks a visited room with a patched bit instruction. $96C9 counts set bits across 19 bytes in groups of three.

## Castle and end conditions

Walk the zero-ended lists at the 150 pointers from $757D. Their 546 references select faces of 274 pairs. For each room, use the first side if it matches and otherwise the second, even if neither matches. Room 10's list at $7739 references $72BD, whose room bytes are 0 and 11. Omitting that reference removes a cyan decoration at the foot of the room.

For each character, start at room zero and follow types 1–3, 8–15, 24, 25, 36 and the class-specific type (16 knight, 23 wizard, 26 serf). Take the opposite face's room number. Each search reaches 0 through 148 including escape 142. Treat locks as accessible and allow trapdoors to open. This measures connectivity, not the existence of a single walk collecting everything. Room 149 has an empty list. The fall uses style 150, which has no list. $9774 fills each of eleven rings from its inner neighbour. $94DD holds eight triples of room ids. The final member alternates 124 and 43.

$961B compares the three type bytes, newest first, against $8C, $8D and $8E. $92F5 and $93E3 both drop the oldest slot before shifting the remaining two. $96C9 returns 1 plus twice the number of complete triples of visited rooms, modulo 100 on the display. 147–149 all give 99. The line starting at $9710 ends in $D4, which draws the capital T at $C0EC. The escape screen reads CONGRATULATIONT.

## Drawing and play

The jump table at $7EE6 dispatches by picture number. The shape directory at $A4BE starts at one, running to 161. Blank pictures are shared. The data following the twelfth row of picture 57 at $BA14 would extend the tip. $BB9E fits a 15-row shape but has no directory entry. Picture 84 at $C219 reads four bytes into the following one at $C23A. Both lengths come from the stored height.

The hero has 240 energy, three reserves and one projectile slot. On release from speed 32 the knight, wizard and serf coast 5, 0 and 16 pixels. Drag is 3, 32 and 1. Discard the fractional part each update. $8E78 charges energy on every fast player call while the low four pass bits are zero. $8C63 restores up to 64 and $8ED7 takes 32. $9924 advances a food pointer once per 512 passes. A replenishment requires a consumed item outside the current room.

A no-input run from play.sna reached $9443 three times, then $8C35 at 01:29 on the display and $7C29 to restart. The beeper alternates output bit 4 at $A3AC and $A3B4. Door movement reads ROM bytes $1000–$2011 and door sound reads $0000–$002F. The port uses predicates for the former and the 48 click bytes for the latter from ZEsarUX 13.0's 48.rom. Its hash is in port/game.js.

## Repeatable comparisons

Run `node games/spectrum/atic-atac/test_play.js` from the repository root. The test extracts the published JavaScript shared by the pages. It runs the Spectrum kit CPU on the committed listing, supplying the ROM data described above. Compare $4000–$5AFF, pass, first-paint, room limits, action, energy, inventory, clock, visit and object state at deterministic boundaries. The test supplies the values read by LD A,R and advances FRAMES externally. This isolates the rules from the browser scheduler.

Each of the three characters gets 480 fast updates plus a room pass every second update. The script compares the full menu, 150 room entries, first passes outside the terminal, all eight transforms of one door, 128 falling steps, all 64 triples including repeated pieces and spaces, 153 bit counts, 482 chicken changes, pickup, ejection, empty drops, success and failure. Separate browser-style frame runs exercise all three characters through pause, loss and restart. The live browser uses a generated sequence for R and an estimated time per object pass. The comparisons do not establish cycle accuracy or every interaction of the five residents.

After building, run `node games/spectrum/atic-atac/atic-browser.js _site` with the kit Chromium, or append `--chromium /usr/bin/chromium`. The browser test compares ink and paper against the captured menu and loading picture and exercises the pages at desktop and touch widths.

Further checks dispatch all five permanent residents in their own rooms from three starting conditions each, including contact and carried items. Each trial runs up to 28 updates. Three timed effects run through their clearing steps, including the meal counter underflow. The door test tries five variants of 17 face types, using the listing's own handler table. The key type and colour, character and door phase decide passage. Two controlled runs move out of room 0 with Q and E and stay in step for 22 updates after each crossing. Both reach the expected neighbour (25 and 7 respectively). For each class the connectivity check uses the original room lists.

$986A rotates the flags byte left three places and masks with six. Bits six and seven select one of four arrival vectors from $9883. The facing bit used by the artwork's reflection can differ even where the arrival vector is the same. Class passage pairs occur six times for the knight, five for the wizard and five for the serf. The red key and mummy share a room byte chosen at $98D2. The first two example seeds give rooms 23 and 19. The code does not tell us whether sharing the decoration between rooms 10 and 11 was intentional.

## Reading the castle map backwards

The comparison on Maps counts crossings, ignoring time, food, inventory and the cost of unlocking coloured doors. Breadth-first search begins again for each hero. The live room lists can contain timed replacements 32 through 35 for ordinary doors. Treat both phases as traversable. The landing face 27 of a trap is not an ascent. Exclude escape 142 and the unused 149. All other rooms can reach 0 and be reached from it by each character, so every offered pair is connected. Ties use list order. In 10 to 22 the wizard uses the bookcase directly. The knight visits 9 and 23. The serf passes 9, 8, 6, 5, 4, 3, 2, 24 and 23. Going via 11 through 21 instead costs twelve crossings. In the reverse direction from 101 to 33 the serf can go via 27, 26, 6, 8, 138, 35 and 34. The other two take twelve crossings.

test_play.js takes both drops from 33 to 3 and 3 to 101 through the original open-trap test at $91C5, stopping before the 128-frame loop and resuming at $9771. The shaft visuals are tested separately. These are controlled landings, not a walkthrough. The test also reads the three object rooms after each original start with the low clock byte set to 0 through 7. The teeth and middle columns each contain eight distinct places. The bow occurs four times apiece in 124 and 43. The eighth set puts the teeth in 23 and the middle in 16.

For the side-by-side vampire example, the test sets the knight at (44,104) or (132,104) and the vampire at (88,104) in room 109. It dispatches $EEA0 through $7E7E 28 times with the first slot empty and again with $8A and colour 70 there. At each step the full resident record matches, with X moving one pixel towards the knight without the cross and one away with it. No other actor runs. The colour comparison in Graphics uses the port's tint routine with blue paper as an optional contrast aid.

[Tim Child, How Knightmare Began](https://www.knightmare.com/backstage/history/part-1.html) names both Atic Atac and Dragontorc, the wellways he borrowed for the pilot, the David Rowe backdrops, the weather presenter technique and the blindfold. [CRASH 51](https://www.crashonline.org.uk/51/ultimate.htm) describes the family company and quotes Chris on testing with friends. [CRASH 2](https://www.crashonline.org.uk/02/atic.htm) lists three lives and recounts using dropped objects as landmarks.

## Five floors on a grid

Leave out stairs, trapdoors, passages and the ACG door, and the remaining doorways split the rooms into five groups, one per floor. Within a group each doorway's side fixes the neighbour's position, and the positions agree on a square grid 168 pixels apart. Room 102 is the exception: its four doors put it half a room off the grid, between the row holding 91 and 92 and the row holding 95 and 96. Trapdoors give the order of the floors, top to bottom: 117's, 127's, 0's, 86's, 48's. Four pairs of rooms take the same position: 44 and 119, 42 and 121, 25 and 38, 28 and 73. Room 113 is a staircase joining 112 on the entrance floor to 114 on the bottom floor, and is drawn with the latter. test_play.js checks the plans on Maps against every ordinary doorway.
