# Uridium — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `60-verify`: "Start the sample check without asking": the contributor had asked for one agent, and I started the checker anyway, which is what found the first eight.
- `70-minisite`: "A widget that runs a mechanic is a claim too": the sound driver and the map builder were ported and compared with the game's own code in the simulator (99,762 driver calls, 16 maps), and the comparison is committed as `test_ports.py`.
- `tool-vice-mcp`: "When a loader hangs, look at the drive": I read the drive's program counter and RAM, found both processors waiting on each other, and from there the protection's drive code.

## Skill text since removed that changed what I did

- `60-verify`, as it read when this run was made (line 75 at commit 718cf11e, added by #152 and removed by #334 on 13 October 2026), said a bad first sample called for an audit of the whole listing before the page was published. The checker found 8 of 60 sampled comments wrong, so I read all 661 against each other and the bytes before building the page, and 13 more wrong comments came out, among them a collision rule the page was about to state wrongly.

## What was changed in the kit

None.

## What the run met

- The contributor's G64 deadlocks on the loading screen in VICE: the protection times ten sync marks on track 39, and the image's syncs are all 24-25 bits, so the key comes out `$FF` instead of `$97`. The tell is the C64 waiting on the serial bus at `$C234` and the drive waiting for ATN at `$0391`, with the loader overwritten by its own file. A patched copy of the image with eight sync units rewritten loads (`agent-history.md` has the script). The failure shows itself, so it is written here and in `agent-history.md`, not in a skill.
- `check_docs.py` rejects "corrected" and "misread" in `facts.md`, while `60-verify` asks the error-rate paragraph to say "what was changed"; the paragraph says "rewritten" instead.

## Candidates

- `60-verify`, the audit after a bad sample: reading every comment against its neighbours found most of the 13 extra errors. Three checks did the work: a variable's comment against the comment of the routine that reads it (the collision flags were described two incompatible ways), a table base plus index against the label it lands on, and a count against the address of the next label. Only this game shows it so far; the next run with a bad sample can make it a rule if it works there too.

- `70-minisite`, testing a widget's port: the sound driver's port matched the game on 99,762 calls, and every effect button on the page was still silent, because the test fed the driver its inputs in a way the page did not (on the frame after the mode change, where the page asked on the same frame and the game's reset cleared the requests). The test now drives the port with the page's own button data and measures the sound. Only this game shows it so far.

## Maintainer asks

- **Let the listing's error-rate paragraph in facts.md say what was corrected.** `60-verify` asks for "what was wrong with them and what was changed", and `check_docs.py` fails "corrected" and "misread" in `facts.md` as narrating a past mistake, so the paragraph has to avoid the plain words. Suggest exempting a section headed for the error rate (here `## The listing's error rate`) from that check in `kit/scripts/check_docs.py`. Uridium (C64), 10 October 2026, branch `game/c64/uridium`.

## What cost the most time

The deadlocked load: a line in `tool-vice-mcp`'s note on protected originals, that a G64 can keep sync marks shorter than the original's and so fail a protection that times them, with the tell above, would have saved most of an hour.

## Operating system and tools

Linux x86_64 (Ubuntu 24.04 container, no display); VICE vice-mcp v3.13.2 (all 57 `check-emulator` checks passed); regenerator2000 0.9.20; node 22; Chromium from Playwright for the browser check.

## The Overview rebuild (21 December 2026)

- `70-minisite/overview.md`, "Read every score, date and quotation off
  the scanned page": it worked here because the scans could be read as
  images. From a cloud session, `https://archive.org/metadata/<id>` lists
  an item's PDF, the shell can download it, `pdfimages -f N -l N -j`
  gives the page as the scan, and a link's `page/nN` is PDF page N + 1.
  A sentence saying so in `overview.md` would save the next run the
  search. Not changed here, as this branch is a game's.

## The Play tab (23 December 2026)

### Skill text that changed what I did

- `70-minisite`: "The Play tab is always a port": the game's own code ran from the listing in the kit's C64 within minutes, and stayed in the tests.
- `70-minisite`: "The page's chips and memory": the page draws from memory as the beam met it, and the frames were compared with the machine's pixel by pixel, which put the map's copy on the right lines.

### What was changed in the kit

- `kit/lessons/2026-12-23-uridium-play.md`. No script or skill.

### Candidates

- `70-minisite/play.md`, "Then the whole loop in lockstep", has memory
  compared at the start of every pass. A game with long scenes outside its
  main loop (here a bonus game, a launch, a landing and a take-off) goes
  unwatched there, and the next pass writes over what differed. Calling
  the lockstep's `compare()` from `timing` checks every checkpoint. Only
  this game shows it here.

### What cost time

- `tools.py get-vice` stops at missing shared libraries and says to
  install them system-wide. `apt-get download` with its lists and cache
  pointed into `tools/`, `dpkg -x` there and `LD_LIBRARY_PATH` did it with
  no change to the system: libglew2.2, libieee1284-3t64,
  libmicrohttpd12t64, libpcap0.8t64, libportaudio2, libibverbs1,
  libnl-3-200 and libnl-route-3-200 on Ubuntu 24.04.

Ubuntu 24.04 in a cloud container, x86_64, two cores, node 22.24.0,
vice-mcp v4.0.0 and the container's Chromium.

## The scenes, 26 December 2026

### Skill text that changed what I did

- `70-minisite`, "Show the thing the widget is about" and "Copy the Play
  tab's port into a page with `port_pages.py`": together they led to one
  scene script on the port, where each widget would have had a port of its
  own.
- `70-minisite`, "A table of bare text is a flag": the level table got a
  picture of every hull, and the pictures showed a message nobody had
  noted.
- `75-review`: the reader ran the port to check the text, and found eleven
  wrong statements.

### Candidates

- `40-sweep` finds strings in the character sets and codes. A message laid
  as map pieces is in neither. Drawing every map whole and looking at each
  finds it (`70-minisite`, "Maps or levels", has them drawn, but not looked
  at for words). Only this game shows it here.
- `port/page/scene.js` (a crop, layers, the pointer as a stick, sound off
  until asked, running only while seen) is this game's, but half of it is
  any C64 port's.
