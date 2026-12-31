# Cheats & POKEs — Nodes of Yesod (ZX Spectrum 128K)

All POKEs below were verified directly against `main` (`$5B00-$E17F`) in the 128K release.

| Effect | Address (Hex) | Address (Dec) | Original Bytes | POKE | How it works |
|---|---|---|---|---|---|
| **Infinite lives** | `$9E41` | `40513` | `$35` (`DEC (HL)`) | `POKE 40513, 0` | Replaces `DEC (HL)` on `$5B12` (`lives`) with `NOP`, so Charlie never loses a life on monster collision or fatal falls. |
| **Infinite gravity sticks** | `$9CB1` | `40113` | `$35` (`DEC (HL)`) | `POKE 40113, 0` | Replaces `DEC (HL)` on `$9D8E` (`gravity_sticks`) with `NOP`, so dropping a stick no longer uses it up. A new game starts with none, so collect an extra life first, which brings four. |
| **Freeze 10-hour mission clock** | `$96B7-$96B9` | `38583-38585` | `$CD $95 $97` (`CALL $9795`) | `POKE 38583, 0 : POKE 38584, 0 : POKE 38585, 0` | NOPs out the BCD-seconds increment call before storing `$5B17`, freezing the 10-hour mission timer permanently. |
| **Set lives directly (up to 9)** | `$5B12` | `23314` | `3` at start | `POKE 23314, 9` | Directly sets Charlie's life counter (the game's own extra-life pickup caps `$5B12` at 9 at `$A213`). |
| **Instant 12.8-hour secret marquee** | Bank 6 `$CC04` | — | `$00` (255 loops) | Set bank 6 `$CC04` to `1` | Reduces the title-screen marquee wrap counter from 255 loops (12h 48m 29s) to 1 loop (~3 minutes) so the hidden Odin team credits at `$CCA5` appear on the next wrap. |

## Built-in Controls & Shortcuts
- **Toggle 128K AY music**: Press **DELETE** (`Caps Shift + 0`) during play to mute or unmute the in-game AY soundtrack (`bank-06` `$C2B4`, 50-frame debounce).
- **Pause**: Press **ENTER** to pause the game (Charlie crouches until resumed).
