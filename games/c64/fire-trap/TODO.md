# Fire Trap — TODO

Tier: Silver. The listing was annotated on an unproven model, then audited in full on a proven one (`claude-opus-5-5`); the two samples after the audit each found 3 of 60 wrong, one over the mark.

## Open

- Draw another sample with a new seed: both samples after the audit were one over the mark, mostly from stale label names that a sweep has since replaced.
- Check the facts the page hedges: the second pickup state (`state_8_countdown_pickup`), the money bags (likely pickup kinds 0 and 1) and suit (likely the countdown that makes him unhurtable) the retro blog names, collision classes 2 to 4, and stage 0.
- Fetch the manual and a C64 magazine review, then add the Overview's C64 reception section. A search of the Zzap!64 scans (issues 22 to 32) found no Fire Trap review; the archive's server failed on part of it.
- Graphics: animate the people at the windows (`update_window_people`, shapes from `$C9DE` by bits 0 and 3 of their state); when bit 0 changes was not traced.
- `spray_hits_birds` (`$39E3`) tests the hit the wrong way round (on Discoveries, from the simulator). Confirm it by playing.

## Next for Gold

- Curate each page with the contributor: rewrite the Overview, Gameplay, Controls, Maps, Graphics, Music and Discoveries copy (`copy` is `agent-draft`).

## Ideas for the page

- A Play tab: the stage maps and spray are the natural start.
