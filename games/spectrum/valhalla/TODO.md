# Valhalla — TODO

Tier: Silver. Coverage is 100 % (`coverage.py`), every feature in
`features.md` is live, traced, confirmed, or differs with the reason, and
the page is built and checked in a browser. The copy is `agent-draft`.

## For Gold

- A human pass over every section of the four tabs (`index.html`, `how-it-works.html`,
  `levels.html` and `characters.html`), cutting what is dull,
  expanding what is interesting and adding what the agent missed; `copy`
  in `game.json` records what the pass did.

## Open

- The Graphics tab holds only the loading picture. A Graphics tab should draw every shape the game's moving things are drawn with (`kit/skills/core/70-minisite`): for Valhalla, the figures its characters and objects are drawn with.
- The quest order rests on a search that takes every condition but a
  quest object as met (`features.md`, "Open questions"). A search that
  tracks who carries what, and where the key and the ring are, would say
  whether a game can really be won in that order.
- Whether the known error Spectrum Computing lists, about dropping a
  container with objects inside, belongs to another release
  (`features.md`).

## Ideas

- A Play tab: the BASIC is the whole game's logic, the pictures are a
  sheet already drawn, and the parser is ported. A port of the main loop
  and the verbs would play the game.
- Seeing Boldir's cap in play: order attacks on Boldir's good neighbours
  until a step takes him to 14, then on bad ones; the code says he never
  gets back to 15 (`facts.md`, Bugs).
