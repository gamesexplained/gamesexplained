# TODO — Nodes of Yesod (ZX Spectrum 128K)

- **Full instruction-level Z80 lockstep for `play.html`**: `play.html` currently implements and tests the extracted 256-room world, sprite renderer, gravity/fall physics, gravity sticks, Monolith/Alchiem placement, 99% completion cap, and recorded AY-3-8912 music (`test_play.js`). Porting the 45 unrolled sprite blitters (`$90C1-$94E7`) and monster bytecode interpreter (`$A6C6-$ADE9`) routine-by-routine in `kit/spectrum/lockstep.js` is the next milestone for cycle-exact parity.
- **1-bit PCM speech playback on `sound.html`**: Bank 4's 7 speech clips and bank 6's 6,400-byte intro clip are documented; adding a Web Audio 1-bit PCM + envelope synthesizer would let readers hear the eight voice phrases alongside the three AY tunes.
