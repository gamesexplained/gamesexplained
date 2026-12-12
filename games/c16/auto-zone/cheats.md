# Auto Zone monitor changes

All values are hexadecimal. Apply to the unpacked game in RAM. Reload
a clean snapshot between tests. The [Plus/4 World entry](https://plus4world.com/software/Auto_Zone)
gives three monitor changes. The first two work directly in this build.

| Effect | Change | Live result |
|---|---|---|
| Retain the buggy after a crash | $24EE from CE to 2C | BIT replaces DEC on $033B. A crash returned to $1909 with four buggies. |
| Continue through impacts | $18DD from 4C to 60 | RTS returns to the driving loop. Holding left took zones 1 and 16 to their finishes even after a fall into the water. |
| Start on another zone | $1BB6 from 00 to 0F for the last zone | $033D became 0F. The same X filled all three score bytes with 0F. The increment at $1BC3 made the display byte 10, so the banner read 10. |
| Choose the course and its matching banner | At $23FA set $033D to the zero-based index and $034E to the displayed number in packed decimal | 0F and 16 gave the final course. Tested all sixteen pairs. Stop before $1B12 instead to see the changed number on the way in. |
