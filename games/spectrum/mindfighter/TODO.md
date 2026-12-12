# Mindfighter — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

## Tier

Platinum: 100 % coverage of the engine and the four parts, `facts.md`,
every item in `media.json` answered, the listing's sample checked (95
comments, 5 wrong, each corrected), the minisite built and its reader
review settled, and the Play tab a full port of the engine run in lockstep
with the game's own code on the 48K and the 128K (`test_play.js`).

## For Gold

A person's pass over every section of every tab (`copy` is
`agent-draft`), and `steward` set when it starts.

## Recommended

- An audit of the listing on another proven model: the sample of 95
  found 5 wrong, over the kit's mark (`kit/CHECKING.md`).

## Leads not on the pages

- Place 66: the engine's picture table gives it picture 11 (a part-2
  picture), and no part describes it. No exit, object start, `GOTO` or
  other condact with 66 as its number leads there in any part. A place
  reached by arithmetic on flag 38 or on a character's place is not ruled
  out. If nothing reaches it, it is a numbered place that was never
  written: a Maps or Discoveries line.
- The vocabulary types `HIM` (noun 29) and `HER` (noun 30, parts 3 and 4)
  as nouns, while the players' guide shows them as pronouns ("KILL HIM",
  "SAY TO HER"). What the story does with noun 29 and 30 in a sentence is
  not traced.
- The book question's random number: `RANDOM` ($79EB) steps a seed of one
  byte, so the game's random numbers repeat every 256 draws. Which
  question a player meets depends on how many draws came before; not
  worth a section unless a player can steer it.
- The Play tab's pace: the port runs ahead of the game in the icons'
  turn and in SCRIPT's wait (within the test's 15 %).
- Time-outs while a line is half typed: the input keeps the line when
  F(49) bit 5 asks; what the story does with a half line is not traced.
