# Auto Zone on the Commodore 16

## Sources

Read on 12 December 2026. The supplied PRG and the screens from its PAL C16 run are the primary evidence for this build.

- [Players cassette, credits and instructions](https://plus4world.com/dl/covers/a/auto_zone_cover_front_large.jpg) for the XL-Procon, joystick, points and bonus.
- [Chris Archer, H & D’s C16 Plus/4 Handbook, volume 2 issue 2, p. 7](https://plus4world.com/pubs/h_and_d_handbook/2_2/h_and_ds_c16_plus_4_handbook_volume_2_issue_2.pdf#page=4) for the long jump and flashing prize selection.
- [Das Mond-Auto, Aktueller Software Markt, November 1987, p. 15](https://plus4world.com/pubs/aktueller_software_markt/1987-11/aktueller_software_markt_11_1987.pdf#page=15) for a second contemporary assessment.
- [Compute mit, C16 special 3/88, p. 10](https://plus4world.com/pubs/compute_mit/sa_1988-03/compute_mit_sa_1988_3.pdf#page=10) for a German review of the jumping and scrolling.
- [100+4/2, pp. 27–28](https://plus4world.com/pubs/100+4_2/100+4_2.pdf#page=28) for the zone count and start selector.
- [Plus/4 World](https://plus4world.com/software/Auto_Zone) for the four landscapes, credits and monitor suggestions. Reference shots for comparison came from [the gallery](https://plus4world.com/dl/screenshots/a/auto_zone_01.gif) and [the ending](https://plus4world.com/gameendings/Auto_Zone).
- [High Voltage TED Collection](https://plus4world.com/hvtc/Auto_Zone) for the length and rhythm of the tune.
- [MobyGames](https://www.mobygames.com/game/61771/auto-zone/) and [The King of Grabs](https://thekingofgrabs.com/2020/01/05/auto-zone-commodore-16-plus4/) for the direction of travel, input and speed choices.

## Features

| Feature | Status | Test |
|---|---|---|
| Joystick 2, left for faster, right for slower | live | $2180 and $2221. Neutral keeps the speed. |
| Two speeds | differs | $0340 held 2, 1 and 0. The three values at $224C gave three measured speeds. |
| Keyboard control | live | A and 4 changed speed and X started play and jumped through the same bits of $036D as the stick. See facts.md for the latch state. |
| Fire jumps | live | $21B5 accepted a held press on landing. Left changed speed in flight at the first gap. |
| The front wheels can hang off the edge | live | One $F6 in the fourth position still satisfied $227F. Left and fire cleared the gap. |
| Direction and hazards | differs | The buggy faces left. $1D97 moves the road right. $18E0, $230B and $2317 test walls and roofs, $27FD tests a fall, including water. |
| Crashes and retries | live | Four hands-off attempts started at the same place. $24EE took a buggy each time. |
| Five points a metre | differs | $2346 gives five per 128 driving passes. A single section gave 10, 20 or 25 in the same stretch. |
| Extra buggy and 10, 250, 500 or 1,000 points | live | All four awards tested. Holding fire gave 10. $26A4 stops at nine buggies. $27F0 skips prizes on the last zone. |
| Fifteen zones in the Hungarian guide | differs | The selector on the following page takes 0–15. $27F0 sends the sixteenth to the ending. |
| Four groups of four zones, followed by escape | live | All sixteen visited via $23FA. The last course mixes earlier designs. With $18DD returning on impact, zone 16 reached FREE!! at $280A. |
| Score, buggy counter and best score | live | $1DCB, $1EDF, $2376. Both scores survived the last crash. $1BB0 resets the left score. |
| 64 notes, twelve frames per note | live | $23BC read $1AA0 in sequence. $2399 reloaded 48 for four calls per frame. The title plays noise at $2987. |
