// bd-cave.js: draws pieces of a Boulder Dash cave with the game's own tiles (built by the project's
// make_cave_js.py from listing.json). Each object code draws the 2 by 2 characters of its tile from
// object_tile_table ($5F28): t, t + 1, t + 16 and t + 17 of the tile set copied from $5FE8; the
// animated pictures show phase 0. Colours are cave A's: black, orange, dark grey and white.
const BDCave = (function () {
  const T = Uint8Array.from('16221d262229252e14241f2720292730122a122c1e2e1231202c3337212d31351622162e161d162414201430142414201622162e161d16241e2a1e3a1e2e1e2a1420142c141b14221c281c381c2c1c28111d292d111f292e0f270f2716331627162e162e162e162e222e222e162e162e142e142e142e142e202e202e142e142e162e322e162e332e222e322e162e332e142e322e142e332e202c302c142c312c162e163a162e3538222e2237162e3135142c1438142c1438202c2033142c1438162e322e162e332e222e322e162e332e142e322e142e332e202c302c142c312c2e32292e262922262c30272c242714203532322e2e2929262730242c20271420c080f0e0ac58030202010b072a1580403f2f2a00f3f2a2003f2f2a00f3f2a20000000000000c3003000000003000c00c00cc000c3000c000c00c00cc003003000133040c020048c0400013b0040c21030103040c12304bd240c010b004cc618b0103060e173b6dfb40c050b0e4ac7de7aaaa82a2b2aaaaaaaaaa82a2b2aaaaaa57aafcf8b0608040956a2f1f0a0501013f2f2a00f3f2a2003f2f2a00f3f2a200000c300300000000c00030c00000000000c0003003c00c00000c00c3000c000040c80032040c31030203280c600380c043c81432070c01031683388c207080c06bed1b39070e0103b6d7789ce07080c0aaaa82a2b2aaaaaaaaaa82a2b2aaaaaaffffbf2f2f2fbfffbffffffefefeffff00080a22220a020a0020a08888a080a00f3bdeb6a99aa5aac070fc7fbf9baf9b0450195145249645114118514564855802010b072a158040c080f0e0ac580302aaaa82a2b2aaaaaaaaaa82a2b2aaaaaaf03ffbfbff3c0f0a0ffcefefff3c30a03f2f2a00f3f2a2003f2f2a00f3f2a200ffbf2f2f2fbffffffffef8f8f8feffff233203020704043cc88cc080d010103c8aa28aa2a82a0802a999aaaaa8a8608015616425445046109558911944511044956a2f1f0a05010157aafcf8b0608040aaaa82a2b2aaaaaaaaaa82a2b2aaaaaa5a4a0a3f3c30f000a4a1a4fc3c0c0c0f3f2f2a00f3f2a2003f2f2a00f3f2a20000000000000000000000000000000000aa80808080808080aa02020202020202aaaa80808a8a8b8baaaa0202a2a2e2e200000000000c3003000000003000c00c000000000334103100000030100c740400003003311820d20000cc201c049808ffefeac0f3f3a3033f3f3a30fffeae0c3f2f2e0cf3f2b2303f2f2b03f3f2e2c00000000000000000000000000000000080808080808080aa02020202020202aa8b8b8a8a8080aaaae2e2a2a20202aaaa000c300300000000c00030c0000000000034110d0c0000007040104cc000000000d82206c4033000504c10444cc00000aaaa82a2b2aaaaaa00f00000000f000000000000000000000000000000000000'.match(/../g), h => parseInt(h, 16));
  const OBJ = [96, 70, 78, 34, 46, 98, 46, 74, 100, 100, 100, 100, 100, 100, 100, 100, 68, 68, 68, 68, 72, 72, 72, 72, 0, 0, 0, 102, 104, 106, 104, 102, 36, 38, 40, 42, 44, 98, 102, 104, 106, 0, 0, 0, 0, 0, 0, 0, 32, 32, 32, 32, 32, 32, 32, 32, 76, 76, 64, 64, 0, 0, 0, 0];
  const PAL = ['#000000','#ffffff','#880000','#aaffee','#cc44cc','#00cc55','#0000aa','#eeee77','#dd8855','#664400','#ff7777','#333333','#777777','#aaff66','#0088ff','#bbbbbb'];
  const COLS = [PAL[0], PAL[8], PAL[11], PAL[1]];
  function char(ctx, c, x, y, s) {
    for (let r = 0; r < 8; r++) { const v = T[c * 8 + r];
      for (let k = 0; k < 4; k++) { ctx.fillStyle = COLS[(v >> (6 - 2 * k)) & 3]; ctx.fillRect(x + k * 2 * s, y + r * s, 2 * s, s); } }
  }
  // one cell: object code v at cell (cx, cy) of the canvas, s screen pixels a C64 pixel (a cell is 16 by 16)
  function cell(ctx, v, cx, cy, s) {
    const t = OBJ[v & 63], x = cx * 16 * s, y = cy * 16 * s;
    char(ctx, t, x, y, s); char(ctx, t + 1, x + 8 * s, y, s); char(ctx, t + 16, x, y + 8 * s, s); char(ctx, t + 17, x + 8 * s, y + 8 * s, s);
  }
  function draw(ctx, map, w, h, s) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) cell(ctx, map[y * w + x], x, y, s); }
  return { cell, draw, char, PAL };
})();
