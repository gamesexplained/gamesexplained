// The battles and Doomdark's armies ($E297-$EC8C, $EDD9, $FD99): the random numbers, the gathering
// of everything at a square into two lists of units, a battle fought blow by blow, its results, and
// the night's march of the 128 armies, each by its orders.
(function (root) {
'use strict';
const G = root.LOMGroups = root.LOMGroups || {};

G.battle = function (P) {
  const M = P.M, def = P.def, w = P.w, setw = P.setw;
  const b8 = v => v & 255;

  // random: the refresh register plus a byte of memory, whose address moves on by the frame counter
  def(0xFD99, 'random', () => {
    const lo = P.irqByte(0x5C78), hi = P.irqByte(0x5C79);
    const de = lo | hi << 8;
    const hl = (w(0xFF5D) + de) & 0xFFFF;
    const a = b8(P.readR() + P.readAt(hl));
    setw(0xFF5D, hl);
    return { a, hl, de };
  });

  // The lists of units: four bytes each, the striking side's at ($DBFC), worked on at $DC02-$DC05
  // (men, hit chance, kills, who), the other side's at ($DBFE), at $DC06-$DC09 (men, defence,
  // kills, who)
  const entry = (list, index) => (w(list) + 4 * M[index]) & 0xFFFF;
  const copy4 = (from, to) => { for (let k = 0; k < 4; k++) M[(to + k) & 0xFFFF] = M[(from + k) & 0xFFFF]; };
  def(0xE406, 'load_friend', () => { copy4(entry(0xDBFC, 0xDC0A), 0xDC02); return {}; });
  def(0xE40B, 'store_friend', () => { copy4(0xDC02, entry(0xDBFC, 0xDC0A)); return {}; });
  def(0xE410, 'load_enemy', () => { copy4(entry(0xDBFE, 0xDC0B), 0xDC06); return {}; });
  def(0xE415, 'store_enemy', () => { copy4(0xDC06, entry(0xDBFE, 0xDC0B)); return {}; });

  // strike_men: B blows, each hitting at chance C; a hit on a unit whose defence the blow beats
  // kills one of its men (in fives), and a unit left with none goes to the end of its list.
  // Returns done: true when the other side has no unit left (the game's RET from inside the loop).
  def(0xE348, 'strike_men', r => {
    let b = r.b & 255;
    const c = r.c & 255;
    do {
      if (P.random().a < c) {
        M[0xDC0B] = P.divide({ hl: P.random().a, a: M[0xDC01] }).a;
        P.load_enemy();
        if (M[0xDC07] < P.random().a) {
          if (M[0xDC04] !== 0xFF) M[0xDC04]++;
          M[0xDC06] = b8(M[0xDC06] - 1);
          P.store_enemy();
          if (M[0xDC06] === 0) {
            const n = b8(M[0xDC01] - 1);
            M[0xDC01] = n;
            if (n === 0) return { done: true };
            if (M[0xDC0B] !== n) {
              const keep = [M[0xDC06], M[0xDC07], M[0xDC08], M[0xDC09]];
              let a = M[0xDC0B];
              do {
                a = b8(a + 1);
                M[0xDC0B] = a;
                P.load_enemy();
                M[0xDC0B] = b8(M[0xDC0B] - 1);
                P.store_enemy();
                a = b8(M[0xDC0B] + 1);
              } while (a !== M[0xDC01]);
              M[0xDC06] = keep[0]; M[0xDC07] = keep[1]; M[0xDC08] = keep[2]; M[0xDC09] = keep[3];
              M[0xDC0B] = a;
              P.store_enemy();
            }
          }
        }
      }
      b = b8(b - 1);
    } while (b !== 0);
    return { done: false };
  });
  // strike: every unit of the striking list strikes once for each of its men
  def(0xE324, 'strike', () => {
    if (M[0xDC00] === 0 || M[0xDC01] === 0) return {};
    M[0xDBF3] = 0xFF;
    let a = 0;
    do {
      M[0xDC0A] = a;
      P.load_friend();
      if (M[0xDC02] !== 0) {
        if (P.strike_men({ b: M[0xDC02], c: M[0xDC03] }).done) return {};
        if (M[0xDBF3] !== 0xFF) return {};
        P.store_friend();
      }
      a = b8(M[0xDC0A] + 1);
    } while (a !== M[0xDC00]);
    return {};
  });
  // lords_strike: each lord at the battle strikes as many blows as his strength, hitting at
  // chance energy + 128, his kills recorded at $FF6F
  def(0xE41F, 'lords_strike', () => {
    if (M[0xDC0C] === 0) return {};
    let a = 0;
    do {
      M[0xDBF3] = a;
      if (M[0xDC01] === 0) return {};
      P.load_lord_here();
      M[0xDC04] = 0;
      P.strike_men({ b: M[0xFF75], c: b8(M[0xFF74] + 0x80) });
      M[0xFF6F] = M[0xDC04];
      P.store_lord();
      a = b8(M[0xDBF3] + 1);
    } while (a !== M[0xDC0C]);
    return {};
  });
  def(0xE8A1, 'strike_and_swap', () => {
    P.strike();
    const b = M[0xDC00];
    M[0xDC00] = M[0xDC01]; M[0xDC01] = b;
    const hl = w(0xDBFC);
    setw(0xDBFC, w(0xDBFE)); setw(0xDBFE, hl);
    return {};
  });
  def(0xE89E, 'strike_both', () => { P.strike_and_swap(); return P.strike_and_swap(); });

  // say_object_name: entry $DD04 of the names table at $EE2A
  def(0xE49A, 'say_object_name', () => P.append_tokens({ hl: w(0xEE2A + ((2 * M[0xDD04]) & 255)) }));

  // The armies' records ($6A00, four bytes): worked on at $DC0D-$DC10, orders at $DC11, riders $DC12
  const armyAddress = () => (0x6A00 + 4 * M[0xDC1A]) & 0xFFFF;
  def(0xE559, 'load_army', () => {
    copy4(armyAddress(), 0xDC0D);
    const x = M[0xDC0D];
    M[0xDC0D] = x & 0x3F; M[0xDC11] = x & 0xC0;
    const y = M[0xDC0E];
    M[0xDC0E] = y & 0x3F; M[0xDC12] = y & 0x80;
    return {};
  });
  def(0xE57E, 'store_army', () => {
    M[0xDC0D] |= M[0xDC11];
    M[0xDC0E] |= M[0xDC12];
    copy4(0xDC0D, armyAddress());
    return {};
  });
  def(0xE59A, 'load_point', () => { copy4((0x6840 + 4 * M[0xDC1B]) & 0xFFFF, 0xDC13); return {}; });
  const garrisonAddress = () => 0x6774 + 2 * M[0xDC1C];
  def(0xE5A9, 'load_stronghold', () => {
    M[0xDC1B] = M[0xDC1C];
    P.load_point();
    M[0xDC1D] = M[0xDC13]; M[0xDC1E] = M[0xDC14];
    const hl = garrisonAddress();
    M[0xDC17] = M[hl] & 0x03;
    M[0xDC19] = M[hl] & 0x04;
    M[0xDC18] = M[hl + 1];
    return {};
  });
  def(0xE5DB, 'store_stronghold', () => {
    const hl = garrisonAddress();
    M[hl] = M[0xDC17] | M[0xDC19];
    M[hl + 1] = M[0xDC18];
    return {};
  });
  // add_doomdark_men: A men to his warriors at the place ($DD05) when D is 0, else his riders ($DD07)
  def(0xEDD9, 'add_doomdark_men', r => {
    const at = (r.d & 255) === 0 ? 0xDD05 : 0xDD07;
    setw(at, w(at) + (r.a & 255));
    return {};
  });

  // distance: |B - D| + |C - E|
  def(0xE86E, 'distance', r => {
    let a = b8(r.b - r.d);
    if ((r.b & 255) < (r.d & 255)) a = b8(-a);
    const l = a;
    a = b8(r.c - r.e);
    if ((r.c & 255) < (r.e & 255)) a = b8(-a);
    return { a: b8(a + l), b: r.b & 255, c: r.c & 255, d: r.d & 255, e: r.e & 255 };
  });
  // distance_from_lord: from the lord in the working copy to ($FF13, $FF14)
  def(0xE865, 'distance_from_lord', () =>
    P.distance({ c: M[0xFF60], b: M[0xFF61], e: M[0xFF13], d: M[0xFF14] }));
  // ice_fear: the fear at the place ($DCF5)
  def(0xE7FD, 'ice_fear', () => {
    M[0xFF57] = 1;
    P.load_lord();
    let a;
    if (M[0xFF73] === 0) a = 0x7F;
    else {
      const d = P.distance_from_lord();
      const crown = { e: M[0xDCF8], d: M[0xDCF9] };
      if (d.a === 0) {                                    // ice_fear_morkin
        const k = P.distance({ b: d.b, c: d.c, d: crown.d, e: crown.e }).a;
        const bc = b8(k + k) * 2;
        setw(0xDCF5, 0x01FF - bc);
        M[0xFF57] = 0;
        return {};
      }
      a = P.distance({ b: d.b, c: d.c, d: crown.d, e: crown.e }).a;
    }
    setw(0xDCF5, a);
    M[0xFF57] = 0;
    P.load_lord();
    a = M[0xFF73] !== 0 ? P.distance_from_lord().a : 0x7F;
    setw(0xDCF5, w(0xDCF5) + a + 0x30 + M[0xDCF7]);
    M[0xFF57] = 0;
    return {};
  });

  // army_unit: a lord's riders or warriors as a unit of his side, hit chance D + bonuses, halved, + 24
  def(0xE7A4, 'army_unit', r => {
    let d = b8(r.a + M[0xDC20]);
    if (M[0xFF15] === 2 && M[0xFF67] >= 0x0F) d = b8(d + 0x40);
    M[0xDC03] = b8((d >> 1) + 0x18);
    M[0xDC04] = 0;
    P.store_friend();
    M[0xDC0A] = b8(M[0xDC0A] + 1);
    return {};
  });
  // enemy_unit: a unit of Doomdark's, its defence the stronghold's bonus plus the fear / 5 (warriors)
  // or / 4 (riders)
  def(0xE7D4, 'enemy_unit', r => {
    const q = P.divide({ hl: w(0xDCF5), a: (r.a & 255) === 0 ? 5 : 4 }).hl;
    M[0xDC07] = b8(M[0xDC21] + (q & 255));
    P.store_enemy();
    M[0xDC0B] = b8(M[0xDC0B] + 1);
    return {};
  });
  def(0xE73F, 'gather_army', () => {
    M[0xDC09] = M[0xDC1A];
    M[0xDC06] = M[0xDC0F];
    P.add_doomdark_men({ a: M[0xDC0F], d: M[0xDC12] });
    M[0xDC08] = 0;
    return P.enemy_unit({ a: M[0xDC12] });
  });
  def(0xE75C, 'gather_lord', () => {
    const hl = w(0xDCF3);
    M[hl] = M[0xFF57];
    setw(0xDCF3, hl + 1);
    M[0xDC0C] = b8(M[0xDC0C] + 1);
    if (M[0xFF68] !== 0) {
      M[0xDC02] = M[0xFF68];
      M[0xDC05] = M[0xFF57] | 0x40;
      P.army_unit({ a: b8(M[0xDC1F] + M[0xFF69]) });
    }
    if (M[0xFF6A] !== 0) {
      M[0xDC02] = M[0xFF6A];
      M[0xDC05] = M[0xFF57];
      P.army_unit({ a: M[0xFF6B] });
    }
    return {};
  });
  // gather_stronghold: the garrison of stronghold $DC1C, a unit of Doomdark's or of the other list
  def(0xE6D1, 'gather_stronghold', () => {
    const e = M[0xFF15] === 1 ? 0x20 : 0x10;
    if (M[0xDC17] === 0) {
      M[0xDC21] = e;
      M[0xDC09] = M[0xDC1C] | 0x80;
      M[0xDC06] = M[0xDC18];
      P.add_doomdark_men({ a: M[0xDC18], d: M[0xDC19] });
      M[0xDC08] = 0;
      return P.enemy_unit({ a: M[0xDC19] });
    }
    M[0xDC05] = M[0xDC1C] | 0x80;
    M[0xDC20] = e;
    M[0xDC02] = M[0xDC18];
    M[0xDC04] = 0;
    M[0xDC03] = M[0xDC19] === 0 ? 0x40 : 0x60;
    P.store_friend();
    M[0xDC0A] = b8(M[0xDC0A] + 1);
    return {};
  });
  // gather: everything at the place $FF27
  def(0xE5ED, 'gather', () => {
    M[0xFF13] = M[0xFF27]; M[0xFF14] = M[0xFF28];
    P.read_map();
    M[0xDC1F] = M[0xFF15] === 0 ? 0x20 : 0x40;
    setw(0xDCF3, 0xDAEB);
    setw(0xDBFE, 0x5B00);
    setw(0xDBFC, 0x5B80);
    setw(0xDD05, 0); setw(0xDD07, 0);
    for (const a of [0xDC20, 0xDC21, 0xDC0C, 0xFF57, 0xDC0A, 0xDC0B, 0xDC1C, 0xDC1A]) M[a] = 0;
    P.ice_fear();
    const b = M[0xFF13], c = M[0xFF14];
    do {
      P.load_stronghold();
      if (M[0xDC18] !== 0 && M[0xDC1D] === b && M[0xDC1E] === c) { P.gather_stronghold(); break; }
      M[0xDC1C] = b8(M[0xDC1C] + 1);
    } while (M[0xDC1C] !== 0x66);
    do {
      P.load_army();
      if (M[0xDC0F] !== 0 && M[0xDC0D] === b && M[0xDC0E] === c) P.gather_army();
      M[0xDC1A] = b8(M[0xDC1A] + 1);
    } while (M[0xDC1A] !== 0x80);
    do {
      P.load_lord();
      if (M[0xFF73] !== 0 && M[0xFF7B] === 0 && M[0xFF60] === b && M[0xFF61] === c) P.gather_lord();
      M[0xFF57] = b8(M[0xFF57] + 1);
    } while (M[0xFF57] !== 0x20);
    M[0xDC01] = M[0xDC0B];
    M[0xDC00] = M[0xDC0A];
    M[0xDCFE] = b8(M[0xDC0C] + M[0xDC0A]);
    M[0xDCFF] = b8(M[0xDC0B] + M[0xDC0A]);
    return {};
  });
  def(0xEEF4, 'gather_ahead', () => { M[0xFF27] = M[0xFF4C]; M[0xFF28] = M[0xFF4D]; return P.gather(); });

  // garrison_result: the garrison's men (at least 4) and its side after the battle
  def(0xE99E, 'garrison_result', r => {
    M[0xDC1C] = r.a & 0x7F;
    P.load_stronghold();
    let e = r.e & 255;
    const out = M[0xDCFC];
    if (out === 0xC8) {
      if (M[0xDC17] !== 0) { M[0xDC17] = 0; e = 0x32; }
    } else if (out !== 0) {
      if (M[0xDC17] === 0) { M[0xDC17] = 1; e = 0x28; }
    }
    M[0xDC18] = e === 0 ? 4 : e;
    return P.store_stronghold();
  });
  // set_shield: the lord's figure from his type and whether he is on horseback
  def(0xEA83, 'set_shield', () => {
    const c = b8(b8(M[0xFF7C] - 1) << 1);
    M[0xFF67] = M[0xEA9A + b8(M[0xFF7D] + c)];
    return {};
  });
  // fight_alone: a lord fights for his life; on horseback he may lose his horse
  def(0xE9DE, 'fight_alone', () => {
    const life = M[0xFF73];
    if (life === 0) return {};
    if (M[0xFF7D] !== 0) {
      M[0xFF7D] = P.random().a & 1;
      P.set_shield();
    }
    const b = P.random().a;
    const c = b8((M[0xFF74] >> 1) - 0x40);
    if (b8(life + c) >= b) return {};
    M[0xFF73] = 0;
    return {};
  });
  // lords_flee: after a defeat each lord there fights for his life and flees a square
  def(0xEA0C, 'lords_flee', () => {
    if (M[0xDC0C] === 0) return {};
    let a = 0;
    do {
      M[0xDBF3] = a;
      P.load_lord_here();
      P.fight_alone();
      if (M[0xFF73] !== 0) {
        do {
          M[0xFF29] = P.random().a & 7;
          P.find_ahead();
          M[0xFF13] = M[0xFF4C]; M[0xFF14] = M[0xFF4D];
          M[0xFF60] = M[0xFF4C]; M[0xFF61] = M[0xFF4D];
          P.read_map();
        } while (M[0xFF15] === 0x0A);
      }
      P.store_lord();
      a = b8(M[0xDBF3] + 1);
    } while (a !== M[0xDC0C]);
    return {};
  });
  def(0xEA50, 'lords_after_battle', () => {
    if (M[0xDC0C] === 0) return {};
    let a = 0;
    do {
      M[0xDBF3] = a;
      P.load_lord_here();
      M[0xFF72] = M[0xDCFC];
      M[0xFF6C] = M[0xFF46];
      M[0xFF74] = M[0xFF74] >= 0x14 ? M[0xFF74] - 0x14 : 0;
      P.store_lord();
      a = b8(M[0xDBF3] + 1);
    } while (a !== M[0xDC0C]);
    return {};
  });
  // battle_results: the outcome, each unit's men and losses, the strongholds' sides
  def(0xE8C1, 'battle_results', () => {
    M[0xDCFC] = M[0xDC01] === 0 ? 0x9F : M[0xDC00] === 0 ? 0xC8 : 0;
    M[0xDC0A] = 0; M[0xDC0B] = 0;
    if (M[0xDCFA] !== 0) {
      let b = M[0xDCFA];
      do {
        P.load_friend();
        const e = M[0xDC02], c = M[0xDC05];
        if (c >= 0x80) P.garrison_result({ a: c, e });
        else {
          const d = c & 0x40;
          M[0xFF57] = c & 0x1F;
          P.load_lord();
          const men = M[0xDC02];
          if (d === 0) {
            M[0xFF6E] = b8(M[0xFF6A] - men); M[0xFF6A] = men; M[0xFF71] = M[0xDC04];
            M[0xFF6B] = M[0xFF6B] >= 0x18 ? M[0xFF6B] - 0x18 : 0;
          } else {
            M[0xFF6D] = b8(M[0xFF68] - men); M[0xFF68] = men; M[0xFF70] = M[0xDC04];
            M[0xFF69] = M[0xFF69] >= 0x18 ? M[0xFF69] - 0x18 : 0;
          }
        }
        P.store_lord();
        M[0xDC0A] = b8(M[0xDC0A] + 1);
        b = b8(b - 1);
      } while (b !== 0);
    }
    let b = M[0xDCFB];
    do {
      P.load_enemy();
      const e = M[0xDC06], a = M[0xDC09];
      if (a >= 0x80) P.garrison_result({ a, e });
      else {
        M[0xDC1A] = a;
        P.load_army();
        M[0xDC0F] = M[0xDC06];
        P.store_army();
      }
      M[0xDC0B] = b8(M[0xDC0B] + 1);
      b = b8(b - 1);
    } while (b !== 0);
    P.lords_after_battle();
    if (M[0xDCFC] !== 0xC8) return {};
    return P.lords_flee();
  });
  // battle_domain_message: "The bloody sword of battle brings death in the domain of <domain>"
  def(0xEDF1, 'battle_domain_message', () => {
    M[0xDD09] = b8(M[0xDD09] + 1);
    if (M[0xDD09] === 1) P.append_tokens({ hl: 0xEE1A });
    else P.append({ a: 0x87 });
    P.append({ a: 0x40 });
    M[0xFF17] = M[0xFF46];
    P.say_domain();
    return P.print_buffer();
  });
  // battle: the lords strike, then each side twice, then the results
  def(0xE87D, 'battle', () => {
    M[0xFF46] = M[0xFF17];
    M[0xDCFA] = M[0xDC00];
    M[0xDCFB] = M[0xDC01];
    P.lords_strike();
    P.strike_both();
    P.strike_both();
    P.battle_results();
    return P.battle_domain_message();
  });

  // write_map: the square at ($FF13, $FF14) back to the two maps
  def(0xEAA8, 'write_map', () => {
    let hl = P.map_address({ c: M[0xFF13], b: M[0xFF14] }).hl;
    M[hl] = b8((M[0xFF16] << 4) + M[0xFF15]);
    hl = (hl + 0x0F40) & 0xFFFF;
    M[hl] = M[0xFF19] | M[0xFF17] | M[0xFF18];
    return {};
  });
  // army_on_plains: plains (15) become plains with an army (14) when A is not 0, and back
  def(0xEC48, 'army_on_plains', r => {
    const b = (r.a & 255) !== 0 ? 0x0E : 0x0F;
    if (M[0xFF15] < 0x0E) return {};
    M[0xFF15] = b;
    return P.write_map();
  });
  def(0xEACF, 'load_marching_army', () => {
    M[0xDC1A] = M[0xDCFD];
    P.load_army();
    M[0xFF13] = M[0xDC0D]; M[0xFF14] = M[0xDC0E];
    return P.read_map();
  });
  // the army stops for the night ($EAF9)
  const halt = () => { P.load_marching_army(); P.army_on_plains({ a: 1 }); M[0xDD00] = 8; return {}; };

  // step_towards: the direction ($FF29) for a step towards $DBF5, or 8 for none
  def(0xE297, 'step_towards', () => {
    let b = 0, c = 0;
    if (M[0xDBF5] !== M[0xFF27]) b = M[0xDBF5] < M[0xFF27] ? 0xFF : 1;
    if (M[0xDBF6] !== M[0xFF28]) c = M[0xDBF6] < M[0xFF28] ? 0xFF : 1;
    let a = 0;
    for (;;) {
      M[0xFF29] = a;
      const t = 0xFA31 + 2 * a;
      if (M[t] === b && M[t + 1] === c) break;
      a++;
      if (a === 8) break;
    }
    a = M[0xFF29];
    M[0xDBF7] = a; M[0xDBF8] = a;
    M[0xDBF9] = (a - 1) & 7;
    M[0xDBFA] = (a + 1) & 7;
    let t;
    for (let k = 8; k > 0; k--) {
      M[0xFF29] = M[0xDBF7 + (P.random().a & 3)];
      P.find_ahead();
      M[0xFF13] = M[0xFF4C]; M[0xFF14] = M[0xFF4D];
      P.read_map();
      t = M[0xFF15];
      if (t !== 0 && t !== 2 && t !== 0x0A) return {};
    }
    if (t === 0x0A) M[0xFF29] = 8;
    return {};
  });
  // march_step: a step in the direction $FF29, unless the square ahead holds 31 units of Doomdark's
  def(0xEB4E, 'march_step', () => {
    if (M[0xFF29] === 8) return halt();
    M[0xFF27] = M[0xFF4C]; M[0xFF28] = M[0xFF4D];
    P.gather();
    if (M[0xDC01] >= 0x1F) return halt();
    P.load_marching_army();
    P.army_on_plains({ a: b8(M[0xDD01] - 1) });
    M[0xDD01] = b8(M[0xDCFF] + 1);
    M[0xDC0D] = M[0xFF27]; M[0xDC0E] = M[0xFF28];
    P.store_army();
    P.load_marching_army();
    let b = 2;
    if (M[0xFF15] === 0 || M[0xFF15] === 2) b = 8;
    if (M[0xDC12] !== 0) b >>= 1;
    M[0xDD00] = b8(M[0xDD00] + b);
    return P.army_on_plains({ a: M[0xDD00] });
  });
  // army_step_to: a step towards the place at $DC13, or stop there
  def(0xEAE2, 'army_step_to', () => {
    const l = M[0xDC13], h = M[0xDC14];
    if (M[0xDC0E] === h && M[0xDC0D] === l) return halt();
    M[0xDBF5] = l; M[0xDBF6] = h;
    P.step_towards();
    return P.march_step();
  });
  def(0xEBA4, 'march_on_stronghold', () => {
    M[0xDC1B] = M[0xDC10];
    P.load_point();
    M[0xFF13] = M[0xDC13]; M[0xFF14] = M[0xDC14];
    P.read_map();
    if (M[0xFF19] === 0) return halt();
    return P.army_step_to();
  });
  def(0xEBC1, 'wander', () => {
    do {
      M[0xFF29] = P.random().a & 7;
      P.find_ahead();
      M[0xFF13] = M[0xFF4C]; M[0xFF14] = M[0xFF4D];
      P.read_map();
    } while (M[0xFF15] === 0x0A);
    return P.march_step();
  });
  def(0xEC07, 'hunt_step', () => { M[0xDC13] = M[0xFF60]; M[0xDC14] = M[0xFF61]; return P.army_step_to(); });
  // hunt_lord: the lord $DC10, or Luxor when he is dead, or Morkin; with both dead the game's
  // loop never ends
  def(0xEBDF, 'hunt_lord', () => {
    M[0xFF57] = M[0xDC10];
    P.load_lord();
    if (M[0xFF73] !== 0) return P.hunt_step();
    let a = 0;
    for (let k = 0; ; k++) {
      M[0xDC10] = a; M[0xFF57] = a;
      P.store_army();
      P.load_lord();
      if (M[0xFF73] !== 0) return P.hunt_step();
      a = 1;
      if (k > 2) throw new Error('hunt_lord: Luxor and Morkin are both dead, and the game goes round this loop for ever');
    }
  });
  def(0xEC10, 'patrol', () => {
    M[0xDC1B] = M[0xDC10];
    P.load_point();
    if (M[0xDC0D] === M[0xDC13] && M[0xDC0E] === M[0xDC14]) {
      let b = M[0xDC15];
      if (P.random().a >= 0x80) b = M[0xDC16];
      M[0xDC10] = b; M[0xDC1B] = b;
      P.store_army();
      P.load_point();
    }
    return P.army_step_to();
  });
  // army_step: one step of the army $DCFD
  def(0xEB07, 'army_step', () => {
    P.load_marching_army();
    if (M[0xDC0F] === 0) { M[0xDD00] = 8; return {}; }
    if (M[0xFF19] !== 0) return halt();
    for (let a = 0; a < 8; a++) {
      M[0xFF29] = a;
      P.find_ahead();
      M[0xFF13] = M[0xFF4C]; M[0xFF14] = M[0xFF4D];
      P.read_map();
      if (M[0xFF19] !== 0) return P.march_step();
    }
    switch (M[0xDC11]) {
      case 0x00: return P.march_on_stronghold();
      case 0x40: return P.wander();
      case 0x80: return P.hunt_lord();
      default: return P.patrol();
    }
  });
  // move_armies: each of the 128 armies steps until it has used six points
  def(0xEC5D, 'move_armies', () => {
    for (let n = 0; n < 0x80; n++) {
      M[0xDCFD] = n; M[0xDC1A] = n;
      P.load_army();
      M[0xFF27] = M[0xDC0D]; M[0xFF28] = M[0xDC0E];
      P.gather();
      M[0xDD01] = M[0xDCFF];
      M[0xDD00] = 0;
      do P.army_step(); while (M[0xDD00] < 6);
    }
    return {};
  });
};
})(typeof window !== 'undefined' ? window : globalThis);
