# Robin of the Wood — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

**Bronze** on 10 December 2026: the game boots to play, `orientation.md`
says how to get there from the contributor's own tape image, `features.md`
lists what the documentation says with a status per row, coverage was
51.2 % (5,088 of 9,933 tracked bytes, and 52.1 % of 11,467 after the fifth
pass) and `symbols.json` and `listing.json` are committed for what the run decoded.

On 18 December 2026 coverage reached 100 % (`For Silver`, below), and the
tier stays Bronze for three reasons that a later pass has to settle: the
media list, whose `.t64` the kit has no reader for; the listing sample that
`60-verify` asks for, which no model has taken; and the model itself, which
is recorded as `unknown`, so a maintainer has to sample the listing on a
proven model before the game can be called Silver (`kit/CHECKING.md`).

The hand-over was found after the Bronze commit and is part of the same
run: `work/entry.vsf` is the game stopped before its first instruction,
and `listing.json` was built again with it as `--entry` (`Open work`,
first item). `game.json` then excluded `$080B`-`$08A0`, the release's own
loading stages, which took the ledger to 4,234 bytes and the figure to
5.9 %, and listing the music's note tables as authored data took it to 5.0 %
with 5,064 bytes tracked (`Open work`, third item).

The map and the picture library were found in the follow-up session and
are named in `symbols.json`: the map's 20 row pointers, the 41-picture
table, the 85-block picture table with the first kilobyte of its blocks,
and the creature table with its records. That took the ledger to 6,860
bytes, 2,047 of them explained, and the figure to 29.8 % (`Open work`,
third item).

The attack and the death test were read and named on 11 December 2026:
nineteen routines and tables given labels and comments, which disassembled
stretches the ledger had not counted and took it to 8,761 bytes, 3,058 of
them explained, and the figure to 34.9 %. Naming the creature walk, the
soldiers' shots and the corpse in the same session, and typing the two
short runs the disassembly had left between code blocks, took it on to
9,165 bytes, 3,425 explained and 37.4 %. A third pass named the swing's
starter, the harm test, the cell read under his feet, the arrow count, the
entry to play and the creature picture fetch, which brought it to 4,138
explained and 45.2 %. A fourth pass named the shot's start, typed the eight
96-byte blocks the table at `$69ED` names, and closed the last two bare
code blocks, `$A083` (the music's note set-up) and `$B897` (which turned
out not to be an entry at all): 5,088 explained, 51.2 %. A fifth pass read
the object that walks Robin's map row — the position table at `$1B44`, the
step at `$BBD0`, the XOR painter at `$BCA8`/`$BD23`/`$BD09` and its own
hurt test at `$BB98` — and found the second way a life's energy goes down:
5,980 explained, 52.1 %.

A sixth pass read the music: the frequency table at `$A19B`/`$A1E8`, 77
semitones with the player entering twelve in, the 21 ten-byte records at
`$A235` and the 21 note tables from `$A307` to `$A62A`, each of them
typed, named and described, and the two routines that play them, so the
`coverage.extra` entry the tables needed is gone. 7,254 explained,
62.9 % (11,525 tracked).

A seventh pass took the emulator's executed-address map: a session that
booted, started a game, crossed four screen edges and fought recorded
6,678 bytes executed in 134 runs, and disassembling from every run found
the game's real code — 12,779 bytes where the ledger had counted 4,100,
with 8,679 of them never typed before. The ledger's denominator doubled,
so the figure fell: 8,043 explained of 22,301 tracked, 36.1 %, code
35.4 %, data 37.7 %. Two planes the game draws rather than loads, the
bitmap at `$2000`-`$3F3F` and the colour matrix at `$0400`-`$07E7`, are
now excluded with the measurement behind each (7,108 of the bitmap's
8,000 bytes differ between the hand-over snapshot and play, and all 1,000
of the matrix), which is what kept the denominator from claiming the
screen. The stretch at `$A6BA`-`$B0AA` is read and named: the status
panel's copy, the screen wipe, the line and pixel plotters, the keyboard
scan and the menu loop that starts a game.

An eighth pass read the display: `play_game` at `$8E54` turned out to be the
whole game and not the screen change the notes had called it, `draw_screen`
at `$918F` the picture's draw, `$8FC7` the block under it, and `$8F47` the
pause key - which the later documentation pass found to be RETURN, not the
3 the notes had said. Two claims in `facts.md` were corrected in place:
`$8FC0` is not a routine, and the store checkpoint over the bitmap had
caught `$918F`'s clear loop rather than a block being drawn. A ninth pass read
what lies in the wood: two tables of spots (`$1CDB` 48 small things, `$1CA8`
32 big ones) drawn by `$C357` and `$C565`, collected by `$C40F` and `$C5FB`,
and put back elsewhere by `$C32B`/`$C306`/`$C533`/`$C54C`, plus the carried
list's panel (`$CA7B`, `$CB51`). With the creature spawn, its two row shifts
and the creature records, that took the figure to 46.2 %: 10,299 of 22,301
bytes, code 52.5 %, data 37.7 %.

A longplay's ground truths, reported by the contributor on 15 December
2026, were recorded and checked against the code in the same session: a run
that reached the ending dealt only with the Ent and the Bishop, met the
hermit walking and the Witch never, and entered the castle only to hand the
three arrows over. The recording is tool-assisted - its description says
so - so the route is chosen: the notes take from it what the game allows
and nothing about what a player meets, which is said in `facts.md`'s
header and repeated wherever a fact rests on it. Reading for them named eight routines and tables -
`place_characters` `$B48D`, the two steps `$B561`/`$B667`, the two draws
`$B4E4`/`$B704`, the mirror `$B622` and the picture tables `$69BD`/`$69E5`
- settled the walkers' picture geometry at 3 bytes a row, put the winning
cell's room in the captures, and found the ending's screen to be the
game-over panel with its first row changed. Coverage is 51.3 % (11,468 of
22,337), the listing 176 comments. `facts.md`, "What a complete run met",
"The second walker, and the characters" and "The three weapons, and the
shop that sells them"; `agent-history.md` has the session.

The Witch followed in the same session and is settled from end to end:
`arm_witch_screen` `$C03B` chooses one of six screens from `$C003` and
re-rolls after every visit, `$9319` arms `$DD` on the screen draw, and
`take_flowers` `$CC0D` turns the count into a tier at `$C0B3`. Twelve
routines and tables were named for it (`witch_scene`, `take_flowers`,
`arm_witch_screen`, the six records, the eight words, the five tier
bodies, the blank and the random warp), and every tier was measured in the
emulator once per count (`work/witch_tiers.py`, `work/witch_screens.py`).

The `$D8xx` cluster followed: it is not a second code path but the same
1,512 bytes twice, and the copy cannot run - nothing calls it and the CPU
cannot fetch it, since it sits in the RAM under the I/O area and `$01`
stays at `$15` (`facts.md`, "The `$D8xx` cluster is the loaded image
twice"). One question fell out of it that was not on the list, the flag at
`$8CFE`, and it is settled too: it is the operand byte of the `LDA #$01`
at `$8CFD`, so the `BEQ` beside it is a switch for the frame of play,
`play_tick` at `$985F`, and it is 0 for as long as a screen is drawn.

The last warp question took a second instrument and a correction in
`facts.md`. The empty-handed road reaches `witch_tier_random` and the random
warp, which `work/witch_tiers.py` had already measured; `$9FC0` is not a
call target at all but the operand of an `LDA #$60` inside the lost-life
routine, which is now `lose_life` `$9F8E`. `work/lose_life.py` poked the
energy empty twice and watched the lives go 2, 1, 0 while the screen and
Robin's corner stayed put, which says what a lost life does. Chasing it
turned up an error in `facts.md` too: the byte at `$C1B0` is a one-byte
instruction of its own, not the high half of the blank's `JSR`. The three
tier bodies that patch it were typed as data and are code now.
Coverage is 53.0 % (11,903 of 22,466), code 64.0 %.

The game's own documentation arrived on 15 December 2026 - one page of
instructions the contributor downloaded from Lemon64, its text uncredited
there - and it changed names rather than code. The white-clad walker the
notes have called the Druid is the documentation's ancient hermit, who
"can cure thee of all ails" and "will allow no weapons near his home"; the
Bishop is the Bishop of Peterborough; the Ent keeps the sword, the bow and
three charmed arrows for three bags of gold each, the gold being the
tithes the Bishop stole; and the win is the tournament at Nottingham
castle, whose prize is the Sheriff's silver arrow, the Saxon Shaft of
Power, with Prince John as Regent. `facts.md`, "What the documentation
says", has the claims and where each stands. It also caught a control the
notes had wrong: the pause key `$8F47` reads is RETURN, not 3, and `$8F17`
reads CTRL, which ends the game - both tested live in
`work/pause_keys.py`, and the C64-Wiki claim behind them now confirmed.

A tenth pass named the data every screen is built from: the 41 picture
lists at `$E000`-`$E9BC`, the 16 wood row lists at `$EB28`-`$F04D` with
the 20-word table at `$126C` (`wood_row_table`) that indexes them, and all
82 picture blocks from `$4466` to `$682C`, each with its own header, its
rows and its colours, described block by block. Three things had kept it
out of the ledger: a comment reaches 1,024 bytes from its symbol, so
`$4466`'s one comment could not cover 8,135 bytes of blocks; the table at
`$1294` reads as junk from the hand-over snapshot, because it is filled in
only once play starts; and the row lists are only reached by a map row
below 16, since `$9222` sends rows 16 to 19 around them. The map itself
followed: its 20 row pointers and its 320 bytes got a label and a comment
a row. Coverage is now 69.2 %: 24,174 of 34,949 bytes explained, code
8,254 of 12,885 (64.1 %) and data 15,920 of 22,064 (72.2 %), and the data
the listing cannot count is down to 48 stretches and 10,964 bytes.
`facts.md`, "The map, and how a screen is drawn", has the formats and the
arithmetic that makes the block lengths certain.

An eleventh pass named the picture banks the figures are drawn from, the
three stretches `coverage.py` had left as the largest data outside the
ledger. Robin's walk pictures are 23 blocks of 96 bytes at `$79E5`-`$7EC4`
and `$8009`-`$83C8`, named by a 35-word bank at `$799F` whose index is
`$97EF[$93] + $92`. The attack's 13 pictures of 128 bytes and its 13 frame
scripts tile `$841D`-`$8C7C` with no gap at all: 13 x 128 + 480 = 2,144 =
`$8C7D` - `$841D`, and each script's length was taken by running the
unpacker at `$9B47` over it. Beside them sit the 16 creature pictures of
104 bytes (`$69FD`-`$707C`), the walker's 8 of 96 (`$707D`-`$737C`) and
five 128-byte bitmap frames (`$75C7`-`$7846`), every one of them behind a
word table. Two code fragments in the same stretch came out of it too: a
fill loop nothing calls, and the vector set-up at `$8C7D`, whose work the
play snapshot confirms by holding `$8C80`, `$8C80` and `$8CCC` in
`$FFFA`-`$FFFF`. Coverage is 71.6 % (30,995 of 43,273), code 64.3 %, data
74.8 %, and the data the listing cannot count is down to 41 stretches and
4,411 bytes. `facts.md`, "The picture banks the figures come from".

A twelfth pass took the top of memory: the panel's own alphabet, the
numerals and the eleven 96-byte pictures the bank names there. The 26 words
at `$F0A0` name 26 glyphs of 32 bytes, one after the other from `$F108` to
`$F447`, and two routines read them - `$AE37` for the panel's lettering and
`$A86C` for the cells the shadow matrix names - both copying two 16-byte
halves, which is what fixes the size. The ten words at `$F0D4` do the same
for the digits, `$F448` to `$F587`, drawn by `$C6CE` for the lives count.
The run of 96-byte pictures at `$F900`-`$FD1F` is eleven more entries of the
bank at `$799F`. The pass also corrected a table it had mis-read: `$69CD`
holds four words, not eight, and the four at `$69D5` name two more 104-byte
creature pictures at `$F7B8` and `$F820`. Coverage is 74.4 % (33,237 of
44,700), code 64.3 %, data 78.5 %, and the data the listing cannot count is
down to 40 stretches and 3,311 bytes.

A thirteenth pass read the code that starts a play screen. `$8DA2` turned
out to rebuild the 41-word table at `$1294` from the picture lists
themselves - reading each count byte, writing the list's address into the
table and stepping `1 + 2 x count` to the next, until the `$FF` bytes at
`$E9BD` stop it - which settles why that table is junk in the hand-over
image and pointers in play. Beside it are `$8DD3` (SID silenced and the
player primed), `$8E22` (weapons 0, three lives, no arrows), `$8D4A`
(`start_play`), `$8D31` (`screen_setup`) and `$8D72` (`play_video_setup`,
which sets `$D011` = `$3B`, `$D016` = `$18`, `$D018` = `$18`). The pass also
named the picture-block table's tail at `$43FD` and described the four
mis-typed stretches that decode as instructions (`$96A9`, `$96FA`, `$42BD`)
or as unclaimed picture data (`$F616`), and the game's own unused start-up
at `$FE60`-`$FFF9`, where the `$9E` of a BASIC line is the SYS token and
`$32 $30 $36 $31` spell 2061. Coverage is 74.7 % (34,589 of 46,274), code
64.6 %, data 78.8 %, and the data the listing cannot count is down to 32
stretches and 1,737 bytes.

A fourteenth pass took the top of the code queue. `$CE9C` turned out to be
how a walking figure is drawn into the picture rather than by sprites: two
24-byte strips from `$F788` and `$F7A0` into the bitmap, `$9A` in the six
cells it covers and `$0F` in their colour cells, with `$CBF1` rubbing it out
again. Reading it showed that the table at `$69D5` is eight words, not four,
read as `2 * (kind - 1)` from `$1BCC` - the third correction of that table in
three passes. Beside it: `$BF5E` (`arrive_warp`), `$BF9B` (the figures'
facing), `$BFD4` (`warp_place`), `$BE7B` (`bitmap_blit`, which draws the five
128-byte frames at `$75C7`), `$B937` (the step: frame in `$1C8F`, place in
`$1C8E`/`$1C8D`) and `$93BF` (`random_spot`, the chooser that patches the
copy at `$937E`-`$9384`). Coverage is 76.2 % (35,245 of 46,274), code
69.6 %, data 78.8 %; the data outside the ledger stays at 32 stretches and
1,737 bytes.

A fifteenth pass cleared four more of the code queue: `$9319`
(`screen_arm`, which blanks the object record and compares the screen with
the special one at `$FD20`/`$FD21`), `$B9DA` (`picture_translate`, the colour
translation through `$0300` that finishes the copy at `$B9B0`), `$C1EB`
(`wipe_column`, a one-cell column cleared out of two buffers) and `$BE7B`'s
neighbours. A sixteenth pass added `$B499` (where place_characters puts the first figure, from the creature table and the sixteen entries at $B208) and `$CBA9` (the two-cell column fill). Coverage is 77.0 % (35,637 of 46,274), code 72.5 %, data 78.8 %.

Matched against `AGENTS.md`, "Definition of done", Bronze needs: boots
(yes), `orientation.md` (yes), `features.md` (yes), coverage below 100 %
(yes), `symbols.json` and `listing.json` committed (yes).

## Hand edits made to `symbols.json` on 18 December 2026

No disassembler was running for this pass: `symbols.json` was edited
directly and `listing.json` built from the snapshot with
`python3 kit/scripts/listing.py games/c64/robin-of-the-wood
games/c64/robin-of-the-wood/work/play-forest.vsf`. Whoever holds the
regen2000 project next should start it from this export rather than
reopen the old project, and should know what changed:

- **Twenty-nine fragment symbols were deleted**, because each one split a
  table the disassembler had cut at a byte an operand named and each cut
  cost a comment on the fragment: `$938E`-side of the mark tables, the
  four `$94B4`/`$94C4` halves of the colour translation, `$975E`, `$975F`,
  `$9760`, `$976D`, `$976E`, `$9684`'s neighbours, the operand bytes
  `$9C68`, `$9C69`, `$9C6F`, `$9C70`, `$9CF0`, `$9CF1`, `$9E1A`, `$9E1B`,
  `$A12C`, `$A147`, `$A7D4`, `$A8EF`, `$A904`-`$A906`, `$A91F`, `$B055`,
  `$B0A4`, `$B285`, `$B377`, `$B379`, `$B44B`, `$B483`, `$B489`, `$B53C`,
  `$B557`, `$B559`, `$B755`, `$B76D`, `$B773`, `$BA6A`, `$BC50`, `$BC71`,
  `$BC84`, `$BCE1`, `$BF4C`, `$C047`, `$C085`, `$C1B0`, `$C403`, `$C5EF`,
  `$CC05`, `$CC3C`, `$CD83`, `$CD8F`, `$CD93`, `$CDF1`, `$CE4D`, `$CE59`,
  `$CE5D`, `$FD21`-`$FD27`, `$FD30`, `$FD38`, `$8F76`, `$8F86`, `$8F95`,
  `$9A03`, `$AB05`, `$AE29`, `$AF74`, `$B0AC`-`$B0BF`, `$BE30`, `$C0D7`,
  `$C0D8`, `$C47C`, `$C47F`, `$CA51`, `$CA5F`, `$CA6D`, `$CAFE`-`$CB00`
  and `$976E`. In each case a comment on the table's own symbol now
  describes the bytes they used to split.
- **Block types changed** where bytes were mistyped: `$95DC`-`$9604` and
  `$9CF2`-`$9D43` from untyped to `Code` (both are routines reached only
  by a patched `jmp`), `$41AF`-`$4214`, `$437F`-`$439A`, `$0941`-`$097F`
  and `$09C0`-`$09FF` likewise, `$9AB8`-`$9ABF`, `$A7AA`-`$A7B6`,
  `$B0AB`-`$B0C2` and `$AC16`-`$AC25` from untyped to `Byte`/`Code`, and
  the two blocks at `$BC12`-`$BC1D` and `$BC1E`-`$BC8F` merged into one
  routine's worth of `Code`. The dispatcher at `$C0C3` was inside an
  untyped block with the table above it; the block now starts at `$C0C3`
  only after the two halves were separated.
- **Two symbols keep the wrong idea of the code and should be revisited**:
  `$96A9` and `$96FA` are typed as `Byte` and described as "bytes that
  decode as instructions", but `$8D34` and `$8D43` call them and their
  own comments say so: `$96A9` builds the pixel-pair table at `$0300`
  through `$96B0` and the `$0200` table through `$96E1`, and `$96FA`
  expands the thirteen attack pictures. They need to be typed as code and
  described as routines, and their present comments read as a warning
  that the typing is wrong.

## For Silver

Everything Bronze has, plus:

- **Coverage at 100 %.** On 18 December 2026 it is 43,794 of 43,794 bytes
  explained - code 13,545 of 13,545 and data 30,249 of 30,249, every region
  of the map at 100 % and no run left in the work queue - and the listing's
  "data the ledger cannot see" list is empty: the twenty-five stretches,
  1,244 bytes, that were outside the count have each been typed, named and
  described, which took the denominator to 45,117 bytes with all of them
  explained. The paragraphs below are the history of the passes that got
  there, kept because each names a routine by what it turned out to be.

- **The passes of 17 December 2026**, in order. At 96.7 % the ledger held
  42,076 of 43,509 bytes explained, code 12,513 of 13,287 (94.2 %) and data
  29,563 of 30,222 (97.8 %), with 1,433 bytes bare in 204 runs, an average
  of seven bytes a run. The pass after the 94.6 % one took the operand
  bytes first,
  because most of what the helper put at the top of the list was code the
  routines write into themselves: the fallen character's number at `$B408`,
  the two shot numbers at `$B7B2` and `$B80A`, the picture's low byte at
  `$B53D`, the mirrored column of the screen wipe at `$AA7D`, the witch's
  place in her sprite tables at `$C087` and the big-item pair at `$C5CF`.
  Beside them it named the twenty-six screens `random_spot` refuses at
  `$9428`, the fill of the hedgehog's cell table at `$439B`, the mark's two
  drawing halves at `$94EC` and `$951A`, the walk-picture picker at `$99E8`
  and the blit's two waits at `$BEF3`. The pass after that one took the
  list from the top and found the two runs the listing had called unread
  data, `$97A0` and `$97C0`, to be the high halves of the walk tables
  `play_tick` patches into its own operands, with the two direction stores
  at `$9896` and `$98AE` beside them; it went on to name the hedgehog's
  sixteen-byte picture at `$758D`, the seeding of its twenty slots at
  `$BC90`, the sprite pointers `start_play` sets at `$B0C3`, the four
  twenty-four-byte lists `play_strips` copies at `$AAD2`, `$AAEA`, `$AB08`
  and `$AB20`, the column clear at `$C23E`, the strike-mark wipe at
  `$A05E`, the zero-page clear at `$4215`, the picture copy's tail at
  `$B756` and six more patched operands (`$A12D`, `$9548`, `$B58E`,
  `$9DA9`, `$A8F0`, `$C312`), and renamed `$96FA` from `unread_code_b` to
  `decode_attack_pictures`, which `$8D43` calls on every screen. What is
  left at the top of the list is the block shuffle at `$9605`, the
  hedgehog's second picture at `$7575`, the picture routine the menu
  reaches through `$BBBB`, the pointer tables at `$696D`-`$69A9` and the
  `$CD6F` block. The pass
  after the 93.4 % one worked from a helper that
  printed, for every run, the symbol at its address, the bytes, the
  commented routine round it and every absolute reference to it, and took
  the picture decoder at `$9597`, the release's screen build at `$4229`,
  `$424B` and `$426D`, the byte `$81CA` the random generator folds in, the
  hedgehog's step and draw tails at `$BC2D` and `$BCBF`, the shuffled ramp
  at `$C01B`, the SID writes at `$A148`, the map's row pointers at
  `$E9C1`, the spot tables at `$C2E6`, `$C337` and `$C513`, the warp's
  choice at `$BE5D` and the start of the attack at `$9B62`. What is left
  is 239 runs of ten bytes on average, each one reading: the release's
  loading code at `$439B`, the two `draw_mark_shop` halves at `$94EC` and
  `$951A`, the `unread_code_b` tables at `$97A0` and `$97C0`, the spell
  tails at `$B7B2`/`$B80A`/`$B408`, and then the long tail of operand
  bytes. The pass after
  the 92.4 % one took the code between `$94CC` and `$C513`: the picture
  copier and shot at `$B44C`, the character step's patched operand at
  `$B5A7`, the Hermit's placement at `$B90C`, the twelve-position search
  at `$B34D`, the hedgehog's step tail at `$BCE2`, the panel block at
  `$CC48` and the energy bar at `$CC69`, the row table builder at `$92F1`,
  the attack's choice at `$9B23` and its script shift at `$9D88`. Every
  remaining run is its own symbol, so the rest is one reading each: about
  270 fragments, most of them a single operand byte of an instruction that
  patches itself, and `$426D`/`$4229`/`$424B`/`$439B` in the release's
  loading code. The pass after
  the 91.5 % one took the row-pointer tables (`$8F75`, `$8F95`, `$976D`,
  `$982D`), the Hermit's window builder `$B9B0`, the attack's two source
  tables at `$9B90`, the placement `$B1CA`, the dissolve's tail at
  `$A03A`, the row-11 screen clear at `$9561`, and the routine at `$AC26`
  that nothing calls. Every remaining run has its own symbol - none is a
  tail the disassembler split off a described neighbour - so the rest is
  one piece of work per run: the code between `$94CC` and `$C513`
  (`$B5A7`, `$B44C`, `$B90C`, `$CC69`, `$B34D`, `$9B23`, `$BCE2`, `$9597`,
  `$92F1`) and then the long tail of small fragments, most of them a single
  operand byte of an instruction that patches itself. The pass after
  the 88.5 % one took the targets the previous pass had listed: the five
  112-byte weapon pictures at `$C81B`-`$C9DB` with the routine at `$CA7B`
  that composes them, the Witch's four bitmap rows at `$FD28`-`$FD70`
  with `draw_witch_figure` at `$C127`, the pieces of `place_small_items`
  the disassembler had split, the stepper `$BF0F` for the figure that
  walks the picture, the dissolve at `$A00F`, the letter buffer clear at
  `$4332`, the split colour and pointer tables at `$78A7`-`$78B0` and
  `$C47B`-`$C480`, the three row entries nothing follows at
  `$F04E`/`$F5D6`/`$F754`, and the collected gold at `$CD37`. What is left
  is the ten eight-byte records at `$AC16`-`$AD19`, four more 64-byte
  blocks in the panel and row-list banks (`$AC26`, `$8F96`, `$976E`,
  `$982E`), and the code between `$94CC` and `$C513` - `$B5A7`, `$B90C`,
  `$CC69`, `$9561`, `$B34D`, `$9B23` and about 250 smaller runs. The pass that
  took 85.5 % to 88.5 % worked the queue from the top: the release's
  support page at `$4000`-`$419E` (the random seed, the five pointer
  helpers, the two fills, the pause, the keyboard scan, the decimal split
  and the `$2000`-`$3FFF` clear), the tails of every table the disassembler
  had split (`$69BE`, `$69E6`, `$69EE`, `$737E`, `$7556`, `$75BE`,
  `$83CA`, `$83E6`, `$8402`), the thirty-five-word figure bank at `$799F`,
  the small and big item tables at `$C256`-`$C4F3`, the four patterns of
  the arrow indicator at `$C760`, the control tables at `$AD1A`/`$AD4A`,
  the carried-list records at `$CB11`, the corpse strips at `$F788` and
  `$F7A0`, and the panel's arrow and head pictures at `$794F`-`$798F`.
  What is left is mostly the five 112-byte blocks at `$C81B`-`$C9DB`, the
  five 64-byte blocks in the panel banks at `$AC26`-`$AD7A` and
  `$F04E`-`$FD98`, the picture-bank run at `$78B0`, and the code between
  `$92B0` and `$C5CF`. The pass that day verified the
  contributor's reading of the memory below the game and settled it: four
  ranges the game writes or clears before anything reads them are now
  excluded (`$0000`-`$00FF`, `$0200`-`$03FF`, `$0A00`-`$0FFF`,
  `$1000`-`$1FFF`, each with the routine named in `game.json`), and the
  sprite area at `$0800`-`$09FF` is described instead, because the game
  does not write all of it. What is left is `$4332` (77 bytes, in the
  release's own loading code) and about twenty 64-byte data blocks in the
  picture banks - `$6EDD`, `$6F45`, `$6FAD`, `$7015` (creature pictures),
  `$7857`, `$78B0`, `$79A0` (the bank at `$799F`), `$AC26`, `$AD7A`,
  `$C81B`, `$C88B`, `$C8FB`, `$C96B`, `$C9DB`, `$CB11` - each the start of
  a structure whose description exists elsewhere in the listing, so each
  wants one sentence saying which structure it belongs to. Most of the
  rest are "no comment on a_XXXX" for an operand address the disassembler
  minted inside a commented routine: a one-line comment saying which
  instruction owns the byte clears each. The ending is now closed: the
  last pass described the panel's row table, the glyph indexes the
  disassembler had typed as code at `$AEB4`, the frame `ending_lines`
  draws and the two operands it patches into `pixel_plot`, and typed those
  two blocks as data, which is where 84.1 % to 84.7 % came from. The
  pass after that one described the four 104-byte pictures at `$6EDD`, the
  plumed sheriff's men, which is where 84.7 % to 85.4 % came from, and
  renamed the cast in `symbols.json`: the hedgehog's cluster is
  `hedgehog_*` (it was `object_*`), the men are `character_*` (they were
  `creature_*` and `walker_*`). The pass after that named the row walker
  the Hermit, found his cure (`hermit_heal` at `$CE64` with
  `hermit_box_test` at `$CE39`) and took the figure from 85.4 % to 85.5 %;
  it also fixed four drawings in `graphics.html` the contributor reported,
  which is page work and does not move the figure.
- **Hand edits in `symbols.json`.** The fourteen comments of the 17
  December passes were written straight into `symbols.json` and the listing
  built again from `work/play-forest.vsf`, since no disassembler project was
  open in those sessions. Four symbols were also renamed by hand -
  `sprite_pointers` at `$07F8`, `sprite_slot2` at `$0900`, `sprite_slot3`
  at `$0980` and `attack_mirror` at `$0A00`. Whoever next opens the project
  should carry all of it into it, or its export will drop them.
- `facts.md` complete, with the listing's error rate measured: a sample of
  the comments checked by a model that wrote none of them (`60-verify`).
  No sample has been taken; the listing now carries 530 comments, and a
  sample of them is the next step for `60-verify`.
- Every feature in `features.md` confirmed, traced or explicitly open: 16
  of 18 are open.
- `media.json` answers: the image cannot be read by the kit
  (`kit/c64/media.py` has no `.t64` reader), so the one file it holds is
  listed by hand in `orientation.md` and the ledger stays empty. The tape's
  blocks and any turbo format inside it are unexamined.
- The minisite: the four tabs exist (`index.html`, `discoveries.html`,
  `levels.html` for the 16 by 20 screens and `graphics.html`), with a
  player for each of the 21 tunes and every picture bank drawn from the
  listing in the colours the game's own registers hold. What is left for
  Silver here is the reader review (`75-review`).
- The reader review (`75-review`) of a site that stands on its own.

## Open work, in the order it would be done

- **Settled: the loader's hand-over.** `$0801` `10 SYS 2059`; `$080B` copies
  a depacker from `$9ED3` to `$00F0` and jumps to `$014E`; it unpacks the
  release's front end and hands over at `$014B` with `JMP $0820`; the space
  at the title picture runs a stub at `$0820` that copies 233 bytes to
  `$0100` and jumps there, and that copy replaces nearly all of RAM and
  hands over at `$017E` with `JMP $4000`, where the game's first
  instruction is `JMP $8C7D`. `work/entry.vsf` is that stop, byte-identical across three
  captures, rebuilt by `work/entry_from_power_on.py`; the chain is in
  `orientation.md`, the facts in `facts.md`. What it cost and the two wrong
  turns are in `agent-history.md`.
- **Settled: the ledger's block at `$080B`-`$08A0`.** It was the release's
  own loading stages typed as the game's code, and the listing showed it as
  `00 brk` on every record because the play snapshot holds sprite bitmaps
  there. `game.json` now excludes the range, with the reason and the
  evidence: a counting checkpoint on it saw no execution in 30 s of play,
  where the control `$4000`-`$40FF` saw 9,377 hits in five, and in play the
  bytes are zero to `$087F` and sprite bitmap from `$0880`. The listing
  shows one 256-byte gap there instead of 96 `brk` records. The bytes at
  each stage are in `work/startup-0820.vsf` (the front end's start-up),
  `work/title-stage.vsf` (the stub that copies 233 bytes to `$0100`) and
  `work/entry.vsf` (the game's own unused stub and copier).
- **Sorted: the 89 stretches of loaded data, by what the play does
  with them (39,890 bytes).** A counting checkpoint over every one of
  the 89 — ten at a time, armed on a stopped machine, held through ten
  seconds of play with the player walked about, up and down as well as along, and fought — puts
  10,882 bytes in 15 stretches that *run*, 23,148 in 12 that are read and
  never run, and 5,860 in 62 that neither read nor ran. `facts.md`, "Data
  the ledger does not count", has all three lists, and names the readers
  of the four biggest data stretches: the sprite graphics at
  `$800E`-`$8CC1`, the picture blocks' tail at `$4866`-`$5413`, the frames
  behind the table at `$69ED` in `$5419`-`$737B`, and the screen data at
  `$E000`-`$F8FF`. The music's note tables at `$A275`-`$A5B2` (830 bytes)
  are `coverage.extra`. What that leaves: the 15 code stretches are a
  coverage job, not a data one, and are listed there; the 62 silent blocks
  want a decision — `coverage.exclude` with a reason where nothing can
  reach them, or left as they are — which needs a play state that reaches
  them first.
- **Settled: the picture library, `$43BC`-`$682C`.** The table at `$43BC`
  names 85 blocks at `$4466`-`$682C`, 82 distinct pictures, each with a
  header and 40 bytes of picture a row; `facts.md`, "The map, and how a
  screen is drawn". Named in `symbols.json` and counted, and all 82 blocks
  now carry a description of their own, as `choplifter` does its shapes
  (`games/c64/choplifter/symbols.json`, 115 comments for 2,699 bytes), so
  the library is counted byte for byte. What each block draws is read from
  its rows and the screens the captures hold, not guessed.
- **Open: the 32 stretches the ledger still leaves out (1,737 bytes).**
  What is left is short and specific: `$CE9C` (250 bytes of code with no
  comment), `$BF5E` (165), `$BE7B` (120), `$93BF` (105), `$B947` (105),
  `$9319` (91), `$C1EB` (83), `$9634` (80) - the code queue below, which
  `coverage.py` prints in order - plus `$F616`-`$F74F`, the unclaimed
  picture data between the numerals and the creature pictures, and about
  twenty runs of 5 to 60 bytes the code copies or reads. Each wants a label
  and a sentence, or a `coverage.exclude` with a reason where nothing can
  reach it.
- **Settled: the rest of `$5419`-`$799E`.** `$737D`-`$73A4` is the creature
  table, 20 words one per map row, and `$73A5`-`$7584` its 24-byte records:
  six creatures a row, each two (column, row) pairs, which `$B24A` spawns
  and `$B385` turns. `$682D`-`$737C` holds the status area's pictures and
  colours, copied to `$3680`, `$37C0` and colour RAM at `$DAD0` by
  `$A67C`-`$A6AC`, and `$7585`-`$799E` the five 128-byte frames the table
  at `$75BD` names. Each is described in `facts.md`; the tables are named
  in `symbols.json`. What the pictures draw, block by block, is open.
- **Settled: the BASIC stub `0 SYS 2061` and `$080D`.** They are the game's
  own start-up, carried in the image, and this release replaces it rather
  than runs it: `$080D` copies its own seven pages up to `$F900` and
  relocates a page swapper to `$033C`, the swapper moves them to `$CA00`,
  and the start-up written to run from `$CB00` sets the vectors, the SID and
  CIA1 before jumping into the game. This release lays the same bytes
  `$3600` higher instead — 12 of 1,280 differ, all of them run-time bytes —
  so `JMP $8C7D` sits at `$4000`. `facts.md`, "The loader and the
  hand-over". What is open: the vector it writes (`$CC07`) does not decode
  as a handler entry there, `$0837`-`$083B` and `$08F7`-`$08FF` decode as
  nothing, and one release cannot say whether Odin shipped this chain.
- **Settled: how the trainer menu and the title picture arrive.** The
  cracktro's key wait at `$08AB` leaves on any key down; it then
  re-initialises the KERNAL (`$FF81`, `$FDA3`, `$FD15`), copies 128 bytes of
  relocator from `$0BEF` to `$0100` and jumps there. That relocator moves
  59,134 bytes, `$0D20`-`$F41D`, down to `$0801`-`$EEFE`, a page at a time,
  and jumps to `$0810` — a BASIC program (`1991 SYS 2064`) which copies 160
  bytes of helpers to `$0197` and jumps into them. The block matches the
  cracktro image on all 59,134 bytes, the relocator on 126 of its 128 (the
  other two are its own incremented operands). `work/cracktro.vsf` and
  `work/after-reloc.vsf` are the two states, and `work/cracktro_state.py`
  reaches the first from the start-up image in twelve seconds.
- **Settled: `$D000`-`$DFFF`.** To the CPU it is the I/O area: `$01` reads
  `$15` at play, so a read in the range answers from the VIC's mirrored
  registers, the SID's, colour RAM and the CIAs, and `$DE00`/`$DF00` read
  zero. The only `STA $01` in the game's own code (`$8CBE`; the image's
  three others are in the loading stages) clears HIRAM, sets LORAM and
  leaves CHAREN alone, so the I/O is never banked out and the RAM under it
  is never addressed. That RAM is written anyway: read through the
  emulator's own bank it holds the 1,512-byte duplicate at `$D639`-`$DC20`
  (`facts.md`, "Data tables" and "The `$D8xx` cluster is the loaded image
  twice").
- Settled: the active screen. `$D018` is `$19` with `$D011` `$3B` and
  `$D016` `$D8`, so play is a multicolour bitmap at `$2000` over a colour
  matrix at `$0400`, and there is no character set to name. The menu is
  the text screen; snapshot it and read its font there if the lettering
  is wanted.
- **Settled: the fight.** Fire is bit 4 of `$2F`, tested at `$9878`, which
  jumps to `$9AC0`. There is no projectile: no sprite register changes while
  it runs, and the figure is redrawn by rewriting its own sprite data at
  `$0830`-`$087E`. The attack is an animation that steps `$AA` from 4 to
  `$0E`, one frame every six interrupts (`$E5` = 6), frames from `$83C9`
  indexed by `$AA & $0F`, ending with a six-frame hold (`$E6` = 6). A second
  path exists: `$A9` bit 1 with `$D7` not zero spends one of `$D7` and calls
  `$C7C0`, which fills `$3A90` upward in the bitmap. `facts.md`, "Mechanics".
  The redraw is a XOR of 16-byte rows into the bitmap (`$9DBF`), and `$9D88`
  translates the 80 bytes at `$FD90` through the table at `$0300` and shifts
  them a row. Still open: whether either path kills a creature (no hit test
  was found on the melee path), what the 80 bytes at `$FD90` hold, and what
  the eleven frames draw — the contributor reads the opening one as a staff
  swing.
- **Settled: the count and the weapons, and what displays the count.**
  `$D7` is the number of uses the bit 1 weapon has, `$A9` holds the weapons
  in bits 0 and 1, and `$C7C0` draws a 24-by-32 shape at character rows 21
  to 24, columns 10 to 12 of the bitmap, from four 24-byte patterns at
  `$C760`-`$C7BF`, only while `$D7` is not zero. Every site that changes
  `$D7` calls it at once, and the three play snapshots show the area empty
  with `$D7` at zero. The pickup that grants a weapon is `$C5FB`-`$C667`:
  `$40` = 1 adds one to `$5D` and stops it at nine, anything else frees the
  slot and puts `$D7` to ten, which only matters once bit 1 is in hand. `facts.md`, "The carried weapon and its
  count". `$5D` is the lives counter: three at the start, one off when he is
  hit, the game over ending at zero (`$9F99`-`$9FA5`), and one back at a
  pickup up to nine.
- **Settled: the three weapons, and the shop that enforces their order.**
  Nothing, then `$A9` bit 0, then bit 1 with ten arrows in `$D7`, then the
  magic arrows in `$D6` up to three. `$CDF8`, `$CCA4` and `$CCF2` are the
  three gates, polled every frame from `$8EB7`, `$8EBA` and `$8EC0`, each
  costing three entries of type 4 in the carried list at `$1C84`, and each
  refusing unless the stage before it is in hand — so the sword has to come
  before the bow and the bow before the arrows. Three magic arrows at `$88`
  = `$07`, `$87` = `$09` set `$D3` = 1 and `$D4` = `$FF` (`$8F2C`), which is
  the win, where the last life sets `$D4` = 0 and the game over. `facts.md`,
  "The three weapons, and the shop that sells them".
- **Settled: what the soldiers fire.** One bitmap byte a shot, exclusive-
  ORed on and off by `$B825` at `$2F00` plus the firing creature's column
  times eight — row 12, the row of the path, which is why a shot crosses
  the screen along it. `$B775` starts one on a dice roll (`$4003 & $0F`
  reads zero, about one frame in sixteen) from the creature's own column;
  `$B847` walks it one character cell a frame to the edge, painting the
  cell it is in with colour 1 and putting the saved colour back behind
  it; `$5A` takes `$89` for the sound. Live from the safe snapshot with
  the stick and fire used: `$B775` 45 times in 25 s, `$B847` 3,441, the
  colour cells of rows 12 and 13 written 1,484 times. `$B7CD` never ran:
  it is the entry for a creature walking the other way, so on that screen
  every creature that fired was walking left.
  `facts.md`, "The soldiers' arrows". That colour 1 is the harm code, so
  a shot hurts him through the same cell test as a painted hazard.
- **Settled: what a kill does.** A struck creature stops — `$B2E3` reads
  the counter at `$1D0B`+slot before the walk update and jumps past it —
  falls through the pictures the table at `$69D7` names, and is left as
  the painted corpse: `$BB1E`-`$BB90` copies `$F788` and `$F7A0` into
  rows 12 and 13 at the dead creature's column and gives the six cells
  `$9A` with colour RAM `$0F`. It is pixels in the bitmap, so it stays
  until the screen is drawn again, which is what leaving the screen does.
  `facts.md`, "What hurts Robin". The contributor's reading of the screen
  is what named the picture a corpse.
- **Settled: a staff blow takes `$BA90`'s first branch, by painting the
  cell it strikes.** Each strike stamps `$A9` into the ten map cells of a
  2-cell by 5-row block (colour `$05` into their colour cells) and
  `$9EB6` puts the old bytes back when the swing ends; a creature whose
  cell is in the block dies, which is what the contributor saw as a
  one-hit kill. Held end to end: a creature in the strike's columns died
  to one swing with `$76` = `$3E`, branch 1 ran once, the counter went to
  7 and the corpse's `$9A` cell appeared. `facts.md`, "A staff blow takes
  the first branch".
- **Next on combat: the block's row, `$76`.** The block covers bitmap
  rows (`$76` >> 3) + 1 to (`$76` >> 3) + 5 and the death test reads
  bitmap row 12, so a swing connects only from `$76` = 56 up. In the play
  snapshot `$76` = `$36` = 54, one row short, which is why minutes of
  swinging there killed nothing. Reading `$76` on a screen where the
  contributor fought, and checking whether the row formula is the game's
  intent or a quirk, is the next step; the `$1BCD` twin of the death test
  at `$CE9C` (which sets `$FB` and never a counter) stays unexplained and
  `$FB` was never written in two minutes of swinging.
- **Settled: a painted object walks each map row, and it hurts.** The
  position table at `$1B44`, the step at `$BBD0`, the XOR painter at
  `$BCA8`/`$BD23`/`$BD09` and its own test at `$BB98` are read and named;
  the test takes one point off `$F7`, not five. `facts.md`, "The object
  that walks the row". What is open:
  - **what the object looks like.** Arm a store checkpoint on `$BD10`,
    the `STA ($9E),y` that XORs the patch in, and render the 24 bytes at
    `$2F00` + 8 x (`$A3` >> 2) when it stops (the machine reports
    `$BD12`, the instruction after the store). That decides whether the
    listing may call it the hedgehog.
  - **why the other nineteen rows never move.** `$BBF2` takes the row
    from `$88`, and `$BBF0` takes it from `$A560,x` with no caller found;
    either the game has one object a screen or there is an entry nothing
    reaches.
  - **whether one point a pass is the game's intent.** `$BB98` runs once
    a main-loop pass, so standing in the window costs a point each pass,
    where `$9F80` charges five for a whole hit. Held live to see how
    long a player who walks into it has.
  - **what `$5A` = `$0F` sets off**, the same byte the shot's sound
    writes `$89` into.
- The blow test is kind-blind — `$BA90` never looks at `$1BAA` — so a
  hedgehog that survives one is not in a creature slot. The picture a
  creature is drawn with is picked by the top nibble of `$1BAA` through
  the word table at `$69BD` (`$B426`-`$B42F`), but live that nibble moves
  as a creature walks (`$80`, `$A0`, `$90`, `$01`, `$11`, `$31`…), so
  `$69BD` looks like sixteen walking pictures and the kind is somewhere
  else; rendering its sixteen entries would say whether a hedgehog is
  among them. Each is a 96-byte block, `$69FD` to `$6E75` twelve of them,
  and the last four point at `$F7B8` and `$F820`, the pictures a dying
  creature falls through.
- `work/cells3.py`-style colour-RAM sampling is not an instrument for
  finding a writer: reading `$D800` on a running machine returns two
  populations that differ in the high nibble only, which is either a
  two-state flicker in the game or the CPU port switching under the read,
  and it is not yet known which. A store checkpoint over the colour rows
  is. One run of 150 s found the walkers, the screen draw and `$AAB5`
  writing `$09` five times; `$AA9F`, the routine that store belongs to,
  turned out to be a delayed copy of 18 video-matrix bytes and 18 colours
  from `$1394`/`$1664` to `$0400`/`$D800`, one cell drawn 18 times with
  four delay calls between, run once a column by the wipe at `$AA6A`;
  never the hedgehog.
- **Settled: Robin's own arrow is not one of the `$1BD0` records.** The
  records carry the soldiers' one-byte shots; his flying object is a whole
  cell exclusive-ORed into the bitmap, stepped one cell a frame by
  `$9C0D`/`$9BB7`, with its column in `$AD` and its row index in `$E1`
  through the tables at `$982D` and `$976D`. `facts.md`, "Where that
  object comes from".
- **Next: what the death test's row window means.** It accepts `$E1`
  from `$0B` to `$0F`, `$E1` is a row index into the tables at `$982D`
  and `$976D`, and a launch from the walking row gives `$E1` = 9 — held
  live, with `$A9` = 2 and `$D7` = 5 poked in (`facts.md`, "A launched
  object, held live"). So an object fired from that row can never trigger
  the test as written. Two readings to test: the window compares against
  a creature's row rather than the object's, or the object's row is meant
  to be read as `$E1` + 3.
- **A creature's death counter has no writer but `$BA90`.** The only
  stores are the two branches and the increment at `$BB16` in the fall;
  `$B29F`-`$B2D8` only shift the six counters between the active and the
  staging creature list. So whatever kills a soldier with one staff hit
  has to end up in one of those two branches, and the melee path reaches
  neither — which makes the row window, above, the most likely place the
  answer is hiding.
- What the 24-by-32 count indicator draws, and which screen the ending's
  `$88`/`$87` names.
- **Settled: the screen table.** The grid is `$E9E8`-`$EB27`, 16 bytes a
  row for 20 rows, reached through the row pointers at `$E9C0`; the byte is
  the screen's picture number, and `$89` takes it as Robin steps across.
  `facts.md`, "The map, and how a screen is drawn". What is left: which
  picture is which place, the two `$FF` cells, and the different path rows
  16 to 19 take at `$9222`.
- **Settled: sprite 0 and its three rows.** Sprite 0 at `$0800` is empty
  except its last three rows, which are the top of Robin's hood; sprite 1
  at `$0840` carries the body. Two routines write it: `$99F3`-`$9A0A`
  copies a 96-byte standing figure to `$0820` (the shapes the table at
  `$799F` names, in `$79E0`-`$7DA1`), which leaves sprite 0's first ten
  rows zero, and `$9E17`-`$9E22` copies the attack's 128-byte frame to
  `$0800`, filling both cells. `facts.md`, "Sprite 0, and the top of the
  hood".
- **Settled: the status panel, and the number beside the head.** The
  bottom of the screen holds four bitmap pictures over character rows 21
  to 24: one arrow per magic arrow held (`$C705`, the 48-byte picture at
  `$794F` copied `$D6` times down columns 0-5), Robin's head at columns
  6-7 of rows 22 and 23, the lives numeral at columns 8-9 of the same two
  rows (both `$C67B`), and the arrow indicator at columns 10-12
  (`$C7C0`). The numeral is not text and it is not a cup: `$C67B` reads
  `$5D`, doubles it, takes a pointer from the ten-entry table at `$F0D4`
  and copies the 32-byte digit it finds to `$3BC0` and `$3D00`, the same
  two cells one row lower. The paused machine with `$5D` at three holds
  entry three, `$F488`, at those addresses, and that picture is a three.
  All ten entries are the digits 0 to 9, and the same table prints the
  magic-arrow count (`$AFE2`) and the two counters `$3E` and `$3F`
  (`$B00D` onward). `facts.md`, "The status panel". Settled since: the
  columns 26 to 39 `$CA7B` clears are the weapons' strip, drawn by
  `draw_weapon` from `$CA43` and `draw_carried_items` from `$CAFF` - "The
  things lying in the wood", in `facts.md`. Settled since, and the
  reason for the wrong reading this file used to carry: the panel's
  lettering is a table at `$AE78`, and read out of the image's own bytes
  its rows are `GAME OVER`, `MAGIC ARROWS`, `AREA COVERED`, `OVERALL`
  and `PRESS FIRE` - there is no gold on it. `$3E` is `AREA COVERED`, the
  twenty-byte bitmap at `$1C70` counted at five points a byte, and `$3F`
  is `OVERALL`, `$3E` a quarter at a time once per magic arrow held plus
  one. `facts.md`, "The game-over panel", has the rest and the live test.
- Which of the creatures that walk the screen are harmful, now that the
  question is known to be about cells and not sprites. No sprite collision
  exists in the game (`facts.md`, "What hurts Robin"): `$D01E` and `$D01F`
  are never read, and the hurt is a cell whose colour nibble is 1. Nothing
  in the image writes that 1, so it is the painted cell that bites — the
  next question is which cell codes a screen's data puts there, and what is
  drawn in them. A hedgehog painted into the cells would do it; a soldier's
  sprite cannot, which is why the pair that crossed his column did nothing.
- Whether the soldiers shoot at all, and if they do with what. No
  projectile was found: the sprite position registers are written only for
  Robin's two cells and three creature pairs, nothing spawns a fourth kind
  of object, and no path costs energy except the cell test.
- `$33` latched at 1 when port 1 was held and never followed a direction
  from it. What holds it was not established.
- The two castles, the Ent, the Witch, the Bishop and the King: the
  game's own documentation names the Ent, the hermit, the witches and the
  Bishop of Peterborough, and the code now has all but the King; the two
  castles and the King are C64-Wiki's (`facts.md`, "What the documentation
  says").
- **Settled: the music, `$A19B`-`$A62A`.** One frequency table of 77
  semitones, high bytes at `$A19B` and low at `$A1E8`, the player reading
  both twelve entries in so that its note 0 is C2, 22 cents flat on the PAL
  clock; 21 ten-byte records at `$A235`, one a tune, naming its two note
  tables, its length, its pace and the tune after it; and 21 note tables
  from `$A307` to `$A62A`, one byte a step, 0 leaving a voice on its note.
  The next bytes chain into two loops, tunes 1 to 10 and 12 to 20, with 11
  holding twelve silent steps and 21 handing into the second. `facts.md`,
  "Sound". What is open:
  - **Which tune plays when — read, not heard.** `start_game` at `$A8A0`
    sets tune 1 as a game begins (`$A8C2`) and the menu loop's `$EB` = 4
    path sets tune 21 (`$A8FA`) before calling the screen redraw at
    `$8E54`, so the first loop is the play and the second follows a game
    ending. Held live to hear it would settle it; so would finding whether
    anything restarts the chain mid-game.
  - **Whether a tune number is a screen.** Tunes 1, 2, 4, 8 and 10 share
    one pair of note tables, and so do 3 and 9, and 5 and 6, so the tune
    number is not a melody number: something chooses between them, and the
    item above is where that is answered.
  - **Who wrote the music.** The code names no author; Gamebase64 credits
    Fred Gray and the retrogames.biz page names Odin Computer Graphics.
- Compare this crack's code with another release of the game, to see
  whether the trainer's three patches are written in with their options
  off and to find what the crackers changed.

- **Next: the walking thing at `$1BCC`-`$1BCE`.** `$B667` steps it one pixel
  a frame along a row, turning it at `$B6C9` when it reaches a place the
  row's record names, and `$CE9C` tests Robin's flying object against it.
  Its row comes from `$1D17`, written in the stretch at `$B4E4`, and what
  it is drawn as was not read.
- **Next: what `$9319` remembers.** It blanks the creature flags, calls
  the ending's set-up when the screen is `$FD20`/`$FD21`, and when the
  screen matches the pair at `$A6`/`$A7` sets `$DD` = 1, `$DE` = 0 and
  `$DC` = `$20` and clears 96 bytes at `$FD28` before drawing the two
  item tables. What `$DD`, `$DE` and `$DC` mean, and who writes `$A6`/
  `$A7`, is not established.
- **Settled: the energy bar.** `$CC69` walks the 40 bytes at `$0720`,
  writing `$A2` while the index is under the energy `$F7` and 0 after it,
  so the bar's length is the energy itself. It is drawn from the play loop
  at `$8ED2` and again when a life is lost.

- **Settled: the map is connected in all four directions.** `$9900` and
  `$991C` move the map row `$88` at the top and bottom edges of a screen
  exactly as the horizontal steps move the column, and the creature records
  shift with them. The neighbour above and below is a different screen
  (poking rows 14, 15, 16 and 17 of column 1 drew pictures `$03`, `$96`,
  `$17` and `$00`), and a walk up can still be stopped by the scenery, which
  is what happened on the first screen of play. `facts.md`, "The map, and
  how a screen is drawn", and `work/rows_probe.py`, `work/ns_probe.py`.
- **Done: the 16 by 20 montage.** `work/woods.py` captured all 320 screens
  and `--render` builds `work/woods.png`; `facts.md`, "The wood as a map",
  has what it shows. Two things in it want reading next: the band of empty
  screens on map row 3, and the built-up region at rows 2 to 10, columns 5
  to 12. Zooming in on that region screen by screen is how to say whether it
  is a castle, and whether the characters stand in it.
  **Done for the region:** `work/woods-castle.png` draws rows 2 to 10 by
  columns 5 to 12 at twice the scale and it is masonry and rooms - white
  brickwork around chambers with green floors and brown pillars, a few
  floored in blue, purple and red tiles. No character stands in any of
  them, which fits the walker being the thing that moves.
  **Done for the walker's home:** in the play snapshot it is at row 16,
  column 10, x 5, ten columns east of Robin and never drawn because
  `$B4EC` only draws it on Robin's column. Its four pictures are at
  `$6EDD`, `$6F45`, `$6FAD`, `$7015`, 104 bytes each.
  **Done:** the picture is a 104-byte block - `$B536` copies `$68` bytes,
  patched in from `$69E5` - into a 128-byte buffer whose first 24 bytes it
  zeroes first, which is why an earlier note called the picture 128 bytes.
  Poking the walker's row and column to Robin's drew it: a robed figure in
  pink and red with a wide flat headpiece, with a soldier-like creature in
  green beside it (`work/shots/walker-live.png`, `work/walker-zoom.png`).
  That is the docs' Bishop-with-his-guard in everything but name.
  **Settled on 15 December 2026: the guard is a second walker, not only a
  creature.** `place_characters` at `$B48D` arms two records from one placing
  ten pixels apart, with a picture table each, and both are stepped every
  frame - so the figure and its companion are drawn by the game, and the
  picture geometry is 3 bytes a row, 24 pixels by 34 scanlines
  (`facts.md`, "The second walker, and the characters";
  `work/walker-frames.png`). The two figures' shapes differ, so they are
  two characters; which is the Bishop is not named.
  **Done for the gold:** `$FC` is the flag and `$B48D` sets it whenever
  the walker is placed; the kill path at `$CF7F` spends it by calling
  `$CBF1` twice with `$04`, which is two type-4 entries, the two sacks the
  docs promise. So a kill made while the walker is on the screen pays
  once, whichever body dies; the docs name the guard.
  The staff cannot reach the walker - `$BA90` walks the creature slots at
  `$1BB4`-`$1BBC` and not his record at `$1BCC` - while the bow's flying
  object tests `$1BCD`, his own x, at `$CE9C`. The guard, an ordinary
  creature, is therefore the staff's target and the walker the bow's.
  **The placing works, the picture is unconfirmed.** Poking the row and
  column does produce the object the draw uses - `$B0AB` = 2, its x in
  `$B0AC`, `$B0AD` = `$78` - but the contributor saw no second figure on
  the screen, and a crop around the recorded x cannot be told from the
  forest. The instrument that would settle it is a difference: photograph
  the same spot with the object's column not Robin's (not drawn) and with
  it (drawn) and compare, at an x over empty ground.
  **Left: the live kill, which did not land this pass.** A first attempt
  set `$FC` to 1, `$A9` to 1 (the staff) and a creature into the slot at
  `$1BB4` beside Robin, then pressed fire six times: `$A9` read back 1,
  `$FC` stayed 1, no counter at `$1D0B` moved and `$1C84` stayed empty, so
  no swing connected. The next attempt should not fake the fight: let the
  game itself hand Robin a weapon - walk into the shop's first gate, or a
  small item of kind 1 - and swing at a creature that the play loop has
  placed, watching `$1C84` and `$FC` across the kill. Whether the walker's
  own death pays as well as his guard's is still unmeasured.
- **The naming sheet is with the contributor.** `work/kinds.py` draws one
  kind of object at a time, puts its own spot's screen into `$87`/`$88`,
  asks `$8F` to draw, renders the screen from the bitmap and colour RAM as
  `work/woods.py` does, and cuts ten times enlarged the eight-by-five
  characters around the cell, ringed in red, into `work/kinds.png`: four
  small kinds and two big ones, labelled. Working it out taught that a cell
  is a column on screen row 12 (`facts.md`, "The things lying in the
  wood"), which is why the first attempt, built on the montage's crop of
  the picture area, showed nothing but forest. A person can name the six
  pictures where the code says "kind 1, kind 2"; the answer goes in
  `facts.md` and in the two draw routines' comments.
- **The landmarks are named and drawn; two questions are not.**
  `facts.md`, "The three landmarks are three buildings", has the hollow,
  the hut and the face, and `work/figures.png` the three side by side.
  Open: whether `$9387` doing double duty as a picture number and the
  buyer's band is deliberate, and what the twenty-six-screen table at
  `$9428` decides. `work/figures.png` is also the obvious picture for the
  page's Graphics or How it works tab when this reaches Silver.

- **The shop buys and sells, verified.** See `facts.md`, "Buying wants him
  in a spot, and the spot is tested live": y under `$2D`, x inside the
  band `$9387` sets, three bags, and the sword appears. What is left is
  what the band is for a player - it moves per visit, so the article will
  have to say "stand low, by the face" rather than give a number. The
  bow and the magic arrow are bought the same way, in the table in the same
  section of `facts.md`.

- **The words are read; four bytes of their format are not.** `facts.md`,
  "The game's own words", has the alphabet, the descriptor, the panel's
  five rows, "CONGRATULATIONS", "PRESS RETURN TO ENDG" and the five
  control rows. Open: the four bytes after each count - `$A7 $01 $A2 $0B`
  in the panel and `$E3 $01 $E6 $0B` in the control legend - which the
  drawing has to consume somehow; how many rows "PRESS RETURN" is really
  followed by; what the `$2A` marker cell draws; and which screen shows
  the control rows. One of the two is now placed: the CONGRATULATIONS row
  is the ending's, drawn by `$AF16`-`$AF24` replacing the game-over
  panel's first row with the descriptor at `$AE82`, which a longplay
  confirms on screen (`facts.md`, "The three weapons, and the shop that
  sells them").

- **Settled: the Witch, and what arms her.** `arm_witch_screen` at `$C03B`
  picks one of six records at `$C003` and leaves a row in `$A7` and a
  column in `$A6`; it runs once per new game from the set-up at `$8D4A` and
  again at the end of every visit, so her next screen is re-rolled each
  time. `$9319` sets `$DD` on the screen draw when Robin's screen is that
  one, and nothing else writes `$DD`, which is why poking it never lasted.
  `witch_scene` at `$C055` then runs the visit; `take_flowers` at `$CC0D`
  takes every carried kind but the gold bags, up to six, and the count
  picks a tier at `$C0B3`. All of it is in `facts.md`, "The Witch takes
  flowers" through "The copy cannot run", and measured live for
  every count with `work/witch_tiers.py`; `work/witch_screens.py` renders
  the six screens she waits on and the four a warp may drop him on. Two
  bytes nobody reads fell out too: `$DE`, and the last two of each `$C003`
  record.

- **The warp copies, half named.** `reset_characters` `$B1F2`,
  `warp_draw` `$C1CD`, `place_robin_sprites` `$9A89` and
  `choose_warp_destination` `$BE36` are named now (`facts.md`, "What a
  warp does once it has picked the screen"). The eight bytes at `$FD20` are
  the destination's record and every reader is known: `$FD20`/`$FD21` the
  row and column, compared at `$932F` and `$9ACE` so the destination is
  drawn and cannot be fought on; `$FD22`/`$FD23` the picture pointer, at
  `$BE69` and `$BF29`; and `$FD24`-`$FD27` the two pointers its tail walks
  from `$BEBC`, the destination into the bitmap and the source into the
  picture data. What `$8CFE` steers is settled too: it is the switch for
  `play_tick`, 0 while a screen is drawn.

- **Settled: which warp the empty-handed road takes, and what `$9FC0` is.**
  `take_flowers` leaves its count in `$F0`, and `$C097` sends a zero down
  `$C099`: the weapon `$A9` and the quiver `$D7` are cleared, the two
  markers redrawn, and the path falls into `witch_tier_random` at `$C0A5`,
  which calls `witch_blank` without writing `$60` over the byte at
  `$C1B0`. The blank therefore runs into `witch_warp_random` and one of the
  four screens at `$C16A` - the same road as the three-or-four tier, and
  what `work/witch_tiers.py` measured for a count of zero. `$9FC0` takes no
  call at all: it is the operand of the `LDA #$60` at `$9FBE`, in
  `lose_life` `$9F8E`, the lost-life path, whose only route in is `$8EF3`.
  The tier bodies that patch that byte - `$C0AC`, `$C0D9` and `$C100` -
  were typed as data with the rest of the `$C0xx` block; they are code and
  they are typed that way now, which is where the coverage rise below comes
  from.

- **Settled: the `$D8xx` cluster is the image twice, and cannot run.** The
  pair `$9Fxx`-`$C1xx` and `$D8xx`-`$DAxx` is not two code paths: the block
  `$BCCE`-`$C2B5` (`object_erase`, `object_paint`, the warp machinery,
  `witch_scene`) appears again at `$D639`-`$DC20`, byte for byte at the
  hand-over and differing at play in only four bytes, all of them bytes the
  game writes itself: `$C047`/`$D9B2`, `$C1B0`/`$DB1B`, and the `LDA`
  operand at `$BCE1`-`$BCE2` that `object_draw` fills before reading
  (`$D64C`-`$D64D` keep the `$BBBB` the image ships). So the second is the
  unpacked image before those writes - a free second proof of all three.
  Nothing reaches it (no call, no indirect jump at an instruction boundary,
  no push and `rts`, no local table naming it), and the CPU could not fetch
  it anyway: it sits in the RAM under the I/O area, which is invisible at
  play because `$01` reads `$15` and the game's only `STA $01`, at `$8CBE`,
  leaves CHAREN set. It arrives by the loader's plain block move, so the
  unpacked image holds the same 1,512 bytes twice, `$196B` apart
  (`facts.md`, "The `$D8xx` cluster is the loaded image twice" and "The
  copy cannot run"). Why the packer's output does is open, and is a
  question about the packer rather than about the game.

- **The tiers, measured.** `facts.md`, "The count picks the tier", now has
  all five paths with the emulator's run of each behind them: none clears
  the weapons and the quiver and warps him at random, one or two put him on
  column 11 row 6, three or four on one of four random screens (one of
  which is masonry inside the castle), five on the shop's screen and six on
  the shop's screen with `$F7` set to 38. The docs' "without enough flowers
  she sends him to the castle" is the three-or-four tier, one screen in
  four. What is still open is only whether a seventh flower could ever
  reach the eighth word: `take_flowers` stops at six, so the code caps it.

- **The characters, after the longplay of 15 December 2026.** What a
  finished, tool-assisted run showed is in `facts.md`, "What a complete run
  met": the Ent sells, the Bishop's guard pays, the hermit walks and does
  nothing that run noticed, the Witch is never met, and the castle is
  entered only to hand the three arrows over. Its route is chosen, so each
  of those is a floor - the game allows this - and not a rate. What the run's account opens, in order:
  - **Which picture is the Bishop.** `place_characters` at `$B48D` arms the
    pair; the shapes differ but neither has been named. The next step is
    the same one that was queued before - let the game place the pair on
    Robin's screen and photograph it by difference, with the object's
    column not his as the control - and then read `$1BCE`'s high nibble,
    which can name sixteen pictures where `$69BD` holds twelve: what lives
    at 12 to 15 is one of the questions (`work/character_pictures.py`).
  - **Whether the hermit is one of the pair.** A white-clad bearded walker
    on the hut's row is a shape nobody has drawn yet: the pair's two
    pictures are the only walkers the code has, so either that is one of
    them or a third object is still unfound. The hut's screen is `$22`/`$23`
    and the hut is drawn from the patched pictures, so the screen it
    stands on can be read out of a play state and compared with `$1D17`.
  - **What "heals at the hut" is.** No routine tests Robin against the
    hut's screen for a heal. The documentation adds a condition the notes
    did not have: the hermit "will allow no weapons near his home", so the
    test to make is one with no weapon bought - or after `$A9` is cleared -
    standing in his band at the hut, which no run has done. The walker's two
    records and `$CE9C`'s hit test are where to look.
  - **The castle and its two names.** The ending's room (row 7, column 9)
    is drawn as a door in masonry, and the built-up region is one region.
    The docs name two castles; if there are two, the second is not in the
    320 captures, so the next step is the map's rows 16 to 19, whose
    `$9222` path was never followed.
- **The instruments are in `work/`.** `rows_probe.py` draws any screen by
  poking `$87`/`$88` and `$8F`, `ns_probe.py` crosses edges,
  `character_pictures.py` renders a picture table at 3 bytes a row, `woods.py`
  builds the montage, and PIL is available for rendering into a montage.

## What the minisite needs next

- **The two colours beside the tile's own.** The page draws every lit pixel in
  the tile's colour, which is what colour RAM gives the %11 pixels. The %01 and
  %10 pixels show colours that the block's own data supplies - a tile of `$55`
  bytes reads one colour, `$AA` another, and `$D022`/`$D023` change neither -
  and which byte of the block names them has not been followed. The block
  header's third byte (`$97` in block 0) is the place to start; the colour RAM
  of a drawn screen differs from the page's in 262 of 1000 tiles, so the answer
  is visible on any screen. The 18 December 2026 pass settled what the three
  colours come *from* - the shadow screen matrix gives %01 in its high nibble
  and %10 in its low one, and the shadow colour RAM gives %11, as the ground
  band's tables at `$696D`-`$69A9` show cell by cell (`facts.md`, "A cell's two
  colours come from two bytes") - so what is still open is only where in a
  block's own data the game keeps those two numbers before they reach the
  shadow.
- **The marks the game puts on.** The page's rebuild of the screen at row 16,
  column 1 leaves 771 of 1000 tiles identical to the machine's and every
  difference lies in one object on rows 1 to 8, columns 15 to 24, and in the
  panel on rows 18 to 24. The tables that draw those are not named, so neither
  the object nor the panel can be drawn. `$918F`'s draw is where to look,
  after the picture and the row list.
- **The panel's alphabet** is described but not drawn on the Graphics tab: the
  32-byte glyphs' layout across the two cells was not settled, and a viewer
  built on a guess would be wrong. `$C6CE` and `$AE37` are the routines to
  settle it.
- **Why a picture is stored a tile at a time.** The bytes are what the game
  writes and the machine reads, measured byte by byte, but a C64 in bitmap mode
  fetches a scanline at a time and the registers say bitmap mode (`$D011` =
  `$3B`, `$D016` = `$D8`, `$D018` = `$19`). Either the display is something
  else than those registers say when the picture is on, or the mode is switched
  per band. A frame recorded by `kit/c64/frame.py` would settle it.
- **Mirrored strips.** Called on its own with `$86` set, `$8FC7` leaves the last
  byte of the two swapped 8-byte cells at zero; the page draws the flipped
  picture instead. Why the isolated call differs is open.
- **The media step.** `media.json` still records the tape as unread by the
  kit's reader, and the Graphics tab shows the loading screens as screenshots
  for that reason.
- **The walker's eighth frame.** The Graphics tab cycles the eight pictures
  the table at `$69ED` names, but the game does not draw frame 7 from a
  picture: `$CED6` sends it to `$CF0D`, which copies two 24-byte strips
  (`$F788`, `$F7A0`) over the six cells instead. Until those strips are
  placed on a screen the page's eighth frame is the bank's, not the game's.
- **Where a figure sits on the screen.** The page draws each picture in the
  two-sprite window the game copies it into, which is the shape the video
  chip shows for Robin, a creature and a swing. What the walker's window
  becomes on the screen was not captured: it is drawn into the picture and
  not by a sprite, so a live frame of a walker mid-row would be the check.

- **The zero page is named.** The pass of 18 December 2026 named all 205
  addresses between `$01` and `$FF`, so the listing no longer shows
  `zpa_02` and its like: `facts.md`, "The zero page", has the table of the
  ones that matter and the four oddities it turned up (the six scratch
  pointers, `$30` doing two jobs, the `$70`/`$71` slip in the picture
  decoder, and the six bytes nothing reads). The two title-menu entries
  that switch the input were named `music_off`/`music_on` and are now
  `keyboard_mode`/`joystick_mode`, which is the correction the pass made
  in place.
- **Thirty-eight routines still carry the disassembler's name.** The
  listing build says so on every run: `s_4036`, `s_4044` and the rest are
  the six address adders, the release's own support code at `$4000`-`$419E`
  and a scattering of entries the disassembler named before the passes
  read them. Each wants a name that says what it does, and a name change
  is enough: the comments are already there.

## Article ideas

- A map of the forest: 16 by 20 screens is a real map, and no site page
  has one.
- A transcript of the loading picture and the cracktro, since neither is
  anywhere in the finished game.
- The joystick decode at `$408A` as a worked example: five lines into a
  direction, in 60 bytes of code.
