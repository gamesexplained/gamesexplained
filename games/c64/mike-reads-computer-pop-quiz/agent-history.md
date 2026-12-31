# Mike Read's Computer Pop Quiz — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 13-14 November 2026, Silver on claude-opus-5-5

- **The tape.** `tap.py` read the KERNAL boot program and stopped at 799 seconds of turbo pulses. The boot program's last bytes said Novaload; reading its pulse routine gave the format, and `work/novaload.py` decoded all 26 files with every checksum right. The first stop on the loader's jump went to `$4000`, the second stage, not the game; the KERNAL load log showed file "2" loading over the stage, and the hand-over is the return at `$40E2`.
- **Parts.** The program loads whole; choosing a question block loads the effects code over `$4F00`-`$53FF` and the block over `$B800`-`$FEFF`, where the menu's code was. The first layout had two parts; the menu's own bytes in those ranges were then split into a part of their own, so the listing shows both what the menu runs and what a block brings.
- **Question blocks in VICE.** A snapshot does not keep the tape's place, so `work/fastload.py` serves each load from the decoded files at Novaload's entry (`$033C`) and resumes at its exit (`$03AF`). Stepping the machine while waiting for loads blocked the server at first; waits that let the machine run fixed it.
- **The questions.** Rather than decode the compressed text, `work/allq.js` and `work/clues.js` call the game's own builders on the kit's 6502, once per record of each block, which is how the Questions tab got all 1,275 questions and 80 clue items. The contributor asked whether the brackets round song titles were real: the bubble's font draws "(" and ")" as quotation marks, checked live (`work/shots/bt-*.png`).
- **Annotation.** Five helpers on claude-opus-5-5, one at a time, each on its own range or part (title `$0000`-`$1FFF`, `$2000`-`$3FFF`, `$4000`-`$B7FF`, the menu part, the quiz part). Helper 3 found the disassembler had decoded stretches of the title bitmap as code (`$6C50`-`$72E9`). Two of helper 1's names were wrong and fixed after helper 2 read their users (`$0DFC`, `$1845`).
- **The sample.** Seed 77133, 60 comments, read by a fresh checker on claude-opus-5-5: 8 wrong, all of them held when read against the code, and 18 comments corrected for them.
- **The pages.** The sound players run the game's own music driver and effects code. The effects were silent in the first try in node because nothing in the effects code sets the volume after a load; `fx_init`, which the block loader's `irq_setup` calls, does, and each effect button now runs it first. The Graphics tab drew the "frame tiles" as a sheet whose colours matched nothing on the screen; running `draw_frame_tiles` on the kit's 6502 showed they are the speech bubble's outline, and the section was rewritten. The panel font's wide letters drew as garbage until `draw_glyph` showed the second byte of a line is 8 bytes on, not the next byte.
- **The repeat bug** was measured by running `pick_question` 200 times from different seeds: repeats start after 27.8 of 43 questions on average, and sooner after another block has been played, because the asked-question bits are never cleared.
- **No Levels tab.** Every round is played on the same screen; the five question blocks are data of one layout, shown on the Questions tab.

## 14 November 2026, Platinum on claude-opus-5-5

- **The port.** Six helpers on claude-opus-5-5, one at a time: a frame (`reference/pq-core.js`) and a worked example (`random`, `draw_tile`), then the interrupts and display states, the drawing and text printer, the questions, the show, and the menu. Each routine was tested against the game's code on the kit's 6502 from saved machines (`work/play/t-g*.js`), then the whole game was run in lockstep with `kit/c64/lockstep.js`: 80 passes from the show's start, the block loads, and from the cassette's hand-over for one and two players.
- **The LOAD stand-in.** The first lockstep stalled at `$35B7` after a block loaded: the stand-in left interrupts off. Novaload's exit sets `$01` = `$37`, the motor flag `$C0` and clears the I flag; the stand-in does the same.
- **The fx_start race.** The only difference the lockstep kept meeting was in `$D416`/`$D418`: the interrupt can fall inside `fx_start`, which shares the voice tables with the interrupt's player. The lockstep counts such a pass as the race and resyncs; Discoveries has it.
- **The listing.** Porting showed 5 comments wrong and 4 incomplete; all 9 were corrected (accuracy row "play").
- **The page.** Helper 6 built `reference/pq-play.js` on the pattern of the other C64 Play tabs. The answers' sprite text rows showed stray pixels until the handlers' video-chip writes were placed at offsets measured on the kit's machine with the video chip's DMA on, and the menu's pauses ran about 70 frames fast until the sprite fetches were taken from the processor's time. The tape's effects file differs from the quiz listing at `$50DE` (a byte the effects player writes), so the page carries the tape's.
- **Novaload in `tap.py`.** Once the Short Circuit branch was merged, the contributor asked for Novaload in `kit/c64/tap.py` on this branch. Its files read the same as `work/novaload.py`'s, byte for byte. Read beside the merged "pages" format, the tape first gave about 220 false page blocks, since that format has no checksum; trying Novaload first, and taking a file only when its header checksum is right, fixed it. `media.json` was scanned again: the one undecoded stretch became 26 files, 9 matched to the parts by the scan or by hand, and the others answered as the loading picture and question blocks 2 to 5.

## 30 December 2026: the Sound tab

The music and sound sections moved from `index.html` to a `sound.html` of
their own, with the text and the players unchanged. Links to the old
addresses are redirected in `game.json`.
