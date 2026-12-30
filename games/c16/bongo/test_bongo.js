'use strict';
// Run with node games/c16/bongo/test_bongo.js. The hash inputs come from
// plus4emu, as described in facts.md. Only the listing and pages are needed.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {game} = require('../../../kit/scripts/port_check.js');
const g = game(__dirname);
const L = g.listing().ram;
g.lib('cpu6502','c16','ted-sound');
const how = 'how-it-works.html';
const hash = bytes => createHash('sha256').update(Buffer.from(bytes)).digest('hex');
const cpu = m => new C64Cpu.CPU(m,{ramSize:0x4000});
g.sameBlock('boards');
g.sameBlock('art');
const {board} = g.run('levels.html','boards','board');
const {gems,route,payout} = g.run(how,'paths','gems','route','payout');
const {soundtrack} = g.run('sound.html','bongo-sound','soundtrack');
const {pose,cycle} = g.run('graphics.html','art','pose','cycle');
const {restore} = g.run(how,'captured','restore');

// Attribute and code planes from $2D5F, before the colour fade.
const fields = [
  'b994c49931bd2e6e8fb1340999bfdceb7ac11b6726b1aab7a824df786592d5eb',
  'c650ed8ccd9301f1c50f2177c24fba6d60f6fd1fc84743109a2750d4fd9bb95e',
  'e625eec11f7815c73c31be31a8c29b95da2bc912a607e08cf239570efe6400ad',
  '859639a0692709d394fe68ee78ff641055b629e9a1398062d44e90118f4aa31b',
  'ca4361ac5efad92ba612a8ed066ba2ea96c28329e52f999612c03a1a9f8fe2f4',
  '4ceb84859ad28c4af93ed46a29012dadd7811985c40ea778dcb19d9885638441'
];
const planes = m => [...m.slice(0x8a0,0xbc0),...m.slice(0xca0,0xfc0)];
fields.forEach((expected,p) => {
  assert.equal(hash(planes(board(L,p))),expected);
  // Draw individual records in order, independent of the page's stop hook.
  const m=board(L,p,0), c=cpu(m);
  for(let slot=0;slot<25;slot++) {
    const a=0x1d31+50*p+2*slot;
    m[0x39d]=m[a+1];
    c.call(0x382,{x:m[a]});
    assert.deepEqual(planes(board(L,p,slot+1)),planes(m));
  }
});
// A letter code and Bongo's height distinguish the two O stations.
for (let p=0;p<6;p++) {
  const m=board(L,p), c=cpu(m);
  for (const [code,y,index] of [[0x66,5,0],[0x62,9,1],[0x66,9,2],[0x6a,9,3],[0x6e,9,4]]) {
    m[0xffb]=y;
    m[0x29b7]=119;
    c.call(0x36a3,{a:code,y:4,x:2});
    assert.equal(m[0x29b7],113);
    const packed=L[0x1d31+50*p+43+index*2];
    assert.equal(m[0xff8],index===4?36:packed&63);
    assert.equal(m[0xffb],index===4?4:L[0x1188+(packed>>6)]+4);
  }
}
const frame = JSON.parse(g.read(how).match(/id="pixels">([^<]+)/)[1]);
const picture = C16.render(restore(L,frame),frame.ted);
assert.equal(hash(C16.rgba(picture).filter((_,i)=>i%4!==3)),
  'daf0d763c759d78d7b4efef69e7968162f791b931bd86146a4486b5e9e69c3e6');

// Hold the drawing on black to the compositor's four-column destination.
for(let n=0;n<23;n++) for(let reflect=0;reflect<2;reflect++) {
  const m=L.slice(), c=cpu(m);
  c.call(0x2898);
  m.fill(0,0x1078,0x10b4);
  m[0x1aa6]=m[0x1a9e]=0;
  m[0x11bc]=n;
  m[0x11c5]=reflect;
  c.call(0x1a96);
  const rows=pose(L,n,reflect);
  for(let y=0;y<32;y++) for(let x=0;x<3;x++)
    assert.equal(rows[3*y+x],m[0x2438+40*(x+1)+y],'pose '+n+' at '+x+','+y);
}
for(const actor of [1,2]) for(const start of [0,12]) {
  const m=L.slice(), c=cpu(m);
  m[2]=actor;
  cycle(L,start+(actor===1?5:0)).forEach((expected,i)=>{
    m[0x766+actor]=i;
    c.call(0x35fc,{x:actor,a:start});
    assert.equal(m[0x11bc+actor],expected);
  });
}
for (const pref of [4,8]) for(let x=0;x<=28;x++)
  assert.equal(route(board(L,0),x,14,5,pref),x===0||x===28?1:pref);
for(let n=1;n<=5;n++) {
  const result=gems(L,n);
  assert.equal(result.score,[100,300,600,1000,1500][n-1]);
  assert.deepEqual(result.stops.at(-1),[[20,5],[6,10],[31,15],[17,20],[3,5]][n-1]);
}
// Let the actual bonus and decimal routines run. Omit redraws and waiting for the tune.
for(let time=0;time<=120;time++) {
  const m=L.slice(), c=cpu(m);
  m[0x3a90]=1;
  m[0x29b7]=time;
  m.fill(0x34,0x115e,0x1164);
  const skip=cpu=>{cpu.rts();};
  c.call(0x3dc7,{}, {hooks:{0x3e44:skip,0x3e2d:skip,0x2964:skip}});
  assert.equal(m[0x29b7],0xf0);
  assert.equal(payout(time),m.slice(0x115e,0x1164).reduce((s,b)=>10*s+b-0x34,0));
}

// The first write establishes the initial volume. Compare the following register/value
// pairs to 480 frames in plus4emu from the first $33CC, ignoring intra-frame cycle offsets.
const tracks=soundtrack(L);
assert.equal(tracks.length,11);
assert.equal(hash(tracks[0].log.writes.slice(1,655).flatMap(([,a,v])=>[a&255,v])),
  '6d1aa52c3a1f06769b12564f5c07a5f77e3944d820aaa3f83f93ff7d7167e870');
assert.equal(tracks[0].log.end,7680*35568);
assert.equal(tracks[0].log.writes.filter(([,a])=>a===0xff0f).length>100,true);
for (const {name,log} of tracks) {
  const wave=TEDSound.render({...log,end:Math.min(log.end,35568*100)},12000);
  assert.ok(wave.some(s=>s>0.03)&&wave.some(s=>s< -0.03),name);
}
console.log('Bongo passed six boards, 150 stages, 30 trips, a full frame, 46 pose drawings, 32 steps, 58 chase decisions, five awards, 121 clocks and 11 sounds.');
