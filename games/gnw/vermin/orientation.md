# Vermin — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

MAME's ROM set `gnw_vermin.zip`. It holds `mt-03`, the Sharp SM5A's
program, 1,856 bytes, CRC32 f8493177 and SHA-1
d629432ef8e9fbd7bbdc3fbeb45d9bd70d9d571b, and `gnw_vermin.svg`, the
screen, 105,603 bytes, CRC32 1bd59ef4; both match MAME 0.289's driver.
The SVG draws 67 of the chip's 72 segments. The program is the chip's
mask ROM: the unit's whole program, with no loader and nothing in front
of it.

`check-emulator` on the kit's machine passed 9 of 9 on 1 January 2027,
with nothing to work around.

## From power-on to play

1. Copy the zip into `work/` and start the kit's server
   (`python3 kit/scripts/tools.py gnw`).
2. Load it and name the buttons, from MAME's driver block for MT-03
   (`work/boot.py` does steps 2 to 4). The row of buttons is wired to
   ground, so it is read whatever R selects: K1 Time, K2 Game B, K3
   Game A, K4 the Infinite Lives pad. Right is alpha and Left beta, both
   low when pressed:

   ```python
   import sys, os; sys.path.insert(0, "kit/gnw")
   from gnw import connect
   m = connect()
   m.rom(os.path.abspath("games/gnw/vermin/work/gnw_vermin.zip"))
   m.wiring(buttons={"time": "GND.K1", "game_b": "GND.K2", "game_a": "GND.K3",
                     "cheat": "GND.K4", "right": "alpha", "left": "beta", "acl": "acl"},
            low=["alpha", "beta"])
   ```

3. Power on shows every mole and all three misses, and 12:00 to set. Run
   2 s, press Time for 0.2 s and run 1 s: the clock. Save
   `m.save(os.path.abspath("games/gnw/vermin/work/clock.gnw.json.gz"))`.
4. Press Game A for 0.3 s and let it go (the game starts when the button
   is released), run 3 s and save `work/play-gamea.gnw.json.gz`. The
   listing is built from it; it holds the ROM, which is all the listing
   reads from it, so the moment does not matter.

## Steady state

There is no interrupt.

- **The clock:** the chip sleeps (CEND in sleep_now, $0604) and wakes at
  $0000 (wake_up) on the 1 Hz flag or a button. Each second clock_second
  ($060E) adds the second and moves the show on.
- **A game:** the chip never sleeps. wait_tick ($029D) runs about 105
  times a second until the step is over; step_done ($01A6), then
  move_moles_up ($0257), next_mole ($03D4) and check_strike ($0300) make
  the next step. While a missed mole walks home, wait_tick_walk ($0180)
  takes wait_tick's place.
- **After a game:** game_over_loop ($05AA) keeps the last screen up for 5
  to 6 minutes, without sleeping, then the clock.
- **Power on and ACL** start at $03C0 (page $0F, step 0, power_on).

## The loader, in a paragraph

There is none. The program is in the chip; power on runs power_on.

## Files on the media

| File | Bytes | What it is | Where it lands |
|---|---|---|---|
| `mt-03` | 1,856 | the program | the ROM, $0000-$073F in the order the chip runs it |
| `gnw_vermin.svg` | 105,603 | MAME's drawing of the screen, one shape a segment | not in the chip: the screen the kit's pages draw on |
