// The figures' animations, read from their scripts, for the Graphics tab. A script is a list of
// records (port/src/g-figures.js, figure_step): a pose (a byte below $50, with a speed byte before
// it when its bit 7 is set) names an entry of the figure's frame table and holds it for a number of
// steps, step_waits[b >> 6] of the byte after it (9, 3, 6 or 7: a step a pass of the main loop);
// a command ($50-$7D) does the rest. SWCast.runs(M, t) walks every script figure type t can reach
// (its first script, its action table's, and whatever they jump, branch, call, go to or pick from a
// table: a call_table's four scripts, a controls_table's 32) and gives
// its runs of poses: the poses one after another, with the commands between them that do not end
// the run (a sound, a message, a stroke), until a command that leaves the run.
//   SWCast.runs(M, t): [{ at, frames (the frame table's address), steps: [{ pose, frame, wait, dh,
//     at }], loop }] - frame is the frame number the pose stands for in that table (frame_build);
//     loop when the run ends with a branch or repeat back into itself; dh the height change, signed;
//     h21 on a pose that a height_21 command comes before (the height is 21 when the pose starts)
//   SWCast.line(M, at, frames, max): the poses one script plays from at, in the order it plays
//     them: a gosub's poses where it calls them, a branch, goto or repeat followed once (a repeat as
//     many times as its count), a frames command changing the table, a face command turning the
//     figure (flip on the steps after it: 0 faces right, 1 left); it stops at a return, an
//     event_done, a controls_jump or a remove, at a call it cannot follow, or after max poses.
//     [{ pose, frame, wait, dh, flip, at, h21 }]
//   SWCast.shown(M): [set 0, set 1] - Sets of the frames some figure's script can show
//   SWCast.ARGS: each command's count of bytes after it
(function (root) {
'use strict';
const ARGS = {
  0x50: 2, 0x51: 1, 0x52: 4, 0x53: 4, 0x54: 2, 0x55: 0, 0x56: 0, 0x57: 4, 0x58: 2, 0x59: 0, 0x5A: 1, 0x5B: 1, 0x5C: 7,
  0x5D: 1, 0x5E: 2, 0x5F: 1, 0x60: 1, 0x61: 1, 0x62: 3, 0x63: 1, 0x64: 1, 0x65: 3, 0x66: 0, 0x67: 2, 0x68: 2, 0x69: 3,
  0x6A: 2, 0x6B: 0, 0x6C: 1, 0x6D: 1, 0x6E: 1, 0x6F: 1, 0x70: 3, 0x71: 1, 0x72: 2, 0x73: 1, 0x74: 3, 0x75: 0, 0x76: 0,
  0x77: 1, 0x78: 1, 0x79: 0, 0x7A: 0, 0x7B: 2, 0x7C: 0, 0x7D: 1 };
// the commands after which the script does not go on to the next record: goto, branch, call_table,
// return, event_done, controls_jump, remove
const END = new Set([0x50, 0x51, 0x52, 0x55, 0x56, 0x59, 0x66]);
const s8 = v => (v & 0x80 ? v - 256 : v);
// the frame tables a routine can leave set when it returns: every frames command on its way to a
// return, through its own branches, gotos and gosubs
function exits(M, at, depth = 0) {
  const w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  const out = new Set(), todo = [at], seen = new Set();
  while (todo.length && depth < 4) {
    let a = todo.pop();
    while (!seen.has(a)) {
      seen.add(a);
      let b = M[a], p = a + 1;
      if (b & 0x80) { b &= 0x7F; p++; }
      if (b < 0x50) { a = p + 1; continue; }
      if (b > 0x7D) break;
      const next = p + ARGS[b];
      if (b === 0x67) out.add(w(p));
      if (b === 0x54) for (const t2 of exits(M, w(p), depth + 1)) out.add(t2);
      if (b === 0x50) { a = w(p); continue; }
      if (b === 0x51) { a = (p + s8(M[p])) & 0xFFFF; continue; }
      if (b === 0x58) todo.push((p + 1 + s8(M[p + 1])) & 0xFFFF);
      if ([0x62, 0x65, 0x70, 0x74].includes(b)) todo.push(w(p + 1));
      if (b === 0x7B) todo.push((p + 1 + s8(M[p + 1])) & 0xFFFF);
      if (END.has(b)) break;
      a = next;
    }
  }
  return out;
}
function runs(M, t) {
  const N = root.SWNames;
  const w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  const waits = [0, 1, 2, 3].map(k => M[N.step_waits + k]);
  const table = M[N.type_frames_low + t] | M[N.type_frames_high + t] << 8;
  const acts = M[N.type_actions_low + t] | M[N.type_actions_high + t] << 8;
  const todo = [[M[N.type_script_low + t] | M[N.type_script_high + t] << 8, table]];
  for (let e = 0; e < 18; e++) { const v = w(acts + 2 * e); if (v) todo.push([v, table]); }
  const seen = new Set(), out = [];
  const inScripts = a => a >= 0x674E && a <= 0x78E4;
  while (todo.length) {
    let [a, ft] = todo.shift();
    if (!inScripts(a) || seen.has(a + ':' + ft)) continue;
    let run = null, h21 = false;
    const endRun = (loopTo) => {
      if (run && run.steps.length) {
        if (loopTo !== undefined && run.steps.some(s => s.at === loopTo)) run.loop = true;
        if (!out.some(r => r.at === run.at && r.frames === run.frames)) out.push(run);
      }
      run = null;
    };
    for (;;) {
      if (!inScripts(a)) { endRun(); break; }
      if (seen.has(a + ':' + ft) && !run) break;
      if (seen.has(a + ':' + ft)) { endRun(a); break; }
      seen.add(a + ':' + ft);
      let b = M[a], p = a + 1;
      if (b & 0x80) { b &= 0x7F; p++; }
      if (b > 0x7D) { endRun(); break; }
      if (b < 0x50) {
        const d = M[p];
        if (!run) run = { at: a, frames: ft, steps: [], loop: false };
        run.steps.push({ pose: b, frame: M[(ft + b) & 0xFFFF], wait: waits[d >> 6], dh: d & 0x20 ? -(d & 0x1F) : d & 0x1F, at: a, h21 });
        h21 = false;
        a = p + 1;
        continue;
      }
      const next = p + ARGS[b];
      if (b === 0x6B) h21 = true;
      switch (b) {
        case 0x50: todo.push([w(p), ft]); break;                                 // goto
        case 0x54: {                                                             // gosub
          todo.push([w(p), ft]);
          // a frames command in the routine changes the table for the rest of the script too
          for (const t2 of exits(M, w(p))) if (t2 !== ft) todo.push([next, t2]);
          break;
        }
        case 0x51: { const to = (p + s8(M[p])) & 0xFFFF; endRun(to); todo.push([to, ft]); break; }   // branch: from its byte
        case 0x53: case 0x57: todo.push([w(p + 2), ft]); break;                  // call_test, watch
        case 0x58: { const to = (p + 1 + s8(M[p + 1])) & 0xFFFF; endRun(to); todo.push([to, ft]); break; }   // repeat
        case 0x62: case 0x65: case 0x70: case 0x74: todo.push([w(p + 1), ft]); break;   // the ifs
        case 0x5C: todo.push([w(p + 3), ft], [w(p + 5), ft]); break;             // strike: missed, hit
        case 0x69: todo.push([w(p + 1), ft]); break;                             // hurt: dead
        case 0x7B: todo.push([(p + 1 + s8(M[p + 1])) & 0xFFFF, ft]); break;      // if_controls
        case 0x52: for (let e = 0; e < 4; e++) todo.push([w(w(p + 2) + 2 * e), ft]); break;   // call_table: its routines (distance_band, stage_get) give 0 to 3
        case 0x68: for (let e = 0; e < 32; e++) todo.push([w(w(p) + 2 * e), ft]); break;     // controls_table: a script for each of 32 stick positions
        case 0x67: endRun(); ft = w(p); break;                                   // frames: a new table
        default: break;
      }
      if (END.has(b)) { endRun(); break; }
      if (b === 0x54) endRun();
      a = next;
    }
  }
  return out;
}
function line(M, at, frames, max) {
  const N = root.SWNames;
  const w = a => M[a & 0xFFFF] | M[(a + 1) & 0xFFFF] << 8;
  const waits = [0, 1, 2, 3].map(k => M[N.step_waits + k]);
  const steps = [], stack = [], reps = new Map();
  let a = at, ft = frames, flip = 0, guard = 0, h21 = false;
  while (steps.length < (max || 400) && guard++ < 2000) {
    let b = M[a], p = a + 1;
    if (b & 0x80) { b &= 0x7F; p++; }
    if (b < 0x50) {
      const d = M[p];
      steps.push({ pose: b, frame: M[(ft + b) & 0xFFFF], wait: waits[d >> 6], dh: d & 0x20 ? -(d & 0x1F) : d & 0x1F, flip, at: a, h21 });
      h21 = false;
      a = p + 1;
      continue;
    }
    if (b > 0x7D) break;
    const next = p + ARGS[b];
    if (b === 0x50) { a = w(p); continue; }
    if (b === 0x51) { a = (p + s8(M[p])) & 0xFFFF; continue; }
    if (b === 0x54) { stack.push(next); a = w(p); continue; }
    if (b === 0x55) { if (!stack.length) break; a = stack.pop(); continue; }
    if (b === 0x58) {
      const left = reps.has(a) ? reps.get(a) : M[p];
      if (left > 1) { reps.set(a, left - 1); a = (p + 1 + s8(M[p + 1])) & 0xFFFF; continue; }
      reps.delete(a); a = next; continue;
    }
    if (b === 0x67) ft = w(p);
    if (b === 0x6B) h21 = true;
    if (b === 0x5A && M[p] < 0x80) flip = M[p] & 1;
    if (END.has(b)) break;
    a = next;
  }
  return steps;
}
// every frame some figure's script can show, by piece set: each kind's runs (runs() follows the
// frame tables its scripts choose), and Usagi's two control tables' scripts ($6A67 at peace, $6AA7
// fighting) read with both his frame tables ($6AE7 sword away, $6B03 drawn)
function shown(M) {
  const N = root.SWNames, seen = [new Set(), new Set()];
  for (let t = 0; t < 44; t++) for (const r of runs(M, t)) for (const s of r.steps) seen[M[N.type_piece_set + t]].add(s.frame);
  for (const T of [0x6A67, 0x6AA7]) for (let i = 0; i < 32; i++) {
    const at = M[T + 2 * i] | M[T + 2 * i + 1] << 8;
    for (const ft of [0x6AE7, 0x6B03]) for (const s of line(M, at, ft, 200)) seen[0].add(s.frame);
  }
  return seen;
}
root.SWCast = { runs, line, shown, ARGS };
})(typeof window !== 'undefined' ? window : globalThis);
