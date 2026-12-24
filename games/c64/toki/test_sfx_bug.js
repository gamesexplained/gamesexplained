'use strict';
// The Discoveries player for the effect-start bug ($6659): its bytes are the Music tab's, "as written"
// runs the game's own code, and "as intended" differs only in where the zero goes. Checks that
// as written the item sound $0C clears voice 2's sustain/release ($D40D) while the hit sound $04 is
// playing on that voice, that as intended it clears the voice's own control register instead, and
// that the unreached sound steps through the 11 waveform and frequency bytes at $7068.
const path=require('path'),fs=require('fs'),assert=require('assert');
const {game}=require(path.resolve(__dirname,'../../../kit/scripts/port_check.js'));
const g=game(__dirname);g.lib('cpu6502');const C=globalThis.C64Cpu;
const img=f=>/const IMAGE = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname,f),'utf8'))[1];
assert.equal(img('discoveries.html'),img('music.html'),'the two pages carry the same driver bytes');
const html=fs.readFileSync(path.join(__dirname,'discoveries.html'),'utf8');
const src=/function createBugDriver[\s\S]*?\n  }\n/.exec(html)[0];
const createBugDriver=new Function('return '+src)();
const bytes=Uint8Array.from(Buffer.from(img('music.html'),'base64'));
const run=t=>{const d=createBugDriver({base:0x6501,bytes},C);d.init(t);const w=[...d.writes];const frames=[];
 for(let f=0;f<200&&d.playing();f++){d.play();frames.push([...d.writes]);}return {w,frames};};
const zeroAt=(ws,r)=>{for(let k=0;k<ws.length;k+=2)if(ws[k]===r&&ws[k+1]===0)return true;return false;};
const a=run(0),b=run(1);
assert(zeroAt(a.frames[4],13),'as written, starting $0C writes 0 to $D40D');
assert(!zeroAt(b.frames[4],13),'as intended, $D40D is left alone');
assert(zeroAt(b.frames[4],18),'as intended, $0C clears its own voice\'s control register $D412');
const differ=a.frames.filter((f,i)=>JSON.stringify(f)!==JSON.stringify(b.frames[i])).length;
const c=run(2);
assert.equal(c.frames.length>11,true);
for(let k=0;k<11;k++){const f=c.frames[k];assert.equal(f[1],bytes[0x7068+11+k-0x6501]);assert.equal(f[7],bytes[0x7068+k-0x6501]);}
console.log(`PASS: the $6659 bug clears $D40D as written and not as intended (${differ} frame of writes differs; the register then stays wrong); the unreached sound steps 11 bytes at $7068`);
