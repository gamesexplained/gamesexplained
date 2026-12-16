# Chef — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

MAME's ROM set `gnw_chef.zip`. It holds `fp-24`, the Sharp SM5A's
program, 1,856 bytes, CRC32 2806ab39 and SHA-1
18261a80eec5bf768bb88b803c598f80e078c71f, and `gnw_chef.svg`, the screen,
199,518 bytes, CRC32 ecc18d28; both match MAME 0.289's driver. The SVG
draws all 72 of the chip's segments. The zip also holds
`vespovar/vespovar.svg`, the screen of the Elektronika clone, which MAME
says runs the same ROM. The program is the chip's mask ROM: the unit's
whole program, with no loader and nothing in front of it.

`check-emulator` on the kit's machine passed 9 of 9 on 3 December 2026,
with nothing to work around.

## From power-on to play

1. Copy the zip into `work/` and start the kit's server
   (`python3 kit/scripts/tools.py gnw`).
2. Load it and name the buttons, from MAME's driver block for FP-24
   (`work/boot.py` does steps 2 to 4). Chef has no left and right on
   alpha and beta: they are on the R3 row. Alpha is the Infinite Lives
   test pad, active low, and nothing is wired to beta. power_on waits
   while either reads low ($03CA, $03D0); the kit's server reads a pin no
   button names as 1, as MAME does, so only alpha is named:

   ```python
   import sys, os; sys.path.insert(0, "kit/gnw")
   from gnw import connect
   m = connect()
   m.rom(os.path.abspath("games/gnw/chef/work/gnw_chef.zip"))
   m.wiring(buttons={"time": "R4.K1", "game_b": "R4.K2", "game_a": "R4.K3",
                     "alarm": "R4.K4", "right": "R3.K3", "left": "R3.K4",
                     "cheat": "alpha", "acl": "acl"}, low=["alpha"])
   ```

3. Power on lights every segment and starts the time's setting. Run 2 s,
   press Time for 0.2 s and run 1 s: the clock, with its demo. Save
   `m.save(os.path.abspath("games/gnw/chef/work/clock.gnw.json.gz"))`.
4. Press Game A for 0.3 s and let it go (the game starts when the button
   is released), run 3 s and save `work/play-gamea.gnw.json.gz`, at
   106,496 cycles from power on. The listing is built from it; it holds
   the ROM, which is all the listing reads from it, so the moment does
   not matter.

## Steady state

There is no interrupt.

- **The clock:** the chip sleeps (CEND, sleep at $0030) and wakes at
  $0000 on a button of R3 or R4 or on the 1 Hz flag. Each second it
  adds the second and plays a step of the clock's demo (clock_second,
  $01C0), with four foods and a chef who walks by himself, then draws
  the time and sleeps again.
- **A game:** the chip never sleeps. game_loop ($0280) reads left and
  right, waits a fixed time (pass_wait), counts the pass and keeps time.
  When the passes reach the period ($00, $01) a step runs (game_step, $0257):
  the pans go down, the click, the cat may change, and one column's food
  moves (col_step, $0580), in the order column 1, 3, 2, 4. Game A passes
  over column 4.
- **Power on and ACL** start at $03C0 (page $0F, step 0, power_on).

## The loader, in a paragraph

There is none. The program is in the chip; power on runs power_on.

## Files on the media

| File | Bytes | What it is | Where it lands |
|---|---|---|---|
| `fp-24` | 1,856 | the program | the ROM, $0000-$073F in the order the chip runs it |
| `gnw_chef.svg` | 199,518 | MAME's drawing of the screen, one shape a segment | not in the chip: the screen the kit's pages draw on |
| `vespovar/vespovar.svg` | 144,128 | MAME's drawing of the Elektronika clone's screen | not used: another unit's screen |
