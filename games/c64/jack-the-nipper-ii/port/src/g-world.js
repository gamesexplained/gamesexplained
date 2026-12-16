// The world around Jack ($B722-$C0F6 and $C248-$C29A, $C3AC-$C7AD): the nappy's landing, the
// passages between the island's areas, the animated characters, the checkpoint, the deadly
// characters and creatures, and the seven ways Jack dies.
(function (root) {
'use strict';
const G = root.JackGroups = root.JackGroups || {};
G.world = function (P) {
  const M = P.M, io = P.io;
  const vr = r => io.vicRead(r), vw = (r, v) => io.vicWrite(r, v & 255);
  const inc = a => (M[a] = (M[a] + 1) & 255);
  const fy = () => (M[0x02B7] & 0x0F) >> 1;
  const sfx = n => { M[0x04BB] = 1; M[0x04BC] = n; };

  // nappy_landing ($B722): after the nappy lands Jack, eight frames with the open nappy hidden,
  // then nine pictures from $B778 fold it away, the first eight each for the frames its pair
  // gives; the ninth ends the fold at once, and he may move again.
  P.nappy_landing = function () {
    if (!M[0x03CD]) return;
    if (!M[0x03CE]) { M[0x02BD] = 0x70; M[0x03CF] = 8; M[0x03D0] = 0; inc(0x03CE); return; }
    if (inc(0x03D0) !== M[0x03CF]) return;
    M[0x03D0] = 0;
    const x = ((M[0x03CE] - 1) * 2) & 255;
    M[0x03CF] = M[0xB778 + x];
    M[0x02BC] = M[0xB779 + x];
    if (inc(0x03CE) === 0x0A) { M[0x03CD] = 0; M[0x02F7] = 0; }
  };

  // dark_passage ($B78A): a passage character ($FA-$FF) behind Jack's chest takes him between two
  // areas of the island. Going in, the area's three background colours and the sprites' shared
  // colours fade in four steps from $F5DE and $F67E, the view jumps 32 steps the way he faces (down
  // when he climbs) and he cannot throw; coming out, the view jumps first and the colours come back
  // in four steps from $F62E and $F68E. The passage's number picks the colours' row.
  const fadeRow = () => { M[0x03D2] = 1; M[0x03D3] = ((M[0x461B] ^ 0xFF) << 4) & 255; M[0x02F7] = 1; M[0x02AF] = 0; M[0x02B0] = 0; };
  const jump = () => {
    M[0x02CB] = 1; M[0x02F2] = 1;
    if (M[0x02C5] === 4) { M[0x02F6] = 1; M[0x02F5] = 0x20; M[0x02F3] = 0; } else { M[0x02F4] = M[0x02C6]; M[0x02F3] = 0x20; M[0x02F5] = 0; }
    inc(0x03D2);
  };
  const colours = (bg, spr, k) => {
    const x = (M[0x03D3] + M[0x03D2] - k) & 255, y = (M[0x03D2] - k) & 255;
    M[0x02F8] = M[bg + x]; M[0x02F9] = M[bg + 1 + x]; M[0x02FA] = M[bg + 2 + x];
    vw(0x25, M[spr + y]); vw(0x26, M[spr + 1 + y]); vw(0x27, M[spr + 2 + y]);
    inc(0x03D2);
  };
  P.dark_passage = function () {
    if (!M[0x03D2] && M[0x461B] < 0xFA) { M[0x04BE] = 0; return; }
    M[0x04BE] = 1;
    if (!M[0x03D1]) {
      if (!M[0x03D2]) fadeRow();
      const s = M[0x03D2];
      if (s === 1 || s === 5 || s === 9 || s === 0x0D) return colours(0xF5DE, 0xF67E, 1);
      if (s === 0x11) { jump(); M[0x03DE] = 1; return; }
      if (s === 0x12) { M[0x03D1] = 1; M[0x03D2] = 0; M[0x02F7] = 0; vw(0x25, 0x0B); vw(0x26, 0x07); vw(0x27, 0x0A); return; }
      inc(0x03D2);
      return;
    }
    if (!M[0x03D2]) fadeRow();
    const s = M[0x03D2];
    if (s === 1) { jump(); vw(0x25, 0); vw(0x26, 0); vw(0x27, 0); M[0x03DE] = 0; return; }
    if (s === 5 || s === 9 || s === 0x0D || s === 0x11) return colours(0xF62E, 0xF68E, 5);
    if (s === 0x12) { M[0x03D1] = 0; M[0x03D2] = 0; M[0x02F7] = 0; return; }
    inc(0x03D2);
  };

  // animate_charset ($B962): five groups of three characters ($94-$A2) animated by copying 8-byte
  // pictures into the playfield's character set, each group at its own rate and through its own
  // list of pictures ($BB49-$BC88), the source addresses set into the copy's own operands.
  const GROUPS = [
    [0x03D4, 9, 0x03D5, 4, [0xBB49, 0xBB51, 0xBB59], [0xB9A3, 0xB9A9, 0xB9AF], 0x4CA0],
    [0x03D6, 8, 0x03D7, 3, [0xBB61, 0xBB69, 0xBB71], [0xBA03, 0xBA09, 0xBA0F], 0x4CB8],
    [0x03D8, 7, 0x03D9, 0x10, [0xBB79, 0xBB99, 0xBBB9], [0xBA63, 0xBA69, 0xBA6F], 0x4CD0],
    [0x03DA, 5, 0x03DB, 4, [0xBBD9, 0xBBE1, 0xBBE9], [0xBAC3, 0xBAC9, 0xBACF], 0x4CE8],
    [0x03DC, 0x0A, 0x03DD, 0x18, [0xBBF1, 0xBC21, 0xBC51], [0xBB23, 0xBB29, 0xBB2F], 0x4D00]];
  P.animate_charset = function () {
    if (M[0x02AE]) return;
    for (const [timer, period, step, steps, tables, ops, dest] of GROUPS) {
      if (inc(timer) !== period) continue;
      M[timer] = 0;
      P.count('groups');
      const x = (M[step] * 2) & 255;
      for (let k = 0; k < 3; k++) { M[ops[k]] = M[tables[k] + x]; M[ops[k] + 1] = M[tables[k] + 1 + x]; }
      for (let i = 0; i < 8; i++) for (let k = 0; k < 3; k++) M[dest + 8 * k + i] = M[P.w(ops[k]) + i];
      if (inc(step) === steps) M[step] = 0;
    }
  };

  // checkpoint_if_safe ($BC89): Jack walking, at the middle of a tile, on solid ground that is
  // neither deadly nor mud nor the dissolving block $F9, not riding and not in a passage: the
  // game saves the checkpoint a death goes back to.
  const deadlyFeet = a => (a >= 0x90 && a < 0x92) || (a >= 0x9A && a < 0xA0);
  const deadlyHead = a => a >= 0x92 && a < 0x94;
  const mudCell = a => a >= 0x97 && a < 0x9A;
  const mud = a => P.is_mud({ a }).a;
  const solid = a => P.is_solid({ a }).a;
  // each test passed counted for a page's pacing, where the game's next test begins
  P.checkpoint_if_safe = function () {
    if (M[0x02AE]) return;
    P.count('safe_tests');
    const t = M[0x02B3];
    if (t === 0 || t === 3) return;
    P.count('safe_tests');
    if (((M[0x02B5] & 0x0F) >> 1) !== 4) return;
    for (const a of [0x03C7, 0x02FF, 0x03DE, 0x0474]) { P.count('safe_tests'); if (M[a]) return; }
    P.count('safe_tests');
    if (M[0x02C5] !== 1) return;
    P.count('safe_tests');
    if (deadlyFeet(M[0x4643]) || deadlyFeet(M[0x4644])) return;
    if (mud(M[0x466B]) || mud(M[0x466C])) return;
    if (!solid(M[0x466B]) || !solid(M[0x466C])) return;
    if (M[0x466B] === 0xF9) return;
    P.save_checkpoint();
  };
  // save_checkpoint ($BCFC): the view, the sprites, the creatures' slots, the colours, the dying
  // list and the item records copied to $03E1-$05EF, for restore_checkpoint.
  P.save_checkpoint = function () {
    const v = [0x02A7, 0x02A8, 0x02A9, 0x02AA, 0x02B3, 0x02B4, 0x02B5, 0x02B6, 0x02B7, 0x02B8, 0x02AC, 0x02AD];
    v.forEach((a, i) => { M[0x03E1 + i] = M[a]; });
    for (let x = 0; x < 0x11; x++) M[0x03ED + x] = vr(x);
    for (let x = 0; x < 8; x++) M[0x0446 + x] = M[0x02BC + x];
    for (let x = 0; x < 0x48; x++) M[0x03FE + x] = M[0x0340 + x];
    M[0x044E] = M[0x02F8]; M[0x044F] = M[0x02F9]; M[0x0450] = M[0x02FA];
    for (let x = 0; x < 6; x++) M[0x0476 + x] = vr(0x29 + x);
    M[0x047C] = vr(0x1D); M[0x047D] = vr(0x17); M[0x04A1] = vr(0x1C);
    for (let x = 0; x < 0x12; x++) M[0x0487 + x] = M[0x0388 + x];
    for (let x = 0; x < 0xF0; x++) M[0x05F0 + x] = M[0x0500 + x];
  };

  const die = (type, flash) => {
    M[0x03C7] = type; M[0x03C8] = 0; M[0x02F7] = 1; M[0x02AF] = 0; M[0x02B0] = 0; M[0x02BD] = 0x70;
    if (flash) M[0x04B7] = 0x96;
    vw(0x27, 0x0A);
  };
  // deadly_floor ($BDB7): a deadly character under his feet (row 14, column 19: $90-$91, $9A-$9F)
  // kills him, unless the bottom row of its picture is full: an animated hazard is harmless in
  // the frames it is down. The picture's address goes into the load's own operand.
  P.deadly_floor = function () {
    if (M[0x03C7] || M[0x02FF] || fy()) return;
    const c = M[0x4643];
    if (!deadlyFeet(c)) return;
    M[0xBDF1] = (0x80 + (((c - 0x90) << 3) & 255)) & 255; M[0xBDF2] = 0x4C;
    if (M[P.w(0xBDF1) + 7] === 0xFF) return;
    die(2, false); sfx(2);
  };
  // deadly_ceiling ($BE24): with the last vertical scroll upward ($02B2 = 0), a deadly character
  // at his head (row 12: $92-$93).
  P.deadly_ceiling = function () {
    if (M[0x03C7] || M[0x02FF] || M[0x02B2] || fy()) return;
    if (!deadlyHead(M[0x45F3]) && !deadlyHead(M[0x45F4])) return;
    die(3, true); sfx(7);
  };
  P.is_deadly_feet = r => ({ a: deadlyFeet(r.a) ? 1 : 0 });
  P.is_deadly_head = r => ({ a: deadlyHead(r.a) ? 1 : 0 });
  P.is_mud = r => ({ a: mudCell(r.a) ? 1 : 0 });
  // sink_in_mud ($BEE2): mud ($97-$99) under all three of his feet's cells.
  P.sink_in_mud = function () {
    if (M[0x03C5] || M[0x03C7] || M[0x02FF] || fy()) return;
    if (!mud(M[0x466A]) || !mud(M[0x466B]) || !mud(M[0x466C])) return;
    die(4, true); sfx(3);
  };
  // fall_in_water ($BF55): water ($94-$96) under his feet, unless he rides.
  P.fall_in_water = function () {
    if (M[0x0474] || M[0x03C7] || M[0x02FF] || fy()) return;
    const c = M[0x466B];
    if (c < 0x94 || c >= 0x97) return;
    die(5, true); sfx(5);
  };
  // cart_touch ($BFAD): a native's mine cart (type 4), while it runs, knocks Jack's (knock).
  P.cart_touch = function () {
    if (M[0x03C7] || M[0x02FF] || fy()) return;
    for (let x = 0; x < 6; x++) {
      if (M[0x0340 + x] !== 4 || !M[0x0364 + x] || !(M[0x0358 + x] & 1)) continue;
      return P.knock({ x });
    }
  };
  // knock ($BFDD): a knock while Jack rides a mine cart: three are survived, each one costing the
  // creature (a cart explodes; its spear, the second sprite, stops and hides), the fourth overturns him.
  P.knock = function (r) {
    const x = r.x;
    if (M[0x0484] === 3) {
      M[0x0484] = 0; M[0x03C7] = 6; M[0x03C8] = 0; M[0x02F7] = 1; M[0x02AF] = 0; M[0x02B0] = 0; M[0x046F] = 0;
      M[0x02BD] = 0x70; M[0x04B7] = 0x96; vw(0x27, 0x0A);
      return;
    }
    inc(0x0484);
    if (M[0x0346 + x] === 2) { M[0x0364 + x] = 0; M[0x02BE + x] = 0x70; return; }
    M[0x0388 + x] = M[0x0340 + x]; M[0x038E + x] = 1; M[0x0394 + x] = 0;
  };
  // creature_touch ($C039): the flash after a death counts down; a deadly creature touching Jack
  // kills him (type 7), or knocks him while he rides. Types 5-19 are deadly (type 13 only with
  // picture $4E), 22 and 23 always, 20 once it is awake ($04A2 = 2), and the way out (24) until
  // ten tricks are done; a passage, the flash and the shield keep all but the way out away, and
  // nothing touches him while he hangs from a rope.
  P.creature_touch = function () {
    if (M[0x03C7] || M[0x02FF]) return;
    if (M[0x04B7]) {
      { const v = vr(0x27); vw(0x27, v); vw(0x27, v + 1); }   // INC: the old value written first
      if (!(M[0x04B7] = (M[0x04B7] - 1) & 255)) vw(0x27, 0x0A);
    }
    if (M[0x02EC]) return;
    for (let x = 0; x < 6; x++) {
      const t = M[0x0340 + x];
      let deadly;
      if (t === 0x14) deadly = M[0x04A2] === 2;
      else if (t === 0x16 || t === 0x17) deadly = true;
      else if (t === 0x18) deadly = M[0x046E] !== 0x0A;
      else if (t < 5 || t >= 0x14) deadly = false;
      else if (t === 0x0D) deadly = M[0x02BE + x] === 0x4E;
      else deadly = true;
      if (!deadly) continue;
      if (t !== 0x18 && (M[0x04BE] || M[0x04B7] || M[0x045D] === 8)) continue;
      if (!(M[0x0358 + x] & 1)) continue;
      if (M[0x046F]) return P.knock({ x });
      die(7, true); sfx(0x0A);
      return;
    }
  };

  // find_ride ($C248): at a character's row, the platform (type 3) Jack touches carries him.
  P.find_ride = function () {
    M[0x0474] = 0;
    if (fy()) return;
    for (let x = 0; x < 6; x++) if (M[0x0340 + x] === 3 && (M[0x0358 + x] & 1)) { M[0x0474] = x + 1; return; }
  };

  // dissolve_block ($C29A): after the trick that hits the block $F9, every eighth frame random
  // bits fill its picture and its neighbours' ($4FA8-$4FCF); after 100 frames it holds nothing up.
  // random_tick's carry: spawn_creatures leaves it set, the loop's compare clears it.
  P.dissolve_block = function () {
    if (!M[0x04AF]) return;
    if (!(M[0x04AF] & 7)) {
      for (let x = 0; x < 0x28; x++) { P.random_tick({ c: x ? 0 : 1 }); M[0x4FA8 + x] |= M[0x02FD]; }
    }
    if (inc(0x04AF) === 0x64) { M[0x04AF] = 0; M[0x02FE] = 1; }
  };
  P.C29A = P.dissolve_block;

  // random_tick ($CFC9): CIA 1's two timers added up with the carry, and a running sum at $08: the
  // frame's random byte. Called from game_frame_band, the carry is the interrupted program's.
  P.random_tick = function (r = {}) {
    let c = r.c !== undefined ? r.c : (io.irqFlags ? io.irqFlags() & 1 : 0);
    const add = (a, b) => { const s = a + b + c; c = s > 255 ? 1 : 0; return s & 255; };
    let a = io.ciaRead(4);
    a = add(a, io.ciaRead(5)); a = add(a, io.ciaRead(6)); a = add(a, io.ciaRead(7));
    a ^= io.ciaRead(5);
    a = add(a, M[0x08]);
    M[0x08] = a; M[0x02FD] = a;
    return { a, c };
  };

  // dying ($C3AC): the death under way, through the handlers at $C39C by its type, the address
  // set into the call's own operand.
  P.dying = function () {
    const t = M[0x03C7];
    if (!t) return;
    const i = (t * 2) & 255;
    M[0xC3C4] = M[0xC39C + i]; M[0xC3C5] = M[0xC39D + i];
    P.DEATHS[t]();
  };
  const back = life => { M[0x03C7] = 0; M[0x02F7] = 0; M[0x02CB] = 1; M[0x02FF] = 1; if (life) P.lose_life(); };
  // The picture at $68C0 (sprite $A3) moved down d bytes (rows of three) from row `from`, the rows
  // it leaves cleared.
  const shiftDown = (top, d) => {
    for (let x = top; x >= 0; x -= 3) {
      M[0x68C0 + d + x] = M[0x68C0 + x]; M[0x68C1 + d + x] = M[0x68C1 + x]; M[0x68C2 + d + x] = M[0x68C2 + x];
    }
    for (let i = 0; i < d; i++) M[0x68C0 + i] = 0;
  };
  // A sprite's 64 bytes copied to $68C0, its address set into the copy's own operand at op.
  const copyPicture = (pic, op) => {
    M[op] = (pic << 6) & 255; M[op + 1] = ((pic >> 2) + 0x40) & 255;
    const src = P.w(op);
    for (let x = 0; x < 0x40; x++) M[0x68C0 + x] = M[src + x];
  };
  const fallTo = () => {
    M[0x02B2] = 1; M[0x02B0] = 4;
    if (fy() || P.no_floor_below().a) return false;
    M[0x02B0] = 0; inc(0x03C8);
    return true;
  };
  // 1 ($C3C7), he fell too far: his picture moved down three rows a frame for eight frames.
  const fellTooFar = () => {
    if (!M[0x03C8]) { copyPicture(M[0x02BC], 0xC3FB); M[0x02BC] = 0xA3; inc(0x03C8); }
    const s = M[0x03C8];
    if (s < 9) { shiftDown(0x33, 9); inc(0x03C8); return; }
    if (s !== 0x28) { inc(0x03C8); return; }
    back(true);
  };
  // 2 ($C46C), a deadly floor: he leaps up for twelve frames, falls to the ground and lies there.
  // It ends without lose_life: this death costs no life.
  const burnt = () => {
    const s = M[0x03C8];
    if (s < 0x0C) { M[0x02BC] = 0xA4; M[0x02B2] = 0; M[0x02B0] = 4; inc(0x03C8); return; }
    if (s < 0x11) { fallTo(); return; }
    if (s < 0x19) { M[0x02BC] = 0x79; inc(0x03C8); return; }
    if (s < 0x1E) { M[0x02BC] = 0xA9; inc(0x03C8); return; }
    if (s !== 0x3C) { M[0x02BC] = 0xAA; inc(0x03C8); return; }
    back(false);
  };
  // 3 ($C4E2), a deadly ceiling: he stops, drops to the ground and lies there.
  const bumped = () => {
    const s = M[0x03C8];
    if (s < 4) { M[0x02B0] = 0; inc(0x03C8); return; }
    if (s < 5) { fallTo(); return; }
    if (s < 0x28) { M[0x02BC] = 0xAB; inc(0x03C8); return; }
    if (s < 0x2D) { M[0x02BC] = 0xA9; inc(0x03C8); return; }
    if (s !== 0x46) { M[0x02BC] = 0xAA; inc(0x03C8); return; }
    back(true);
  };
  // 4 ($C551), mud: picture $B0 sinks a row a frame for 21 frames.
  const sink = () => {
    if (!M[0x03C8]) { for (let x = 0; x < 0x40; x++) M[0x68C0 + x] = M[0x6C00 + x]; M[0x02BC] = 0xA3; inc(0x03C8); }
    const s = M[0x03C8];
    if (s < 0x16) { shiftDown(0x39, 3); inc(0x03C8); return; }
    if (s !== 0x32) { inc(0x03C8); return; }
    back(true);
  };
  // 5 ($C5B8), water: his picture goes to sprite 1 in cyan and sinks two rows a frame, while
  // sprite 0 shows the splash ($AC-$AF from $C6AA).
  const drown = () => {
    if (!M[0x03C8]) {
      copyPicture(M[0x02BC], 0xC5EC);
      M[0x02BC] = 0x70; M[0x02BD] = 0xA3;
      vw(0x01, vr(0x01) + 2);
      vw(0x02, vr(0x00)); vw(0x03, vr(0x01));
      vw(0x10, vr(0x10) | 2);
      if (!(vr(0x10) & 1)) vw(0x10, vr(0x10) ^ 2);
      vw(0x27, 3); vw(0x28, 0x0A);
      inc(0x03C8);
    }
    const s = M[0x03C8];
    if (s < 0x0C) { shiftDown(0x36, 6); M[0x02BC] = M[0xC6AA + s]; inc(0x03C8); return; }
    if (s === 0x28) { vw(0x27, 0x0A); back(true); return; }
    if (s < 0x16) M[0x02BC] = M[0xC6AA + s];
    inc(0x03C8);
  };
  // 6 ($C6C0), overturned: his picture in the cart ($B9) turned upside down, he falls to the ground
  // and sinks two rows a frame.
  const overturned = () => {
    if (!M[0x03C8]) {
      inc(0x03C8);
      for (let x = 0, y = 0x3C; y >= 0; x += 3, y -= 3) {
        M[0x68C0 + x] = M[0x6E40 + y]; M[0x68C1 + x] = M[0x6E41 + y]; M[0x68C2 + x] = M[0x6E42 + y];
      }
      M[0x02BC] = 0xA3;
      return;
    }
    const s = M[0x03C8];
    if (s < 5) { inc(0x03C8); return; }
    if (s === 5) { if (fallTo()) sfx(6); return; }
    if (s < 0x0A) { shiftDown(0x36, 6); inc(0x03C8); return; }
    if (s !== 0x20) { inc(0x03C8); return; }
    back(true);
  };
  // 7 ($C773), a creature: the puff of smoke ($AF1B) for 21 frames. The compare after the
  // increment reads A, the picture while the puff shows and the count after it.
  const caught = () => {
    const s = M[0x03C8];
    let a = s;
    if (s < 0x15) { a = M[0xAF1B + s]; M[0x02BC] = a; }
    inc(0x03C8);
    if (a === 0x32) back(true);
  };
  P.DEATHS = [null, fellTooFar, burnt, bumped, sink, drown, overturned, caught];

  // lose_life ($C79C): a life gone; with none left the game is over (game_over_check).
  P.lose_life = function () {
    if (!M[0x0499]) { M[0x04B8] = 1; M[0x8014] = 1; return; }
    M[0x0499] = (M[0x0499] - 1) & 255;
  };
};
})(typeof window !== 'undefined' ? window : globalThis);
