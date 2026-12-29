## 0.0.415 · 2026-12-21 · Solomon's Key (Commodore 64) · Vibe with Mistral 5 Flash (Preview)[max], for temetavis

- Catch a hand-over on a packed game by mapping the transition first,
  then arming one address. A PC trace at 50-100 ms through the
  transition (cracktro, exit stub, loader, depacker, game init) names
  every phase's address range; arm a single-address exec checkpoint at
  an address only the game's init executes, outside all the loader and
  depacker ranges, as soon as the previous phase exits. An exec
  checkpoint armed on a range fires on every instruction inside it, so
  a range covering loader code stops the machine on each loader
  instruction and the transition crawls. Solomon's Key depacks in four
  stages (boot depack, cracktro exit stub at $0390, loader at $080D,
  main depack on the stack page) before the game's init at $080F; the
  depacker's exit is `LDA #$37 / STA $01 / CLI / JMP $080F` at $012B.
- Check the video mode with a frame capture before hunting for a
  character set. Every screen of Solomon's Key is one multicolour
  bitmap: a frame capture shows zero $D011/$D018 writes in a frame, so
  no hardware charset exists and all text is ASCII strings that a
  software font draws into the bitmap. An agent that greps screen codes
  first finds nothing. `frame.py capture` on each distinct screen
  settles it in one call, and `strings.py` then finds every string in
  PETSCII/ASCII.
- Sampled registers lie on a multiplexed display. One read of
  $D015/$D000 during play showed a single enabled sprite and suggested
  software-drawn creatures; the frame capture showed four raster bands
  with $D015 written $80→$83→$C3→$80 and per-band sprite X/Y, pointer
  and colour writes — and the bands are switched by a raster interrupt,
  not by polling. Take one frame capture before concluding what the
  hardware does from register samples, and when bands appear, look for
  the interrupt that switches them.
- Hit counters prove nothing at KERNAL addresses when the KERNAL is
  banked out. This run concluded "no interrupts fire" from counters on
  $EA31 (via $0314) and $FF48 staying at zero — but $01=$35 banks the
  KERNAL out, the CPU takes its vectors from RAM at $FFFA-$FFFF, and
  the game's handler at $1569 (installed there by init) never passes
  through the watched addresses; the counters measured nothing. Read
  the RAM hardware vectors first, then count executions at the vector
  target with an exec breakpoint: at $1569 the count came back ~400 per
  2 s — four per frame. Also distrust "SEI at init, so no interrupts":
  check for a later CLI (here at $0823, 20 bytes in), and remember that
  a register sample caught mid-handler reads the I flag set, because
  accepting an IRQ sets it.
