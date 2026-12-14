// One frame drawn again from the game's state: the screen cleared, then the port's routines draw what
// the game would show for the state in memory, in the order a new room is drawn: the panel (its
// colours, the labels, the scores and the lives, as $995A and $B7CD draw them), the room's jungle
// graphics ($BBF7) on fresh colours ($BB7C), every object in Sabre Man's room ($BBBB) coloured as its
// handler colours it ($BB24), and Sabre Man ($9702). The How it works page steps through it, and
// work/scripts/frame-test.js holds it to the emulator's picture.
//   SWRebuild(P, upto)   draws steps 1 to upto (0 only clears); returns what each step drew:
//                        [{ step, what, n }]
(function (root) {
'use strict';
root.SWRebuild = function (P, upto) {
  const M = P.M, out = [];
  const W = a => M[a] | M[(a + 1) & 0xFFFF] << 8;
  M.fill(0, 0x4000, 0x5B00);
  if (upto < 1) return out;
  for (let l = 0; l < 0x20; l++) M[0x5800 + l] = 0x47;
  P.print_hud({});
  for (let l = 0x20; l < 0x40; l++) M[0x5800 + l] = 0x46;
  P.print_score_1({}); P.print_score_2({}); P.print_high({}); P.print_lives({});
  out.push({ step: 1, what: 'panel' });
  if (upto < 2) return out;
  P.clear_play_colours({});
  let n = 0;
  for (let hl = P.roomList(0x9702); W(hl); hl += 4) n++;
  P.draw_graphics({ hl: P.roomList(0x9702) });
  out.push({ step: 2, what: 'graphics', n });
  if (upto < 3) return out;
  n = 0;
  for (let ix = 0x970E; ix < 0x982E; ix += 12) {
    if (!M[ix] || M[ix + 1] !== M[0x9703]) continue;
    P.draw_sprite({ ix });
    P.colour_object({ ix });
    n++;
  }
  out.push({ step: 3, what: 'objects', n });
  if (upto < 4) return out;
  P.draw_sprite({ ix: 0x9702 });
  P.colour_object({ ix: 0x9702 });
  out.push({ step: 4, what: 'sabreman' });
  return out;
};
})(typeof window !== 'undefined' ? window : globalThis);
