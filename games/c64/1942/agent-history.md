# 1942 — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 23 December 2026: tools, boot, first snapshots

- vice-mcp v4.0.0 installed from the release; eight Ubuntu libraries
  unpacked into `tools/vice-libs` as `kit/c64/INSTALL.md` says.
- Fire was first tried on port 2, then port 1; port 2 starts the game. The
  route in `orientation.md` was then run again with port 2 alone.
- Web page fetches failed at first with an account usage limit. They worked
  a few hours later, and the sources in `features.md` were read then.
- `work/entry.vsf`, the hand-over at `$0A50`, is what the listing is made
  from. The older snapshots were taken in play.

## 23 December 2026: annotation, sample, pages

- A dispatch table was first read with its two bytes the wrong way round,
  which gave nonsense entry points. The interrupt chain gave the right order.
- The pause key seemed dead at first. It had been pressed during GET READY,
  when the game does not read it.
- The bug of the big bomber was found in the wave port: the port fired more
  often than the game until it copied the game's use of the Y register. The
  effect was then measured on the game's own code, with and without Y kept.
- The checker's sample (seed 19420, claude-opus-5-6) found 9 wrong details in
  85 comments. All nine were corrected.
- Three mistakes of the author reached a draft of the pages and were caught
  by going back to the code or the pictures. The wide gun was said to end
  with the stage; it lasts until a life is lost. The sprites at `$7B40` were
  called soldiers with rifles from a small contact sheet; drawn large, they
  are ninjas. Six stages were said to have a jungle; eight have.
- The first theory about `WILFA` and `KOKOTONI` was a cracker's greeting.
  Three Elite games carry the words, and Elite sold Kokotoni Wilf in 1984.
  The two sectors without a file then turned out to be the start program and
  directory of a Ghosts 'n Goblins disk.

## 24 December 2026: reader review

- The reader was a fresh agent on claude-opus-5-6. It found seven statements
  that were false or too general, among them the points with the wide gun,
  the waves with one script and the lap on which the POWs go. All were
  checked in the code and rewritten.
- It also found a lead that was missing: wingmen remove enemies that have been
  counted. The first live tests showed nothing, because the wingmen had crashed
  before the next wave. With the wingmen spared, seven of 31 were gone. It is a
  Discoveries section now.
- Added on its advice: the replay button on the Stages tab, the key and the
  chance of a shot under the lap slider, the seven unused planes, a bomber in
  the wide-gun scene. Captions no longer say left and right, since a phone
  stacks the pictures.
- Left as it was: the rule for shared sprites on the Graphics tab has no
  picture of its own, because the new wingmen section and the Stages viewer
  show it at work.

## 24 December 2026: the Play tab

- No snapshot or disk image was needed: the listing was made from the
  hand-over, so the kit's C64 starts the game from `listing.json`.
- The port was written in one go from the listing and then run beside the
  game. The title matched after one slip in the sound driver, and play at the
  first attempt. The mistakes the lockstep found after that: `letters_changed`
  starts at `$D6`, the cursor's picture still in the register, and not at 0;
  the cursor's glide reads the chip's registers more often than it looks; and
  a letter can change while the text it is in is being drawn.
- Three times the test was wrong and the port right. A forced roll that never
  ended walked `roll_frame` past its table. A forced wave count sent the game to
  a restart record that had never been written. The name entry was not given
  the stick, because it reaches no checkpoint while it waits.
- `aim_volley` was read at first as finding a quarter of a character, as its
  comment said. The shifts leave one bit, so it is a half; that comment and six
  more were corrected.
- A fresh agent on claude-opus-5-6 read the Play tab. It found two bugs the
  lockstep cannot see, since it takes no notice of time or of the page: the
  game's own pause blanked the picture, because the port gave its delay loop
  80,900 cycles where the game's takes some 1,400 (the inner loop ends at
  once), and a stage picked before Start stopped the port. Both are fixed and
  tested. It also corrected the page on the name entry's signs (ED and RV) and
  on what a reset keeps. All eight of its points were taken.
- On the page the plane first stood three pixels off the C64's after a few
  seconds. The landscape's copy ran the clock past the end of the picture and
  the stick was read early (`kit/lessons/2026-12-24-1942-play.md`).
