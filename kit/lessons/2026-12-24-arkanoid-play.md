## 0.0.415 · 2026-12-24 · Arkanoid (Commodore 64), Play · chunkypixel with Claude

- **Run every input before writing that a test can never pass.** The
  listing said Arkanoid's test for a ball moving left could not hit an
  enemy, because it subtracts 24 where it should add. The routine works
  on bytes. Called on the kit's 6502 for each ball X and enemy X, it
  passed for one ball position, the left wall, where the subtraction
  borrows past 0 and every enemy across the screen is close enough. Two
  bytes are 65,536 calls, which take seconds.
- **Which edge of the button a routine acts on is one compare, and easy
  to read backwards.** `CMP last / BEQ out / STA last / CMP #0 / BNE out`
  acts when the button is let go. Three comments said "press". Call such
  a routine twice, 0 to 1 and 1 to 0, and see which one does the work.
- **The press that ends one screen is still down on the next.** On the
  C64 the title was ended by one port's fire and the menu read another's.
  A page gives both the same key, so letting go of it started the game
  before a reader could choose anything. Let the page's fire come up once
  after the screen changes before the new one hears it.
