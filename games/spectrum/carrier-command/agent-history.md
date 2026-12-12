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
  (clear_view's DI across a frame start, after the interrupt's copy of the
  view) is on How it works and Discoveries, and became the basis of Fast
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
