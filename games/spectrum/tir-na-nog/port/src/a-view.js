// The view and the hero (the group whose jump table is at $5E24): stepping and scrolling the view,
// the areas and their paths, drawing the scene, and the hero's moves each pass.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};
// the game's variables
const V = {
  ZEROS: 0xDF91, AUTO: 0xDFB1, ROWS: 0xDFB2, CTRL: 0xDFBA, POSE: 0xDFBD, X: 0xDFC3, Y: 0xDFC5,
  CARRY_N: 0xDFC9, CAMERA: 0xDFD2, FACING: 0xDFD4, HEADING: 0xDFD5, PATH: 0xDFD7, PATH_DIR: 0xDFD9,
  LAST_PATH: 0xDFDA, LAST_PATH_DIR: 0xDFDC, AREA: 0xDFDD, AREA_REC: 0xDFDF, PATHS_EVEN: 0xDFE3,
  PATHS_ODD: 0xDFE5, ROTATION: 0xDFE9, SPEAKER: 0xDFEA, HORIZON: 0xDFEC, SKY: 0xDFED, GROUND: 0xDFEE,
  NEIGHBOURS: 0xDFEF, NAME: 0xDFF3, AREAS: 0xE001, REFORM: 0xE003, DOOR: 0xE004, WAIT: 0xE005,
  MSG_TIME: 0xE006, ASKED: 0xE007, WALK_DIR: 0x9030,
  LAST_CTRL: 0x65BA, POSE_SAVED: 0x65BB, MASK_TIME: 0x65BC, MASK: 0x65BD, TURNING: 0x65BE,
  BUFFER: 0xF608, BUFFER_END: 0xFE87, NO_PATH: 0x5E5A,
};
root.TNV = V;

G.view = P => {
  const M = P.M;
  const s16 = v => (v & 0x8000) ? v - 0x10000 : v;
  const copy = (from, to, n) => { for (let i = 0; i < n; i++) P.wr(to + i, M[(from + i) & 0xFFFF]); };

  // step_right ($5E9F) and step_left ($5EA7): a JR for each camera direction to one of the four
  // steps, which move X or Y by one and return the new value in HL.
  const STEPS = { 0x5EAF: [V.Y, 1], 0x5EB7: [V.X, 1], 0x5EBF: [V.Y, -1], 0x5EC7: [V.X, -1] };
  function stepVia(table) {
    const e = (table + 2 * M[V.CAMERA]) & 0xFFFF;
    // the JR's target: its address + 2 + its offset
    const to = (e + 2 + s16(M[e + 1] << 8) / 256) & 0xFFFF;
    const [v, d] = STEPS[to];
    const hl = (P.w(v) + d) & 0xFFFF;
    P.setw(v, hl);
    return hl;
  }
  P.stepRight = () => stepVia(0x5E9F);
  P.stepLeft = () => stepVia(0x5EA7);
  for (const [a, [v, d]] of Object.entries(STEPS)) {
    const name = { 0x5EAF: 'y_up', 0x5EB7: 'x_up', 0x5EBF: 'y_down', 0x5EC7: 'x_down' }[a];
    P.def(+a, name, () => { const hl = (P.w(v) + d) & 0xFFFF; P.setw(v, hl); return { hl }; });
  }

  // The buffer's nibbles moved four pixels left (RLD from its end down) or right (RRD from its
  // start up); a carries the nibble from byte to byte, its low nibble entering first.
  function rldChain(hi, n, a) {
    for (let i = 0, p = hi; i < n; i++, p--) {
      const b = M[p];
      M[p] = ((b << 4) | (a & 15)) & 255;
      a = (a & 0xF0) | (b >> 4);
    }
    return a;
  }
  function rrdChain(lo, n, a) {
    for (let i = 0, p = lo; i < n; i++, p++) {
      const b = M[p];
      M[p] = ((a & 15) << 4) | (b >> 4);
      a = (a & 0xF0) | (b & 15);
    }
    return a;
  }
  // horizon_left_1 ($5F46) and horizon_right_1 ($600E): a strip of 32 bytes by 8 lines, from hl at
  // its right end or left end, turned one pixel round, the pixel that leaves one end entering the
  // other.
  P.def(0x5F46, 'horizon_left_1', r => {
    let hl = r.hl;
    for (let line = 0; line < 8; line++, hl += 0x100) {
      let cy = M[hl] >> 7;
      for (let i = 31; i >= 0; i--) { const a = hl + i, b = M[a]; M[a] = ((b << 1) | cy) & 255; cy = b >> 7; }
    }
    return {};
  });
  P.def(0x600E, 'horizon_right_1', r => {
    let hl = r.hl;
    for (let line = 0; line < 8; line++, hl += 0x100) {
      const left = hl - 0x1F;
      let cy = M[hl] & 1;
      for (let i = 0; i < 32; i++) { const a = left + i, b = M[a]; M[a] = (b >> 1) | (cy << 7); cy = b & 1; }
    }
    return {};
  });
  // horizon_left_4 ($5F79) and horizon_right_4 ($6043): the same turned four pixels, by nibbles
  function horizonLeft4(hl) {
    for (let line = 0; line < 8; line++, hl += 0x100) {
      const a = rldChain(hl, 32, 0);
      M[hl] = (a | M[hl]) & 255;
    }
  }
  function horizonRight4(hl) {
    for (let line = 0; line < 8; line++, hl += 0x100) {
      let a = rrdChain(hl, 32, 0);
      a = ((a << 4) & 0xF0);
      M[hl] = (a | M[hl]) & 255;
    }
  }

  // scroll_step ($5ECF): the view one unit on as the hero walks right (FACING 1) or left (2).
  P.def(0x5ECF, 'scroll_step', () => {
    const left = M[V.FACING] === 2;
    let hl = (M[V.CAMERA] & 1) ? P.w(V.X) : P.w(V.Y);
    let a = left ? M[V.CAMERA] & 1 : M[V.CAMERA] & 1;
    // every second unit, the next column of scenery drawn off the edge it scrolls in from
    if (!(hl & 1)) a = P.draw_column({ hl: left ? 0xF608 : 0xF629, ix: left ? 0x5E5F : 0x5E7F }).a;
    hl = left ? P.stepLeft() : P.stepRight();
    // the edges: the game subtracts 5 and then $1F6 from what that left, so the far edge is $1FB
    if (hl === 5 || hl === 5 + 0x1F6) a = P.cross_edge({}).a;
    P.count('scroll');
    if (left) rrdChain(V.BUFFER, 0x880, a);
    else rldChain(V.BUFFER_END, 0x880, a);
    const kind = M[V.HORIZON];
    if (left) {
      if (kind === 1) horizonRight4(0x40A0);
      else if (kind === 2) horizonRight4(0x40E0);
      else P.horizon_right_1({ hl: 0x40DF });
    } else {
      if (kind === 1) horizonLeft4(0x40BF);
      else if (kind === 2) horizonLeft4(0x40FF);
      else P.horizon_left_1({ hl: 0x40C0 });
    }
    return {};
  });

  // select_area ($6071)
  P.def(0x6071, 'select_area', r => {
    P.wr(V.AREA, r.a);
    const n = (r.a - 1) & 255;
    const rec = (n * 26 + P.w(V.AREAS)) & 0xFFFF;
    const old = M[V.ROTATION];
    copy(rec, V.AREA_REC, 26);
    const d = old - M[V.ROTATION];
    P.wr(V.CAMERA, (M[V.CAMERA] + d) & 3);
    const a = (M[V.HEADING] + d) & 3;
    P.wr(V.HEADING, a);
    return { a };
  });

  // new_game ($60AC)
  P.def(0x60AC, 'new_game', () => {
    P.wr(V.REFORM, 0);
    P.wr(V.HEADING, 2);
    P.wr(V.FACING, 1);
    copy(V.ZEROS, 0xDFC7, 7);
    copy(V.ZEROS + 7, 0xDFCE, 4);
    P.setw(V.X, 100);
    P.setw(V.Y, 140);
    P.setw(V.POSE, 0x13);
    P.select_area({ a: 5 });
    P.wr(V.CAMERA, 0);
    P.show_name({});
    P.draw_scene({});
    return {};
  });
  // resume_game ($60EF)
  P.def(0x60EF, 'resume_game', () => {
    P.wr(V.REFORM, 0);
    P.jump(0x7C63);
    P.show_name({});
    P.draw_scene({});
    return {};
  });

  // find_path ($60FD)
  P.def(0x60FD, 'find_path', () => {
    const cam = M[V.CAMERA];
    let de = P.w(V.X), hl = P.w(V.Y), ix;
    if (!(cam & 1)) ix = P.w(V.PATHS_EVEN);
    else { ix = P.w(V.PATHS_ODD); [de, hl] = [hl, de]; }
    if (M[V.DOOR]) {
      // through a door: the depth looked at is six units further in or out
      const bc = cam < 2 ? 6 : 0xFFFA;
      hl = M[V.FACING] === 2 ? (hl - bc) & 0xFFFF : (hl + bc) & 0xFFFF;
    }
    const bc = hl;
    for (;; ix = (ix + 4) & 0xFFFF) {
      P.count('paths');
      const area = M[ix];
      if (area && area !== M[V.AREA]) continue;
      const across = M[ix + 1];
      if (across === 0xFF) break;
      // within four units across
      let d = (2 * across - de) & 0xFFFF;
      if (2 * across >= de) {
        if (2 * across - de - 4 - 1 >= 0) break;
      } else if (s16((d + 4) & 0xFFFF) < 0) continue;
      // and between its two ends in depth
      if (2 * M[ix + 2] - bc - 1 >= 0) continue;
      if (2 * M[ix + 3] - bc < 0) continue;
      P.setw(V.PATH, ix); P.wr(V.PATH_DIR, cam);
      P.setw(V.LAST_PATH, ix); P.wr(V.LAST_PATH_DIR, cam);
      const v = 2 * across;
      if (cam & 1) P.setw(V.Y, v); else P.setw(V.X, v);
      return { a: cam & 1, ix };
    }
    P.setw(V.PATH, V.NO_PATH); P.wr(V.PATH_DIR, cam);
    return { a: cam, ix };
  });

  // cross_edge ($61B8): into the neighbouring area in the direction of walking
  P.def(0x61B8, 'cross_edge', () => {
    const depth = (M[V.CAMERA] & 1) ? P.w(V.Y) : P.w(V.X);
    const dir = ((M[V.FACING] | 1) + M[V.CAMERA]) & 3;
    P.select_area({ a: M[V.NEIGHBOURS + dir] });
    P.show_name({});
    const back = (((M[V.FACING] | 1) + M[V.CAMERA]) & 3) ^ 2;
    const turn = dir ^ back;
    // the depth kept, or mirrored when the new area is entered from its other side
    const hl = (turn === 2 || turn === 3) ? depth : (0x200 - ((depth + 2) & 0xFFFF) - 2) & 0xFFFF;
    const cam = M[V.CAMERA];
    const far = (cam & 2) ? M[V.FACING] === 2 : M[V.FACING] !== 2;
    let de = far ? 7 : 0x1F9;
    let x = hl, y = de;
    if (cam & 1) { x = de; y = hl; }
    P.setw(V.X, x); P.setw(V.Y, y);
    return P.find_path({});
  });

  // show_name ($6236)
  P.def(0x6236, 'show_name', r => {
    P.clear_creatures({});
    P.wr(V.ASKED, 0);
    const sp = P.w(V.SPEAKER);
    if (sp) { P.wr(sp + 13, 0); P.wr(sp + 14, 0); }
    let hl = P.w(V.NAME);
    if (!hl) return { ix: r.ix };
    P.rom_beeper({ de: 10, hl: 0x15E });
    copy(V.ZEROS, 0x5AD2, 14);
    copy(V.ZEROS + 14, 0x5AF2, 14);
    P.printInline(0x6275);
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0x5E) break;
      if (a === 0x2B) { for (const c of [0x16, 7, 0x12]) P.print_char({ a: c }); continue; }
      P.print_char({ a });
    }
    return { ix: r.ix };
  });

  // draw_scene_cols ($62AE)
  P.def(0x62AE, 'draw_scene_cols', () => {
    for (let a = V.BUFFER; a <= V.BUFFER_END; a++) M[a] = 0;
    const x = P.w(V.X) & 0xFFFE, y = P.w(V.Y) & 0xFFFE;
    P.setw(V.X, x); P.setw(V.Y, y);
    const facing = M[V.FACING];
    const cam = M[V.CAMERA];
    const along = (cam & 1) ? x : y;
    const fromRight = (cam & 2) ? along < 0xFF : along >= 0xFF;
    if (fromRight) {
      P.wr(V.FACING, 1);
      for (let col = 0, hl = 0xF629; col < 0x22; col++, hl--) {
        P.draw_column({ hl, ix: 0x5E7F });
        P.stepLeft(); P.stepLeft();
      }
    } else {
      P.wr(V.FACING, 2);
      for (let col = 0, hl = 0xF608; col < 0x22; col++, hl++) {
        P.draw_column({ hl, ix: 0x5E5F });
        P.stepRight(); P.stepRight();
      }
    }
    P.wr(V.FACING, facing);
    P.setw(V.X, x); P.setw(V.Y, y);
    return {};
  });

  // draw_scene ($638A). The interrupts are off from its start to the copy to the screen, so the
  // frames that pass meanwhile are not counted (P.ints tells the page's clock).
  P.def(0x638A, 'draw_scene', () => {
    P.ints(false);
    copy(V.ZEROS, 0xDFF9, 4);
    P.find_path({});
    P.draw_scene_cols({});
    let e = M[V.POSE];
    if (!M[V.DOOR]) {
      const head = M[V.HEADING], cam = M[V.CAMERA];
      if (head === cam) e = 0x12;                    // walking into the picture
      else if (((head + 2) & 3) === cam) e = 0x13;   // walking out of it
      else {
        e = 0x10;                                    // standing, side on
        let f = (head - cam) & 3;
        if (f === 3) f = 2;
        P.wr(V.FACING, f);
      }
    }
    P.setw(V.POSE, e);
    if (M[V.DOOR]) P.hero_still({});
    else P.draw_hero({ a: M[V.POSE] });
    const kind = M[V.HORIZON];
    if (kind) {
      // a horizon picture: sky above it, a row half sky and half ground, ground below
      const sky = kind === 2 ? 0xE0 : 0xA0;
      for (let i = 0; i < sky; i++) P.wr(0x5800 + i, M[V.SKY]);
      const mix = ((M[V.SKY] >> 3) & 7) | (M[V.GROUND] & 0xF8);
      for (let i = 0; i < 32; i++) P.wr(0x5800 + sky + i, mix);
      for (let i = sky + 32; i < 0x200; i++) P.wr(0x5800 + i, M[V.GROUND]);
      for (let a = 0x4000; a < 0x4800; a++) M[a] = 0;
      let de = kind === 2 ? 0x40E0 : 0x40A0;
      let hl = (P.w(0x9378) + 0x9436) & 0xFFFF;
      do {
        for (let i = 0; i < 32; i++) M[de + i] = M[(hl + i) & 0xFFFF];
        hl = (hl + 32) & 0xFFFF;
        de += 0x100;
      } while ((de >> 8) & 7);
    } else {
      for (let a = 0x4000; a < 0x4800; a++) M[a] = 0;
      const side = (M[V.CAMERA] + M[V.ROTATION]) & 3;
      for (let row = 0; row < 8; row++) {
        const c = M[0x6352 + 8 * side + row];
        for (let i = 0; i < 32; i++) M[0x5800 + 32 * row + i] = c;
      }
      for (let i = 0; i < 0x100; i++) M[0x5900 + i] = 0x30;
      P.draw_block({ a: 0, b: 0x30, c: 0, hl: 0xD1 });
      let a = side + 0xD2, b = 0x18;
      if (a === 0xD4) {
        P.draw_block({ a: 0, b: 0x18, c: 0x80, hl: 0xAD });
        b = 0x20; a = 0xD4;
      }
      P.draw_block({ a: 0, b, c: 0, hl: a });
      if (a === 0xD2) P.draw_block({ a: 0, b: 0x10, c: 0x40, hl: 0xD6 });
      if ((M[V.CAMERA] + M[V.ROTATION]) & 1) P.draw_block({ a: 0, b: 8, c: 0, hl: 0xCF });
    }
    P.draw_block({ a: 0, b: 0x80, c: 0, hl: 0xC9 });
    // the compass: the letters of the four sides of the camera round the corner of the panel
    let hl = 0x6372 + ((M[V.CAMERA] + M[V.ROTATION]) & 3), de = 0x637A;
    for (let side = 0, n = 7; side < 4; side++, n = 3) {
      for (let i = 0; i < n; i++, de++) P.print_char({ a: M[de] });
      P.print_char({ a: M[hl++] });
    }
    P.blit({});
    P.ints(true);
    return {};
  });

  // draw_carried ($6534)
  P.def(0x6534, 'draw_carried', r => {
    if (!M[0xDFCB]) return {};
    const ix = P.w(0xDFCC);
    const shape = M[ix + 2];
    let hl = (shape * 4 + 0x9037) & 0xFFFF;
    const face = ((M[V.FACING] >> 2) | (M[V.FACING] << 6)) & 255;
    if ((face ^ M[hl]) & 0x80) P.flip_shape({ hl: shape });
    hl--;
    const scale = v => {
      // AND $7F, RLA x3 (the carry rotating through), NEG
      let a = v & 0x7F, cy = 0;
      for (let i = 0; i < 3; i++) { const n = ((a << 1) | cy) & 255; cy = a >> 7; a = n; }
      return (-a) & 255;
    };
    const b = (scale(M[hl]) + 0x19) & 255;
    let c = 0x98;
    if (M[V.FACING] !== 1) c = (scale(M[hl + 1]) + 0x68) & 255;
    P.draw_shape_at({ a: shape, b, c });
    return {};
  });

  // ---- the hero's pass ---------------------------------------------------------------------------
  const still = () => P.hero_still({});
  const drawPose = a => P.draw_hero({ a });
  // $6809: the view stepped on, then the pose drawn ($680C)
  const stepAndDraw = () => { P.scroll_step({}); return drawPose(M[V.POSE]); };
  const setPose = a => { P.wr(V.POSE, a); return stepAndDraw(); };
  // $67FF: the next pose of the walk, after pose 14 back to 1
  const nextPose = a => { a = (a + 1) & 255; if (a === 0x0F) a = 1; return setPose(a); };
  // $67F0: the walk goes on, or a stride ending (poses 15 and 17) turns to standing (16)
  const walkOn = () => {
    const a = M[V.POSE];
    if (a === 0x0F || a === 0x11) return setPose(0x10);
    return nextPose(a);
  };
  // the place the hero would reach, hl moved by de the way he faces: whether it lies on the
  // area's ground and on his path. Returns 'off' (outside the area), 'ends' (past the path's end)
  // or 'on'. The tests differ by one at the path's ends: strict decides which.
  function ahead(hl, de, dir, strict) {
    const n = dir === 2 ? (hl - de) & 0xFFFF : (hl + de) & 0xFFFF;
    if ((n & 0x8000) || n === 0) return 'off';
    if (n >= 0x1FE) return 'off';
    const ix = P.w(V.PATH);
    const s = strict ? 1 : 0;
    if (2 * M[ix + 2] - n - s >= 0) return 'ends';
    if (n - 2 * M[ix + 3] - s >= 0) return 'ends';
    return 'on';
  }
  const turnTo = dir => {
    P.wr(V.FACING, dir);
    const c = dir === 1 ? 1 : -1;
    P.wr(V.HEADING, (M[V.CAMERA] + c) & 3);
  };

  P.def(0x65BF, 'hero_step', () => {
    if (M[V.MSG_TIME]) {
      P.wr(V.MSG_TIME, M[V.MSG_TIME] - 1);
      if (!M[V.MSG_TIME]) copy(V.ZEROS, 0x5A26, 10);
    }
    if (M[V.WAIT]) { P.wr(V.WAIT, M[V.WAIT] - 1); return still(); }
    if (M[V.REFORM]) return P.reform_step({ a: M[V.REFORM] });
    return afterReform();
  });
  // $65EA: the rest of the pass, where the re-forming goes back to
  function afterReform() {
    if (M[V.TURNING]) return turning(M[V.TURNING]);
    if (M[V.DOOR]) return door(M[V.DOOR]);
    P.read_controls({});
    if (M[V.POSE] === 0x10 && M[V.AUTO]) P.wr(V.CTRL, M[V.AUTO] | 8);
    let a = M[V.CTRL];
    // for a count of passes after some moves, only the controls in MASK are taken
    const l = (M[V.MASK_TIME] - 1) & 255;
    if (!(l & 0x80)) { a &= M[V.MASK]; P.wr(V.CTRL, a); P.wr(V.MASK_TIME, l); }
    if (a & 0x0C) {
      // turning the camera, on a fresh press of one of the two turn keys
      if (M[V.LAST_CTRL] & 0x0C) return still();
      P.wr(V.LAST_CTRL, M[V.CTRL]);
      const t = M[V.CTRL] & 0x0C;
      if (t === 0x0C) return still();
      P.wr(V.CAMERA, (M[V.CAMERA] + ((t & 4) ? 1 : -1)) & 3);
      P.draw_scene({});
      return {};
    }
    // the object keys, each on a fresh press
    if ((M[V.CTRL] & 0xE0) && !(M[V.LAST_CTRL] & 0x60)) {
      if ((M[V.CTRL] & 0x80) && !(M[V.LAST_CTRL] & 0x80)) P.select_object({});
      else {
        const k = M[V.CTRL] & 0x60;
        if (k !== 0x60) {
          if (k & 0x20) P.take_object({});
          else if (k & 0x40) P.drop_object({});
        }
      }
    }
    return walk();
  }
  // $6686: walking
  function walk() {
    P.wr(V.LAST_CTRL, M[V.CTRL]);
    if (!poseIn(0x6588, 7, M[V.POSE])) return walkOn();
    let hl = (M[V.CAMERA] & 1) ? P.w(V.X) : P.w(V.Y);
    const de = (M[V.CAMERA] & 2) ? 0xFFF8 : 8;
    let dir = M[V.CTRL] & 3;
    if (dir === 3) dir = 0;
    P.wr(V.WALK_DIR, dir);
    const pose = M[V.POSE];
    if (pose === 4 || pose === 0x0B) return midStride(hl, de);
    if (M[V.CTRL] & 0x10) return thrust(hl, de);
    if (pose === 7 || pose === 0x0E) return walkOn();
    if (dir === 0) return drawPose(M[V.POSE]);
    if (dir !== M[V.FACING] && pose === 0x10) {
      // standing side on and told to walk the other way: first face out of the picture
      P.wr(V.POSE, 0x13);
      P.wr(V.HEADING, M[V.CAMERA] ^ 2);
      return drawPose(M[V.POSE]);
    }
    const where = ahead(hl, de, dir, true);
    if (where === 'ends') {
      P.exits({ a: M[V.WALK_DIR] });
      if (M[V.DOOR] !== 1) {
        turnTo(M[V.WALK_DIR]);
        P.wr(V.POSE, 0x10);
        return drawPose(M[V.POSE]);
      }
    }
    // a step: turned the way he walks, and the stride begun two poses on from the last
    turnTo(M[V.WALK_DIR]);
    P.wr(V.POSE, (M[V.POSE_SAVED] + 2) & 255);
    return stepAndDraw();
  }
  const poseIn = (table, n, a) => { for (let i = 0; i < n; i++) if (M[table + i] === a) return true; return false; };
  // cpir's search: the byte after the first match, or the byte after the table when none
  const poseAfter = (table, n, a) => { for (let i = 0; i < n; i++) if (M[table + i] === a) return M[table + i + 1]; return M[table + n]; };
  // $678D: in mid stride (pose 4 or 11)
  function midStride(hl, de) {
    P.wr(V.POSE_SAVED, M[V.POSE]);
    const where = ahead(hl, de, M[V.FACING], false);
    if (where === 'ends') {
      P.exits({ a: M[V.FACING] });
      if (M[V.DOOR] === 1) return walkOn();
    } else if (M[V.WALK_DIR] === M[V.FACING]) return walkOn();
    // the stride ends: pose 15 or 17, then standing
    return setPose(M[V.POSE] === 4 ? 0x0F : 0x11);
  }
  // $6864: the thrust key
  function thrust(hl, de) {
    if (ahead(hl, de, M[V.FACING], true) === 'ends') {
      // no thrust past the end of the path: a walk instead
      P.wr(V.CTRL, M[V.CTRL] & ~0x10);
      return walk();
    }
    P.wr(V.TURNING, 1);
    const pose = M[V.POSE];
    if (pose === 7 || pose === 0x0E) return walkOn();
    P.wr(V.POSE, (M[V.POSE_SAVED] + 3) & 255);
    return walkOn();
  }
  // $68C3: a thrust in progress
  function turning(a) {
    a = (a - 1) & 255;
    if (a) { P.wr(V.TURNING, a); return still(); }
    a = poseAfter(0x658F, 14, M[V.POSE]);
    P.wr(V.POSE, a);
    if (a === 0x14) {
      P.wr(V.TURNING, 5);
      P.scroll_step({});
      P.draw_carried({});
      return drawPose(M[V.POSE]);
    }
    if (a === 4 || a === 0x0B) { P.draw_carried({}); return stepAndDraw(); }
    if (a === 0x10) P.wr(V.TURNING, 0);
    return stepAndDraw();
  }
  // $6812: going through a door
  function door(a) {
    if (a === 2) { P.wr(V.DOOR, 3); P.wr(V.WAIT, 5); return P.through_door({}); }
    if (a === 3) { P.wr(V.DOOR, 4); return stepAndDraw(); }
    if (a === 4) {
      const p = M[V.POSE];
      if (p === 4 || p === 0x0B) {
        P.wr(V.MASK_TIME, 2); P.wr(V.MASK, 3);
        P.wr(V.DOOR, 0);
        return P.hero_step({});
      }
      return nextPose(p);
    }
    const p = M[V.POSE];
    if (p === 1 || p === 8) { P.wr(V.DOOR, 2); P.wr(V.WAIT, 5); return drawPose(0); }
    return walkOn();
  }

  // reform_step ($690A): a is the re-forming's count
  const endThrust = () => {
    if (M[V.TURNING]) {
      P.wr(V.TURNING, 0);
      if (M[V.POSE] === 0x14) P.draw_carried({});
    }
  };
  function killed() {
    // $690E: everything carried dropped, a low note, and a pause before the new start
    P.wr(V.REFORM, 2);
    P.wr(V.WAIT, 0x3C);
    endThrust();
    while (M[V.CARRY_N]) P.drop_object({});
    P.rom_beeper({ de: 10, hl: 0xFA });
    return drawPose(0);
  }
  P.def(0x690A, 'reform_step', r => {
    let a = r.a;
    if (a === 1) return killed();
    if (a === 2) { P.wr(V.REFORM, 0); return P.new_game({}); }
    if (a < 0x14) {
      // stunned: only walking, picking up and dropping answer, for a count of passes
      a = (a + 1) & 255;
      if (a === 0x12) { P.wr(V.REFORM, 0); return afterReform(); }
      P.wr(V.REFORM, a);
      P.wr(V.MASK_TIME, 1); P.wr(V.MASK, 0xE3);
      return afterReform();
    }
    // knocked back: walked backwards a step a pass
    a = (a + 1) & 255;
    P.wr(V.REFORM, a);
    if (a < 0x18) {
      P.wr(V.MASK_TIME, 1); P.wr(V.MASK, (M[V.CAMERA] & 2) ? 1 : 2);
      return afterReform();
    }
    if (M[V.REFORM] === 0x18) {
      if (!M[V.CARRY_N]) return killed();
      endThrust();
      P.drop_object({});
    }
    if (M[V.REFORM] >= 0x1D && (M[V.POSE] === 6 || M[V.POSE] === 0x0D)) {
      P.wr(V.POSE, 0x10);
      P.wr(V.REFORM, 0);
    } else P.wr(V.POSE, poseAfter(0x659D, 0x1D, M[V.POSE]));
    P.wr(V.FACING, M[V.FACING] ^ 3);
    P.scroll_step({});
    P.wr(V.FACING, M[V.FACING] ^ 3);
    return drawPose(M[V.POSE]);
  });

  // run_creatures ($69F1): the list's records, each run by the routine its +3 names while its
  // +11 is set, or taken off the list. The next record is read again after each.
  P.def(0x69F1, 'run_creatures', () => {
    let ix = 0xDFC1;
    for (;;) {
      const hl = P.w(ix);
      if (!hl) return {};
      const keep = ix;
      ix = hl;
      if (!M[ix + 0x0B]) { P.free_creature({ ix, prev: keep }); ix = keep; continue; }
      P.count('creatures');
      const o = P.jump(P.w(ix + 3), { ix });
      ix = o && o.ix !== undefined ? o.ix : hl;
    }
  });
  // draw_creatures ($6A18)
  P.def(0x6A18, 'draw_creatures', () => {
    let ix = 0xDFC1;
    for (;;) {
      const hl = P.w(ix);
      if (!hl) return {};
      ix = hl;
      if (!M[ix + 0x0C]) continue;
      P.wr(ix + 0x0C, 0);
      const o = P.draw_creature({ ix });
      if (o && o.ix !== undefined) ix = o.ix;
    }
  });

  // ---- the speaking faces ------------------------------------------------------------------------
  // face_crown ($6A61) and face_ravens ($6A67): a face that, once the hero stands at depth 132 in
  // front of it, speaks; blinks and moves its mouth while it speaks; and gives its gift for the
  // thing it asks for. Its record: +5 the camera direction it was last drawn for, +6 a count to
  // the next blink, +7 the eyes' shape, +8 which face, +10 a count of passes, +13 its state (0
  // waiting, 1 greeting, 2 asking, 4 done), +16 to +18 the mouth's moves.
  function face(ix, which) {
    P.wr(ix + 8, which);
    if (!M[ix + 0x0D]) {
      if (!M[ix + 0x0A]) {
        P.wr(ix + 0x0A, 1);
        P.message({ text: which === 2 ? 0x6A85 : 0x6A92 });
      }
      if (P.w(V.Y) !== 0x84) return { ix };
      P.wr(ix + 0x0D, 1);
      P.wr(ix + 0x0A, 0x14);
      P.rom_beeper({ de: 5, hl: 0x154 });
      P.wr(ix + 5, 0xFF); P.wr(ix + 6, 0x30); P.wr(ix + 7, 0xE4);
      return { ix };
    }
    if (M[V.CAMERA] !== M[ix + 5]) {
      P.wr(ix + 5, M[V.CAMERA]);
      P.draw_block({ a: M[V.GROUND], b: 0, c: 0x68, hl: 0xE0 });
    }
    P.wr(ix + 6, M[ix + 6] - 1);
    if (!M[ix + 6]) {
      if (M[ix + 7] === 0xE4) { P.wr(ix + 7, 0xE1); P.wr(ix + 6, 2); }
      else { P.wr(ix + 7, 0xE4); P.wr(ix + 6, 0x30); }
    }
    P.draw_block({ a: 0, b: 0x10, c: 0x68, hl: M[ix + 7] });
    if (M[ix + 0x10]) {
      P.wr(ix + 0x11, M[ix + 0x11] - 1);
      if (!M[ix + 0x11]) {
        P.wr(ix + 0x11, 2);
        P.wr(ix + 0x12, M[ix + 0x12] + 1);
        if (M[ix + 0x12] === 0x0A) {
          P.wr(ix + 0x12, 0); P.wr(ix + 0x11, 2);
          P.wr(ix + 0x10, M[ix + 0x10] - 1);
        }
      }
    }
    P.draw_block({ a: 0, b: 0x28, c: 0x70, hl: M[0x6A37 + M[ix + 0x12]] });
    if (M[ix + 0x0D] === 1) {
      P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
      if (M[ix + 0x0A]) return { ix };
      let hl = 0x6A41, bc = 0x79;
      if (M[ix + 8] !== 2) { hl = 0x6A4D; bc = 0x7E; }
      if (!M[hl]) { faceSays(ix, 0x6B65); P.wr(ix + 0x0D, 4); return { ix }; }
      P.setw(0xE009, hl + 1);
      P.setw(V.ASKED, bc);
      P.wr(ix + 0x0D, 2);
      faceSays(ix, M[ix + 8] === 2 ? 0x6B95 : 0x6BB5);
      return { ix };
    }
    P.wr(ix + 0x0A, M[ix + 0x0A] - 1);
    if (!M[ix + 0x0A]) faceSays(ix, 0x6BDA);
    if (M[ix + 0x0D] !== 2) return { ix };
    const f = M[0xE008];
    if (f & 0x40) {
      P.wr(ix + 0x0D, 4);
      P.wr(P.w(0xE009) - 1, 0);
      faceSays(ix, 0x6C17);
      return { ix };
    }
    if (!(f & 0x80)) return { ix };
    P.wr(0xE008, f & 0x7F);
    faceSays(ix, 0x6BF1);
    return { ix };
  }
  P.def(0x6A61, 'face_crown', r => face(r.ix, 2));
  P.def(0x6A67, 'face_ravens', r => face(r.ix, 3));
  // face_says ($6C2F): the face's mouth set moving, its two lines cleared, and the text at hl
  // printed there
  function faceSays(ix, hl) {
    P.wr(ix + 0x0A, 0xC8);
    P.wr(ix + 0x10, 3); P.wr(ix + 0x11, 4); P.wr(ix + 0x12, 0);
    copy(V.ZEROS, 0x5AC0, 0x11);
    copy(V.ZEROS, 0x5AE0, 0x11);
    P.printInline(0x6C58);
    for (;;) {
      const a = M[hl]; hl = (hl + 1) & 0xFFFF;
      if (a === 0x5E) return hl;
      if (a === 0x2B) { for (const c of [0x16, 7, 0]) P.print_char({ a: c }); continue; }
      P.print_char({ a });
    }
  }
  P.faceSays = faceSays;

  // guard_near ($6C83): a creature that, while the hero is within 34 units of it, turns to face
  // the other way each pass and is drawn
  P.def(0x6C83, 'guard_near', r => {
    const ix = r.ix;
    if (M[V.CAMERA] & 1) {
      const d = P.abs_diff({ hl: P.w(V.X), de: P.w(ix + 5) }).hl;
      if (d < 0x22) {
        P.wr(ix + 0x0B, 0x54); P.wr(ix + 9, 8); P.wr(ix + 0x0C, 1);
        P.wr(ix + 0x0E, M[ix + 0x0E] ^ 0x80);
        if ((M[0x9187] ^ M[ix + 0x0E]) & 0x80) P.flip_shape({ hl: 0x54 });
        return P.draw_creature({ ix });
      }
      if (d === 0x22) return { ix };
    }
    P.wr(ix + 0x0B, 0);
    return { ix };
  });

  // seal_flash ($6CCC): the middle third's colour turned between two each pass, and "gu leir"
  P.def(0x6CCC, 'seal_flash', r => {
    const ix = r.ix;
    let a = M[ix + 0x13];
    if (!a) { P.wr(V.ASKED, a); a = 0x20; }
    a ^= 8;
    P.wr(ix + 0x13, a);
    for (let i = 0; i < 0x100; i++) P.wr(0x5900 + i, a);
    P.message({ text: 0x6CEB });
    return { ix };
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
