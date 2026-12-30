# Attack of the Mutant Camels — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 15 December 2026, claude-opus-5-5, to Platinum in one session

- **The image.** The Ultimate Tape Archive keeps two Llamasoft cassettes
  (items 8843 and 16261) with the same AMC byte for byte. The TOSEC disk
  copy has the title line changed to ATTACK OF THE MUTANT CAMELS and was
  set aside: the tape is the release. The tape shows no loading picture.
- **Annotation.** One agent, no fan-out. The listing went to 100 % in
  one pass of five address ranges, then three passes of fixes. The sample
  (seed 1215) found 4 of 60 wrong, all corrected with two more that shared
  a belief. No audit: it is recommended in TODO.md.
- **The range.** The manual's "range is critical" sent the first search
  looking for a distance test in move_bullet; there is none. The answer
  came from counting hits in VICE by camel_x (walk_away.py, rightside.py):
  none at 128 or more. Reading colour_and_place_camel's SBC with the
  carry in mind explained it. The first version of facts.md placed the
  left-edge overlap below about 16 at X 488; computing the touch from the
  shapes for every camel_x and pose gave 0 to 19 (the wrap at X 504) and
  20 to 23 not drawn at all, and the fact was corrected.
- **The port.** Three groups (ship, camels, game) plus a core with the
  KERNAL's interrupt code. The lockstep compares at every pass of the
  main loop, which has no frame wait, so a session is over 100,000
  passes. The kit's C64 needed hooks at $EA31 and $EA34 to run the port's
  KERNAL copy; port/check_kernal.js holds that copy against the ROM, run
  by hand where VICE is installed, since CI has no ROM. The page's clock is a cost per routine fitted to the game's
  cycles. No comment in the listing was found wrong while porting.
- **The scenes.** How it works, Discoveries and Graphics replay the port
  from scripted input (reference/amc-scenes.js). Fast-forwarding with the
  video's memory tracking on cost 13.9 ms a frame in Chromium, because
  every line compared all of memory; the runtime's `track` switch turns
  that off until three frames before a scene is shown. The LLAMA replay
  first played a whole sector out (8 s to start); a poke of the leading
  camel's column at frame 301 brings the game over to frame 825.
- **No Levels tab.** Every sector is the same landscape; the 31 differ
  only in five speeds, which How it works tabulates.
- **The Overview.** Steam's app 2096180 turned up in a search as this game
  and is another product; it is not linked. COMPUTE!'s Gazette's 1983
  profile gives the KMEL T-shirts and the HES game of the same name; the
  personal details in it (where Minter lived, his health) stay off the
  page.
- **The reader review** (75-review, claude-opus-5-5, report in
  work/reports/reader-review.md). It found: the range replays showed only
  the far case; the readout counted samples, not bullets; hex in the
  stepper; the two-player section all mechanism; "Six scenes" with five; a
  camel readout in the hyperwarp ($23 is $10 there); How it works calling
  the collision register a record of pairs; the march's "few hundred
  passes"; the sectors heading; the dial meeting no bolt; the leftover
  bolt's "it" and its unargued reading; Secret and Bug labels; the LLAMA
  caption's "top right"; no camel on the Overview; the unused shapes never
  drawn on Graphics; the charset without gaps; and facts.md's 16 JSRs (17).
  All were fixed. Reading old_bolt_mover again for the review showed its
  first instruction is a JMP to nasty_bolt_sound and that count_to_nasty
  clears its two counters, so the section now says the shapes were
  probably the nasty bolt's, as C64-Mark reads them; the two listing
  comments were corrected. New scene 'near' (the ship facing left at the
  right) shows the close case; the dial now follows the 'far' replay and
  marks each bolt as aim_bolt starts it (243, 130, 209 and 130). Left: the
  sprite names on the scenes are small at phone width (the canvas scales
  them); the row-7 keys are not mapped on the Play tab, where only Space is;
  the site's floating Contents button covers readouts at 390 px, which is
  the template's.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
