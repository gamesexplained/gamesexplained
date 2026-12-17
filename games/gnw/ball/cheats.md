# Ball — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Every ball is caught, whatever the pose (the unit's own Invincibility test pad) | pad_cheat ($35) bit 0 set; on the unit, K4 held at power on | live: Game B left alone for 120 s scored 580 and never ended |
| The speed held at its fastest | period_lo ($26) 3 and period_hi ($27) 0, written after each step (set_period sets them again) | candidate |
| Choose the pose without the buttons | juggler_pose ($3B) 0, 1 or 2; it shows at the next drawing | live |
