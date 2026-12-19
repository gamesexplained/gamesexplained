# Classic Adventure — TODO

Current tier and what is missing for the next one. Coverage gaps from
`coverage.py`. Article ideas.

Platinum, on 22 October 2026: the Play tab is the whole game, and
`test_play.js` holds the published page in CI. Silver since 9 October
2026: 100 % of the tracked bytes explained, the facts verified and the
minisite built, on a proven model, with the copy `agent-draft`.

For Diamond, a human editor goes through every section of the page.
Set `steward` to your GitHub login when the pass begins; `tier` stays
`platinum` until every section has had its pass, then becomes `diamond`.

Open, for anyone with the tape:

- The Pavloda loader of the tape release, and whether its program
  matches this transfer byte for byte apart from the wrapper.
- Where "a possible 210" comes from. John Elliott's page on the Spectrum
  version (https://www.seasip.info/ZX/adventure1.html, 2016) explains it
  as 150 for the treasures plus 60 for the end game. On the C64 the
  winning blast (command rule 407) sets flag 9, and `act_score` never
  reads it; the Spectrum's score routine has not been checked.

For the page:

- The map on the Map tab is laid out by hand. A layout that
  follows the compass more closely, or that draws the place words
  (PIT, DEBRIS, VIEW and the rest) on demand, would show more of how
  the game's own directions run.
