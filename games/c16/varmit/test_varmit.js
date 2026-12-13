'use strict';
// Run from the listing. The reference hashes are from plus4emu on the PAL 16 KB
// machine, see facts.md. The fifth sound uses the trial pairing at $2D08/$2D39.
// The two-game route compares polls and positions at each
// death with the emulator, including the final comparison after the mine bonus.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {game} = require('../../../kit/scripts/port_check');
const g = game(__dirname);
g.lib('cpu6502','c16','ted-sound');
g.sameBlock('varmit');
const model = g.run('how-it-works.html','varmit','machine','opening','room','picture','decimal');
Object.assign(globalThis,model);
const {machine,opening,room,picture,decimal} = model;
const {collect,encounter} = g.run('how-it-works.html','experiment','collect','encounter');
const {advance} = g.run('levels.html','experiment','advance');
const {record} = g.run('discoveries.html','experiment','record');
const {soundTracks} = g.run('how-it-works.html','sound','soundTracks');
const ram = g.listing().ram;
const hash = data => crypto.createHash('sha256').update(Buffer.from(data)).digest('hex');
assert.equal(hash(C16.rgba(picture(opening(ram)))),
  '2b74ffe9b8987b8d0a59c033d31d6adf2b817821f009d0ee686edb251c504fb9');

const same = [];
let paths = 0;
for (let mine=0;mine<16;mine++) {
  let nuggets = 0;
  for (let r=0;r<16;r++) {
    const state = room(ram,mine,r);
    const {m} = state;
    const pattern = (ram[0x3580+mine*8+(r&7)] >> (r<8?4:0))&15;
    const active = ram[0x3300+(mine%8)*16+r] >> (mine<8?0:4);
    const item = ram[0x33f2+16*mine+r];
    assert.equal(m[0x354c+r],item);
    assert.deepEqual(m.slice(0xc50,0xcf0),ram.slice(0x3600+r*160,0x36a0+r*160));
    assert.deepEqual(m.slice(0x22a8,0x22c8),ram.slice(0x1200+32*mine,0x1220+32*mine));
    if (!r && m.slice(0x22a8,0x22c8).every((v,i)=>v===m[0x2278+i])) same.push(mine+1);
    for (let i=0;i<3;i++) {
      const tile = ram[0x355c+12*i+pattern];
      assert.equal(m[0xd2b+i*240],tile);
      if (mine<4) assert.notEqual(tile,0x59);
      assert.equal(!!m[0x38b+i],!!(active&(1<<i)));
      if (i) assert.equal(m[0x371+i],Number(tile===0x53));
    }
    const prize = item>>4, gold = item&15;
    assert(prize>=1 && prize<=6 && gold<=6 && gold!==prize);
    assert.deepEqual(collect(state,prize),{points:100,left:10});
    assert.equal(m[0x354c+r],gold);
    if (gold) {
      nuggets++;
      assert.deepEqual(collect(state,gold),{points:350,left:9});
      assert.equal(m[0x354c+r],0);
    }
    const tracks = [ram[0x32e0+r]&7,ram[0x32e0+r]>>4,ram[0x32f0+r]];
    const types = [ram[0x32c0+r]&15,ram[0x32c0+r]>>4,ram[0x32d0+r]];
    for (const right of [false,true]) {
      const scene = room(ram,mine,r,right);
      for (let step=1;step<=40;step++) {
        advance(scene);
        for (let i=0;i<3;i++) if (active&(1<<i)) {
          const t=tracks[i], len=ram[0x32b8+t]+1;
          const cursor=right ? len-1-(step%len) : step%len;
          const x=ram[0x3100+ram[0x3188+t]+cursor], y=ram[0x3200+ram[0x3190+t]+cursor];
          assert.equal(scene.m[0x39d+i],x);
          assert.equal(scene.m[0x3a3+i],y);
          assert.equal(scene.m[0xc00+(7+6*i+y)*40+x],ram[0x1cd3+types[i]]);
          paths++;
        }
      }
    }
  }
  assert.equal(nuggets,10);
}
assert.deepEqual(same,[3,6,9,12,16]);
for (let x=0;x<39;x++) for (const crouch of [true,false]) {
  assert.equal(encounter(ram,x,crouch).hit,!crouch && x>=14 && x<=17);
}
for (let n=0;n<100;n++) for (let t=0;t<100;t++) {
  for (const scale of [1,100,10000]) {
    assert.equal(record(ram,n*scale,t*scale),Math.max(n,t)*scale);
  }
}
assert.equal(record(ram,10000,9999),9999);
assert.equal(record(ram,1300,1050),1050);
assert.equal(record(ram,1350,1050),1350);

// A visit through a door switches on the hazards that the greeting omitted.
const tub = room(ram,2,0);
advance(tub);
assert.deepEqual([tub.m[0x3aa],tub.m[0x39e],tub.m[0x3a4]+13],[0x69,4,16]);
const edge = room(ram,0,7);
for (let i=0;i<8;i++) advance(edge);
edge.m[0x36d]=9;
edge.m[0x36e]=21;
edge.m[0x366]=1;
edge.m[0xe8]=255;
edge.cpu.pc=0x3014;
edge.cpu.run({until:0x3083,hooks:{0x19a4:()=>true}});
assert.deepEqual([edge.cpu.pc,decimal(edge.m,0x334),edge.m[0x366]],[0x19a4,250,0]);

// Enter at the title's start action. Skip the greeting and delay loops, and
// supply the result of the ROM scan at each $3000. All movement, contact,
// retry, scoring and TOP decisions run as stored, across both games.
const {cpu,m} = machine(ram);
const losses = [];
let polls=0, life=0;
const hooks = {
  0x2f6a(c) { c.pc=0x2f7c; },
  0x3083(c) { c.pc=0x308d; },
  0x19dd(c) { c.x=1; c.y=1; c.pc=0x19df; },
  0x3000(c) {
    m[0xc6] = life>=4 || (!life && polls<18) ? 0x17 : !life && polls<24 ? 0x0d : 0x0c;
    m[0xe8]=255;
    m[0x543]=0;
    polls++;
    c.pc=0x3003;
  },
  0x19a4() {
    losses.push([polls,m[0x332]+1,m[0x36d],m[0x36e],decimal(m,0x334)]);
    life++;
    polls=0;
  }
};
for (const score of [1050,1300]) {
  cpu.pc=0x2b05;
  cpu.run({until:0x1fea});
  cpu.pc=0x339c;
  cpu.run({until:0x2b05,hooks,maxSteps:12000000});
  assert.equal(decimal(m,0x334),score);
  assert.equal(decimal(m,0x337),1050);
}
assert.deepEqual(losses,[[173,13,26,15,450],...Array(3).fill([98,14,20,9,550]),
  ...Array(4).fill([251,7,18,9,800])]);

// Replay the actual keys listed on Discoveries, including the way to arrive
// with one life. The display starts at the end of this walk. Check its
// shortcut against the complete route through the original game.
const {plan,route}=g.run('levels.html','plan','plan','route');
const {finish,approach}=g.run('discoveries.html','lastNugget','finish','approach');
for(let mine=0;mine<16;mine++) for(let r=0;r<16;r++) {
  const data=plan(room(ram,mine,r).m,r);
  const pickups=ram[0x33f2+mine*16+r];
  assert.equal(data.gold,pickups&15);
  assert.equal(data.prize,pickups>>4);
  if (data.gold) {
    assert.equal(data.x,data.gold%2?9:29);
    assert.equal(data.y,10+6*Math.floor((data.gold-1)/2));
  }
  const pat=(ram[0x3580+8*mine+(r%8)]>>(r<8?4:0))&15;
  data.links.forEach((kind,i)=>{
    assert.equal({open:31,ladder:83,wall:89}[kind],ram[0x355c+12*i+pat]);
  });
  if (mine===7) {
    assert.equal(data.links.join(','),r?'open,wall,open':'open,ladder,ladder');
    assert(![3,4].includes(data.gold) && ![3,4].includes(data.prize));
  }
}

function approachRoom(last) {
  const {m,cpu}=machine(ram);
  const keys=approach.split(' ').map(s=>s[0].repeat(Number(s.slice(1)))).join('');
  assert.equal(keys.length,1460);
  const run=(last?'ZZX'.padEnd(39,'–').repeat(3):'')+keys;
  let poll=0;
  const gold=[], directions=[];
  const secondDucks=[];
  // Compare the actual route with walking straight past the second duck.
  function walkOn() {
    const trial=machine(m);
    trial.m[0xc6]=23;
    for(let x=30;x<=33;x++) {
      trial.cpu.pc=0x3003;
      trial.cpu.run({until:0x3083,hooks:{0x19a4:()=>true}});
      assert.equal(trial.cpu.pc===0x19a4,x===33);
    }
    secondDucks.push([poll+4,m[0x332]+1,trial.m[0x36d],trial.m[0x39f]]);
  }
  cpu.pc=0x2b05;
  cpu.run({until:0x1fea});
  cpu.pc=0x339c;
  cpu.run({maxSteps:16000000,hooks:{
    0x2f6a:hooks[0x2f6a],0x3083:hooks[0x3083],0x19dd:hooks[0x19dd],
    0x18d1(){
      gold.push([poll-(last?117:0),m[0x332]+1]);
      directions.push(m[0x3b0]?'right':'left');
    },
    0x3000(c) {
      if (poll===run.length) return true;
      if (!last && [935,1110,1285].includes(poll)) walkOn();
      const key=run[poll++];
      m[0xc6]={X:23,Z:12,Q:62,S:13,'–':64}[key];
      m[0xe8]=255;
      m[0x543]=0;
      c.pc=0x3003;
    }
  }});
  assert.equal(poll,run.length);
  if (!last) assert.deepEqual(secondDucks,[[939,11,33,33],[1114,15,33,33],[1289,3,33,33]]);
  assert.deepEqual(route.map(([,walk])=>walk),[...directions,m[0x3b0]?'right':'left']);
  assert.deepEqual(gold,[[105,3],[202,6],[359,9],[552,14],[617,15],[719,13],[861,10],[1176,1],[1371,5]]);
  assert.deepEqual(route.map(([r])=>r),[...gold.map(x=>x[1]),8]);
  assert.deepEqual([m[0x332],m[0x36d],m[0x36e],m[0x366],m[0x365],m[0x378],m[0x39f],decimal(m,0x334)],
    [7,0,21,1,last?1:4,3,37,3250]);
  return m;
}

const pictures=crypto.createHash('sha256');
for (const lives of [4,1]) {
  const entry=approachRoom(lives===1);
  for (let wait=0;wait<=22;wait++) {
    const take=finish(ram,wait,lives);
    const {m,cpu}=machine(entry);
    for(let tick=0;tick<wait+take.frames.length;tick++) {
      if (tick) {
        m[0xc6]=tick<=wait?64:23;
        cpu.pc=0x3003;
        cpu.run({until:0x3083,hooks:{0x19a4:()=>true}});
      }
      if(tick<wait) continue;
      const shown=take.frames[tick-wait];
      for (const a of [0x36d,0x36e,0x39f,0x366,0x378,0x379,0x334,0x335,0x336]) {
        assert.equal(shown[a],m[a]);
      }
      if(lives===4 && (wait===0 || wait>=19)) {
        pictures.update(C16.rgba(picture(shown)).subarray(152*320*4));
      }
    }
    assert.equal(cpu.pc===0x19a4,take.contact);
    assert.equal(take.picked,wait<22);
    assert.equal(take.contact,wait>=20);
    const total=wait<20?4780:wait<22?(lives===4?5548:4000):(lives===4?3250:3750);
    assert.equal(take.total,total);
    assert.equal(take.tally,lives===1 && wait>=20);
    assert.equal(take.clock,wait<20 || (lives===4 && wait<22));
    assert.equal(take.lives,lives-Number(wait>=20));
  }
}
// The 44 bottom-gallery pictures from plus4emu, including both hidden columns.
assert.equal(pictures.digest('hex'),'26ec115eea318de8dfa098f7b65c2b193944ad3e13eee43d448f5291ac04b1d3');

// Each pair is the register's low byte and the value written. plus4emu logs
// one write for DEC, while the 6502 also strobes the original value.
const expected = [
  '8de99b715ae39d7db2206e63141e911a0223d54f59c9cd6b88af202c70de55b5',
  '47eada7da5f83f68022da5a172ab32b3243b4e7f8217be3771d36e2f76ad65b2',
  '286a99619dfe909275b2aadce104f97af1174d8c7b75c107d631175c4cfcffaf',
  '0b585d075b645cd828cf99f64878287487f85dc39637e6c0ab857d885477dedd',
  'b076513f5ff7a987c30e0f33a3120cfdd70bde37f5a84436d070ef24dc3c58d9'
];
soundTracks(ram,machine).forEach(({log,name},i)=>{
  let writes = log.writes;
  if (i===2 || i===3) writes = writes.filter((w,j)=>j && (j<=2 || j%2===0 || j>=log.writes.length-2));
  else {
    assert.equal(log.end/log.frame,[1088,1536,0,0,782][i]);
    // The tunes start with the setup's own writes at cycle 0: voice two parked at $3FE.
    // plus4emu's capture began after the setup, so the hash leaves them out.
    assert.deepEqual(writes.filter(w=>w[0]===0).map(w=>[w[1],w[2]]),[[0xff0f,0xfe],[0xff10,0x03]],name);
    writes = writes.filter(w=>w[0]>0);
  }
  assert.equal(hash(writes.flatMap(w=>[w[1]&255,w[2]])),expected[i],name);
  const samples = TEDSound.render(log,22050);
  assert(samples.some(x=>Math.abs(x)>0.01),name);
});
// The whine on Discoveries: the title tune with voice two parked at $3FE holds the noise still;
// at $3FD the chip moves it every second tick, 110,840 times a second.
const {titleTune} = g.run('discoveries.html','whine','titleTune');
const title = soundTracks(ram,machine)[0].log;
function noiseSteps(log) {
  const M = TEDSound.model, c = M.chip(), ticks = Math.round(M.RATE);
  let w = 0, steps = 0, last = c.state.noise;
  for (let t=0;t<ticks;t++) {
    while (w<log.writes.length && log.writes[w][0]/M.TICK<=t) { c.write(log.writes[w][1],log.writes[w][2]); w++; }
    c.tick();
    if (c.state.noise!==last) { steps++; last = c.state.noise; }
  }
  return steps;
}
for (const park of [0x3fe,0x3fd]) {
  const log = titleTune(ram,park);
  assert.deepEqual(log.writes.filter(w=>w[0]>0),title.writes.filter(w=>w[0]>0));
  assert.equal(log.end,title.end);
  const steps = noiseSteps(log);
  if (park===0x3fe) assert(steps<=1,'noise moved '+steps+' times at $3FE');
  // the counter runs down from its power-on 1023 before it first reloads, about 511 steps short
  else assert(Math.abs(steps-(110840-511))<4,'noise moved '+steps+' times at $3FD');
}
console.log('OK - Varmit, 256 rooms, '+paths+' hazard positions, contact, TOP, ten nuggets, all 23 waits on four lives and one life, opening pixels and five sounds');
