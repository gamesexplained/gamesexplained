# Yie Ar Kung-Fu on a PAL Commodore 64

## Image and boot

The supplied ZIP labelled Imagine 1985 PAL holds one G64 disk. Extract it locally as `work/original.g64`. SHA-256 is `329df59e74030d0225be196b5c33cfe5f26ce349aa91e9e1a4a9a207ffcc6579`. The credits give Konami 1985 and Imagine 1984. The latter is also part of the company name in the manual. Track 17 names Ocean and Konami and says 1986, the C64 release year reported by C64-Wiki. ZZAP! reviewed the game in April 1986.

1. With PAL x64sc, true drive emulation and the image in drive 8, autostart the first file, equivalent to LOAD "*",8,1. Allow the flashing border to run through to the blue title and ranking cycle. No trainer selection was needed.
2. To capture handover, wait until the stripes and the bus receiver at $0385 are active. Arm an execution stop at $0400. Save `work/entry.vsf` there before the first LDA #$18. The port reads $36. The first jump after the VIC write goes to $04AF.
3. From the title, press and release Fire on joystick 2. The menu lists credits, one or two players and bonuses. Leave one player selected. Press Fire again and release. Either port works on the menu. The run used six PAL frames down and fifteen released on port 2, then the same on port 1. Wait through HOT FIGHTING HISTORY and STAGE 01. Fight with joystick **2**.
4. `work/game6.vsf` is the listing snapshot. From the first gallery capture following those two presses, advance 390 PAL frames with both sticks neutral. Oolong and Buchu are together at the waterfall. For an earlier checkpoint, stop at the first $BB67 from the stage caption and save `work/first.vsf`. All snapshots omit ROMs.

## Loader and steady state

The eight directory entries include a wildcard boot and KUNG alias at track 6 sector 1. The same 366-byte payload loads at $0101. Several other entries lead into copyright text or padding rather than normal file chains. The fast loader transfers linked sectors outside those chains. The path through $037E uses the CIA 2 serial port and exclusive OR. Many payloads after the two link bytes match handover RAM after XOR $B6. See media.json for sample matches and the blocks whose final locations remain unresolved.

One resident program covers the ten bouts. The game changes the sprite set by exchanging RAM and decodes both backgrounds from RAM. During combat the CPU port reads $35. The hardware IRQ vector at $FFFE points to $C398. The handler patches a subroutine call at $C3AC for the next raster split. The main loop at $A09D consumes the frame flag through $BCE1. The KERNAL vector at $0314 is not the combat interrupt. See facts.md for the layout.
