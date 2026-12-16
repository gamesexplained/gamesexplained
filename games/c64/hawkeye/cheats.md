# Hawkeye — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Endless lives; the game returns to the title after level 9 and the secret level never opens | Type VALSSPELER on the title screen (sets $98DD, copied to $21B9) | traced |
| Start on level N (1-12) | From a play snapshot with side 2 attached: $0206 = $C0+N-1, PC = $5C00 | tested live |
| The secret level | From level 5 in play: $98DE = 0, $21B9 = 0, PC = $1503 | tested live |
