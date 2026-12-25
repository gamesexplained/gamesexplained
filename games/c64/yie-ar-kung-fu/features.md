# Yie Ar Kung-Fu on the C64

The reference for moves, storyline, five lives and the ten fighters is the revised [Imagine manual in Konami’s Arcade Collection](https://project64.c64.org/Games/KONAMI10.TXT), first game, lines 79–180. Compare [ZZAP! 64, issue 12, page 24](https://www.zzap64.co.uk/magazine/zzap64/12/24), April 1986, and [C64-Wiki](https://www.c64-wiki.com/wiki/Yie_Ar_Kung-Fu). Read 24 December 2026. The screen captures in reference are from this disk. Chain and Blues use injected stage selection.

| Feature | Status | Evidence |
|---|---|---|
| Oolong follows his father, trying to become Grand Master | confirmed | The manual supplies the story. The HUD names Oolong. |
| One or two players | live | Menu Fire on either port. $BE73 exchanges each player’s lives, stage, score and bonus state. |
| Ten opponents in two galleries | confirmed | $A495 points to ten records. Injecting each index into $BDC3 produced Buchu, Star, Nuncha, Pole, Chain, Club, Fan, Sword, Tonfun and Blues. |
| Five lives, eight blocks of energy | confirmed | $BD46 gives four spares. $B819 fills eight cells per side and sets both counters to 15. |
| A hit takes one eighth, according to ZZAP! | differs | $B86C removes a half-cell per call. One exchange can cost multiple units. A decrement from zero reached $FF and set the loss flag in VICE. |
| Movement, jumping, ducking, ten attacks | confirmed | $BB67 reads port 2. $1A99 maps command to pose. $B90C diverts three actions to a leap. See facts.md for the command table. |
| Points per attack | differs | $C64A awards 1,500 for the angle kick that the instructions price at 1,000. Intercepting Star’s projectile showed 001500 with her energy intact. |
| Extra life every 20,000 | differs | Tested 19,500 to 20,000 through 119,500 to 120,000. $C626 missed 100,000. Eight spare lives is the limit. |
| Flawless stage award | confirmed | $A185 adds stage number times 10,000, tested on stages 1, 2, 3, 4, 9 and 10. $A1CD also cashes in unused energy. |
| Weapons and aerial attacks | confirmed | Stage snapshots, the special handlers from $A7C9, star logic at $AFD3 and Fan’s path at $A959. |
| Return to Buchu after Blues | traced | $A202 wraps the index and caps a circuit counter at three. Each stage was exercised separately. No full ten-win route recorded. |
| Music during title, fighting, and ranking | confirmed | The $8000 dispatcher accepts nine three-voice tune selectors. Every command tested by test_sound.js. |
| Published trainer pokes | differs | The three C64-Wiki addresses land on other bytes on this image. See cheats.md. |

## Open questions

- ZZAP! says the opponents get faster on later circuits. The wrap is clear. Which part of a rematch, if any, depends on the circuit counter?
