# Varmit monitor changes

Pause after unpacking. Addresses and bytes are hexadecimal. These are
independent experiments on the supplied PRG in plus4emu. Reload the
snapshot to undo each one.

| Change | Live check |
|---|---|
| $19FE = $AD | Reading the life count in place of decrementing it left four after a forced loss. |
| $1E25 = $AD | Replacing the contact jump by a read returned to play with four lives at the collision. Timeout has its own route. |
| $11FA = $2C or $AD | Each replaces the increment by a read. With the countdown about to expire, the hand stayed at seven. Decimal POKE 4602,173 gives the latter. |
| $0366 = $00 | With play in progress this meets the empty target test at $3093. The clock bonus ran in the mine 16 probe. |

[Plus/4 World](https://plus4world.com/software/Varmit) also lists
$0336 = 00 to finish a level. Here that cleared the last two digits
of 000050 and the ten targets remained. The entry point after the
decoder is $2B95. Packed-file offsets and trainer menus can vary by copy.
