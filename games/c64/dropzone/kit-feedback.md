# Dropzone — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions. (Interim entries from the orient
step; the retrospective revises this file.)

## Skill text that changed what I did

- `core/10-orient`: "the one to keep is the last, where the game's own code first runs": the game is packed, so the entry snapshot was taken at the depacker's jump ($0815), not at the BASIC stub or the depacker entry, both of which were also captured for reference.
- `c64/tool-vice-mcp`: "Prove the machine is running before you believe a negative result": when the boot sat on LOADING, the PC was sampled inside the KERNAL's load routine before concluding anything, which showed the load was merely slow at normal speed, not stuck.
- `c64/tool-regen2000`: "A JSR into ROM traces the RAM underneath": noted before annotation starts, because this game runs under both ROMs with $01 = $35 and its code sits where the tracer would follow ROM calls into RAM.

## What was changed in the kit

None so far.

## Candidates

None so far.

## Maintainer asks

None so far.

## What cost the most time

Interim: the 41 KB load at normal speed after warp was switched off too early cost a minute of confused probing; the orient recipe now says to keep warp on until the title screen appears.
