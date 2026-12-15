## 0.0.384 · 2026-12-15 · Attack of the Mutant Camels (Commodore 64) · air with Claude

- A rule the manual states and the code never tests may be a side effect.
  The instructions warn that range matters, and no routine measures
  distance. Counting the hits the game scored against the camel's place
  across the screen, in input-only play, showed none at all from one value
  on; reading the routine that places the camel's two halves with that
  value in mind found the cause, a subtraction without `SEC` that lets the
  halves overlap so their sprites always collide with each other. Measure
  the outcome against the quantity the rule seems to depend on before
  concluding the rule is missing.
- Leftover code says what it was through its first bytes and through who
  still writes its variables. "No instruction reaches it" says only that it
  is unused. Here the unused bolt routine began with a jump to the nasty
  bolt's routine, and the code that makes a bolt nasty still cleared the
  two counters only the leftover read: together they tie the three unused
  shapes to the nasty bolt. A first draft had called it an earlier bolt.
- A claim about positions over a range is computed for every value, not
  read off a few. The camel's back half wraps past the end of the line for
  small values too; a first reading gave "below about 16", and computing
  the touch from the shapes for every value and pose gave 0 to 19, with 20
  to 23 never drawn at all.
