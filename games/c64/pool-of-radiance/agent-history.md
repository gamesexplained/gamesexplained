# Pool of Radiance — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The image and the parts

archive.org has two sets of eight D64 images. The version 1.1 set is a
crack (its credits end "RIPPED BY S.C.I." and its code-word check is
changed), so the run used version 1.0, and compared the two only to be
sure. The game is a resident engine and a dozen modules the linker
loads to `$0800` one at a time, so it was split into 13 parts
(`kit/skills/core/15-parts`): the resident engine, the modules, the view
code under the I/O area and the tables part. Each part has its own
snapshot taken where the module is running.

## Annotation

Every part was annotated in regenerator2000 to 100 %. Two things cost
time:

- After a restart, the disassembler rebuilds its project from
  `symbols.json` and the part's snapshot. In the icons part, a table of
  address pairs and the bytes after it at `$4196`-`$41EF` came back as
  code with stray labels, and coverage dropped until the typing was
  applied again from a saved file of commands.
- Restarting the disassembler on a part's `entry.vsf`, a different
  snapshot from the one its listing was built from, and exporting, wrote
  a `symbols.json` with symbols and coverage missing. It was restored from
  git, and from then on comment fixes were patched straight into
  `symbols.json` and the listing rebuilt with `listing.py` on the
  listing's own snapshot (`listing.json`, `snapshot.file`).

## Wrong turns

- Ten comments said the music and the game run from a raster interrupt
  at 50 a second, which is the PAL frame rate. The code never sets a
  raster interrupt for that: the game keeps the KERNAL's interrupt from
  CIA 1's timer, 60 a second. Counting the handler's calls live over 250
  frames found 300, and the comments were corrected. The page's music
  player runs the driver at that rate (`facts.md`, "Live tests").
- The sample found the sound driver's fields described as all belonging
  to the three streams. Some belong to the voices. The same belief was
  in 15 more comments, and all 18 were corrected.
- The script decoder on the How it works page was held to the game's own
  `get_operand` (dungeon `$1663`). That showed ADD NPC reads one more
  operand than `operand_counts` (`$1625`) gives, where the comment named
  only SETUP MONSTER and ENCOUNTER MENU.
- Writing the city-watch section showed the camp's interruption roll is
  roll_die's 1 to 100 less one, compared under the chance; the comment
  at camp `$1E0F` and the camp's facts said 1 to 100.

## Live tests

All of them are in `facts.md`, "Live tests": two wrong code words, a
lost battle, resting in New Phlan and in the slums, ORDER and the timed
effects, the interrupt's rate and the processor port's banks. Snapshots
were set up for each from the module's own entry (`work/entry_*.vsf`)
and the state needed was poked in.

## The pages

- How it works runs the game's own sound driver for the title tune and
  the eleven effects, and its own code for the ability roll and the
  to-hit rule, on the kit's 6502. The play screen is one frame recorded
  with `kit/c64/frame.py`; all 104,448 pixels match the emulator.
- Discoveries keeps to findings that were tested live or run on the
  game's own code. Left out for now, because what a player would see was
  not settled: the long-shot penalty in combat-set `range_penalty`
  (`$695D`) is added with the wrong sign, but `missile_leg` sets the
  range it reads to 128 before a shot; com-prep stores the monsters'
  start squares by X (`$15C2`); POOL adds a carry when a coin kind
  reaches 65,535 (post-com `$1AB7`); SHARE loses one coin when nobody has
  room (post-com `$21CD`); the camp's spell headings call level 4
  "7TH LEVEL" (camp `$2AC1`); and the one-sided walls in 16 maps. Each is
  in `TODO.md`.
- Maps draws all 29 GEO files from the disks with the How it works
  page's renderer; a wall present on one side only is drawn like any
  other.

## Follow-up: the Graphics tab (3 November 2026)

Added `graphics.html`. Its sheets show every weapon and head the combat
icon editor offers, 100 choices in both poses, each laid out by the
editor's own lines (`save_head`, then `pick_piece` from `$B14C` to
`$B1F2`) on the kit's 6502 over the icons part, starting from the
editor's own icon with the size's first weapon and first head. The
cells are drawn on the battle's colours from `combat_colours`
(com-prep `$146A`: dark grey, light red, black), which the editor sets
too (icons `$AF77`-`$AF8B`). The cursor is built by running com-prep's
`set_sprites` with the resident's banking routines stood in for. Only
missile pictures 0 to 3 are in the combat-set listing; the other
sixteen lie under SPELLN00 there. The monsters' figures (COMPIC files)
and the 3D view's sprites are in no part, so the page does not draw
them.

## Follow-up: the Bestiary tab (8 November 2026)

Aaron asked for a tab like a bestiary: every monster's pictures with its
stats. Added `bestiary.html`, its data written by
`scripts/bestiary_data.py` from the eight sides' files (extracted into
`work/files/` with `kit/c64/disk.py extract`).

- The four kinds of file were decoded first: MON (the record), COMPIC
  (the battle figure), PIC (the close-up, ANIMATE00's format; the
  driver was disassembled from its file, which is in no part, and the
  decoder written from it) and SPRITE (the 3D view, placed as
  `draw_monster_sprites` places them).
- Tying a record to its pictures went through the scripts. A flat
  decode of an ECL file stops at its tables, so the generator follows
  GOTO, GOSUB and ON GOTO/GOSUB from the five entries, and resolves an
  operand through SAVE, GET TABLE and RANDOM. The LOAD MONSTER operand
  gives the figure directly. The close-up and sprites come from the
  SETUP MONSTER or ENCOUNTER MENU before the load, which can belong to
  another monster: a first rule taking any number a version was loaded
  with gave the ORC's picture to the GOBLIN GUARD, HOBGOBLIN and OGRE,
  and a fallback to the same-numbered file on the side gave the KOBOLD
  LEADER the treasure chest and the 4TH LVL FIGHTER a picture of the
  docks. The rule kept: a number of the monster's own (its file's, its
  most used figure's, another version's file's) shown by an encounter
  that loads it, or, for a race-0 monster, a PICTURE of its file's
  number in a script that loads it (TYRANITHRAXUS). Every entry was
  checked by eye on a contact sheet.
- The battle numbers are run, not read: `porBattle` calls
  `strength_index` and `compute_combat_stats` on the kit's 6502, and
  `test_bestiary.js` holds it to com-prep's own lines from `$1630`.
  A first guess that monsters skip the weapon step was wrong:
  `compute_combat_stats` skips it only for a negative `$6DB1`, and a
  monster's slot is 8 to 11. Zeroing the dexterity table in a mutation
  run changed only the side-5 HILL GIANT, which has dexterity 0 (in
  `TODO.md`).

## Follow-up: the area scripts on the Maps, Solution and Discoveries tabs (8 November 2026)

Aaron asked what the maps hide: traps, scripts, treasure, secrets,
Easter eggs and bugs, and for a solution with the main quest and the
shortest way through. The 31 scripts on the eight disk sides were
decoded with the How it works page's decoder (`areas/ecl.py`, held to
`get_operand` and `operand_counts` earlier) and read area by area.

`areas/events.py` ties each script event to its squares. It runs a
script's square entry in a small interpreter for every square, with
Search on and off, every facing and three rolls of the dice, and takes
the texts, menus, fights, treasure, damage, passwords and exits along
the path. What made it hard, in the order it came up:

- GET TABLE takes the operand's own address as the table's start, not
  the byte stored there.
- Area-wide events (a welcome, a random encounter) answer before the
  square's own event, so the runs take their flags from the welcome's
  fall-through path only; taking them from the whole walk switched
  every event off.
- Code that two or more events reach (a secret door's check, the
  random fights) is left out of each event, so a square shows its own
  event and not the area's common stock.
- The castle's four maps are shared by four scripts that load a map by
  the party's facing; ECL03, ECL05 and ECL06 each draw on more than one
  of them, so the Maps tab shows a map with each script that runs it.

`areas/highlights.py` names 52 squares worth reading, each found by a
piece of the script's own text so that it cannot point at a square the
extraction does not show.

Corrections made while writing the pages, each from a second reading of
the script: the scripts never call the two-wide runes elvish (only the
pyramid's sign names its runes, dwarvish); the kitchen slave's and
Cadorna's slips carry only the gate password; the coffin can be
sanctified only before the vampire's fight in the pit; the pale form in
Sokal Keep comes back after a wrong word, because the word is kept in
the area's own flags; and the Discoveries text first had the barracks
giants boasting they could read, where they dare the party to.

The new findings are traced, not watched live; `TODO.md` lists them.

## Follow-up: the Spells tab (8 November 2026)

Aaron asked for the spells next, with a theme: what a wiki cannot offer
is the unknown, what worked differently from the rule book, what was
bugged and what was cut. Added `spells.html` and the four spell files as
parts (spells, effects, effects-2, camp-spells), each at 100 %.

- The routines are found from the tables, not the code: the spell
  records (combat-set `spell_records_copy`), the file each kind's routine
  is in (`spell_flags_copy`), the events' kind lists and the camp's
  `camp_kinds`. `work/spells/entries.py` turns them into the seeds each
  part's annotation started from.
- SPELLE02 is loaded by no fight that was played. Its snapshot was
  forced through the game's own loader: at a stop in `combat_kobolds`,
  `$07A4` pushed as the return, A = 2, PC = `$9B2D`, then a stop at
  `$07A5`.
- A wrong turn: opening the disassembler on a copied project file rather
  than the snapshot gave an export with no instructions. Starting it on
  `entry.vsf` and replaying `annotations.jsonl` fixed it, as the tool
  notes say.
- The bugs were first read in the code, then run: `test_spells.js`
  calls each routine on the kit's 6502 over the listings. Running
  changed one reading. RESIST COLD, called directly, seemed to do
  something; called as `run_effect` calls it (LDA `$2B23`, which is 0,
  then JSR, so the Z flag is set), it returns at once.
- One sample, seed 20261108, of 60 from the four parts' 454 comments, by
  one checker that wrote none of them: 8 wrong, all in a detail, all
  corrected with three more that shared their belief (`facts.md`). While
  the tab was built, six comments that called the ten kinds at `$6BAD`
  item types were corrected too, and the camp's 7TH LEVEL heading turned
  out to be right: it heads RESTORATION, spell 56, alone.
- The Bestiary now names each monster's special abilities from the same
  table of kinds (`por-kinds`), which `test_spells.js` holds the same on
  both pages.

## Follow-up: the Items tab (9 November 2026)

Aaron asked for an Items tab, with the same theme as the Spells tab.
Added `items.html`, its data script `scripts/items_data.py` and
`test_items.js`.

- The data comes from the files, not the snapshots: every ITEMFILE on
  the eight sides, the items in every MON file, and the TREASURE
  commands of every area script, tied to squares through
  `areas/events.py`. Three scripts choose their list from a variable and
  were read by hand. ECL64 decoded as a script with a TREASURE of 25
  random items, a false reading: ECL64 and ECL65 are code and a table.
- The sheet on the page runs compute_combat_stats on the saved
  character `$01PENDRAGON` from disk 2 side A; the first try set the
  readied bit in the plus byte instead of byte 6.
- Reading the data against the code turned up more than the first pass
  had: two more aligned swords in Valjevo's bailey, the earlier forms of
  two graveyard lists on disk 2 side A, and a second CLOAK OF
  DISPLACEMENT of a type that protects.
- Three comments were corrected: combat `item_spells` named `$6BCA` the
  magic-user's level (it is the cleric's), and resident `add_item_weight`
  and `item_fits` said the whole weight is multiplied by the count.


## Follow-up: the Rules tab (10 November 2026)

Aaron asked for a Rules tab: races, classes and the cut ones, level
limits, experience, saves, thief skills, training and ageing, with a
character sheet. Added `rules.html` and `test_rules.js`; the sheet and
every table on the page run GEN's routines and read its tables from the
gen and resident listings, so the page has no data file of its own.

- GEN was already annotated; the work was reading it against the
  rulebook (the OCR in `work/reference/`, pages 3 to 7, 23 and 27) and
  running each routine on the kit's 6502. The level limits were run
  through `can_train`, the routine training uses, not only
  `race_level_limit`.
- `cap_experience`'s comment said the cap was the level after the next;
  running it showed the next (it reads `xp_table` one place early, from
  the present level). Corrected in `symbols.json`.
- PENDRAGON, the character the Items tab's sheet uses and the "#8"
  leftover, looked like a character left on the game disk. The C64
  Preservation Project's G64s of the same side (v1.0 and v1.1) end with
  3 blocks free, which his file fills, so he is a player's save on the
  archive.org copy. The Items tab's sentence about him was corrected.
  ADD CHARACTER with that copy in the drive listed him and he joined
  (live, from `por_party_prerolled`).
- The cleric/thief turned out to be a half-orc class only, which the
  first draft of the cut classes missed until the test checked every
  class against every race on the menu.

## Follow-up: the Combat tab (10 November 2026)

Aaron's queue, third item: a Combat tab. Added `combat.html` and
`test_combat.js`. The morale panel runs COMBAT's `morale` and
`hurt_check` and the turning table runs `turn_roll`, on the kit's 6502
over the resident, combat and tables listings.

- Two of the TODO's discoveries to try live were settled in VICE: the
  long-shot penalty (`$0364` is 128 at `range_penalty`) and the outdoor
  start squares (each facing, then again with the store at `$15C5` made
  by Y). The features table had said the monsters start in a corner
  block; square 0 is the middle of the field, which the live run showed.
- The page first said no weapon reaches the 43 squares the penalty needs;
  the test found item type 127 with a range of 60. It is on no item, and
  the sentence now says so.
- Morale was read for every writer of `$6BB8`. That found ANIMATE
  DEAD's ORA `#$FE` for a party member, which makes the zombie run, and
  that the rulebook's treasure for NPC morale has no code. The NPCs'
  operands come from the scripts (the hireling script computes 50 + 5 ×
  its index); the Bestiary's `scripts/bestiary_data.py` helpers decoded
  them.
- The comments on ANIMATE DEAD in spells (`$AB29`) and camp-spells
  (`$A9C2`) now say what the figure does.

## Follow-up: walls, portraits and the ending on the Graphics tab (10 November 2026)

Aaron's queue, fourth item: the 3D view's walls, the portraits and the
ending on the Graphics tab. Added four sections to `graphics.html`, the
data script `scripts/graphics_data.py` (it reads `work/files` and writes
the page's `por-graphics` data) and `test_graphics.js`.

- The walk runs GDRIVE01's `draw_view` on the kit's 6502 over the view
  part's bytes, with the walls as each map's script installs them. A
  first port drew the views from a rendering of my own; running the
  game's `install_wall_def` and `set_wall_colour` beside it found the
  pre-numbered sets (graveyard, castle hedges) wrapped past `$FF`, which
  the port then did with `& 255`. The test holds every view it draws.
- Which wall sets, flags and colours each map uses came from reading the
  29 scripts' SAVEs and wall loads; the table in `graphics_data.py` cites
  each script address.
- The ending's third picture, PIC `$35`, was first described as the
  spirit's face, from the routine's name (`show_head`, from its
  picture_kind 1). Drawn, it is the same window with the pool going grey;
  the routine is now `dim_pool`.
- The listing's comment on `sprite_falls` said the eyes turn red once the
  wait is under 50; the code's BCC skips the store only below 50, so they
  are red from the second step. Run in the test.
- The final part's listing left out four bytes, `$0B22`-`$0B25`, which
  `fade_sprites` reads as colours: the block was Undefined and no symbol
  reached them, so the ledger did not count them and the part still read
  100 %. Typed as bytes and added to the listing from FINAL, whose bytes
  match all 1,375 the listing already held.
- The missing HEAD23 and BODY00 were tried live: VIEW asks for side 3
  after every key, whatever side is in the drive.

## Follow-up: the media ledger (10 November 2026)

Pool of Radiance is the first game through the kit's media ledger,
`media.json`, which lists every file and stray sector on the eight sides
and says what each is. The scan read the eight D64s the run used (the
same SHA-256s as `orientation.md`, from archive.org's
`d64_Pool_of_Radiance_v1.0_1988_SSI_Disk_1_of_4_Side_A`).

- The scan found 38 files whole in a part's listing. Both copies of
  SPELLE65 count as combat-set's: their first 2048 bytes are its
  `$A700`-`$AEFF`, and SPELLN00 lies past `$AF00`.
- The twenty families `load_resource` names (MON, PIC, ECL, GEO and the
  rest) were answered as data, family by family, with the slot each
  loads into. The Bestiary's data marks ten monster files that no
  script loads (side 1 MON03 and MON09, side 2 MON52, side 3 MON6A,
  side 4 MON68, side 7 MON2C, MON3E, MON4F and MON50, side 8 MON20):
  those are `unused`.
- PIC64 is the drive's half of FAST1.O, not a picture: `loader`.
  LOAD/SAVE is the developers' load and save subroutines as a BASIC
  program that saves itself; nothing names it: `unused`. `$01PENDRAGON`
  on side 3 is a saved character, absent from the preservation
  collection's G64 of the side.
- The twelve runs of sectors the map marks as used and no file holds
  are `unused`: the game asks for every file by name, and the fast loader
  sends the drive the name. Two on side 3 hold copies of GEN's bytes.
- Three items stay open, all code no part holds: SQRPACI64, the temple's
  menu and prices; SQRPACI00 on side 6; and SPELLE20 on side 5.

## Follow-up: the leftovers on the disks (10 November 2026)

Item 8 of Aaron's list for the game: what is left on the disks.
PENDRAGON (Rules tab) and the item words no item uses (Items tab) were
already published, so the run took the media ledger's three open items
and its unused monster files.

- SQRPACI64, the temple, became the part `temple`: a snapshot at post-com
  `$20BE` after HEAL loaded it at the Temple of Tempus, annotated to
  100 % (957 bytes). Its first finding is the bug in `end_first_kind`
  (`$05DA`): CURE BLINDNESS and CURE DISEASE search for kind 0, so they
  never end CAUSE BLINDNESS or CAUSE DISEASE, and an empty entry of the
  timed effects is always there to count, so anyone pays. The 6502 run
  showed it first; VICE confirmed the charge on a healthy member, and
  RAISE DEAD at constitution 6 taking the money and leaving the member
  GONE. The two `@` items hidden by the menu's mask have prices (5,000
  and 20,000) and point at the survival table.
- `test_temple.js` runs every cure from the listings. Removing the
  `LDA #$00` from a copy makes CURE BLINDNESS end kind 33, which is how
  the bug was pinned to that instruction.
- SPELLE20 is the ending's two backgrounds and SQRPACI00 the overland's
  copy of SQRPACI01's tables (figure heights, tiles, the map's place, the
  view's size); both are data, and the ledger has nothing open.
- The ten monster files the ledger had as unused were six too many.
  `bestiary_data.py`'s reader had three gaps, each found by asking how a
  file could be loaded without the reader seeing it:
  - ON GOTO goes on to the next command when the index is not below the
    count (dungeon `$2091`), and side 8's ECL1D relies on it for NORRIS
    THE GRAY's fight. The reader had treated ON GOTO as an end. Following
    every fall-through read tables as commands in two scripts, so a
    fall-through is now followed only when its commands all have operand
    types the scripts use.
  - The slums and the Temple of Bane quarter load a band's leader as the
    band's file plus one (ADD 1 and a variable); the reader took only
    numbers, SAVEs and tables.
  - Yarash's pyramid (side 7 ECL16) indexes a table of thirteen with a
    RANDOM 5 that an ADD 7 moves on; the reader's index stopped at 6.
  Four files remain that no script on their side loads, each a version
  of a monster another side loads. The MON slot (12) is loaded only by
  LOAD MONSTER and ADD NPC (dungeon `$1ADF` and `$2737`).
- A temple comment was corrected: `find_entry` searches the 64 entries
  from the last down, so `end_first_kind` meets the last empty entry,
  not the first.

## 19 December 2026: the Overview

The first page became `how-it-works.html`, and a new `index.html` (Overview) gathers the makers, the making, the reviews and the CRPG Addict's replay from the sources listed in `facts.md`, "Overview sources". The reviews' complaints were checked against GEN's tables, the icon editor and AREA before they went into the Overview's table.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
