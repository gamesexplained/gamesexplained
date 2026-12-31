// The standings board: its times, made up after the race (make_leading_time to sort_players_in), and
// its picture, from standings_screen and lettering. Needs Pit2.
globalThis.Board = {
  W: 248, H: 136,
  // the eight computer drivers' times in seconds, best first: [name number, seconds].
  // rnd() gives 0 to 31. laps 0, 1 or 2 for three, six or nine; level 0 Rookie, 1 Semi-Pro, 2 Pro
  rivals(m, track, laps, level, rnd, shuffle) {
    const order = shuffle([0, 1, 2, 3, 4, 5, 6, 7]);
    let t = m[0x9D3F + track * 2] * 60 + m[0x9D40 + track * 2] - 38 * (2 - level) + rnd();
    return order.map((n, i) => { if (i) t += rnd(); return [n, t * (laps + 1)]; });
  },
  points: (m, place) => m[0xA14B + place],
  name(m, n) { return Array.from(m.slice(0x9C97 + n * 16, 0x9CA7 + n * 16), (c) => c ? String.fromCharCode(64 + c) : ' ').join('').trim(); },
  // rows: [{ name, time (seconds), points, player }]
  draw(m, out, rows, current) {
    const s = m.slice(0xA200, 0xA200 + 1000), col = new Uint8Array(1000).fill(7), put = (r, c, t, k) => { for (let i = 0; i < t.length; i++) { const x = t.charCodeAt(i); s[r * 40 + c + i] = x > 64 ? x - 64 : x === 58 ? 0x2E : x === 32 ? 0 : x - 1; if (k) col[r * 40 + c + i] = k; } };
    for (let c = 0; c < 40; c++) if (s[7 * 40 + c] === 0x49) col[7 * 40 + c] = 1;
    if (current) for (let i = 0; i < 19; i++) s[7 * 40 + 10 + i] = m[0xA155 + i];
    rows.forEach((q, i) => {
      const r = 11 + i, k = q.player ? 4 : 7, t = String(Math.floor(q.time / 60)).padStart(2) + ':' + String(Math.floor(q.time % 60)).padStart(2, '0');
      col.fill(k, r * 40 + 5, r * 40 + 34); put(r, 8, q.name.padEnd(16)); put(r, 26, t); put(r, 32, String(Math.min(99, q.points)).padStart(2));
    });
    out.data32.fill(Pit2.RGB[0]);
    for (let r = 6; r < 22; r++) for (let c = 5; c < 34; c++) for (let y = 0; y < 8; y++) {
      const b = m[0xA600 + s[r * 40 + c] * 8 + y];
      for (let x = 0; x < 8; x++) if (b >> (7 - x) & 1) out.data32[((r - 6) * 8 + y + 4) * out.width + (c - 5) * 8 + x + 8] = Pit2.RGB[col[r * 40 + c]];
    }
  },
};
