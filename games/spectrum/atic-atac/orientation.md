# Starting Atic Atac on a 48K Spectrum

The contributor supplied a 35,220-byte .z80 snapshot. Its SHA-256 is
`e1923b737328a5ff311cea5a6af39cf492a671509857b8efac765c8eb27bc1d0`.
The 30-byte header has a nonzero PC ($1F3E), SP $5FF9, IM 1 and bit 5 of byte 12 set. The ED ED runs that follow encode the 48K RAM. This is a compressed version 1 snapshot. There is no tape directory or bank switch to reconstruct.

ZEsarUX 13.0 on Linux x86_64 passed 47 of 50 interface tests. For `count-while-running`, count between bounded runs. For `load-keeps-frame-phase`, reload before both trials. For `warp`, change speed at launch. All captures here used normal speed. The footprint check was clean. The renderer matched 64,512 pixels in both FLASH phases on a repeat after an initially black capture.

## Recipe

Use the Spectrum launcher, then the Python ZRCP client in `kit/spectrum/zesarux.py`. Save snapshots under `tools/zesarux-home/snapshots/` and copy them to the ignored work folder.

1. Stop with `enter_step()`, clear breakpoints, release keys, send `hard-reset-cpu`, stop again and call `snapshot_load` with the supplied file. The loading picture is already in RAM. BASIC has reached PAUSE 0 followed by RANDOMIZE USR 24576. There is no trainer choice on that path. The earlier tape loader is outside this snapshot.
2. Set breakpoint 1 to `PC=6000H`, set input to `fffffffffffffffe00` (Space), then `run(300000)`. At $6000 clear breakpoints and release Space. Save **work/entry.sna**, the listing image. SP is $5FE7 before the game moves it to $5E00. The loading screen is intact. The game uses ROM below $4000 and RAM through $FFFF.
3. Advance 45 frames and save menu.sna. Reload it, press 1 for six frames, release for six, press 4 for six and release for six, then 0 for eight and release for 100. Use the client's frames call once per interval. Save play.sna. At this point the room and scroll are visible and the player is still forming.
4. For the input comparison, reload play.sna, wait 120 frames, hold W for 18, T for 16 and release for 150. Save later.sna. From separate loads of later.sna run 15 frames with W or with no input. The knight's X byte at $EA93 changes from $60 to $7E with W and stays at $60 without it. Y stays $68. Holding T for another 12 frames after W puts $43 in the weapon slot $EA98.

The ROM IM 1 interrupt at $0038 advances FRAMES at $5C78. Stops in play included $003A and $003D, with the game's object pointer in IX. The main loop at $7DC3 polls the counter and enters $7EB2 for the fast objects. At $5CB0 the byte $E9 dispatches through HL. Do not start a trace with just the ROM interrupt.

Between the hand-over and play 21 bytes differ from $6000 to $A4FF, including the locations of loose objects, FLASH bits, scratch records and patched operands. None differ from $A500 through $D50B. The large blank area at the top receives the game’s working records. The copy at $8D61 moves $1570 bytes from $600D to $EA90. It ends exactly at $FFFF. Use the hand-over for the original records, illustration and unpatched instructions. SkoolKit reads this image with the control file rebuilt by `kit/scripts/symbols_import.py`.

## Reference images

`loading.png` is the picture at the hand-over, `title.png` the options menu, `play-knight.png`, `play-wizard.png`, `play-serf.png` and `play-explore.png` the first room and a little after, `room-wizard.png` a room with the wizard in it, and `victory.png` the escape screen, reached by writing `$8E` to `$EA91` during play. They were taken from the 48K snapshot in ZEsarUX 13.0 by the second run described in agent-history.md.
