# Carrier Command — TODO

Current tier: **platinum** (Silver with a Play tab that is the whole game,
ported and held to the game's code in lockstep, and Fast CPU).

## For Diamond

- Gold: a person's pass over the copy, section by section, then `tier`
  `diamond` (`AGENTS.md`, "Definition of done").

## The listing

- The sample found 19 of 65 comments wrong (29 %), over the mark: audit
  every comment on a proven model, bank 3's economy first (what each bit
  of an island's byte 2 means beyond its owner and bit 7; the shipments
  at $C57B; the pods' settings).

## Leads for Discoveries

Each is in `facts.md`, "Leads", shown so far only by a forced setup. A
section needs it shown in play from a start.

- The Omega's leave step 3 writes into its own code ($CDF4, bank 7): get
  our carrier near the Omega in play, or damage it below $C8, and watch
  $BBBE stay at 3.
- The target search loses the kind after the first thing past the
  searcher ($C631, bank 7): needs the Omega's missiles, drones or aircraft
  choosing among our craft.
- Ramming writes the debris count into bank 7 ($CB86, $CBA1).
- The near test in the depth sort ($C0BC, bank 0): render the lockstep's
  state c5-p0900 both ways and see whether a frame differs.
- The drone landing clearing another thing's byte $0C ($F29B, bank 6).
- For the Omega's retreat and the target search, record play
  (`kit/skills/core/65-inputs`): from an Action start, attack the Omega
  until its shields are under $C8, and fight its aircraft with a Manta.
  Find what the Omega does once $BBBE stays at 3; that is the section.
- Static drawn from the game's own code: the damaged radar's picture
  ($B069, 200 bytes from $C000-$C3FF) and the camera's ($EB8A), shown
  beside the instruction bytes they are made of. Check it live first.
- Ramming: inside $3E8 the two carriers ram and both are lost
  ($CB2F in bank 7, from the listing alone). Check it in play, and what
  the manual says, before a page uses it.

## Pages

- Map: draw each island's own shape (`island_draw`, $C12E in bank 0) beside
  its dot, and the islands' jobs in the Action game.
- Graphics: the islands' 3D shapes and the defences on them.
- How it works: the islands' economy once the audit settles bank 3.
- Check the title tune's envelope against ZEsarUX's AY (site/lib/ay.js
  follows the data manual, not a measurement), then mark the envelope's
  notes on the piano roll and say in a sentence what it does to them.
- Discoveries, the slow clock: a picture of one pass, 9 frames on the 128
  (the 7 counted, the copy, the lost interrupt) beside 7 with Fast CPU,
  and a two-minute countdown beside a real clock.
- How it works, time lapse: measure on the port how many frames a
  time-lapse turn takes, and whether a held click on the icon (the
  interrupt repeats a held click every 5 frames after 30, $8585) sets the
  25 again on every turn.
- How it works, music: how much slower the busiest stretch of the tune
  runs, in one figure.
