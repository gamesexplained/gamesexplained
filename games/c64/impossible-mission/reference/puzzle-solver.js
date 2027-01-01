/* puzzle-solver */
// The puzzle solver on How it works: works out how a puzzle piece was cut from the few squares of
// it a player has copied from the screen, and which pieces belong together. test_puzzle.js runs it
// on pieces the game's own code deals.
//
// A piece on the pocket computer is 48 x 21 dots, six character squares by three (the bottom row's
// squares are five dots high). A frame two dots wide at the sides and one at the top and bottom is
// on every piece, so 44 x 19 dots tell pieces apart. Under them:
// - the puzzle's picture is 18 squares, each one of 16 patterns ($26E3, make_puzzle_images $B0F3);
// - a piece shows the picture through two of 16 masks ($2763), each as it is or inverted
//   (build_piece $9C47), which is one of 480 areas;
// - the piece is then flipped upside down, left to right, both or neither.
// Two pieces cut with the same two masks, one of them turned over in one piece and not in the
// other, are the two parts of one half of a picture: twins. No two puzzles share a pair of masks
// (mask_pair_free $B1F0), so twins always belong together.
(function (root) {
  'use strict';
  const W = 48, H = 21, SIZE = W * H, SQUARES = 18;
  const inside = (x, y) => x > 1 && x < 46 && y > 0 && y < 20;
  const INSIDE = new Uint8Array(SIZE).map((_, i) => (inside(i % W, Math.floor(i / W)) ? 1 : 0));
  const squareOf = (i) => Math.floor(Math.floor(i / W) / 8) * 6 + Math.floor((i % W) / 8);
  // The dots of each square that tell pieces apart.
  const DOTS = Array.from({ length: SQUARES }, () => []);
  for (let i = 0; i < SIZE; i++) if (INSIDE[i]) DOTS[squareOf(i)].push(i);
  // flags: 1 left to right, 2 upside down (bits 2 and 3 of the game's own flags byte)
  const FLIPS = [0, 1, 2, 3].map((f) => Uint16Array.from({ length: SIZE }, (_, i) => {
    const x = i % W, y = Math.floor(i / W);
    return (f & 2 ? H - 1 - y : y) * W + (f & 1 ? W - 1 - x : x);
  }));
  const flip = (dots, f) => Uint8Array.from(FLIPS[f], (from) => dots[from]);

  // The dots of the 144 bytes a piece takes up, 18 characters of eight bytes in three rows of six.
  const unpack = (bytes) => Uint8Array.from({ length: SIZE }, (_, i) => {
    const y = Math.floor(i / W);
    return bytes[squareOf(i) * 8 + (y & 7)] >> (7 - (i & 7)) & 1;
  });

  // M: memory holding the patterns and masks at the game's addresses.
  function create(M) {
    const masks = Array.from({ length: 16 }, (_, m) => unpack(M.subarray(0x2763 + 144 * m, 0x2763 + 144 * m + 144)));
    const pattern = (p, i) => M[0x26E3 + 8 * p + (Math.floor(i / W) & 7)] >> (7 - (i & 7)) & 1;
    // PATTERNS[p][i]: dot i of a picture made of pattern p all over
    const PATTERNS = Array.from({ length: 16 }, (_, p) => Uint8Array.from({ length: SIZE }, (_, i) => pattern(p, i)));

    // An area: masks a < b, and whether each is inverted.
    const areas = [], areaIndex = {};
    const key = (a, i, b, j) => (a < b ? [a, i, b, j] : [b, j, a, i]).join();
    for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      areaIndex[key(a, i, b, j)] = areas.length;
      areas.push({ a, b, i, j, dots: Uint8Array.from({ length: SIZE }, (_, d) => INSIDE[d] & (masks[a][d] ^ i) & (masks[b][d] ^ j)) });
    }

    // What the player has copied: known[square] is true for a square whose dots are all given
    // (an empty square is one with no dots), and dots the picture as it is on the screen.
    // A way a piece can have been made is { area, flip, wrong }, wrong counting the copied dots
    // that disagree with it.
    function squareErrors(area, square, dots, seen, limit) {         // the best of the 16 patterns
      let best = limit;
      const cells = DOTS[square], shown = areas[area].dots;
      for (let p = 0; p < 16 && best; p++) {
        let n = 0;
        const P = PATTERNS[p];
        for (let k = 0; k < cells.length && n < best; k++) { const d = cells[k]; if (seen[d] && (P[d] & shown[d]) !== dots[d]) n++; }
        if (n < best) best = n;
      }
      return best;
    }
    const seenDots = (known) => Uint8Array.from({ length: SIZE }, (_, i) => INSIDE[i] & (known[squareOf(i)] ? 1 : 0));

    // Every way the piece can have been made that has the fewest wrong dots, and none if that is
    // more than allowed.
    function identify({ known, dots }, allowed = 2) {
      const seen = seenDots(known);
      let best = allowed, ways = [];
      for (let f = 0; f < 4; f++) {
        const u = flip(dots, f), s = flip(seen, f);
        for (let area = 0; area < areas.length; area++) {
          let wrong = 0;
          for (let q = 0; q < SQUARES && wrong <= best; q++) wrong += squareErrors(area, q, u, s, best + 1 - wrong);
          if (wrong > best) continue;
          if (wrong < best) { best = wrong; ways = []; }
          ways.push({ area, flip: f, wrong });
        }
      }
      return ways;
    }

    // The patterns each square of the picture can have, given pieces and how each was made, and the
    // number of dots that disagree.
    function picture(parts) {
      const sides = parts.map(({ piece, way }) => ({ u: flip(piece.dots, way.flip), s: flip(seenDots(piece.known), way.flip), shown: areas[way.area].dots }));
      let wrong = 0;
      const patterns = DOTS.map((cells) => {
        const n = PATTERNS.map((P) => {
          let e = 0;
          for (const { u, s, shown } of sides) for (const d of cells) if (s[d] && (P[d] & shown[d]) !== u[d]) e++;
          return e;
        });
        const least = Math.min(...n);
        wrong += least;
        return n.map((e, p) => (e === least ? p : -1)).filter((p) => p >= 0);
      });
      return { patterns, wrong };
    }
    // A piece drawn from an area and the patterns its squares can have, the right way up: 0 no dot,
    // 1 a dot, 2 inside the piece's outline, but not known.
    const draw = (area, patterns) => fill(patterns, areas[area].dots);
    function fill(patterns, shown = INSIDE) {
      const out = new Uint8Array(SIZE);
      DOTS.forEach((cells, q) => {
        for (const d of cells) if (shown[d]) {
          const v = patterns[q].map((p) => PATTERNS[p][d]);
          out[d] = v.every((x) => x === v[0]) ? v[0] : 2;
        }
      });
      return out;
    }
    // The piece as made in a given way, as it lies on the screen, and the copied dots that disagree.
    function redraw(piece, way) {
      const { patterns } = picture([{ piece, way }]), full = flip(draw(way.area, patterns), way.flip), seen = seenDots(piece.known);
      const wrong = [];
      for (let d = 0; d < SIZE; d++) if (seen[d]) { if (full[d] === 2) full[d] = piece.dots[d]; else if (full[d] !== piece.dots[d]) wrong.push(d); }
      return { dots: full, wrong };
    }

    // The two areas a piece's twin can have.
    const twinAreas = (area) => { const { a, b, i, j } = areas[area]; return [areaIndex[key(a, i, b, j ^ 1)], areaIndex[key(a, i ^ 1, b, j)]]; };
    const twinPictures = (piece, way) => { const { patterns } = picture([{ piece, way }]); return twinAreas(way.area).map((area) => ({ area, dots: draw(area, patterns) })); };

    // The mask a twin pair has the same way round: the other half of the picture lies on its other
    // side. -1 when the two are not twins.
    function sharedSide(x, y) {
      const p = areas[x], q = areas[y];
      if (p.a !== q.a || p.b !== q.b || (p.i !== q.i) === (p.j !== q.j)) return -1;
      return p.i === q.i ? p.a * 2 + p.i : p.b * 2 + p.j;
    }
    const hasSide = (area, side) => { const { a, b, i, j } = areas[area]; return a * 2 + i === side || b * 2 + j === side; };
    // The parts agree with each other when putting them together makes no more dots wrong.
    const agree = (parts) => picture(parts).wrong === parts.reduce((n, { way }) => n + way.wrong, 0);

    // pieces: [{ known, dots, ways }]. Gives the twins found, the sets of four (flips: every flip
    // of each piece that fits, the one in ways first), each sure when no
    // other answer claims one of its pieces, and for each twin pair without its other half the single
    // pieces that can lie in it.
    function match(pieces) {
      const twins = [], sets = [];
      pieces.forEach((p, m) => pieces.forEach((q, n) => {
        if (n <= m) return;
        const options = [];
        for (const v of p.ways) for (const w of q.ways) {
          const side = sharedSide(v.area, w.area);
          if (side >= 0 && agree([{ piece: p, way: v }, { piece: q, way: w }])) options.push({ side, ways: [v, w] });
        }
        if (options.length) twins.push({ pieces: [m, n], options });
      }));
      twins.forEach((s, k) => twins.slice(k + 1).forEach((t) => {
        if (s.pieces.some((m) => t.pieces.includes(m))) return;
        const four = [...s.pieces, ...t.pieces];
        if (sets.some((x) => x.pieces.every((m) => four.includes(m)))) return;
        let set = null;
        for (const v of s.options) for (const w of t.options) {
          const ways = [...v.ways, ...w.ways];
          if (v.side === (w.side ^ 1) && agree(four.map((m, i) => ({ piece: pieces[m], way: ways[i] })))) {
            if (!set) sets.push(set = { pieces: four, ways, flips: four.map(() => []) });
            ways.forEach((way, i) => { if (!set.flips[i].includes(way.flip)) set.flips[i].push(way.flip); });
          }
        }
      }));
      // Two answers that claim one piece cannot both be right: neither is sure.
      for (const list of [twins, sets]) for (const x of list) x.sure = !list.some((y) => y !== x && y.pieces.some((m) => x.pieces.includes(m)));
      const done = new Set(sets.flatMap((s) => s.pieces));
      const halves = twins.filter((t) => !t.pieces.some((m) => done.has(m))).map((t) => ({
        ...t,
        others: pieces.map((_, m) => m).filter((m) => !done.has(m) && !t.pieces.includes(m) && t.options.some((o) => pieces[m].ways.some((way) =>
          hasSide(way.area, o.side ^ 1) && agree([...t.pieces.map((n, i) => ({ piece: pieces[n], way: o.ways[i] })), { piece: pieces[m], way }]))))
      }));
      return { twins, sets, halves };
    }
    // The part of the picture that a twin pair leaves to the other two pieces.
    const otherHalf = (side) => Uint8Array.from({ length: SIZE }, (_, d) => (INSIDE[d] && !(masks[side >> 1][d] ^ (side & 1)) ? 2 : 0));

    // A new game's 36 pieces, dealt as make_puzzle_images ($B0F3) and make_pieces ($B180) deal
    // them. random gives a byte. Each is { puzzle, dots, flip }, dots as it lies on the screen.
    function deal(random) {
      const pictures = [];
      for (let k = 0; k < 9; k++) {
        const p = Array.from({ length: SQUARES }, () => random() & 15);
        pictures.push(Uint8Array.from({ length: SIZE }, (_, d) => PATTERNS[p[squareOf(d)]][d]));
      }
      const first = Array.from({ length: 16 }, (_, m) => m);
      for (let n = 0; n < 64; n++) {
        let m = random() & 15;
        if (m < 3) m += 3;
        [first[m], first[2]] = [first[2], first[m]];
      }
      const used = new Set(), pieces = [];
      for (let k = 8; k >= 0; k--) {
        const a = first[k], flips = [], second = [];
        for (let n = 3; n >= 0; n--) flips[n] = random() >> 2 & 3;
        for (let half = 0; half < 2; half++) {
          let b;
          do b = random() & 15; while (b === a);
          while (b === a || used.has(key(a, 0, b, 0))) b = b + 1 & 15;
          used.add(key(a, 0, b, 0));
          second[half] = b;
        }
        for (let n = 0; n < 4; n++) {
          const area = areas[areaIndex[key(a, n >> 1, second[n >> 1], n & 1)]].dots;
          const dots = Uint8Array.from({ length: SIZE }, (_, d) => (INSIDE[d] ? pictures[k][d] & area[d] : frameDot(d)));
          pieces[4 * k + n] = { puzzle: k, dots: flip(dots, flips[n]), flip: flips[n] };
        }
      }
      return pieces;
    }

    return { identify, redraw, picture, fill, twinPictures, match, otherHalf, deal, areas };
  }
  const frameDot = (i) => (INSIDE[i] ? 0 : 1);
  root.MissionPuzzle = { create, unpack, flip, W, H, SIZE, SQUARES, DOTS, INSIDE, squareOf, frameDot };
})(typeof window === 'undefined' ? globalThis : window);
