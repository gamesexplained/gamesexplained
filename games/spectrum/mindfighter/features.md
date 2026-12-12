# Mindfighter — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The players' guide that came with the game (Abstract Concepts, 1988), a
  transcription read on 12 December 2026 (World of Spectrum's archive copy).
- The inlay, `reference/inlay-front.jpg`, and the in-game screenshot
  `reference/spectrum-computing-in-game.gif`, from Spectrum Computing,
  saved on 12 December 2026.

"Live" here means seen on the kit's Spectrum (`kit/spectrum/machine.js`,
the real ROMs) in the port's lockstep scripts (`port/test/lockstep.js`),
where every line was also run by the port and the two machines compared.

## Features

| Feature | Status | Where |
|---|---|---|
| Typed commands, "What now?" prompt | live | INPUT_LINE `$7E8F`; prompts are system messages 2 to 5 at random |
| Several commands in one line (full stop, AND, THEN) | live | PARSE_FROM `$77A9`: a conjunction ends a phrase; after AND the verb is kept |
| ALL / EVERYTHING and EXCEPT | confirmed | DOALL `$730B` with NEXT_AT `$76B4`; the story's processes handle EXCEPT |
| IT and THEM; the guide adds HIM and HER | confirmed for IT and THEM | CLASSIFY `$7879`: a pronoun takes the noun remembered; the vocabulary types HIM (noun 29) and HER (noun 30, parts 3 and 4) as nouns |
| Speaking to characters: SAY TO name "..." | confirmed | PARSE `$72C2`, PARSE_SPEECH `$777F` parse the quoted words as a sentence of their own |
| The icon screen: ENTER on an empty line, cursor keys, ENTER | live | ICONS `$87A4`, ICON_LOOP `$87F6`, twelve icons in ICON_TABLE `$89CC` |
| EDIT (CAPS SHIFT 1) brings back the last line | live | INPUT_EDIT `$7F0A`, PREV_LINE `$8ABD` |
| Left and right editing with insert and delete | live | INPUT_KEYS `$7F3C` |
| SOUND / SILENCE: on the Spectrum, the key click | live | F(29) bit 4 set is SILENCE; each key clicks at `$7F6D`, the ROM's BEEPER for 3 cycles at $C8 |
| GRAPHICS / TEXT | live | F(29) bit 6: GRAPHICS `$7B14` puts the picture back above the text, TEXT_ONLY `$7B55` gives its rows to the text |
| SAVE and LOAD to tape | live | `$7DA5` on, header template SAVE_HEADER `$7E27` |
| SAVE and LOAD to RAM | live | A_RAMSAVE `$7B84`, RAM_LOAD `$7B9E`: 512 bytes below the stack |
| The device selector (disc, tape, RAM) | live | an icon that turns the medium RAM, TAPE, DISC; SAVE DISC and LOAD DISC answer "Invalid device! Please select another." on the Spectrum |
| QUIT, with "Are you sure?" | live | A_QUIT `$7018`; what follows is the story's processes |
| SCRIPT / UNSCRIPT, text echoed to a printer | live | F(29) bit 7, PRINTER_ECHO `$6CAB`. The 48K prints on the ZX Printer; the 128K sends to its RS232 port and, with no printer there, waits for BREAK |
| VERBOSE / BRIEF | live | F(29) bit 5: a `$0D` in a description ends it in BRIEF (PRINT_TEXT `$7E51`) |
| INFO (the "?" icon) | live | the story's process for the INFO verb |
| OOPS takes back the last turn | live | A_OOPS `$7AA2`: on the 128K only, 32 turns kept in RAM bank 3 (OOP_SAVE `$7A70`); on the 48K "not available" (system message 9) |
| AGAIN (G) repeats the last command | confirmed | the story's own: process 0 keeps each sentence's words in flags 11 to 17 (COPYFF) and AGAIN's entry runs process 19 on them |
| EXITS, INVENTORY (I), LOOK (L), TIME, WAIT (Z) | live | the story's own processes; the engine gives LISTAT and the exits table |
| The four parts, each loaded from tape | live | LOAD_PART `$7C7F`, the part in flag 58 |
| The 128K's extra pictures | live | PIC_DECODE `$86CB` looks in bank 1 at `$C000` after the part's own list |
| A word from the novel asked for in parts 2 to 4 | confirmed | system messages 160 and 161 of parts 2 to 4: "Please consult the 'Mindfighter' book and enter word ... from line ..."; the book that came in the box was the copy protection |

## Beyond the documentation

- The engine is SWAN, "System Without A Name", by Tim Gilberts, Graeme
  Yeandle and Hugh Hamer-Powell (the guide). Its save header carries
  `TGSWANV1.0` (SAVE_HEADER `$7E27`), a PAW-like database at `$9600`,
  and condacts in the table at `$7495`.
- The text is printed in a six-pixel font of the game's own (`$607C`, a
  bold copy at `$637C`), 40 characters to a line.
- On the 128K, saving a position to tape and then moving to another part
  makes the engine ask for the part's `.B` file by the wrong name: the
  save leaves 34 bytes of workspace that are never given back, and the
  `.B` load builds its name there (`work/finds.md`). BREAK makes it try
  again with the right name.
- On the 128K with SCRIPT on and no printer attached, the first character
  sent to the printer waits until BREAK (ROM 0, `$08A3`).

## Open questions

None for the features above.
