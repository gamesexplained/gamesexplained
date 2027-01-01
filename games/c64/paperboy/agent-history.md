# Paperboy — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 31 December 2026: from the disk to Silver in one run

`claude-opus-5-6` in a cloud container, one agent for everything but the
sample of the listing and the reader review, which a fresh agent each made.

- **Recordings.** Replaying joystick reads on the kit's machine from a
  fresh start needed a lead of exactly the right length: 1,055 reads of a
  centred stick give the ride of the recording and 1,056 do not. A replay
  that drifts by one frame is a different game, because the obstacles move
  by the frame.
- **Finding a bonus of 99 by play.** The two subtractions are easy to read
  and hard to reach. A search on the kit's machine, saving the state every
  few frames and trying throws from each, found an 816-read ride.
- **The doorsteps.** The throwing demonstration never delivered to a
  doorstep at the first house, whatever the timing. It looked like a fault
  in the demonstration. A scan over five house designs, six speeds and five
  lanes showed that two designs are out of reach, and that braking reaches
  them, which is what Zzap!64's reviewer had been complaining about.
- **The sample.** 13 of 60 comments were wrong in a detail. The largest
  group came from one belief, a table of notes read one entry off, copied
  into the comment of every pattern. The pictures of four obstacles had
  been named from the sprites alone; the magazines' captions settled them.
- **The course's clock.** The first version of the course on the Levels
  page began at a place chosen by eye, 208 frames after the game starts its
  clock, and never reached the line. The two rows in `run_day` (`$299` and
  `$3C6`) gave the right ends, and with them the time a perfect ride takes.
- **The browser check.** Its first version waited on the wall clock for a
  line that is on the screen for a second, and failed on the slowed runs of
  the pull request. It keeps every line now, and runs the page's own clock.
- **The loader.** The boot file still holds the name KOKOTONI. Neil Bate's
  earlier work on Kokotoni Wilf, found while writing the Overview,
  explained it.

## The reader review

A fresh `claude-opus-5-6` agent read the six pages on a desktop and a
phone. It reported fourteen weaknesses and three findings that had not
reached a page. All were acted on:

- The crash demonstration had a clear miss that kills for one obstacle in
  seven, and opened on another one. It opens on that one, the dog, and the
  button is off for the rest.
- A broken window loses a customer only before the delivery; the Overview
  and How it works said always.
- The paint of the days was described wrongly, the course had no finish,
  dogs were called cats, and the loading time was too long.
- Numbers without a unit, a heading that said two for four, a counter of
  sprites that left out the panels, an invisible swatch and a quotation
  punctuated two ways.
- Added: deliver first and break the windows afterwards; the kerb that is
  harmless; the bike that never stops.

Left as it was: the loose black line beside the unused man with the mower,
which is in the game's sprite. The caption says so.

## Play port and review

The attached Elite PAL disk matched the digest in media.json. The
browser port uses the committed listing for data. The test starts the
reference at the loader handoff. The saved tables at $0334 matter on
Sunday because the game reads the next day list from inside them.
Testing also exposed the raster interrupt that takes away a life while
the street is being rebuilt. The port corrects 26 listing comments,
including the delay on leaning and the way the last house is skipped.

The independent GPT-6.3 Astra review tried the built pages at desktop
and phone widths, including touch with the CRT on. It prompted the
Page Up warning, the link to the double delivery, the exception to
alternating papers, the kerb ends, the last house, the unseen motorbike
frame and the unused window. The thump links to the crash explanation
and to Play, where the collision triggers it. The browser check now
drives the touch stick as well as the fire button.
The reader also found a pause when changing opponents in the crash
example. It now draws each shape once and counts the offsets that make
pairs of pixels coincide instead of repainting thousands of pictures.

## 1 January 2027: an edit pass by Aaron Bell, and Diamond

Aaron read the pages and asked for changes: a link from the magazine's
line about Death to the place that shows him, speeds in per cent and the
space bar in the throwing widget, and a picture of why some marked
squares are never hit. He named the man in sprites `$10` to `$13` as a
burglar, and saw that the two women are on roller skates.
claude-opus-5-6 measured the line of reach by throwing papers in the
simulator and reading which column `check_paper_street` was looking at.
