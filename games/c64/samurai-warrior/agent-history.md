# Samurai Warrior — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## The run (15-16 December 2026, claude-opus-5-5)

- The released disk resumes a picture of memory taken at the title, so
  the listing comes from that hand-over (`work/entry.vsf`). The game's own
  cold start at `$3800` is still there and sets every variable itself, so
  the port's tests start from it on the listing's memory (`port/test/lib.js`)
  and need nothing from `work/`.
- The game checks each key twice, once with each port of CIA 1 driven
  (`keyscan_verify`). The kit's C64 answered only the usual direction, so
  no key worked in the tests. `kit/c64/machine.js` now answers both, with
  its own test.
- The sample of 80 comments found 21 wrong. The figure-script generator
  had three faults; it was fixed and all its comments written again. The
  Play port, run in lockstep with the game, corrected 24 more.
- **A wrong claim from a bad call injection.** To give Usagi an event in
  a test, the first try pushed a return address onto the stack and
  jumped. A was left changed when the main loop resumed at its pass
  check (`$386D`), `$17` took a large value, and the loop ran many passes
  in one frame. The atonement then seemed to follow the child's thanks,
  and a section was drafted on it. The fix: run to a pass, save the
  registers, call the routine with `cpu.call`, and put the registers
  back. With that, the child's thanks cut the atonement short instead.
- The listing first said the developers' start-up at `$0C00` loads five
  files. Reading its name table gave eight: the picture, then seven banks.
- The disassembler project (`work/samurai-warrior.regen2000proj`) fell
  behind `symbols.json` once comments were corrected in the JSON
  directly. One export from the project put two old comments back. They
  were restored by hand, and from then on `symbols.json` was edited
  directly and the listing rebuilt with `listing.py`. Do not export from
  the project without first carrying the JSON's comments into it.

## The reader review (75-review)

An Opus 5.5 reader (claude-opus-5-5) read every tab at 1200 and 390 pixels
wide against `facts.md` and `features.md`. Its report is in
`work/reports/reader-review.md`: 14 weaknesses, 7 findings missing from
the leads list, 18 sections passed. Settled:

1. Discoveries `#child`: the condition is now stated (5 karma or less as
   the last guard falls), the lede says a new area restarts every script,
   and facts.md holds the atonement's 500 frames.
2. Discoveries `#music`: the search for callers is now on the section; the
   player stays on How it works, where every game keeps its tunes, and the
   section links to it.
3. `#unused`: the sixteen frames are drawn on Discoveries. Naming an owner
   for each was tried and dropped: five sit in no figure's frame table,
   and a frame found in a table only at a pose no script plays may belong
   to whatever lies after that table in memory.
4. How it works `#screen`: NMI explained, the line 274/275 start said
   plainly, the four-figure limit and the spawn rule added, the diagram
   scrolls on a phone. Redrawing the frame on a picture of the game was
   not done: the diagram is the point of the section.
5. How it works `#fight`: **Usagi starts with 9 health, not 6.** The page
   had read `type_health`, which `game_setup` overrides; checked live and
   corrected on the page, the widget and facts.md. Reach is in pixels,
   the parry is event 1, the meal sentence reworded, the phone overflow
   fixed.
6. How it works `#karma`: "near" is now the whole screen (the draw is
   `cmd_call_near`), the ryo row is explained, both escapes linked, the
   demo clause links to the new discovery.
7. A new section, How it works `#events`, explains calls, strokes and the
   listening test.
8. `#sound`: each voice now names the tune or effect it plays.
9. Overview `#game`: the game never names Noriyuki; the child ends it.
10. Discoveries `#stream`: repairing it changed the explanation. Testing
    the reader's guess that a ryo at 1 karma behaves like a stream showed
    the opposite: the ryo ends the game. The order is tested at Usagi's
    next step, and only the stream's splash pose keeps him deaf through
    it. The section, facts.md and `test_discoveries.js` now hold both
    cases, and it covers both streams.
11. `#gamble`: the claim about the high-score table was cut back to what
    each bet does.
12. Maps: the road diagram scrolls on a phone, area 16's status line names
    the child, and the area-16 loop is stated and tested.
13. Graphics `#cast`: runs are named by the script that plays them first;
    runs deeper in a script keep their address.
14. Graphics `#usagi`: the slowdown clause is gone.

Missing findings: the demo clearing the karma (checked live, now
Discoveries `#demo`); Noriyuki; the two modulators (How it works
`#music`); the ryo's karma (How it works `#events`); `figures_spawn`
(How it works `#screen`, open in TODO.md); area 15's record and the
catch-up cap stay in facts.md. The notes were corrected where they
disagreed: health, the meal (3 to 6), the wrap test, the answered open
questions.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
