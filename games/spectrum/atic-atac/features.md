# Atic Atac · ZX Spectrum 48K

| Status | What the player encounters | Evidence |
| --- | --- | --- |
| live | A figure beside a coffin remains until a key. Space reaches the menu. | ZEsarUX, title and menu captures |
| live | 1 keyboard, 2 Kempston, 3 cursor. 4 Knight, 5 Wizard, 6 Serf. 0 starts. | The menu spells it Serf. The inlay transcription says Surf. |
| live | 1, 4, 0 starts a knight in the entrance with four exits, one of them the ACG door. The red seal is part of the scroll. | First room capture and the faces in room 0 |
| traced | Q W E R move left, right, down and up, including diagonals. T fires an axe, spell or arrow. | $93BE and $817C, all three in test_play.js |
| traced | Z and Symbol Shift take or drop. A fourth object displaces the oldest at the player's feet. | $938B, $92F5, $93E3 and $9358 |
| traced | Caps Shift and Space pause. The pause loop disables interrupts so the clock stops. Kempston and cursor inputs are decoded separately. | $9489, $9398 and $93BE |
| live | The scroll shows elapsed time, score, energy, reserves and inventory. | Opening capture and $A219 |
| traced | Five floors in the instructions. The graph connects 149 rooms, counting the exit. Stairs, timed doors, trapdoors and passages connect them. | $757D, $915F, $91BC, $9421–$942F and $9731 |
| traced | Key colours have to match. The red key moves with its guard. The three gold fragments follow one of eight arrangements. | $9222, $98D2 and $94B6 |
| traced | Food adds 64 up to 240. The chicken shrinks even at rest. Mushrooms cost one per touch. | $8C63, $8E78 and $988B |
| traced | Three roaming monster slots can be active. Shots and contact trigger a burst. A spare life leaves a grave at death. | $83EA, $8566, $85B2, $875F and $95A9 |
| traced | The yellow cross repels the vampire and the cyan spanner kills the guard that tests for it. Other residents patrol, chase or take possessions. | $8862, $8906, $8988, $89ED and $8AFF |
| traced | Escape needs the three gold pieces in order. The final T prints, the percentage peaks at 99 and play returns to selection after the result. | $961B, $971F, $96C9, $8C4A and the no-input trace |
| traced | The beeper plays footsteps, weapons, pickups, door clicks, hits, meals, materialisation and falling sounds. | $A3A8 through $A4BD, $9731. No music driver found. |
| open | Whether the clock and all enemy encounters can be matched during a complete unassisted escape in the browser. | test_play.js exercises the ending in controlled states. Browser timing and refresh differ. |

## Sources

Read on 20 December 2026.

- [Original 48K cassette inlay, transcribed by Lee Tonks](https://worldofspectrum.net/pub/sinclair/games-info/a/AticAtac.txt) for controls, premise and features.
- [Spectrum Computing catalogue 9305](https://spectrumcomputing.co.uk/entry/9305/ZX-Spectrum/Atic_Atac) for credits, hardware and the reported ending typo.
- [CRASH 2, March 1984](https://www.crashonline.org.uk/02/atic.htm) for the room estimate, grave markers, review scores and the [review screenshot](https://www.crashonline.org.uk/02/images/atic.gif).
- [CRASH 51 on Ultimate](https://www.crashonline.org.uk/51/ultimate.htm) for the studio and family.
- [Atic Atac on Wikipedia](https://en.wikipedia.org/wiki/Atic_Atac) for the inventory limit, friction, energy and enemy behaviour to check.
- The other screenshots are from the supplied snapshot in ZEsarUX.
