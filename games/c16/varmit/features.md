# Varmit on the Commodore 16

## Sources

Read on 12 December 2026.

- [Players cassette inlay, English face](https://plus4world.com/dl/covers/v/varmit_front.jpg), story, keys, scoring and hints. [Inside face](https://plus4world.com/dl/covers/v/varmit_instructions.jpg), translations.
- [Plus/4 World](https://plus4world.com/software/Varmit), release, PAL 16K, screenshots, restart, ending, high score fix and monitor commands. The catalogue lists several builds. Its two screenshots are saved locally in work/images/.
- [MobyGames](https://www.mobygames.com/game/63483/varmit/), ten pieces per mine, four lives and what survives a death. [Keith Harvey](https://www.mobygames.com/person/459113/keith-harvey/), other work.
- [Zzap!64, issue 28, C16 supplement, page vi](https://plus4world.com/pubs/zzap_c16/zzap_page6.jpg), August 1987, review and price.
- The supplied PRG, PAL C16 in plus4emu. Local captures use the emulator's palette.

## Checklist

| Feature | Evidence and result |
|---|---|
| Grandfather's legacy in the Klondike | Inlay. The 16 mines each have 16 rooms at $33F2. |
| Three galleries, room edges, ladders and walls | $29BB, $29E6, $2E45, $2E93 and $355C–$35FF. The first wall is in mine five. Live in mine eight, the two nearest middle walls stop travel in rooms two and sixteen. |
| Ten nuggets and false gold | $1EFD and $1823. Five prize sets match the gold art at $2278. |
| Port 2 or keyboard | $1709–$177A and $1E65. Live matrix tests include plus for up as well as the printed keys. |
| Four lives and return to entrance | $1F27 and $30AE. Live retry with both objects gone. The first crossing after a loss in mine two replaces the old direction at $2F1E or $2F26. |
| Bats, carts and falling rocks | $1CD3 also selects a loaded tub. It can kill the miner on returning to room one of mine three. |
| Water and time | $3014 gives control to $1A1C at expiry. A rising palette boundary accompanies loss of the life from any floor. |
| Gold 250, fire bucket 100, time × 256, mines × 500 | $186D, $1884, $1B6C and $1670. End tally uses the current sixteen-mine circuit. |
| Contact on the last nugget | $18D1, $1DA8, $30AE and $3090. Live keyboard route through mine one. A spare life gave 5,548 against 4,780 for the safe exit. The last life gave 4,000. |
| High score can fail | $33CD, reproduced with three pairs of scores. |
| Last mine loops | $2945. Forced clearance gave the first layout and a shorter delay under number 17. |
| Monitor changes | **Differs**. Clearing $0336 removed the final score pair. Clearing $0366 triggered the complete-mine test. |
