# Dino Eggs — orientation

How to get from the contributor's own copy to the analysed state.

## The image

A G64 image of a 1541 disk ("GCR-1541"), 286,164 bytes, SHA-256
`7bef576296eee72e399faf0de2591bb8a3d4f76adcb0380b98bf73af95c1c659`: the
Micro Fun disk of 1984, NTSC, with its copy protection. The directory lists
DINO EGGS and DINO EGGS DUP, two copies of one program, byte for byte the
same, 31,618 bytes with the load address `$0400`. One sector, track 18
sector 18, has a bad checksum on purpose. There is no crack or trainer.

The emulator's checks passed 57 of 57 (vice-mcp v4.0.0), so no
workaround applied.

## From power-on to play

1. Set the machine to NTSC (`MachineVideoStandard` 2) and reset it.
2. Autostart the image. The program loads over the text screen, so its
   first kilobyte shows as the loading picture. BASIC runs `10 SYS(2064)`.
3. `work/loaded.vsf`: a stopping checkpoint on `$0810`, armed after the
   autostart has reset the machine.
4. `work/entry.vsf`, the hand-over: a checkpoint on `$0882`, after the
   disk check. Memory from `$0400` to `$7F7F` is still the file's, and the
   listing is built from it.
5. The title page follows; the slab falls and the story scrolls. Fire in
   port 2 starts a game.
6. `work/play-level0.vsf` is saved about 12 seconds later, on level 0.

`work/level0.vsf` to `level9.vsf` were reached by setting `level_count` one
below the level, `lost_count` to 1 and `leave_timer` to 2, so that the
game's own `leave_level` built the next one. `settled0` to `settled9` are
the same after the arrival by warp.

## Steady state

`$01` holds `$1D`: chips visible, both ROMs out. The raster interrupt goes
through `$FFFE` to `raster_irq`, and to `story_irq` while the story scrolls;
the NMI goes through `$FFFA` to `restore_key`. The game reads nothing from
the disk after its check. Start-up unpacks the shapes to `$8600`, and each
level writes its scenery over `$2400`-`$2BC0`, where the packed shapes
were.

## The loader, in a paragraph

There is none: the KERNAL loads one file. The program itself opens the
command channel, asks the drive for track 18 sector 18 and reads the
answer. Anything but error 23, a bad checksum, resets the machine.
