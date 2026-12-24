# Gauntlet — verified technical facts

What is true of the game as a whole: how its parts follow one another, and what they share.
Each part's own facts are in `parts/<id>/facts.md`.

## How the parts follow one another

| Step | Part | What happens |
|---|---|---|
| 1 | front | The loader (GAUNTLET, `orientation.md`) starts SPIC at front `$2800`: the title, the credits, the controls page and the hero selection |
| 2 | front | `challenge` (front `$3488`) loads GAUNTPROG $8000 and jumps to it, with the heroes in `$CFFE` and `$CFFF` and 0 in `$CFFD` |
| 3 | game | `$CFFD` at 0 makes the start-up load its other files over the front end. The front end never comes back: after a game over the game waits for fire with the same heroes |

## What the parts share

- The music player: the same code in both, at game `$E000` and front `$2001`, with its pointers at
  `$02` and at `$B0`. The front end plays DATATITLE from the raster interrupt; the game plays the
  level jingle from its main program.
- DATATITLE stays at `$1000` in the game, which never plays it.
