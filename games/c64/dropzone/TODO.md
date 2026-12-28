# Dropzone — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Coverage burn-down (step 50, in progress)

- Figure: **57.4 %** (23956 of 41706 tracked bytes explained; code 43.4 %, data 71.0 %) — 28 Dec 2026, after annotation batches 1-6.
- Denominator: 41706 bytes. Regions declared in game.json: video screen $4400 / charset $4800; excludes for the runtime screens ($B800, $F000, $F400-$F7FF), the runtime-copied HoF/title sprite and charset areas ($E000-$EFFF) and the dual-use $F800-$FFFF; extras for the alphabet page $4300, the stratum charsets $6000-$7FFF and the panel font $B000-$B7FF. Bank-1 data $4800-$7FFF and the panel font are typed as data blocks in the disassembler.
- Work queue top (code): $16E1 done, next $2D2D, $A4EA, $2012, $119D, $1F22, $3526, $2224 and the long tail of s_/j_ routines (182 still keep disassembler names).
- Work queue top (data): the $5000-$5FFF sprite/tile page tails ($5280, $59D9, $5BBC stretches marked "being identified"), the world charset fragments past f_4B90/f_4B98/f_4E38/f_4FE3, panel font past $B240.
- Uncounted data (listing.py): 52 stretches, 5936 bytes — boot text $0400-$07E7 (exclude: not the game's), startup-copied stretches in bank 1 and high RAM, undiscovered code at $92B2-$93BD (decodes as 13 instructions), strings at $39E3-$3AA8. Must all be classified before claiming 100 %.
- Code gaps to type: $12D5, $1681-$1682, $20F5-$20F7, $28E0-$28E3, $3CD7-$3CE0, and the jump-table data words $A924-$A9E3.

## Open questions

- What writes the 25 runtime-changed panel-font bytes at $B5C9-$B7C2 (CLOAK bar drawn into the font?).
- $CE00-$CFFF stripe pattern (FF FF 00 00 00 00 FF FF) — flash-effect charset?
- State semantics: state 0 = init, state 4 = hall-of-fame entry (verified); states 1/2/3/5 mechanisms read but semantics unconfirmed.
- How the terrain codes $C8-$EF are assigned per column and how scrolling works.
- The $8588 print routine used by print_crack_banners.
- media.json's open item (the packed PRG) still needs its answer before Silver.

## Article / discoveries ideas (for step 70)

- The 2010 crack patched the hall-of-fame header string itself: "HALL OF 2010" at $84B4 is what prints; the original "HALL OF FAME" at $3B2B is no longer referenced.
- The title charset at $F800 is assembled at runtime from five sources ($4280, $4300, $B000-$B2FF, $AA00 column strips) — routines $844A/$845D/$8483.
- Planter/Nemesite points swap vs the manual (250/150) — code must settle the awarded values.
- The ADM default hall-of-fame entries (all 10,000).
- Boot text left in the default screen RAM $0400-$07E7.
