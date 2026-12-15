# Tir Na Nog — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/tirnanog.tzx`, 46,758 bytes, SHA-256
`dfe80290bcd8ff3788e06632f3ca823582ee89e22a0f3f8da6dd1c66d874f89c`: the
TOSEC set's "Tir Na Nog (1984)(Gargoyle Games)[aka Arabesque].tzx", the
original Gargoyle Games tape for the 48K Spectrum. It holds four files
with standard ROM headers (`media.json`):

| File | Type | Bytes | Loads at |
|---|---|---|---|
| TIRNANOG | BASIC program | 111 | |
| T | code | 6,912 | $4000 (the loading picture) |
| A | code | 768 | $FD00 (the font, characters 32-127, CHARS = $FC00) |
| B | code | 38,674 | $5E24-$F535 (the game) |

Two other tapes were compared and not analysed: the TOSEC "[a]" copy
holds the same four files, with one byte more at the end of B, and the
Rebound re-release holds the same bytes as the original.

## From power-on to play

1. Start ZEsarUX as a 48K Spectrum through `kit/scripts/tools.py` and
   load the tape with the kit's ZEsarUX client (`smartload`), as
   `kit/skills/spectrum/tool-zesarux` says.
2. The BASIC line runs by itself: `BORDER 0: PAPER 0: INK 0: CLEAR 24099:
   LOAD ""SCREEN$: PRINT AT 10,0: LOAD ""CODE: PRINT AT 10,0: LOAD ""CODE:
   RANDOMIZE USR 24100`. Black ink on black paper hides the ROM's "Bytes:"
   messages.
3. A breakpoint at PC = $5E24 (24100) stops the machine at the hand-over,
   once the whole tape has loaded. The snapshot taken there is
   `work/entry.sna` (48K .sna, SP $5E0A, IM 1, I = $3F).
4. The options screen appears at once. Key 1 starts a game in area 5, the
   Altar of the Seal. `work/play-start.sna` is a snapshot taken in play after key 1.

## Steady state

- Interrupt mode 1, the ROM's own interrupt at $0038: it counts FRAMES
  ($5C78) and scans the keyboard into LAST_K ($5C08). IY stays $5C3A.
- The game's main loop (`main_loop` $F489) runs a pass every fourth frame,
  waiting on FRAMES between passes.
- Code and data: $5E24-$F535, in five groups, each opening with a jump
  table ($5E24, $6CFC, $7B0C, $891C, $DF82). The shapes are $9034-$DF81
  and the world's data $E010-$F394.
- The play buffer is $F608-$FE87: 64 lines of 34 bytes, copied each pass
  to the middle third of the screen (`blit` $F429). It lies over the first
  49 characters of the font block, which `print_char` $8CFE never uses.
- Nothing is loaded after the hand-over; saving and loading a game write
  and read the whole block $5E24-$F535.

## The loader, in a paragraph

The ROM's own loader, driven by the one BASIC line above: no turbo
loader and no protection. The loading picture is shown while the font and
the game load, and `RANDOMIZE USR 24100` starts the game.
