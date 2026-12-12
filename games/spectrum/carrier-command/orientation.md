# Carrier Command — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/carrier-command.tzx`, TOSEC's "Carrier Command (1989)(Rainbird)(128K)"
(sha256 `6644919d…348c`), from the Internet Archive's TOSEC Spectrum set of
1 November 2017. The header is a TZX 1.01 file of eleven standard-speed
blocks: a BASIC program `carrier` (68 bytes), a code file `carrier` of 512
bytes at $8000 and seven headerless data blocks of about 16 KB each. It is
Rainbird's own release for the 128K machines (the loader pages the 128's
banks and runs on no 48K machine), with no trainer or crack: the manual-word protection
is in place and works.

The emulator check (`tools.py --platform spectrum check-emulator`, 12
December 2026, ZEsarUX 13.0) passed 47 of 50. It failed count-while-running,
load-keeps-frame-phase and warp, each covered by a workaround in
`kit/skills/spectrum/tool-zesarux`; none of them stopped this run.

## From power-on to play

1. Start ZEsarUX as a Spectrum+ 128K (`tools.py zesarux --emulatorspeed 5000`
   loads the tape in about 100 seconds), insert the tape and choose Tape Loader from the 128's menu.
2. The BASIC program (`10 CLEAR 32767: LOAD ""CODE: RANDOMIZE USR 32768`)
   loads the 512-byte loader, which shows the loading picture and loads the
   seven blocks into the banks. The game starts at $84D0.
3. The protection asks for PAGE, PARA and WORD of the mission manual. The
   word it expects is in memory: the pointer at $C176 (bank 7 paged in)
   names it. Pressing its letters and ENTER on the keyboard matrix
   works; ZEsarUX's `type_ascii` reset the machine both times it was tried. Two wrong answers clear all memory from $4000.
4. The title screen turns a 3D carrier; A starts the action game, S the
   strategy game, O the options. This run took A.
5. Snapshots, all in `work/`, SNA 128K: `protect.sna` at the question,
   `title.sna` at the title, `action-start.sna` at the first pass of the
   action game, and `entry.sna` at the loader's hand-over to $84D0, the one
   the listings are built from, because it holds every bank as the tape
   left it.

## The parts

The game is one load, into five of the 128's eight banks of RAM plus the
two that are always in view (5 at $4000, 2 at $8000). Bank 0 is paged at
$C000 for almost all of play, so the main part is the 48K view
$4000-$FFFF with bank 0 at the top; the others are parts of their own,
made by `kit/spectrum/banks.py`:

| Part | Holds |
|---|---|
| `main` | banks 5, 2 and 0: the screen, the code below $C000, the far-call switch at $8A02, and bank 0's code |
| `bank-03` | bank 3 |
| `bank-04` | bank 4: the screen copier and more |
| `bank-06` | bank 6: the world's objects and the islands' code |
| `bank-07` | bank 7: the protection and its word table |
| `bank-01` | bank 1: nothing loads it; the game uses it as a work area |

## Steady state

Interrupt mode 2, I = $83, every byte of the table at $8300-$8400 $85, so
every interrupt goes to $8585. Port $7FFD holds $10 in play (bank 0 at
$C000, the normal screen, the 48K ROM). Code in another bank is called
through $8A02, which takes the bank and the address from the three bytes
after the CALL, pages it in and puts the old bank back. Nothing is loaded
after the start.

## The loader, in a paragraph

The 512-byte code at $8000 sets the 128's paging, then loads seven
headerless standard-speed blocks through its own copy of the ROM's tape
routine, from a table at $8049: bank 7, bank 6, bank 5 (the loading
picture and the code from $5B00), bank 4, bank 3, bank 2 from $C200
(15,872 bytes that become $8200-$BFFF) and bank 0. Bank 1 is skipped. It
then pages bank 0 back in and jumps to $84D0.
