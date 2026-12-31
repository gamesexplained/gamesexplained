# Pitstop II — orientation

## The image

The North American disk of 1984, from the C64 Preservation Project's
10th Anniversary Collection on archive.org, a G64 of the original with its
protection. The directory is titled PITSTOP II and holds PITSTOP, RUN ME,
PITS, TITLE and MTNS. Two more disks from the same collection were
compared: the European one, whose program differs in 14 bytes of names and
in the page at `$9403`, and Epyx's bonus disk of Christmas 1987, whose
game is in sectors a standard drive cannot read.

## From power-on to play

1. NTSC machine. Autostart the G64 (`kit/c64/vice.py`, `autostart`).
2. The loading picture appears after about 15 seconds and stays while the
   rest loads.
3. The menu. Stick up and down moves, left and right changes, the button
   on START THE RACE goes on.
4. Type a name for each driver, or RETURN to keep the old one.
5. PRESS YOUR BUTTON: the first port whose button goes down belongs to
   driver 1.
6. Snapshots: `work/entry.vsf` at the hand-over (`$9403`), the image the
   listing is made from; `work/menu.vsf`; `work/race1.vsf` in a race;
   `work/pit1.vsf` with driver 1 in the pits.

## Steady state

The processor port is `$35` in play, so RAM lies under the ROMs and the
chips stay in view. The interrupt vector is at `$FFFE`. In a race a chain
of raster interrupts runs down the screen: horizon, kerb stripes, sprites
and status line for each view. The step of the game runs inside it, one
step a frame. Code from `$3300` to `$54C7` runs the race, `$6D00` to
`$7FFF` the pits, `$9400` to `$9D16` the menu and `$9D3F` to `$A1FF` the
standings. The video chip looks at `$C000` to `$FFFF`: two screens at
`$C000`, car sprites from `$CC00`, hills at `$C800`, character sets built
by the game from `$E000`. The disk is never read again after loading.

## The loader, in a paragraph

PITSTOP loads over the KERNAL's vectors and starts RUN ME, which shows
the picture in TITLE, copies MTNS under the chips at `$C800`, loads PITS
to `$1000` and starts it at `$9403`. The page from `$9403` is scrambled on
the North American disk, and the high halves of its bytes are in one
sector that no file holds.
