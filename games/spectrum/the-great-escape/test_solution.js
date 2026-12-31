'use strict';
// The Solution page held to the game, from the committed listing's bytes:
// 1. The parcels: the list at $A25F gives the purse, the wire cutters, the bribe and the compass, the
//    order of the page's table, each item record at $76C8 carries its number, and the parcel's
//    place at $A259 is room 20.
// 2. Room 20's door (door 11) opens onto the camp on the same wall as the door of room 21 (door
//    10), the mess's way out through rooms 25, 23 and 21 (doors 19 and 20), with no door between
//    them, and further along the camp's y axis, which is up and to the right on the screen.
// 3. The tunnel's opening in the yard: door 3 joins the camp outdoors and room 48, inside the yard
//    the fence table at $B587 draws (x 78 to 104, y 46 to 62), within two squares of its top corner,
//    entered by pushing up (direction 0, along x).
// 4. The pick-up rule (find_nearby_item, $7C82): a reach of 1 outdoors and 6 indoors, the records
//    scanned from the first, so the page's list of places is the items' numbers.
// 5. The escape: compass 1, papers 2, purse 4 and uniform 8 at $A5A3, and the sums 5 and 3 that
//    cross the border at $A537; the end screen's lines are the game's.
// 6. The messages the page quotes are in the table at $7DCD.
// 7. The roll calls ($EF9A, XOR A; LD ($A130),A) at ticks 20 and 78 are followed at 21 and 79 by
//    events that start with LD (BC),A, entered with A = 40 and BC = $A130 ($A1BD).
// 8. The route itself: port/test/solution-route.json holds the Kempston interface's bits at each read
//    of a whole game played by the page's steps ('0x1874 4x14' is 1,874 reads of 0, then 14 of 4).
//    The Play page's port, fed them read by read, must get each parcel from room 20 on days 1 to 4,
//    drop the purse by the wire on day 4, and leave the camp on day 5 with the compass and the purse
//    in hand and CROSS THE BORDER reached; and the hero's walks on the page's map (tg-route) must be
//    that game's: day 1 from the mess to room 20 and out, day 1 from EXERCISE TIME into the tunnel
//    and out, day 4 out of the tunnel and back, day 5 out of the tunnel and away.
//   node games/spectrum/the-great-escape/test_solution.js [--write]   (--write: the page's walks)
const path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname);
const L = g.listing().ram;
const page = g.read('solution.html');
const text = page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
let fails = 0;
const fail = (...w) => { fails++; console.log('FAIL', ...w); };
const bytes = (a, want) => want.every((b, i) => L[a + i] === b);
const has = (s, why) => { if (!text.includes(s)) fail('the page does not say "' + s + '"' + (why ? ' (' + why + ')' : '')); };
const NAMES = { 0: 'the wire cutters', 3: 'the papers', 5: 'the bribe', 6: 'the uniform', 14: 'the purse', 15: 'the compass' };

// 1. the parcels
{
  const order = [];
  for (let a = 0xA25F; L[a] !== 0xFF && order.length < 8; a++) order.push(L[a]);
  const rows = [...page.matchAll(/<tr><td>Day (\d)<\/td><td>([^<]+)<\/td>/g)];
  const have = rows.map(r => r[2]), want = order.map(n => NAMES[n]);
  if (JSON.stringify(have) !== JSON.stringify(want)) fail('the parcels table reads', have.join(', '), 'and the list at $A25F', want.join(', '));
  for (const n of order) if ((L[0x76C8 + 7 * n] & 0x1F) !== n) fail('item record ' + n + ' carries number ' + (L[0x76C8 + 7 * n] & 0x1F));
  if (L[0xA259] !== 20) fail('the parcel is put in room ' + L[0xA259]);
  has('The parcel waits in room 20');
  if (!fails) console.log('the parcels: ' + want.join(', ') + ', in room ' + L[0xA259]);
}

// the doors: record d at $78D6, 8 bytes, two sides; a side's room is the other side's first byte >> 2
const door = d => {
  const a = 0x78D6 + 8 * d, s = [];
  for (const side of [0, 4]) s.push({ to: L[a + side] >> 2, dir: L[a + side] & 3, x: L[a + side + 1] / 2, y: L[a + side + 2] / 2, from: L[a + 4 - side] >> 2 });
  return s;
};
const outdoors = d => door(d).find(s => s.from === 0);
const joins = (d, a, b) => door(d).some(s => s.from === a && s.to === b);

// 2. room 20's door beside the mess's
{
  const d11 = outdoors(11), d10 = outdoors(10);
  if (!d11 || d11.to !== 20) fail('door 11 does not lead from the camp into room 20');
  else if (!d10 || d10.to !== 21) fail('door 10 does not lead from the camp into room 21');
  else {
    if (d11.x !== d10.x || !(d11.y > d10.y)) fail('doors 10 and 11 are not on one wall with room 20 further along y', JSON.stringify([d10, d11]));
    for (let d = 0; d < 62; d++) {
      const s = outdoors(d);
      if (s && d !== 10 && d !== 11 && s.x === d10.x && s.y > d10.y && s.y < d11.y) fail('door ' + d + ' lies between them');
    }
    if (!joins(20, 21, 23) || !joins(19, 23, 25)) fail('rooms 21, 23 and 25 are not joined by doors 20 and 19');
    has('Room 20\'s door is the next one along the same wall, up and to the right');
  }
  if (!fails) console.log('room 20: door 11 at ' + d11.x + ',' + d11.y + ', next to the mess\'s door 10 at ' + d10.x + ',' + d10.y);
}

// 3. the tunnel's opening and the yard's fences
{
  const upright = [], across = [];
  for (let k = 0; k < 4; k++) { const a = 0xB587 + 6 * k; upright.push({ x: L[a], y0: L[a + 1], y1: L[a + 2] }); }
  for (let k = 0; k < 3; k++) { const a = 0xB59E + 6 * k; across.push({ x0: L[a], x1: L[a + 1], y: L[a + 2] }); }
  const f = (x, y0, y1) => upright.some(u => u.x === x && u.y0 <= y0 && u.y1 >= y1);
  const c = (y, x0, x1) => across.some(u => u.y === y && u.x0 <= x0 && u.x1 >= x1);
  if (!f(78, 46, 62) || !f(104, 46, 62) || !c(46, 78, 104) || !c(62, 78, 104)) fail('the fence table no longer draws the yard from x 78 to 104 and y 46 to 62', JSON.stringify({ upright, across }));
  const m = outdoors(3);
  if (!m || m.to !== 48) fail('door 3 does not lead from the camp into room 48');
  else {
    if (!(m.x > 78 && m.x < 104 && m.y > 46 && m.y < 62)) fail('the opening at ' + m.x + ',' + m.y + ' is outside the yard');
    if (104 - m.x > 2 || 62 - m.y > 2) fail('the opening at ' + m.x + ',' + m.y + ' is not near the top corner');
    if (m.dir !== 0) fail('the opening faces direction ' + m.dir + ', not up');
  }
  has('Push up into that fence a step or two short of the corner');
  has('Stop by the lower left fence, about four squares along from the corner');
  if (!fails) console.log('the opening: ' + m.x + ',' + m.y + ' in the yard, near its corner at 104,62');
}

// 4. the pick-up rule
{
  if (!bytes(0x7C82, [0x0E, 0x01, 0x3A, 0xA0, 0x68, 0xA7, 0x28, 0x02, 0x0E, 0x06, 0x06, 0x10, 0x21, 0xC9, 0x76]))
    fail('find_nearby_item no longer reaches 1 outdoors and 6 indoors over the 16 records from $76C9');
  const rows = [...page.matchAll(/<tr><td>(the [a-z ]+)<\/td><td>(\d+)<\/td><\/tr>/g)];
  if (rows.length !== 4) fail('the list of places has ' + rows.length + ' rows');
  let last = -1;
  for (const [, name, n] of rows) {
    if (NAMES[+n] !== name) fail(name + ' is item ' + Object.keys(NAMES).find(k => NAMES[k] === name) + ', the page says ' + n);
    if (+n <= last) fail('the list of places is out of order at ' + name);
    last = +n;
  }
  has('the square he stands on and the next square up the screen in each direction');
  has('a much longer reach than outdoors');
  if (!fails) console.log('the pick-up rule: reach 1 outdoors, 6 indoors, the list taken from item 0');
}

// 5. the escape
{
  const vals = {};
  for (let a = 0xA5A3; a < 0xA5BF; a++) if (L[a] === 0xFE && L[a + 4] === 0x3E) vals[L[a + 1]] = L[a + 5];
  if (vals[15] !== 1 || vals[3] !== 2 || vals[14] !== 4) fail('the escape values at $A5A3 are', JSON.stringify(vals));
  if (!bytes(0xA537, [0x79, 0xFE, 0x05, 0x28, 0x04, 0xFE, 0x03])) fail('the escape no longer crosses the border on the sums 5 and 3');
  const line = a => { const n = L[a + 2], s = []; for (let i = 0; i < n; i++) s.push(L[a + 3 + i]); return { s, next: a + 3 + n }; };
  const G = '0123456789ABCDEFGHIJKLMNPQRSTUVWXYZ .';
  const words = [];
  let a = 0xA5CE;
  for (let k = 0; k < 3; k++) { const r = line(a); words.push(r.s.map(c => G[c]).join('')); a = r.next; }
  a = 0xA5FD;
  for (let k = 0; k < 2; k++) { const r = line(a); words.push(r.s.map(c => G[c]).join('')); a = r.next; }
  words.push(line(0xA68E).s.map(c => G[c]).join(''));
  const end = words.join(' ').replace(/0/g, 'O').replace(/\s+/g, ' ').trim();
  const alt = /alt="The end screen: ([^"]+)"/.exec(page);
  if (!alt || alt[1].replace(/,/g, '') !== end) fail('the end screen reads "' + end + '", the page "' + (alt && alt[1]) + '"');
  has('the compass with the papers, and the compass with the purse');
  if (!fails) console.log('the escape: compass 1 + purse 4 = 5; the end screen reads ' + end);
}

// 6. the messages
{
  const G = '0123456789ABCDEFGHIJKLMNPQRSTUVWXYZ .';
  const msgs = [];
  for (let k = 0; k < 17; k++) {
    let p = L[0x7DCD + 2 * k] | L[0x7DCE + 2 * k] << 8, s = '';
    while (L[p] !== 0xFF && s.length < 40) s += G[L[p++]];
    msgs.push(s.replace(/0/g, 'O'));
  }
  for (const m of ['RED CROSS PARCEL', 'YOU OPEN THE BOX', 'EXERCISE TIME', 'ROLL CALL', 'MISSED ROLL CALL', 'BREAKFAST TIME', 'CUTTING THE WIRE']) {
    if (!msgs.includes(m)) fail('the game has no message ' + m);
    has(m);
  }
  if (!fails) console.log('the messages: all seven in the table at $7DCD');
}

// 7. the roll calls and the next event's bell
{
  const at = {};
  for (let a = 0xA173, k = 0; k < 15; k++, a += 3) at[L[a]] = L[a + 1] | L[a + 2] << 8;
  for (const [r, next] of [[20, 21], [78, 79]]) {
    if (at[r] !== 0xEF9A) fail('tick ' + r + ' runs $' + (at[r] || 0).toString(16) + ', not the roll call');
    if (!at[next] || L[at[next]] !== 0x02) fail('the event at tick ' + next + ' does not start with LD (BC),A');
  }
  if (!bytes(0xA1BD, [0x3E, 0x28, 0x01, 0x30, 0xA1, 0xE9])) fail('the events are no longer entered with A = 40 and BC = $A130');
  if (!bytes(0xEFC0, [0xAF, 0x32, 0x30, 0xA1])) fail('the roll call no longer sets the bell ringing for ever');
  has('The roll calls fall at ticks 20 and 78');
  has('Breakfast follows at tick 21 and bedtime at tick 79');
  has('sets the bell to ring 40 times');
  if (!fails) console.log('the roll calls: ticks 20 and 78, each followed a tick later by an event that rings the bell 40 times');
}

// 8. the route, played
{
  const fs = require('fs'), write = process.argv.includes('--write');
  const { playPage, encode } = require('./port/test/play-page.js'), { carry } = require('./tg_data.js');
  carry(g, 'solution.html', [[0x5B00, 0x68A0], [0x78D6, 0x7AC6], [0x8590, 0x9D78], [0xBCEE, 0xC41A], [0xCE2E, 0xDB9E]], write);
  for (const b of ['tg-map', 'tg-sprites', 'port/page/walk.js']) g.sameBlock(b);
  const reads = g.json('port/test/solution-route.json').split(' ').flatMap(r => { const [v, n] = r.split('x').map(Number); return Array(n).fill(v); });
  const clips = [[], [], [], []], events = [], word = (m, a) => m[a] | m[a + 1] << 8;
  let k = 0, day = 1, last = -1, hands = '', been20 = false, been48 = 0, was = -1, border = false;
  const pp = playPage(g, { joy: () => (k < reads.length ? reads[k++] : (k++, 0)), at(cp, m) {
    if (cp !== 0x9DAB || k > reads.length) return;
    const t = m[0xA13D], room = m[0x68A0];
    if (t < last) { day++; been20 = false; }
    last = t;
    const h = [...m.slice(0x8215, 0x8217)].filter(v => v !== 255).sort((a, b) => a - b).join('+');
    if (h !== hands) events.push(`day ${day} room ${room}: ${h || 'nothing'}`);
    hands = h;
    const p = m[0x8007] & 0x80 ? { set: word(m, 0x8015), frame: m[0x8017], x: word(m, 0x800F), y: word(m, 0x8011), h: word(m, 0x8013) } : null;
    const s = { room, wx: 0, wy: 0, half: 0, lines: 0, people: [p, ...Array(7).fill(null)] };
    if (day === 1 && t >= 36 && t < 46 && (room === 0 || room === 20) && !(been20 && was === 0)) clips[0].push(s);
    if (room === 20) been20 = true;
    if (day === 1 && t >= 46 && t < 60 && !(been48 && was === 0)) clips[1].push(s);
    if (room === 48 && day === 1) been48 = 1;
    if (day === 4 && t >= 74 && !(clips[2].length && was === 48 && room === 48 && clips[2].length > 20) && !(room === 48 && !clips[2].length)) clips[2].push(s);
    if (day === 5 && t >= 20 && room === 0) clips[3].push(s);
    was = room;
  } });
  for (let f = 0; f < 400000 && k < reads.length; f += 50) pp.run(50);
  const scr = pp.rt.M;
  const want = ['day 1 room 20: 12', 'day 1 room 20: 14', 'day 1 room 48: nothing', 'day 2 room 20: 0', 'day 2 room 48: nothing', 'day 3 room 20: 5', 'day 3 room 48: nothing', 'day 4 room 20: 15', 'day 4 room 48: nothing', 'day 4 room 48: 0+14', 'day 4 room 0: 0', 'day 4 room 48: 0+15', 'day 5 room 0: 15', 'day 5 room 0: 14+15'];
  let i = 0;
  for (const e of events) if (e === want[i]) i++;
  if (i < want.length) fail('the route never came to "' + want[i] + '" after ' + events.slice(0, 40).join('; '));
  if (day !== 5) fail('the route ended on day ' + day);
  // the end screen: the letter A that starts AND WILL CROSS THE BORDER, at the address the line gives
  const at = L[0xA5FD] | L[0xA5FE] << 8, glyph = 0xA69E + 8 * L[0xA600];
  for (let y = 0; y < 8; y++) if (scr[at + 256 * y] !== L[glyph + y]) { fail('the end screen does not say that he crosses the border'); break; }
  const { TG_SETS } = (globalThis.atob = globalThis.atob || (s => Buffer.from(s, 'base64').toString('binary')), g.run('solution.html', 'port/page/walk.js', 'TG_SETS'));
  const have = clips.map(c => encode(c, TG_SETS)), RE = /(<script type="application\/json" id="tg-route">)([\s\S]*?)(<\/script>)/;
  const file = path.join(__dirname, 'solution.html'), html = fs.readFileSync(file, 'utf8');
  if (write) fs.writeFileSync(file, html.replace(RE, (_, a, b, c) => a + JSON.stringify(have) + c));
  else if (JSON.stringify(JSON.parse(html.match(RE)[2])) !== JSON.stringify(have)) fail("the walks on the page's map are not the played route's (run the test with --write)");
  if (!fails) console.log(`the route: ${reads.length} reads of the joystick, home on day ${day}; walks of ${clips.map(c => c.length).join(', ')} passes`);
}

console.log(fails ? fails + ' failed' : 'solution.html: every check passed');
process.exit(fails ? 1 : 0);
