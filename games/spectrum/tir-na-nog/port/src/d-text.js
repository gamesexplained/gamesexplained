// Text and the options (the group whose jump table is at $891C): printing a character, messages,
// the exits and doors at the ends of paths, the options and the tape.
(function (root) {
'use strict';
const G = root.TNGroups = root.TNGroups || {};

G.text = P => {
  const M = P.M;
  // print_char ($8CFE): the ROM's font for codes below Q ($51), the game's own (at $FC00 + 8 x
  // code, loaded at $FD00) from Q up; the play buffer lies over the game's font below Q.
  P.def(0x8CFE, 'print_char', r => {
    P.setw(0x5C36, r.a < 0x51 ? 0x3C00 : 0xFC00);
    P.rom_print({ a: r.a });
    return {};
  });

  // message ($89AF): a message on the line under the view. Its text follows the CALL in the
  // caller's code (r.text here), up to a ^: ten attribute cells of the line blacked out, a beep,
  // the message's time ($E006) set, then AT 1,6 with PAPER 0, INK 5 and BRIGHT 1 (the codes at
  // $89CD) and the text. Returns in after the address past the ^, where the caller goes on.
  P.def(0x89AF, 'message', r => {
    for (let i = 0; i < 10; i++) P.wr(0x5A26 + i, M[0xDF91 + i]);
    P.rom_beeper({ de: 5, hl: 0x02BC });
    P.wr(0xE006, 0x2D);
    P.printInline(0x89CD);
    return { after: P.printInline(r.text) };
  });
  P.INLINE.add('message');
};
})(typeof window !== 'undefined' ? window : globalThis);
