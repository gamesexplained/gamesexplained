# Pitstop II — verified technical facts

Current truth for this game. Unless marked *live*, a fact comes from
reading the code in `work/entry.vsf`. `d` is a driver, 0 or 1; `v` is a
speed's high byte (six miles an hour to the unit).

## Build

North American disk, 1984. The European disk's program has MISTER NIKE in
place of EPYX ROBODRIVER (`computer_name`) and the page at `$9403` in the
clear; every other byte of PITS is the same. The program is one file of
45,056 bytes for `$1000` to `$BFFF`.

## Memory layout

| Thing | Where |
|---|---|
| Road characters, five sets of 224 | `$1000`, `$1700`, `$1E00`, `$2500`, `$2C00` |
| Race code | `$3300` to `$54C7` |
| Bend lists, map paths, track tables | `$54F8` to `$5A75` |
| Car sprite tables | `$5A76` to `$5BDD` |
| Remains of an earlier build | `$61E4` to `$6CFF` |
| Pit code, characters, crew sprites, screen | `$6D00`, `$8000`, `$85C0`, `$9000` |
| Menu code | `$9400` to `$9D16` |
| Standings code and screen | `$9D3F`, `$A200` |
| Lettering, track maps | `$A600`, `$A988` |
| Road layouts, pit lane layouts | `$AE38`, `$BDA8` |
| Hills, car sprites | `$C800`, `$CC00` |
| Loading picture | `$E000` |

## Timing

One step of the game a frame. The race clock counts 60 frames to the
second on every machine (*live*: 120 frames, 120 steps), so on a European
machine, at 50 frames a second, the race and its clock run at five sixths
of the speed.

## Mechanics

**Speed** (`step_controls_ready` to `apply_drag`). A 16-bit number whose
high byte is six miles an hour. Each frame the accelerator adds `$12`, the
turbo `$09` more (fire and forward together; fire alone is the
accelerator), the brake takes `$40`. While the engine pushes, or with an
empty tank, drag takes half the high byte. A coasting car keeps its speed
(*live*). From `$22` (204 mph) the accelerator counts as pressed, so a car
left alone holds about 210 mph (*live*). The cap is `$29FF`, 251 mph.

**Distance**. An eighth of the speed is added each frame, 256 × 256 to a
segment. Laps are 114, 86, 98, 128, 84 and 106 segments (*live* for the
first four) for Brands Hatch, Hockenheim, Rouen, Sebring, Vallelunga and
Watkins Glen.

**Bends**. A list of three bytes an entry: the bend, how it changes, and
how many eighths of a segment it lasts. Bends `$01` to `$12` turn right,
`$1F` to `$31` left, and `$13` to `$1E` open the pit lane on the left.

**Verge**. Costs `$40` of speed a frame and wears the front tyre of that
side by 8, 12 or 16 256ths of a stage by level.

**Tyres**. Eight colours: black, blue, purple, green, cyan, red, yellow,
white. The change to stage 7 is the burst. A knock wears 8, 16 or 32
256ths each frame of contact. Five places add wear, `$3A58`, `$3ACF`,
`$4AF5`, `$4DAE` and `$4DBE`: two for the verge, three for cars. Cornering
adds none.

**Fuel** (`burn_fuel`). Each frame takes 4`v` + 12, plus 72 with the turbo,
off a tank where one unit of the gauge is 32,768; half that on Rookie and
Semi-Pro. The race starts with 72 units. Run in the simulator for one lap
of Brands Hatch on Pro at a steady speed: 39.8 units at 48 mph, 34.0 at
96, 32.0 at 150, 30.9 at 210, and 42.9 at 246 mph with the turbo.
Pumping adds one unit every 16 frames; the 75th empties the tank (*live*).

**Traffic**. One car for each two segments of the lap: 57, 43, 49, 64, 42
and 53. All move at half the drivers' average speed plus 48 mph. Every
second one weaves.

**Car against car** (`test_car_crash`). A rear tyre of the car in front
and a front tyre of the one behind wear. Both take the average speed, the
front one 6 mph more; the rear one loses 6 mph and stands two frames.

**Pits**. One visit a lap. Tyre and fuel work go on together. A worn tyre
put back stays worn (*live*).

**Computer driver** (`$4E4A`, `$735B`). Drives the second car on the same
road by the same rules. Pits with a tyre at stage 4 or more or fuel under
36 units. Takes 69 units of fuel, then changes every tyre worn.
*Live*: Brands Hatch, Rookie, three laps in 5:52.

**Standings** (`show_standings`). Eight computer drivers never race. Their
order is shuffled; the first gets the track's time for three laps, 7:05,
5:23, 6:01, 7:37, 5:34 or 7:19, plus 0 to 31 seconds, and each one after
that 0 to 31 seconds more. 38 seconds come off for each level below Pro.
Six laps double and nine treble the result. Points 9, 6, 4, 3, 2, 1. The
board is in order of this race's time, the FINAL STANDINGS of a Grand
Circuit included (*live*: 5 points above 10). After it the menu returns.

## What the disk file remembers

The file was saved from memory after a race: nine laps at Sebring
(`$61AB`), driver 1 in 12:15 and driver 2 in 12:33 (`$61AF`). Driver 1's
last pit stop was with eight laps done. The last straight's length, worked
out when a track is first raced, is filled in for Brands Hatch and Sebring
only. At the cap of 251 mph nine laps of Sebring take 15:36, so those
clocks come from a build with another speed.

## Sound

No music in play. Voices 1 and 2 are the engines of the two cars and voice
3 is noise for skids, bursts, the wheel gun and the finish. The standings
play a fanfare of thirteen notes.

## The listing's error rate

See `accuracy` in `game.json`.

## Live tests

With VICE 4.1.1 through `kit/c64/vice.py`, 31 December 2026: a race
against the computer to the standings, coasting, holding, a pit stop with
overfilling and a worn tyre put back, a burst from traffic, and the six
rounds of a Grand Circuit with the finish poked.
