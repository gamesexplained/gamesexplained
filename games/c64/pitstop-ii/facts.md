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
high byte is six miles an hour; the screen shows the fraction too. Each frame the accelerator adds `$12`, the
turbo `$09` more (fire and forward together; fire alone is the
accelerator), the brake takes `$40`. While the engine pushes, or with an
empty tank, drag takes half the high byte. A coasting car keeps its speed
(*live*). From `$22` (204 mph) the accelerator counts as pressed, so a car
left alone keeps going (see Pedals and drag). The cap is `$29FF`, 251 mph.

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
adds none. On the race view the driver's own car shows the front tyres'
colours on its front wheels and the rear tyres' on the rear ones: the same
two sprites, recoloured on the way down (`set_tyre_colours`, `$3735`).
Leaning on the kerb is a touch every second frame, since the car is put
back 9 units: a new tyre on Pro burst after 3.5 seconds (*live*).

**Fuel** (`burn_fuel`). Each frame takes 4`v` + 12, plus 72 with the turbo,
off a tank where one unit of the gauge is 32,768; half that on Rookie and
Semi-Pro. The race starts with 72 units. Run in the simulator for one lap
of Brands Hatch on Pro at a steady speed: 39.8 units at 48 mph, 34.0 at
96, 32.0 at 150, 30.9 at 210, and 42.9 at 246 mph with the turbo.
Pumping adds one unit every 16 frames; the 75th empties the tank (*live*).

**Traffic**. One car for each two segments of the lap: 57, 43, 49, 64, 42
and 53. All move at half the drivers' average speed plus 48 mph, a
driver who is out or in the pits left out of the average. Every second
one weaves (`place_nearest_traffic`): odd slots, so always the yellow,
purple, orange and light green ones. Their place comes from the frame
counter alone, 128 frames across, 128 waiting, so all weave in step. Even
slots hold one of eight lanes. A knock moves a car 3 units for the rest of
the race, 64 at most. Traffic never looks at the other cars.

**Car against car** (`test_car_crash`). A rear tyre of the car in front
and a front tyre of the one behind wear. Both take the average speed, the
front one 6 mph more; the rear one loses 6 mph and stands two frames.

Level and straight, two cars touch at 54 dots between their middles, the
width of one car, and are pushed apart when they overlap by 16 dots or
less. Leaning on each other they stood 37 to 49 dots apart (*live*).

**The computer's car wears out too**. The verge, the knocks, the burst and
the crash are indexed by driver, and `computer_driver` only supplies the
stick. On the game's own code, Brands Hatch, Pro, three laps (*live*): left
alone it stopped once, with a tyre at stage 5 and 3 units of fuel, and
finished. With driver 1 held 16/256 of a segment behind it, from four
moments on each side, a tyre burst in all eight races, after 52 to 205
seconds, one of them after a pit stop; the clock then reads `$80` or more,
which the standings show as DNF. In traffic it does touch the verge; with
the road clear it never does.
`start_race` clears both crash flags, the wear and the tanks, so after a
DNF it lines up again in the next race of a Grand Circuit (*live*): one
knockout a race, six a circuit.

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
(`$61AB`), driver 1 in 18:15 and driver 2 in 18:33 (`$61AF`, minutes in
binary: `$12` is 18). That averages about 215 mph, within the cap of 251.
Both cars stand at the start (`$619B`, `$618F`). The last lap number was
drawn for a car leaving the pits with eight laps done (`$4C12`). The last
straight's length, worked out when a track is first raced, is filled in
for Brands Hatch and Sebring only.

## Distances

By the speedometer a segment is 0.0569 miles, so the laps are 6.49, 4.89,
5.58, 7.28, 4.78 and 6.03 miles. The manual gives 2.65, 4.8, 4.36, 5.2,
1.65 and 3.38: only Hockenheim agrees. The bends of every track add up to
720 degrees a lap.

## Pedals and drag

Drag is applied only with the accelerator held, so a coasting car keeps
its speed. From 204 mph the program holds the accelerator itself. Push
and drag are whole numbers, both 18 at high bytes `$23` and `$24`, so the
accelerator alone stops at 209 mph (`$22EE`) and a faster car comes down
only to 221 (`$24ED`) (`speedStep` in `src/pit2.js`, checked against the
game's code by `test_sounds.js`; the coast from 251 to 221 also run on
the game's code from `race1.vsf`, 20 seconds).

## The computer driver's blind spot

`computer_nearest_car` compares the rows of your car and the traffic's as
signed numbers, and a car up to `$15` behind has a row below 0, so it
counts as the nearest. The driver then steers only for the half you are
not on, without the turbo, and the traffic ahead is ignored. On the
game's code from `race1.vsf`, Brands Hatch, Pro, 24,000 frames, with your
car set 12 to 18 behind it each frame: 104 to 124 mph and 164 to 273
collisions with the traffic; alone, 180 mph and 8. At 20 behind, 148 to
150 mph and 58 to 63. `src/duel.js` is the page's model of it.

## The wheel gun's volume

`play_wheel_gun` sets attack 0 and sustain 15 on its note frames only. The
gun starts on a noise frame on most stops, with the envelope settings the
voice had before. After the engine's or a tyre's settings the level falls
to 0 within three frames, and that gun is only a click; after another gun
it sounds in full. The Sound tab plays the full one.

## The black half

While a half is redrawn for the pits or the road, its interrupt sets the
extended colour bit with multicolour on (`$3EE2`), and the chip shows
black: 13 frames going in, 9 coming out (counted by setting `$50` in
`race1.vsf` and `pit1.vsf` on the kit's simulator). Landrum describes the
trick in Commodore Magazine, August 1989, page 70.

## Sound

No music in play, and no sound for a skid or a collision. Voices 1 and 2
are the engines of the two cars; in the pits each carries its own driver's
wheel gun, pump and tyre sounds. Voice 3 is the burst tyre's noise, the
three beeps of the finish and the fanfare of thirteen notes on the
standings. The engine's note drops at 96 and at 168 mph.

## The listing's error rate

See `accuracy` in `game.json`.

## Live tests

With VICE 4.1.1 through `kit/c64/vice.py`, 31 December 2026: a race
against the computer to the standings, coasting, holding, a pit stop with
overfilling and a worn tyre put back, a burst from traffic, and the six
rounds of a Grand Circuit with the finish poked.
