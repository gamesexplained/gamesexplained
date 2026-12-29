# Way of the Exploding Fist — TODO

Current tier: **Platinum** (23 December 2026): the Play tab is the whole
game, held in step with the game's own code (`test_play.js`). Silver from
2 October 2026. Coverage 100 % of 56,996
tracked bytes; every feature in `features.md` confirmed, traced or open
with its search described; the minisite built and checked in a browser;
copy `agent-draft`.

## For Diamond

Diamond is Platinum and Gold together.

A human curates the pages section by section (`kit/START.md`):
cut what is dull, expand what is interesting, rewrite what reads as
agent-written, and set `copy` in `game.json` honestly.

## The listing's accuracy

Measured, audited once and measured again (`facts.md`, "The listing's
error rate"; `game.json`, `accuracy`): the sample after the audit found 4
of 60 comments wrong, over the mark of 2 in 60, so the About tab says
"Audited & high error rate". To reach "Audited & low error rate", the next
step in `kit/skills/core/60-verify` is another audit and a new sample by a
checker that took no part. Both samples found every hand-written stratum's
errors and almost none in the template families (2 of 20, then 0 of 19),
so an audit of the 605 hand-written comments alone, recorded as "605 of
884", is the cheaper way in. The kinds to brief the auditor with: lists
of writers, callers or readers with places missing; cited addresses that
are a load where the store is meant, or off by an instruction; claims
true on one path stated as general; and lines added by an audit that
cite code nothing calls (the clearing loop at `$12ED`).

## Open questions worth a look

- What Melbourne House called each move: the game stores no names, and
  the names on How it works describe each move's frames.
- Why `blow_reaction` tests CIA 2's timer A (`$2CAE`).
- Whether a gap of exactly `$15` lines between the fighters makes a
  sprite row a frame late (`$32EA`, `$32FD`).
- Who drew the board-breaking scene (`$4D`, `$4E`, `$D200`-`$D3BF`) out of
  the game, and when: only its makers can say.
- What plan 8's store into the first fighter's slot (`$2646`) looks like in
  the demonstration.
- The crash when CIA 2's timer A runs as a blow lands (`$2CAE`) has been
  shown only with the timer started by hand, so it is on no page.
- Whether the shouts on the Play tab sound right to someone who knows the
  C64's: their timing was measured, and nobody has listened.
- The game has no `media.json`, which the kit asks of a Silver since the
  October run: `orientation.md` lists the disk's files, and leaves `game`,
  `loader`, `m.spchtbl` and `m.tsound` unread.

## Article ideas

- A tactics table for every blow and distance, from `port/test/tactics.js`:
  two of the eleven were tried in full.
