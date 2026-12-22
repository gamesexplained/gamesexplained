# Last Ninja 2 — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 21 December 2026

Both disk sides booted in VICE and every level reached by the game's own
route (`orientation.md`). The program turned out to be the one System 3
re-released in 1990 as Last Ninja Remix, whose fifteen listings are in
this repository and audited. With the contributor's agreement the Remix's
names and comments were mapped onto Last Ninja 2's fifteen parts (byte
windows found once in each, then routine by routine), and every part
reached 100 % coverage. The differences found on the way: two files per
level here against the Remix's one, the loader's file names, the music
drivers (the Remix's title loads start and play their tunes at other
entry points), the second fire button and
joystick level skip the Remix adds, and the two switched-off cheats only
this game has.

## 22 December 2026

The 60-verify sample (seed 2212, 100 comments, one checker agent) found
22 wrong, all of them beliefs carried from the Remix: labels named with
the Remix's addresses, scene pointers without their relocation, the
reset routine's stores, two hooks named for what they do in the Remix,
and an eight-byte file header where this loader reads five. Each was
fixed everywhere by script and the listings rebuilt. The Remix's Maps and
Graphics widgets were moved to this game's addresses by label; the Music
tab needed the bytes each level file loads with put back, because the
level listings were made in play. A level's in-game tune of The Mansion
and of The Final Battle are the same bytes.


## The reader review

One reader agent on claude-opus-5-5, which wrote none of the pages, read
the built site against the notes (`work/reports/review/findings.md`): 17
findings. Fixed: the Maps tab's script returned an undeclared variable
and drew nothing (`test_levels.js` tests the drawing block, not the
page's loader, so it passed); the Street's knock-down row read two bytes
past its 16-area tables; the loader paragraph now says only that the I
is never sent; GAME OVER, which restarts the level with what the player
brought into it, has its own Gameplay section; the level figures from
the Graphics captions (boat, motorbike, pots, alligator and item 10,
panther, helicopter) are on Gameplay, and the helicopter question is
settled; the lock's starting code 1111; the energy bar at a level's end
rises only halfway; bare hex and a label name in Gameplay prose replaced;
the Remix's missing cheats stated as what its copy holds; orientation's
five-byte patch; and `InitializeLevelStatus` in all seven levels and the
engine's `enemy_energy_by_area` corrected. Not taken: the reader said J's
setting starts at 0, but every level's `EngineEntry` sets the saved copy
`$03CB` to 1 (`$8D3C` in Central Park), so each level starts in the
middle setting as Controls says. The weapons' item numbers stay, now
recorded in `facts.md` as carried from the Remix.
