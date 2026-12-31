# ATF: Advanced Tactical Fighter — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, claude-opus-5-5, Platinum run

**Loading.** ZEsarUX 13.0 could not load the TZX's turbo blocks, so the
analysed state came from SkoolKit 10.2's `tap2sna.py`, which simulates
the loader. Neither turbo block lies in memory as it is on the tape: the
loader turns every bit over (it takes a short pulse as a 1) and XORs
each byte with the high byte of its address, so a search for tape bytes
in a snapshot finds nothing. The loading picture on the Graphics tab is
decoded the same way from block 13, and 6,710 of its 6,912 bytes match
the listing; the other 202 are the bottom row and its colours, which
the security check prints over. A `tap2sna --tape-stop 10` snapshot
showed every colour black before block 13 starts.

**The listing.** Coverage reached 100 % with the work areas
`$5B00`-`$669F` excluded (they hold whatever the image was saved with).
The sample of 60 comments (seed 20261212) found 10 wrong in a detail,
all corrected.

**The port.** Every routine was ported to JavaScript and run alone and in
lockstep with the game on the kit's Z80. The lockstep compares the two
at the start of each pass of the flight loop. The title, the menus, the
reports and the arming screen all come before the first pass, so the
memory comparison never saw them; a screen comparison at every
checkpoint was added to the game's own lockstep (`port/test/lockstep.js`,
the `screens` option). Porting
corrected 8 comments (`port/corrections.md`), the largest being the
enemy-half bug at `$89A0`: the comment had described what the routine
was meant to do.

**The security wipe.** The claim that three wrong codes run the stack
over memory was first written as "about half a second" and "the machine
resets". Run on the kit's 48K machine with a real 48K ROM, the stack
wraps after about 8 frames, the CALL NZ goes to `$EFEC`, and the
processor ends looping in the ROM ($0E38-$0E9A) with the interrupts off.
The page was corrected to that.

**Sound.** The effects' names were first taken from the variables they
set; reading `$C96A` showed effect 4 is a missile's launch (ROM noise)
and the engine plays only on the sound chip. `unusedNoise`'s edges came
11 T-states early against the Z80 until the stamp moved after the OUT.

**Reader review (75-review).** A fresh claude-opus-5-5 reader read every
tab at 1,280 and 390 pixels and wrote `work/reports/reader-review.md`:
11 weaknesses on How it works (one wrong fact: the factories' first
turn), 5 on Discoveries, 2 on Map, 3 on Graphics, none on Play, and 12
findings missing from the leads list. All were settled
(`work/reports/reader-review-settled.md`). How it works gained a
war-turn map held to `$CCF6` byte for byte, an interceptor-reach map, a
live landscape drawn by the game's routines, and Flying and Reports
sections; Graphics now draws every picture at one scale with the targets
by kind and the undercarriage; Discoveries draws `$DB3C` in the sea
force's list. Two comments were corrected (`$7EFE`, `$7F45`). Running
200 wars through the turns alone showed the player's side loses in a
median of 7 turns at ROOKIE, which became the war section's heading.
Kept as they were: the factories' 100 units from the comms bases stays a
Secret (storing their start would have read past the table, so a
mistake cannot be told from the code), and the clipping at `$8105`
stays a lead (only the runway light was seen cut in saved play).

**What went wrong in the run itself.** Commit 1688c98 went in with
`check_docs.py` failing, because the check's output was piped to `tail`
inside an `&&` chain and its exit code was lost; the next commit fixed
it. `rom-excerpt.json`'s reason named the engine for the ROM noise until
the sound was read properly.

**13 December 2026.** The writer of the Overview tab noticed that the
comment at `$D249` named the passability tables the wrong way round.
The code at `$CFC4` takes `$D283` (1, 0, 0, 0: the sea only) for a kind
below `$11`, a sea force, and `$D27F` (0, 1, 1, 1: land only) for a land
force, as `move_cost` at `$D234` does with the terrain costs. The
comment was corrected in the control file and the listing rebuilt; the
port already read the tables the right way.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.

## 31 December 2026: the steward's pass

air asked for the view and the other sections with pictures to come first
on How it works, for names in place of the addresses in the text, and for
plain words for the war's "objects". `names.py` had left the addresses
because it reads "the routine at `$94BF`" as a sentence about memory; the
places that had no label got one. The pages now say bases, forces and
factories, and Discoveries draws the five kinds with the game's symbols.
