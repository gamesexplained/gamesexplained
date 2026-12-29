# Toki — agent history

- 2026-10-08, first pass (tier none): the cartridge header read, booted to stage 1, one web search; an empty listing so the page builds.
- 2026-10-08, Bronze: orient (hand-over at $51FB, two raster handlers and a per-frame CIA 2 NMI), the game alphabet found from the stage card, the register census on a trace from six entry points, twelve routines named. Page fetches were refused by the network proxy; features rest on search summaries.
- 2026-10-22, measured pass: ten routines under update_player named (player_fire, player_animate, set_idle_aim, track_stage_section, block_property_at, object script and type handlers) and what player_mode 0-2 do; coverage 23.5 % to 30.5 %.

## 28 October 2026: makers, arcade original, afterwards and difficulty

The pass ran on `claude-sonnet-5-5`, which the kit does not list as proven, so it wrote copy only and changed no listing comment or symbol. Four sections were added at the end of the overview, after the steward's own sections: the makers, the arcade original, afterwards, and difficulty. Sources read in full: Wikipedia's wikitext, Games That Weren't's entry (which says there was never an earlier C64 version), two articles on the fan remaster, an interview with two of the 2018 remake's makers, and a review of that remake. The 2018 remake's reception and the remaster's credits come from those pages. A checker on `claude-opus-5-5` read the four sections against the saved pages; its findings and the corrections are in the commit.



## Maps redrawn from the cartridge (Sonnet 5.5)

The cartridge image was unpacked (bank 0 `unpack`, stage block at $0C01) and each stage's row tables read. The earlier pictures put every row at column 0. Rows actually start at their own first column: row address plus column gives the data, and a row ends where the next begins. Stage 3 was drawn 87 wide and shifted; stage 4 showed wrapped bytes in its top rows; stage 2 row 0 and stage 5 had a few cells of block-table bytes. Checked: first row starts at the end of the block table, last row ends at the end of the row data, every byte used once. Placement choices between two closing layouts were made by eye on the pictures.

## 1 November 2026: approved minisite editorial revision

The contributor reviewed a separate preview across all tabs and approved its implementation and pull request. The opening tab is labelled Overview. The introduction brings the playing experience, makers, reviews, and remaster story forward; the cartridge and frame detail remains expandable with its bookmarks. Gameplay, Maps / levels, and Graphics select one stage at a time and link matching stages across tabs. Maps offers fitted and original-size views. Controls adds an aiming explanation limited to flat ground, checked against player_fire at $AF34. Music keeps its driver and uses simpler tune labels. Source, About, the technical annotations, and tier remain unchanged. Existing research supplies the historical claims; the manual-summary and map-verification limits remain explicit.
- 2026-11-08, Gold pass 2 with the steward, page by page. Drafted first on a stale fork main, then carried onto the current main (Overview, stage browsers, and Music player already merged). Pages 1-5 drafted on Sonnet 5.5, the rest on Opus 5.5. The listing lacked 3,238 bytes of the sound driver: 23 command handlers reached only through patched jmp tables, and the tune scripts, left Undefined and outside the ledger. Traced the driver on the kit's 6502 from the play snapshot, typed the handlers as code and $6F06-$7CBC as data, described them, and rebuilt the listing (coverage stays 100 %; the player's byte check now covers 5,869 bytes instead of 2,587). The trace found the effect-start bug at $6659, whose stray write reaches a SID mirror; the player now folds mirrors.

## Reader review, 21 December 2026

A reader that wrote none of the pages (kit step 75-review, Opus 5.5) reported 11 points. Fixed: Controls #aim no longer says a weapon fires in eight directions (`player_fire` only aims up, up-diagonal or ahead on the ground, and ahead in the air); the Overview drops a test note and names the Levels tab; "not checked" cells read "unknown". The aim widget, effect names, missing Discoveries, Levels method text and Graphics figures are in TODO.md.
