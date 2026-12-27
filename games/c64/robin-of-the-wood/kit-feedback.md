# Robin of the Wood — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `tool-vice-mcp`: "Do not wait for them, or restart the emulator hoping they appear": the `vice_*` tools were not in this session's tool list at all, so every call went through `kit/c64/vice.py` over HTTP from the first one, and no time went into looking for the MCP registration.
- `10-orient`: "read `$01` (on the C64) at the stop": reading it gave `$05`, which explained why `$0314` held a graphics address and sent the reading to `$FFFE` instead. Without it I would have disassembled sprite data for an hour.
- `c64/steps`: "a `.vsf`, saved by VICE without ROMs (`tool-vice-mcp`)": the snapshot was saved with `include_roms: false` and is 193 KB.
- `12-media`: "A machine whose kit has no reader, `kit/<platform>/media.py`, has no ledger": the C64 reader exists but has no `.t64` reader, so `media.json` holds the unread note, the tape's single file is listed by hand in `orientation.md`, and no time went into forcing the ledger.
- `tool-regen2000`: "Its native HTTP server binds port 3000 with no option to change it": started with `tools.py r2000 <snapshot>` and never fought the port.

## What was changed in the kit

- `kit/c64/INSTALL.md`, "The v3.13.2 zip needed nothing outside that set": says that the v4.0.0 release also needs `libportaudio.so.2` on Ubuntu 26.04, that 24.04's `libportaudio2` lives in `universe` and its `main` path 404s, and that the release then passes 57 of 57 with both packages in `tools/vice-libs`. This run spent about ten minutes on the 404 and on the second missing library.

## Candidates

- The kit has no `.t64` reader: `kit/c64/media.py` lists a `.t64` as unread, and a tape image in that container is the commonest form a Gamebase64 C64 release takes. This run's ledger is empty because of it, and the tape's own blocks and turbo format could not be examined. Another game in `games/` would have the same shape as soon as a contributor supplies a `.t64` rather than a `.dap` or `.tap`.
- **A counting checkpoint has to be armed on a stopped machine, and few at a time.** Two attempts at a census of the 89 stretches the listing does not count gave different answers before the third agreed with itself. Arming 89 load checkpoints at once starved the emulator, so stretches came back quiet that were busy; and arming on a running machine misses the reads in the frames right after a snapshot loads, which is where a screen redraw lives. Pausing first and arming ten at a time turned four stretches from "not identified" into code and one from silent into read. `tool-vice-mcp` says a checkpoint can fire with neither ignore nor condition in place on a slow host, but not this: that a census wants a stopped machine and a small batch.
- A screen that is waiting on a keypress reads exactly like a screen that has finished a load: two title screens here cost about two minutes of "wait and see" twice over. `10-orient` says to press whatever starts the game, but not that a still screen after a load is the normal state rather than a fault.

- **A project file left older than `symbols.json` makes every export refuse, and the
  message does not say how cheap the fix is.** `tools.py r2000 <game>/work/<slug>.regen2000proj`
  started happily on a project the previous session had not saved after its last
  annotations, so the session held fewer labels than `symbols.json`;
  `symbols_export.py` refused, correctly, naming 21 labels it would have lost.
  `tools.py stop r2000 <folder> --force`, `symbols_import.py <game> <snapshot>`, start
  again and re-apply the annotation file lost nothing and took one minute. A line of
  `tools.py r2000` that compares the project's mtime with `symbols.json` and starts
  from `symbols_import.py` instead would save the next run the detour, and the
  export's message could name that command.

- **The coverage figure is bytes, but the remaining work is comments.** At 93.4 %
  the game has 2,884 bare bytes in 254 runs, an average of 11 bytes a run, and 251 of
  those runs begin at their own symbol. So the last few per cent cost one reading each
  however small the run is, and the queue's "largest runs first" order stops being the
  useful order: two recent passes cleared about 410 bytes each (roughly 40 bytes a
  comment) while the tail offers 11. `50-coverage` could say that, and could print a
  second column - comments the figure still needs - so an agent can tell a queue of
  twenty 60-byte tables from a queue of 250 one-byte operands.
- **What would turn the operand-byte tail into review work.** Most of the 254 runs are
  a byte or two inside a routine that patches itself: `$B5A7` is the operand of the
  `lda` at `$B5A6`, `$C3C7` of the `lda` at `$C3C6`, `$419D`/`$419E` of the store at
  `$419C`. For each one the work is identical: find the instruction the byte belongs to,
  find the instruction that writes it, name the routine round it. A script that printed
  those three things for a range of addresses - one line a symbol - would have halved
  this run's reading, and it is the same script the references search in `steps` already
  half describes. Doing it by hand 254 times is where the next ten passes go.
- **`coverage.py --live` and `symbols_export.py drop_strays` would have saved the
  housekeeping.** Eleven tables here had been split at their first byte and named
  `f_XXXX`, and each split cost a comment on the fragment until it was folded in by
  hand; the export's own `drop_strays` is written for exactly that shape. The session
  had no Regen2000 running (the tools are stopped between passes), so every annotation
  went into `symbols.json` by hand and the listing was rebuilt from the snapshot, which
  is correct but slower than the loop `50-coverage` describes.

## Maintainer asks

- **Teach `kit/c64/media.py` to read a `.t64`.** `media.py` answers "not listed (the kit has no reader for a .t64 yet)" for the commonest Gamebase64 container, so a C64 game supplied that way gets an empty `media.json` and cannot answer the Silver row that asks every item on the media to be answered. The format is 64 header bytes, 32 bytes per directory entry and one load address per file; `work/mapfile.py` in this game's folder reads it in forty lines and could be the start. Cost: the whole media step of this run.
- **Add `libportaudio2` to the Ubuntu 26.04 note in `kit/c64/INSTALL.md`.** It is now in the file (see above), but the passage that lists the `apt-get` line for the release still names only the 24.04 set, so a reader who skips to it will miss the second package. A maintainer may prefer one sentence in both places to the note added here.

- **Add a symbol-work helper to `kit/scripts/`.** Something like
  `coverage.py --needs` that, for each bare run, prints the symbol at its address, the
  instruction the bytes belong to, every instruction that writes that address and the
  commented routine round it. Every one of this game's last 254 runs needs exactly those
  three facts, and gathering them by hand is the whole cost of the remaining passes; the
  pieces exist in `kit/cpu/opcodes` and in the references search `c64/steps` describes.

- **Count an Undefined block that holds bytes.** What we did: ran `coverage.py` and `listing.py` on this game after the audit. What we expected: every byte the game reads to be counted, or listed as uncounted. What happened: `$9C80`-`$9C8F`, the two eight-byte pictures of the bow's arrow, sat in a block typed Undefined in `symbols.json`; the ledger counted the game as 100 %, the queue never showed the block, and the listing left the bytes out until the block was labelled. Why we think it happened: an Undefined block is left out of the ledger and the queue whatever its bytes are. How we checked: the block's bytes are `00 00 00 00 00 FF 00 00` twice, and `aim_object` at `$9C90`, the routine right after them, patches their address into its own code. A possible fix: treat an Undefined block that holds a non-zero byte, or whose address an instruction names, as uncounted data in `coverage.py`, and print it in the queue.

## What cost the most time

The `.t64` having no reader: with one, the media list, the file-to-memory map and the guess at what the loader does would have come from the kit rather than from a hand-written parser.

## What the 18 December 2026 coverage pass asked for

- **A fragment-chain line in the work queue.** `50-coverage`'s advice that
  "a description belongs to a routine, not to every branch target inside
  it" has a data-side twin that costs far more: an automatic data symbol
  *is* a boundary in `ledger.py` (`BOUNDARY_TYPES` includes `Field` and
  `AbsoluteAddress`), so a table the disassembler cut at a byte an operand
  named costs one comment per fragment. This game's queue hid thirty such
  tables behind single rows: `$CA43` was four `Field` symbols fourteen
  bytes apart, `$696D`-`$69A9` four twenty-byte blocks, `$C81B`-side
  pictures three fragments each. The queue should print, under each run,
  the chain of symbols inside it. Deleting the fragments and describing the
  table once closed about 300 bytes in the time one cluster of comments
  took, and no rule in the skill says which of the two fixes is wanted.
- **A block splitter.** When a symbol needs the long reach, `ledger.py`
  gives it only if `typed[a]`, so the block has to be typed - and typing a
  block types every byte in it. Typing the 608-byte block at
  `$C81B`-`$CA7A` to describe 56 bytes of it turned 350 bytes bare at once.
  `symbols_import.py`/`symbols_export.py` have no "split this block here",
  and a hand edit to `symbols.json` that needs one is a place to lose an
  afternoon: `block.py` in this game's `work/` is twenty lines and could
  live in `kit/scripts/`.
- **The "data the ledger cannot see" list wants the same context.** It
  prints 25 rows with a reason and no address of the block or of the symbol
  before it, which is what decides the fix. Printing, per row, the block it
  lies in and the symbol before it would have saved reading `ledger.py`.
- **Two of the rows were code, and the queue never said so.** `$9CF2`-
  `$9D43`, the bow's whole attack, and `$95DC`-`$9604`, the decoder's
  width-4 tail, were reached only by a `jmp` whose operand the game
  patches, so no cross-reference names them and both sat as untyped bytes
  that "decode as instructions". A `listing.py` hint that a stretch on the
  uncounted list *decodes* as valid code and is the target of a patched
  jump would have pointed at them before the last pass.
