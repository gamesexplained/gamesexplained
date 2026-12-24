# Lethal Weapon — TODO

Tier: **silver**. Listing sampled, audited and sampled again on a proven
model; `media.json` answers every item on the disk.

Next (each needs the disk image):
- Explain on Maps why the B stages and L2A, L2AX and L4A each have a door
  back to L1AX: read each overlay's exit list (14 bytes an entry, as at
  `$3790`) and check whether those entries can be reached.
- Draw the enemies and pickups on the Maps tab from each overlay's
  records ($3970) and walkers ($3868); find the frame of the extra-life
  pickup, which stage 1A's records do not hold.

Ideas:
- One frame of play rebuilt from memory with `kit/c64/frame.py` (needs the
  game running in the emulator).
- Name the tune the VGMPF calls "Game Over" (needs a recording to compare).
