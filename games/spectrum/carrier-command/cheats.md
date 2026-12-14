# Carrier Command — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| The hidden language menu shows before the manual's word | bank 7 $C2BD = 0 (the JR at $C2BC falls through) | live (`port/scripts/discoveries-data.js`); French and German can never pass the check |
| A lost craft sounds the 96-frame alarm the code meant | $9050 = 3 (the JR at $904F lands on the store at $9054) | candidate |
