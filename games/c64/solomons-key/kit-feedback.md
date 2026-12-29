# Solomon's Key — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

Run: Bronze, 2026-12-20/21, branch `game/c64/solomons-key`. Model: Mistral
5 Flash (Preview)[max] (not on the proven list; the game waits on the
maintainer's check in `kit/CHECKING.md`). Tools: VICE release v4.0.0
(`v4.0.0-linux-x86_64-gui.zip`) through vice-mcp, regenerator2000 0.9.20,
on Linux 7.0.0-44-generic x86_64, Python 3.14.4. `check-emulator`: 57
passed, 0 failed.

## Skill text that changed what I did

- `tool-regen2000`: "A placeholder operand sends the tracer into zero
  page": the dispatch at $294F builds its JSR target from tables and
  assembles as `JSR $0000`; the tracer had followed it into zero page, and
  I set those blocks back to undefined instead of reading them as code.
- `10-orient`: "A packed program may pass through several hand-overs
  (depacker, copier, start-up): the one to keep is the last": the game
  reaches its init through four
  stages (boot depack, cracktro exit stub, second loader, main depack), and
  I kept the last one, the depacker's `JMP $080F` at $012B.
- `10-orient`: "If a key press seems not to register, hold it far longer
  than feels sensible before concluding anything": two SPACE presses were
  lost while the cracktro was still initialising; waiting for its PC range
  to settle first fixed it.
- `tool-regen2000`: "The flow tracer can wander into text": before
  exporting I checked every string the sweep found against the code blocks;
  the boundaries were exact and no string sat inside code.
- `tool-vice-mcp`: "Every MCP call stops the emulated machine for a
  moment": set the polling intervals in the boot and transition PC traces.

## What was changed in the kit

- `kit/lessons/2026-12-21-solomons-key.md`: new lesson file (hand-over
  technique on packed games, frame capture before charset work, sampled
  registers on multiplexed displays, proving an interrupt handler runs).

## Candidates

- A hand-over hunt on a multi-stage depack chain cost the most time in
  this run (about 40 minutes). `10-orient` step 4 says to put "a stopping
  checkpoint on the game's first instruction" but not how to find that
  address when loaders and depackers run in between; my first approach
  (an exec checkpoint on a range) fired on every loader instruction and
  stalled the transition. The lesson file now carries the technique; the
  next run that meets a packed game can turn it into a line in
  `10-orient` step 4.
- The interrupt investigation reached the wrong conclusion and cost a
  correction session: $0314 held $EA31, which reads as a handler
  address, and hit counters on $EA31 and $FF48 stayed at zero, so the
  run concluded the game polls and uses no interrupts. It does use
  interrupts — a four-band raster IRQ at $1569 — because $01=$35 banks
  the KERNAL out and the CPU vectors through RAM $FFFE, which was never
  read; the counters watched addresses real interrupts never pass.
  `10-orient` step 3 says "a vector pointing into RAM is the game's own
  handler; that handler is the spine of the engine". Worth adding: when
  the KERNAL is banked out, read the RAM hardware vectors
  ($FFFA-$FFFF), and prove the handler runs with an exec breakpoint at
  the vector target — hit counters at KERNAL addresses measure nothing
  (now in `kit/lessons/2026-12-21-solomons-key.md`).
- `vice_registers_get` reported `I: False` at stops taken where the
  run assumed interrupts were disabled, which cost confusion during the
  interrupt investigation. Resolved in the correction session: the
  readout is fine — init's `CLI` at $0823 re-enables interrupts, and a
  sample caught mid-handler reads `I` set because accepting an IRQ sets
  it. The confusion came from the wrong assumption, not the tool.

## Maintainer asks

None.

## What cost the most time

The hand-over hunt: a line in `10-orient` step 4 saying to map the
transition with a PC trace and then arm a single address outside the
loader's ranges, rather than a checkpoint on a range, would have saved
most of it (now in `kit/lessons/2026-12-21-solomons-key.md`).

A read helper that disassembles every address it is given is dangerous:
this session's queue-read probe disassembled a mid-instruction address
($3E2A) and a data table ($19C7), which corrupted the disassembler's
block structure until symbols_export.py refused to write ("this export
holds less than the file it would replace"). The recovery (stop r2000
--force, restart on the snapshot — a restarted session rebuilds from the
last export — then re-apply the session's apply file) worked cleanly, but
cost most of an hour. A skill clause in `50-coverage` or the tool notes
saying "disassemble only verified routine starts; read data with
read_region alone" would have prevented it. Related: VICE load
watchpoints catch CPU reads only, never VIC DMA fetches, so sprite and
bitmap data never fire them — worth a line in the c64 tool notes too.

## Session 11 addendum (2026-12-22) — lesson candidate for the final retrospective

Not yet promoted to `kit/lessons/` (this pull request already carries its
lesson file; the final retrospective should add it as its own entry):

- **Consult the platform reference's worked examples before recalling a
  register map, and prefer the emulator's internal state over a bus
  readback.** The VIC-II sprite position registers are interleaved X,Y
  pairs ($D000+2i = sprite i X, $D001+2i = sprite i Y); a recalled
  "grouped" map made a correct band copier look like a bug for hours.
  The c64-reference settles it in one line (a write to $D208 lands in
  $D008, sprite 4's X), and `vice_vicii_get_state` reports the internal
  sprite positions directly. A store watchpoint on the register range
  also settles who writes what in one run.
- **Template-match sprites with the emulator's measured palette and the
  verified multicolour mapping** (%01→$D025, %10→sprite colour,
  %11→$D026 for sprites), not a recalled palette or mapping; two earlier
  match attempts failed for exactly these tooling reasons while the
  sprites were rendering perfectly on screen.
