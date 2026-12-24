# On-Court Tennis — cheats

Pokes that change the game within its own parameters. *Model* means tested
on the kit's model of the machine running the game's own code.

| Effect | Poke | Status |
|---|---|---|
| Bring back the deep shot | `$A282` = `$87`, `$A288` = `$86` | model |
| Keep the computer at its lowest skill | `computer_skill` (`$08A5`) = 0, held | model |
| Nobody tires | `player1_fatigue` (`$0888`) and `player2_fatigue` (`$0889`) = 0, held | model |
