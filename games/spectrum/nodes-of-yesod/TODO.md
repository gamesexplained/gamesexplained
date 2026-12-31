# TODO — Nodes of Yesod (ZX Spectrum 128K)

- **Audit the main listing.** `parts/main` was annotated afresh on 31 December 2026. A separate checker then sampled 60 of the 543 comments in the three parts and found 6 wrong (10 %, 95 % interval 4.7 to 20.1 %), over the mark of 2. All 6 are corrected, with others like them. An audit reads the rest.
- **Take the names back into the disassembler before exporting again.** The new names and comments are in `symbols.json` and `listing.json` only. The control files in `work/` still hold the first run's, so an export from them would undo the work.
- **Raise the open features.** `features.md` still lists several as open that `facts.md` now settles from the code.
- **Curate the pages (Gold).** The copy is an agent's draft.
