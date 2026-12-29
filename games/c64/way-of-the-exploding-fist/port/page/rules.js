// The game's rules as the pages' tables and pictures ask for them: a blow's grade, the computer's
// odds, the backdrops' unpackers, the shouts' timing. Each is held to the port, which is in lockstep
// with the game, by ../../test_stage.js. ram: a Uint8Array(65536) of the game's bytes.
globalThis.FIST = (function () {
  'use strict';
  const w16 = (m, a) => m[a] | m[a + 1] << 8;

  // bitmap_unpack $17BB: backdrop i's packed bitmap, read backwards, written downwards from $F53F.
  // Returns the list of writes in the order the game makes them, so the page can replay it.
  function unpackBitmap(ram, i, out) {
    const head = w16(ram, 0x1839 + 2 * i);
    let src = (head + w16(ram, head)) & 0xFFFF, dst = 0xF53F;
    const order = [];
    for (;;) {
      const c = ram[src];
      if (c === 0) break;
      if (c < 0x80) {
        dst -= c; src -= c + 1;
        for (let y = c; y > 0; y--) { out[dst + y] = ram[src + y]; order.push(dst + y); }
      } else {
        const n = c & 0x7F, v = ram[src - 1];
        src -= 2; dst -= n;
        for (let y = n; y > 0; y--) { out[dst + y] = v; order.push(dst + y); }
      }
    }
    return order;
  }

  // colour_unpack $1849/$188B: backdrop i's colours, a nybble stream (low nybble first) in three
  // passes: colour RAM low nybbles from $D8C8, screen high and low nybbles from $CCC8.
  // out[$D800...] stands for colour RAM.
  function unpackColour(ram, i, out) {
    let p = w16(ram, 0x1841 + 2 * i), lowNext = true;
    const nyb = () => {
      const b = ram[p];
      if (lowNext) { lowNext = false; return b & 15; }
      lowNext = true; p++; return b >> 4;
    };
    for (const [start, keep] of [[0xD8C8, 0xF0], [0xCCC8, 0x0F], [0xCCC8, 0xF0]]) {
      let dst = start;
      const put = v => { out[dst] = (out[dst] & keep) | (keep === 0xF0 ? v : v << 4); dst++; };
      for (;;) {
        const n = nyb(), x = n & 7;
        if (x === 0) break;
        if (n & 8) { const v = nyb(); for (let k = 0; k < x; k++) put(v); }
        else for (let k = 0; k < x; k++) put(nyb());
      }
    }
  }

  // The sprite builder $3914 (plain) and $3BC5/$3E3D (mirrored): the nine 64-byte sprites of a
  // shape frame, slot 0-8 in rows of three. A cell of 0 leaves the slot empty (null). With
  // direct (the bull, $5D = $40) the frame byte is the sprite pointer itself.
  function pose(ram, frame, mirrored, direct) {
    const slots = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const col = mirrored ? 2 - c : c;
      const cell = ram[0x7AE0 + (3 * r + col) * 79 + frame];
      if (!cell) { slots.push(null); continue; }
      const base = direct ? 0xC000 + 64 * cell
                          : (ram[0x7F00 + cell] << 8) | ram[0x38B0 + (cell & 3)];
      const s = new Uint8Array(64);
      if (!mirrored) for (let k = 0; k < 64; k++) s[k] = ram[base + k];
      else for (let x = 62; x >= 0; x -= 3)
        for (let k = 0; k < 3; k++) s[x - 2 + k] = ram[0x7E00 + ram[base + x - k]];
      slots.push(s);
    }
    return slots;
  }

  // anim_list_table $7720: the steps of animation (= move) n: [ticks, frame, dx, dy] each.
  function anim(ram, n) {
    const s = w16(ram, 0x7720 + 2 * n), e = w16(ram, 0x7722 + 2 * n), out = [];
    for (let a = s; a < e; a += 4) out.push([ram[a], ram[a + 1], ram[a + 2], ram[a + 3]]);
    return out;
  }

  // The hit test $2B8E-$2C1D for fighters facing each other: move m, defender frame f, distance d
  // (signed, along the attacker's facing). 2 whole point, 1 half, 0 miss.
  function grade(ram, m, f, d, same) {
    // d: how far the defender stands ahead of the attacker, along the attacker's facing.
    // same: both face the same way, so the blow lands on the defender's back: the profile comes
    // from $124F instead of $121D ($2BA8), the distance is taken the other way round ($2C55-$2C6D)
    // and the forward and backward comparisons swap places ($2C76, $2C8F).
    const p = ram[w16(ram, (same ? 0x124F : 0x121D) + 2 * m) + f];
    if (p === 0x80) return 0;
    const aim = (p + 0x80) & 255, dist = ((same ? -d : d) + 0x80) & 255;
    const full = ram[0x11BD + m], half = ram[0x11D6 + m];
    if (!ram[0x11A8 + m] === !same) {              // $2BEB-$2C04, and $2C8F-$2CA7 from behind
      if (dist === aim) return 2;
      if (dist > aim) return 0;
      if (((dist + full) & 255) >= aim) return 2;
      if (((dist + half) & 255) >= aim) return 1;
      return 0;
    }
    if (dist === aim) return 2;                   // $2C05-$2C1D, and $2C76-$2C8E from behind
    if (dist < aim) return 0;
    if (((dist - full) & 255) < aim) return 2;
    if (((dist - half) & 255) < aim) return 1;
    return 0;
  }

  // How far move m has carried the attacker each time it is tested: at the start of every step that shows
  // its strike frame ($1204). The flying kick's list has two such steps, one after the other; every other
  // blow has one.
  function tests(ram, m) {
    const out = [], s8 = v => (v << 24) >> 24; let x = 0;
    for (const [t, f, dx] of anim(ram, m)) { if (f === ram[0x1204 + m]) out.push(x + s8(dx)); x += t * s8(dx); }
    return out;
  }
  // The points a blow ends up with, begun with the defender d ahead: each test that lands writes its
  // grade over the last one's
  function gradeFrom(ram, m, f, d, same) {
    let r = 0;
    for (const x of tests(ram, m)) { const q = grade(ram, m, f, d - x, same); if (q) r = q; }
    return r;
  }

  // The speech player $311A: sample k as a list of half-wave lengths in seconds. Each byte picks
  // a timer B period from $0200/$0300; measured live, the time to the next volume flip is
  // 9 x period + 108 cycles of the PAL clock (timer A underflows every 9 cycles).
  function speech(ram, k) {
    const s = 0xF540 + w16(ram, 0xF540 + 4 * k), e = 0xF540 + w16(ram, 0xF542 + 4 * k), out = [];
    for (let a = s; a < e; a++) {
      const per = ram[0x0200 + ram[a]] | ram[0x0300 + ram[a]] << 8;
      out.push((9 * per + 108) / 985248);
    }
    return out;
  }

  // The same sample as the cycles between flips, for any clock: 9 x period + 108.
  function speechCycles(ram, k) {
    const s = 0xF540 + w16(ram, 0xF540 + 4 * k), e = 0xF540 + w16(ram, 0xF542 + 4 * k), out = [];
    for (let a = s; a < e; a++) out.push(9 * (ram[0x0200 + ram[a]] | ram[0x0300 + ram[a]] << 8) + 108);
    return out;
  }

  // The computer opponent's two choices, each tried with every one of the 255 states of the random
  // number ($2589: $98 shifted left, XOR $1D when a bit falls out), so the counts are its odds.
  // L is the computer's level, 0-11: ai_level_setup ($2593) loads the masks from the tables at $27A9.
  const rnd = v => ((v << 1) & 255) ^ (v & 0x80 ? 0x1D : 0);
  const tally = (f) => { const n = {}; for (let s = 1; s < 256; s++) { const k = f(s); n[k] = (n[k] || 0) + 1; } return n; };

  // Answering a blow in reach, $237D (after the reaction delay): random AND $9C. Bit 7 counter-attacks,
  // bits 4-6 block with $118F, a low nibble of 0 is move 9 or $0B on a second number, anything else
  // starts the plan $2788[blow], or blocks when the blow has none. Keys: 'counter', 'block <move>',
  // 'move <move>', 'plan <n>'.
  function aiAnswer(ram, L, blow) {
    const mask = ram[0x27F0 + L];
    return tally(s => {
      const r = rnd(s), v = r & mask;
      if (v & 0x80) return 'counter';
      const block = 'block ' + ram[0x118F + blow];
      if (v & 0x70) return block;
      if (!(v & 0x0F)) return 'move ' + (rnd(r) & 0x80 ? 9 : 0x0B);
      const plan = ram[0x2788 + blow];
      return plan ? 'plan ' + plan : block;
    });
  }

  // Choosing an attack, $24B1, at distance d ($73: the opponent ahead along the computer's facing when
  // they face each other, behind it when they face the same way), against an opponent in move opp.
  // Keys: 'move <m>' (the request), 'plan5' (crouch, then the low punch 7), 'turn' (move $12),
  // 'none' (no request made: the foot sweep below level 2).
  function aiAttack(ram, L, d, same, opp) {
    const spread = ram[0x27B5 + L], back = ram[0x27E4 + L];
    const lower = m => [0x0A, 0x10, 4, 7].includes(opp) ? ram[0x12D0 + m] : m;      // $2698
    const backAttack = (m, r) => { const v = rnd(r) & back;                          // $2567
      return v & 0x80 ? 'turn' : v >= 0x40 ? 'move 3' : v >= 0x20 ? 'move 8' : 'move ' + m; };
    return tally(s => {
      const r = rnd(s);
      if (same) {                                                                   // $2544
        const m = lower(ram[0x2725 + (((d + 0x29) & 255) + (r & spread) & 255)]);
        return m === 0x0F || m === 0x10 ? backAttack(m, r) : 'move ' + m;
      }
      if (opp === 0x14) { const m = ram[0x27A5 + (r & 3)]; return m === 7 ? 'plan5' : 'move ' + m; }
      if (opp === 0x13) return 'move ' + ram[0x27A1 + (r & 3)];
      let m = ram[0x26D5 + (((d + 0x33) & 255) + (r & spread) & 255)];
      if (m === 0x0E) return 'move ' + (L < 7 ? 0x0E : 2);                          // $2521
      m = lower(m);
      if (m === 0x0A) return L < 2 ? 'none' : 'move 10';                           // $252B
      if (m === 7) return 'plan5';
      if (m === 0x0F || m === 0x10) return backAttack(m, r);
      return 'move ' + m;
    });
  }

  return { unpackBitmap, unpackColour, pose, anim, grade, tests, gradeFrom, speech, speechCycles, aiAnswer, aiAttack };
})();
