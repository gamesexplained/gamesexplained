# A View to a Kill — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 30 September 2026, the Silver run

- The disk is a crack: a BASIC menu and five packed files. Each file was
  autostarted by name after a hard reset and stopped at the packer's jump
  into the game. Running each packer in `kit/c64/cpu6502.js` over memory
  filled with `$00` and then `$AA` showed that files 1 to 4 write all of
  memory from `$07E8` and file 5 only `$0800`-`$80FF`. Without that, the
  finale's stale half (bytes like Paris's code) would have been read as
  the ending's own.
- The kit had no notion of a game made of several programs, so the run
  added one (`parts/`) before annotating. Five agents, one per part, each
  had a disassembler of its own in a separate network namespace.
- The brief guessed that the codes might carry a result from play, or be
  the crack's addition. Every agent found the code shown at its end to be
  fixed text, and the flag `$1BA0` read once, at the end. That turned the
  question round: the prompt is not a level skip, since without the code
  City Hall and the mine cannot be won. Tested live by setting the state
  and running the end tests.
- City Hall's agent traced a branch into the middle of an instruction on
  a burning room; setting Bond's room on fire in the emulator confirmed
  it, down to the undocumented `SLO`'s write.
- The intro's credits race was suspected from the code and caught once in
  four boots started a tenth of a second apart.
- Paris once seemed to start stuck after fire was held for a second.
  Held for 1.2 s in a second try it started normally, so the orientation
  now says only what was seen, and it is listed as open.
- The mine's agent put ILVCT one byte late (`$0AFF`); the image has it at
  `$0AFE`-`$0B02`, and the symbol was moved.

## 7-8 October 2026: the original disk

Euan supplied Domark's uncracked PAL disk. Each part was loaded from its
menu, dumped in play and compared with the crack's listings code byte by
code byte, counting a byte as different only when it differed from every
snapshot of the crack. The findings went into `facts.md` ("The original
disk") and the About tab on a new branch, since the first pull request had
merged. They settled one open question: the code prompts are the game's.

## 8 October 2026: the original disk becomes the copy described

Euan asked for every fact to come from the original, with the crack named
only as a second copy. Each part's annotation log was replayed onto the
original's entry snapshot and the differences re-annotated by hand, from
lists of code and data bytes that differ (`relog` of the crack's log with
drops and additions, then a fresh disassembler per part). Two first-pass
claims about the original were wrong and were corrected in place: its
Paris instruction page has interrupts off and no music, and RESTORE is
not set up in City Hall. Disassembling the mine's new menu screen traced
its `JMP $EA31` into the tune under the KERNAL; marking `$E000`-`$FFFF`
as bytes again fixed it. A first live test that jumped straight into
City Hall's furniture drawing for room 38 ended at READY; running the
real left exit from room 39 instead drew the room and play went on. A
test that skips the caller's set-up can fail where the game does not. The intro's credit
stall did not happen in four boots of the original, which reach the
store with the beam near line 25 each time. Screenshots that differ were
retaken, and the Paris and mine maps redrawn from the original's data.

## Typed data no label reached (22 October 2026)

#455 made the ledger count typed data, and bytes under a line comment,
that no label reaches, and the mine's listing then left out 44 bytes
(#475). 29 were the zeros from the end of `hazards_and_belts` to
`$2CFF`, which its comment mentions but its block did not reach; a line
comment at `$2CE3` now describes them. The other 15 already had
comments and only needed the listing rebuilt.

The disk from the C64 Preservation Project has the same SHA-256 as this
run's. The mine's snapshots were made again from it by the route in
`orientation.md`, with the part's file taken from the image by
`kit/c64/disk.py extract`. Play differed from the listing in 69 bytes of
variables, sprite pointers and screen, which were written back from the
earlier listing into `parts/mine/work/play.vsf`; the unpatched snapshot
is `parts/mine/work/play-raw.vsf`.

The mine walkthrough on Maps (9 November 2026, before the Gold pull
request). A model of Bond's moves (jumps, falls, ladders, the rope,
belts and the lift), measured in VICE, planned each walk, and a closed
loop in VICE played the first five stops with the joystick. Three things
broke the loop and are worth knowing: a fall's sideways drift slows
after a count taken from `idle_timer` (`$1B66`), which idle_anim counts
round from 7 to 1 all the time, so the same step off a ledge lands in
different places; the conveyor belts carry Bond faster than he walks
against them; and the probes look only at Bond's columns +1 and +2, so
his left column may overlap rock. After the plank, each stop was checked
instead by moving Bond beside it the way `winch_down` does (map_view,
map_col, map_row, fine scroll 2 and 7) and using the panel. The checks
found that the helmet by the start can never be examined, that the
helmet count starts at 2 so the hazard freeze cannot happen, and that the
number 7 lies in a pit whose floor (rock fall 14) has to be blasted. The
steward reviewed the planned walks on 9 November 2026: they jumped over every
falling-rock column, because the model charged each hazard step as if the
rock were always lit, and one fall passed through rock by a game bug the
steward knows (stuck in the ground, jumping through rock), which he does not
want used. He then supplied his own recording of a complete play from 2021.
It overturned two findings: he climbs out of the number 7's pit on a rope,
so it is not a dead end, and he enters the digits in the detonator's cave
after WINCH DOWN, never laying the plank. The walkthrough was rebuilt from
that recording: Bond's place in each quarter second was found by matching
the playfield's rock to the map (an FFT correlation of the two masks), the
stops were read from the panel, and the model only joins waypoints where
the match is unsure, as in the long bottom corridor, whose repeating
pattern lets the match slide sideways. The
scripts are kept outside the repository, with the contributor's project
files; `test_mine_route.py` checks the published route's stops against
the game's rules from the listing.

The Graphics tab was added on 14 December 2026 as a catalogue: one row
per graphic in each of the five programs, with its address range and a
picture drawn by `graphics_catalogue.py`. At the steward's request the
pictures are drawn from the cassette release, each program as it loads,
which also avoids the states play leaves in the listings' snapshots (the
gun barrel already red, the Paris map's arrows cleared, the mine's
animated characters mid-step). The cassette was decoded from its turbo
blocks (pilot $61, sync $DE, a pulse over 400 cycles a 1 bit; the kit's
`tap.py` takes them for a page format and misreads them) and compared
with the disk's listings byte for byte: every graphic sits at the same
address with the same bytes except City Hall's Bond ($2000-$307F), the
shapes $C2-$CF (the disk's detail overlay and menu shapes; unused
on the cassette, whose energy figures are built from $8999-$8B98 into
shapes $D0-$D3 at $3400), the font, the torch, the full bucket
and the screen's gauge box. Colours come from the code that sets them
(the `LDA #`/`STA $D0xx` pairs and the routines' comments); where a
colour comes per cell from a table, the sheet picks one and says so.
May Day's mine colours are the ones seen in play, since the mine never
sets them.

On 15 December 2026, at the steward's request to use one reference
everywhere, the whole site moved from Domark's disk to the cassette.
`tape_snapshots.py` lays every byte the tape loads over each listing's
memory and writes `work/tape.vsf`; `listing.py` rebuilt all five listings
from those. The code that differs was re-read and re-commented: the
intro's credits (80 lines, ending "RESET MACHINE AND....LOAD YOUR FIRST
MISSION....", then a tape load at `$C4A7`), the music's alternating three-
and two-frame steps in every driver (the port in `reference/avtak-music.js`
changed and re-checked write for write against the cassette's driver run
in `kit/c64/machine.js`), Paris's working locator, City Hall's energy
figures (`$8900`-`$8B98`), two-sprite Bond, unused shapes `$C2`-`$CF` and
missing ABORT screen, and the mine's ABORT and RESTORE restarting at once.
One coverage range from the disk cut the intro's last credit string
short; its start moved to `$94AF`. Running the cassette's mine end routine
in the simulator showed that only IL of the code ILVCT fits in its text:
the copy runs on into the next routine's bytes. Pages that described the
disk's behaviour were rewritten for the cassette, and the disk's
differences gathered on the About tab; the intro's last credits picture was
redrawn from a simulator run of the cassette's intro, and City Hall's
pictures taken from the cassette in VICE.

The mine's short end code was then seen live: VICE 4.0.0 loaded the mine
from the cassette's .tap (fourth file), was sent to `$0A00` from its code
prompt, and showed IL and the same stray characters as the simulator.
