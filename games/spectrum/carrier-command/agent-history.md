# Carrier Command — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 12 December 2026, one session (claude-opus-5-5)

- The tape came from the Internet Archive's TOSEC set (128K). ZEsarUX
  loaded it as a Spectrum+ 128K; the hand-over at $84D0 was saved as
  `work/entry.sna` and every listing was built from it, one part for each
  bank the game uses (main for banks 5, 2 and 0; banks 1, 3, 4, 6, 7).
- The protection's word is named by the pointer at $C176; typing it on
  the keyboard matrix worked where ZEsarUX's `type_ascii` reset the
  machine.
- The port was written bank by bank, each routine checked alone on the
  moments the game calls it (`port/test/check-*.js`), then the whole
  game in lockstep from 137 saved moments of seeded play. The lockstep
  found the depth sort's near test ($C0BC) taking the wrong word; the
  routine checks found the target search's lost kind ($C631).
- First timing of the Play tab ran at 7 passes a second, as the limiter
  plans; the game's own code made 5.5. The lost interrupt behind it
  (the interrupt's copy of the view running past the next frame's start;
  an early note blamed clear_view's DI, and a probe of the hooks on
  12 Dec put the DI 19,000 T-states into the frame and the copy's return
  4,900 in) is on How it works and Discoveries, and became the basis of Fast
  CPU's speed.
- The listing sample (65 comments, seed 1212) found 19 wrong; the worst
  was bank 3's damage screen read as an island map. All were fixed. While
  writing the pages three more comments were found wrong and fixed: the
  carriers' double move was put down to falling behind (it is the time
  lapse, $B98E), the frame limiter's address in facts.md, and the Action
  game's start ($CA32: $BB3D is the last of our islands, and the carrier
  starts beside the next one).
- The title tune uses the AY's envelope (752 of 11,505 writes), which
  site/lib/ay.js could not play; the envelope was added there, from the
  GI data manual, with tests.
- Discoveries: the language menu was found while porting bank 7 and run
  with its JR opened; the lost-craft alarm from the sound code, seen once
  in 12,000 passes of seeded play. The Omega's stuck leave step and the
  target search were not reached in play and stay leads.
- Reader review (75-review, claude-opus-5-5, a session that wrote none of
  the pages, 12 Dec 2026, at 1280 and 390 pixels wide). It found the
  Overview's tape player dead (the page never loaded spectrum.js), the
  loading picture's copy put down to the tape (bank 4's block is zero
  there; keep_picture, $D104, copies it off the screen at the start),
  "a ninth of a second" for a pass where it is about a fifth, the view's
  fill overstated on How it works and understated on Graphics, "64
  islands" on the Play tab, and the Play tab's static put down to the
  start of bank 0. It also caught the clock: the game counts a second
  every 49 interrupts, so Fast CPU's clock runs at 1.02, and the first
  check, counting whole seconds, had read 1.001. All of those were fixed,
  with the Action game's heading, the Map's labels, a column that follows
  the chosen start and the Omega's start, the repairs widget starting
  damaged with the order of its repairs, the warnings that sound the
  alarm named, and the test sentences stated as fact.
- Left from the review, with reasons: the language widget showing the
  word each question wants (it would publish the protection's answers,
  and for French and German more of the ROM than the excerpt needs); the
  slow clock's frame strip, the envelope's notes marked, recordings for
  the Omega's retreat and the target search, the depth sort's frame, the
  static, ramming and the time lapse's real speed-up (in TODO.md); the
  speed keys and keys 1 to 3 (keyboard sections are left off the pages);
  "a cartridge of 5 banks" on Source and About, which kit/scripts/build.py
  writes for any game whose parts are banks (a maintainer ask in
  kit-feedback.md).

## 30 December 2026: the Sound tab

The music section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
