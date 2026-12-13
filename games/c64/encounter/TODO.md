# Encounter — TODO

Current tier: **Platinum**, claimed: the Play tab is the whole game, and
air is curating the copy. Coverage 100.0 % of 31,707 tracked bytes (6 bytes
bare: the last two of the seven stub JMPs in the title screen).

## For Gold, and with the Play tab Diamond (a human's work)

- Read the How it works page and cut what is dull. The shape-script
  browser shows bytes and tokens; a human who plays the game may want a
  picture of each object at each size instead, which means finishing the
  edge-cell compositor in JavaScript ($AEDB and the mask tables).
- Decide whether the object-table layout (section 04 and facts.md) or the
  reflection trick should lead the page.
- Set `copy` to `human-edited` once the copy has been worked on.

## Open questions worth a session

- Where a shield is lost on a missed gate or a sphere hit: the code path
  found deducts only on the ordinary death routine; the manual says a
  missed gate costs a shield. Play the warp live and count.
- The purpose of $9E31, which toggles the cassette motor bit of $01 every
  frame.
- The meaning of $8460/$8480 (set to 3 per object, no reader found), the
  ring of eight inactive objects 24-31 before an explosion, and the
  sprite frame $CF that nothing points at.
- The six no-op calls into the title screen: Novagen's cassette has
  the same jumps, so what they were for needs an earlier build or the
  disk release.
- Whether the tape version has the same PAL-only check.
- Why the start samples sprite 3's collision ($9D70, 8 in $C0 on the
  kit's C64, where the sprite parked at X 503 runs on into the left of
  the screen) and takes it from the scenery sprites' X at $B9CB.
- The Play tab's passes cost what the game's do within a few hundred
  cycles, so over the long demonstration the page drifts a frame in
  300 from the C64. A cost model fitted per scene, or the view's
  routines timed by the cells they draw, would close it.

## Hand edits to carry into the disassembler project

`symbols.json` was edited by hand and the listing rebuilt with
`listing.py --recomment`, so the project still holds the old text:

- Labels renamed so they read in the pages' sentences: `a_6026` to
  `shields_digit`, `title_row5_vars` to `aim_chance`, `a_68C9` to
  `aim_chance_default`, `points_tbl_100_800` to `saucer_points`,
  `points_500` to `missile_points`, `enemies_remaining_bcd` to
  `enemies_left`, `saucer_colour_tbl` to `saucer_colours`,
  `missile_speed_by_difficulty` to `missile_speeds`,
  `missile_param_40_by_difficulty` to `missile_weave_ranges`,
  `level_display_records` to `scene_records`, `tbl_warp_speed_by_level`
  to `warp_top_speeds`, `tbl_pair_and_mask` to `edge_and_masks`,
  `tbl_pair_or_pattern` to `edge_or_patterns`, `range_to_size_tbl` to
  `range_to_size_step`, `voice1_pitch_loop` to `engine_pitch_loop`,
  `voice1_seq_select` to `engine_loop_starts`, `voice3_pitch_loop` to
  `hum_pitch_loops`, and the comments that named them.
- `sprite_noise_d0` to `sprite_noise_db` ($7400-$76FF) are the attract
  demo's joystick script: renamed `demo_stick_script` and
  `demo_stick_script_2` to `_12`, with new comments.
- `missile_weave_ranges` ($8E40): the comment now says what $40 is.
