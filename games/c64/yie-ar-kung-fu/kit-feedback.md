# Yie Ar Kung-Fu kit feedback

## Skill text that changed what I did

- `70-minisite`: "Start with an informative case." The Star demonstration opens at the award, with both the points and the opponent’s energy visible.
- `60-verify`: "A test must contain cases that have to succeed." The stick test checks both a missed request and a successful one.
- `20-features`: "Read the manual, box copy, in-game instruction screen, a wiki page" led to comparing the revised move diagram with the awards in the game.

## What was changed in the kit

None. The experiment keeps all shared files fixed.

## Candidates

The C64 listing decoder cannot yet type opcode $B3. The mirror routine includes twelve B3 F0 pairs. The execution map and CPU identify LAX ($F0),Y. Each pair is explained as bytes for now. A decoder entry and a listing regression test would allow these instructions to be displayed normally.

## Maintainer asks

None.

## What cost the most time

A prebuilt Linux regenerator2000 package would have avoided a 16-minute local build.

## Environment

Debian 13 on x86_64, VICE-MCP 4.0.0 with a virtual display, regenerator2000 0.9.20, Python 3.12 and Node 24. The emulator passed all 57 checks.
