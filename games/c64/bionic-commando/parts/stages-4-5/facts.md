# Bionic Commando: stages 4 and 5 — verified technical facts

Files `4` and `5`, loaded over the engine's stage file at `$7800`-`$BFFF`
and `$EC00`-`$FFBF`. Data only: the stages' code is in the engine
(`stage4_setup`, `stage4_frame`, `stage5_setup`, `stage5_frame`). Facts
come from `work/entry.vsf`, taken just after the load.

## Memory layout

| Thing | Where |
|---|---|
| Tunes 4 (stage 4), 5 (stage 5) and 6 (the ending) | `$782C`-`$83CF` |
| Stage 5's attributes and charset | `$88F0`, `$8A80`-`$90BF` |
| Stage 4's attributes and charset | `$89B8`, `$90C0`-`$96FF` |
| Stage 5's map | `$9700`-`$A37F`; the missile's target blocks at `$995E` |
| Stage 4's map | `$A380`-`$AFFF` |
| Blocks; sprite frames `$B0`-`$EB` (`$EC`-`$FE` empty) | `$B000`-`$BFFF`; `$EC00`-`$FFBF` |

The layout is the engine's stage file's: stage 4 uses stage 1's
addresses and stage 5 uses stage 2's.
