// The demonstration of Graphics, a scene for page/view.js: a busy room whose picture the reader takes
// apart. ../../test_stages.js opens it in node.
(function (root) {
'use strict';
const N = root.GauntletNames, S = root.GauntletScenes = root.GauntletScenes || {};
const LAP = [[2, 2], [14, 2], [14, 7], [2, 7]];
S.layers = {
  title: 'A room with every kind of monster, a hero and moving treasure', heroes: [0, 1], look: { sprites: true }, blocks: false,
  map: ['################', '#..............#', '#.@............#', '#...####..T....#', '#...#g.....$...#', '#...#.d..s.##..#', '#...####.......#', '#..............#', '#..l......$..t.#', '################'].map(r => r.padEnd(16, '#')),
  legend: { g: [0, 1], d: [2, 1], s: [4, 1], l: [3, 1] },
  controls(v) {
    const flip = (label, on, f) => v.button(label, b => { const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(now)); f(now); v.draw(); }, on);
    flip('Sprites', true, on => { this.look.sprites = on; });
    flip('Font changes', true, on => { this.look.font = on ? 0 : 2; });
    flip('Show what blocks', false, on => { this.blocks = on; });
  },
  begin(st) { this.leg = 1; st.setHealth(0, 2000); },
  tick(st, v) {
    if (!v.touched) {                              // the hero walks round the room, and shoots now and then
      const [x, y] = LAP[this.leg], h = st.hero(0);
      if (Math.abs(h.x - x) < 0.5 && Math.abs(h.y - y) < 0.5) this.leg = (this.leg + 1) & 3;
      const at = h.x + ',' + h.y;                  // something in the way is shot at, the way he was going
      st.stood = at === st.at ? (st.stood || 0) + 1 : 0; st.at = at;
      if (!(st.shoot > 0) && (st.stood > 24 || st.frames % 180 === 0)) { st.shoot = 30; st.stood = -30; st.way = st.held ? st.held[0] & 15 : 0; }
      st.stick(0, --st.shoot > 0 ? 16 | st.way : 0); st.walk(0, x, y);
    } else if (!this.mine) { this.mine = true; st.stick(0, 0); }
    if (st.health(0) < 1000) st.setHealth(0, 2000);
    if (st.frames % 300 === 299 && st.count() < 5) { st.add(1, 1, 8, 7); st.add(0, 1, 7, 1); }
    const f = st.M[N.font_select];
    v.say(this.look.font ? 'The font is held still: the monsters slide about in one pose.' : 'Font on show: <b class="gs-byte">' + ({ 2: 'first', 4: 'second', 6: 'third' }[f] || 'first') + '</b>');
  },
  draw(ctx, st, v, T) {
    if (!this.blocks) return;
    ctx.fillStyle = 'rgba(255,80,60,.42)'; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
    for (let r = 0; r < 20; r++) for (let c = 0; c < 32; c++) {
      if (st.M[0x3000 + 64 * r + c]) ctx.fillRect(c * T / 2, r * T / 2, T / 2, T / 2);
      ctx.strokeRect(c * T / 2, r * T / 2, T / 2, T / 2);
    }
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
