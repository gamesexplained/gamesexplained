# Ball — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

MAME's ROM set `gnw_ball.zip`. It holds `ac-01`, the Sharp SM5A's
program, 1,856 bytes, CRC32 ac94e6e4 and SHA-1
8270cb61f9fbff252eafec411b4c67f0171f8687, and `gnw_ball.svg`, the
screen, 71,748 bytes, CRC32 7c116eaf; both match MAME 0.289's driver.
The SVG draws 66 of the chip's 72 segments: 28 for the four digits and 38 for the game. The program is the chip's
mask ROM: the unit's whole program, with no loader and nothing in front
of it.

`check-emulator` on the kit's machine passed 9 of 9 on 16 December 2026,
with nothing to work around.

## From power-on to play

1. Copy the zip into `work/` and start the kit's server
   (`python3 kit/scripts/tools.py gnw`).
2. Load it and name the buttons, from MAME's driver block for AC-01
   (`work/boot.py` does steps 2 to 4). Ball has one row of buttons wired
   to ground (MAME's `inp_fixed_last`), so the buttons are `GND.K1` to
   `GND.K4`; K4 is the Invincibility test pad. Right is alpha and left is
   beta, both active low:

   ```python
   import sys, os; sys.path.insert(0, "kit/gnw")
   from gnw import connect
   m = connect()
   m.rom(os.path.abspath("games/gnw/ball/work/gnw_ball.zip"))
   m.wiring(buttons={"time": "GND.K1", "game_b": "GND.K2", "game_a": "GND.K3",
                     "cheat": "GND.K4", "right": "alpha", "left": "beta",
                     "acl": "acl"}, low=["alpha", "beta"])
   ```

3. Power on lights every segment and starts the time's setting at 12:00.
   Run 2 s, press Time for 0.2 s and run 1 s: the clock, with its demo
   ball. Save `m.save(os.path.abspath("games/gnw/ball/work/clock.gnw.json.gz"))`.
4. Press Game A for 0.3 s and let it go (the game starts when the button
   is released), run 3 s and save `work/play-gamea.gnw.json.gz`, at
   106,496 cycles from power on. The listing is built from it; it holds
   the ROM, which is all the listing reads from it, so the moment does
   not matter.

## Steady state

There is no interrupt.

- **The clock:** the chip sleeps (CEND, sleep_now at $002C) and wakes at
  $0000 on a button of the grounded row or on the 1 Hz flag. Each second
  it adds the second (add_second, $054C), draws the time and the demo,
  moves the demo's ball one place on the outer arc and sleeps again.
- **A game:** the chip never sleeps. main_loop ($0300) checks for a
  catch, then poll_loop ($031C) reads left and right eight times for each
  pass it counts. When the passes reach the period ($26, $27) a step runs
  (step_now, $032E): one ball moves one place (step_a, $02C0; step_b,
  $0280), and after_step ($03A5) keeps the time, works out the period from
  the score and draws the screen.
- **Power on and ACL** start at $03C0 (page $0F, step 0, power_on).

## The loader, in a paragraph

There is none. The program is in the chip; power on runs power_on.

## Files on the media

| File | Bytes | What it is | Where it lands |
|---|---|---|---|
| `ac-01` | 1,856 | the program | the ROM, $0000-$073F in the order the chip runs it |
| `gnw_ball.svg` | 71,748 | MAME's drawing of the screen, one shape a segment | not in the chip: the screen the kit's pages draw on |
