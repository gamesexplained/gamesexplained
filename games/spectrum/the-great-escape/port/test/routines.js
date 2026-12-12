// Every routine the port calls, by its name in the port, at its address in the game.
module.exports = {
  check_morale: 0x9DCF, check_break: 0x9DE5, message_tick: 0x7D48, read_controls: 0x9E07, check_bounds: 0x9F21,
  restore_tiles: 0xBB98, move_one_character: 0xC6A0, run_suspicion: 0xC892, drop_offscreen: 0xC47E,
  bring_in_characters: 0xC41C, mark_nearby_items: 0xDB9E, ring_bell: 0xA09E, animate_all: 0xB5CE, scroll_map: 0xAAB2,
  draw_sprites: 0xB866, blit_window: 0xEED3, night_lights: 0xADBD, indoor_delay: 0xA095, wave_flag: 0xA035,
  timed_event: 0xA1A0,
};
