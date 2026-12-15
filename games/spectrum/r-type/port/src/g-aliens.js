// The aliens ($8FDD-$9233, $C0F9-$C2FA, $C2FB-$C3D0, $A599-$A5F6): the level's attack table starts
// them as the scroll reaches their place, each runs along its paths in one of 28 slots of nine
// bytes at $8501, and the level's own routines (two tables of sixteen at ($C4C0) and ($C4C2))
// decide each pass how it moves and what it does after it is drawn. Their bullets, the boss's
// explosion, the end of a level and the checkpoints are here too.
//
// An alien's slot: +0 its hit points in bits 0-5, bit 6 set when it fires, bit 7 once it has a
// bullet out; +1/+2 where it is on its path (two bytes a step: the sprite and the move); +3 its
// column, +4 its row; +5 which of the level's routines it runs (bits 0-3 moving, 4-7 after it is
// drawn); +6/+7 its type's record; +8 which of the record's paths comes next, bit 7 set when it
// was hit this pass.
(function (root) {
'use strict';
const G = root.RTGroups = root.RTGroups || {};
G.aliens = function (P) {
  const M = P.M, w = P.w, setw = P.setw;
  const rrc2 = a => ((a >> 2) | (a << 6)) & 255;

  // ---- the attack table
  // attack_table ($8FDD): unless the level has ended ($7A8F), every entry of the table at ($7A90)
  // for this map column ($7A84), tile column ($7A83) and pixel ($7A82) is acted on: an alien
  // started, or a command. Five bytes an entry: the map column, the tile column and pixel, then
  // the alien's type and its place, or $63, the command and its argument. $FF ends the table.
  P.def(0x8FDD, 'attack_table', () => { if (!M[0x7A8F]) P.next_attack(); });
  P.def(0x8FE2, 'next_attack', () => {
    for (;;) {
      let hl = w(0x7A90);
      if (M[hl] === 0xFF || M[hl] !== M[0x7A84]) return;
      hl = (hl + 1) & 0xFFFF;
      if (((M[hl] >> 3) & 3) !== M[0x7A83] || (M[hl] & 7) !== M[0x7A82]) return;
      hl = (hl + 1) & 0xFFFF;
      const a = M[hl];
      if (a === 0x63) {
        P.attack_command(hl);
      } else {
        const de = w(hl + 1);
        setw(0x7A90, (hl + 3) & 0xFFFF);
        // start_alien goes on with the table itself unless $908F holds RET
        return P.start_alien(a, de);
      }
      if (M[0x908F] === 0xC9) return;
    }
  });
  // attack_command ($9093): 1 stops the scroll (and the drawers' test of the next column: SCF,
  // RET at $8F0B; the colours put on the screen whole), 2 starts it, 3 names the slot the next
  // alien takes ($7A9A), 4 sets how many bullets may be out at once ($7A9E), 5 ends the level
  // ($7A9B and $7A8F), 6 plays a sound
  P.def(0x9093, 'attack_command', hl => {
    const cmd = M[(hl + 1) & 0xFFFF], arg = M[(hl + 2) & 0xFFFF];
    setw(0x7A90, (hl + 3) & 0xFFFF);
    if (cmd === 1) {
      M[0x7A8E] = 1; M[0x8F0B] = 0x37; M[0x8F0C] = 0xC9;
      P.copy(0x7800, 0x5800, 0x0280);
      P.hide_edges();
    } else if (cmd === 2) P.scroll_on();
    else if (cmd === 3) M[0x7A9A] = arg;
    else if (cmd === 4) M[0x7A9E] = arg;
    else if (cmd === 5) { M[0x7A9B] = 0x41; M[0x7A8F] = 0x41; }
    else if (cmd === 6) P.play_effect(arg << 8 | 0x83);
  });
  // scroll_on ($90F7): the scroll and the level running, and the drawers' test of the next column
  // back (INC E; LD A,(DE) at $8F0B)
  P.def(0x90F7, 'scroll_on', () => { M[0x7A8E] = 0; M[0x7A8F] = 0; M[0x8F0B] = 0x1C; M[0x8F0C] = 0x1A; });

  // start_alien ($9013): an alien of type a at de (e the column, d the row) in the first free slot
  // of 24 (or the slot $7A9A names, once): its type's record from the level's table at ($C4BE)
  // gives the routines (+0), the hit points and flags (+1) and the paths from +3. A record whose
  // first path is two equal bytes below $80 takes the paths of that type instead. With no slot
  // free the alien is left out.
  P.def(0x9013, 'start_alien', (a, de) => {
    let rec = w((w(0xC4BE) + ((((a - 1) & 255) * 2) & 0xFFFF)) & 0xFFFF);
    let ix = 0x8501;
    if (M[0x7A9A]) { ix = P.alien_slot_full(M[0x7A9A]).hl; M[0x7A9A] = 0; }
    else {
      let b = 0x18;
      while (M[ix]) { ix = (ix & 0xFF00) | ((ix + 9) & 255); if (!--b) { ix = -1; break; } }
    }
    if (ix >= 0) {
      setw(ix + 6, rec); setw(ix + 3, de);
      M[ix + 5] = M[rec]; M[ix] = M[(rec + 1) & 0xFFFF];
      let hl = (rec + 3) & 0xFFFF;
      let v = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (v === M[hl] && v < 0x80) {
        hl = w((w(0xC4BE) + ((((v - 1) & 255) * 2) & 0xFFFF)) & 0xFFFF);
        setw(ix + 6, hl);
        hl = (hl + 3) & 0xFFFF;
        v = M[hl]; hl = (hl + 1) & 0xFFFF;
      }
      M[ix + 1] = v; M[ix + 2] = M[hl]; M[ix + 8] = 1;
    }
    if (M[0x908F] !== 0xC9) P.next_attack();
  });
  // spawn_alien ($C225): a level routine starts an alien itself, from the type and place at hl;
  // RET at $908F keeps start_alien from going on with the attack table
  P.def(0xC225, 'spawn_alien', hl => {
    M[0x908F] = 0xC9;
    P.start_alien(M[hl], w((hl + 1) & 0xFFFF));
    M[0x908F] = 0x00;
  });

  // ---- the aliens each pass
  // The registers the level's routines are entered with and leave with: the processor's, as the
  // engine's part of move_aliens leaves them, since the level's code and the engine's jump into
  // each other. cf and zf are the carry and zero flags; a2 is A'.
  const R = P.R = { a: 0, b: 0, c: 0, d: 0, e: 0, h: 0, l: 0, a2: 0, cf: false, zf: false, iy: 0, stack: [] };
  R.de = () => R.d << 8 | R.e;
  R.setde = v => { R.d = (v >> 8) & 255; R.e = v & 255; };
  R.hl = () => R.h << 8 | R.l;
  R.sethl = v => { R.h = (v >> 8) & 255; R.l = v & 255; };
  R.ex = () => { const t = R.a; R.a = R.a2; R.a2 = t; const f = R.f2 || 0; R.f2 = (R.cf ? 1 : 0) | (R.zf ? 2 : 0); R.cf = !!(f & 1); R.zf = !!(f & 2); };
  // the level's routines, by address, for the level in memory: P.LEVELS[n] = { address: f(R, P) }
  P.LEVELS = P.LEVELS || {};
  const level = () => { const d = M[0x719C]; return d === 0x39 ? 8 : d - 0x30; };
  P.level_no = level;

  // the engine's places the level's routines go on to
  const ENGINE = {
    0x9168: () => { M[R.iy + 3] = R.c; M[R.iy + 4] = R.b; return 0x916E; },
    0x916E: () => { R.a = M[R.de()]; return 0x916F; },
    // draw the alien: sprite A' (the level's table), drawn as bits 0-1 of A say
    0x916F: () => {
      const de = R.de(), move = R.a;
      R.ex();
      const s = P.level_sprite(R.a);
      R.a = move;
      const r = P.callPlain(DRAW[move & 3], R.b, R.c, s.de, s.hl);
      R.a = r.a; R.b = r.b; R.c = r.c; R.h = r.h; R.l = r.l;
      R.setde(de);
      return 0x9195;
    },
    0x9195: () => {
      const t = w(0xC4C2), k = (M[R.iy + 5] >> 4) & 15;
      const hl = P.table_word(k, t);
      R.a = hl & 255; R.sethl(hl); R.cf = false; R.zf = false;
      return hl;
    },
    // the next step of the path, or at its end ($80 up) the next path of the type's record: a
    // zero high byte ends the alien, $FF starts the list again
    // (DE can point into the ROM after a level's code has added a score: P.M holds the ROM's
    // bytes the game reads)
    0x91A5: () => {
      if (M[R.de()] < 0x80) { R.setde((R.de() + 1) & 0xFFFF); M[R.iy + 1] = R.e; M[R.iy + 2] = R.d; return 0x91DC; }
      return 0x91B3;
    },
    0x91AB: () => { M[R.iy + 1] = R.e; M[R.iy + 2] = R.d; return 0x91DC; },
    0x91B1: () => 0x91DC,
    0x91B3: () => {
      for (;;) {
        const rec = w(R.iy + 6);
        const at = (rec + (((M[R.iy + 8] * 2) + 3) & 255)) & 0xFFFF;
        const lo = M[at], hi = M[(at + 1) & 0xFFFF];
        R.b = lo; R.a = hi;
        if (!hi) { M[R.iy] = 0; return 0x91DC; }
        if (hi === 0xFF) { M[R.iy + 8] = 0; continue; }
        M[R.iy + 1] = lo; M[R.iy + 2] = hi; M[R.iy + 8] = (M[R.iy + 8] + 1) & 255;
        return 0x91DC;
      }
    },
    0x91E0: () => { M[R.iy] = 0; return 0x91DC; },
  };
  const DRAW = [0x8CFD, 0x8D65, 0x8DD3, 0x8E29];
  P.ENGINE_ALIEN = ENGINE;

  // move_aliens ($9109): unless the level has ended, each of the 28 slots that holds an alien (hit
  // points, or hit this pass) takes its step
  P.def(0x9109, 'move_aliens', () => {
    if (M[0x7A8F]) return;
    for (let slot = 1, iy = 0x8501; slot !== 0x1D; slot++, iy += 9) {
      if (!(M[iy + 8] & 0x80) && !(M[iy] & 0x3F)) continue;
      P.move_alien(slot, iy);
    }
  });
  // move_alien ($912D): its number with bit 7 set marks its characters in the map; the move of
  // its step (bits 2-5) changes its place; one with bit 6 set and no bullet out fires; then its
  // moving routine runs, told by hit_check whether it was destroyed (carry), and the engine and
  // the level's routines go on from each other until the next slot
  P.def(0x912D, 'move_alien', (slot, iy) => {
    M[0x7A9C] = slot | 0x80;
    R.iy = iy; R.stack.length = 0;
    let de = w(iy + 1);
    R.c = M[iy + 3]; R.b = M[iy + 4];
    R.a2 = M[de]; de = (de + 1) & 0xFFFF; R.setde(de);
    const mv = P.move_by_step(rrc2(M[de]), R.b, R.c);
    R.b = mv.b; R.c = mv.c;
    if (!(M[iy] & 0x80) && (M[iy] & 0x40)) P.alien_fire(R.b, R.c, iy);
    const hl = P.table_word(M[iy + 5] & 15, w(0xC4C0));
    R.a = hl & 255; R.sethl(hl); R.cf = false; R.zf = false;
    P.hit_check();
    let at = hl;
    const L = P.LEVELS[level()] || {};
    for (let n = 0; at !== 0x91DC; n++) {
      if (n > 1000) throw new Error('move_alien: no way out of $' + at.toString(16));
      const f = ENGINE[at] || L[at];
      if (!f) throw new Error('move_alien: no routine at $' + at.toString(16).toUpperCase() + ' (level ' + level() + ')');
      // counted for the page's clock, each level's routines on their own (P.N)
      const k = ENGINE[at] ? 'at' + at.toString(16) : 'l' + level() + '_' + at.toString(16);
      P.N[k] = (P.N[k] || 0) + 1;
      at = f(R, P);
    }
  });
  // hit_check ($C1E0): an alien hit this pass (bit 7 of +8) and left with hit points makes the hit
  // sound (A = 1, no carry); with none left it explodes, scores and leaves carry, so that its
  // routine goes past its drawing
  P.def(0xC1E0, 'hit_check', () => {
    const iy = R.iy;
    if (!(M[iy + 8] & 0x80)) { R.zf = true; R.cf = false; return; }
    M[iy + 8] &= 0x7F;
    if (M[iy] & 0x3F) { P.play_effect(0x0481); R.a = 1; R.zf = false; R.cf = false; return; }
    M[0x7ACF] = R.c; M[0x7AD0] = R.b;
    // the zero flag stays as add_score left it: set only for a score of nothing
    R.zf = !(P.explode_alien(R.de()) & 255);
    R.cf = true;
  });
  // explode_alien ($A599): an explosion at ($7ACF) for the alien in IY, if one of the 20 is free,
  // and its score. The score comes back in de from explosion_start; with no explosion free the
  // caller's de is added as if it were one, its low byte the digit.
  P.def(0xA599, 'explode_alien', de => {
    const s = P.explosion_slot();
    if (s.z) de = P.explosion_start(s.hl);
    P.add_score(de >> 8, de & 255);
    return de;
  });
  // explosion_start ($A5B4): the explosion record at hl (noted at $7AD1) of the kind in the high
  // four bits of the type's record +2, with its sound, at ($7ACF); returns the score for the low
  // four bits, from the table at $70DC (d the amount, e the digit)
  P.def(0xA5B4, 'explosion_start', hl => {
    setw(0x7AD1, hl);
    const de = (w(R.iy + 6) + 2) & 0xFFFF;
    const k = M[de] & 0xF0;
    if (k) {
      P.play_effect((k === 0x10 ? 0x08 : k === 0x40 ? 0x0A : 0x09) << 8 | 0x82);
      M[hl] = k | 8; M[(hl & 0xFF00) | ((hl + 1) & 255)] = M[0x7ACF]; M[(hl & 0xFF00) | ((hl + 2) & 255)] = M[0x7AD0];
    }
    return w(0x70DC + (((M[de] - 1) & 15) * 2));
  });
  // alien_fire ($C2FB): while fewer than $7A9E bullets are out, the alien's bullet (one a slot, three
  // bytes at $8386: its move, column, row) starts one down and right of it, aimed up or down and
  // left or right towards the ship; bit 7 of the slot's +0 says it has one out
  P.def(0xC2FB, 'alien_fire', (b, c, iy) => {
    if (M[0x7A9E] === M[0x7A9F]) return;
    M[0x7A9F] = (M[0x7A9F] + 1) & 255;
    const k = ((M[0x7A9C] - 1) & 0x7F);
    let hl = (0x8386 + ((k * 3) & 255)) & 0xFFFF;
    hl = (hl & 0xFF00) | ((hl + 2) & 255);
    b = (b + 1) & 255; c = (c + 1) & 255;
    M[hl] = b; hl = (hl & 0xFF00) | ((hl - 1) & 255);
    M[hl] = c; hl = (hl & 0xFF00) | ((hl - 1) & 255);
    let e = 0x10;
    if (M[0x7AA2] !== b) e |= M[0x7AA2] < b ? 1 : 2;
    if (M[0x7AA1] !== c) e |= M[0x7AA1] < c ? 4 : 8;
    M[hl] = e;
    M[iy] |= 0x80;
  });
  // move_bullets ($C348): each bullet moves by its move and is drawn (sprite 1 or 2, by the low
  // move bits) if its place is empty or an alien's; off the playfield, or into the background or
  // an alien that cannot be hit, it goes, and its alien may fire again. One into the ship (map
  // values 1-5) destroys the ship.
  P.def(0xC348, 'move_bullets', () => {
    let hl = 0x8386;
    for (let k = 0; k !== 0x1C; k++) {
      const rec = hl;
      hl = (hl & 0xFF00) | ((hl + 3) & 255);
      if (!M[rec]) continue;
      let c = M[(rec + 1) & 0xFFFF], b = M[(rec + 2) & 0xFFFF];
      const mv = P.move_by_step(M[rec], b, c);
      b = mv.b; c = mv.c;
      const spr = (M[rec] >> 4) & 15;
      M[0x7A9C] = 0x80;
      let gone = b >= 0x14 || c >= 0x1F;
      if (!gone) {
        const cell = P.map_cell(b, c).a;
        if (cell) {
          if (cell < 0x06) return P.kill_ship();
          if (cell >= 0xFA || cell < 0x26 || P.alien_slot_full(cell).z) gone = true;
        }
      }
      if (gone) {
        const v = M[rec]; M[rec] = 0;
        if ((v & 0xF0) === 0x10) {
          M[P.alien_slot_full(k + 1).hl] &= 0x7F;
          M[0x7A9F] = (M[0x7A9F] - 1) & 255;
        }
        continue;
      }
      if (spr === 1 && (M[0x7A89] & 1)) { /* every other pass a type-1 bullet stands still */ }
      else { M[(rec + 2) & 0xFFFF] = b; M[(rec + 1) & 0xFFFF] = c; }
      const s = P.level_sprite(spr);
      P.draw_sprite(b, c, s.de, s.hl);
    }
  });

  // ---- the boss's end, the level's end and the checkpoints
  // boss_explosion ($C0F9): twice a pass while $7AC9 is set: for its time ($7ACA) explosions at
  // random places of the boss (map values $80 up: up to 128 tries for one), each clearing three
  // by three characters of it (by the routine whose address is at $C138, which turns to
  // clear_map_block with 50 to go); then the boss's remains are cleared row by row from ($7ACB),
  // an explosion at each, and when none are left the level's end starts ($7A9B = $3F)
  P.def(0xC0F9, 'boss_explosion', () => { P.boss_explode(); P.boss_explode(); });
  P.def(0xC0FC, 'boss_explode', () => {
    if (!M[0x7AC9]) return;
    if (!M[0x7ACA]) return P.boss_clear();
    const t = M[0x7ACA] = (M[0x7ACA] - 1) & 255;
    if (t === 0x32) setw(0xC138, 0xC20B);
    for (let n = 0; n < 0x80; n++) {
      let c, b;
      do c = P.random_byte(); while (c >= 0x1E);
      do b = P.random_byte(); while (b >= 0x12);
      if (P.map_cell(b, c).a >= 0x80) return P.boss_blast(b, c);
    }
  });
  // boss_blast ($C134)
  P.def(0xC134, 'boss_blast', (b, c) => {
    P.callPlain(w(0xC138), b, c, 0x0303);
    P.play_effect((9 + (M[0x7A89] & 1)) << 8 | 0x81);
    const hl = P.explosion_slot().hl;
    let k = ((M[0x7A89] & 3) + 1) & 255;
    if (k === 3) k = 2;
    M[hl] = ((k << 4) | (k >> 4)) & 255 | 8;
    M[(hl & 0xFF00) | ((hl + 1) & 255)] = c; M[(hl & 0xFF00) | ((hl + 2) & 255)] = b;
  });
  // boss_clear ($C164): the next place from ($7ACB) on with the boss in it, or in the row two
  // below, gets an explosion; past row 17 the level's end begins
  P.def(0xC164, 'boss_clear', () => {
    let c = M[0x7ACB], b = M[0x7ACC];
    for (;;) {
      const de = P.map_cell(b, c).de;
      if (M[de] >= 0x80 || M[(de + 0x40) & 0xFFFF] >= 0x80) { M[0x7ACB] = c; M[0x7ACC] = b; return P.boss_blast(b, c); }
      c = (c + 1) & 255;
      if (c === 0x1F) {
        c = 0; b = (b + 1) & 255;
        if (b === 0x12) { M[0x7AC9] = 0; M[0x7A9B] = 0x3F; return; }
      }
      M[0x7ACB] = c; M[0x7ACC] = b;
    }
  });
  // level_end ($C25E): while $7A9B counts down the shot is locked (RET at $95A5); every 32 passes
  // something happens. On level 8 (digit '8' at $719C) the digit turns '9', the count stops and
  // the ship cannot be lost (RET at $91F5); the end of '9' sets the digit to '0', for level 1 again.
  // Otherwise the screen is brought up to date, the stars go off, the level's tune plays and after
  // 256 frames the next level loads, the start point is reset and the life starts again, with the
  // Force kept where it was.
  P.def(0xC25E, 'level_end', function* () {
    let a = M[0x7A9B];
    if (!a) return;
    M[0x95A5] = 0xC9;
    a = M[0x7A9B] = (a - 1) & 255;
    if (a & 0x1F) return;
    if (M[0x719C] === 0x38) { M[0x719C] = 0x39; M[0x7A8F] = 0; M[0x7A9B] = 0; M[0x91F5] = 0xC9; return; }
    if (M[0x719C] === 0x39) M[0x719C] = 0x30;
    P.update_screen();
    P.stars_off();
    P.play_effect(0x1583);
    M[0x7A9B] = 0;
    yield* P.wait_256();
    yield* P.load_level();
    P.restart_point();
    if (!M[0x7ABE]) throw P.START_LIFE;
    const de = P.force_record(M[0x7ABE]);
    M[de] = 1; M[0x7AA3] = 1;
    M[(de & 0xFF00) | ((de + 1) & 255)] = 0x0D;
    M[(de & 0xFF00) | ((de + 2) & 255)] = 0x09;
    throw P.START_LIFE;
  });
  // The levels' carriers drop their power-up the same way, each level with its own copy of the
  // code: a carrier destroyed (its +0 cleared) leaves power-up l at its place in the first of the
  // two power-up records free ($7AC1, else $7AC5) with its animation phase. back is where the
  // level's code goes on (alive, when the carrier still lives); ret the return address its check
  // pops into HL while it is alive.
  P.drop_powerup = (l, back, ret, alive = back) => {
    R.l = l;
    if (M[R.iy]) { R.sethl(ret); return alive; }
    const at = M[0x7AC1] ? 0x7AC5 : 0x7AC1;
    M[at + 2] = R.c; M[at + 3] = R.b;
    M[at] = l;
    R.a = M[at + 1] = (M[0x7A89] - 1) & 7;
    return back;
  };
  // boss_killed ($C19C): the level's boss is destroyed. The level is over ($7A8F), the scroll
  // stopped ($7A8E), the boss's explosions start ($7AC9, $7ACA) walking from address 0 for their
  // random places, their clearing of the map is skipped ($C138 aimed at a RET), the ship can no
  // longer die or fire ($91F5 and $95A5 made RETs), the explosion records are emptied, and every
  // filled place of the map becomes background ($FF)
  P.def(0xC19C, 'boss_killed', () => {
    M[0x7A8F] = 1; M[0x7AC9] = 1; M[0x7A8E] = 1;
    M[0x7ACA] = 0x80;
    setw(0xC138, 0xC1DF);
    M[0x91F5] = 0xC9; M[0x95A5] = 0xC9;
    setw(0x7ACD, 0); setw(0x7ACB, 0);
    P.fill_zero(0x5FC1, 0x3C);
    for (let a = 0x7E00; a < 0x8080; a++) if (M[a]) M[a] = 0xFF;
  });
  P.def(0xC1DF, 'nothing', () => {});
  // what add_score ($C23F) leaves in DE after adding de: the digit's place from the right
  // turned into an offset, or de itself for digit 0, which it ignores
  P.de_after_score = de => ((de & 255) ? ((((de & 255) ^ 7) - 1) & 255) : de);
  // checkpoints ($C2D6): as the map column reaches one of the level's three checkpoints ($C4B1-
  // $C4B3), the start point moves there: eight columns back, with its attack table pointer
  P.def(0xC2D6, 'checkpoints', () => {
    const a = M[0x7A84];
    for (let k = 2; k >= 0; k--) {
      if (M[0xC4B1 + k] === a) {
        M[0xC4AE] = (a - 8) & 255;
        M[0xC4AF] = M[0xC4B4 + 2 * k]; M[0xC4B0] = M[0xC4B5 + 2 * k];
        return;
      }
    }
  });

  // ---- the ship lost
  // kill_ship ($91F2): unless the ship cannot be lost (RET at $91F5), a life goes, the explosion's
  // sound, the big explosion at the ship ($5FC1, kind $28), the 32-pass wait before the next life
  // ($7A8D), and everything that moves cleared
  P.def(0x91F2, 'kill_ship', () => {
    P.clear_hit_records();
    if (M[0x91F5] === 0xC9) return;
    M[0x7AA0] = (M[0x7AA0] - 1) & 255;
    P.play_effect(0x0983);
    M[0x5FC1] = 0x28; M[0x5FC2] = M[0x7AA1]; M[0x5FC3] = (M[0x7AA2] - 1) & 255;
    M[0x7A8D] = 0x20;
    P.clear_actors();
  });
  // clear_actors ($9218): the ship's and the weapons' variables ($7AA1, 85 bytes), the bullets and
  // missiles ($8386, 109 bytes) and the aliens and the column buffer ($5EB4, 269 bytes)
  P.def(0x9218, 'clear_actors', () => { P.fill_zero(0x7AA1, 0x55); P.fill_zero(0x8386, 0x6D); P.fill_zero(0x5EB4, 0x010D); });
  // death_wait ($924B): the wait after the ship is lost counts down; with 24 to go a second
  // explosion and sound; at the end, life_lost
  P.def(0x924B, 'death_wait', function* () {
    let a = M[0x7A8D];
    if (!a) return;
    a = M[0x7A8D] = (a - 1) & 255;
    if (!a) return yield* P.life_lost();
    if (a !== 0x18) return;
    P.play_effect(0x0A83);
    M[0x5FC1] = 0x48; M[0x5FC2] = (M[0x5FC2] - 1) & 255; M[0x5FC3] = (M[0x5FC3] - 1) & 255;
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
