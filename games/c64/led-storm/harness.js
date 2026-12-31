'use strict';
// Runs LED Storm's own code from listing.json in the kit's 6502, one step of play at a time, for
// test_rides.js and test_rules.js. wait_frame and release_keyboard return at once, and the two
// routines that turn the background count their calls.
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const { CPU } = require(path.join(ROOT, 'kit/cpu/cpu6502.js'));
const { game } = require(path.join(ROOT, 'kit/scripts/port_check.js'));
const g = game(__dirname); g.lib('c64');
const RAM = g.listing().ram;
function make(stage, seed) {
  const ram = RAM.slice(), S = { ram, joy: 0x7F, key: () => 0xFF, chip: new Uint8Array(0x1000), bgx: 0 };
  const io = { read(a) { return a === 0xDC00 ? S.joy : a === 0xDC01 ? S.key(S.chip[0xC00]) : a === 0xDC04 || a === 0xDD04 ? 0x35 : S.chip[a - 0xD000]; }, write(a, v) { S.chip[a - 0xD000] = v; } };
  const c = S.cpu = new CPU(ram, { port: 0x35, io });
  S.hooks = { 0x4999: (q) => q.rts(), 0x4B22: (q) => q.rts(), 0x16DD: () => { S.bgx--; }, 0x1722: () => { S.bgx++; } };
  S.call = (a, r) => c.call(a, r || {}, { hooks: S.hooks, maxSteps: 3e7 });
  ram[0x0B] = seed || 0x5A; ram[0x0C] = 0xC3; S.call(0x1905); ram[0x2F] = stage;
  return S;
}
// start_stage, and the first pass of the actors
function begin(stage, seed, before) { const S = make(stage, seed); if (before) before(S.ram); S.call(0x192D); S.ram[0x452D] = 0; S.call(0x1F45); return S; }
// One step of play_loop. look() is called once the sprites are sorted, when the picture is complete.
function step(S, joy, look) {
  const r = S.ram; S.joy = 0x7F & ~joy; r[0x0E]++; r[0x0D] += 2; r[0x30] = 0;
  S.call(0x3DC6); S.call(0x1E91); S.call(0x47CD); if (look) look(S);
  S.call(0x1D09); S.call(0x1F45); S.call(0x16C4); if (!r[0x41]) S.call(0x5360); S.call(0x1C04); S.call(0x1DD3);
}
// The sprites of the picture: the car's own, then the rest from top to bottom, as [x, y, sprite, colour]
function seen(r) {
  const car = [], rest = [];
  for (let i = 0; i < r[0x4801]; i++) if (r[0x593 + i] && r[0x593 + i] < 0xAC && r[0x5A8 + i] >= 0x3D) (i < r[0x33] ? car : rest).push([r[0x593 + i] * 2, r[0x5A8 + i], r[0x5BD + i], r[0x5D2 + i]]);
  return car.concat(rest.sort((a, b) => a[1] - b[1]));
}
const U = 1, D = 2, L = 4, R = 8, F = 16;
// One thing at a time, for the pages' pictures of the cast and of the car meeting something: a stage
// with an empty schedule, the actor o.type in slot 5, and either the car under a joystick or, with
// o.hide, the actor alone at a given speed of the road. Gives the sprites of each step.
function scene(o) {
  const S = begin(o.stage || 0), r = S.ram, order = (sp, k) => sp.slice(0, k).concat(sp.slice(k).sort((a, b) => a[1] - b[1]));
  r[0x9BF8] = r[0x9BF9] = 0xFF; r[0x4E] = 0xF8; r[0x4F] = 0x9B;
  let frozen = false;
  const one = (joy) => { S.joy = 0x7F & ~joy; r[0x0E]++; if (!frozen) S.call(0x3DC6); S.call(0x1E91); S.call(0x47CD); S.call(0x1F45); if (!frozen && !r[0x41]) S.call(0x5360); };
  for (let i = 0; i < 130; i++) { r[0x66F] = 0xFF; one(U); }
  frozen = true; for (let i = 1; i < 10; i++) r[0x66E + i] = 0xFF;
  if (o.set && o.type == null) o.set(r, S);
  if (o.type != null) { r[0x673] = o.type; r[0x68B] = o.x == null ? 0x56 : o.x; r[0x697] = 0; r[0x6A3] = o.y == null ? 0x80 : o.y; r[0x6BB] = 0x12; if (o.set) o.set(r, S); }
  const out = [];
  for (let t = 0; t < o.steps; t++) {
    if (o.each) o.each(r, t, S);
    if (o.hide) {
      r[0x66E] = 0; r[0x203D] = 0; r[0x17] = o.speed == null ? 6 : o.speed; r[0x69E] = 0xAC; r[0x23]++;
      for (let x = 9; x; x--) { r[0x2D] = r[0x17] * 2; const y = r[0x66E + x]; if (y < 128) S.call(r[0x6DA + y] | r[0x72D + y] << 8, { x }); }
      S.call(0x1E91); S.call(0x47CD);
    } else one(typeof o.joy === 'function' ? o.joy(t) : o.joy || 0);
    const sp = [];
    for (let i = o.hide ? r[0x33] : 0; i < r[0x4801]; i++) if (r[0x593 + i] && r[0x593 + i] < 0xAC && r[0x5A8 + i] >= 0x3D) sp.push([r[0x593 + i] * 2, r[0x5A8 + i], r[0x5BD + i], r[0x5D2 + i]]);
    out.push(order(sp, o.hide ? 0 : r[0x33]));
  }
  return out;
}
const drive=t=>[U,U|L,U,U|R][(t>>4)&3];
const SCENES={
 car:{joy:drive,steps:64},
 change:{joy:t=>t==10||t==60?D|F:U,steps:100},
 jump:{joy:t=>t==8?U|F:U,steps:40},
 bikejump:{set:r=>{r[0x67a]|=0x80},joy:t=>t==40?U|F:drive(t),steps:72},
 crash:{set:(r,S)=>{S.call(0x2244)},joy:t=>t==110?F:t>50&&t<80?[L,R][(t>>3)&1]:0,steps:170},
 fall:{set:(r,S)=>{S.call(0x224d,{a:8,y:7})},joy:0,steps:44},
 barrier:{type:4,hide:1,speed:0,steps:32},
 barrierhit:{type:0xc,hide:1,speed:0,steps:44},
 orange:{type:7,hide:1,speed:4,steps:48},
 green:{type:0xa,hide:1,speed:4,steps:48},
 blue:{type:8,hide:1,speed:4,steps:48},
 orange2:{type:9,hide:1,speed:4,steps:48},
 boom:{type:0x2f,hide:1,speed:0,steps:32,set:r=>{r[0x67f]=6}},
 frog:{type:0xf,hide:1,speed:4,steps:48},
 frogride:{type:0x14,x:0x66,y:0xe0,set:r=>{r[0x6bb]=0x29;r[0x6af]=5;r[0x6d3]=16},steps:110,joy:t=>t<60?U:(t&2?L:R)|U},
 jugger:{type:0x15,hide:1,speed:4,steps:96,y:0x70},
 flag:{type:0x17,hide:1,speed:0,steps:32,stage:0},
 gate:{type:0x19,hide:1,speed:0,steps:32},
 can:{type:0x1b,hide:1,speed:0,steps:8},
 saucer:{type:0x1e,hide:1,speed:3,steps:110,x:0xb8,y:0xf0,set:r=>{r[0x6af]=2;r[0x6bb]=0x42;r[0x6d3]=0;r[0x6c7]=8;r[0x2b14]=0}},
 pod:{type:0x2b,hide:1,speed:0,steps:8},
 balloon:{type:0x2c,hide:1,speed:2,steps:40,y:0x40},
 ramp:{type:0x30,hide:1,speed:0,steps:8,stage:1},
 stone:{type:0x34,hide:1,speed:0,steps:8,stage:1},
 boulders:{type:0x35,hide:1,speed:1,steps:130,x:0x70,y:0x30,stage:1,each:(r)=>{r[0x6a3]=0x30;r[0x1b]=0x80;r[0x1c]=0x9d}},
 spider:{type:0x3b,hide:1,speed:4,steps:64,stage:1},
 fast:{type:0x3d,hide:1,speed:4,steps:48,stage:1,y:0xe0},
 spinner:{type:0x3f,hide:1,speed:4,steps:48,stage:1},
 rubble:{type:0x41,hide:1,speed:0,steps:8,stage:2},
 debris:{type:0x4a,hide:1,speed:0,steps:8,stage:3},
 craft:{type:0x42,hide:1,speed:2,steps:130,stage:2,y:0x30,x:0x28,each:r=>{r[0x6a3]=0x30;r[0x1b]=0x90;r[0x1c]=0x9d;}},
 convoy:{type:0x4b,hide:1,speed:4,steps:150,stage:3,each:r=>{r[0x1b]=0xf0}},
 crab:{type:0x4d,hide:1,speed:4,steps:64,stage:3},
 truck:{type:0x4f,hide:1,speed:4,steps:40,stage:4,y:0x34,set:r=>{r[0x6bb]=r[0x18de];r[0x6af]=10}},
 truck2:{type:0x4f,hide:1,speed:4,steps:40,stage:4,y:0x34,set:r=>{r[0x6bb]=r[0x18df];r[0x6af]=14}},
 mines:{type:0x50,hide:1,speed:4,steps:120,stage:5,y:0x50,each:r=>{r[0x1b]=0xf0;r[0x1c]=0x9c}},
};

// the car against four things: driving, with the barrier, landing
const T={car:[0xa],stone:[0x34],craft:[0x46,0x5f,5],dropper:[0x51,0x65,6]};
const V={stone:0,craft:3,dropper:5};
for(const k in T)for(const h of ['drive','shield','jump']){const [ty,sh,co]=T[k];const dl=k=='car'?0:10;
SCENES['meet_'+k+'_'+h]={type:ty,y:0x30,x:0x56,steps:k=='car'?64:78,stage:0,set:r=>{if(k=='car')r[0x6a3]=0x3e;if(sh){r[0x6bb]=sh;r[0x6af]=co;}},
  each:(r,t)=>{if(h=='shield'&&t<30)r[0x5e]=100;if(k=='dropper'){r[0x1b]=0xf0;r[0x6d3]=60;r[0x67f]=60;}
   if(k!='car'&&r[0x673]==ty&&t<40){r[0x68b]=k=='stone'?0x56:0x50;if(t<dl)r[0x6a3]=0x30;else if(t==dl)r[0x6a3]=0x3e;else if(k=='dropper'||k=='craft')r[0x6a3]=0x3e+(t-dl)*5-(k=='craft'?r[0x17]*2:0);}
   if(k=='car'&&r[0x673]<128&&r[0x673]<0xb){r[0x68b]=0x56;}},
  joy:t=>h=='jump'&&t=={car:7,stone:8,craft:17,dropper:17}[k]?U|F:U};}
module.exports = { g, RAM, make, begin, step, seen, scene, SCENES };
