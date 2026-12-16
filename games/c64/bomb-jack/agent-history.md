# Bomb Jack — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 16 December 2026, Silver (claude-opus-5-5)

- Booted the G64 in vice-mcp with true drive emulation; the boot file
  loads over the stack and hands over at `$0830`. `entry.vsf` is that
  moment. A VICE snapshot loads paused, so waits went through
  `vice.frames`, never a sleep.
- Annotated in regenerator2000 in batches kept in the contributor's
  shared folder (`ann/01-19`), with scripts that read the round tables,
  tunes and sprite frames from their formats. Coverage 100 %.
- Sample seed 1612: 14 of 60 wrong, mostly units (passes of the music
  player, which runs twice a frame, called frames), a wait of six seconds
  called five, and label names that never existed. All fixed with every
  comment that said the same; an audit is recommended.
- Writing the pages caught two more: jack_shapes said no instruction
  shows `$AF-$B1`, which dance_frames does, and two comments still named
  a renamed label. regenerator2000 was gone by the second fix (the
  container restarted), so that edit was made in `symbols.json` directly
  and the listing rebuilt; `symbols.json` is the canonical copy.
- Live tests: the title, round 1, every round's first screen (round_index
  poked, then the round ended), the fire-bomb bonus with 21 lit bombs.
- Reader review (claude-opus-5-5, `work/reports/reader-review.md`):
  1. The effect player failed in the browser: EFFECT_LIMIT sat outside
     createEffectDriver, which sid.js runs from its own text. Moved
     inside; test_music.js now rebuilds each driver from its text, and
     music-browser.js clicks every effect.
  2. Wrong-round enemies were words only: Maps now shows the slots that
     come back after a P for rounds 15, 17 and 18, changes marked.
  3. The frozen face was drawn without the P's yellow: fixed on Gameplay
     and Graphics.
  4. Gameplay and Discoveries disagreed on which enemies freeze: both now
     say the P leaves waiting robots, and end_power resets every slot that
     is not a face.
  5. "Pass" undefined: Gameplay now says frames, which is what the
     interrupt's passes are; four sentences reworded.
  6. New lead: pushing into a wall, fire is never read. Added to Controls
     and facts from the code (walk_left and walk_right return early).
  Left for Gold: animated sprite groups, SIDE 2 drawn, a play button for
  the unused tune in Discoveries, the VICE caption on Discoveries 01 (kept:
  it says how the picture was made).
