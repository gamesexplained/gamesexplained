# Ancipital — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026

- Orient, media, features and the sweep went as the skills lay them out.
  The second file's missing last byte (room 68) showed itself as a crash
  in the first hour of play; the copy on *Yak's Progress* settled which
  byte it is.
- The listing sample found 23 of 85 comments wrong, most of them in the
  room records' table names, and all were fixed. The port then found 3
  more (the bomb's counters).
- The port was written routine by routine and held in lockstep with the
  game's code on the kit's 6502. The page's runtime keeps the game's pace
  to within 2 %, not to the cycle, which matters in one place: the attract
  demo's first room (below).
- Two readings were wrong for a while. The bytes at `$8000-$8008` looked
  like a difference between the old copy of room 45's record and the one
  in use; they are the CBM80 cartridge signature, and the old copy matches
  as far as it goes. And the attract demo was first written up as always
  going to room 68, from one run from `entry.vsf`. The port went to room
  60 first, which led to a sweep of start phases in VICE: room 68 comes
  first from about a third of them. `60-verify` already says a run from
  one snapshot is one sample; for a no-input outcome the spread comes from
  the start's phase within the frame, which a wait of whole frames does
  not change.
- Measuring turn rates live, a death inside the window pulled the rate
  down, as the death sweep stops the player's turns. Counting up to the
  first `lose_life` fixed it.
- The drum effects' lengths were first measured on all SID writes; the
  drums keep writing gate-off bytes with the drums off, so the lengths
  came out long. Voice 1's writes alone gave the right ones.
- The reader review (a fresh session of the same model, `work/reports/reader-review.md`)
  found about thirty weaknesses. Fixed: How it works said a room counts as
  done when it is left (it is when its clock reaches 0); the Walk button
  walked the player into a wall and killed him; fall speeds had no unit
  (sideways steps are two pixels); the drum bars' sentence; the clock and
  the drain counting in turns; what the first hit on a wall means in play;
  the wall lights' colours; room 73's sprite set; falling shots and
  `expire_on_bounce` put on the page; the frame caption's pixel counts;
  Discoveries' test narration (room 68, the goat), the reset's claim (it
  brings back the title), the keys drawn as their camels, room 45's old
  copy described, the difficulty table given times; the Map's types table
  now says when a type never appears and marks keys and goats, room 68's
  misread table replaced by a note, and the count of rooms with no sprite
  set (35, not 21); the Graphics labels show each shape's room; the
  rooms that use the player's frames (6, 9, 36, 94 and 99) on Overview
  and Graphics; the demo's room count (13) in features.md and the listing.
  Left: the shared Music:/Sound: labels (the site's standard), the raw
  wave table (the Map shows every type drawn), the map's small labels on a
  phone, `old_packer` run on a set, the manual's map drawn, the item `$8E`
  trace and room 30 played (TODO.md).

## 20 December 2026

- `pages-browser.js` failed at random on "the hundredth room wins the
  game, at width 1100" (CI on PR 1262; here 1 run in 40 and 1 in 28).
  It was no slow wait: the win takes about 5.5 s, the check waited 30 s,
  and in the failing runs the win's picture sat 914 px down a 900 px
  window, so its scene, which runs only on the screen, never started.
  A log of the page's scroll and Playwright's own log showed why. The
  site switched its sections to skipping (`site/lib/site.js`, about 2 s
  after the fonts load) during the click; for that frame the section on
  the screen held nothing a click could reach, so Playwright reported
  `<section id="won" class="cv"> intercepts pointer events` and retried
  with the button scrolled to the window's foot. Switching that section
  in a timer 40 to 45 ms into the click did it 6 times in 9. The site now
  switches a section on the screen only once it has left, and the check
  holds that.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
