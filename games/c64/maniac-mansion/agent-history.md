# Maniac Mansion — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 31 December 2026: the Silver run

One agent (claude-opus-5-6) in a cloud container with no display, with two
helpers of the same model that wrote none of the work: one marked the sample of
the listing, one read the finished pages. The contributor asked for Zak
McKracken's folder as the model of what to cover.

**Images.** The C64 Preservation Project's collection holds the English
release of 1987, the American re-release of 1989, the German release and a
demo. Comparing them paid twice. Side 2 of the two English releases is byte
for byte the same, and the 1989 program is not scrambled, which confirmed the
unscrambled image. The German scripts are the English ones instruction for
instruction, which settled what the stray characters in the microwave are.

**SCUMM version 0.** The kit decoded versions 1 and 2. This game is the only
one in version 0, with its own table of instructions, objects numbered in
bytes and scenery numbered apart. The decoder was extended first, because
everything about the story depends on it, and checked with `strace.py check`
against three finished games in ScummVM: 133,092, 141,612 and 82,965
instructions, and every one agreed. Two stops on the way:

- ScummVM's getOwner stops the game when it is asked for a piece of scenery
  (256 and up). The engine then opened its debugger and waited on standard
  input for ever. The kit's driver now gives it no input, and asks for no
  owner of scenery.
- `ready` can hold before a kid has set off for the object a sentence named,
  so a script of clicks ran ahead. Waiting on what the sentence changes fixed
  each case.

**The listing.** The start-up copies seven blocks away and clears the heap over
their sources, as Zak's does, so the listing's snapshot is taken after the
copies and before the clear. The music's player is 6502 code that arrives in the
heap with the first tune, and is a part of its own here, where Zak counted
it as data.

**The sample.** 14 of 60 comments were wrong in some detail. They shared causes:
a list of opcodes that stopped at four when the handler has eight, names
of routines that had since been renamed, and high and low bytes swapped.
Searching the listing for each cause found 22 more comments and 12 labels.

**The three endings** were played in ScummVM from the scripts, with two pairs of
kids, and then the deaths. The nine-and-a-half-minute wait for the post
and the two-minute countdown in the lab were the hard parts of the timing.

**The pages.** Rooms and costumes are drawn by the page's own decoders from the
game's packed data. `test_rooms.js` compares the porch with a screen of the
emulator, and `test_costumes.js` compares 7,968 frames with the game's own
drawing routine. The music runs on the game's own player.

**The reader review.** A fresh claude-opus-5-6 agent read the pages at two
widths with the scripts beside it. It reported 25 findings: 13 wrong facts, the
rest things that did not work for a reader (dim script lines, a map cropped on a
phone, cards that scrolled the hall out of sight, a tied-up Sandy drawn without
ropes) and leads that had reached no page. Each was checked against the
scripts and the traces, and each held. The most serious was that Dr. Fred
goes back to his machine every four minutes: he goes once for each of four
events. The Edsel ending's steps had left out the countdown. One lead became a
ninth section on Discoveries, the batteries. The leads that were left off are in
`TODO.md`.

**The silent players.** The pull request's browser check found 40 of the Sound
tab's 56 buttons silent, the title tune among them. The game turns the chip's
volume up once, at start-up (reset_sid, `$48D8`, called from `$832B`), and
the page's driver left that step out. `test_music.js` had passed because its
own copy of the game's code left it out as well. Both now run it, and the test
fails a button that starts at volume 0. `kit/skills/c64/steps`, "sound", gives
this rule and the command that finds it, `node kit/c64/sid_check.js _site`; the
run had not used the command.
