# Dropzone — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Coverage burn-down (step 50, complete at 100 %)

- Figure: **100.0 %** (43430 of 43430 tracked bytes explained; code 21147/21147, data 22283/22283, bare 0) — 28 Dec 2026, after annotation batches 1-60. Work queue empty; symbols.json has 647 comments and listing.json has no uncounted stretches and builds without notes.
- Denominator: 43430 bytes. Regions declared in game.json: video screen $4400 / charset $4800; excludes for low zero page $0000-$003F (6510 port registers + loader workspace), the boot text $0400-$07E7, the runtime screens ($B800-$BBFF, $F000-$F3FF, $F400-$F7FF), the runtime-copied HoF/title areas ($E000-$E7FF, $E800-$EFFF), the dual-use $F800-$FFFF and scratch $5680-$597F; extras for the alphabet page $4300-$43FF, the stratum charsets $6000-$7FFF and the panel font $B000-$B7FF.
- 60-verify sample (seed 20261228): **26 of 60 comments wrong (43.3 %, Wilson 31.6-55.9 %)** — over the mark. All 26 corrected in batch 59 with same-belief comments; recorded in facts.md ("The listing's error rate") and game.json's `accuracy` ledger. Batch 60's contributor-note corrections have not been re-sampled, so this remains the latest measurement.
- **Audit recommended**: a full audit of every comment by fresh checkers. About 90 early comments still carry "being identified" open questions this run did not resolve, and the sample says the error rate is far over the mark.

## Open questions

- What writes the 25 runtime-changed panel-font bytes at $B5C9-$B7C2 (CLOAK bar drawn into the font?).
- $CE00-$CFFF stripe pattern (FF FF 00 00 00 00 FF FF) — flash-effect charset?
- State semantics: state 0 = init, state 3 = life loss, state 4 = hall-of-fame entry (verified); states 1/2/5 mechanisms read but semantics unconfirmed.
- How the terrain codes $C8-$EF are assigned per column and how scrolling works.
- What reads the startup-copied graphics runs at $A700-$A909 and $9CC5-$9CFB (no instruction names them; reads go through pointers), and what the $5B6D-$5B7F structure (markers $7E, stride-3 records, writer at $3131) is consumed by.
- The 156-byte second-stage routine copied to $0333 at startup (orientation.md) never executed in the traced play — which state runs it?
- Which events use the remaining score-table codes, including the zero-award type-$0A path and the 100-500 men awards? The observed Android 50, Planter 150, Nemesite 250 and life-loss +10 mappings are in facts.md, "Score awards".

## Article / discoveries ideas (for step 70)

- The 2010 crack patched the hall-of-fame header string itself: "HALL OF 2010" at $84B4 is what prints; the original "HALL OF FAME" at $3B2B is no longer referenced.
- The title charset at $F800 is assembled at runtime from five sources ($4280, $4300, $B000-$B2FF, $AA00 column strips) — routines $844A/$845D/$8483.
- The observed C64 awards agree with the title screen's Planter 150/Nemesite 250, opposite the manual's 250/150: Planter glyph $2C paid 150; Nemesite glyph $96 paid 100+150 (facts.md, "Score awards").
- The ADM default hall-of-fame entries (all 10,000): ADM are Archer D. MacLean's initials, probably the programmer's prefilled defaults rather than a cracker credit (contributor note; authorship not proven by the image).
- Boot text left in the default screen RAM $0400-$07E7.
