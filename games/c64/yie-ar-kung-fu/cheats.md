# Yie Ar Kung-Fu on this disk

[C64-Wiki](https://www.c64-wiki.com/wiki/Yie_Ar_Kung-Fu) describes a trainer and three POKEs. The supplied disk boots straight to the game. Its loader and code layout matter.

| Claim | Address in this build | Check |
|---|---|---|
| Unlimited energy | 47270 ($B8A6) | The branch after DEC, three bytes beyond the decrement. The proposed $AD changes instruction length. |
| Invincibility | 36445 ($8E5D) | Inside the music driver’s command table. |
| No enemies | 41603 ($A283) | The INY in the gallery path. |

These are static comparisons. None of the published patches was applied. For a controlled fight, a debugger can set $A070 to 15 at $A09D to refill Oolong’s counter. This is a candidate only. The bar tiles change separately.
