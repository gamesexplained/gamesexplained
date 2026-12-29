// The demonstration of Controls, a scene for page/view.js: two heroes who do what the sticks and the
// keys held down on the page tell them. ../../test_stages.js plays it in node.
(function (root) {
'use strict';
const N = root.GauntletNames, S = root.GauntletScenes = root.GauntletScenes || {};
S.controls = {
  title: 'Two heroes who follow the sticks and keys held down below', heroes: [0, 1], players: 2, steer: null, panel: [0, 1], keys: false,
  map: ['################', '#..............#', '#..............#', '#...@......&...#', '#..............#', '#..............#', '################'],
  held: { joy1: 0, joy2: 0, keys: [] },            // the page's: the sticks' bits, and the names of keys (runtime.js)
  begin(st) { for (const p of [0, 1]) st.potions(p, 5); },
  setup(st) { st.used = [0, 0]; st.wrap('magic_use', (was, [p]) => { const n = st.M[N.potions_held + p]; was(p); if (st.M[N.potions_held + p] < n) { st.used[p]++; st.flash = p; } }); },
  tick(st, v) {
    st.stick(0, this.held.joy1); st.stick(1, this.held.joy2); st.keys = this.held.keys;
    if (st.flash !== undefined) { const h = st.hero(st.flash); v.pop(h.x, h.y, 'potion', '#75cec8'); st.flash = undefined; }
    for (const p of [0, 1]) { if (!st.M[N.potions_held + p]) st.potions(p, 5); if (st.health(p) < 200) st.setHealth(p, 2000); }
    // from the far wall a hero starts again on the other side, so that a held stick goes on showing
    for (const p of [0, 1]) { const h = st.hero(p), way = p ? this.held.joy2 : this.held.joy1; st.stuck = st.stuck || [0, 0]; st.last = st.last || []; const at = h.x + ',' + h.y; st.stuck[p] = way & 15 && !(way & 16) && st.last[p] === at ? st.stuck[p] + 1 : 0; st.last[p] = at; if (st.stuck[p] > 60) { st.stuck[p] = 0; st.place(p, p ? 11 : 4, 3); } }
  },
};
})(typeof window !== 'undefined' ? window : globalThis);
