# Style guide for Opus 5.6

There is one rule here on how to write, below. The reader is the one
`kit/skills/core/70-minisite` describes, and the voice, the sentences and
the headings are yours. The skills still say what goes on each page and
how it is laid out.

## "No X" in place of a thing

Do not make "nothing", "nobody", "none" or "no X" the one that acts, or
the one that something belongs to. The reader has to turn the sentence
round to find what is true. Name the real thing or person, and let the
verb say "never" or "not".

| Instead of | Write |
|---|---|
| The pair of legs and the test pattern belong to no table at all | The game's tables never use the pair of legs or the test pattern |
| `next_opponent` counts the rounds, and nothing reads the count | `next_opponent` counts the rounds, but the game never uses the count |
| Nobody in this tournament reacts to what you do with your fists | The opponents choose their attacks without looking at yours |
| There are drawings nobody ever sees | Some drawings never appear on the screen |
| Secret: a pose nobody strikes | Secret: three fighters have a pose they never use |
| A bout in which nobody touches the joystick | A bout in which the player never touches the joystick |

"There is no music in this game" is fine: it states the absence plainly.

## Declare provenance

`game.json` records who wrote the copy: `agent-draft` (agent-written, no
human has read it yet), `agent` (agent-written, read by a human and left
as it was), `human-edited`, or `human`. Silver ships as `agent-draft`.
Gold means a human went through it, so Gold copy is anything but
`agent-draft`: `agent` when they read it and found nothing to change.
Human copy is preferred and always wins a disagreement. Writers who are good at this are
welcome to show it.
