# Knight Lore — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Lives left | `lives` $5BBA (23482), binary-coded decimal: `$09` for nine | live on the port: 0 there, with the next death, ends the game (`test_play.js`) |
| Days passed | `days` $5BB9 (23481), binary-coded decimal: `$00` for none | live on the port: `$39` with the moon about to set ends the game at the next sunrise (`test_play.js`) |
| Charms delivered | `charms_done` $5BBB | candidate: the quest is judged on the count in `charm_judged` $C245, untested |
