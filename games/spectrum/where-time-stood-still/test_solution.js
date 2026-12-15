'use strict';
// The Solution page held to the game, from the committed listings' bytes:
// 1. The score table: each event's LD B,n followed by a call or jump to add_percent (bank 3
//    $E4A0), and a kill's hundredths through $E4A6 (15, then 25 for types $18-$1B or 10 for the
//    other big ones), match the page's table.
// 2. The end's bonus (bank 3 $E910): the whole percent, under 60 taken as 60 (CP $3C), taken from
//    100 and divided by four (RRA, RRA, AND $1F), added for each character with the leader. The
//    page's sums (65 ends at 97, 50 at 90, 68 and 64 at 100, 25 alone at 35) and its list of the
//    percents that end at exactly 100 come from that rule.
// 3. What each puzzle takes: the compact (object $0B) at the village, the ham (9) at the arm, the
//    dynamite ($10) at the boulders, the jewel ($0A) at the altar; the plank that breaks only for
//    type 3, Clive (main $92A6); the pass that only the leader may step on (main $9283).
// 4. The zones' areas (bank 3 $FB1E): the village, the arm and the capture's place, the altar and
//    the boulders are in the areas the page names; the arm's hold places for its throwing frames 6
//    and 7 ($FFCE) lie outside its zones, and a fall of seven or more kills the leader (main $9199).
// 5. The objects as the game loads them (bank 3 $ECD8): the wreck's five in area 13, the
//    compact with Gloria and the watch with Dirk, the dynamite, the can opener and the ammunition in
//    area 8, the ham with the tribe and the jewel in area 2.
// 6. The pictures the page shows are in reference/ at the size the page gives them.
//   node games/spectrum/where-time-stood-still/test_solution.js
const path = require('path'), fs = require('fs');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const B3 = g.listing('parts/bank-03/listing.json').ram;
const MN = g.listing('parts/main/listing.json').ram;
const page = g.read('solution.html');
const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const bytes = (L, a, want) => want.every((b, i) => L[a + i] === b);
const has = (s, why) => { if (!text.includes(s)) fail('the page does not say "' + s + '"' + (why ? ' (' + why + ')' : '')); };
const hex = a => '$' + a.toString(16).toUpperCase();

// 1. the score table
{
  // LD B,n then CALL, JP or (the first visit, once) CALL Z to add_percent ($E4A0): the whole percent the event adds
  const adds = a => {
    if (B3[a] !== 0x06) { fail(hex(a) + ' is not LD B,n'); return null; }
    if (!([0xCD, 0xC3, 0xCC].includes(B3[a + 2]) && B3[a + 3] === 0xA0 && B3[a + 4] === 0xE4)) { fail(hex(a) + ' is not followed by add_percent'); return null; }
    return B3[a + 1];
  };
  const events = [
    ['The first visit to the village', 0xFCFA, '%'],
    ['A gift to the tribe', 0xFD09, '%'],
    ["The gift is Gloria's compact", 0xFD13, '% more'],
    ['The ham, given to the arm', 0xFE12, '%'],
    ['Clive, hauled up the rope', 0xE590, '%'],
    ['The boulders, blown off the ramp', 0xFCA0, '%'],
    ['A companion, captured by the tribe', 0xFEBA, '%'],
    ['The jewel, given back at the altar', 0xFEE4, '%'],
  ];
  const rows = new Map([...page.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map(m => [m[1], m[2]]));
  let sum = 0;
  for (const [name, a, tail] of events) {
    const n = adds(a);
    if (n === null) continue;
    sum += n;
    if (rows.get(name) !== n + tail) fail('the table gives "' + name + '" ' + rows.get(name) + ', and ' + hex(a) + ' adds ' + n + tail);
  }
  if (sum !== 65) fail('the events add up to ' + sum + '%, and the page says 65%');
  has('apart from the shots adds up to 65%');
  // a kill: 25 or 10 hundredths more for the big ones (LD BC,$1904 / LD BC,$0A02 before CALL $E4A6), then 15 ($C849)
  if (!bytes(B3, 0xC83A, [0x01, 0x04, 0x19, 0xFE, 0x1C]) || !bytes(B3, 0xC841, [0x01, 0x02, 0x0A]) || !bytes(B3, 0xC846, [0xCD, 0xA6, 0xE4]))
    fail('the big ones\' extra hundredths are not 25 below type $1C and 10 from it ($C83A)');
  if (!bytes(B3, 0xC849, [0x06, 0x0F, 0xCD, 0xA6, 0xE4])) fail('a kill does not add 15 hundredths ($C849)');
  const kill = rows.get('A creature or a tribesman, shot dead');
  const want = '0.15%, or ' + ((15 + 25) / 100).toFixed(2) + '% for a tyrannosaur and ' + ((15 + 10) / 100).toFixed(2) + '% for the other big beasts';
  if (kill !== want) fail('the table gives a kill "' + kill + '", and the code "' + want + '"');
  if (!fails) console.log('the score table: ' + events.map(e => B3[e[1] + 1]).join(' + ') + ' = ' + sum + '%, and a kill 0.15%, 0.40% or 0.25%');
}

// 2. the end's bonus
{
  const f0 = fails;
  // the whole percent (tens and units) at least 60, from 100, over four
  if (!bytes(B3, 0xE93C, [0xFE, 0x3C, 0x30, 0x02, 0x3E, 0x3C, 0xD6, 0x64, 0xED, 0x44, 0x1F, 0x1F, 0xE6, 0x1F])) fail('$E93C is not the bonus rule (at least 60, from 100, over four)');
  // each of the four characters adds it when within_reach answers Z ($E951-$E966)
  if (!bytes(B3, 0xE94B, [0x01, 0x00, 0x04]) || !bytes(B3, 0xE954, [0xCD, 0x7C, 0xFB]) || !bytes(B3, 0xE95F, [0xCD, 0xA0, 0xE4])) fail('$E94B is not a loop over four characters adding the bonus');
  const end = (whole, n) => whole + n * ((100 - Math.max(whole, 60)) >> 2);
  const sums = [[65, 4, 97, 'the game ends at 97%'], [50, 4, 90, 'the game ends at 90%'], [68, 4, 100, '68 plus four bonuses of 8 is 100'], [64, 4, 100, '64% ends at 100%'], [65, 4, 97, '65% ends at 97%'], [25, 1, 35, 'the game ends at 35%']];
  for (const [w, n, want, words] of sums) {
    if (end(w, n) !== want) fail(w + '% with ' + n + ' at the pass ends at ' + end(w, n) + ', and the page says ' + want);
    has(words);
  }
  const hundred = []; for (let w = 0; w < 100; w++) if (end(w, 4) === 100) hundred.push(w);
  if (hundred.join() !== '60,64,68,72,76,80,84,88,92,96') fail('the percents that end at 100 are ' + hundred.join(', '));
  has('Exactly 100% needs a whole percent of 60, 64, 68 and so on, up to 96');
  if (fails === f0) console.log('the end: a bonus of (100 - max(whole, 60)) / 4 for each with the leader; 100 from ' + hundred.join(', '));
}

// 3. what each puzzle takes
{
  const f0 = fails;
  if (!bytes(B3, 0xFD0F, [0xFE, 0x0B])) fail('the village does not ask for object $0B, the compact ($FD0F)');
  if (!bytes(B3, 0xFDC6, [0xFE, 0x09])) fail('the arm does not ask for object 9, the ham ($FDC6)');
  if (!bytes(B3, 0xFF9F, [0xFE, 0x10])) fail('the boulders\' place does not ask for object $10, the dynamite ($FF9F)');
  if (!bytes(B3, 0xFED2, [0xFE, 0x0A])) fail('the altar does not ask for object $0A, the jewel ($FED2)');
  if (!bytes(MN, 0x92A6, [0x1A, 0xFE, 0x03, 0x20])) fail('the plank ($92A6) does not break for type 3, Clive, alone');
  if (!bytes(MN, 0x9284, [0x3A, 0x0A, 0x8D, 0xBE, 0xC2, 0x25, 0x95])) fail('the pass ($9283) is not for the leader alone');
  has('One plank of the bridge in area 14 breaks under Clive, and under no one else.');
  has('only the leader can step onto it');
  if (fails === f0) console.log('the puzzles: the compact, the ham, the dynamite, the jewel; the plank for Clive; the pass for the leader');
}

// 4. the zones, the arm's throw and the fall
{
  const f0 = fails;
  const zone = n => { const a = 0xFB1E + 5 * n; return { area: B3[a], a0: B3[a + 1] * 4, a1: B3[a + 2] * 4, d0: B3[a + 3] * 4, d1: B3[a + 4] * 4 }; };
  const where = [[0, 5, 'The village, area 5'], [1, 5, 'The cliff path, area 5'], [2, 5, 'The cliff path, area 5'], [3, 6, 'They start at one place in area 6'], [4, 2, 'The captive is taken to the altar in area 2'], [5, 7, 'The ramp, area 7']];
  for (const [n, area, words] of where) {
    if (zone(n).area !== area) fail('zone ' + n + ' is in area ' + zone(n).area + ', and the page says area ' + area);
    has(words);
  }
  // the arm holds the leader at an across from $FFCE by its frame; frames 6 and 7 put him
  // outside zones 1 and 2, off the path
  const holds = []; for (let f = 0; f < 8; f++) holds.push(B3[0xFFCE + 2 * f] | B3[0xFFCF + 2 * f] << 8);
  const z1 = zone(1), z2 = zone(2);
  for (const f of [6, 7]) if (holds[f] >= Math.min(z1.a0, z2.a0)) fail('frame ' + f + ' holds the leader at across ' + holds[f] + ', inside the zones');
  for (const f of [0, 1, 2, 3, 4, 5]) if (holds[f] < z1.a0 || holds[f] > z1.a1 + 2) fail('frame ' + f + ' holds the leader at across ' + holds[f] + ', outside zone 1');
  // a drop of seven or more: the leader's state becomes 8, dead ($9199 CP 7, $91B0 LD (HL),8)
  if (!bytes(MN, 0x9199, [0xFE, 0x07]) || !bytes(MN, 0x91B0, [0x36, 0x08])) fail('main $9199 is not the deadly fall of seven or more');
  has('The drop is far too high to survive');
  if (fails === f0) console.log('the zones: village, arm, capture, altar, boulders in areas 5, 5, 6, 2, 7; the throw at across ' + holds[6] + ', below zone 1 from ' + z1.a0);
}

// 5. the objects as the game loads them: +1 an area, or $20 plus the character carrying it, or $27 the tribe
{
  const f0 = fails;
  const at = n => B3[0xECD8 + 7 * n + 1];
  const objects = [[0, 13, 'the bag'], [2, 13, 'a tin'], [5, 13, 'the bottle'], [13, 13, 'the rope'], [14, 13, 'the first aid kit'],
    [11, 0x21, "Gloria's compact"], [12, 0x22, "Dirk's watch"], [16, 8, 'the dynamite'], [7, 8, 'the can opener'], [8, 8, 'the ammunition'],
    [9, 0x27, 'the ham, held by the tribe'], [10, 2, 'the jewel']];
  for (const [n, want, name] of objects) {
    if (B3[0xECD8 + 7 * n] !== n) fail('object record ' + n + ' carries number ' + B3[0xECD8 + 7 * n]);
    if (at(n) !== want) fail(name + ' (object ' + n + ') starts at ' + hex(at(n)) + ', and the page puts it at ' + hex(want));
  }
  has('Pick up what lies around the plane: the bag, a tin, the bottle, the rope and the first aid kit. Gloria already carries her compact, and Dirk his watch.');
  has('Pick up the dynamite. The can opener and the ammunition lie beside it.');
  if (fails === f0) console.log('the objects: five at the wreck, the compact and the watch carried, three in area 8, the ham with the tribe, the jewel in area 2');
}

// 6. the pictures
{
  const f0 = fails;
  for (const m of page.matchAll(/<img src="(reference\/[^"]+\.png)"[^>]*width="(\d+)" height="(\d+)"/g)) {
    const file = path.join(__dirname, m[1]);
    if (!fs.existsSync(file)) { fail(m[1] + ' is missing'); continue; }
    const b = fs.readFileSync(file);
    const w = b.readUInt32BE(16), h = b.readUInt32BE(20);
    if (w !== +m[2] || h !== +m[3]) fail(m[1] + ' is ' + w + ' by ' + h + ', and the page says ' + m[2] + ' by ' + m[3]);
  }
  if (fails === f0) console.log('the pictures: in reference/ at their sizes');
}

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('ok');
