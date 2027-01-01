'use strict';
const assert = require('node:assert/strict');
const { game } = require('../../../kit/scripts/port_check.js');
const g = game(__dirname);
g.lib('c64','cpu6502');
globalThis.C64Machine = require('../../../kit/c64/machine.js');
const { pb } = g.run('discoveries.html','pb-game','pb');
for (const [file, name] of Object.entries({bike:'bikePort', street:'streetPort', tiles:'tilesPort', pages:'paperPages',raster:'paperRaster',game:'paperGame'})) {
  Object.assign(globalThis,g.run('play.html','port/'+file+'.js',name));
}
const { PORT } = g.run('play.html','PORT','PORT');
const listing = g.listing(), ram = listing.ram;
assert.equal(PORT.FRAME_MS,19656000/985248);

// Enter through the newspaper in both programs. Compare just before the
// first half of every pass. A raster interrupt removes a life while the
// road is hidden and being rebuilt, so compare it again as soon as shown.
// $35de–eb is scratch for the sprite multiplexer. Compare its sorted
// inputs instead, along with the two screens, score and working tables.
function compare(bits, target, finishDays = false) {
  const rt = PORT.create(listing), ref = new C64Machine.Machine({
    ram: ram.slice(), pc: 0x834, port: { dir:47, data:55 }, cia:true, passAt:0x314e
  });
  ref.runFrames(40);
  pb.stick(ref,16); ref.runFrames(5); pb.stick(ref,0);
  assert(ref.runPasses(1,300));
  let day = -1, fast = 0, shots = 0, course = false, last = 0;
  const ranges = [[0x107c,0x107c],[0x2a92,0x2a94],[0x3209,0x35dd],[0x35ec,0x379f],
    [0x3ef2,0x3f7d],[0xe000,0xe3e7],[0xe400,0xe7e7]];
  rt.onPass = () => {
    if (rt.passes > 1) assert(ref.runPasses(1,2000), 'machine reached pass ' + rt.passes);
    const m = rt.m;
    for (const [a,b] of ranges) for (let j=a; j<=b; j++) {
      if (ref.ram[j] !== m[j]) assert.equal(m[j],ref.ram[j], 'pass '+rt.passes+' at $'+j.toString(16));
    }
    if (m[0x358f]) fast++;
    else assert.equal(m[0x2a91],ref.ram[0x2a91]);
    if (m[0x35ab] > last) shots++;
    last = m[0x35ab];
    course ||= !!m[0x35a2];
    if (finishDays && rt.passes % 898 === 2 && !m[0x35a8] && day !== m[0x107c]) {
      day = m[0x107c];
      // Force the last row with a delivery at every house. Leave the
      // finish, score count, reward and next day's set-up to both games.
      for (const bank of [m,ref.ram]) {
        bank[0x35c5] = 197; bank[0x35c6] = 3; bank[0x35c2] = 2;
        bank.fill(1,0x35ff,0x3614);
      }
    }
    pb.stick(ref,rt.io.input);
  };
  rt.frame(); rt.input = 16; rt.frame();
  while (rt.passes < target && rt.frames < 2*target+500) {
    rt.input = bits(rt.passes); rt.frame();
  }
  assert.equal(rt.passes,target);
  if (!finishDays) {
    assert(fast > 300 && shots >= 8 && course);
    assert(Math.abs(ref.frames - 40 - rt.frames) < 8);
    assert.equal(rt.m[0x2a91],255);
  } else {
    assert.equal(day,6);
    for (let i=0; i<1400 && rt.scene !== 'Week complete'; i++) rt.frame();
    assert.equal(rt.scene,'Week complete');
  }
  console.log('Paperboy:',target,'passes matched,',shots,'throws,',fast,'passes rebuilding the street');
}
compare(i => 1 | (i%35 === 2 ? 16 : 0),3150);
compare(() => 0,6286,true);

// Every line of the messages, with the width of an I or space checked
// against the machine. Map the colour writes to RAM here, separately
// from the sprites normally kept under the I/O area.
{
  const rt = PORT.create(listing), bank = ram.slice();
  const cpu = new C64Cpu.CPU(bank,{port:0x34});
  for (let id=1; id<20; id++) {
    bank.fill(0,0xd800,0xdbe8); rt.video.colourMem.fill(0);
    cpu.call(0xc42,{x:id|128,y:5});
    rt.pages.message(id|128,5);
    assert.deepEqual(rt.m.slice(0xe000,0xe3e8),bank.slice(0xe000,0xe3e8),'message '+id);
    assert.deepEqual(rt.video.colourMem.slice(0,1000),bank.slice(0xd800,0xdbe8),'ink '+id);
  }
  cpu.call(0xa1f,{});
  rt.pages.newspaper();
  assert.deepEqual(rt.m.slice(0xe000,0xe3e8),bank.slice(0xe000,0xe3e8));
  assert.deepEqual(rt.video.colourMem.slice(0,1000),bank.slice(0xd800,0xdbe8));
}

// Exercise both kinds of dismissal and the name editor. Set up the
// exceptional score just before the best-score check, as a player
// following a better route would arrive with a new best.
{
  const rt = PORT.create(listing);
  rt.frame(); rt.input = 16; rt.frame(); rt.input = 1;
  for (let i=0; i<4500 && rt.scene !== 'Fired'; i++) rt.frame();
  assert.equal(rt.scene,'Fired');
  rt.m[0x2a92] = 1;
  rt.input = 0;
  for (let i=0; i<300 && !rt.m[0x950]; i++) rt.frame();
  assert.equal(rt.m[0x950],2);
  const letter = rt.m[0x1056];
  for (let i=0; i<12; i++) rt.frame();
  rt.input = 1; rt.frame(); rt.input = 0;
  assert.equal(rt.m[0x1056],(letter+1)%27);
  rt.input = 16;
  for (let i=0; i<12 && rt.scene !== 'Paperboy'; i++) rt.frame();
  assert.equal(rt.scene,'Paperboy');
  assert.equal(rt.m[0x2a9e],1);
  rt.input = 0;
  for (let i=0; i<250; i++) rt.frame();
  assert.equal(rt.scene,'Monday');
  rt.onPass = () => { rt.m[0x359b] = 1; rt.m[0x2a91] = 255; };
  for (let i=0; i<160 && rt.scene !== 'Game over'; i++) rt.frame();
  assert.equal(rt.scene,'Game over');
}

// Check every interior street line through two character-screen swaps.
// This rectangle stays left of the rider and clear of moving obstacles.
{
  const rt = PORT.create(listing);
  rt.frame(); rt.input = 16; rt.frame(); rt.input = 1;
  while (rt.passes < 110 && rt.frames < 400) rt.frame();
  assert.equal(rt.passes,110);
  let prev = C64.renderFrame(rt.video).px;
  const screens = new Set();
  for (let k=0; k<9; k++) {
    rt.frame();
    const {px,w} = C64.renderFrame(rt.video);
    screens.add(rt.video.vic[24]);
    for (let y=44; y<213; y++) {
      assert.deepEqual(px.slice(y*w+42,y*w+211),prev.slice((y-2)*w+44,(y-2)*w+213),'street line '+y);
    }
    prev = px;
  }
  assert.equal(screens.size,2);
}
