// Ball (Game & Watch, AC-01) ported to JavaScript: every routine of the listing, written again as a
// function of its own that works on the game's own data cells (M, indexed BM * 16 + BL as the
// listing's $10xx addresses are). The chip's registers that one routine hands to the next (A, C and
// B) are kept as the chip keeps them, and so are its divider and 1 Hz flag: the game keeps time on
// the flag, and the time's setting repeats a held button on the divider (DTA).
//
// The cost of each routine is the chip's: each instruction costs one cycle for each of its bytes
// (the SM5A runs a byte a cycle, a skipped instruction included), counted by run(first, last) on the
// listing's addresses, the call table's entries included. So T, the cycles since power on, is the
// chip's, and the divider (two crystal clocks a cycle) reads what the chip's reads.
//
//   const g = BallPort(io);   io: { keys(rows), alpha(), beta(), buzz(level, T), trace(a, T) }
//     keys(rows)  the K inputs: Ball's one row of buttons is wired to ground and read whatever R
//                 selects (Time 1, Game B 2, Game A 4, the Invincibility pad 8)
//     alpha()     right: 0 while it is pressed, 1 when it is not
//     beta()      left: 0 while it is pressed, 1 when it is not
//     buzz(level, T)   the buzzer's pin R1 changed to level at cycle T
//     trace(a, T) optional: each instruction starts at listing address a at cycle T
//   const it = g.run();          a generator: yields { at } at the lockstep's checkpoints, one on
//                                every loop the program can stay in (CHECKPOINTS), and { sleep: n }
//                                before n cycles of sleep (CEND)
//   g.M, g.T, g.lit() (the segments the LCD shows), g.reset() (ACL), g.save(), g.load(s),
//   g.runFor(cycles) (on without yielding, for a look-ahead), g.sub (single routines for a widget)
function BallPort(io) {
  io = io || {};
  const keys = io.keys || (() => 0), alpha = io.alpha || (() => 1), beta = io.beta || (() => 1), buzz = io.buzz || (() => {});
  const M = new Uint8Array(0x80);
  let A = 0, C = 0, BM = 0, BL = 0, R = 0xf, T = 0, div = 0, gamma = 1, halt = false, out1 = 0, bp = 1, mx = 0, steps = 0;
  const W = new Uint8Array(9), Wp = new Uint8Array(9);
  const g = { M };

  // ---- the chip, as far as the routines use it
  function tick(n) { T += n; div += 2 * n; if (div >= 0x8000) { div &= 0x7fff; gamma = 1; } }
  const trace = io.trace || null;
  const run = (a, b) => { if (b === undefined) b = a; if (trace) trace(a, T); tick(b - a + 1); };
  const cell = () => (BM > 4 ? 4 : BM) << 4 | (BL > 12 ? 12 : BL);
  const rd = () => M[cell()];
  const wr = v => { M[cell()] = v & 15; };
  const lb = x => { BM = x & 3; BL = (x >> 2 & 3) | (x & 12 ? 8 : 0); };
  const lbl = x => { BM = (x & 0x7f) >> 4; BL = x & 15; };
  const lda = n => { A = rd(); BM ^= n; };
  const exc = n => { const t = rd(); wr(A); A = t; BM ^= n; };
  const incb = () => { BL = BL + 1 & 15; return BL === 8; };
  const decb = () => { BL = BL - 1 & 15; return BL === 15; };
  const exci = n => { exc(n); return incb(); };
  const excd = n => { exc(n); return decb(); };
  const adx = x => { const s = A + x; A = s & 15; return s > 15 && x !== 10; };
  const add = () => { A = A + rd() & 15; };
  const addc = () => { const s = A + rd() + C; A = s & 15; C = s >> 4; return C === 1; };
  const tam = () => A === rd(), ta0 = () => A === 0, tabl = () => A === BL, tm = n => (rd() >> n & 1) === 1;
  const sm = n => wr(rd() | 1 << n), rm = n => wr(rd() & ~(1 << n));
  const coma = () => { A = ~A & 15; }, exbla = () => { const t = A; A = BL; BL = t; };
  const sbm = () => { BM |= 4; }, rbm = () => { BM &= ~4; };
  const rows = () => (~R & 0xf) >> 1;
  const kta = () => { A = keys(rows()) & 15; };
  function atr() { R = A; const o = ~R & 1; if (o !== out1) { out1 = o; buzz(o, T); } }
  // TG, DTA, IDIV and ATR act before their cycle's tick, as the chip runs an instruction and then counts it
  function TG(a) { const was = gamma; gamma = 0; run(a); return was === 1; }
  const dta = () => { A = div >> 11 & 15; };
  const idiv = () => { div &= 0x3f; };
  // the screen's latches: W' shifted by the drawing, W copied from it by TW
  const shift = v => { for (let i = 0; i < 8; i++) Wp[i] = Wp[i + 1]; Wp[8] = v & 15; };
  const DIGITS = [0xe, 0x0, 0xc, 0x8, 0x2, 0xa, 0xe, 0x2, 0xe, 0xa, 0x0, 0x0, 0x2, 0xa, 0x2, 0x2,
                  0xb, 0x9, 0x7, 0xf, 0xd, 0xe, 0xe, 0xb, 0xf, 0xf, 0x4, 0x0, 0xd, 0xe, 0x4, 0x0];
  const dtw = () => { const sel = bp >> 3 & 1; shift(DIGITS[sel << 4 | A] | (sel ? 0 : mx)); };
  const tw = () => { W.set(Wp); };
  // one rung of a drawing ladder: LAX v, TAM, and the TR past the rung that a match skips
  function rung(a, v) { run(a); A = v; run(a + 1); const eq = tam(); run(a + 2); return eq; }

  // ---- page $10 to $13: the helpers, from where the call lands (the TRS that calls one is counted
  // by the caller; an entry of the call table, and a TR stub, by the helper). A helper returns true
  // when it returns with a skip (RTNS), and the caller then counts the skipped instruction.
  const H = {
    clear_pass() { run(0x400, 0x401); lbl(0x36); return H.zero_cells(); },
    zero_cells() { for (;;) { run(0x402); A = 0; run(0x403); if (exci(0)) { run(0x404); run(0x405); return false; } run(0x404); } },
    clear_down() { for (;;) { run(0x406); A = 0; run(0x407); if (excd(0)) { run(0x408); run(0x409); return false; } run(0x408); } },
    copy_places() { for (;;) { run(0x40A); lda(1); run(0x40B); if (excd(1)) { run(0x40C); run(0x40D); return false; } run(0x40C); } },
    move_ball() { run(0x40E); add(); run(0x40F); exc(0); run(0x410); A = 0; run(0x411); if (tam()) { run(0x412); run(0x413); return true; } run(0x412); return false; },
    fill_lit() {
      for (;;) {
        run(0x414); A = 15; run(0x415); const s = exci(0); run(0x416); if (!s) A = 13;
        run(0x417); if (tabl()) { run(0x418); run(0x419); return false; } run(0x418);
      }
    },
    write_row() {
      for (;;) {
        run(0x41A); lda(0); run(0x41B);
        if (tm(3)) { run(0x41C); run(0x41D); shift(A | 8); run(0x41E); }
        else { run(0x41C); run(0x41F); run(0x420); shift(A & 7); }
        run(0x421); const s = incb(); run(0x422); if (!s) A = 13;
        run(0x423); if (tabl()) { run(0x424); run(0x425); bp ^= 8; run(0x426); return false; } run(0x424);
      }
    },
    save_places() { for (;;) { run(0x427); lda(3); run(0x428); if (excd(3)) { run(0x429); run(0x42A); return false; } run(0x429); } },
    wait_cell() { run(0x42B); lda(0); for (;;) { run(0x42C); if (adx(15)) { run(0x42D); run(0x42E); continue; } run(0x42D); return false; } },
    save_place() { run(0x42F); lda(3); run(0x430); exc(0); run(0x431); lb(0xb); run(0x432); return false; },
    draw_pose() {
      run(0x433); run(0x4C0); lb(4); run(0x4C1); A = 8; run(0x4C2); exc(1); run(0x4C3); rm(0); run(0x4C4); rm(3); run(0x4C5); lb(0xf); run(0x4C6);
      if (tm(1)) { run(0x4C7); run(0x4C8); lb(4); run(0x4C9); sm(1); run(0x4CA); lb(5); run(0x4CB); sm(0); run(0x4CC); return false; }
      run(0x4C7); run(0x4CD);
      if (tm(0)) { run(0x4CE); run(0x4CF); lb(5); run(0x4D0); sm(3); run(0x4D1); lb(4); run(0x4D2); sm(0); run(0x4D3); sm(1); run(0x4D4); return false; }
      run(0x4CE); run(0x4D5); lb(4); run(0x4D6); sm(2); run(0x4D7); lb(5); run(0x4D8); sm(3); run(0x4D9); return false;
    },
    middle_beep() {
      run(0x434); run(0x4AC, 0x4AD); lbl(0x0f);
      for (;;) {
        run(0x4AE); A = 0; atr(); run(0x4AF); run(0x4B0); run(0x4B1); run(0x4B2); A = 15; atr(); run(0x4B3); run(0x4B4);
        if (decb()) { run(0x4B5); break; } run(0x4B5);
      }
      run(0x4B6); A = 0;
      for (;;) { run(0x4B7); if (adx(1)) { run(0x4B8); break; } run(0x4B8); }
      for (;;) { run(0x4B9); if (adx(4)) { run(0x4BA); break; } run(0x4BA); }
      run(0x4BB); return false;
    },
    read_keys() {
      run(0x435); run(0x46D); kta(); run(0x46E); exc(0); run(0x46F); rm(3); run(0x470); exc(0); run(0x471);
      if (ta0()) { run(0x472); run(0x473); return true; }
      run(0x472); run(0x474); lb(0xc); run(0x475); A = 6;
      for (;;) { run(0x476); if (adx(1)) { run(0x477); break; } run(0x477); }
      run(0x478); kta(); run(0x479);
      if (ta0()) { run(0x47A); run(0x47B); return true; }
      run(0x47A); return false;
    },
    outer_beep() {
      run(0x436); run(0x480, 0x481); lbl(0x0c);
      for (;;) {
        run(0x482); A = 0; atr(); run(0x483); run(0x484); run(0x485); A = 15; atr(); run(0x486); run(0x487);
        run(0x488); A = 0; atr(); run(0x489); run(0x48A); run(0x48B); A = 15; atr(); run(0x48C); run(0x48D);
        if (decb()) { run(0x48E); run(0x48F); return false; } run(0x48E);
      }
    },
    inner_beep() {
      run(0x437); run(0x4BE); run(0x490, 0x491); lbl(0x0f);
      for (;;) {
        run(0x492); A = 0; atr(); run(0x493); run(0x494); run(0x495); run(0x496); run(0x497); A = 15; atr(); run(0x498); run(0x499); run(0x49A);
        if (decb()) { run(0x49B); break; } run(0x49B);
      }
      run(0x49C); if (adx(4)) { run(0x49D); run(0x49E); return false; }
      run(0x49D); throw new Error('inner_beep: ADX 4 at $049C did not carry');
    },
    count_pass() {
      run(0x438); run(0x49F, 0x4A0); lbl(0x36); run(0x4A1); lda(0); run(0x4A2);
      if (adx(1)) {
        run(0x4A3); run(0x4A4); const s = exci(0); run(0x4A5); if (!s) lda(0);
        run(0x4A6); const c2 = adx(1); run(0x4A7); if (!c2) exc(0); run(0x4A8); return false;
      }
      run(0x4A3); run(0x4A7); exc(0); run(0x4A8); return false;
    },
    draw_digits() {
      run(0x43A); run(0x440, 0x441); lbl(0x04);
      for (;;) {
        run(0x442); A = 0; run(0x443);
        if (!tam()) { run(0x444); break; }
        run(0x444); run(0x445); A = 11; run(0x446); dtw(); run(0x447);
        if (incb()) { run(0x448); run(0x449); A = 0; run(0x44A); dtw(); run(0x44B); return false; }
        run(0x448);
      }
      for (;;) { run(0x44C); lda(0); run(0x44D); dtw(); run(0x44E); if (incb()) { run(0x44F); run(0x450); return false; } run(0x44F); }
    },
    step_due() {
      run(0x43B); run(0x45F); C = 1; run(0x460, 0x461); lbl(0x27); run(0x462); lda(1); run(0x463); coma(); run(0x464);
      if (addc()) {
        run(0x465); run(0x466, 0x467); lbl(0x26); run(0x468); lda(1); run(0x469); coma(); run(0x46A);
        if (addc()) { run(0x46B); run(0x46C); return false; }
        run(0x46B); return true;
      }
      run(0x465); return true;
    },
    left_four() { run(0x43C); run(0x4FE); run(0x4E3); exbla(); run(0x4E4); adx(12); run(0x4E5); run(0x4E6); run(0x4E1); exbla(); run(0x4E2); return false; },
    right_four() { run(0x43D); run(0x4DF); exbla(); run(0x4E0); const s = adx(4); run(0x4E1); if (!s) exbla(); run(0x4E2); return false; },
    compare_best() {
      run(0x43E); run(0x4E9, 0x4EA); lbl(0x04); run(0x4EB); C = 1;
      for (;;) {
        run(0x4EC); lda(1); run(0x4ED);
        if (!tam()) { run(0x4EE); break; }
        run(0x4EE); run(0x4EF);
        if (incb()) { run(0x4F0); run(0x4F1); return false; }
        run(0x4F0); run(0x4F2); lda(1); run(0x4F3);
      }
      run(0x4F4); coma(); run(0x4F5);
      if (addc()) { run(0x4F6); run(0x4F7); return false; }
      run(0x4F6); return true;
    },
  };

  // ---- pages $02 to $07, $14, $15, $17 and $1A: the subroutines a long call reaches (SSR, then TRS)
  // catch_outer, the last of catch_check's tests (reached by a TRS that inside the call is a jump)
  function catch_outer() {
    run(0x080, 0x081); lbl(0x12); run(0x082); A = 1; run(0x083);
    if (tam()) {
      run(0x084); run(0x085); lb(0xf); run(0x086); A = 2; run(0x087);
      if (!tam()) { run(0x088); return false; }
      run(0x088); run(0x089); lb(0xb); run(0x08A);
      if (tm(2)) { run(0x08B); run(0x08C); rm(2); run(0x08D); return true; }
      run(0x08B); return false;
    }
    run(0x084); run(0x08E); A = 12; run(0x08F);
    if (!tam()) { run(0x090); return false; }
    run(0x090); run(0x091); lb(0xf); run(0x092); A = 0; run(0x093);
    if (!tam()) { run(0x094); return false; }
    run(0x094); run(0x095); lb(0xb); run(0x096);
    if (tm(2)) { run(0x097); run(0x098); return false; }
    run(0x097); run(0x099); sm(2); run(0x09A); return true;
  }
  function catch_sound() {
    run(0x09B); lb(6); run(0x09C); A = 0;
    for (;;) {
      run(0x09D); exc(0); run(0x09E); A = 0; atr(); run(0x09F); run(0x0A0); A = 13;
      for (;;) { run(0x0A1); if (adx(1)) { run(0x0A2); break; } run(0x0A2); }
      run(0x0A3); A = 15; atr(); run(0x0A4); run(0x0A5); run(0x0A6); lda(0); run(0x0A7);
      if (adx(1)) { run(0x0A8); run(0x0A9); return false; }
      run(0x0A8);
    }
  }
  function add_point() {
    run(0x0AA); C = 0;
    for (;;) {
      run(0x0AB); const s = adx(6); run(0x0AC); const cy = s ? false : addc();
      if (!cy) { run(0x0AD); run(0x0B5); adx(10); run(0x0B6); exc(0); run(0x0B7); return false; }
      run(0x0AD); run(0x0AE); const w = excd(0); run(0x0AF); if (!w) A = 3; run(0x0B0);
      if (tabl()) { run(0x0B1); run(0x0B2); return false; }
      run(0x0B1); run(0x0B3); A = 0; run(0x0B4);
    }
  }
  function catch_check() {
    run(0x0C0); lb(1); run(0x0C1); A = 1; run(0x0C2);
    if (tam()) {
      run(0x0C3); run(0x0C4); lb(0xf); run(0x0C5); A = 0; run(0x0C6);
      if (tam()) {
        run(0x0C7); run(0x0C8); lb(0xb); run(0x0C9);
        if (tm(0)) { run(0x0CA); run(0x0CB); rm(0); run(0x0CC); return true; }
        run(0x0CA);
      } else run(0x0C7);
    } else {
      run(0x0C3); run(0x0CD); A = 8; run(0x0CE);
      if (tam()) {
        run(0x0CF); run(0x0D0); lb(0xf); run(0x0D1); A = 2; run(0x0D2);
        if (tam()) {
          run(0x0D3); run(0x0D4); lb(0xb); run(0x0D5);
          if (!tm(0)) { run(0x0D6); run(0x0D8); sm(0); run(0x0D9); return true; }
          run(0x0D6); run(0x0D7);
        } else run(0x0D3);
      } else run(0x0CF);
    }
    // catch_middle
    run(0x0DA, 0x0DB); lbl(0x11); run(0x0DC); A = 1; run(0x0DD);
    if (tam()) {
      run(0x0DE); run(0x0DF); lb(0xf); run(0x0E0); A = 1; run(0x0E1);
      if (!tam()) { run(0x0E2); return catch_outer(); }
      run(0x0E2); run(0x0E3); lb(0xb); run(0x0E4);
      if (tm(1)) { run(0x0E5); run(0x0E6); rm(1); run(0x0E7); return true; }
      run(0x0E5); return catch_outer();
    }
    run(0x0DE); run(0x0E8); A = 10; run(0x0E9);
    if (!tam()) { run(0x0EA); return catch_outer(); }
    run(0x0EA); run(0x0EB); lb(0xf); run(0x0EC); A = 1; run(0x0ED);
    if (!tam()) { run(0x0EE); return catch_outer(); }
    run(0x0EE); run(0x0EF); lb(0xb); run(0x0F0);
    if (tm(1)) { run(0x0F1); run(0x0F2); return catch_outer(); }
    run(0x0F1); run(0x0F3); sm(1); run(0x0F4); return true;
  }
  // the drawing's ladders: each sets one segment bit for a ball's place and goes on to the next ball
  function outer_low() {
    const at105 = () => { run(0x105); sm(2); run(0x106); return false; };
    const at112 = () => { run(0x112); sm(3); run(0x113); return false; };
    if (rung(0x100, 8)) { run(0x103, 0x104); lbl(0x0c); return at105(); }
    if (rung(0x107, 7)) { run(0x10A, 0x10B); lbl(0x1c); run(0x10C); return at105(); }
    if (rung(0x10D, 6)) { run(0x110, 0x111); lbl(0x1c); return at112(); }
    if (rung(0x114, 5)) { run(0x117); lb(0xd); run(0x118); sm(0); run(0x119); return false; }
    if (rung(0x11A, 4)) { run(0x11D); lb(0xd); run(0x11E); return at112(); }
    if (rung(0x11F, 3)) { run(0x122); lb(0xc); run(0x123); return at112(); }
    if (rung(0x124, 2)) { run(0x127); lb(9); run(0x128); return at105(); }
    if (rung(0x129, 1)) { run(0x12C); lb(8); run(0x12D); return at105(); }
    run(0x12E); lb(5); run(0x12F); sm(1); run(0x130); return false;
  }
  function middle_low() {
    const at149 = () => { run(0x149); sm(2); run(0x14A); return outer_high(); };
    const at14F = () => { run(0x14F); sm(1); run(0x150); return outer_high(); };
    if (rung(0x140, 4)) { run(0x143); lb(0xd); run(0x144); return at149(); }
    if (rung(0x145, 3)) { run(0x148); lb(0xc); return at149(); }
    if (rung(0x14B, 2)) { run(0x14E); lb(9); return at14F(); }
    if (rung(0x151, 1)) { run(0x154); lb(8); run(0x155); return at14F(); }
    run(0x156); lb(5); run(0x157); return at14F();
  }
  function outer_high() {
    const at169 = () => { run(0x169); sm(0); run(0x16A); return false; };
    const at176 = () => { run(0x176); sm(3); run(0x177); return false; };
    run(0x158, 0x159); lbl(0x02);
    if (rung(0x15A, 14)) { run(0x15D); return false; }
    if (rung(0x15E, 13)) { run(0x161); lb(5); run(0x162); sm(2); run(0x163); return false; }
    if (rung(0x164, 12)) { run(0x167, 0x168); lbl(0x18); return at169(); }
    if (rung(0x16B, 11)) { run(0x16E, 0x16F); lbl(0x08); run(0x170); return at169(); }
    if (rung(0x171, 10)) { run(0x174, 0x175); lbl(0x18); return at176(); }
    if (rung(0x178, 9)) { run(0x17B, 0x17C); lbl(0x08); run(0x17D); return at176(); }
    run(0x17E); return outer_low();
  }
  function middle_high() {
    const at19D = () => { run(0x19D); sm(1); run(0x19E); return outer_high(); };
    const at1AA = () => { run(0x1AA); sm(0); run(0x1AB); return outer_high(); };
    run(0x18C, 0x18D); lbl(0x01);
    if (rung(0x18E, 12)) { run(0x191); return outer_high(); }
    if (rung(0x192, 11)) { run(0x195); lb(5); run(0x196); sm(2); run(0x197); return outer_high(); }
    if (rung(0x198, 10)) { run(0x19B, 0x19C); lbl(0x18); return at19D(); }
    if (rung(0x19F, 9)) { run(0x1A2, 0x1A3); lbl(0x08); run(0x1A4); return at19D(); }
    if (rung(0x1A5, 8)) { run(0x1A8, 0x1A9); lbl(0x1c); return at1AA(); }
    if (rung(0x1AC, 7)) { run(0x1AF, 0x1B0); lbl(0x0c); run(0x1B1); return at1AA(); }
    if (rung(0x1B2, 6)) { run(0x1B5, 0x1B6); lbl(0x0c); run(0x1B7); sm(3); run(0x1B8); return outer_high(); }
    if (rung(0x1B9, 5)) { run(0x1BC); lb(0xc); run(0x1BD); return at1AA(); }
    run(0x1BE); return middle_low();
  }
  function draw_balls() {
    run(0x1C0, 0x1C1); lbl(0x08);
    for (;;) {
      run(0x1C2); A = 0; run(0x1C3); exc(1); run(0x1C4); A = 0; run(0x1C5); const s = exci(1); run(0x1C6); if (!s) A = 13;
      run(0x1C7); if (tabl()) { run(0x1C8); break; } run(0x1C8);
    }
    return draw_body();
  }
  function draw_body() {
    const at1D4 = () => { run(0x1D4); sm(2); run(0x1D5); return middle_high(); };
    const at1E7 = () => { run(0x1E7); sm(1); run(0x1E8); return middle_high(); };
    const at188 = () => { run(0x188); sm(0); run(0x189); return middle_high(); };
    run(0x1C9); lb(4); run(0x1CA); sm(3); run(0x1CB); lb(0);
    if (rung(0x1CC, 10)) { run(0x1CF); return middle_high(); }
    if (rung(0x1D0, 9)) { run(0x1D3); lb(5); return at1D4(); }
    if (rung(0x1D6, 8)) { run(0x1D9, 0x1DA); lbl(0x18); run(0x1DB); return at1D4(); }
    if (rung(0x1DC, 7)) { run(0x1DF, 0x1E0); lbl(0x08); run(0x1E1); return at1D4(); }
    if (rung(0x1E2, 6)) { run(0x1E5, 0x1E6); lbl(0x1c); return at1E7(); }
    if (rung(0x1E9, 5)) { run(0x1EC, 0x1ED); lbl(0x0c); run(0x1EE); return at1E7(); }
    if (rung(0x1EF, 4)) { run(0x1F2); lb(0xd); run(0x1F3); return at1E7(); }
    if (rung(0x1F4, 3)) { run(0x1F7); lb(0xc); run(0x1F8); return at1E7(); }
    run(0x1F9); A = 2; run(0x1FA); run(0x180);
    if (tam()) { run(0x181); run(0x182); lb(9); run(0x183); return at188(); }
    run(0x181);
    if (rung(0x184, 1)) { run(0x187); lb(8); return at188(); }
    run(0x18A); lb(5); run(0x18B); sm(1); return middle_high();
  }
  function draw_trail() { run(0x1FB); return draw_body(); }
  function read_pad() {
    const at209 = () => { run(0x209); rm(1); run(0x20A); return true; };
    const left_new = () => {
      run(0x20B); sm(1); run(0x20C); lb(0xf); run(0x20D);
      if (tm(1)) { run(0x20E); run(0x20F); return false; }
      run(0x20E); run(0x210); lda(0); run(0x211); const s = adx(1); run(0x212); if (!s) exc(0); run(0x213); return false;
    };
    const move_right = () => {
      run(0x224); lb(0xf); run(0x225); lda(0); run(0x226);
      if (adx(15)) { run(0x227); run(0x228); exc(0); run(0x229); return false; }
      run(0x227); return false;
    };
    run(0x200); lb(0xe); run(0x201);
    if (alpha()) {
      run(0x202); run(0x203);
      if (tm(0)) {
        run(0x204); run(0x205); rm(0); run(0x206); lb(0xe); run(0x207);
        if (beta()) { run(0x208); return at209(); }
        run(0x208); return left_new();
      }
      run(0x204); run(0x214); lb(0xe); run(0x215);
      if (beta()) { run(0x216); run(0x217); return at209(); }
      run(0x216); run(0x218);
      if (tm(1)) { run(0x219); run(0x21A); return true; }
      run(0x219); return left_new();
    }
    run(0x202); run(0x21B); run(0x21C);
    if (tm(0)) {
      run(0x21D); run(0x21E); lb(0xe); run(0x21F);
      if (beta()) {
        run(0x220); run(0x221);
        if (tm(1)) { run(0x222); run(0x223); rm(1); return move_right(); }
        run(0x222); return true;
      }
      run(0x220); run(0x22A); sm(1); run(0x22B); return true;
    }
    run(0x21D); run(0x22C); sm(0); run(0x22D); lb(0xe); run(0x22E);
    if (tm(1)) { run(0x22F); run(0x230); return true; }
    run(0x22F); return move_right();
  }
  function crash_sound() {
    run(0x29E); C = 0; run(0x29F); A = 0;
    for (;;) {
      atr(); run(0x2A0); run(0x2A1, 0x2A2); lbl(0x36); run(0x2A3); A = 1; run(0x2A4);
      if (addc()) {
        run(0x2A5); run(0x2A6); const s = exci(0); run(0x2A7); if (!s) A = 0; run(0x2A8);
        const c2 = addc();
        if (c2) { run(0x2A9); run(0x2AA); A = 15; atr(); run(0x2AB); run(0x2AC); return false; }
        run(0x2A9);
      } else { run(0x2A5); run(0x2B4); run(0x2B5); run(0x2B6); }
      run(0x2AD); exc(0); run(0x2AE); A = 15; atr(); run(0x2AF); run(0x2B0); A = 13;
      for (;;) { run(0x2B1); if (adx(1)) { run(0x2B2); break; } run(0x2B2); }
      run(0x2B3);
    }
  }
  function set_period() {
    run(0x500, 0x501); lbl(0x27); run(0x502); A = 0; run(0x503); const s0 = excd(0); run(0x504); if (!s0) A = 3; run(0x505); exc(0);
    run(0x506); C = 0; run(0x507); lb(0xa); run(0x508);
    let high;
    if (tm(2)) {
      run(0x509); run(0x50A, 0x50B); lbl(0x06); run(0x50C); lda(2); run(0x50D); const s1 = decb(); run(0x50E); if (!s1) exc(2);
      run(0x50F); lda(2); run(0x510); const s2 = adx(1); run(0x511); if (!s2) decb(); run(0x512); exc(2); run(0x513); lda(2); run(0x514);
      if (ta0()) { run(0x515); run(0x516); high = false; } else { run(0x515); high = true; }
    } else {
      run(0x509); run(0x517, 0x518); lbl(0x05); run(0x519); lda(2); run(0x51A); const s1 = excd(2); run(0x51B); if (!s1) lda(2);
      run(0x51C); const s2 = adx(1); run(0x51D); if (!s2) exc(0); high = false;
    }
    if (!high) {
      run(0x51E); lda(0); run(0x51F);
      if (!adx(11)) {
        // h up to 3: 6 - 2h onto the 3 in period_lo
        run(0x520); run(0x52A, 0x52B); lbl(0x24); run(0x52C); lda(0); run(0x52D); add(); run(0x52E); const s3 = adx(7); run(0x52F); if (!s3) coma();
        run(0x530, 0x531); lbl(0x26); run(0x532);
        if (addc()) {
          // period_carry: no score reaches it
          run(0x533); run(0x534); const s4 = exci(0); run(0x535); if (!s4) A = 0; run(0x536); const c4 = addc(); run(0x537); if (!c4) exc(0);
        } else { run(0x533); run(0x537); exc(0); }
        run(0x538, 0x539); lbl(0x25); run(0x53A); lda(0); run(0x53B);
        return period_tens();
      }
      run(0x520);
    }
    // from h = 4, or thousands in Game A: 8 - t, or the 3 alone once t is 6 or more
    run(0x521, 0x522); lbl(0x25); run(0x523); A = 10; run(0x524);
    if (addc()) { run(0x525); run(0x526); return false; }
    run(0x525); run(0x527); A = 4; run(0x528); add(); run(0x529); run(0x53B);
    return period_tens();
  }
  function period_tens() {
    coma(); run(0x53C); adx(10); run(0x53D); run(0x540, 0x541); lbl(0x26); run(0x542);
    if (addc()) { run(0x543); run(0x544); const s = exci(0); run(0x545); if (!s) A = 0; run(0x546); const c2 = addc(); run(0x547); if (!c2) exc(0); run(0x548); return false; }
    run(0x543); run(0x547); exc(0); run(0x548); return false;
  }
  function add_one_rtns() { run(0x577); A = 1; run(0x578); add(); run(0x579); exc(0); run(0x57A); return true; }
  function add_hour() {
    run(0x566, 0x567); lbl(0x48); run(0x568);
    if (tm(0)) {
      run(0x569); run(0x56A); const s = incb(); run(0x56B); if (!s) lda(0); run(0x56C);
      if (adx(14)) { run(0x56D); run(0x56E); A = 1; run(0x56F); const w = excd(0); run(0x570); if (!w) rm(0); run(0x571); return true; }
      run(0x56D); return add_one_rtns();
    }
    run(0x569); run(0x572); const s = incb(); run(0x573); if (!s) lda(0); run(0x574);
    if (adx(7)) { run(0x575); run(0x576); excd(0); return add_one_rtns(); }
    run(0x575); return add_one_rtns();
  }
  function add_minute() {
    run(0x55C, 0x55D); lbl(0x4b); run(0x55E); lda(0); run(0x55F);
    if (!adx(7)) { run(0x560); return add_one_rtns(); }
    run(0x560); run(0x561); excd(0); run(0x562); lda(0); run(0x563);
    if (!adx(11)) { run(0x564); return add_one_rtns(); }
    run(0x564); run(0x565); excd(0); return add_hour();
  }
  function add_second() {
    run(0x54C, 0x54D); lbl(0x3c); run(0x54E); lda(0); run(0x54F);
    if (adx(7)) {
      run(0x550); run(0x551); exc(0); run(0x552); sbm(); run(0x553); lda(0); run(0x554);
      if (adx(11)) { run(0x555); run(0x556); excd(0); run(0x557); return add_minute(); }
      run(0x555);
    } else run(0x550);
    run(0x558); A = 1; run(0x559); add(); run(0x55A); exc(0); run(0x55B); return false;
  }
  function second_tick() {
    if (TG(0x549)) { run(0x54A); return add_second(); }
    run(0x54A); run(0x54B); return false;
  }
  function short_wait() {
    run(0x5F3); lb(0xc);
    for (;;) {
      run(0x5F4); A = 11;
      for (;;) { run(0x5F5); if (adx(1)) { run(0x5F6); break; } run(0x5F6); }
      run(0x5F7); if (decb()) { run(0x5F8); run(0x5F9); return false; } run(0x5F8);
    }
  }
  function slow_start() {
    run(0x680); lb(0xa); run(0x681);
    if (!tm(2)) { run(0x682); return false; }
    run(0x682); run(0x683, 0x684); lbl(0x04);
    const digitZero = (l, t, r) => { run(l); lda(0); run(t); if (!ta0()) { run(r); return false; } run(r); return true; };
    if (!digitZero(0x685, 0x686, 0x687)) return false;
    run(0x688); incb();
    if (!digitZero(0x689, 0x68A, 0x68B)) return false;
    run(0x68C); incb();
    if (!digitZero(0x68D, 0x68E, 0x68F)) return false;
    run(0x690); incb(); run(0x691); lda(0); run(0x692, 0x693); lbl(0x26); run(0x694);
    if (adx(11)) { run(0x695); run(0x696); A = 9; } else { run(0x695); A = 14; run(0x696); }
    run(0x697); exci(0); run(0x698); A = 1; run(0x699); exc(0); run(0x69A); return false;
  }

  // ---- the program's own flow: a block returns the next block (a jump). Pages $00 and $01: the clock
  function wake_up() { run(0x000); run(0x001); return clock_wake; }
  function clock_wake() {
    if (TG(0x060)) { run(0x061); run(0x065); run(0x066); return clock_second; }
    run(0x061); run(0x062);
    if (!H.read_keys()) { run(0x063); return clock_key; }
    run(0x063); run(0x064); return to_sleep;
  }
  function to_sleep() { run(0x05E); run(0x05F); return sleep_now; }
  function clock_second() { run(0x002); run(0x003); run(0x004); add_second(); run(0x005); run(0x006); return show_clock; }
  function show_clock() {
    run(0x007, 0x008); lbl(0x48);
    for (;;) {
      run(0x009); lda(0); run(0x00A); rbm(); run(0x00B); H.left_four(); run(0x00C);
      if (exci(0)) { run(0x00D); run(0x00E); break; }
      run(0x00D); run(0x00F); sbm(); run(0x010); H.right_four(); run(0x011);
    }
    run(0x012, 0x013); lbl(0x12); run(0x014); H.copy_places(); run(0x015); run(0x016); draw_balls(); run(0x017); H.draw_pose();
    run(0x018); H.draw_digits(); run(0x019); H.write_row(); run(0x01A); tw(); run(0x01B); H.draw_digits(); run(0x01C); lda(1); run(0x01D); H.write_row();
    run(0x01E); lb(0xb); run(0x01F);
    if (tm(2)) { run(0x020); return demo_left; }
    run(0x020); run(0x039); run(0x03A); return demo_step_right;
  }
  function demo_left() {
    run(0x021, 0x022); lbl(0x12); run(0x023); A = 15; run(0x024); add(); run(0x025); exc(0); run(0x026); A = 10; run(0x027);
    if (tam()) { run(0x028); return set_pose_sleep; }
    run(0x028); run(0x02E); A = 3; run(0x02F);
    if (tam()) { run(0x030); run(0x031); A = 2; run(0x032); return pose_sleep_02A; }
    run(0x030); run(0x033); A = 1; run(0x034);
    if (tam()) { run(0x035); run(0x036); A = 0; run(0x037); lb(0xb); run(0x038); return store_sleep; }
    run(0x035); return sleep_now;
  }
  function set_pose_sleep() { run(0x029); A = 1; return pose_sleep_02A; }
  function pose_sleep_02A() { run(0x02A); lb(0xf); return store_sleep; }
  function store_sleep() { run(0x02B); exc(0); return sleep_now; }
  function sleep_now() { run(0x02C, 0x02D); halt = true; return null; }
  function demo_step_right() {
    run(0x048, 0x049); lbl(0x12); run(0x04A); A = 1; run(0x04B); add(); run(0x04C); exc(0); run(0x04D); A = 3; run(0x04E);
    if (tam()) { run(0x04F); run(0x050); run(0x051); return set_pose_sleep; }
    run(0x04F); run(0x052); A = 10; run(0x053);
    if (tam()) { run(0x054); run(0x055); A = 0; run(0x056); run(0x057); return pose_sleep_02A; }
    run(0x054); run(0x058); A = 12; run(0x059);
    if (tam()) { run(0x05A); run(0x05B); A = 4; run(0x05C); run(0x05D); run(0x037); lb(0xb); run(0x038); return store_sleep; }
    run(0x05A); return to_sleep;
  }
  function clock_key() {
    run(0x040); lb(0xa); run(0x041); exc(0); run(0x042);
    if (tm(0)) { run(0x043); run(0x044); return to_sleep; }
    run(0x043); run(0x045); run(0x046); run(0x047); return over_keys;
  }

  // ---- pages $08 to $0F: the game
  function best_update() {
    run(0x240); lb(0xa); run(0x241);
    if (tm(2)) {
      run(0x242); run(0x243, 0x244); lbl(0x40);
      for (;;) {
        run(0x245); lda(1); run(0x246); rbm(); run(0x247); H.right_four(); run(0x248);
        if (exci(1)) { run(0x249); run(0x24A); break; }
        run(0x249); run(0x24B); sbm(); run(0x24C); H.left_four(); run(0x24D);
      }
      run(0x24E);
      if (!H.compare_best()) { run(0x24F); return game_over; }
      run(0x24F); run(0x250, 0x251); lbl(0x04);
      for (;;) {
        run(0x252); lda(0); run(0x253); sbm(); run(0x254); H.left_four(); run(0x255); exc(0); run(0x256); rbm(); run(0x257); H.right_four(); run(0x258);
        if (incb()) { run(0x259); run(0x25A); return game_over; }
        run(0x259);
      }
    }
    run(0x242); run(0x25B, 0x25C); lbl(0x44);
    for (;;) {
      run(0x25D); lda(1); run(0x25E); rbm(); run(0x25F);
      if (exci(1)) { run(0x260); run(0x261); break; }
      run(0x260); run(0x262); sbm(); run(0x263);
    }
    run(0x264);
    if (!H.compare_best()) { run(0x265); return game_over; }
    run(0x265); run(0x266, 0x267); lbl(0x04);
    for (;;) {
      run(0x268); lda(0); run(0x269); sbm(); run(0x26A);
      if (exci(0)) { run(0x26B); run(0x26C); return game_over; }
      run(0x26B); run(0x26D); rbm(); run(0x26E);
    }
  }
  function game_over() { run(0x26F, 0x270); lbl(0x03); run(0x271); A = 6; run(0x272); exc(0); run(0x273); run(0x274); run(0x275); return over_loop; }
  function step_b() {
    run(0x280);
    if (tm(0)) {
      run(0x281); run(0x282); rm(0); run(0x283); sm(1); run(0x284); lb(1); run(0x285); H.save_place(); run(0x286);
      if (tm(1)) { run(0x287); run(0x288); A = 15; } else { run(0x287); A = 1; run(0x288); }
      run(0x289); run(0x28A); return move_middle_2E6;
    }
    run(0x281); run(0x28B); sm(0); run(0x28C, 0x28D); lbl(0x12); run(0x28E); H.save_place(); run(0x28F);
    if (tm(0)) { run(0x290); run(0x291); A = 15; } else { run(0x290); A = 1; run(0x291); }
    run(0x292); lb(1); run(0x293);
    if (H.move_ball()) { run(0x294); run(0x295); run(0x296); return ball_fell; }
    run(0x294); run(0x297); A = 9; run(0x298);
    if (tam()) { run(0x299); run(0x29A); run(0x295); run(0x296); return ball_fell; }
    run(0x299); run(0x29B); H.inner_beep(); run(0x29C); run(0x29D); return after_step;
  }
  function step_a() {
    run(0x2C0);
    if (!tm(2)) { run(0x2C1); run(0x2F1); lb(7); run(0x2F2); if (tm(1)) { run(0x2F3); run(0x2F4); rm(1); run(0x2F5); return move_outer; } run(0x2F3); run(0x2F6); run(0x2F7); return step_b; }
    run(0x2C1); run(0x2C2); lb(7); run(0x2C3);
    if (tm(1)) { run(0x2C4); run(0x2C5); rm(1); run(0x2C6); sm(0); return move_outer; }
    run(0x2C4); return move_middle;
  }
  function move_outer() {
    run(0x2C7, 0x2C8); lbl(0x11); run(0x2C9); H.save_place(); run(0x2CA);
    if (tm(2)) { run(0x2CB); run(0x2CC); A = 15; } else { run(0x2CB); A = 1; run(0x2CC); }
    run(0x2CD, 0x2CE); lbl(0x12); run(0x2CF);
    if (H.move_ball()) { run(0x2D0); return ball_fell; }
    run(0x2D0); run(0x2D7); A = 13; run(0x2D8);
    if (tam()) { run(0x2D9); run(0x2DA); return ball_fell; }
    run(0x2D9); run(0x2DB); H.outer_beep(); return to_after_step;
  }
  function to_after_step() { run(0x2DC); run(0x2DD); return after_step; }
  function ball_fell() { run(0x2D1); lb(0xe); run(0x2D2); sm(2); run(0x2D3); rm(0); run(0x2D4); rm(1); run(0x2D5); run(0x2D6); return after_step; }
  function move_middle() {
    run(0x2DE); rm(0); run(0x2DF); sm(1); run(0x2E0, 0x2E1); lbl(0x12); run(0x2E2); H.save_place(); run(0x2E3);
    if (tm(1)) { run(0x2E4); run(0x2E5); A = 15; } else { run(0x2E4); A = 1; run(0x2E5); }
    return move_middle_2E6;
  }
  function move_middle_2E6() {
    run(0x2E6, 0x2E7); lbl(0x11); run(0x2E8);
    if (H.move_ball()) { run(0x2E9); run(0x2EA); return ball_fell; }
    run(0x2E9); run(0x2EB); A = 11; run(0x2EC);
    if (tam()) { run(0x2ED); run(0x2EE); return ball_fell; }
    run(0x2ED); run(0x2EF); H.middle_beep(); run(0x2F0); return to_after_step;
  }
  function main_loop() {
    run(0x300);
    if (!H.step_due()) { run(0x301); return step_now; }
    run(0x301); run(0x302, 0x303); lbl(0x35); run(0x304);
    if (tm(0)) { run(0x305); run(0x306); run(0x307); run(0x308); return pad_catch; }
    run(0x305); run(0x309); run(0x30A);
    if (!catch_check()) { run(0x30B); return poll_loop; }
    run(0x30B); return score_catch;
  }
  function score_catch() {
    run(0x30C); lb(0xa); run(0x30D); A = 1; run(0x30E);
    if (tm(2)) { run(0x30F); run(0x310, 0x311); lbl(0x07); run(0x312); } else { run(0x30F); run(0x313, 0x314); lbl(0x06); }
    run(0x315); run(0x316); add_point(); run(0x317, 0x318); lbl(0x2c); run(0x319); sm(3); run(0x31A); H.count_pass(); run(0x31B); H.count_pass();
    return poll_loop;
  }
  function poll_loop() {
    run(0x31C);
    if (!H.step_due()) { run(0x31D); return step_now; }
    run(0x31D); run(0x31E); lb(6); run(0x31F); A = 7;
    for (;;) {
      run(0x320); exc(0); run(0x321); run(0x322);
      if (!read_pad()) { run(0x323); run(0x32B); H.count_pass(); run(0x32C); run(0x32D); return draw_screen; }
      run(0x323); run(0x324); lb(6); run(0x325); lda(0); run(0x326);
      if (!adx(15)) { run(0x327); run(0x329); H.count_pass(); run(0x32A); return poll_loop; }
      run(0x327); run(0x328);
    }
  }
  function step_now() {
    steps++;
    run(0x32E, 0x32F); lbl(0x26); run(0x330); C = 1;
    for (;;) {
      run(0x331); lda(1); run(0x332); coma(); run(0x333); addc(); run(0x334); run(0x335);
      if (exci(1)) { run(0x336); break; }
      run(0x336);
    }
    run(0x337); C = 0; run(0x338); lb(0xa); run(0x339); run(0x33A); return step_a;
  }
  function even_out() {
    run(0x340, 0x341); lbl(0x02); run(0x342); H.wait_cell(); run(0x343); decb(); run(0x344); H.wait_cell(); run(0x345); lb(0); run(0x346); H.wait_cell();
    run(0x347); lb(0xe); run(0x348);
    if (tm(2)) { run(0x349); run(0x34A); return draw_screen; }
    run(0x349); run(0x34B, 0x34C); lbl(0x27); run(0x34D);
    if (tm(0)) { run(0x34E); run(0x34F); return draw_trail_35A; }
    run(0x34E); run(0x350); decb(); run(0x351); lda(0); run(0x352);
    if (adx(9)) { run(0x353); run(0x354); return draw_trail_35A; }
    // old_places
    run(0x353); run(0x355, 0x356); lbl(0x22);
    for (;;) { run(0x357); lda(2); run(0x358); if (excd(2)) { run(0x359); break; } run(0x359); }
    return draw_trail_35A;
  }
  function draw_trail_35A() {
    run(0x35A); run(0x35B); draw_trail();
    run(0x35C, 0x35D); lbl(0x02); run(0x35E); H.wait_cell(); run(0x35F); decb(); run(0x360); H.wait_cell(); run(0x361); lb(0); run(0x362); H.wait_cell();
    return draw_screen;
  }
  function draw_screen() {
    run(0x363); H.draw_pose(); run(0x364); H.draw_digits(); run(0x365); H.write_row(); run(0x366); tw(); run(0x367); H.draw_digits(); run(0x368); lda(1); run(0x369); H.write_row();
    return after_draw;
  }
  function after_draw() {
    run(0x36A, 0x36B); lbl(0x2c); run(0x36C);
    if (tm(3)) { run(0x36D); run(0x36E); rm(3); run(0x36F); run(0x370); catch_sound(); } else run(0x36D);
    run(0x371); lb(0xe); run(0x372);
    if (tm(2)) { run(0x373); run(0x374); rm(2); run(0x375); H.clear_pass(); run(0x376); run(0x377); crash_sound(); run(0x378); run(0x379); return best_update; }
    run(0x373); run(0x37A); run(0x37B); return main_loop;
  }
  function place_balls() {
    run(0x380); lb(0xa); run(0x381);
    if (tm(2)) { run(0x382); run(0x383); lb(7); run(0x384); A = 1; run(0x385); exci(0); run(0x386); lb(1); run(0x387); A = 10; }
    else { run(0x382); run(0x390); lb(7); run(0x391); A = 0; run(0x392); exc(0); run(0x393); lb(1); run(0x394); A = 1; run(0x395); }
    run(0x388); exci(0); run(0x389); incb(); run(0x38A); A = 1; run(0x38B); exc(0); run(0x38C); lb(0xb); run(0x38D); A = 2; run(0x38E); exc(0); run(0x38F);
    run(0x396, 0x397); lbl(0x12); run(0x398); H.save_places(); run(0x399, 0x39A); lbl(0x12); run(0x39B); H.copy_places(); run(0x39C); run(0x39D); draw_balls();
    run(0x39E); H.draw_pose(); run(0x39F); run(0x3A0); return show_3E8;
  }
  function new_game() { run(0x3A1, 0x3A2); lbl(0x04); run(0x3A3); H.zero_cells(); run(0x3A4); H.clear_pass(); return after_step; }
  function after_step() {
    run(0x3A5); run(0x3A6); run(0x3A7); second_tick(); run(0x3A8); run(0x3A9); run(0x3AA); run(0x3AB); run(0x3AC); set_period();
    run(0x3AD); run(0x3AE); run(0x3AF); run(0x3B0); slow_start(); run(0x3B1); run(0x3B2, 0x3B3); lbl(0x12); run(0x3B4); H.copy_places();
    run(0x3B5); run(0x3B6); draw_balls(); run(0x3B7); run(0x3B8); return even_out;
  }
  function power_on() {
    run(0x3C0); run(0x3C1, 0x3C2); lbl(0x02); run(0x3C3); H.clear_down(); run(0x3C4, 0x3C5); lbl(0x12); run(0x3C6); H.clear_down();
    run(0x3C7, 0x3C8); lbl(0x2c); run(0x3C9); H.clear_down(); run(0x3CA, 0x3CB); lbl(0x3c); run(0x3CC); H.clear_down(); run(0x3CD, 0x3CE); lbl(0x4c); run(0x3CF); H.clear_down();
    run(0x3D0, 0x3D1); lbl(0x04);
    for (;;) { run(0x3D2); A = 11; run(0x3D3); if (exci(0)) { run(0x3D4); break; } run(0x3D4); }
    run(0x3D5); kta(); run(0x3D6);
    if (adx(8)) { run(0x3D7); run(0x3D8, 0x3D9); lbl(0x35); run(0x3DA); sm(0); } else run(0x3D7);
    run(0x3DB, 0x3DC); lbl(0x08); run(0x3DD); H.fill_lit(); run(0x3DE, 0x3DF); lbl(0x18); run(0x3E0); H.fill_lit();
    run(0x3E1); lb(0xf); run(0x3E2); sm(1); run(0x3E3); mx = 0; A = 0; run(0x3E4); run(0x3E5); run(0x3E6); return set_time;
  }
  function show_over() { run(0x3E7); H.draw_pose(); return show_3E8; }
  function show_3E8() {
    run(0x3E8); H.draw_digits(); run(0x3E9); H.write_row(); run(0x3EA); tw(); run(0x3EB); H.draw_digits(); run(0x3EC); lda(1); run(0x3ED); H.write_row();
    run(0x3EE); run(0x3EF); run(0x3F0); return over_loop;
  }
  function over_pad() {
    run(0x3F1); run(0x3F2);
    if (!read_pad()) { run(0x3F3); return show_over; }
    run(0x3F3); run(0x3F4); run(0x3EE); run(0x3EF); run(0x3F0); return over_loop;
  }
  function start_game() { run(0x3F5, 0x3F6); lbl(0x11); run(0x3F7); A = 10; run(0x3F8); exc(0); run(0x3F9); run(0x3FA); return place_balls; }

  // ---- pages $16 to $19: the time's setting, after a game over, the best score
  function set_time() {
    run(0x580, 0x581); lbl(0x48); run(0x582); A = 1; run(0x583); exci(0); run(0x584); A = 2; run(0x585); exci(0); run(0x586); H.draw_pose(); run(0x587);
    return show_set;
  }
  function show_set() {
    run(0x5AA, 0x5AB); lbl(0x48);
    for (;;) {
      run(0x5AC); lda(0); run(0x5AD); rbm(); run(0x5AE); H.left_four(); run(0x5AF);
      if (exci(0)) { run(0x5B0); run(0x5B1); break; }
      run(0x5B0); run(0x5B2); sbm(); run(0x5B3); H.right_four(); run(0x5B4);
    }
    return set_screen;
  }
  function set_screen() {
    run(0x588); H.draw_digits(); run(0x589); H.write_row(); run(0x58A); tw(); run(0x58B); H.draw_digits(); run(0x58C); lda(1); run(0x58D); H.write_row();
    run(0x58E); A = 1; run(0x58F); bp = A; return set_loop;
  }
  function set_loop() {
    run(0x590);
    if (!H.read_keys()) { run(0x591); return leave_set; }
    run(0x591); return set_right;
  }
  function set_right() {
    run(0x592); lb(0xe); run(0x593);
    if (alpha()) {
      run(0x594); run(0x595);
      if (!tm(0)) { run(0x596); run(0x5B8); run(0x5B9); return set_left; }
      run(0x596); run(0x597); run(0x598); short_wait(); run(0x599);
      if (alpha()) { run(0x59A); run(0x59B); lb(0xe); run(0x59C); rm(0); run(0x59D); run(0x5B8); run(0x5B9); return set_left; }
      run(0x59A);
    } else run(0x594);
    run(0x59E);
    if (tm(0)) {
      run(0x59F); dta(); run(0x5A0, 0x5A1); run(0x5A2);
      if (!adx(12)) { run(0x5A3); return set_right; }
      run(0x5A3); run(0x5A4);
    } else { run(0x59F); run(0x5A5); sm(0); }
    idiv(); run(0x5A6); run(0x5A7); run(0x5A8); add_minute(); run(0x5A9); return show_set;
  }
  function set_left() {
    run(0x5C0); lb(0xe); run(0x5C1);
    if (beta()) {
      run(0x5C2); run(0x5C3);
      if (!tm(1)) { run(0x5C4); run(0x5CB); run(0x5CC); return set_loop; }
      run(0x5C4); run(0x5C5); run(0x5C6); short_wait(); run(0x5C7);
      if (beta()) { run(0x5C8); run(0x5C9); lb(0xe); run(0x5CA); rm(1); run(0x5CB); run(0x5CC); return set_loop; }
      run(0x5C8);
    } else run(0x5C2);
    run(0x5CD);
    if (tm(1)) {
      run(0x5CE); dta(); run(0x5CF, 0x5D0); run(0x5D1);
      if (!adx(12)) { run(0x5D2); return set_left; }
      run(0x5D2); run(0x5D3);
    } else { run(0x5CE); run(0x5D4); sm(1); }
    idiv(); run(0x5D5); run(0x5D6); run(0x5D7); add_hour(); run(0x5D8); run(0x5D9); run(0x5DA); return show_set;
  }
  function leave_set() {
    idiv(); run(0x5B5); run(0x5B6); run(0x5B7); TG(0x5DB); run(0x5DC); run(0x5DD); lb(0xa); run(0x5DE); exc(0); run(0x5DF);
    if (tm(0)) { run(0x5E0); return to_clock; }
    run(0x5E0); run(0x5F1); run(0x5F2); return over_keys;
  }
  function to_clock() {
    run(0x5E1, 0x5E2); lbl(0x12); run(0x5E3); A = 1; run(0x5E4); excd(0); run(0x5E5); A = 12; run(0x5E6); excd(0); run(0x5E7); A = 10; run(0x5E8); exc(0);
    run(0x5E9); lb(0xb); run(0x5EA); A = 0; run(0x5EB); exci(0); run(0x5EC); A = 2; run(0x5ED); exc(0); run(0x5EE); run(0x5EF); run(0x5F0); return show_clock;
  }
  function over_loop() {
    run(0x600); run(0x601);
    if (!second_tick()) { run(0x602); return over_keys; }
    run(0x602); run(0x603, 0x604); lbl(0x03); run(0x605); A = 15; run(0x606); add(); run(0x607);
    if (ta0()) { run(0x608); run(0x609); run(0x60A); return to_clock; }
    run(0x608); run(0x60B); exc(0); return over_keys;
  }
  function over_keys() {
    run(0x60C);
    if (!H.read_keys()) { run(0x60D); return over_key; }
    run(0x60D); run(0x60E, 0x60F); lbl(0x2c); run(0x610);
    if (!tm(2)) { run(0x611); run(0x61D); run(0x61E); run(0x61F); return over_pad; }
    run(0x611); run(0x612); run(0x613); short_wait(); run(0x614); kta(); run(0x615);
    if (!ta0()) { run(0x616); return over_loop; }
    run(0x616); run(0x617, 0x618); lbl(0x2c); run(0x619); rm(2); run(0x61A); run(0x61B); run(0x61C); return new_game;
  }
  function over_key() {
    run(0x620, 0x621); lbl(0x2c); run(0x622);
    if (tm(2)) { run(0x623); run(0x624); return over_loop; }
    run(0x623); run(0x625); lb(0xa); run(0x626); exc(0); run(0x627);
    if (tm(0)) { run(0x628); run(0x629); run(0x62A); return to_clock; }
    run(0x628); run(0x62B, 0x62C); lbl(0x2c); run(0x62D); sm(2); run(0x62E); run(0x62F); return show_best;
  }
  function show_best() {
    run(0x640); lb(0xa); run(0x641);
    if (tm(2)) {
      run(0x642); run(0x643, 0x644); lbl(0x40);
      for (;;) {
        run(0x645); lda(0); run(0x646); rbm(); run(0x647); H.right_four(); run(0x648);
        if (exci(0)) { run(0x649); run(0x64A); break; }
        run(0x649); run(0x64B); sbm(); run(0x64C); H.left_four(); run(0x64D);
      }
    } else {
      run(0x642); run(0x64E, 0x64F); lbl(0x44);
      for (;;) {
        run(0x650); lda(0); run(0x651); rbm(); run(0x652);
        if (exci(0)) { run(0x653); break; }
        run(0x653); run(0x657); sbm(); run(0x658);
      }
    }
    run(0x654); run(0x655); run(0x656); return start_game;
  }

  // ---- pages $1B and $1C: the Invincibility pad's catches (jumped to from main_loop)
  function pad_catch() {
    run(0x6C0); lb(1); run(0x6C1); A = 1; run(0x6C2);
    if (tam()) {
      run(0x6C3); run(0x6C4); lb(0xf); run(0x6C5); A = 0; run(0x6C6); tam(); run(0x6C7); run(0x6C8); lb(0xb); run(0x6C9);
      if (tm(0)) { run(0x6CA); run(0x6CB); rm(0); run(0x6CC); return pad_scores; }
      run(0x6CA);
    } else {
      run(0x6C3); run(0x6CD); A = 8; run(0x6CE);
      if (tam()) {
        run(0x6CF); run(0x6D0); lb(0xf); run(0x6D1); A = 2; run(0x6D2); tam(); run(0x6D3); run(0x6D4); lb(0xb); run(0x6D5);
        if (!tm(0)) { run(0x6D6); run(0x6D8); sm(0); run(0x6D9); return pad_scores; }
        run(0x6D6); run(0x6D7);
      } else run(0x6CF);
    }
    run(0x6DA, 0x6DB); lbl(0x11); run(0x6DC); A = 1; run(0x6DD);
    if (tam()) {
      run(0x6DE); run(0x6DF); lb(0xf); run(0x6E0); A = 1; run(0x6E1); tam(); run(0x6E2); run(0x6E3); lb(0xb); run(0x6E4);
      if (tm(1)) { run(0x6E5); run(0x6E6); rm(1); run(0x6E7); return pad_scores; }
      run(0x6E5); return to_pad_outer;
    }
    run(0x6DE); run(0x6E8); A = 10; run(0x6E9);
    if (!tam()) { run(0x6EA); return to_pad_outer; }
    run(0x6EA); run(0x6EB); lb(0xf); run(0x6EC); A = 1; run(0x6ED); tam(); run(0x6EE); run(0x6EF); lb(0xb); run(0x6F0);
    if (tm(1)) { run(0x6F1); return to_pad_outer; }
    run(0x6F1); run(0x6F4); sm(1); return pad_scores;
  }
  function to_pad_outer() { run(0x6F2); run(0x6F3); return pad_outer; }
  function pad_scores() { run(0x6F5); run(0x6F6); run(0x6F7); return score_catch; }
  function pad_outer() {
    run(0x700, 0x701); lbl(0x12); run(0x702); A = 1; run(0x703);
    if (tam()) {
      run(0x704); run(0x705); lb(0xf); run(0x706); A = 2; run(0x707); tam(); run(0x708); run(0x709); lb(0xb); run(0x70A);
      if (tm(2)) { run(0x70B); run(0x70C); rm(2); run(0x70D); return pad_outer_catch; }
      run(0x70B); return pad_outer_none;
    }
    run(0x704); run(0x70E); A = 12; run(0x70F);
    if (!tam()) { run(0x710); return pad_outer_none; }
    run(0x710); run(0x711); lb(0xf); run(0x712); A = 0; run(0x713); tam(); run(0x714); run(0x715); lb(0xb); run(0x716);
    if (tm(2)) { run(0x717); return pad_outer_none; }
    run(0x717); run(0x71B); sm(2); return pad_outer_catch;
  }
  function pad_outer_none() { run(0x718); run(0x719); run(0x71A); return poll_loop; }
  function pad_outer_catch() { run(0x71C); run(0x71D); run(0x71E); return score_catch; }

  // ---- the driver
  const FN = { wake_up, clock_wake, to_sleep, clock_second, show_clock, demo_left, set_pose_sleep, pose_sleep_02A, store_sleep, sleep_now,
    demo_step_right, clock_key, best_update, game_over, step_b, step_a, move_outer, to_after_step, ball_fell, move_middle, move_middle_2E6,
    main_loop, score_catch, poll_loop, step_now, even_out, draw_trail_35A, draw_screen, after_draw, place_balls, new_game, after_step,
    power_on, show_over, show_3E8, over_pad, start_game, set_time, show_set, set_screen, set_loop, set_right, set_left, leave_set, to_clock,
    over_loop, over_keys, over_key, show_best, pad_catch, to_pad_outer, pad_scores, pad_outer, pad_outer_none, pad_outer_catch };
  const NAME = new Map(Object.entries(FN).map(([k, f]) => [f, k]));
  // the lockstep's checkpoints: the blocks at the top of every loop the program can stay in
  const CHECKPOINTS = new Map([[wake_up, 0x000], [poll_loop, 0x31C], [over_loop, 0x600], [set_right, 0x592], [set_left, 0x5C0]]);
  g.CHECKPOINTS = [...CHECKPOINTS.values()];
  // single routines for the pages' widgets, run on a copy made for them: the period from the score
  // in M, and the sounds (io.buzz hears their edges)
  g.sub = { set_period, slow_start, catch_sound, crash_sound, outer_beep: H.outer_beep, middle_beep: H.middle_beep, inner_beep: H.inner_beep };
  let next = power_on;
  g.save = () => ({ A, C, BM, BL, R, T, div, gamma, halt, out1, bp, mx, steps, M: Array.from(M), W: Array.from(W), Wp: Array.from(Wp), next: next ? NAME.get(next) : null });
  g.load = st => { ({ A, C, BM, BL, R, T, div, gamma, halt, out1, bp, mx, steps } = st); M.set(st.M); W.set(st.W); Wp.set(st.Wp); next = st.next ? FN[st.next] : null; };
  function sleepStep(limit) {
    // asleep: the chip wakes on a key of the grounded row or the 1 Hz flag, a cycle later, at wake_up
    if (keys(rows()) || gamma) { halt = false; tick(1); next = wake_up; return 0; }
    return Math.max(1, Math.min(limit, Math.ceil((0x8000 - div) / 2)));
  }
  g.runFor = function (cycles) {
    const end = T + cycles;
    while (T < end) {
      if (next) { next = next(); continue; }
      if (halt) { const n = sleepStep(512); if (n) tick(Math.min(n, end - T)); continue; }
      next = wake_up;
    }
  };
  g.reset = function () { halt = false; div &= 0x3f; gamma = 1; bp = 1; R = 0xf; next = power_on; };
  g.run = function* () {
    for (;;) {
      if (next && CHECKPOINTS.has(next)) yield { at: CHECKPOINTS.get(next) };
      if (next) { next = next(); if (next) continue; }
      while (halt) {
        const n = sleepStep(512);
        if (!n) break;
        yield { sleep: n };
        if (keys(rows())) continue;
        tick(n);
      }
      if (!next) next = wake_up;
    }
  };
  g.lit = function () {
    const out = [];
    if (!(bp & 1)) return out;
    for (let h = 0; h < 2; h++) for (let o = 0; o < 9; o++) { const s = h ? Wp[o] : W[o]; for (let b = 0; b < 4; b++) if (s >> b & 1) out.push(o + '.' + b + '.' + h); }
    return out;
  };
  Object.defineProperty(g, 'T', { get: () => T });
  Object.defineProperty(g, 'steps', { get: () => steps });
  Object.defineProperty(g, 'div', { get: () => div });
  Object.defineProperty(g, 'halt', { get: () => halt });
  return g;
}
if (typeof module !== 'undefined') module.exports = { BallPort };
