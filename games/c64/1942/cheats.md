# 1942 — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | How | Status |
|---|---|---|
| Pause on the Commodore key | Enter the initials `ESL` in the high-score table | live, VICE and the kit's machine |
| Choose the first stage: hold ← on the high-score screen | Enter the initials `T+Y` (the plus sign shows as ♀) | live, the kit's machine |
| Back to the title | RESTORE | live, VICE |
| Another stage | `$0040` (`stages_left`), 1 to 24, before a stage starts | live, the kit's machine |
| Rolls | `$0070` (`rolls_left`), 0 to 2: how many are left after the next one | candidate |
| Wide gun | `$0097` (`wide_gun`) = 1 | live, VICE |
