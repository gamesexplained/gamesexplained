## 0.0.379 · 2026-12-12 · Mindfighter (ZX Spectrum) · air with Claude

- A game can act when nobody touches it, and a run that always types at
  once never sees it. Mindfighter times its prompt: after about four
  minutes it prints "Time passed." and plays a turn without the player,
  in which Robin may walk off by himself, and each wait that runs out is
  shorter. The features, the port's lockstep scripts and the first pages
  all missed it, because every test typed straight away; the reader
  review found it by leaving the Play tab alone. Valhalla's idle runs
  (`games/spectrum/valhalla`) found its characters' behaviour the same
  way. `20-features` now asks for a few minutes with nobody at the keys.
