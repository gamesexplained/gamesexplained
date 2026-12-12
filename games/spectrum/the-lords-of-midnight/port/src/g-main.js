// The commands and the pages ($6075-$676D, $8E80-$8FF6, $EC8D-$EFFE, $FD42-$FD98, $FDA8-$FEFD):
// the main loop that waits for a key and runs the command it names, the view, a move, the think
// pages, the choose page and its options, the night, the save and the load, the select page, and
// the end of the war. Each command ends in a jump to the next (look, think, main_loop), which is
// the { go } it returns; the routines that wait for a key are generators.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.main = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;
  const b8 = v => v & 255;
  const go = name => ({ go: name });

  // get_key: LAST-K, a capital made lower case. Every read is a checkpoint: the game reads it
  // hundreds of times a frame while it waits
  def(0xFD6A, 'get_key', function* () {
    yield { cp: 0xFD6A };
    let a = P.irqByte(0x5C08);
    if (a >= 0x41 && a <= 0x5A) a |= 0x20;
    return { a };
  });
  def(0x60DB, 'clear_key', () => { P.store(0x5C08, 0); return {}; });

  // ---- the places, the lords and the figures
  def(0xEFCB, 'load_current_lord', () => {
    M[0xFF57] = M[0x6770];
    P.load_lord();
    M[0xFF27] = M[0xFF60]; M[0xFF28] = M[0xFF61];
    M[0xFF29] = M[0xFF62];
    return {};
  });
  // load_current: the current lord, the squares ahead, everything at his square; and the lord again
  def(0xEFC2, 'load_current', () => {
    P.load_current_lord();
    P.find_ahead();
    P.gather();
    return P.load_current_lord();
  });
  def(0x6372, 'gather_place', () => { P.gather(); return P.army_on_plains({ a: M[0xDCFF] }); });
  // draw_figure: figure A in the next of the eight foreground slots
  def(0x65B0, 'draw_figure', r => {
    const a = r.a & 255;
    M[0xFF30] = a;
    const c = M[0xDD1A];
    if (c + 1 < 9) {
      M[0xDD1A] = c + 1;
      M[0xFF34] = M[0x65CF + c];
      P.draw_shape();
    }
    return { a };
  });
  def(0x65AD, 'draw_2_figures', r => { P.draw_figure(r); return P.draw_figure(r); });
  def(0x65AA, 'draw_4_figures', r => { P.draw_2_figures(r); return P.draw_2_figures(r); });
  def(0x65A7, 'draw_8_figures', r => { P.draw_4_figures(r); return P.draw_4_figures(r); });
  // draw_figures: the lords at the square ahead, then Doomdark's riders or warriors there, or the
  // creature; and whether the way ahead is barred ($DD17)
  def(0x6510, 'draw_figures', () => {
    M[0xFF35] = 0x17; M[0xFF31] = 0x7F;
    M[0xFF12] = 0; M[0xFF2F] = 0; M[0xDD1A] = 0;
    if (M[0xFF63] === 0) { M[0xFF31] = 0x40; M[0xFF12] = 0x41; }
    M[0xDD18] = M[0xFF4C]; M[0xDD19] = M[0xFF4D];
    P.gather_ahead();
    let b = 0;
    if (M[0xFF15] === 0x0A) b++;
    if (M[0xDC0A] >= 0x1D) b++;
    M[0xDD17] = M[0xDC0B] | b;
    if (M[0xDC0C] !== 0) {
      let a = 0;
      do {
        M[0xDBF3] = a;
        P.load_lord_here();
        P.draw_figure({ a: M[0xFF67] });
        a = b8(M[0xDBF3] + 1);
      } while (a !== M[0xDC0C]);
    }
    if (w(0xDD07) !== 0) return P.draw_8_figures({ a: 0x02 });
    if (w(0xDD05) !== 0) return P.draw_8_figures({ a: 0x09 });
    const o = M[0xFF16];
    if (o === 0 || o >= 6) return {};
    const f = M[0x65D7 + o - 1];
    return f === 6 ? P.draw_2_figures({ a: f }) : P.draw_4_figures({ a: f });
  });
  // courage: the lord's courage less the fear / 7, divided by 8, at most 7; and what his square
  // holds for the think page ($DD03: 16 when nothing)
  def(0x65DC, 'courage', () => {
    const l = P.divide({ hl: w(0xDCF5), a: 7 }).hl & 255;
    let a = M[0xFF76] >= l ? M[0xFF76] - l : 0;
    a >>= 3;
    if (a >= 8) a = 7;
    M[0xFF79] = a;
    P.store_lord();
    let b = 0x10;
    const o = M[0xFF16];
    if (o !== 0 && o < 6) b = o;
    M[0xDD03] = b;
    M[0xDD02] = 0;
    return {};
  });

  // ---- the night
  def(0x6614, 'doomdark_power', () => {
    M[0xDCF7] = 0;
    let a = 0;
    do {
      M[0xDC1C] = a;
      P.load_stronghold();
      if (M[0xDC17] === 0) {
        M[0xFF13] = M[0xDC1D]; M[0xFF14] = M[0xDC1E];
        P.read_map();
        M[0xDCF7] = b8(M[0xDCF7] + (M[0xFF15] === 1 ? 5 : 2));
      }
      a = b8(M[0xDC1C] + 1);
    } while (a !== 0x66);
    return {};
  });
  def(0x6649, 'mark_place', r => {
    M[0xFF13] = r.l; M[0xFF14] = r.h;
    P.read_map();
    M[0xFF19] = 0x80;
    return P.write_map();
  });
  def(0x6657, 'unmark_place', r => {
    M[0xFF27] = r.l; M[0xFF28] = r.h;
    M[0xFF13] = r.l; M[0xFF14] = r.h;
    P.read_map();
    const f = M[0xFF19];
    M[0xFF19] = 0;
    P.write_map();
    if (f === 0) return {};
    P.gather();
    if (M[0xDC0B] === 0) return {};
    return P.battle();
  });
  // add_capped: A + B, at most 127
  const capped = (a, b) => { const s = b8(a + b); return s < 0x80 ? s : 0x7F; };
  def(0x6736, 'rest', r => {
    const b = r.b & 255;
    M[0xFF74] = capped(b8(M[0xFF74] + 9), b);
    M[0xFF69] = capped(b8(M[0xFF69] + 6), b);
    M[0xFF6B] = capped(b8(M[0xFF6B] + 4), b);
    return {};
  });
  def(0x6734, 'shelter', () => P.rest({ b: 0x10 }));
  def(0x66FD, 'dawn_lord', () => {
    P.load_lord();
    P.rest({ b: M[0xFF63] >> 1 });
    M[0xFF63] = 0x10;
    if (M[0xFF73] !== 0) {
      M[0xFF72] = 0xFF;
      for (const a of [0xFF6D, 0xFF6E, 0xFF6F, 0xFF70, 0xFF71]) M[a] = 0;
    }
    return P.store_lord();
  });
  def(0x667B, 'night_moves', () => {
    for (let n = 0; n < 0x20; n++) { M[0xFF57] = n; P.dawn_lord(); }
    for (let n = 0; n < 0x20; n++) {
      M[0xFF57] = n;
      P.load_lord();
      if (M[0xFF73] !== 0 && M[0xFF7B] === 0) P.mark_place({ l: M[0xFF60], h: M[0xFF61] });
    }
    for (let s = 0; s < 0x66; s++) {
      M[0xDC1C] = s;
      P.load_stronghold();
      if (M[0xDC17] !== 0) P.mark_place({ l: M[0xDC1D], h: M[0xDC1E] });
    }
    P.move_armies();
    M[0xDD09] = 0;
    for (let n = 0; n < 0x20; n++) {
      M[0xFF57] = n;
      P.load_lord();
      P.unmark_place({ l: M[0xFF60], h: M[0xFF61] });
    }
    for (let s = 0; s < 0x66; s++) {
      M[0xDC1C] = s;
      P.load_stronghold();
      P.unmark_place({ l: M[0xDC1D], h: M[0xDC1E] });
    }
    P.copy_screen();
    return P.load_current_lord();
  });

  // ---- the end of the war
  def(0x8E80, 'crown_meets', r => {
    if ((r.b & 255) === (r.h & 255) && (r.c & 255) === (r.l & 255)) M[0x8FF8] = 1;
    return {};
  });
  def(0x8E8C, 'change_allegiance', r => {
    const b = r.b & 255;
    for (let n = 2; n < 0x20; n++) {
      M[0xFF57] = n;
      P.load_lord();
      if (M[0xFF66] === b) { M[0xFF66] ^= 2; P.store_lord(); }
    }
    return {};
  });
  def(0x8FD8, 'end_screen', () => {
    M[0xFF2D] = 0x03; M[0xFF2F] = 0;
    if (P.io.out) P.io.out(0xFE, 0);
    P.fill_rect({ b: 0, c: 0, d: 0x20, h: 0x18 });
    return P.set_window({ at: 0x8FF0 });
  });
  // end_check: true once the war is over, its message shown and D pressed
  def(0x8EAF, 'end_check', function* () {
    P.end_screen();
    M[0x8FF7] = 0; M[0x8FF8] = 0; M[0xFF57] = 0;
    P.load_lord();
    if (M[0xFF73] === 0) {
      M[0x8FF7] = 1;
      if (M[0xFF7E] === 0x0F) {
        M[0xFF7E] = 0;
        P.store_lord();
        M[0xFF13] = M[0xFF60]; M[0xFF14] = M[0xFF61];
        P.read_map();
        M[0xFF16] = 0x0F;
        P.write_map();
        P.change_allegiance({ b: 1 });
      }
    }
    M[0xFF57] = 1;
    P.load_lord();
    if (M[0xFF73] === 0) M[0x8FF7] ^= 2;
    else if (M[0xFF7E] === 0x0F) P.change_allegiance({ b: 3 });
    else if (M[0xFF7E] === 0x0E) {
      const b = M[0xFF61], c = M[0xFF60];
      P.crown_meets({ b, c, h: 0x12, l: 0x09 });
      for (let n = 0x1D; n < 0x20; n++) {
        M[0xFF57] = n;
        P.load_lord();
        if (M[0xFF73] !== 0) P.crown_meets({ b, c, l: M[0xFF60], h: M[0xFF61] });
      }
    }
    const s = M[0x8FF7];
    let end = false;
    if (s === 3) { P.say_inline({ at: 0x8F76 }); P.say_inline({ at: 0x8F88 }); end = true; }
    else {
      let fallen = false;
      if (s === 2) {
        M[0xDC1C] = 0x60;
        P.load_stronghold();
        fallen = M[0xDC17] === 0;
      }
      if (fallen) { P.say_inline({ at: 0x8F80 }); P.say_inline({ at: 0x8F88 }); end = true; }
      else {
        M[0xDC1C] = 0x06;
        P.load_stronghold();
        if (M[0xDC17] !== 0) { P.say_inline({ at: 0x8F9F }); P.say_inline({ at: 0x8FBA }); end = true; }
        else if (M[0x8FF8] !== 0) { P.say_inline({ at: 0x8FA9 }); P.say_inline({ at: 0x8FBA }); end = true; }
      }
    }
    if (!end) return { end: false };
    P.print_buffer();
    P.copy_screen();
    while ((yield* P.get_key()).a !== 0x64) { /* only D */ }
    return { end: true };
  });
  // night: the war's end checked, the night message, Doomdark's power, the night's moves and
  // battles, and the wait for G (yes) for the dawn
  def(0x621F, 'night', function* () {
    if ((yield* P.end_check()).end) return go('load_game_now');
    P.say_inline({ at: 0x6225 });
    const day = (w(0x676E) + 1) & 0xFFFF;
    setw(0x676E, day);
    P.say_number({ hl: day });
    P.append_plural({ a: 0x6E });
    P.say_has_have();
    P.append_tokens({ hl: 0x6272 });
    P.print_buffer();
    P.doomdark_power();
    P.night_moves();
    M[0xFF2D] = 0x04;
    P.say_inline({ at: 0x625C });
    P.print_buffer();
    while ((yield* P.get_key()).a !== 0x67) { /* only G */ }
    return go('look');
  });

  // ---- the view and the main loop
  def(0x6075, 'start', () => { P.init_text(); return go('look'); });
  def(0x6283, 'look', function* () {
    yield { cp: 0x6283 };
    P.load_current();
    if (M[0xFF73] === 0) return go('think');
    P.draw_view();
    P.draw_figures();
    P.load_current();
    M[0xDBF4] = 1;
    P.store(0x5C08, 1);
    return go('turn_key');
  });
  // turn_key: a digit 1 to 8 turns the lord to face that way
  def(0x629F, 'turn_key', function* () {
    const a = (yield* P.get_key()).a;
    if ((b8(a - 0x31) & 0x80) || !(b8(a - 0x39) & 0x80)) return go('main_loop');
    const b = a - 0x31;
    if (M[0xFF29] === b) return go('turn_key');
    M[0xFF62] = b;
    P.store_lord();
    return go('look');
  });
  const SELECT = { 0x63: 0, 0x76: 1, 0x62: 2, 0x6E: 3 };
  def(0x61B6, 'main_loop', function* () {
    const a = (yield* P.get_key()).a;
    switch (a) {
      case 0x71: return go('move');
      case 0x65: return go('look');
      case 0x72: return go('think');
      case 0x74: return go('choose');
      case 0x75: return go('night');
      case 0x73: return go('save_game');
      case 0x64: return go('load_game');
      case 0x7A: P.copy_screen(); P.clear_key(); return go('main_loop');
      case 0x6D: return go('select_lord');
    }
    if (a in SELECT) { M[0x6770] = SELECT[a]; return go('look'); }
    if (M[0xDBF4] === 1) return go('turn_key');
    if (M[0xDBF4] === 3) return go('choose_key');
    return go('main_loop');
  });

  // ---- a move
  def(0x6303, 'move_ahead', () => {
    M[0xFF60] = M[0xDD18]; M[0xFF61] = M[0xDD19];
    P.store_lord();
    P.gather_place();
    M[0xFF27] = M[0xDD18]; M[0xFF28] = M[0xDD19];
    P.gather_place();
    P.load_current_lord();
    let b = 2 + (M[0xFF29] & 1);
    if (M[0xFF7D] === 0) b = b8(b << 1);
    const t = M[0xFF15];
    if (t === 6) b++;
    if (t === 0) b += 4;
    if (t === 2 && M[0xFF7C] !== 2) b += 3;
    if (M[0xFF57] === 0x1F) b = 1;
    for (const a of [0xFF63, 0xFF74, 0xFF69, 0xFF6B]) M[a] = M[a] >= b ? M[a] - b : 0;
    P.store_lord();
    return go('look');
  });
  def(0x62C0, 'move', () => {
    P.load_current();
    if (M[0xFF73] === 0 || M[0xDD17] !== 0 || M[0xFF74] === 0 || M[0xFF63] === 0) return go('think');
    if (M[0xFF63] !== 0x10 && M[0xDC0B] !== 0) return go('think');
    if (M[0xFF7B] !== 0) return go('choose');
    if (M[0xFF16] !== 0 && M[0xFF16] < 5) return go('choose');
    return go('move_ahead');
  });

  // ---- the think pages
  def(0xEEFD, 'say_to_the_dir', () => {
    if (M[0xDD0C] === 1) return P.append_capital();
    P.say_inline({ at: 0xEF08 });
    P.say_direction();
    return P.append_comma();
  });
  def(0xEF12, 'think_army_page', () => { P.say_to_the_dir(); return P.say_army(); });
  def(0xEFF6, 'say_full_stop', () => P.append_stop());
  def(0xEFF9, 'say_and', () => P.append({ a: 0x87 }));
  def(0xEF18, 'think_dead', () => {
    P.append_capital();
    const a = M[0xFF7F];
    if (a === 0) { P.say_inline({ at: 0xEF25 }); return P.battle_report(); }
    M[0xDD04] = a;
    P.say_object_name();
    P.say_inline({ at: 0xEF39 });
    return {};
  });
  def(0xEF3F, 'think_place', () => {
    if (M[0xDC0B] !== 0) {
      P.say_inline({ at: 0xEF49 });
      P.say_men({ hl: w(0xDD05) }); P.say_men_word({ a: 0xC5 });
      P.say_and();
      P.say_men({ hl: w(0xDD07) }); P.say_men_word({ a: 0xC4 });
      P.append_stop();
      if (M[0xFF15] !== 1 && M[0xFF15] !== 7) return {};
      P.append_capital();
    }
    if (M[0xDC19] === 0) P.say_warriors({ a: M[0xDC18] });
    else P.say_riders({ a: M[0xDC18] });
    P.say_inline({ at: 0xEF89 });
    const s = M[0xDC17];
    if (s === 0) P.say_inline({ at: 0xEF97 });
    else P.append({ a: s === 1 ? 0x9F : s === 2 ? 0x7A : 0x39 });
    P.say_inline({ at: 0xEFB5 });
    P.append({ a: b8(M[0xFF15] + 0x41) });
    return P.say_full_stop();
  });
  def(0xED6C, 'say_ice_fear', () => {
    const l = P.divide({ hl: w(0xDCF5), a: 0x40 }).hl & 255;
    return P.say_level({ a: b8(7 - l), b: 0xF5, c: 0xF4 });
  });
  def(0xED7D, 'say_courage', () => P.say_level({ a: M[0xFF79], b: 0xF3, c: 0xF2 }));
  def(0xED1B, 'think_state', () => {
    P.append_capital();
    P.say_time();
    P.append({ a: 0x87 });
    M[0xFF57] = M[0x6770];
    P.load_lord();
    P.say_name();
    P.append({ a: 0x70 });
    P.say_energy({ a: M[0xFF74] });
    P.append_tokens({ hl: 0xE4B4 });
    P.say_ice_fear();
    P.append_stop();
    P.say_name();
    P.append({ a: 0x70 });
    P.say_courage();
    P.append_stop();
    const o = M[0xFF7E];
    if (o === 0) return {};
    M[0xDD04] = o;
    P.append_tokens({ hl: 0xE4AE });
    P.say_object_name();
    return P.append_stop();
  });
  // "He has found <object>." and, for guidance, the voice's words
  const thinkFoundObject = () => {
    P.append_tokens({ hl: 0xE548 });
    M[0xDD04] = M[0xDD03];
    P.say_object_name();
    if (M[0xDD03] !== 7) { P.append_stop(); return P.think_state(); }
    P.append_open_quote();
    const x = M[0xDD02];
    if (x < 4) {
      M[0xDD04] = b8(x + 0x10);
      P.say_object_name();
      P.say_inline({ at: 0xECE1 });
    } else {
      M[0xFF57] = x;
      P.load_lord();
      M[0xFF13] = M[0xFF60]; M[0xFF14] = M[0xFF61];
      P.read_map();
      P.say_inline({ at: 0xED06 });
      P.say_name_title();
      P.append_comma();
      P.append_tokens({ hl: 0xE496 });
      P.say_place();
    }
    P.append_stop();
    P.append_close_quote();
    P.append_newline();
    return P.think_state();
  };
  def(0xED87, 'think_creature', r => {
    const a = r.a & 255;
    M[0xDD04] = a;
    if (a === 5) {
      if (M[0xDD02] !== 0) return thinkFoundObject();
      P.say_object_name();
      P.say_inline({ at: 0xEDB2 });
    } else if (M[0xDD02] === 0) {
      P.say_object_name();
      P.append_tokens({ hl: 0xE4C3 });
    } else {
      P.append_tokens({ hl: 0xE485 });
      P.say_object_name();
      const o = M[0xFF7E];
      if (o < 0x0E && o >= 0x0C) {
        M[0xDD04] = o;
        P.append({ a: 0xE3 });
        P.say_object_name();
      }
    }
    P.append_stop();
    return P.think_state();
  });
  def(0xEC8D, 'think_found', () => {
    if (M[0xFF7B] !== 0) { P.say_name(); P.append_tokens({ hl: 0xE4BE }); }
    P.append_capital();
    const a = M[0xDD03];
    if (a !== 0) {
      if (a < 6) return P.think_creature({ a });
      if (a >= 0x10) return P.think_state();
    }
    return thinkFoundObject();
  });
  // think_page: the next page, R after R moving on, any other way in starting again
  def(0xEE52, 'think_page', () => {
    const reset = () => { M[0xDD0B] = 0; M[0xDD0A] = 0; M[0xDD0C] = 0; M[0xDBF4] = 2; };
    if (M[0xDBF4] !== 2) reset();
    for (let guard = 0; ; guard++) {
      if (guard > 1000) throw new Error('think_page: no page to show');
      P.load_current();
      if (M[0xFF73] === 0) return P.think_dead();
      const p = M[0xDD0A];
      if (p === 0) { M[0xDD0A] = 1; return P.think_found(); }
      if (p === 1) {
        M[0xDD0A] = 2;
        if (M[0xFF72] === 0xFF) continue;
        return P.battle_report();
      }
      if (p === 2) {
        M[0xDD0C] = b8(M[0xDD0C] + 1);
        if (M[0xDD0C] !== 1) { P.gather_ahead(); M[0xDD0A] = 3; }
        if (M[0xFF15] === 1 || M[0xFF15] === 7 || M[0xDC0B] !== 0) { P.say_to_the_dir(); return P.think_place(); }
        continue;
      }
      if (M[0xDD0C] !== 1) P.gather_ahead();
      if (M[0xDD0B] < M[0xDC0C]) {
        M[0xDBF3] = M[0xDD0B];
        M[0xDD0B] = b8(M[0xDD0B] + 1);
        P.load_lord_here();
        return P.think_army_page();
      }
      if (M[0xDD0C] === 1) { reset(); continue; }
      M[0xDD0C] = b8(M[0xDD0C] - 1);
      M[0xDD0B] = 0;
    }
  });
  def(0xE459, 'think_prompt', () => {
    P.say_inline({ at: 0xE45C });
    P.print_buffer();
    M[0xFF2D] = 0x3C;
    P.append({ a: 0xC9 });
    P.print_buffer();
    M[0xFF2D] = 0x3A;
    P.say_inline({ at: 0xE478 });
    return P.print_buffer();
  });
  // think from $6381: the page for the half hours left, as a seek shows it
  def(0x6381, 'think_show', () => {
    M[0xFF46] = M[0xFF63];
    P.think_header();
    P.think_page();
    P.think_prompt();
    P.clear_key();
    return go('main_loop');
  });
  def(0x637B, 'think', () => { P.load_current(); P.courage(); return go('think_show'); });

  // ---- the choose page
  def(0xEFE1, 'option_line', r => {
    const c = r.a & 255;
    P.append_newline();
    P.append_box();
    M[0xDCDC + c] = c;
    P.append_char({ a: c });
    return P.append_capital();
  });
  def(0xFEC0, 'find_recruit', () => {
    M[0xDD15] = 0;
    M[0xDD16] = M[0xFF77];
    if (M[0xDC0C] < 2) return {};
    let a = 0;
    do {
      M[0xDBF3] = a;
      P.load_lord_here();
      if (M[0xFF66] !== 1 && (M[0xFF78] & M[0xDD16]) !== 0) M[0xDD15] = M[0xFF57];
      a = b8(M[0xDBF3] + 1);
    } while (a !== M[0xDC0C]);
    return P.load_current_lord();
  });
  def(0xFDA8, 'choose_options', r => {
    for (let k = 0; k < 7; k++) M[0xDD0D + k] = r.a & 255;
    if (M[0xFF7B] === 0) { P.option_line({ a: 0x31 }); P.say_inline({ at: 0xFDC0 }); }
    if (M[0xFF6A] === 0 && M[0xFF68] === 0 && M[0x6770] !== 1) {
      P.option_line({ a: 0x32 });
      if (M[0xFF7B] !== 0) { P.say_inline({ at: 0xFDF3 }); return {}; }
      P.say_inline({ at: 0xFDE6 });
      if (M[0xDC0B] !== 0) return {};
    } else if (M[0xFF6A] !== 0 || M[0xFF68] !== 0) {
      if (M[0xDC0B] !== 0) return {};
    }
    const o = M[0xFF16];
    if (o !== 0 && o < 5) {
      M[0xDD04] = o;
      P.option_line({ a: 0x33 });
      P.say_inline({ at: 0xFE10 });
      P.say_object_name();
    }
    P.find_recruit();
    if (M[0xDD15] !== 0) {
      M[0xFF57] = M[0xDD15];
      P.load_lord();
      P.option_line({ a: 0x34 });
      P.say_inline({ at: 0xFE2E });
      P.say_name_title();
      P.load_current_lord();
    }
    const t = M[0xFF15];
    if ((t === 1 || t === 7) && M[0xDC17] === M[0xFF7C]) {
      if (M[0xDC18] >= 0x19) {
        const men = M[0xDC19] === 0 ? M[0xFF6A] : M[0xFF68];
        if (men < 0xEB) { P.option_line({ a: 0x35 }); P.say_inline({ at: 0xFE6D }); }
      }
      const men = M[0xDC19] === 0 ? M[0xFF6A] : M[0xFF68];
      if (men >= 0x14) { P.option_line({ a: 0x36 }); P.say_inline({ at: 0xFE86 }); }
    }
    if (M[0xFF79] === 0 || M[0xDC0B] !== 0) return {};
    P.print_buffer();
    P.gather_ahead();
    if (M[0xDC0B] === 0 || M[0xDC0A] >= 0x1D) return {};
    P.option_line({ a: 0x37 });
    P.say_inline({ at: 0xFEBA });
    return {};
  });
  def(0xFD76, 'press_key_title', () => {
    P.clear_screen();
    P.set_window({ at: 0xFD7C });
    P.say_inline({ at: 0xFD85 });
    return P.print_buffer();
  });
  def(0x6396, 'choose', () => {
    P.load_current();
    P.courage();
    if (M[0xFF73] === 0) return go('think');
    P.press_key_title();
    P.choose_options({ a: 0xFF });
    P.append_newline();
    P.print_buffer();
    P.load_current();
    M[0xDBF4] = 3;
    P.clear_key();
    return go('choose_key');
  });
  def(0x63BD, 'choose_key', function* () {
    const c = (yield* P.get_key()).a;
    for (let k = 0; k < 7; k++) {
      if (M[0xDD0D + k] !== c) continue;
      const at = w(0x6758 + b8(b8(M[0xDD0D + k] - 0x31) * 2));
      const name = P.CODE[at];
      if (!name) throw new Error('choose_key: the game jumps to ' + at.toString(16) + ', which the port has no routine for');
      return go(name);
    }
    return go('main_loop');
  });
  const thinkAfter = () => { P.write_map(); P.store_lord(); return go('think_show'); };
  def(0x6458, 'use_object', () => { M[0xFF16] = 0; return thinkAfter(); });
  def(0x644C, 'take_object', r => { M[0xFF16] = M[0xFF7E]; M[0xFF7E] = r.b & 255; return thinkAfter(); });
  def(0x63DF, 'choose_seek', () => {
    M[0xDD02] = 0; M[0xDD03] = 0;
    const a = M[0xFF16];
    if (a < 5) return go('think_show');
    M[0xDD03] = a;
    if (a === 5) {
      if (M[0xFF7C] >= 6) return go('think_show');
      M[0xFF7D] = 1; M[0xDD02] = 1;
      P.set_shield();
      P.store_lord();
      return go('think_show');
    }
    if (a === 7) { M[0xDD02] = P.random().a & 0x1F; return P.use_object(); }
    if (a === 6) { P.shelter(); return P.use_object(); }
    if (a === 0x0A) { M[0xFF63] = 0; return P.use_object(); }
    if (a === 0x0B) { M[0xFF63] = 0x10; return P.use_object(); }
    if (a === 9 || a === 8) {
      const v = a === 9 ? 0x78 : 0;
      M[0xFF74] = v; M[0xFF6B] = v; M[0xFF69] = v;
      return P.use_object();
    }
    if (a < 0x0E ? M[0xFF7E] < 0x0E : M[0x6770] === 1) return P.take_object({ b: a });
    M[0xDD03] = 0; M[0xDD02] = 0;
    return go('think_show');
  });
  def(0x6484, 'choose_hide', () => { M[0xFF7B] ^= 1; P.store_lord(); return go('think'); });
  def(0x6492, 'choose_fight', () => {
    if (M[0xDC0A] === 0 && M[0xFF16] !== b8(M[0xFF7E] - 0x0B)) {
      P.fight_alone();
      if (M[0xFF73] === 0) {
        M[0xFF7F] = M[0xFF16];
        P.store_lord();
        return go('think');
      }
    }
    M[0xDD03] = M[0xFF16]; M[0xDD02] = M[0xFF16];
    M[0xFF16] = 0;
    return thinkAfter();
  });
  def(0x64CB, 'choose_recruit_lord', () => {
    M[0x6770] = M[0xDD15];
    P.load_current();
    M[0xFF66] = 1;
    P.store_lord();
    return go('look');
  });
  def(0x64DF, 'move_men', r => {
    const b = r.b & 255;
    M[0xDC18] = b8(M[0xDC18] - b);
    if (M[0xDC19] === 0) M[0xFF6A] = b8(M[0xFF6A] + b);
    else M[0xFF68] = b8(M[0xFF68] + b);
    P.store_stronghold();
    P.store_lord();
    return go('think');
  });
  def(0x6503, 'choose_recruit_men', () => P.move_men({ b: 0x14 }));
  def(0x6509, 'choose_guard', () => P.move_men({ b: 0xEC }));
  def(0x650D, 'choose_battle', () => go('move_ahead'));

  // ---- select
  // wait_select_key: one read of the keyboard; again: true until it is a key that selects a lord on
  // the player's side (the game's JR back to its start)
  def(0xFD42, 'wait_select_key', function* () {
    const c = (yield* P.get_key()).a;
    let d = -1;
    for (let k = 0; k < 0x20; k++) if (M[0xFD22 + k] === c) { d = k; break; }
    if (d < 0) return { again: true };
    M[0xFF57] = d;
    P.load_lord();
    if (M[0xFF66] !== 1) return { again: true };
    P.store(0x5C08, 0);
    return {};
  });
  def(0x607E, 'select_lord', function* () {
    P.press_key_title();
    let hl = 0xFD21, a = 0;
    do {
      M[0xFF57] = a;
      P.load_lord();
      hl++;
      if (M[0xFF66] === 1) {
        P.append_box();
        let ch = M[hl];
        if (ch >= 0x61) ch -= 0x20;
        P.append_char({ a: ch });
        P.say_name();
        P.append_newline();
        P.print_buffer();
        if (M[0xFF3B] === 0x12) P.set_window({ at: 0x60B6 });
      }
      a = b8(M[0xFF57] + 1);
    } while (a !== 0x20);
    while ((yield* P.wait_select_key()).again) { /* the game's JR wait_select_key */ }
    M[0x6770] = M[0xFF57];
    return go('look');
  });

  // ---- the tape
  def(0x6167, 'clear_text', () => { P.clear_screen(); return P.set_window({ at: 0x616D }); });
  def(0x60E0, 'show_message', r => { P.clear_text(); P.append_tokens({ hl: r.hl }); return P.print_buffer(); });
  def(0x60D1, 'tape_args', () => ({ a: 0xFF, ix: 0x676E, de: 0x1892 }));
  def(0x612D, 'tape_block', r => P.ld_bytes(Object.assign(P.tape_args(), { cf: !!r.cf })));
  def(0x60F2, 'save_game', function* () {
    P.show_message({ hl: 0x6174 });
    while ((yield* P.get_key()).a !== 0x0D) { /* ENTER */ }
    P.clear_text();
    P.sa_bytes(P.tape_args());
    for (;;) {
      P.show_message({ hl: 0x6180 });
      if (P.tape_block({ cf: false }).cf) return go('look');
      P.show_message({ hl: 0x6188 });
      P.clear_key();
      for (;;) {
        const a = (yield* P.get_key()).a;
        if (a === 0x67) break;
        if (a === 0x6A) return go('look');
      }
    }
  });
  def(0x614B, 'load_game_now', function* () {
    for (;;) {
      P.clear_text();
      if (P.tape_block({ cf: true }).cf) return go('look');
      P.show_message({ hl: 0x61A5 });
      P.clear_key();
      while ((yield* P.get_key()).a !== 0x64) { /* D */ }
    }
  });
  def(0x6134, 'load_game', function* () {
    P.show_message({ hl: 0x6199 });
    P.clear_key();
    for (;;) {
      const a = (yield* P.get_key()).a;
      if (a === 0x67) return go('load_game_now');
      if (a === 0x6A) return go('look');
    }
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
