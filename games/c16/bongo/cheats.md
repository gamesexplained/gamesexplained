# Bongo on the C16

[Plus/4 World](https://plus4world.com/software/Bongo) gives two changes for a machine-code monitor. Apply them after loading. Both worked live in the Winter Events copy. Addresses and values are hexadecimal.

| Change | Write | Undo | Test |
|---|---|---|---|
| Keep lives | $3B45 = $00 | $01 | At $3B44 subtract zero instead of one. Triggering a fall with $311B left four lives at the next $3AC7. The control had three. |
| Stop the ordinary countdown | $3B65 = $2C | $CE | BIT replaces DEC. With $3B60 at zero, time stayed at 119 for one pass. The control fell to 118. |

The second change leaves the cost of travelling by letter at $36A3 and the payout at $3E19 intact.
