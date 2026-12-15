# Ancipital — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

| Effect | Poke | Status |
|---|---|---|
| Room 68 plays its WAKEY WAKEY! wave and stops crashing the computer | `POKE 36864,23` (`$9000` = `$17`, the W this copy's `ANC1` leaves out) | live: entered in VICE with the byte put back, the wave of alarm clocks ran |
| Easy drains strength four times as slowly | `POKE 24156,8` (`drain_rates` + 2, `$5E5C`, from 2 to 8) | candidate: read in `restart_program`, which sets `drain_count` and `drain_rate` from it |
| Start with more lives | `POKE 19938,N` (`start_lives_byte`, `$4DE2`, the operand `restart_program` loads; 9 as loaded) | candidate |
| Start in another room | `POKE 19936,N` (`start_room_byte`, `$4DE0`, 0 as loaded) | candidate: `restart_program` sets `room_number` from it before the first `enter_room` |
| Bring back a G goat that was missed | `POKE 20551,0` (`goat_item_flags`, `$5047`) | candidate: `check_item_flag` lets the goat appear again while its flag is 0 |
