# Nebulus — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 24 December 2026: from the disk to Silver

chunkypixel supplied an original PAL disk as a G64 image and asked for
Silver, with the web allowed. One agent (claude-opus-5-6) did the work in a
cloud session, with one checker for the sample and one reader for the pages.

**Setting up.** The kit's VICE lacked shared libraries; the Ubuntu packages
were unpacked into `tools/vice-libs` without installing them. All 57 emulator
checks then passed.

**The disk.** The program is one load, taken at its entry at `$8000`. The
media ledger first showed 21 runs of sectors that no directory entry holds.
Following every sector's link gave three files with load addresses of their
own: the loading picture, the main program with each byte EORed with `$C9`,
and the sprites and sound. The decoded main program equals memory at the entry
in all 45,055 bytes. The other tracks were formatted and never written.

**Annotation.** The recorded map of executed code was first polluted by a
crash after a bad poke, and was recorded again from a clean snapshot. The
disassembler kept making symbols out of the operands `sea_draw` changes, and
the export refused each time because it held fewer symbols than the file; a
script deleted them before every export.

**Mistakes the checks found.** The tower times were first misread as growing
from 100 to 170; they go up by 20 to 240. The jump was noted as 10 units high;
it is 9. The sample (seed 52711) found 8 of 60 comments wrong in a detail, all
corrected with eight others like them. Porting the jump for the How it works
page and running it on 4,000 random maps against the game's routine gave 235
differences: a step down that is blocked ends the jump in a landing, which the
comment on `jump_step` had left out.

**The pages.** Screenshots showed faults that the scripts passed: the loading
picture had been decoded as hires when it is multicolour, the letters of
the logo had been set at the wrong spacing, and the text counted seven opponents
beside a table of five. While `features.md` was written, a dozen rows were
marked *live* from memory that `facts.md` lists as read from the code; they were
set back to *confirmed* before the first commit that held them.

**The reader (claude-opus-5-6).** It read the seven tabs at desktop width and on
a phone and reported 20 weaknesses and six missing leads. Six were statements
the code contradicts: a slippery ledge was said to hold a walking Pogo, the
cross to come when he stops climbing, a lower ledge to catch him after a hit,
the clock bug to pay the full bonus, big effects to be one sound on several
voices, and the jump's readout named the wrong ledge. All 26 were taken up. The
ledges, the hit, the robot behind a ledge, the four fish and the lost stage of
the submarine became demonstrations; the first three run the game's own
routines. Two listing comments were corrected on the way (`ledge_ahead`,
`fish_speeds`). The slippery ledge and both tumbles were then seen live.
