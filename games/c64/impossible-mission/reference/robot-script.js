/* robot-script */
// The robots' script language (robots_run $8ECC, robot_step $8EFE) in words, for How it works, and
// what each of the 32 behaviours a game can deal (tbl_robot_starts $2212) amounts to.
//   RobotScript.lines(M, start)  the lines a robot that starts at `start` can reach, in the order
//                                they lie in memory: { pcs, text, to }. pcs are the offsets into the
//                                table at $2112 that the line covers, to the line it can go to
//   RobotScript.NAMES[n]         behaviour n of the 32
globalThis.RobotScript = (function () {
  'use strict';
  const T = 0x2112, SPEED = ['Stand still from now on', 'Move at half a pixel a frame', 'Move at one pixel a frame', 'Move at two pixels a frame'];
  const jump = (c) => (c & 0xC0) === 0xC0, test = (c) => (c & 0xF8) === 0x98;
  const target = (o, c) => o + 1 + ((c & 0x3F) | (c & 0x20 ? 0xC0 : 0)) & 0xFF;
  // A test skips the next command when it holds, so the jump after it is taken when it does not.
  const WHEN = { 0: 'If the way is still clear', 1: 'If it has come to an edge', 2: 'If it cannot see him', 3: 'If it sees him' };
  const when = (c) => (c & 4 ? 'Half the time' : WHEN[c & 2 ? (c & 1 ? 3 : 2) : (c & 1 ? 0 : 1)]);
  function say(c) {
    const n = c & 0x1F;
    if (!(c & 0x80)) return c & 0x40 ? (c & 0x20 ? 'Turn to face right' : 'Turn to face left') : `Walk ${c & 0x20 ? 'left' : 'right'} for ${n + 1} frames`;
    if (c & 0x20) return `Wait ${((n + 1) * 4 / 50).toFixed(1)} seconds`;
    if (!(c & 0x10)) return `Turn to him and walk his way for ${n + 1} frame${n ? 's' : ''}`;
    if (c & 4) return 'Fire';
    return SPEED[c & 3];
  }
  function lines(M, start) {
    const seen = new Set(), todo = [start];
    while (todo.length) {
      const o = todo.pop() & 0xFF;
      if (seen.has(o)) continue;
      seen.add(o);
      const c = M[T + o];
      if (jump(c)) { todo.push(target(o, c)); continue; }
      todo.push(o + 1);
      if (test(c)) todo.push(o + 2);
    }
    const all = [], order = [...seen].sort((a, b) => a - b);
    for (let i = 0; i < order.length; i++) {
      const o = order[i], c = M[T + o];
      if (test(c)) { all.push({ pcs: [o, o + 1], when: when(c), to: target(o + 1, M[T + o + 1]) }); i++; } else if (jump(c)) all.push({ pcs: [o], when: '', to: target(o, c) });
      else all.push({ pcs: [o], text: say(c) });
    }
    const at = (o) => { for (let n = 0; n < 9; n++) { const i = all.findIndex((l) => l.pcs[0] === o); if (i >= 0 && all[i].when === '' ) { o = all[i].to; continue; } return i; } return -1; };
    const shown = all.filter((l) => l.when !== '');
    for (const l of shown) if (l.when) l.toLine = shown.indexOf(all[at(l.to)]) + 1;
    // a line followed by a plain jump goes on somewhere else
    all.forEach((l, i) => { if (l.when === '' && i) { const k = all[i - 1]; k.pcs.push(l.pcs[0]); k.then = shown.indexOf(all[at(l.to)]) + 1; } });
    for (const l of shown) l.text = (l.when ? `${l.when}, go to line ${l.toLine}` : l.text) + (l.then ? (l.when ? `; if not, go to line ${l.then}` : `, then go to line ${l.then}`) : '');
    return shown;
  }
  const NAMES = [
    'Follows him to the edge of its floor, then fires', 'Follows him to an edge, waits a moment, then fires', 'Stands still, turning and firing both ways', 'Stands still and fires every second or so',
    'Stands still and fires, with a longer pause', 'Follows him at a walk and never fires', 'Patrols in short steps and fires when it sees him', 'Patrols slowly, firing as it goes', 'Patrols, firing as it goes', 'Patrols at top speed, firing as it goes',
    'Patrols, looks behind it, and fires when it sees him', 'Patrols at top speed and fires at each end', 'Patrols and fires at each end', 'Patrols slowly and fires at each end', 'Fires one way, then turns once and fires the other way', 'Patrols, looks behind it, and fires when it sees him',
    'Stands still and watches him', 'Follows him slowly and never fires', 'Patrols at top speed, and chases him when it sees him', 'Patrols, and chases him when it sees him', 'Patrols slowly, and chases him when it sees him',
    'Patrols at top speed', 'Patrols', 'Patrols slowly', 'Paces a fixed distance, slowly', 'Lies in wait at the right, rushes him, then walks back',
    'Walks right slowly and left faster', 'Walks right slowly and left at top speed', 'Patrols, looks behind it, and charges when it sees him', 'Waits until it sees him, then patrols at a speed picked by chance', 'Follows him slowly and never fires', 'Follows him slowly and never fires'];
  return { lines, NAMES };
})();
