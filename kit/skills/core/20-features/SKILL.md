---
name: 20-features
description: Before reading any code, write down everything the game is documented to do and collect reference screenshots. Turns "what am I looking at" into a checklist and stops the commonest misreadings.
---

# Features first

Read the manual, box copy, in-game instruction screen, a wiki page, a
longplay: anything that says what the game *does*. Write it down as a
checklist in `features.md` before annotating a single routine. Then treat
every documented feature you cannot find in the binary as an **open
question, never as absent**.

This is the cheapest defence against the worst failure mode: confidently
misreading code because you did not know what you were looking at. Two
ways it goes wrong:

- A phrase in stored text reads like a typo. It is a control legend
  naming a player ability. Miss the ability and its whole mechanic gets
  labelled as cosmetic, and everything downstream inherits that.
- A documented feature looks absent after an exhaustive byte search. It is
  present in a different alphabet (see `30-text`).

The game's own instruction text is itself a feature list. Find it early
(the string sweep in `40-sweep` does this in seconds).

Record the player's experience as well as the controls: the objective,
what success and failure do, what carries into a retry, and how the game
communicates changes through its panel, messages, pictures, and sounds.
Leave the game alone for some minutes too, at its prompt and in play,
and write down what it does with nobody touching it: a timer, a turn
taken for you, other characters acting. Every later test types or moves
at once, so nothing else shows it. Keep questions those observations
raise in `features.md` for the code to answer. They give `70-minisite` the reader's questions to explain;
update them as the analysis resolves them. What is still unanswered at the end goes under
`## Open questions`, which the About tab shows readers so that one who knows the answer can
improve the page: write each as a question such a reader could take up, and put "None." there
when nothing is left.

The web half of this rests on the contributor's answer at the start
(`kit/START.md`). With a yes, the platform skill says where to look
first; for the C64 that is the game's C64-Wiki page, read as a form. With
a no, the game's own instruction screens and stored text are the
documentation; say so under Sources. Whatever you read, record it under
Sources in `features.md` with its address and the date, and put the wiki
page and the manual in `links` in `game.json`, where the About tab shows
them. Each link is `{"title": ..., "url": ...}`, and the title is the
linked page's own, as its `<title>` gives it with the site's boilerplate
trimmed ("<game> – C64-Wiki"): the reader sees the title, never the
key.

Some fan sites serve plain HTTP only, and an agent's fetch tool may
upgrade every address to HTTPS and report such a site unreachable. Before
writing a site off, fetch it with `curl` over `http://` (through the
environment's proxy, if it has one). A research subagent reports what its
tools could not reach; check each of those yourself.

A hosted session's network policy can refuse every page fetch, on every
site (HTTP 403 from the proxy itself), while a web search tool still
answers. Its result summaries quote the pages: use them for plain claims
only (credits, the year, a feature named; not the keys, which often come
from another machine's version), say under Sources that they are
second-hand and give the date, and leave open whatever they cannot
settle. The game's own screens are then the main source.

## Testing a control

Test each control from a moment you have looked at, with nothing in
motion: the player standing still, the same snapshot run once with the
input and once without. A snapshot saved just after some input shows the
result of that input, and reading the next one off it misnames the
control. One run held the stick up on a snapshot that happened to be
mid-jump, wrote down "up jumps", and briefed nine agents with it; in
that game fire jumps and up only climbs. Record the frames and the
values (the player's sprite position, frame by frame) rather than a screenshot.

## Status words

Every row in `features.md` carries one:

| Status | Meaning |
|---|---|
| **open** | documented, not yet found in the code |
| **traced** | found in the code, but could not be exercised in the emulator (an input the tools cannot deliver, a state that cannot be reached); say what was tried |
| **confirmed** | traced in the code and consistent with what the emulator shows |
| **live** | observed directly in the emulator |
| **differs** | the code does something other than the documentation says |

"Absent" is not a status. If you believe a feature is not there, write
down exactly what you searched for and how, and leave it **open**.

## Picture reference

Text says what a game does; pictures pin down what it looks like, and most
misreadings are visual: a tile taken for a wall, a panel taken for
decoration, a banner nobody knew existed. Before annotating:

- **External screenshots first**: box art, magazine reviews, longplay
  stills, preservation-site galleries. They show states your own session
  may never reach and they are independent of your setup. The
  contributor's yes to looking the game up online covers saving them to
  `reference/`; with a no, go straight to your own.
- **Then your own**, from the emulator at every distinct state you can
  reach. Name them by state in `reference/`.
- Poke your way into states that are hard to reach by playing (set the
  level counter, empty the collectables) and screenshot those too.
- **See every level running.** Reach each level, stage or area (setting
  its counter or calling the game's own level change is fine), then let
  it run for a few seconds with input, the stick held and fire pressed,
  and screenshot it as it moves. A still or a direct call shows the
  level's data, not what the player meets there, and How it works is
  written from what the player meets. It is a few seconds a level, not a
  playthrough. A counter found only later, in the code, sends you back
  here before `70-minisite`.
- **Look at them together.** `python3 kit/scripts/sheet.py
  work/sheet.png 4 reference/*.png` tiles a set into one image and prints
  which tile is which file, so forty states are one read; `--half` fits
  more in.
- **Designate the title screen**: set `title_image` in `game.json` to the
  `reference/` file showing the game's title screen — the first thing a
  player sees on boot or attract. The index card renders it beside the
  memory map; `build.py` warns when it is missing.

Use the set in both directions: every region of a reference image should
end up attributed to a routine, and every drawing routine should be
findable in some image. A routine that draws something you have never
seen is a state you have not reached or a misreading. An on-screen
element with no routine is an open question.

## Outputs

`features.md` with a status per row; `reference/` with named screenshots;
`title_image` set in `game.json` to the title-screen shot; a note in
`features.md` of the sources used.
