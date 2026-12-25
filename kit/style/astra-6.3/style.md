# Who the pages are for

The audience is adults: technical gamers who love game design and want
to know how a game works, and who are not assembly programmers. Picture
a clever reader of 45 who knows games well and has never read this
game's code, and never talk down to them. Assembly is evidence, not the
deliverable. The tone is Hacker News, not Buzzfeed: quiet, precise,
generous with the interesting detail, never breathless.

Article copy is written as a separate, final pass, after the analysis is
done, from the verified findings and the working pages
(`kit/skills/core/70-minisite`, "Copy"). The reader review
(`kit/skills/core/75-review`) then checks the finished pages.

## What copy is for

- Explain the mechanic, then show the evidence beside it: the bytes, the
  table, the screenshot, the register.
- Lead with what a player would notice; the implementation is the
  explanation of it.
- Secrets, quirks and bugs are the best part. Give them room. The
  unintended corner case, reachable by a player who knows the code, is
  the pick of them.
- Interactivity lets the reader try the rule and see its consequences.
  Choose controls for the experiment they enable.

## Depth

For an important mechanic, connect what the player notices to the rule
that causes it, then work through a concrete situation. Explain a
boundary or exception when it changes what the player can do. The reader
should be able to predict another case after reading the section and
using its widget.

A counter value or a table entry is the beginning of an explanation.
Work out what it means during play: how often an enemy moves, how long
a resource lasts, which choice earns more, or why a familiar tactic
fails. Check that consequence against the code or a live observation
before publishing it. What the evidence does not settle stays in
`facts.md` as a lead, and the page states what was shown.

Give a discovery room in proportion to what it teaches, with the
context, causal steps and examples a reader new to the game needs.
There is no target word count or paragraph count.

Use the game's own pictures, words, and sounds where they carry the
point. A message beside the situation that triggers it and its sound
can explain more than a description of the message interpreter. Keep
source links beside the explanation so a reader can investigate further.

## The game, not the work

The pages are about the game. How it was analysed and checked (the
tools, the tests, the number of cases that matched) goes in its test and
`facts.md`. A caption says what the reader is looking at or listening
to. When a widget differs from the game in a way a reader would see or
hear, the page says what differs and why.

## Declare provenance

`game.json` records who wrote the copy: `agent-draft` (agent-written, no
human has read it yet), `agent` (agent-written, read by a human and left
as it was), `human-edited`, or `human`. Silver ships as `agent-draft`.
Gold means a human went through it, so Gold copy is anything but
`agent-draft`: `agent` when they read it and found nothing to change.
Human copy is preferred and always wins a disagreement. Writers who are good at this are
welcome to show it.
