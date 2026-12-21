# Batman — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Full energy: all four bars full (`energy_bars` `$3B-$3E`, `$3F` full; both parts) | `$3B`-`$3E` = `$3F` | candidate |
| Energy never drains with time and GAME OVER never comes: `check_energy_out` returns at once (part 1 `$0677`, part 2 `$085D`, where it also skips floor 3's gas) | part 1 `$0677` = `$60`; part 2 `$085D` = `$60` | candidate |
