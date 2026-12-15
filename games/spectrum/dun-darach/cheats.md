# Dun Darach — cheats

Pokes that change the game within its own parameters. Each one names the
variable it changes and whether it has been tested live. Untested pokes are
labelled as candidates.

The pokes below come from a trainer file (`.pok`) for the game found
online during the research; its labels are quoted. Each is checked against
this release's code.

| Effect | Poke | Status |
|---|---|---|
| "Characters don't move": `step_character` returns before it moves anyone | POKE 41443,201 ($A1E3 = RET) | live: over 3,000 frames of explorer play, the characters' places changed in 1 of 5 samples, against 5 of 5 without it |
| "Unlock doors": the key check in `try_door` always jumps past (JR Z becomes JR) | POKE 34378,24 ($864A) | candidate: traced in the code. It opens doors that want a key, and leaves every exit check (a locked house's letters, the shop's licence and platina, the pearl) as it was |
| "No enemies" | POKE 34999,255 ($88B7) | does something else in this release: $88B7 is the address byte of `LD ($B0E4),HL` in `enter_room`, so the poke stores a shop's price at $B0FF and the shop asks whatever price the last shop left |
| The things carried: 1 to 60 for a thing, plus 128 for one not paid for | POKE 45391/45392/45393,n ($B14F-$B151, `inventory`) | candidate: traced (`draw_inventory_panel`, `exit_shop`) |
| Money: four BCD bytes, least significant first | POKE 45395,153: POKE 45396,153: POKE 45397,153 ($B153-$B155, `money`) | live: the poke holds through 600 frames of play; the panel is drawn again only when the hand or the money changes, and `draw_inventory_panel` then prints the bytes as 999999 (traced, not seen) |
