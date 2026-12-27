'use strict';
// Routines of the port alone against the game's own (kit/cpu/cpu6502.js, cpu.call), on moments of
// play made here on the kit's C64 with the bytes each reads changed at random: the cases that
// lockstep sessions seldom or never reach (a score going round, a second player's lives by the
// dozen, sprites wide and tall, a cassette key, a path that crosses a page). Memory, colour RAM and
// what was written to the video chip and the SID are compared after each.
//   node port/test/routines.js [cases each, default 3000]
const path = require('path');
const lib = require('./lib.js');
const { CPU } = require(path.join(lib.REPO, 'kit/cpu/cpu6502.js'));
const { PortChips } = require(path.join(lib.REPO, 'kit/c64/lockstep.js'));
const { loadPort } = require('./port.js');
const F = loadPort(), { N } = lib;
const CASES = +(process.argv[2] || 3000);
const LABEL = new Map(require('../../listing.json').index.map(i => [i.n, i.a]));

const moments = [];
for (const kind of ['idle', 'one']) {
  const m = lib.boot(), play = lib.player(kind, 3), v = lib.view(m);
  for (let f = 0; f < 2600; f++) { play(v); m.runFrames(1); if (f > 600 && f % 80 === 0) moments.push({ ram: m.ram.slice(), vic: m.vic.slice(), colour: m.colour.slice(), sidw: m.sidw.slice() }); }
}
const r = lib.rng(4242), some = a => a[r(a.length)], bcd = () => r(10) << 4 | r(10);
const chips = (s, input, noise) => {
  const c = new PortChips();
  c.vic.set(s.vic); c.colour.set(s.colour); c.sidw.set(s.sidw);
  c.game = { keys: input.keys, joy: input.joy, joy1: input.joy1, cpu: { cycles: 0 } };
  let i = 0;
  const rd = c.ioRead;
  c.ioRead = function (a) { return a === 0xD41B ? noise[i++ & 1023] : rd.call(this, a); };
  return c;
};
const slot = M => {                                 // an enemy in slot i, with its sprite read
  const i = r(6);
  M[N.tmp2] = M[N.spr_num] = i; M[N.tmp1] = 2 * i;
  for (const a of [N.enemy_vx, N.enemy_vy, N.enemy_vx_frac, N.enemy_vy_frac]) M[a + i] = r(3) ? r(16) - 8 : r(256);
  M[N.enemy_vx_hi + i] = M[N.enemy_vx + i] & 0x80 ? 0xFF : 0;
  M[N.enemy_timer + i] = some([0, 1, 2, 16, r(256)]); M[N.enemy_edge + i] = some([0, 0x80, 0xFF]); M[N.enemy_state + i] = 2;
  M[N.spr_x] = r(256); M[N.spr_y] = 0x50 + r(0x98); M[N.spr_xhi] = r(3) ? 0 : 0xFF; M[N.spr_on] = 1 << i; M[N.spr_shape] = r(2) ? 0x11 + r(14) : 0xA0 + r(32);
  M[N.speed] = r(17) - 8; M[N.frame] = r(256); M[N.manta_y] = 0x62 + r(0x76); M[N.manta_height] = r(0x20); M[N.fire_chance] = r(256);
  return { y: i };
};
const I = q => [q.y];
const flight = M => {
  M[N.manta_state] = some([0, 1, 4, 5, 0x81, 0x85]); M[N.manta_request] = r(4) ? 0 : some([0x81, 0x85, 0x80]);
  const v = r(17) - 8; M[N.speed] = v; M[N.speed_size] = Math.abs(v); M[N.speed_frac] = r(256); M[N.push] = r(3) ? 0 : some([0x38, 0xC8]);
  M[N.stick_v] = some([0, 1, 0xFF]); M[N.stick_h] = some([0, 1, 0xFF]); M[N.manta_vy] = r(9) - 4; M[N.manta_y] = 0x62 + r(0x76);
  M[N.map_pos] = r(256); M[N.map_pos_hi] = r(16); M[N.fire_hold] = r(3) ? 1 + r(7) : 0; M[N.fire_state] = some([0, 1, 0x80, 0x81]); M[N.fire] = r(2) << 4;
  M[N.manta_frame] = 0x40 + r(0x2E);
  return {};
};
// name: what to change, giving the registers the game's routine is called with; args, the port's
// arguments from them; ret, what the port's returns as a register or flag
const waves = M => {                                // a level's list of waves, somewhere before its end
  const l = 1 + r(15), a = M[N.wave_list_lo + l] | M[N.wave_lists_hi + l] << 8;
  M[N.wave_list] = a; M[N.wave_list_hi] = a >> 8;
  let n = 0; while (M[a + n] !== 0xFF) n++;
  M[N.wave_index] = r(n + 1);
};
const TESTS = {
  add_score: { set: M => { for (let i = 0; i < 4; i++) M[N.score + i] = r(3) ? bcd() : 0x99; M[N.lives] = some([bcd(), 0x99, 0x09]); M[N.player] = 1 + r(2); return { y: r(12) }; }, args: I },
  print_lives: { set: M => { M[N.lives] = bcd(); M[N.player] = 1 + r(2); return {}; } },
  print_score: { set: M => { for (let i = 0; i < 4; i++) M[N.score + i] = r(2) ? bcd() : 0; M[0xB1B9] = some([1, 0x1F]); return {}; } },
  sprite_put_all: { set: M => { for (let i = 4; i < 15; i++) M[i] = r(256); M[N.spr_num] = r(8); for (const a of [N.spr_mc, N.spr_expy, N.spr_expx, N.spr_prio, N.spr_on]) M[a] = r(2) * 255; return {}; } },
  sprite_get_all: { set: M => { M[N.spr_num] = r(8); return {}; } },
  read_stick: { set: M => { for (const a of [0xB025, 0xB028]) M[a] = r(2); return {}; } },
  read_keys: { set: () => ({}) },
  read_pause_keys: { set: () => ({}) },
  volume_keys: { set: M => { M[N.keys] = r(256); M[N.frame] = 4 * r(64) + (r(4) ? 0 : 1); M[N.music_volume] = r(16); return {}; } },
  option_keys: { set: M => { M[N.keys] = r(256); M[N.status_msg] = r(4); M[N.players] = r(3); return {}; } },
  colour_keys: { set: M => { M[N.keys] = r(256); M[N.status_msg] = r(4); M[N.players] = r(3); return {}; } },
  status_colours: { set: M => { M[N.players] = r(3); M[N.player] = 1 + r(2); return {}; } },
  status_line: { set: M => { M[N.frame] = 128 * r(2); M[N.game_mode] = r(4); M[N.level] = 1 + r(15); M[N.players] = r(3); M[N.mono] = r(2) * 255; return {}; } },
  new_wave: { set: M => { waves(M); M[N.speed] = r(17) - 8; M[N.lives] = bcd(); M[N.difficulty] = 16 * r(4); return {}; } },
  fighter_move: { set: M => { const q = slot(M), p = 0xC648 + r(0x260); M[N.paths + 2 * q.y] = r(4) ? p : 0xFF; M[N.paths + 2 * q.y + 1] = p >> 8; M[N.enemy_flags + q.y] = some([0, 1, 2, 4, 5, 6, 8, 9, 10, 0x10, 0x20, 0x40]); return q; }, args: I },
  bullet_move: { set: slot, args: I },
  mine_move: { set: slot, args: I },
  mine_appear: { set: slot, args: I },
  explosion_move: { set: slot, args: I },
  hits_manta: { set: M => { slot(M); M[N.spr_x] = 0x9F + r(0x16); M[N.spr_y] = M[N.manta_y] + r(40) - 20; return {}; }, ret: c => !!c.c },
  spawn_mine: { set: M => { slot(M); M[N.enemies_up] = some([0x80, 0x85, 3]); M[N.ports] = some([0xFF, 0, 3, 15]); for (let i = 0; i < 16; i++) M[N.port_screen_col + i] = r(2) ? 0xFF : r(39); for (let i = 0; i < 6; i++) M[N.enemy_state + i] = r(3) ? 4 : 0; return {}; } },
  manta_vertical: { set: flight }, manta_speed: { set: flight }, manta_limits: { set: flight }, fire_control: { set: flight },
  manta_collide: { set: M => { flight(M); for (let i = -1; i < 2; i++) for (let k = 0; k < 3; k++) if (!r(3)) M[(M[N.under_manta] | M[N.under_manta_hi] << 8) + 512 * i + k] = 0x7E + r(20); return {}; } },
  draw_bullets: { set: M => { for (let i = 0; i < 6; i++) { M[N.shot_step + i] = some([0, 2, 0xFE]); const a = 0x8240 + 0x200 * (1 + r(15)) + (M[N.map_col] | (M[N.map_col_hi] & 1) << 8) + r(44); M[N.shot_lo + i] = a; M[N.shot_hi + i] = a >> 8; M[N.shot_row + i] = r(7); M[N.shot_under + i] = 0x20; } return {}; } },
  draw_ports: { set: M => { M[N.ports] = some([0xFF, 4, 15]); for (let i = 0; i < 16; i++) { M[N.port_row + i] = 6 + r(17); const c = r(512); M[N.port_col + i] = c; M[N.port_half_col + i] = c >> 1; M[N.port_screen_col + i] = r(2) ? 0xFF : r(39); } return {}; } },
  scroll_step: { set: flight },
  landing_check: { set: M => { flight(M); M[N.landing] = r(3); M[N.under_char] = r(2) ? 0x6F : 0x20; M[N.frame] = 16 * r(16); waves(M); return {}; } },
  random_heights: { set: () => ({}) },
  vaporise_column: { set: M => { for (let x = 1; x <= 17; x++) M[N.vapour_heights + x] = r(17); const a = 0x8210 + r(0x1D0); M[N.vapour] = a; M[N.vapour + 1] = a >> 8; return {}; } },
  chamber_tick: { set: M => { M[N.frame] = 0xFE + r(2); M[N.countdown] = 1 + r(9); return {}; } },
  cassette_motor: { set: M => { M[1] = some([0x25, 0x35]); M[N.cassette_flag] = some([0, 0x35]); return {}; } },
  sound_frame: { set: M => {
    M[N.sound_mode] = some([0, 1, 1, 1, 2, 3, 0x11, 0x12, 0x13, 5]);
    for (let v = 0; v < 3; v++) { M[N.sound_req + v] = r(3) ? 0 : (1 + r(46)) | (r(4) ? 0 : 0x80); M[N.note_time + v] = 1 + r(2); }
    if (M[0x3E9A] === 0xFF || M[N.pattern_ptr_hi] < 0x39) { M[0x3E9A] = 0xFE; M[N.song_pos] = r(23); }
    M[N.music_tempo] = 1 + r(2);
    return {};
  } },
};

const hex = v => '$' + v.toString(16).toUpperCase();
let fails = 0;
for (const [name, t] of Object.entries(TESTS)) {
  let bad = 0;
  for (let n = 0; n < CASES && bad < 3; n++) {
    const s = some(moments), A = s.ram.slice(), input = { keys: new Set(), joy: r(32), joy1: r(3) ? 31 : r(32) }, noise = Array.from({ length: 1024 }, () => r(256));
    for (let k = r(4); k > 0; k--) input.keys.add(r(64));
    const regs = t.set(A);
    if (name === 'read_stick') for (const a of [0xB025, 0xB028]) A[a + 1] = 0xDC;
    const port = A[1];
    const B = A.slice(), ca = chips(s, input, noise), cb = chips(s, input, noise);
    // the cassette's key pulls bit 4 of the port low: the simulator reads the byte as given
    const cpu = new CPU(A, { port: { dir: name === 'cassette_motor' ? 0xFF : 0x2F, data: name === 'cassette_motor' ? port : 0x35 }, io: { read: a => ca.ioRead(a), write: (a, v) => ca.ioWrite(a, v) } });
    cpu.sp = 0xFF;
    const wr = (a, v) => cb.ioWrite(a & 0xFFFF, v & 255), rd = a => cb.ioRead(a & 0xFFFF);
    const P = F.makePort(B, { read: rd, write: wr, vicRead: q => rd(0xD000 | q), vicWrite: (q, v) => wr(0xD000 | q, v), sidRead: q => rd(0xD400 | q), sidWrite: (q, v) => wr(0xD400 | q, v),
      colourRead: i => cb.colour[i], colourWrite: (i, v) => wr(0xD800 | i, v), ciaRead: q => rd(0xDC00 | q), ciaWrite: (q, v) => wr(0xDC00 | q, v), cia2Read: q => rd(0xDD00 | q), cia2Write: (q, v) => wr(0xDD00 | q, v) });
    const diffs = [];
    try {
      cpu.call(LABEL.get(name), regs, { maxSteps: 1e6 });
      const out = P[name](...(t.args ? t.args(regs) : []));
      if (t.ret && !!out !== t.ret(cpu)) diffs.push('returns ' + t.ret(cpu) + ', port ' + out);
      if (name === 'cassette_motor' && cpu.pdata !== B[1]) diffs.push('$1 game ' + hex(cpu.pdata) + ' port ' + hex(B[1]));
    } catch (e) { diffs.push(e.stack.split('\n').slice(0, 3).join(' ')); }
    for (let a = 2; a < 65536 && diffs.length < 8; a++) if ((a < 0x100 || a > 0x1FF) && A[a] !== B[a]) diffs.push(hex(a) + ' game ' + hex(A[a]) + ' port ' + hex(B[a]));
    for (const k of ['colour', 'vic', 'sidw']) for (let i = 0; i < ca[k].length; i++) if (ca[k][i] !== cb[k][i]) { diffs.push(k + ' ' + hex(i) + ' game ' + ca[k][i] + ' port ' + cb[k][i]); break; }
    if (diffs.length) { bad++; console.log('FAIL ' + name + ' case ' + n + ': ' + diffs.join(', ')); }
  }
  if (bad) fails++; else console.log('ok   ' + name + ', ' + CASES + ' cases');
}
console.log(fails ? 'FAIL: ' + fails + ' routines' : 'ok: every routine as the game\'s');
process.exitCode = fails ? 1 : 0;
