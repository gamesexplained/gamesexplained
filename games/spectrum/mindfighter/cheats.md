# Mindfighter — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Skip the question about the book at the start of parts 2 to 4 | type `WHY ME` (process 0 entry 1 clears bit 1 of flag 233, `$8D7C`) | tested live (`port/test/whyme.js`) |
| The same, by poke | `POKE 36220,PEEK 36220-2` while the question waits (flag 233 is `$8C93 + 233 = $8D7C`; clear its bit 1) | candidate |
| The answers to the book's questions | part 2: process 84, part 3 and 4: process 80, entries 1 to 10 (flags 238 page, 239 line, 240 word, 241 the answer's verb number); `discoveries.html`'s box reads them | read from the listings |
