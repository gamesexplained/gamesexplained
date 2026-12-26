# Flagman — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

MAME's ROM set `gnw_flagman.zip`. It holds `fl-02`, the Sharp SM5A's
program, 1,856 bytes, CRC32 cc7a99e4 and SHA-1
d03d9a6b278bc11df7839708831241b5fa805f69, and `gnw_flagman.svg`, the
screen, 56,163 bytes, CRC32 3aa97c65; both match MAME 0.289's driver.
The SVG draws 41 of the chip's 72 segments: 23 for the four digits and
the colon, 18 for the game. The program is the chip's mask ROM: the
unit's whole program, with no loader and nothing in front of it.

`check-emulator` on the kit's machine passed 9 of 9 on 21 December 2026,
with nothing to work around.

## From power-on to play

1. Copy the zip into `work/` and start the kit's server
   (`python3 kit/scripts/tools.py gnw`).
2. Load it and name the buttons, from MAME's driver block for FL-02
   (`work/boot.py` does steps 2 to 4). The buttons 1-4 are R3's K1-K4,
   Time, Game B and Game A R4's K1-K3; the Infinite Lives pad is beta,
   low when held:

   ```python
   import sys, os; sys.path.insert(0, "kit/gnw")
   from gnw import connect
   m = connect()
   m.rom(os.path.abspath("games/gnw/flagman/work/gnw_flagman.zip"))
   m.wiring(buttons={"b1": "R3.K1", "b2": "R3.K2", "b3": "R3.K3", "b4": "R3.K4",
                     "time": "R4.K1", "game_b": "R4.K2", "game_a": "R4.K3",
                     "cheat": "beta", "acl": "acl"}, low=["beta"])
   ```

3. Power on lights the boxes and the bars and starts the time's setting
   at 12:00. Run 2 s, press Time for 0.2 s and run 1 s: the clock. Save
   `m.save(os.path.abspath("games/gnw/flagman/work/clock.gnw.json.gz"))`.
4. Press Game A for 0.3 s and let it go (the game starts when the button
   is released), run 3 s and save `work/play-gamea.gnw.json.gz`, at
   106,496 cycles from power on. The listing is built from it; it holds
   the ROM, which is all the listing reads from it, so the moment does
   not matter.

## Steady state

There is no interrupt.

- **The clock:** the chip sleeps (CEND in sleep_keys, $051D) and wakes at
  $0000 (wake_up) on the 1 Hz flag or a button of R3 or R4. Each second
  it adds the second (add_second, $0403), and clock_second ($0500) moves
  the flagman's flag on, copies the time and draws.
- **A game:** the chip never sleeps. Game A shows its sequence
  (show_next, $02D7, a flag at a time with its tone, play_tone, $0280)
  and then waits for the presses (a_wait, $0244); Game B shows a number
  and waits (b_wait, $0190, with its bar steps at b_step, $01AD). Every
  loop calls tick ($0400), which adds a second when the 1 Hz flag is
  set, so the clock keeps time through a game.
- **After a game:** the chip sleeps with the game's last screen
  (over_sleep, $021F) for 5 to 6 minutes, then the clock.
- **Power on and ACL** start at $03C0 (page $0F, step 0, power_on).

## The loader, in a paragraph

There is none. The program is in the chip; power on runs power_on.

## Files on the media

| File | Bytes | What it is | Where it lands |
|---|---|---|---|
| `fl-02` | 1,856 | the program | the ROM, $0000-$073F in the order the chip runs it |
| `gnw_flagman.svg` | 56,163 | MAME's drawing of the screen, one shape a segment | not in the chip: the screen the kit's pages draw on |
