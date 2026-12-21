# Atic Atac · practice changes

No built-in cheat was found on the path from the supplied BASIC pause. No trainer is applied. These decimal addresses are for the 48K version in this folder.

| Effect | Memory change | Status |
| --- | --- | --- |
| Refill the chicken | Write 240 at 24104 ($5E28) during play | Candidate in a live emulator. The energy test exercises 0–240 against the drawing routine. The visible meter catches up on its next redraw. |
| Restore the three reserve lives | Write 3 at 24097 ($5E21) during play | Candidate only. The scroll may still show the old count until the next life. |

The main door reads picture numbers at $5E32, $5E36 and $5E3A. Changing only these bytes leaves inconsistent inventory pointers. The test uses this condition in isolation to check which arrangements open the door.
