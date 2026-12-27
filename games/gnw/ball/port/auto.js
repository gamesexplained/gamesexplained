// The Play tab's computer player. It looks ahead on copies of the port (BallPort): from the moment
// it is asked, it tries no press, and one or two presses of left or of right, runs each copy 2 s on,
// and keeps the plan that drops no ball and scores most, the fewest presses winning a tie.
// BallAuto() returns decide(P), which gives the plan as a list of keys ('l' or 'r') for the caller
// to press, each held for PRESS cycles and let go for GAP.
function BallAuto() {
  const PRESS = 660, GAP = 500, HZ = 16384;
  const PLANS = [[], ['l'], ['r'], ['l', 'l'], ['r', 'r']];
  const SCORE = M => [4, 5, 6, 7].reduce((s, c) => s * 10 + (M[c] > 9 ? 0 : M[c]), 0);
  // a ball in a CRUSH place: 0, or one past its right hand
  const FELL = M => M[0x10] === 0 || M[0x10] === 9 || M[0x11] === 0 || M[0x11] === 11 || M[0x12] === 0 || M[0x12] === 13;
  function decide(P) {
    if (FELL(P.M)) return [];
    const s0 = P.save(); let best = null;
    for (const plan of PLANS) {
      let left = 1, right = 1;
      const c = BallPort({ alpha: () => right, beta: () => left });
      c.load(s0);
      for (const k of plan) { if (k === 'l') left = 0; else right = 0; c.runFor(PRESS); left = 1; right = 1; c.runFor(GAP); }
      const end = c.T + 2 * HZ; let v = null;
      while (c.T < end) { c.runFor(300); if (FELL(c.M)) { v = -100000 + SCORE(c.M) - (end - c.T) / HZ; break; } }
      if (v === null) v = SCORE(c.M);
      v -= plan.length * 0.01;
      if (!best || v > best.v) best = { v, plan };
    }
    return best.plan.slice();
  }
  decide.PRESS = PRESS; decide.GAP = GAP; decide.FELL = FELL; decide.SCORE = SCORE;
  return decide;
}
if (typeof module !== 'undefined') module.exports = { BallAuto };
