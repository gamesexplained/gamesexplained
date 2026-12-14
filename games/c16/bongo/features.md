# Bongo on the Commodore 16

## Sources

Read on 12 December 2026. The magazines disagree about the jewels. The inlays describe different controls. Treat each as evidence about the copy its writer saw.

- [Plus/4 World](https://plus4world.com/software/Bongo) lists both editions, the title and game pictures, the menus and a reported freeze on the second screen. The locally saved files named `bongo_*.gif` are comparison stills from its [gallery](https://plus4world.com/dl/screenshots/b/bongo_main.gif).
- [Kingsoft's German inlay](https://plus4world.com/dl/covers/b/bongo_german_inlay.jpg) gives the story, five diamonds, six screens, controls and scoring. [Anco's construction instructions](https://plus4world.com/dl/covers/b/bongo_anco_back.gif) cover the editor.
- [Your Commodore, June 1986](https://archive.org/details/YourCommodoreIssue21Jun86/page/n34/mode/1up) describes ten jewels. [Commodore User 32, p. 47](https://archive.org/details/Commodore_User_Magazine_Issue_032/page/n46/mode/2up) reviews the music, graphics and designer. [The Centre for Computing History](https://www.computinghistory.org.uk/det/19650/Bongo/) describes collecting letters in order.
- [Videospielgeschichten's history of Kingsoft](https://videospielgeschichten.de/kingsoft-wie-in-deutschland-die-ersten-spiele-entstanden/) describes Udo Gertz's editors and Brigitte Gertz's arrangements. [Brigitte Gertz at Plus/4 World](https://plus4world.com/profile/Brigitte_Gertz) lists Bongo.
- The contributor's PRG on a PAL C16 in plus4emu. The PNGs in reference are emulator captures.

## What the supplied program does

| Feature | Status | Evidence |
|---|---|---|
| Title, credits, music | live | $26F8 credits Udo and Brigitte Gertz and announces Winter Events. M switched off music at $2C0F. |
| One or two players, lives, level and first screen | traced | $2DE9 and $2194. Differs from the inlay's function keys. |
| Walking and falls | live | Differs from the port 1 instruction. $2C9C reads port 2. Left moved Bongo. Missing the clock sent him down. |
| Ladders, slides, launchers, conveyor and doors | traced | $3528, $35DC, $3635 and $36DF select motion by foot and body cells. |
| Fixed letters | live | Fire at the initial O moved Bongo to B and took six units at $36A3. |
| Princess Legia and Batrus | traced | The story is on the inlay. $3DC7 moves Bongo beside the princess on a clear. |
| Diamonds | live | Five simulated contacts gave 1,500 and selected the clear path. Differs from the ten in Your Commodore. |
| Flying letters | live | $3D29 and $3E8E gave 500 plus 2,000. Differs from the inlay's bonus and the museum's longer word. The diamond test is separate. |
| Pursuers | live | $3B15 set one or two visible pursuers and two step sizes across the five menu levels. $3928 chooses routes. |
| Time, points and extra lives | live | $3B60, $3BA1 and $3E19. A change in the ten-thousands digit added a life. |
| Death, handover and last life | live | $3B3A led to Player 2 or Game Over with one life left. |
| Pause and quit | live | Help/F7, Space and Run/Stop at $3AFC. |
| Six pictures and difficulty | live | All six drawn. Preloading a sixth clear at level 4 took $3B88 to picture 0 and level 5. A full circuit by stick alone remains untested. |
| Next, erase and play | live | $2E3C and $2E7E. Erasing leaves four placements. |
| Placement and sizing | traced | $2EAC and $2F3F. F1 selects the pair. Stick with fire changes kind or size. |
| File menu | live | Holding Return into Load Save jammed the processor. The PRG loses the continuation at $3F4B. File format open. |
| Music and cues | traced | $33CC, $1C7E and $3DAC share the voices between phrases, steps and events. |
| Second picture freeze | open | Tried the picture with moving pursuers and read the route scan and overlap loops. No matching freeze observed. The file menu jam is a different failure. |
| Time and life changes | live | Both monitor writes worked. See cheats.md for their limits. |
