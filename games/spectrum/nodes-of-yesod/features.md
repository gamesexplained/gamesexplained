# Features — Nodes of Yesod (ZX Spectrum 128K)

Compiled from the Odin Computer Graphics manual, contemporary reviews (*CRASH* #19, *Your Spectrum* #17, *Sinclair User* #41 & #50), the 128K scrolling marquee, and live play before reading the disassembly.

## Core objective and structure

| Feature | Description | Status |
|---|---|---|
| Lunar surface | Side-view surface screens with starry sky, Earth, cyan horizon mountains, craters, and popping moon moles. | observed |
| Underground cavern maze | Flick-screen maze of 256 cavern screens beneath the Moon's surface. | open |
| Eight alchiems | Eight coloured crystal keys ("alchiems") scattered through the caverns; collecting all eight lets Charlie locate and destroy the black monolith. | open |
| Colour clue / matching alchiems | The 128K marquee states: *"WHAT YOU DO IS FIND A CLUE, OF RED, MAGENTA, GREEN OR BLUE... WITH EIGHT THE SAME - SEEK THE MONOLITH"*. | open |
| Black monolith | Final target hidden deep in the caverns once all eight alchiems are collected; destroying it completes the game. | open |

## Controls and player mechanics

| Feature | Description | Status |
|---|---|---|
| Control selection | Title menu selects `1 KEYBOARD`, `2 KEMPSTON`, `3 CURSOR`, or `4 INTERFACE II`. | observed |
| Charlie movement | Walk left/right (alternate bottom-row keys), somersault jump (`Q–R` row), plant gravity stick (`A–L` row), switch to/from mole (`1–0` row), pause (`ENTER`). | observed |
| Music toggle (128K) | `DELETE` toggles 128K AY-3-8912 music on/off (stated in the 128K scrolling marquee). | open |
| Moon mole capture | Wait on the surface for a mole to pop up from a crater and stand/jump on it to take it into the caverns. | open |
| Mole digging & combat | Switch to the mole to move in 4 directions, chew through edible cavern walls to open passages, and destroy vulnerable monsters or whirlwinds. While the mole digs, Charlie cannot move. | open |
| Gravity sticks | Down plants one beside Charlie, for 512 steps. While it stands the drifting monsters, the red spaceman among them, go straight down and burst on the floor; path creatures ignore it. An extra life sets the supply to four. | traced |
| Falling damage & updraft shafts | Short falls are safe; falling from a great height costs a life, except in deep shafts with an updraught that lifts Charlie safely back up. | open |
| Whirlwinds | Teleport Charlie to another cavern screen on contact (can be destroyed by the mole). | open |
| Health, lives & timer | HUD shows 8 alchiem slots, `LIFE` (health gauge + lives count, starting at 3), and `TIME` (`H:MM:SS`). Vital signs tick away and hits drain life force. | observed |
| Extra lives | Pickups scattered in the caverns that award an extra life and refill gravity sticks. | open |

## Enemies

| Feature | Description | Status |
|---|---|---|
| Vulnerable creatures | Spring teddy bears, bugs, crystal clouds, whirlwinds — can be destroyed by the mole (or squashed per manual). | open |
| Indestructible creatures | Horned demons, rock monsters, fish, worms, birds, cockroaches — follow fixed paths, bounce Charlie around, and drain energy on contact. | observed (fish seen) |
| Red spaceman (mugger) | Indestructible astronaut in a red spacesuit who steals Charlie's collected alchiems on contact; neutralised by gravity sticks or leaving the screen. | open |

## 128K enhancements, audio & presentation

| Feature | Description | Status |
|---|---|---|
| 128K loading screen | Dedicated "NODES of YESOD 128K" loading picture loaded into bank 7 (`$C000–$DAFF`) and displayed via `$7FFD` screen-1 paging while the game loads. | observed |
| Title screen & marquee | Charlie portrait, animated starfield, Odin logo, control menu, and scrolling cyan marquee with credits and game rhyme. | observed |
| AY-3-8912 3-channel music | 128K title tune and in-game music played via the AY-3-8912 chip from bank 6. | observed |
| Digitized speech | Eight recorded clips, played through the beeper: a welcome on the title screen, and seven during play (the words are in `facts.md`). | traced |
| Endings & Game Over | Out-of-time, game-over, and victory screens showing completion percentage and final time (strings visible at `$9971–$99E8`). | open |
