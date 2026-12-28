# Dropzone — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Coverage burn-down (step 50, complete at 100 %)

- Figure: **100.0 %** (43405 of 43405 tracked bytes explained; code 21139/21139, data 22266/22266) — 28 Dec 2026, after annotation batches 1-57. Work queue empty.
- Denominator: 43405 bytes. Regions declared in game.json: video screen $4400 / charset $4800; excludes for low zero page $0000-$003F (6510 port registers + loader workspace), the boot text $0400-$07E7, the runtime screens ($B800-$BBFF, $F000-$F3FF, $F400-$F7FF), the runtime-copied HoF/title areas ($E000-$E7FF, $E800-$EFFF), the dual-use $F800-$FFFF and scratch $5680-$597F; extras for the alphabet page $4300-$43FF, the stratum charsets $6000-$7FFF and the panel font $B000-$B7FF.
- The 15 startup-copied stretches (1023 bytes) found by listing.py are now typed, labelled and described: sound data $3D3B-$42FF (from $3CBC-$4226 at the hand-over), graphics $9CC5-$9CFB and $A700-$AAC6 (from $8C33-$99D4), bank-2 sprite shapes $BC50-$BCFF (from $A503-$A5A9). The uncounted note clears on the next listing build.
- Misdecoded blocks repaired in batch 57: the bogus Code blocks at $0000-$000D (port registers/loader bytes) and $A910-$A91D (IRQ vector words $1306/$0C61 + padding, retyped as data); zero-page variables $40-$5A named and described (frame_counter, the $41/$42, $4A/$4B, $4C/$4D, $4E/$4F and $58/$59 pointer pairs, column_index, column_loop_limit, change_latch and others).

## Open questions

- What writes the 25 runtime-changed panel-font bytes at $B5C9-$B7C2 (CLOAK bar drawn into the font?).
- $CE00-$CFFF stripe pattern (FF FF 00 00 00 00 FF FF) — flash-effect charset?
- State semantics: state 0 = init, state 4 = hall-of-fame entry (verified); states 1/2/3/5 mechanisms read but semantics unconfirmed.
- How the terrain codes $C8-$EF are assigned per column and how scrolling works.
- What reads the startup-copied graphics runs at $A700-$A909 and $9CC5-$9CFB (no instruction names them; reads go through pointers), and what the $5B6D-$5B7F structure (markers $7E, stride-3 records, writer at $3131) is consumed by.
- The 156-byte second-stage routine copied to $0333 at startup (orientation.md) never executed in the traced play — which state runs it?
- facts.md correction pending: the play sprite pointers at $47F8-$47FF read 00 00 00 00 49 6C 00 6C, so pointer $6C points at $5B00, not $6B00 as facts.md currently says.
- media.json's open item (the packed PRG) still needs its answer before Silver.

## Article / discoveries ideas (for step 70)

- The 2010 crack patched the hall-of-fame header string itself: "HALL OF 2010" at $84B4 is what prints; the original "HALL OF FAME" at $3B2B is no longer referenced.
- The title charset at $F800 is assembled at runtime from five sources ($4280, $4300, $B000-$B2FF, $AA00 column strips) — routines $844A/$845D/$8483.
- Planter/Nemesite points swap vs the manual (250/150) — code must settle the awarded values.
- The ADM default hall-of-fame entries (all 10,000).
- Boot text left in the default screen RAM $0400-$07E7.
