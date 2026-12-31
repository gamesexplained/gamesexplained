# Paperboy — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Ride through everything on the street and the course | `$2378` = `$60` (`check_rider_tile` returns at once) | live |
| Start on another day | `$107C` = 0 (Monday) to 6 (Sunday), during a day; it counts from there at the day's end | live |
| Every house delivered to | fill `$35FF` to `$3613` with 1 before the end of the day (`house_delivered`) | live |
| Bonus of the reader's choice | `$35B0`, two decimal digits; each is worth 100 points | live |
| Spare lives | `$2A91`; the hats on the panel show two at most | live |

Without a poke: a breakage bonus of exactly 3 and then a customer's small
window makes 99, worth 9,900 points at the end of the day (Zzap!64 printed
this as a tip in February 1987).
