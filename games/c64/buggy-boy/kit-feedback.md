# Buggy Boy — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "Correct every comment the sample found wrong, and every other comment that says the same thing": after the 20 wrong comments I searched the listing for each wrong belief (effect numbers read as tune numbers, the sprite-byte row arithmetic, near and far swapped) and corrected about 30 more comments that repeated them.
- `70-minisite`: "Find out from the code whether the game can be finished, since a test": I traced the fifth leg's checkpoint to the routine that flashes GOAL! and drew the message on How it works, where it had been listed as code nothing reaches.
- `80-retro`: "first search the web for each question you would leave them": one search showed that Mark Cooksey's music credit belongs to the ZX Spectrum version, which settled half of the credits question before it reached the contributor.
- `tool-vice-mcp`: "A game that runs code under a ROM needs `dump --under-rom`": the game runs code under the KERNAL, and the code map would have typed it as data without the option.

## What was changed in the kit

None. The run met no failure that a script or skill on this branch should
catch; what it met is below.

## Candidates

A routine was written up as unreached because no `JSR` or `JMP` called it
and the code map never saw it run. It was reached all along: the frame
interrupt calls it every frame, and it does nothing until a flag is set,
which only the end of the last leg does. The draft Discoveries section
called it unused code. It was caught when a search for the flag's writers
(`opcodes.py --refs` on the flag's address) found the setter at the end of
the course. A skill would say, in `50-coverage` beside unreached code:
before calling a routine unused, find the writers of every flag it tests
first; a routine gated by a flag that one rare event sets looks unreached
in any short play session.

## Maintainer asks

- **Name a fallback checker when the model the contributor chose for checking has no usage left.** The run chose a stronger model for the 60-verify checker; its first call failed because the account needed usage credits for it, and the run had to decide by itself to check on its own model (claude-opus-5-5, which is proven). `AGENTS.md`, "Another provider's model", already says what to do when a Codex plan runs down ("go on with the next proven model down, and record both ids"); the same sentence in `kit/skills/core/60-verify` for any provider would make the choice the kit's rather than the run's, and would ask the run to record in the sample's row that the checker was the author's own model.

## What cost the most time

The sample check's 20 wrong comments, a third of those drawn: a second,
independent pass over each annotation batch before the sample, on another
model, would have cost less than correcting the beliefs afterwards.

## Operating system and tools

Ubuntu 24.04.5 in a Claude cloud container, x86_64. VICE through vice-mcp
v4.0.0 (`v4.0.0-linux-x86_64-gui.zip`), with the missing libraries
unpacked into `tools/vice-libs` as `kit/c64/INSTALL.md` describes.
regenerator2000 0.9.20 built with cargo into `tools/cargo`. Playwright's
client was installed globally in the container; `kit/scripts/chromium.js`
exports `playwright` as a function, which a one-off script has to call.

## Follow-up run, 18 December 2026

- `70-minisite`: "Every claim shows its evidence: the table, the bytes, the register, the screenshot from `reference/`": I went to the emulator for the tunnel screenshots and found that the routines the listing called tunnels drew water, and those it called hills drew the tunnel.
- `75-review` had passed the old labels: a reader checks the pages against the notes, and the notes carried the same wrong names.

Kit changes: none. Candidate for a lesson: a structure the game draws
into the screen (water, a wall, a tunnel) was named from its code alone,
and the sample in `60-verify` checked comments against code, which agreed
with itself. Watching each object type that has no sprite once in the
emulator, and naming it from what it draws, would have caught all of
them at once.


## The Play tab (24 December 2026)

### Skill text that changed what I did

- `70-minisite/play.md`: lockstep before any page: every fault in the port was found beside the game's own code, and none by looking at the page.
- `75-review`: a reader checking the page against the port's source caught a speed worked out as an eighth where the game reads a table.

### What was changed in the kit

- `kit/lessons/2026-12-24-buggy-boy-play.md`. No script or skill.

### Candidates

- `kit/c64/lockstep.js` has no way to say that an interrupt never
  returns. This game's harness does it with a hook that calls the
  machine's `onTxs` and a comparison that forgives the drawing's bytes
  once (`port/test/lib.js`, `port/test/lockstep.js`). Only this game shows
  it here.

Ubuntu 24.04 in a cloud container, x86_64, two cores, node and the
container's Chromium. VICE was not used.

## The other pages (31 December 2026)

### Skill text that changed what I did

- `70-minisite`: "Show the thing the widget is about": five widgets of
  sliders over drawn rectangles were replaced by the game itself, running
  from any step of any leg with the reader steering.
- `70-minisite`: "draw it from the game's own data in its colours": one
  sheet of every object on every course showed that six of them had the
  wrong name in the listing.
- `60-verify`: "What does the ending really test?": following the race's end
  led to the checkpoint reached on TIME 0, now on Discoveries.

### What was changed in the kit

- `kit/lessons/2026-12-31-buggy-boy-pages.md`. No script or skill.
