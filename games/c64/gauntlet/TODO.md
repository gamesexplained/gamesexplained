# Gauntlet — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: the whole of both programs, the title with its hero selection and
the game, ported to JavaScript and run in step with their own code
(`port/`, `test_play.js`), on a Silver with coverage 100 % in both parts.

## For Diamond

A person's pass over the page, section by section (`AGENTS.md`,
"Definition of done"); `copy` is `agent-draft` until then.

## Open work

- The Play tab, the Graphics tab's title section and Discoveries 03 and 05 have
  had no reader but the agent that wrote them (`kit/skills/core/75-review`),
  and no sample was drawn of the front part's 250 comments (`60-verify`),
  though its code runs in step with the port.
- A full audit of the listing's 1,064 comments, then a second sample of 60
  with a new seed, checked by a model that wrote none of them: the first
  sample measured 13 % wrong (`facts.md`), and two partial audits have
  checked 72 comments between them. The port corrected nine more.
- The Elf's and Wizard's play: only the Warrior and the Valkyrie were
  played live; their shots, colours and magic values are traced only.
- Whether the level jingle is a short form of the title music
  (`features.md`, the one row left traced).
- Try the Controls page's keyboard findings in the emulator: SPACE
  firing for player one, the keys 1, ←, CTRL and 2 steering player one,
  and player two's F keys ignored while player one holds fire. They are
  traced from the code and the C64's wiring and held by `test_keys.js`.
- The Graphics tab shows the title's logo and glove but not the two pictures
  they lie on (`spic f gauntlet`, `moded option`), which the Play tab draws;
  and there is no `media.json` (`kit/skills/core/12-media`).

- How it works says the manual gives the Valkyrie armour of "half the
  damage of the others"; Mindscape's manual, which the Overview cites,
  says her shield takes off 30 %. Find which manual the sentence came from
  (U.S. Gold's European one was not read for the Overview) and correct it.
- The Overview has no review from an American magazine: Compute!'s Gazette
  (October 1987 to March 1988) and Ahoy! (issues 46-49) carried only
  Mindscape's advertisements and news. Info, Commodore Magazine and RUN
  were not searched.
- The Deeper Dungeons' level files, and whether the unused "INSERT SIDE 2"
  prompt has anything to do with them, were not looked at.

## Article ideas

- A replay of a level's opening seconds: the generators filling the maze.
- A widget for the idle timer: seconds without firing, and the maze
  changing.
