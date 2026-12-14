# Powerball — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`work/powerball.tap`: a raw tape file (C16 TAP) of the Mastertronic
cassette of 1986, from the TOSEC set "Commodore C16, C116 & Plus-4"
(archive.org, `tosec-20161111-commodore-c16`), sha256 `3ebbeea8…`
(`media.json`). It holds three items: the KERNAL header, whose spare
bytes carry Novaload's turbo loader; the 256-byte boot file
`POWERBALL`, loaded at `$0140`; and the game, one Novaload block named
`NOVA`, `$1000`-`$3FFE`.

Two other dumps were compared and not used. TOSEC's "Power Ball (19xx)
(P Strassen)" tape holds the same `NOVA` bytes. TOSEC's program file at
`$1001` differs from the tape in 14 bytes (`$1003`, the ball's
characters at `$1A3A`-`$1A5F`, and `$2F0E`): a copy saved after play.
The analysis is of the tape's bytes.

## From power-on to play

1. Start the kit's plus4emu server on the C16 (16 KB, PAL)
   (`python3 kit/scripts/tools.py plus4emu`), reset, and run 150 frames
   to BASIC's READY.
2. Put the tape in (`tape` with `work/powerball.tap`) and type `LOAD`
   and RETURN. The KERNAL finds `POWERBALL`, loads the boot file, which
   shows the Novaload banner `NOVALOAD N103131` and loads `NOVA`: about
   20 seconds of the machine's time.
3. The boot file calls `$1677` (`start_game`). The game starts playing at
   once: there is no title screen. The ball hangs at the left while the
   jingle plays, then drops.
4. `work/entry.p4emu` is saved at the first instruction of `$1677`,
   with the tape taken out. RAM `$1000`-`$3FFE` there equals the `NOVA`
   file byte for byte. `work/play-round1.p4emu` is 100 frames later,
   during the jingle. `/tmp/pb/boot.py` and `/tmp/pb/entry.py` did this;
   the route is the one above.

## Steady state

The interrupt is the KERNAL's IRQ entry, sent through `$0314` to
`irq_handler` at `$1244`. TED's raster interrupt alternates between
line 57 (the play screen at `$0800`, multicolour, the fine scroll) and
line 153 (the panel screen at `$2000`). The character set is at `$1800`
in RAM. The ROMs stay in. Nothing is reloaded: the nine levels are all
in the one block, as the map at `$3100` and the events at `$3C64`.

Snapshots kept in `work/` for later steps: `lv9-start.p4emu` (a new
game started on level 9 by setting the map pointer, `facts.md`),
`lv9-stuck.p4emu` (the ball stopped under the last step of level 9),
`past-end.p4emu` (after the four continues, on the level made of
garbage).

## The loader, in a paragraph

The boot file loads over the stack page, so it runs by being returned
into. It prints Novaload's banner, calls the turbo loader that the
KERNAL put in the tape buffer at `$0333` with the header, and when the
block has loaded calls the game with `JSR $1677`. Not annotated further,
by policy.
