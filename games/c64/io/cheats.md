# IO — cheats

| Effect | Poke | Status |
|---|---|---|
| Ship never hit: the hit flag is read from `$0A48` (0 on every level) instead of `$0448` | `POKE 27015,10` (`$6987`) | live: used to play all four levels |
| Ships never lost: `DEC $0451,X` at `$621D` becomes `LDA` | `POKE 25117,173` | candidate, read in the code |
| Weapon and satellites at 2 after a lost ship (`$61F4`) | `POKE 25076,2` | candidate, read in the code |
| Weapon and satellites at 2 when the ship is launched (`$62DA`) | `POKE 25306,2` | candidate, read in the code |
| Start the game again after entering pokes | `SYS 24576` (`$6000`) | from C64-Wiki |

Level select: stop at `$61B3` and write 0-3 to `$0453` (player 1's
level); live, used for the level screenshots.
