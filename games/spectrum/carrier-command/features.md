# Carrier Command — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The Spectrum 128 and +3 instructions, Mission Briefing and Operations
  Guide, https://spectrumcomputing.co.uk/pub/sinclair/games-info/c/CarrierCommand.txt, read 12 December 2026
- Crash 62 (preview) and 63 (review), Sinclair User 81 and 87, Your
  Sinclair 43, ACE 22, The Games Machine 18 (archive.org scans, read 12
  December 2026; links on the Overview)

## Features

| Feature | Status | Where |
|---|---|---|
| Strategy game: every island neutral but the two bases | live | $BC00 as loaded; `levels.html` |
| Action game: a "balanced mid game" | live | bank 3 $CA32: islands 0 to N ours (N 13 to 16), the rest the enemy's |
| Manual word before the game, two tries | live | bank 7 $C008; two wrong answers clear memory and reset |
| Time lapse speeds up time, the enemy's too | live | $9E41 sets $B98E = 25; bank 6 $C79C runs 25 extra passes |
| Time lapse does not shorten the messages screen's time-outs | confirmed | the timers count interrupts ($A967), the time lapse counts passes |
| Colour coding: blue friendly, red enemy, green neutral | confirmed | the map's island marks |
| Carrier: speed, rotation, autopilot to an island | live | `port/src/c-b6sim.js` (carrier_move $CB9D) |
| Fuel use, doubled in a time lapse | live | bank 6 $CA8C |
| Damage control: eight systems, repair settings 0 to 2 | live | bank 3 $D8C6; the How it works widget |
| Resource network: base, resource, factory and defence islands, stockpile | traced | bank 3's islands' turn $C3F6, shipments $C57B; comments uncertain (audit recommended) |
| Walrus (AAV) direct control, laser, Harbinger missiles, pods, virus bomb | live | bank 6 kinds' routines; port checked in lockstep |
| Manta direct control, Quasar laser, Assassin missiles, Quaker bombs | live | bank 6 kinds' routines; port checked in lockstep |
| Carrier defence: turret gun, laser cannon, surface missiles, defence drones, flares | live | bank 6 and main; port checked in lockstep |
| The Omega: pods, aircraft, drones, missiles | live | bank 7 $CB05 and on |
| Save and load the game position (tape or +3 disc) | traced | the disc/tape icon's page; not run in this analysis |
| Surrender ('s' on the surrender page) | traced | icon page; not run |
| Title tune by Dave Lowe | live | bank 4 $C000, $D0C0; recorded on How it works |

## Beyond the documentation

Found in the code, not in the manual.

- A language menu for English, French and German that the release
  jumps past (bank 7 $C2BC); Discoveries.
- A lost craft was meant to sound a 96-frame alarm; a JR one byte short
  makes it 64 ($904C); Discoveries.
- On the Spectrum 128 a pass takes 9 frames where the limiter plans 7,
  and the game's clock runs at 0.9 of real time ($AC9E, $A967); How it
  works, Discoveries, the Play tab's Fast CPU.
- A second copy of the loading picture is kept in bank 4 at $E500 for
  the title page ($D104).

## Open questions

- The bugs listed under "Leads" in `facts.md`, each shown only by a
  forced setup so far.
- Bank 3's economy: what each bit of an island's byte 2 means beyond the
  owner (bits 0 and 1) and working (bit 7).
