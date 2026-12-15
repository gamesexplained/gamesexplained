# Attack of the Mutant Camels — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

Llamasoft's cassette as the Ultimate Tape Archive keeps it:
https://archive.org/details/uta_Attack_of_the_Mutant_Camels_1983_Llamasoft_8843,
`Attack_of_the_Mutant_Camels.tap` (503,304 bytes, SHA-256
`198279b92d716f025d717ae729d25f5d9e2ae84e61510e3f3f756dab1250a827`), kept as
`work/amc.tap`. Two files in the KERNAL's own format, CAMELS and AMC
(`media.json`). The original release, no trainer. A second Llamasoft tape in the
same archive
(https://archive.org/details/uta_Attack_of_the_Mutant_Camels_1983_Llamasoft_16261)
holds the same AMC.

## From power-on to play

1. Attach `work/amc.tap` and start it with VICE's autostart (`tool-vice-mcp`).
2. CAMELS loads and runs: the screen goes black and lower case, and it
   loads AMC with `LOAD"",1,1`, then runs itself again and calls SYS 4096.
3. The hand-over: a checkpoint at $1000 stops the machine as SYS 4096
   arrives. Snapshot `work/entry.vsf` (PC $1000, SP $F6, the vector $0314
   at $EA34), from which the listing is built.
4. The title follows at once. F1, F3 and F5 set the options; fire on the
   joystick in port 1 starts a game. `work/play-sector1.vsf` is a game of
   one player in sector 1, a few seconds in.

## Steady state

The KERNAL, BASIC and the chips stay in ($01 = $37). The interrupt is
CIA 1's timer A, as the KERNAL set it, through the vector at $0314: $EA34
on the title until the first game, then game_interrupt ($1AA8), which
ends at the KERNAL's $EA31. The program is $1000-$38BF and nothing more
is loaded.

## The loader, in a paragraph

CAMELS points the interrupt vector at $EA34, past the KERNAL's clock and
RUN/STOP check, blacks the border and the background, switches to the
lower-case letters (POKE 53272,22), locks the case switch (CHR$(8)) and
loads AMC with `LOAD"",1,1`. BASIC runs the program again from its first
line with its variables kept, so its count reaches 2 and it calls SYS 4096.
