# Hawkeye — TODO

Next: a full audit of the listing's comments (the sample, seed 1612, found 41 of 100 wrong), then Gold page by page.

Tier: Silver. 19 of 19 parts at 100 % (420,882 bytes).

## For Gold
- Full audit of the comments, then a new sample.
- Reader-review leftovers (work/reports/reader-review.md) still open: a picture of the talk's colour trail as it was meant to look; the level creatures put together and animated on Graphics (the type records at $3553/$355B and the offsets enemy_sprites_place patches into itself need tracing first); items, item spots and the exit marked on the Maps (item_draw's column sum through $0C and the screen counter needs tracing first). Done: Hawkeye's run and the ending's figure animated, the bat's unseen shape marked, item icons in the Gameplay table.
- A sound-effect player (sfx_start $9397, sfx_play $918E) on the Music tab.

## Open questions
- What item kind 6 ($012F, read by player_fire) changes in a shot.
- What the title's F5 switch ($6CDB) does in play.
- What RUN/STOP ($1F93 in irq_bottom) does; C64-Wiki says it pauses and T restarts.
- Whether the main file M changes the start address at $01FF/$0200 on its way in.
- Which side-2 track holds which level file; anything hidden on side 1 outside the files listed.
- Per-creature colours on the Graphics tab (shown in the play area's shared colours).

## For Platinum
- A Play tab: the engine ported to JavaScript and run in lockstep with the game.
