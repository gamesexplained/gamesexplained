// The Play tab's computer player. In Game A it reads the flag due from the game's own cells, where
// get_flag finds it (the row and column from the position count_tens, count_units, the pair of bits
// from the tens digit, and column_table's shuffle past 60); in Game B it presses the lit box. It only
// presses while the game waits for a button (time bars showing, no button held, in Game A no pause to
// come), holds the button until the game takes it (mode bit 1) or PRESS cycles pass, and lets go.
//   const ai = FlagmanAuto();  ai.step(P) -> the button bits to hold now (P: the port, read only)
//   ai.flagAt(M, p) -> the index 0-3 of the flag at position p
function FlagmanAuto() {
  const HZ = 16384, PRESS = Math.round(0.4 * HZ), GAP = Math.round(0.05 * HZ);
  const COLS = [4, 1, 7, 9, 2, 6, 3, 8, 0, 5];
  function flagAt(M, p) {
    const t = Math.floor(p / 10) % 10, u = p % 10;
    const row = t < 6 ? 1 + (t >> 1) : (t < 8 ? 1 : 2), col = t < 6 ? u : COLS[u];
    const c = M[row * 16 + col]; return (t & 1) ? c & 3 : c >> 2 & 3;
  }
  function due(M) {
    if (M[0x3b] === 0 || M[0x3b] > 5 || (M[0x1b] & 2)) return 0;      // no bars, or a button still held
    if (!(M[0x1b] & 1)) return (M[0x1b] & 4) ? 0 : 1 << flagAt(M, M[0x2a] * 10 + M[0x2b]);
    return [1, 2, 4, 8].includes(M[3]) ? M[3] : 0;
  }
  let key = 0, until = 0, wait = 0;
  return {
    flagAt,
    step(P) {
      const M = P.M;
      if (key) { if ((M[0x1b] & 2) || P.T >= until) { key = 0; wait = P.T + GAP; } return key; }
      if (P.T < wait || (M[0x1b] & 2)) return 0;
      const k = due(M); if (k) { key = k; until = P.T + PRESS; }
      return key;
    },
    reset() { key = 0; until = 0; wait = 0; },
  };
}
if (typeof module !== 'undefined') module.exports = { FlagmanAuto };
