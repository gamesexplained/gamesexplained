# Bongo on the C16

Addresses refer to the PAL 16 KB image at $1018 in orientation.md. The listing shows the initial values. Many labels inside instructions name what a later store puts there. Figures below come from the code except where marked live.

## The program in memory

| Address | Use | Evidence |
|---|---|---|
| $1001–$3FFF | BASIC and machine code, one load | SYS 4109, $100D and media.json |
| $0228, $0332, $0382 | Second voice, alternate credit, object interpreter | $10D4 copies overlapping runs downwards before drawing. $04F8–$04F9 are two extra bytes. |
| $0560, $0660 | Reversal and transparency tables in play | $2898 builds both after $2A2C has restored the banner's backing store. |
| $0760–$0771 | Movement and background pointers | $36EF, $37D3, $1E5D |
| $0800, $0C00 | TED attributes and codes | $10AF, $2AAC. The last visible code is at $0FE7. |
| $0FE8, $0FEC | Letter columns and destination rows | $049D, $36A3 |
| $0FF6, $0FF9 | Coarse columns and rows, pursuers first, mouse last | $3A34, $37D3 |
| $1000, $103C, $1078, $10B4 | Previous codes and colours, new codes and colours, 60 bytes each | $1E5D and $329E reuse the startup area. |
| $10F0, $10F1 | Lives of players I and II | $3324, $3B3A |
| $115E, $1176 | Scores as six display codes from $34 for zero | $3BD1, $3BDF |
| $1491, $1981 | 158 tiles and 23 poses | $1B4F, $1CE5 |
| $1D31–$1E5C | Six pictures | $049D |
| $2000 | Character patterns in play | $1ABF takes a code times eight from here. $2AAC sets the character register during the interrupt. |
| $2308–$230D | Two levels, two counts of cleared boards, two remembered score digits | $3324, $3B15, $3B88, $3BA1 |
| $2430–$262F | Inverted ROM letters from $D400–$D5FF for the menu | $2B41. The playing figures reuse this area. |
| $280F, $3ACD | Interrupt entry and foreground loop | $1035 and $3AC7 |

The ledger covers 12,287 loaded bytes, 640 relocated bytes below BASIC and the first saved tile at $1000. Copies count at their destinations too. The 184 bytes moved to $0BE9 straddle the display and change as the screen is cleared. The original is in the listing at $2663. ROM calls use the machine's KERNAL. No inline arguments after JSR are needed for these routines.

## Controls and pictures

$2B6C reads the left and right cursor keys. $2DB2 dispatches the selected column. Return advances a picture, erases one or plays. Play Opt uses stick up and down, then fire. The four settings at $2194 wrap to the values at $219C when they reach $2198. Players 1–2, level 0–4, men 4–9, screen 0–5. $3324 starts from the option screen number, which is separate from the picture being edited.

$2EAC selects a slot with F1, reversing on the shift flag. $2FEC moves it. Fire and left or right select kinds 1–11. Fire with up or down resizes within the limits at $0BEB,X and $2182,X. Space deletes a normal slot. $2E7E clears 42 bytes. Each pair packs a repeat value above a four-bit kind and a floor above a six-bit column. $0382 adds one to the screen origin. $1188 gives rows 4, 9, 14 and 19. $1324 holds scripts separated by $FF. Loop end $041C repeats while the counter is nonzero, giving one more pass than the high nibble. $0441 clips columns and rows and protects existing objects. $049D remembers the last four pairs for travel.

Live, Space left the credits, M turned off the menu music, and Return on Next Pic, Erase Pic and Play Game gave the corresponding screens. At the start of board 0, 22 passes after the first $3ACD, repeat four passes with port 1 left, port 2 left and no input. Only port 2 changed $381A from $FF to $FB and the column from 36 to 35. $2C9C stores fire as $80. Help (also F7 in plus4emu) stopped at $3B0A with matrix value 3. Release left the loop waiting at $40. Space resumed. Run/Stop ($3F) selected banner 3.

## Timing, movement and contact

Live, 100 frames gave 100 raster entries at $280F. $2AAC runs the sound routine then services $2AE2. $3E47 waits for this flag to clear. On the board 0 opening the loop entries 21 and 22 came three frames apart. $3B5F spends a unit per 15 eligible passes. $3A34 refills time to 120. The divider is separate. $29B6 draws in units of four. $311B records contacts in two columns of three cells, character codes at least $87. The same test counts time values at least 200, including the wrap to 255. The slide state skips both tests. $37D3 then turns the mouse and sends it down until row 29 ends the turn.

$34CA reads twenty background cells, with support tests at offsets 9 and 14. $3528 dispatches normal movement, a slide, a diagonal throw, a fall or a vertical launch. $35DC checks for rung $0B. $3635 tests fire on the two door centres, launchers and travel letters. At $36A3 B goes to O, O to N, N to G, and G to the high O. An O with the mouse at row 5 selects B. Live, fire from the settled start on picture 0 took the mouse from (36,5) to (33,23) at $36B9, the B destination, with time down from 119 to 113. The four pairs here are 0C E1, 0D 51, 0E 0F and 0F 60. $36DF toggles the belt on entering a switch, and down with fire can drop through it. $3728 adds two for a running belt. $3734 checks for fire above $19.

Outside rows 5–24 the pursuer gets no direction. Within that range $3928 aims horizontally on the same floor. Otherwise $3963 scans two lines of the screen for ladders and springs to the left and right of the centre. A direct route takes precedence. A tie uses the side from $1218 or $1219 via $1217. $39F3 falls back to horizontal pursuit. $3749 also checks the next step. $3A1B follows nested dynamic characters without a depth check. A cycle here is a hypothesis about the reported freeze. There is no observed link to that report.

$3B15 indexes three adjacent tables. Live, setting each legal level in turn at $2308 and running to the next $3ACD gave the following. Steps are eighths of a character before forced moves.

| Level | First slot drawn | Step 0 | Step 1 | Mouse |
|---|---|---|---|---|
| 0 | 1 | 2 | 2 | 4 |
| 1 | 1 | 2 | 4 | 4 |
| 2 | 0 | 2 | 2 | 4 |
| 3 | 0 | 2 | 4 | 4 |
| 4 | 0 | 4 | 4 | 4 |

$3B6C advances the picture after five diamonds. The sixth completion raises the level if below five. Live, forcing picture and completion count to 5 and level to 4 before a clear gave picture 0 and level 5. Its three reads cross into the next tables, giving first slot 2, steps 2 and 94. The menu cannot select this row. Behaviour over a naturally completed circuit remains open.

## Graphics and sound

$1A96 builds banks of 60 characters at codes $87 and $C3. $339F puts each rectangle in column order. $1CE5 reads the pose in three columns of four tiles. $1B74 can reflect its pairs of bits via $0560. The merger preserves scenery behind zero pairs. The shifted shape fits four columns by five rows. $308D accounts for pairwise overlap and $3177 repairs old edges and stamps the new codes. $1BE2 changes scenery, $28DE the waves and $29F4 the byline.

$33CC selects the movement sounds at $1C7E or the sequencer. A tick comes every sixth call. $3403 chooses pairs of 64-tick patterns from $122F and $1243. The phrase index wraps after 19. $3445 reads packed notes at $1F2C and $0228. The low five bits index $1EF4 and $1F10. The duration of the first voice also depends on the opcode at $3466. $3DAC gives short cues the same machinery. $3E4D sustains the second voice during a fall.

## Live scoring and loss tests

These tests stop plus4emu at the named instruction and set up the condition in RAM. They test the response to the condition. They do not establish a route through the game.

- On successive entries to $3D29 set just $3D73 to one. At $3B6C the score totals were 100, 300, 600, 1,000 and 1,500. The starting diamond columns were 20, 6, 31, 17 and 3. $3D9B subtracts 14 modulo 39, $27FC cycles rows 5, 10, 15 and 20 via $3BFA. The position depends on earlier collections.
- Setting $3D2D instead gave five hundreds and $3E8E brought the next pass to 2,500. $34CA requires the current letter and colour $EF. The letter and diamond tests are independent. At $3BA1 changing $115F from $34 to $35 raised $10F0 from 4 to 5.
- At $3B6C set $3B6D to 5. Clock values 0, 1 and 120 produced 16, 17 and 136 visits to $3E19 and scores 800, 850 and 6,800 at $3AC7. The control breakpoint at $280F counted 773 interrupts in each run. $3DC7 stops paying at $F0 and $3E2D waits for fire or the cue to end. The bonus image uses the forced 120 case.
- Start with one life via $2196 and set $29B7 and $3B60 to zero. At the next loop the clock read $FF. One pass later $311B was set. At $3B3A Bongo's row was 29. At $3A9A the banner index was 3 for one player and 2 with $2194 set to two. The two codes in cheats.md were also checked against unmodified play.
- From the title hold Left for eight frames, release for 27 and hold Return. $3EFF accepted selection four, $3F3A changed $3F7B from $FF to $F6 and $3F48 read the E in TAPE. At $3F4B the code breaks off. The processor jammed at $4008. All 181 file bytes from $3F4B to $3FFF are $FF or one bit away. Their cause and the original file routines are unknown.

## The listing's error rate

Seed 20261212 drew 60 of 470 written comments for an independent gpt-6.3-astra check. Five details were wrong, an estimated 8.3% before corrections (95% Wilson interval 3.6–18.1%). The minimum established was 5 of 470, or 1.1%. The checker may have missed errors. All five were corrected, along with the other banner descriptions. The large masks use Arabic numerals, Space bypasses the edit reload, pursuit has row limits and the descending letter reaches offset 18. This was a sample. The full listing still needs an audit.

## Page comparisons

- For the frame, start as in orientation.md and release fire at the first $3ACD. After 48 frames use left and fire for 39 frames, right for 28, then release for eight. Take the screenshot at the ninth following $280F and the RAM at the tenth. The server draws ahead. The comparison at (32, 47) in the PAL capture found zero different pixels in 320 by 200. The page uses the screen planes, TED registers and changed patterns for visible codes. $FF07 reads $98. Bits 3–7 of $FF13 ($25) give $2000 in 256-character mode. The browser overlays the six tests at offsets 6–8 and 11–13 in the 20-cell column order.
- With $2197 from 0 to 5, stop each rebuild at $2D5F. All 9,600 codes and attributes in rows 4–23 matched the page running $2CBA and $049D. The committed test checks a digest per picture and compares each of 150 partial drawings with calls to $0382.
- All 23 poses in both directions matched the first actor drawn by $1A96 on blank cells. The four animation sequences matched $35FC through eight phases each. The figures and scenery viewer uses one pass every three frames and one wave update every five frames for illustration. Actual timing depends on $2AE2 and the divider at $2AF4.
- All 29 column choices on the pursuit slider gave the expected decision for each of two preferences. Actor row 14 gives route samples on screen rows 11 and 13, with an upper rung at columns 2 and 30. The bonus calculation matched $3DC7 and its decimal carries on all 121 inputs with drawing and the final wait omitted.
- Start a sound log at the first $33CC after Space. For 480 PAL frames the same 654 register and value pairs appeared in order in plus4emu and the player's log after its initial volume write. Writes use the frame boundary on the page. The title covers 7,680 interrupts. The movement examples request simultaneous steps every third frame. The test renders all 11 selections through TEDSound and checks for a signal of both signs.
- For each of the six pictures the routine test calls $36A3 with the five combinations of letter and height. All 30 trips gave the destination from the loaded picture or the top corner, and reduced the clock from 119 to 113.
- The score panel carries BONGO KINGSOFT. The five entries at $2168 are $59 $5A $5B $5C $5A. At $3D56 the letter index wraps at five. The German inlay lists 1,000 points, F1 or fire for one player, F3 for two and port 1. See the sources in features.md.
- The shared entries in the first two twelve-byte lists at $1981 are 0, 4, 5, 6, 8, 9 and 10. In the captured frame code 175 starts the mouse at column 16 and row 4. The floor at row 8 retains its codes. In column order the two support cells are at columns 17 and 18 on that row.
- The browser checks at widths 1280 and 390 counted all twenty outlines and six centres against the unmarked screen. They checked the designer link, picture controls, targets, payout, chase, two ways to step the walk, reflections and signs. All eleven Web Audio buffers had samples above 0.03 and below −0.03. This tests a signal, without judging the sound by ear.
