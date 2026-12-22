// Flagman (Game & Watch, FL-02) ported to JavaScript: every routine of the listing, written again as a
// function of its own that works on the game's own data cells (M, indexed BM * 16 + BL as the
// listing's $10xx addresses are). The chip's registers that one routine hands to the next (A, C and
// B) are kept as the chip keeps them, and so are its divider and 1 Hz flag: the game keeps time on
// the flag, picks its random flags from the divider (DTA), and the time's setting repeats a held
// button on it.
//
// The cost of each routine is the chip's: each instruction costs one cycle for each of its bytes
// (the SM5A runs a byte a cycle, a skipped instruction included), counted by run(first, last) on the
// listing's addresses, the call table's entries included. So T, the cycles since power on, is the
// chip's, and the divider (two crystal clocks a cycle) reads what the chip's reads.
//
//   const g = FlagmanPort(io);   io: { keys(rows), beta(), buzz(level, T), trace(a, T) }
//     keys(rows)  the K inputs of the rows R selects: rows bit 0 R2 (nothing), bit 1 R3 (the buttons
//                 1-4, bits 0-3), bit 2 R4 (Time 1, Game B 2, Game A 4)
//     beta()      the Infinite Lives test pad: 0 while it is held, 1 when it is not
//     buzz(level, T)   the buzzer's pin R1 changed to level at cycle T
//     trace(a, T) optional: each instruction starts at listing address a at cycle T
//   const it = g.run();          a generator: yields { at } at the lockstep's checkpoints, one on
//                                every loop the program can stay in (CHECKPOINTS), and { sleep: n }
//                                before n cycles of sleep (CEND)
//   g.M, g.T, g.lit() (the segments the LCD shows), g.reset() (ACL), g.save(), g.load(s),
//   g.runFor(cycles) (on without yielding, for a look-ahead), g.sub (single routines for a widget)
function FlagmanPort(io) {
  io = io || {};
  const keys = io.keys || (() => 0), beta = io.beta || (() => 1), buzz = io.buzz || (() => {});
  const M = new Uint8Array(0x80);
  let A = 0, C = 0, BM = 0, BL = 0, R = 0xf, T = 0, div = 0, gamma = 1, halt = false, out1 = 0, bp = 1, mx = 0;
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
  const tam = () => A === rd(), ta0 = () => A === 0, tm = n => (rd() >> n & 1) === 1;
  const sm = n => wr(rd() | 1 << n), rm = n => wr(rd() & ~(1 << n));
  const coma = () => { A = ~A & 15; }, exbla = () => { const t = A; A = BL; BL = t; };
  const sbm = () => { BM |= 4; }, rbm = () => { BM &= ~4; };
  const rows = () => (~R & 0xf) >> 1;
  const kta = () => { A = keys(rows()) & 15; };
  const tb = () => beta() !== 0;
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
  const ws = () => shift(A | 8), wrr = () => shift(A & 7);
  const tw = () => { W.set(Wp); };
  // a run of LAX entered at `from`: only the first loads A, the rest are skipped
  function laxRun(from, to, base, values) { for (let a = from; a <= to; a++) { run(a); if (a === from) A = values[a - base]; } }

  // ---- page $10 to $13: the helpers, from where the call lands (the TRS that calls one is counted
  // by the caller; an entry of the call table, and a TR stub, by the helper). A helper returns true
  // when it returns with a skip (RTNS), and the caller then counts the skipped instruction.
  const H = {
    tick() { if (!TG(0x400)) { run(0x401); run(0x402); return true; } run(0x401); return H.add_second(); },
    add_second() {
      run(0x403, 0x404); lbl(0x49); run(0x405); lda(0); run(0x406);
      if (!adx(7)) { run(0x407); return H.add_one_skip(); }
      run(0x407); run(0x408); excd(0); run(0x409); lda(0); run(0x40A);
      if (!adx(11)) { run(0x40B); return H.add_one_skip(); }
      run(0x40B); run(0x40C); excd(0); return H.add_minute();
    },
    add_minute() {
      run(0x40D, 0x40E); lbl(0x47); run(0x40F); lda(0); run(0x410);
      if (!adx(7)) { run(0x411); return H.add_one(); }
      run(0x411); run(0x412); excd(0); run(0x413); lda(0); run(0x414);
      if (!adx(11)) { run(0x415); return H.add_one(); }
      run(0x415); run(0x416); excd(0); return H.add_hour();
    },
    add_hour() {
      run(0x417, 0x418); lbl(0x44); run(0x419);
      if (tm(0)) {
        run(0x41A); run(0x41B); incb(); run(0x41C); lda(0); run(0x41D);
        if (!adx(14)) { run(0x41E); return H.add_one(); }
        run(0x41E); run(0x41F); A = 1; run(0x420); excd(0); run(0x421); rm(0); run(0x422); return false;
      }
      run(0x41A); run(0x423); incb(); run(0x424); lda(0); run(0x425);
      if (!adx(7)) { run(0x426); return H.add_one(); }
      run(0x426); run(0x427); excd(0); return H.add_one();
    },
    add_one() { run(0x428); A = 1; run(0x429); add(); run(0x42A); exc(0); run(0x42B); return false; },
    add_one_skip() { run(0x42C); A = 1; run(0x42D); add(); run(0x42E); exc(0); run(0x42F); return true; },
    clear_cell() {
      run(0x430); run(0x47B); A = 0; run(0x47C);
      if (excd(0)) { run(0x47D); run(0x47E); return H.compare_count_body(); }
      run(0x47D); return false;
    },
    test_held() { run(0x431); run(0x4BC); run(0x4B8); lb(0xd); run(0x4B9); if (tm(1)) { run(0x4BA); run(0x4BB); return true; } run(0x4BA); return false; },
    delay(a) {
      if (a !== undefined) A = a;
      run(0x432); run(0x4FC); run(0x4EE, 0x4EF); lbl(0x4b);
      for (;;) {
        run(0x4F0); exci(0);
        for (;;) {
          run(0x4F1); A = 0;
          for (;;) { run(0x4F2); if (adx(1)) { run(0x4F3); break; } run(0x4F3); }
          run(0x4F4); if (decb()) { run(0x4F5); break; } run(0x4F5);
        }
        run(0x4F6, 0x4F7); lbl(0x4b); run(0x4F8); lda(0); run(0x4F9);
        if (adx(1)) { run(0x4FA); run(0x4FB); return false; } run(0x4FA);
      }
    },
    tone_flag_2() { run(0x433); run(0x4D6); A = 6; return H.tone_6_body(); },
    tone_6(a) { if (a !== undefined) A = a; run(0x434); return H.tone_6_body(); },
    tone_6_body() {
      run(0x4D7, 0x4D8); lbl(0x4b);
      for (;;) {
        run(0x4D9); exci(0);
        for (;;) {
          run(0x4DA); A = 0; atr(); run(0x4DB); run(0x4DC); A = 15; run(0x4DD); atr(); run(0x4DE);
          run(0x4DF); A = 0; run(0x4E0); run(0x4E1); atr(); run(0x4E2); run(0x4E3); run(0x4E4); A = 15; atr(); run(0x4E5);
          run(0x4E6); if (decb()) { run(0x4E7); break; } run(0x4E7);
        }
        run(0x4E8, 0x4E9); lbl(0x4b); run(0x4EA); lda(0); run(0x4EB);
        if (adx(1)) { run(0x4EC); run(0x4ED); return false; } run(0x4EC);
      }
    },
    tone_flag_1() { run(0x435); run(0x4C0); A = 6; return H.tone_up_body(); },
    tone_up(a) { if (a !== undefined) A = a; run(0x436); run(0x4FD); return H.tone_up_body(); },
    tone_up_body() {
      run(0x4C1, 0x4C2); lbl(0x4b);
      for (;;) {
        run(0x4C3); exci(0);
        for (;;) {
          run(0x4C4); A = 0; atr(); run(0x4C5); run(0x4C6); A = 15; atr(); run(0x4C7); run(0x4C8); run(0x4C9);
          run(0x4CA); A = 0; atr(); run(0x4CB); run(0x4CC); A = 15; atr(); run(0x4CD);
          run(0x4CE); if (decb()) { run(0x4CF); break; } run(0x4CF);
        }
        run(0x4D0, 0x4D1); lbl(0x4b); run(0x4D2); lda(0); run(0x4D3);
        if (adx(1)) { run(0x4D4); run(0x4D5); return false; } run(0x4D4);
      }
    },
    debounce() {
      run(0x437); run(0x4BD); run(0x4B1); lb(0xc);
      for (;;) {
        run(0x4B2); A = 11;
        for (;;) { run(0x4B3); if (adx(1)) { run(0x4B4); break; } run(0x4B4); }
        run(0x4B5); if (decb()) { run(0x4B6); run(0x4B7); return false; } run(0x4B6);
      }
    },
    clear_row() {
      run(0x438);
      for (;;) { run(0x4AD); A = 0; run(0x4AE); if (excd(0)) { run(0x4AF); run(0x4B0); return false; } run(0x4AF); }
    },
    draw_screen() {
      run(0x439); run(0x480, 0x481); lbl(0x02); run(0x482); lda(0); run(0x483); ws(); run(0x484);
      if (tm(3)) run(0x485); else { run(0x485); wrr(); }
      run(0x486, 0x487); lbl(0x04);
      for (;;) { run(0x488); lda(0); run(0x489); dtw(); run(0x48A); if (incb()) { run(0x48B); break; } run(0x48B); }
      run(0x48C); A = 1; run(0x48D); wrr(); run(0x48E); lb(8); run(0x48F); lda(0); run(0x490);
      if (tm(3)) { run(0x491); run(0x492); ws(); run(0x493); } else { run(0x491); run(0x494); wrr(); }
      run(0x495); tw(); run(0x496); bp ^= 8;
      run(0x497, 0x498); lbl(0x03); run(0x499); lda(0); run(0x49A); ws(); run(0x49B);
      if (tm(3)) run(0x49C); else { run(0x49C); wrr(); }
      run(0x49D); incb();
      for (;;) { run(0x49E); lda(0); run(0x49F); dtw(); run(0x4A0); if (incb()) { run(0x4A1); break; } run(0x4A1); }
      run(0x4A2); lda(0); run(0x4A3); wrr(); run(0x4A4); incb(); run(0x4A5); lda(0); run(0x4A6);
      if (tm(3)) { run(0x4A7); run(0x4A8); ws(); run(0x4A9); } else { run(0x4A7); run(0x4AA); wrr(); }
      run(0x4AB); bp ^= 8; run(0x4AC); return false;
    },
    score_up() {
      run(0x43A); run(0x46D); lb(0xe); run(0x46E); C = 0; run(0x46F); A = 7; run(0x470);
      if (!addc()) { run(0x471); return H.score_up_digit(); }
      run(0x471); run(0x472); excd(0); run(0x473); A = 6; run(0x474);
      if (!addc()) { run(0x475); return H.score_up_digit(); }
      run(0x475); run(0x476); exc(0); run(0x477); return true;
    },
    score_up_digit() { run(0x478); adx(10); run(0x479); exc(0); run(0x47A); return false; },
    compare_count() { run(0x43B); run(0x47E); return H.compare_count_body(); },
    compare_count_body() {
      run(0x44B); lb(0xa); run(0x44C); lda(0); run(0x44D, 0x44E); lbl(0x06); run(0x44F);
      if (!tam()) { run(0x450); return false; }
      run(0x450); run(0x451); incb(); run(0x452); lda(0); run(0x453); lb(0xe); run(0x454);
      if (!tam()) { run(0x455); return false; }
      run(0x455); run(0x456); return true;
    },
    read_buttons() { run(0x43C); run(0x458); A = 11; return H.read_keys_body(); },
    read_game_keys() { run(0x43D); run(0x457); A = 7; run(0x458); return H.read_keys_body(); },
    read_keys_body() {
      atr(); run(0x459); run(0x45A); run(0x45B); kta(); run(0x45C);
      if (ta0()) { run(0x45D); run(0x45E); return true; }
      run(0x45D); run(0x45F); lb(0xc);
      for (;;) {
        run(0x460); A = 6;
        for (;;) { run(0x461); if (adx(1)) { run(0x462); break; } run(0x462); }
        run(0x463); if (decb()) { run(0x464); break; } run(0x464);
      }
      run(0x465); kta(); run(0x466);
      if (ta0()) { run(0x467); run(0x468); return true; }
      run(0x467); run(0x469); lb(9); run(0x46A); exc(0); run(0x46B); lda(0); run(0x46C); return false;
    },
    // ---- the routines on pages $00-$0F and $16 that are called (SSR n, TRS x)
    compare_best() {
      run(0x02D); C = 1; run(0x02E);
      if (tam()) { run(0x02F); run(0x030); incb(); run(0x031); lda(0); run(0x032, 0x033); lbl(0x07); run(0x034); }
      else { run(0x02F); run(0x035); lda(0); run(0x036, 0x037); lbl(0x06); }
      run(0x038); coma(); run(0x039);
      if (addc()) { run(0x03A); run(0x03B); return true; }
      run(0x03A); return false;
    },
    draw_pose() {
      run(0x040); lb(8); run(0x041); A = 5; run(0x042); exc(0); run(0x043, 0x044); lbl(0x02); run(0x045); A = 10; run(0x046); exc(0);
      run(0x047); lb(0xb); run(0x048);
      if (tm(0)) { run(0x049); run(0x04A, 0x04B); lbl(0x02); run(0x04C); sm(0); run(0x04D); rm(1); } else run(0x049);
      run(0x04E); lb(0xb); run(0x04F);
      if (tm(1)) { run(0x050); run(0x051); lb(8); run(0x052); sm(3); run(0x053); rm(2); } else run(0x050);
      run(0x054); lb(0xb); run(0x055);
      if (tm(2)) { run(0x056); run(0x057, 0x058); lbl(0x02); run(0x059); sm(2); run(0x05A); rm(3); } else run(0x056);
      run(0x05B); lb(0xb); run(0x05C);
      if (tm(3)) { run(0x05D); run(0x05E); lb(8); run(0x05F); sm(1); run(0x060); rm(0); } else run(0x05D);
      // draw_bars
      run(0x061); lb(0xf); run(0x062); lda(0); run(0x063, 0x064); lbl(0x08); run(0x065); sm(0); run(0x066);
      const BARS = [15, 7, 3];
      if (adx(11)) { run(0x067); laxRun(0x068, 0x06A, 0x068, BARS); return H.store_bars(); }
      run(0x067); run(0x06E); rm(0); run(0x06F); lb(0xf); run(0x070); A = 4; run(0x071);
      if (tam()) { run(0x072); run(0x073); laxRun(0x068, 0x06A, 0x068, BARS); return H.store_bars(); }
      run(0x072); run(0x074); A = 3; run(0x075);
      if (tam()) { run(0x076); run(0x077); laxRun(0x069, 0x06A, 0x068, BARS); return H.store_bars(); }
      run(0x076); run(0x078); A = 2; run(0x079);
      if (tam()) { run(0x07A); run(0x07B); laxRun(0x06A, 0x06A, 0x068, BARS); return H.store_bars(); }
      run(0x07A); run(0x07C); lda(0); run(0x07D); return H.store_bars();
    },
    store_bars() { run(0x06B); lb(4); run(0x06C); excd(0); run(0x06D); return false; },
    get_flag() {
      run(0x080); C = 1; run(0x081); run(0x082); lb(0xa); run(0x083);
      if (tm(0)) run(0x084); else { run(0x084); C = 0; }
      run(0x085); lda(0); run(0x086); const c1 = adx(1); run(0x087);
      const over = c1 ? false : adx(9);
      if (!over) {
        // row_for_tens, on page $03
        run(0x088); run(0x0C0); incb(); run(0x0C1);
        if (adx(2)) { run(0x0C2); run(0x0C3); lda(1); run(0x0C4); return H.read_pair(); }
        run(0x0C2); run(0x0C5);
        if (adx(2)) { run(0x0C6); run(0x0C7); lda(0); run(0x0C8); return H.read_pair(); }
        run(0x0C6); run(0x0C9); lda(3); run(0x0CA); return H.read_pair();
      }
      // over_60
      run(0x088); run(0x089); lda(0); run(0x08A);
      if (adx(8)) { run(0x08B); run(0x08C); incb(); run(0x08D); lda(0); }
      else { run(0x08B); run(0x0B9); incb(); run(0x0BA); lda(3); run(0x0BB); }
      // the ADX $F run: each step a jump into column_table when A was 0
      const COLS = [0, 5, 4, 1, 7, 9, 2, 6, 3, 8], JUMPS = [0x0A1, 0x0A2, 0x0A3, 0x0A4, 0x0A5, 0x0A6, 0x0A7, 0x0A8];
      for (let i = 0; i < 8; i++) {
        run(0x08E + 2 * i);
        if (!adx(15)) { run(0x08F + 2 * i); laxRun(JUMPS[i], 0x0A8, 0x09F, COLS); return H.read_pair(); }
        run(0x08F + 2 * i);
      }
      run(0x09E);
      if (!adx(15)) { laxRun(0x09F, 0x0A8, 0x09F, COLS); return H.read_pair(); }
      run(0x09F); laxRun(0x0A0, 0x0A8, 0x09F, COLS); return H.read_pair();
    },
    read_pair() {
      run(0x0A9); exbla(); run(0x0AA); lda(0); run(0x0AB);
      if (C !== 0) { run(0x0AC); return H.odd_pair(); }
      run(0x0AC); run(0x0AD); rm(0); run(0x0AE); rm(1); run(0x0AF);
      if (tm(2)) { run(0x0B0); run(0x0B1); sm(0); } else run(0x0B0);
      run(0x0B2);
      if (tm(3)) { run(0x0B3); run(0x0B4); sm(1); } else run(0x0B3);
      return H.odd_pair();
    },
    odd_pair() { run(0x0B5); rm(2); run(0x0B6); rm(3); run(0x0B7); exc(0); run(0x0B8); return false; },
    copy_time() {
      run(0x0CB, 0x0CC); lbl(0x44); run(0x0CD); lda(0); run(0x0CE);
      if (ta0()) { run(0x0CF); run(0x0D0); A = 11; } else run(0x0CF);
      for (;;) {
        run(0x0D1); rbm(); run(0x0D2);
        if (exci(0)) { run(0x0D3); run(0x0D4); return false; }
        run(0x0D3); run(0x0D5); sbm(); run(0x0D6); lda(0); run(0x0D7);
      }
    },
    count_down_bar() {
      run(0x0D8); lb(0xf); run(0x0D9); A = 15; run(0x0DA); add(); run(0x0DB); exc(0); run(0x0DC); lda(0); run(0x0DD);
      if (ta0()) { run(0x0DE); run(0x0DF); return true; }
      run(0x0DE); return false;
    },
    show_flag() { run(0x0E0); lb(0xb); run(0x0E1); exc(0); return H.index_to_bit(); },
    index_to_bit() {
      const BIT = [1, 2, 4, 8];
      run(0x0E2); A = 0; run(0x0E3);
      if (tam()) { run(0x0E4); laxRun(0x0E5, 0x0E8, 0x0E5, BIT); }
      else {
        run(0x0E4); run(0x0EB); A = 1; run(0x0EC);
        if (tam()) { run(0x0ED); run(0x0EE); laxRun(0x0E6, 0x0E8, 0x0E5, BIT); }
        else {
          run(0x0ED); run(0x0EF); A = 2; run(0x0F0);
          if (tam()) { run(0x0F1); run(0x0F2); laxRun(0x0E7, 0x0E8, 0x0E5, BIT); }
          else { run(0x0F1); laxRun(0x0E8, 0x0E8, 0x0E5, BIT); }
        }
      }
      run(0x0E9); exc(0); run(0x0EA); return false;
    },
    pick_random() { run(0x108); lb(9); run(0x109); exc(0); run(0x10A); rm(3); run(0x10B); rm(2); run(0x10C); return false; },
    tone_flag_4(a) {
      if (a === undefined) { run(0x10D); A = 1; }
      run(0x10E, 0x10F); lbl(0x4b);
      for (;;) {
        run(0x110); exci(0);
        for (;;) {
          run(0x111); A = 0; atr(); run(0x112); run(0x113); run(0x114); run(0x115); A = 15; atr(); run(0x116); run(0x117);
          run(0x118); if (decb()) { run(0x119); break; } run(0x119);
        }
        run(0x11A, 0x11B); lbl(0x4b); run(0x11C); lda(0); run(0x11D);
        if (adx(1)) { run(0x11E); run(0x11F); return false; } run(0x11E);
      }
    },
    tone_flag_3(a) {
      if (a === undefined) { run(0x120); A = 0; }
      run(0x121, 0x122); lbl(0x4b);
      for (;;) {
        run(0x123); exci(0);
        for (;;) {
          run(0x124); A = 0; atr(); run(0x125); run(0x126); run(0x127); run(0x128); A = 15; atr(); run(0x129);
          run(0x12A); if (decb()) { run(0x12B); break; } run(0x12B);
        }
        run(0x12C, 0x12D); lbl(0x4b); run(0x12E); lda(0); run(0x12F);
        if (adx(1)) { run(0x130); run(0x131); return false; } run(0x130);
      }
    },
  };
  // a call whose RTNS skips the instruction after it: returns the address to go on from
  const call = (site, f, ...a) => { run(site); return f(...a) ? 1 : 0; };

  // ---- page $00: waking, and the minutes after a game
  function wake_up() {
    run(0x000);
    if (TG(0x001)) { run(0x002); return tick_second; }
    run(0x002); run(0x003);
    if (H.read_game_keys()) { run(0x004); return wake_no_game_key; }
    run(0x004); return game_key_woke;
  }
  function tick_second() { run(0x008); if (H.add_second()) { run(0x009); return seconds_only; } run(0x009); return minute_went; }
  function wake_no_game_key() { run(0x005); run(0x006); run(0x007); return woke_no_key; }
  function to_clock_second() { run(0x00E); run(0x00F); run(0x010); return clock_second; }
  function seconds_only() {
    run(0x00A); lb(0xf); run(0x00B); lda(0); run(0x00C);
    if (ta0()) { run(0x00D); return to_clock_second; }
    run(0x00D); run(0x02A); run(0x02B); run(0x02C); return redraw_sleep;
  }
  function minute_went() {
    run(0x011); lb(0xf); run(0x012); lda(0); run(0x013);
    if (ta0()) { run(0x014); run(0x015); return to_clock_second; }
    run(0x014); run(0x016); run(0x017);
    if (H.count_down_bar()) { run(0x018); run(0x019); return to_clock_second; }
    run(0x018); return sleep_again;
  }
  function sleep_again() { run(0x01A, 0x01B); halt = true; return null; }
  function game_key_woke() {
    run(0x01C);
    if (tm(0)) { run(0x01D); return time_to_clock; }
    run(0x01D); run(0x027); run(0x028); run(0x029); return wake_for_game;
  }
  function time_to_clock() {
    run(0x01E, 0x01F); lbl(0x1c); run(0x020);
    if (tm(2)) { run(0x021); run(0x022); return wake_up; }
    run(0x021); run(0x023); sm(2); run(0x024); run(0x025); run(0x026); return show_clock;
  }

  // ---- page $04: score_100's bars, Game B's step delay
  function fanfare_bar() {
    run(0x100); run(0x101);
    if (H.count_down_bar()) { run(0x102); run(0x103); run(0x104); return new_game_counts; }
    run(0x102); run(0x105); run(0x106); run(0x107); return fanfare_tones;
  }
  function b_step_delay() {
    run(0x132); lb(0xc);
    for (;;) {
      run(0x133); A = 11;
      for (;;) { run(0x134); if (adx(1)) { run(0x135); break; } run(0x135); }
      run(0x136); if (decb()) { run(0x137); break; } run(0x137);
    }
    run(0x138); run(0x139); return b_bar_step;
  }

  // ---- page $05: a bar gone in Game B, a press in Game B, a miss
  function b_bar_out() {
    run(0x140); run(0x141);
    if (H.count_down_bar()) { run(0x142); run(0x143); return miss; }
    run(0x142); run(0x144); run(0x145); H.draw_pose(); run(0x146); H.draw_screen(); run(0x147); run(0x148); return b_bar_start;
  }
  function b_key() {
    run(0x149);
    if (H.test_held()) { run(0x14A); run(0x14B); run(0x14C); return b_wait; }
    run(0x14A); run(0x14D); sm(1); run(0x14E, 0x14F); lbl(0x03); run(0x150);
    if (!tam()) { run(0x151); return miss; }
    run(0x151); run(0x152); lda(0); run(0x153); lb(0xb); run(0x154); exc(0); run(0x155); run(0x156); return count_press;
  }
  function miss_show() { run(0x157); run(0x158); return miss_flags; }
  function miss() {
    run(0x15B);
    if (!tb()) { run(0x15C); return miss_show; }
    run(0x15C); run(0x15D, 0x15E); lbl(0x05); run(0x15F); A = 15; run(0x160); add(); run(0x161); exc(0); run(0x162); A = 0; run(0x163);
    if (tam()) { run(0x164); return game_over; }
    run(0x164); return miss_show;
  }
  function game_over() {
    run(0x165); lb(0xd); run(0x166);
    if (!tm(0)) { run(0x167); run(0x159); run(0x15A); return game_over_a; }
    run(0x167); run(0x168, 0x169); lbl(0x06); run(0x16A); lda(0); run(0x16B); lb(0xc); run(0x16C); run(0x16D);
    if (!H.compare_best()) { run(0x16E); return set_over; }
    run(0x16E); run(0x16F, 0x170); lbl(0x06); run(0x171); lda(0); run(0x172); lb(0xc); run(0x173); exc(0);
    run(0x174, 0x175); lbl(0x07); run(0x176); lda(0); run(0x177, 0x178); lbl(0x0c); run(0x179); exc(0); return set_over;
  }
  function set_over() { run(0x17A); lb(0xd); run(0x17B); sm(3); run(0x17C); run(0x17D); return miss_flags; }

  // ---- page $06: Game B's number and its timer
  function b_new_number() { run(0x180); A = 5; run(0x181); lb(0xf); run(0x182); exc(0); run(0x183); run(0x184); return new_round_370; }
  function b_show_number() {
    run(0x185); lb(9); run(0x186); lda(0); run(0x187, 0x188); lbl(0x03); run(0x189); exc(0); run(0x18A); run(0x18B); H.index_to_bit();
    run(0x18C); run(0x18D); return show_draw;
  }
  function b_key_down() { run(0x18E); run(0x18F); return b_key; }
  function b_wait() {
    run(0x190); H.tick(); run(0x191); run(0x192);
    if (!H.read_buttons()) { run(0x193); return b_key_down; }
    run(0x193); run(0x194);
    if (!H.test_held()) { run(0x195); return b_bar_start; }
    run(0x195); run(0x196); H.debounce(); run(0x197); kta(); run(0x198);
    if (!ta0()) { run(0x199); return b_wait; }
    run(0x199); run(0x19A); lb(0xd); run(0x19B); rm(1); run(0x19C); run(0x19D); return after_miss;
  }
  function b_bar_start() {
    run(0x19E, 0x19F); lbl(0x06); run(0x1A0); lda(0); run(0x1A1); const c1 = adx(1); run(0x1A2);
    const over = c1 ? false : adx(9);
    if (over) { run(0x1A3); run(0x1A4); A = 13; run(0x1A5); return b_set_ticks; }
    run(0x1A3); run(0x1A6); run(0x1A7); run(0x1A8); return b_speed;
  }
  function b_speed_20() { run(0x1A9); lda(0); run(0x1AA); adx(7); return b_set_ticks; }
  function b_set_ticks() { run(0x1AB, 0x1AC); lbl(0x4c); return b_step; }
  function b_step() {
    run(0x1AD); exc(0); run(0x1AE); H.tick(); run(0x1AF); run(0x1B0); kta(); run(0x1B1);
    if (!ta0()) { run(0x1B2); return b_wait; }
    run(0x1B2); run(0x1B3); run(0x1B4); return b_step_delay;
  }
  function b_bar_step() {
    run(0x1B5, 0x1B6); lbl(0x4c); run(0x1B7); lda(0); run(0x1B8);
    if (adx(1)) { run(0x1B9); run(0x1BA); run(0x1BB); return b_bar_out; }
    run(0x1B9); return b_step;
  }

  // ---- page $07: Game A's presses
  function key_index_34() {
    run(0x1C0); A = 4; run(0x1C1);
    if (tam()) { run(0x1C2); run(0x1C3); laxRun(0x1CB, 0x1CB, 0x1CA, [3, 2]); return a_check; }
    run(0x1C2); run(0x1C4); A = 8; run(0x1C5);
    if (tam()) { run(0x1C6); run(0x1C7); laxRun(0x1CA, 0x1CB, 0x1CA, [3, 2]); return a_check; }
    run(0x1C6); return a_wrong;
  }
  function a_wrong() { run(0x1C8); run(0x1C9); return miss; }
  function a_check() {
    run(0x1CC); exc(0); run(0x1CD); run(0x1CE); H.get_flag(); run(0x1CF); lb(9); run(0x1D0);
    if (!tam()) { run(0x1D1); return a_wrong; }
    run(0x1D1); return a_right;
  }
  function a_right() { run(0x1D2); lb(0xd); run(0x1D3); sm(2); run(0x1D4); run(0x1D5); return show_draw; }
  function a_next() {
    run(0x1D6);
    if (!H.compare_count()) { run(0x1D7); return a_more; }
    run(0x1D7); return count_press;
  }
  function count_press() {
    run(0x1D8);
    if (H.score_up()) { run(0x1D9); run(0x1DA); run(0x1DB); run(0x1DC); return score_100; }
    run(0x1D9); return count_to_score;
  }
  function count_to_score() {
    run(0x1DD); lb(0xa); run(0x1DE); lda(0); run(0x1DF, 0x1E0); lbl(0x06); run(0x1E1); exc(0);
    run(0x1E2); lb(0xe); run(0x1E3); lda(0); run(0x1E4, 0x1E5); lbl(0x07); run(0x1E6); exc(0); run(0x1E7); lb(0xd); run(0x1E8);
    if (tm(0)) { run(0x1E9); run(0x1EA); run(0x1EB); return show_draw; }
    run(0x1E9); run(0x1EC); lb(0xd); run(0x1ED); sm(2); run(0x1EE); H.draw_screen(); run(0x1EF); run(0x1F1); run(0x1F2); return a_tick_wait;
  }
  function a_more() {
    run(0x1F0);
    if (H.score_up()) throw new Error('a_more: the count went past 99 inside a round');
    run(0x1F1); run(0x1F2); return a_tick_wait;
  }
  function after_miss() {
    run(0x1F3); lb(0xd); run(0x1F4);
    if (tm(0)) { run(0x1F5); run(0x1F6); run(0x1F7); return b_new_number; }
    run(0x1F5); run(0x1F8); lb(0xd); run(0x1F9); sm(2); run(0x1FA, 0x1FB); lbl(0x1c); run(0x1FC); sm(0); run(0x1FD); run(0x1FE); return show_done;
  }

  // ---- page $08: the miss, the end, Game A's button
  function miss_flags() {
    run(0x200); lb(0xb); run(0x201); A = 15; run(0x202); exc(0); run(0x203); run(0x204); H.draw_pose(); run(0x205); H.draw_screen();
    run(0x206); lb(0xf); run(0x207); A = 2; run(0x208); exc(0); return miss_tone;
  }
  function miss_tone() {
    run(0x209); A = 12; run(0x20A); run(0x20B); H.tone_flag_3(A); run(0x20C); A = 13; run(0x20D); H.tone_up(A);
    if (!TG(0x20E)) { run(0x20F); run(0x210); return miss_tone; }
    run(0x20F); run(0x211); H.add_second(); run(0x212); run(0x213); run(0x214);
    if (H.count_down_bar()) { run(0x215); return miss_end; }
    run(0x215); return miss_tone;
  }
  function miss_end() {
    run(0x216); lb(0xd); run(0x217); rm(1); run(0x218); lb(0xd); run(0x219);
    if (tm(3)) { run(0x21A); run(0x21B); rm(3); run(0x21C); return over_sleep; }
    run(0x21A); run(0x21D); run(0x21E); return after_miss;
  }
  function over_sleep() {
    run(0x21F); A = 3; atr(); run(0x220); run(0x221); lb(0xf); run(0x222); A = 6; run(0x223); exc(0); run(0x224, 0x225); lbl(0x03);
    run(0x226); H.clear_cell(); run(0x227, 0x228); halt = true; return null;
  }
  function a_key() {
    run(0x229);
    if (H.test_held()) { run(0x22A); run(0x22B); run(0x22C); return a_tick_wait; }
    run(0x22A); run(0x22D); sm(1); run(0x22E); lb(0xb); run(0x22F); exc(0); run(0x230); lb(9); run(0x231); A = 1; run(0x232);
    if (tam()) { run(0x233); laxRun(0x234, 0x235, 0x234, [0, 1]); run(0x236); run(0x237); return a_check; }
    run(0x233); run(0x238); A = 2; run(0x239);
    if (tam()) { run(0x23A); run(0x23B); laxRun(0x235, 0x235, 0x234, [0, 1]); run(0x236); run(0x237); return a_check; }
    run(0x23A); run(0x23C); run(0x23D); return key_index_34;
  }

  // ---- page $09: Game A's input, Game A's best
  function a_key_found() { run(0x240); run(0x241); return a_key; }
  function to_show_done_draw() { run(0x242); run(0x243); return show_done_draw; }
  function a_wait() {
    run(0x244);
    if (!H.read_buttons()) { run(0x245); return a_key_found; }
    run(0x245); run(0x246);
    if (!H.test_held()) { run(0x247); return a_bar_start; }
    run(0x247); run(0x248); H.debounce(); run(0x249); kta(); run(0x24A);
    if (!ta0()) { run(0x24B); return a_tick_wait; }
    run(0x24B); run(0x24C); lb(0xd); run(0x24D); rm(1); run(0x24E); run(0x24F); return a_input_start;
  }
  function a_tick_wait() { run(0x250); H.tick(); run(0x251); run(0x252); return a_wait; }
  function a_bar_start() { run(0x253, 0x254); lbl(0x4c); run(0x255); A = 4; return a_step; }
  function a_step() {
    run(0x256); exc(0); run(0x257); H.tick(); run(0x258); run(0x259); kta(); run(0x25A);
    if (!ta0()) { run(0x25B); return a_wait; }
    run(0x25B); run(0x25C); A = 13; run(0x25D); H.delay();
    run(0x25E, 0x25F); lbl(0x4c); run(0x260); lda(0); run(0x261);
    if (!adx(1)) { run(0x262); return a_step; }
    run(0x262); run(0x263); run(0x264);
    if (H.count_down_bar()) { run(0x265); run(0x266); run(0x267); return miss; }
    run(0x265); return to_show_done_draw;
  }
  function game_over_a() {
    run(0x268, 0x269); lbl(0x06); run(0x26A); lda(0); run(0x26B); lb(0); run(0x26C); run(0x26D);
    if (H.compare_best()) {
      run(0x26E); run(0x26F, 0x270); lbl(0x06); run(0x271); lda(0); run(0x272); lb(0); run(0x273); exc(0);
      run(0x274, 0x275); lbl(0x07); run(0x276); lda(0); run(0x277, 0x278); lbl(0x01); run(0x279); exc(0);
    } else { run(0x26E); }
    run(0x27A); run(0x27B); return set_over;
  }

  // ---- page $0A: the flag's tone, the end of the show
  function play_tone() {
    run(0x280);
    if (!adx(15)) { run(0x281); run(0x289); H.tone_flag_1(); run(0x28A); return after_tone; }
    run(0x281); run(0x282);
    if (!adx(15)) { run(0x283); run(0x28B); H.tone_flag_2(); run(0x28C); return after_tone; }
    run(0x283); run(0x284);
    if (!adx(15)) { run(0x285); run(0x28D); run(0x28E); H.tone_flag_3(); return after_tone; }
    run(0x285); run(0x286); run(0x287); H.tone_flag_4(); run(0x288); return after_tone;
  }
  function after_tone() {
    run(0x28F); lb(0xd); run(0x290);
    if (tm(0)) { run(0x291); run(0x292); run(0x293); return b_wait; }
    run(0x291); run(0x294); lb(0xd); run(0x295);
    if (tm(2)) { run(0x296); run(0x297); rm(2); run(0x298); run(0x299); return a_next; }
    run(0x296); run(0x29A); A = 9; run(0x29B); H.delay(); run(0x29C);
    if (H.compare_count()) { run(0x29D); run(0x29E); return show_done; }
    run(0x29D); return show_more;
  }
  function show_more() {
    run(0x29F);
    if (H.score_up()) throw new Error('show_more: the count went past 99 inside a show');
    run(0x2A0); run(0x2A1); return show_next;
  }
  function show_done() { run(0x2A2); lb(0xe); run(0x2A3); H.clear_cell(); run(0x2A4); H.clear_cell(); return a_input_start; }
  function a_input_start() {
    run(0x2A5); lb(0xd); run(0x2A6);
    if (tm(2)) { run(0x2A7); run(0x2A8); A = 0; } else { run(0x2A7); A = 5; run(0x2A8); }
    run(0x2A9); lb(0xf); run(0x2AA); exc(0); run(0x2AB); lb(0xb); run(0x2AC); H.clear_cell(); return show_done_draw;
  }
  function show_done_draw() {
    run(0x2AD); run(0x2AE); H.draw_pose(); run(0x2AF); H.draw_screen(); run(0x2B0); lb(0xd); run(0x2B1);
    if (tm(2)) { run(0x2B2); run(0x2B3); rm(2); run(0x2B4); run(0x2B5); run(0x2B6); return pause_then; }
    run(0x2B2); run(0x2B7); run(0x2B8); return a_wait;
  }

  // ---- page $0B: adding the round's flag (even tens), the show
  function add_flag_even() {
    const VAL = [4, 8, 12];
    run(0x2C0); A = 4; run(0x2C1);
    if (tam()) { run(0x2C2); run(0x2C3); run(0x2C4); H.get_flag(); laxRun(0x2C5, 0x2C7, 0x2C5, VAL); return write_even; }
    run(0x2C2); run(0x2CA); A = 8; run(0x2CB);
    if (tam()) { run(0x2CC); run(0x2CD); run(0x2CE); H.get_flag(); run(0x2CF); laxRun(0x2C6, 0x2C7, 0x2C5, VAL); return write_even; }
    run(0x2CC); run(0x2D0); run(0x2D1); H.get_flag(); run(0x2D2); laxRun(0x2C7, 0x2C7, 0x2C5, VAL); return write_even;
  }
  function add_flag_0() { run(0x2D3); run(0x2D4); H.get_flag(); run(0x2D5); A = 0; run(0x2D6); return write_even; }
  function write_even() { run(0x2C8); run(0x2C9); return write_flag; }
  function show_next() {
    run(0x2D7); lb(0xb); run(0x2D8); H.clear_cell(); run(0x2D9, 0x2DA); lbl(0x03); run(0x2DB); H.clear_cell();
    run(0x2DC); run(0x2DD); H.draw_pose(); run(0x2DE); H.draw_screen(); run(0x2DF); A = 8; run(0x2E0); H.delay();
    run(0x2E1); H.tick(); run(0x2E2); run(0x2E3); lb(0xd); run(0x2E4);
    if (tm(0)) { run(0x2E5); run(0x2E6); run(0x2E7); return b_show_number; }
    run(0x2E5); run(0x2E8); run(0x2E9); H.get_flag(); run(0x2EA); run(0x2EB); H.show_flag(); return show_draw;
  }
  function show_draw() {
    run(0x2EC); run(0x2ED); H.draw_pose(); run(0x2EE); H.draw_screen(); run(0x2EF); H.tick(); run(0x2F0); run(0x2F1); A = 12; run(0x2F2); H.delay();
    run(0x2F3); lb(0xd); run(0x2F4);
    if (tm(0)) { run(0x2F5); run(0x2F6); lb(9); run(0x2F7); lda(0); run(0x2F8); }
    else { run(0x2F5); run(0x2F9); run(0x2FA); H.get_flag(); }
    run(0x2FB); run(0x2FC); return play_tone;
  }

  // ---- page $0C: a new round in Game A
  function round_start() {
    run(0x300);
    if (tm(0)) { run(0x301); run(0x302); run(0x303); return show_next; }
    run(0x301); return add_flag;
  }
  function add_flag() {
    run(0x304); lb(0xa); run(0x305); lda(0); run(0x306); const c1 = adx(1); run(0x307);
    const over = c1 ? false : adx(9);
    if (over) { run(0x308); run(0x309); return after_write; }
    run(0x308); run(0x30A);
    if (tm(0)) { run(0x30B); run(0x30C); lb(9); run(0x30D); lda(0); run(0x30E); return add_flag_odd; }
    run(0x30B); run(0x30F); lb(9); run(0x310); lda(0); run(0x311); add(); run(0x312); add(); run(0x313); add(); run(0x314); exc(0); run(0x315); lda(0); run(0x316);
    if (ta0()) { run(0x317); run(0x318); run(0x319); return add_flag_0; }
    run(0x317); run(0x33D); run(0x33E); return add_flag_even;
  }
  function add_flag_odd() {
    const VAL = [0, 1, 2, 3];
    run(0x31A); A = 0; run(0x31B);
    if (tam()) { run(0x31C); run(0x31D); run(0x31E); H.get_flag(); laxRun(0x31F, 0x322, 0x31F, VAL); return odd_add; }
    run(0x31C); run(0x32B); A = 1; run(0x32C);
    if (tam()) { run(0x32D); run(0x32E); run(0x32F); H.get_flag(); run(0x330); laxRun(0x320, 0x322, 0x31F, VAL); return odd_add; }
    run(0x32D); run(0x331); A = 2; run(0x332);
    if (tam()) { run(0x333); run(0x334); run(0x335); H.get_flag(); run(0x336); laxRun(0x321, 0x322, 0x31F, VAL); return odd_add; }
    run(0x333); run(0x337); A = 3; run(0x338);
    if (tam()) { run(0x339); run(0x33A); run(0x33B); H.get_flag(); run(0x33C); laxRun(0x322, 0x322, 0x31F, VAL); return odd_add; }
    run(0x339); run(0x33D); run(0x33E); return add_flag_even;
  }
  function odd_add() { run(0x323); C = 0; run(0x324); if (addc()) { run(0x325); return after_write; } return write_flag; }
  function write_flag() { run(0x325); exc(0); return after_write; }
  function after_write() { run(0x326); lb(0xe); run(0x327); H.clear_cell(); run(0x328); H.clear_cell(); run(0x329); run(0x32A); return show_next; }

  // ---- page $0D: the start of a game
  function show_best() { run(0x340); lda(0); run(0x341, 0x342); lbl(0x07); run(0x343); exc(0); run(0x344); run(0x345); H.draw_pose(); run(0x346); H.draw_screen(); run(0x347); return hold_wait; }
  function start_b() {
    run(0x348); lb(0xd); run(0x349); sm(0); run(0x34A); lb(0xc); run(0x34B); lda(0); run(0x34C, 0x34D); lbl(0x06); run(0x34E); exc(0);
    run(0x34F, 0x350); lbl(0x0c); run(0x351); return show_best;
  }
  function hold_wait() {
    run(0x352);
    if (!H.read_game_keys()) { run(0x353); return hold_tick; }
    run(0x353); run(0x354); H.debounce(); run(0x355); kta(); run(0x356);
    if (!ta0()) { run(0x357); return hold_tick; }
    run(0x357); run(0x358); return new_game;
  }
  function hold_tick() { run(0x359); H.tick(); run(0x35A); run(0x35B); return hold_wait; }
  function new_game() { run(0x35C, 0x35D); lbl(0x05); run(0x35E); A = 3; run(0x35F); exc(0); return new_game_counts; }
  function new_game_counts() {
    run(0x360); lb(0xe); run(0x361); H.clear_cell(); run(0x362); H.clear_cell(); run(0x363, 0x364); lbl(0x08); run(0x365); sm(1);
    run(0x366); decb(); run(0x367); H.clear_cell(); run(0x368); H.clear_cell(); run(0x369); lb(0xd); run(0x36A);
    if (tm(0)) { run(0x36B); run(0x36C); run(0x36D); return after_miss; }
    run(0x36B); return new_round;
  }
  function new_round() { run(0x36E); lb(0xf); run(0x36F); H.clear_cell(); return new_round_370; }
  function new_round_370() {
    run(0x370); lb(0xb); run(0x371); H.clear_cell(); run(0x372); run(0x373); H.draw_pose(); run(0x374); H.draw_screen(); run(0x375); H.tick(); run(0x376);
    dta(); run(0x377, 0x378); run(0x379); run(0x37A); H.pick_random(); run(0x37B); lb(0xd); run(0x37C); run(0x37D); return round_start;
  }

  // ---- page $0E: setting the time, leaving the setting
  function set_key() {
    run(0x380);
    if (adx(12)) { run(0x381); run(0x382); run(0x383); return setting_buttons; }
    run(0x381); run(0x384);
    if (!H.test_held()) { run(0x385); run(0x397); sm(1); run(0x398); return set_step; }
    run(0x385); dta(); run(0x386, 0x387); run(0x388);
    if (adx(12)) { run(0x389); return set_step; }
    run(0x389); run(0x395); run(0x396); return setting_buttons;
  }
  function set_step() {
    idiv(); run(0x38A); run(0x38B); lb(9); run(0x38C);
    if (tm(0)) { run(0x38D); run(0x38E); H.add_hour(); }
    else { run(0x38D); run(0x393); H.add_minute(); run(0x394); }
    run(0x38F); run(0x390); H.copy_time(); run(0x391); run(0x392); return setting_draw;
  }
  function leave_setting() {
    idiv(); run(0x399); run(0x39A);
    if (TG(0x39B)) run(0x39C); else run(0x39C);
    return leave_clear;
  }
  function leave_clear() {
    run(0x39D); lb(0xf); run(0x39E); H.clear_cell(); run(0x39F); lb(0xb); run(0x3A0); H.clear_cell(); run(0x3A1); lb(9); run(0x3A2);
    if (tm(0)) { run(0x3A3); run(0x3A4); run(0x3A5); return time_to_clock; }
    run(0x3A3); return start_game;
  }
  function start_game() {
    run(0x3A6, 0x3A7); lbl(0x08); run(0x3A8); rm(1); run(0x3A9); lb(0xd); run(0x3AA); rm(0); run(0x3AB, 0x3AC); lbl(0x04);
    for (;;) { run(0x3AD); A = 11; run(0x3AE); if (exci(0)) { run(0x3AF); break; } run(0x3AF); }
    run(0x3B0); lb(9); run(0x3B1);
    if (tm(2)) {
      run(0x3B2); run(0x3B3); lb(0); run(0x3B4); lda(0); run(0x3B5, 0x3B6); lbl(0x06); run(0x3B7); exc(0); run(0x3B8, 0x3B9); lbl(0x01);
      run(0x3BA); run(0x3BB); return show_best;
    }
    run(0x3B2); run(0x3BC); run(0x3BD); return start_b;
  }

  // ---- page $0F: power on and the time's setting
  function power_on() {
    run(0x3C0); run(0x3C1); A = 15; atr(); run(0x3C2); run(0x3C3); mx = 0; A = 0; run(0x3C4); run(0x3C5);
    if (!tb()) { run(0x3C6); run(0x3C8); run(0x3C9); run(0x3CA); return lcd_test; }
    run(0x3C6); run(0x3C7); return clear_all;
  }
  function clear_all() {
    run(0x3CB, 0x3CC); lbl(0x0c); run(0x3CD); H.clear_row(); run(0x3CE, 0x3CF); lbl(0x1c); run(0x3D0); H.clear_row();
    run(0x3D1, 0x3D2); lbl(0x2c); run(0x3D3); H.clear_row(); run(0x3D4); lb(0xf); run(0x3D5); H.clear_row();
    run(0x3D6, 0x3D7); lbl(0x4c); run(0x3D8); H.clear_row(); run(0x3D9); run(0x3DA); run(0x3DB); return set_start;
  }
  function setting_screen() {
    run(0x3DC); lb(0xb); run(0x3DD); A = 3; run(0x3DE); exc(0); run(0x3DF); A = 1; run(0x3E0); bp = A; run(0x3E1); run(0x3E2); H.copy_time();
    run(0x3E3); run(0x3E4); H.draw_pose(); return setting_draw;
  }
  function setting_draw() { run(0x3E5); H.draw_screen(); return setting_loop; }
  function setting_loop() {
    run(0x3E6);
    if (!H.read_game_keys()) { run(0x3E7); return setting_done; }
    run(0x3E7); return setting_buttons;
  }
  function setting_buttons() {
    run(0x3E8);
    if (!H.read_buttons()) { run(0x3E9); return set_key_found; }
    run(0x3E9); run(0x3EA);
    if (!H.test_held()) { run(0x3EB); return setting_loop; }
    run(0x3EB); run(0x3EC); H.debounce(); run(0x3ED); kta(); run(0x3EE);
    if (!ta0()) { run(0x3EF); return setting_buttons; }
    run(0x3EF); run(0x3F0); lb(0xd); run(0x3F1); rm(1); run(0x3F2); return setting_loop;
  }
  function set_key_found() { run(0x3F3); lb(9); run(0x3F4); exc(0); run(0x3F5); lda(0); run(0x3F6); run(0x3F7); return set_key; }
  function setting_done() { run(0x3F8, 0x3F9); lbl(0x03); run(0x3FA); H.clear_cell(); run(0x3FB); run(0x3FC); return leave_setting; }

  // ---- page $14: the clock's second, a game from the clock
  function clock_second() {
    run(0x500, 0x501); lbl(0x08); run(0x502); sm(1); run(0x503); lb(0xb); run(0x504);
    if (tm(0)) { run(0x505); run(0x506); A = 2; run(0x507); return store_flag; }
    run(0x505); run(0x508);
    if (tm(1)) { run(0x509); run(0x50A); A = 8; run(0x50B); return store_flag; }
    run(0x509); run(0x50C);
    if (tm(3)) { run(0x50D); run(0x50E); A = 4; run(0x50F); return store_flag; }
    run(0x50D); run(0x510); A = 1; return store_flag;
  }
  function store_flag() { run(0x511); exc(0); return copy_redraw; }
  function copy_redraw() { run(0x512); run(0x513); run(0x514); H.copy_time(); run(0x515); return redraw_sleep; }
  function redraw_sleep() { run(0x516); run(0x517); run(0x518); H.draw_pose(); run(0x519); run(0x51A); H.draw_screen(); return sleep_keys; }
  function sleep_keys() { run(0x51B); A = 3; atr(); run(0x51C); run(0x51D, 0x51E); halt = true; return null; }
  function show_clock() { run(0x51F); lb(0xf); run(0x520); H.clear_cell(); run(0x521); H.clear_cell(); run(0x522); return copy_redraw; }
  function wake_for_game() {
    run(0x523, 0x524); lbl(0x1c); run(0x525); rm(2); run(0x526); A = 0; run(0x527); bp = A; run(0x528); A = 6; run(0x529); H.delay();
    run(0x52A); A = 1; run(0x52B); bp = A; run(0x52C); run(0x52D); run(0x52E); return leave_clear;
  }

  // ---- page $15: woken with no key, the pause
  function woke_no_key() {
    run(0x540); lb(0xf); run(0x541); lda(0); run(0x542);
    if (ta0()) { run(0x543); return back_to_sleep; }
    run(0x543); return over_buttons;
  }
  function back_to_sleep() { run(0x544); run(0x545); return sleep_keys; }
  function over_buttons() {
    run(0x546); H.tick(); run(0x547); run(0x548);
    if (!H.read_buttons()) { run(0x549); return over_button; }
    run(0x549); run(0x54A); H.debounce(); run(0x54B); kta(); run(0x54C);
    if (!ta0()) { run(0x54D); return over_buttons; }
    run(0x54D); run(0x54E); lb(0xd); run(0x54F); rm(1); run(0x550); return back_to_sleep;
  }
  function over_button() {
    run(0x551);
    if (H.test_held()) { run(0x552); run(0x553); return back_to_sleep; }
    run(0x552); run(0x554); sm(1); run(0x555); lb(0xb); run(0x556); exc(0); run(0x557); run(0x558); run(0x559); H.draw_pose();
    run(0x55A); run(0x55B); H.draw_screen(); run(0x55C); return over_buttons;
  }
  function pause_then() {
    run(0x55D); A = 0; run(0x55E); H.delay(); run(0x55F); A = 0; run(0x560); H.delay(); run(0x561, 0x562); lbl(0x1c); run(0x563);
    if (tm(0)) { run(0x564); run(0x565); rm(0); run(0x566); run(0x567); run(0x568); return show_next; }
    run(0x564); run(0x569); run(0x56A); run(0x56B); return new_round;
  }

  // ---- page $16: 100 points
  function score_100() {
    run(0x580); lb(0xd); run(0x581); rm(1); run(0x582, 0x583); lbl(0x1c); run(0x584); sm(1); run(0x585); lb(0xd); run(0x586);
    if (tm(0)) { run(0x587); run(0x588); lb(0xc); run(0x589); } else { run(0x587); run(0x58A); lb(0); }
    run(0x58B); A = 9; run(0x58C); exci(0); run(0x58D); A = 9; run(0x58E); exc(0);
    run(0x58F, 0x590); lbl(0x07); run(0x591); H.clear_cell(); run(0x592); H.clear_cell(); run(0x593); A = 12; run(0x594); lb(0xb); run(0x595); exc(0);
    run(0x596); run(0x597); run(0x598); H.draw_pose(); run(0x599); run(0x59A); H.draw_screen(); run(0x59B); lb(0xf); run(0x59C); A = 3; run(0x59D); exc(0);
    return fanfare_tones;
  }
  function fanfare_tones() {
    run(0x59E); A = 12; run(0x59F); run(0x5A0); run(0x5A1); H.tone_flag_4(A); run(0x5A2); run(0x5A3); A = 12; run(0x5A4); run(0x5A5); run(0x5A6); H.tone_flag_3(A);
    run(0x5A7); run(0x5A8); A = 11; run(0x5A9); H.tone_6(A); run(0x5AA); A = 13; run(0x5AB); H.tone_up(A);
    if (!TG(0x5AC)) { run(0x5AD); run(0x5AE); return fanfare_tones; }
    run(0x5AD); run(0x5AF); H.add_second(); run(0x5B0); run(0x5B1); run(0x5B2); run(0x5B3); return fanfare_bar;
  }

  // ---- page $17: power on, Game B's speed, the screen test
  function set_start() {
    run(0x5C0, 0x5C1); lbl(0x44); run(0x5C2); A = 1; run(0x5C3); exci(0); run(0x5C4); sm(1); run(0x5C5, 0x5C6); lbl(0x08); run(0x5C7); sm(1);
    run(0x5C8, 0x5C9); lbl(0x03); run(0x5CA); A = 15; run(0x5CB); exc(0); run(0x5CC); lb(0xf); run(0x5CD); A = 5; run(0x5CE); exc(0);
    run(0x5CF); run(0x5D0); run(0x5D1); return setting_screen;
  }
  function b_speed() {
    run(0x5D2);
    if (adx(4)) { run(0x5D3); run(0x5D4); run(0x5D5); run(0x5D6); return b_speed_20; }
    run(0x5D3); run(0x5D7);
    if (adx(1)) { run(0x5D8); run(0x5D9); A = 2; return b_speed_set; }
    run(0x5D8); run(0x5DD); A = 11; run(0x5DE); H.delay(); run(0x5DF); A = 0; run(0x5E0); return b_speed_set;
  }
  function b_speed_set() { run(0x5DA); run(0x5DB); run(0x5DC); return b_set_ticks; }
  function lcd_test() {
    run(0x5E1); lb(8);
    for (;;) { run(0x5E2); A = 15; run(0x5E3); if (excd(0)) { run(0x5E4); break; } run(0x5E4); }
    run(0x5E5, 0x5E6); lbl(0x04);
    for (;;) { run(0x5E7); A = 8; run(0x5E8); if (exci(0)) { run(0x5E9); break; } run(0x5E9); }
    run(0x5EA); H.draw_screen(); return lcd_test_wait;
  }
  function lcd_test_wait() {
    run(0x5EB);
    if (!tb()) { run(0x5EC); return lcd_test_wait; }
    run(0x5EC); run(0x5ED); run(0x5EE); run(0x5EF); return clear_all;
  }

  // ---- the driver
  const FN = { wake_up, tick_second, wake_no_game_key, to_clock_second, seconds_only, minute_went, sleep_again, game_key_woke, time_to_clock,
    fanfare_bar, b_step_delay, b_bar_out, b_key, miss_show, miss, game_over, set_over, b_new_number, b_show_number, b_key_down, b_wait,
    b_bar_start, b_speed_20, b_set_ticks, b_step, b_bar_step, key_index_34, a_wrong, a_check, a_right, a_next, count_press, count_to_score,
    a_more, after_miss, miss_flags, miss_tone, miss_end, over_sleep, a_key, a_key_found, to_show_done_draw, a_wait, a_tick_wait, a_bar_start,
    a_step, game_over_a, play_tone, after_tone, show_more, show_done, a_input_start, show_done_draw, add_flag_even, add_flag_0, write_even,
    show_next, show_draw, round_start, add_flag, add_flag_odd, odd_add, write_flag, after_write, show_best, start_b, hold_wait, hold_tick,
    new_game, new_game_counts, new_round, new_round_370, set_key, set_step, leave_setting, leave_clear, start_game, power_on, clear_all,
    setting_screen, setting_draw, setting_loop, setting_buttons, set_key_found, setting_done, clock_second, store_flag, copy_redraw,
    redraw_sleep, sleep_keys, show_clock, wake_for_game, woke_no_key, back_to_sleep, over_buttons, over_button, pause_then, score_100,
    fanfare_tones, set_start, b_speed, b_speed_set, lcd_test, lcd_test_wait };
  const NAME = new Map(Object.entries(FN).map(([k, f]) => [f, k]));
  // the lockstep's checkpoints: the blocks at the top of every loop the program can stay in
  const CHECKPOINTS = new Map([[wake_up, 0x000], [setting_loop, 0x3E6], [setting_buttons, 0x3E8], [hold_wait, 0x352], [a_wait, 0x244],
    [a_step, 0x256], [b_wait, 0x190], [b_step, 0x1AD], [over_buttons, 0x546], [lcd_test_wait, 0x5EB]]);
  g.CHECKPOINTS = [...CHECKPOINTS.values()];
  // single routines for the pages' widgets, run on a copy made for them (io.buzz hears the tones)
  g.sub = { get_flag: H.get_flag, tone_flag_1: H.tone_flag_1, tone_flag_2: H.tone_flag_2, tone_flag_3: () => H.tone_flag_3(), tone_flag_4: () => H.tone_flag_4(),
    miss_tone_once() { A = 12; H.tone_flag_3(A); A = 13; H.tone_up(A); }, draw_pose: H.draw_pose, draw_screen: H.draw_screen };
  let next = null;
  g.save = () => ({ A, C, BM, BL, R, T, div, gamma, halt, out1, bp, mx, M: Array.from(M), W: Array.from(W), Wp: Array.from(Wp), next: next ? NAME.get(next) : null });
  g.load = st => { ({ A, C, BM, BL, R, T, div, gamma, halt, out1, bp, mx } = st); M.set(st.M); W.set(st.W); Wp.set(st.Wp); next = st.next ? FN[st.next] : null; };
  function sleepStep(limit) {
    // asleep: the chip wakes on a key of a row R selects or on the 1 Hz flag, a cycle later, at wake_up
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
  // ACL, and power on: the chip's reset (sm5a.js reset)
  g.reset = function () { halt = false; div &= 0x3f; gamma = 1; bp = 1; R = 0xf; next = power_on; };
  g.reset();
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
  Object.defineProperty(g, 'div', { get: () => div });
  Object.defineProperty(g, 'halt', { get: () => halt });
  return g;
}
if (typeof module !== 'undefined') module.exports = { FlagmanPort };
