# Toki — TODO

Tier: gold (Gold pass 2 on 8 November 2026, every page reviewed with the steward). For Diamond: a Play tab ported to JavaScript and held in lockstep with the game's code (Platinum).

What is still open needs a run of the game, a person, or a source no session could read:

- A Play tab (Platinum): not started.
- A proven model's read of the edits to How it works, Controls, Gameplay, Levels, and Graphics that were drafted on Sonnet 5.5 in the Gold pass.
- Whether a stage script uses object script command 31 to start tune set 0 or 2: the command's operand count is not known for every script command, so the stage scripts were not parsed.
- Graphics: only the enemies and items on screen in the five captures are animated. The rest stream in from the cartridge per section (`stream_cartridge_data_to_ram`), so their shapes are not all in any one capture; decoding the stream tables at $0773 per section would let every object animation be drawn.
- Whether the stage clock's second is a second of real time: `timer_frames` counts 25 passes of the main loop, and whether a pass always takes one frame was not measured. The pages give times in stage-clock seconds.
- Which arcade level the C64 version leaves out.
- The Lemon64 and UVList pages refused automated fetches (HTTP 403); a browser copy would add the Commodore Format review (issue 14, November 1991, 86 %, Steve Jarratt) and readers' views. No scan of the C64 manual was available, and no interview with Al Dukes, Keith Tinman, or the artists was found.
- Bottino's "256-character map" was not checked.
- Stage 3's right edge at column 104 rests on the view limits alone; playing each stage to its edges would settle that and the two placements chosen by the picture (facts.md, "Maps").
- The object definition names at $05A1 come from a contributor's older notes of the cartridge banks, matched by byte position.
- Stage code entries that fall inside instructions are left unnamed; Stage 2's $2E87 and Stage 3's $30CA-$30DA patch targets and the stage 2 sequence tables' purpose are open.
