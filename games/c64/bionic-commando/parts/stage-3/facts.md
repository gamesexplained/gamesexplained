# Bionic Commando: stage 3 — verified technical facts

Files `2` and `3`, loaded over the engine's stage file at `$7800`-`$BFFF`
and `$EC00`-`$FFBF`. Facts come from `work/entry.vsf`, taken just after
the load.

## Memory layout

| Thing | Where |
|---|---|
| Tune (tunes 4, 5 and 6 all point at it) | `$782C`-`$7E3D` |
| Second attributes and charset (swapped in at map place `$971F`) | `$88F0`, `$8A80`-`$90BF` |
| First attributes and charset | `$89B8`, `$90C0`-`$96FF` |
| Map, 40 rows of 80 blocks | `$9700`-`$A37F` |
| Code: stage frame, setup, four enemy types, the end bonus | `$A380`-`$AA0B` |
| Rows like a map that nothing reads | `$AA0C`-`$AFFF` |
| Blocks; sprite frames `$B0`-`$FE` | `$B000`-`$BFFF`; `$EC00`-`$FFBF` |

## Mechanics

- **The exit.** `targets_left` starts at 2 (`stage3_setup`); each soldier
  of type `$30` (`enemy_target`) shot down takes one off, and at zero
  `stage3_frame` ends the stage.
- **Two charsets.** When the scroll's map pointer reaches `$971F`,
  `stage3_frame` copies the second attributes, then the second charset a
  page every fourth frame, and from then on animates a machine in the
  map (`animate_machine`: five frames out and back, written at `$98BA`
  and `$98CA`).
- **Hatches.** Three map hatches (`hatch_lo`, `hatch_hi`, closed blocks
  4, 8, 8). A crawler of type `$2E` (`enemy_crawler_2e`) waits by its
  hatch, crawls right, crouches and sets the hatch's flag; the hatch
  (type `$2C`, `enemy_hatch`) then opens (block 5), shows its lid and
  drops a block that falls off the screen.
- **Other enemies.** Type `$38` (`enemy_crawler_38`) wanders ledges at
  random; type `$30` patrols and shoots when the commando is level with
  it and in front.
- **The end bonus.** `stage3_bonus` replaces the usual one for this
  stage, with the same sum: 5,000 points plus 100 a second left.
- Stage 3 starts at map row `$46`, and at row `$8C` when its setup runs
  again (`start_rows`).
