'use strict';
// The three hidden items the manual calls Ninja Magic, run in the game's own code from the
// published listings: what each pickup sets (resident $597D), and the three room checks
// that read it (Wilderness $A749, Palace $BE04, Inner Sanctum $BE85).
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {CPU}=require('../../../kit/cpu/cpu6502.js');
function listing(slug){const m=new Uint8Array(65536);for(const id of ['resident',slug])for(const r of JSON.parse(fs.readFileSync(path.join(__dirname,'parts',id,'listing.json'))).records)if(r.b)m.set(r.b,r.a);return m;}
const EFFECT=0x7d,CYCLE_LO=0xb0,CYCLE_HI=0xb1,STATE=0x77,TICK=0x1b,STARTED=0x26d,CODE=0x27a,X=0x54,Y=0x55,POWER=0xc8;
const stub=c=>{c.rts();};
let cases=0;

// The pickups: code $10 starts the colour cycle, $12 sets effect 5, $13 effect 2 with its start tick.
for(const [slug,code,check] of [['wilderness',0x10,m=>m[CYCLE_HI]===0x23&&m[EFFECT]===0],['palace',0x12,m=>m[EFFECT]===5],['inner-sanctum',0x13,m=>m[EFFECT]===2&&m[STARTED]===77]]){
 const m=listing(slug);m[CODE]=code;m[EFFECT]=0;m[CYCLE_HI]=m[CYCLE_LO]=0;m[TICK]=77;
 new CPU(m,{port:0x35}).call(0x597d,{},{hooks:{0x63cb:stub,0x69dc:stub,0x65bf:stub}});
 assert.ok(check(m),'pickup '+code.toString(16));cases++;
}

// Effect 2 lasts 250 game ticks: the sprite-colour pass at $561F clears it after that.
for(let elapsed=0;elapsed<256;elapsed++){
 const m=listing('inner-sanctum');m[EFFECT]=2;m[CYCLE_HI]=m[CYCLE_LO]=0;m[STARTED]=10;m[TICK]=(10+elapsed)&255;
 new CPU(m,{port:0x35}).call(0x561f,{},{hooks:{0x5671:stub}});
 assert.equal(m[EFFECT],elapsed<250?2:0,'effect 2 at '+elapsed);cases++;
}

// Wilderness: the hazard at Y $64-$71, X $82 or more kills (power 0, death action) unless the colours cycle.
for(const cycling of [0,1])for(const y of [0x63,0x64,0x71,0x72])for(const x of [0x81,0x82,0xff]){
 const m=listing('wilderness');m[STATE]=0;m[0x805]=0x42;m[Y]=y;m[X]=x;m[POWER]=20;m[CYCLE_HI]=cycling;m[CYCLE_LO]=0;let died=false;
 new CPU(m,{port:0x35}).call(0xa749,{a:2},{hooks:{0x583a(c){died=true;c.rts();}}});
 assert.equal(died,!cycling&&y>=0x64&&y<0x72&&x>=0x82,'wilderness '+[cycling,y,x]);
 if(died)assert.equal(m[POWER],0);cases++;
}

// Palace boundary $16: with no effect, the colour cycle and dissolve start and the room retries.
for(const effect of [0,2,5]){
 const m=listing('palace');m[EFFECT]=effect;m[CYCLE_HI]=0;let dissolved=false,retried=false;
 new CPU(m,{port:0x35}).call(0xbe04,{a:0x16},{hooks:{0x73ff(c){dissolved=true;c.rts();},0xbe16(c){retried=true;c.rts();}}});
 assert.equal(dissolved,effect===0);assert.equal(retried,effect===0);assert.equal(m[CYCLE_HI],effect?0:1);cases++;
}

// Inner Sanctum boundary $0E: unless effect 2 is on, the opponent slot starts the script at $4E3E.
for(const effect of [0,2,5]){
 const m=listing('inner-sanctum');m[EFFECT]=effect;m[STATE]=0;let script=null;
 new CPU(m,{port:0x35}).call(0xbe85,{a:0x0e},{hooks:{0x7e00(c){script=c.y<<8|c.x;c.rts();}}});
 assert.equal(script,effect===2?null:0x4e3e);assert.equal(m[STATE],effect===2?0:1);cases++;
}
console.log('PASS: Ninja Magic',cases,'cases');
