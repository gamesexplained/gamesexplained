# Renegade — cheats

Pokes worked out from the code. The failure of the two-NOP version was seen
in VICE on 16 December 2026 (two forced levels went back to the title), and
explained by the code at `lose_life` (`$A4B8`).

| Effect | Poke | Notes |
|---|---|---|
| Infinite lives | `$A4CB` = `$A5` | turns `dec $21` into `lda $21`. Replacing it with two NOPs does not work: the BEQ after it then tests the flags `wait_music_end` left, Z set, and every death ends the game |
| Infinite lives (other way) | `$A4CD` = `$EA`, `$A4CE` = `$EA` | removes the BEQ to game over |
| Start on level N | see `orientation.md`, "Reaching the other levels" | |
| Clock stopped | `$14` = `$80` | `timer_tick` does nothing while bit 7 is set |
