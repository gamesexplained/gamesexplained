'use strict';
// Run with Node from a clean checkout. All data comes from listing.json. Compare the
// first-gap demo by driving pass, independent of TV timing. The sampled input reaches
// $21B5 on the passes measured in plus4emu. The melody uses the real music subroutine.
// The effect clips are logs of TED writes from plus4emu. Render each clip and the tune.
const assert=require('node:assert/strict');
const g=require('../../../kit/scripts/port_check').game(__dirname);
g.lib('c16','cpu6502','ted-sound');
const how='how-it-works.html';
for(const b of ['zoneArt','scores'])g.sameBlock(b);
const {zoneArt}=g.run(how,'zoneArt');
const {crossing}=g.run(how,'crossing');
const {scores}=g.run(how,'scores');
const {melody,effects}=g.run('sound.html','audio','melody','effects');
const {firstGap}=g.run(how,'firstGap');
const original=g.listing().ram;
const art=zoneArt(original);
assert.deepEqual([...original.slice(0x2b06,0x2b09)],[0,8,0]);
assert.deepEqual([...original.slice(0x2b3b,0x2b40)],[1,8,8,8,1]);
for(let z=0;z<16;z++){
  const map=original.subarray(0x2b00+128*z,0x2b80+128*z);
  assert.ok(map.some((id,i)=>id===8 && map[i+1]===8));
}
function verifyCrossing(m,art,crossing) {
  // Enter the actual zone setup. The raster wait can always proceed since we compare by loop pass.
  m[0xff0b]=0xa2; m[0x36d]=0xff; m[0x36c]=0x40;
  const c=new C64Cpu.CPU(m,{ramSize:0x4000});
  for (const a of [0x1e2a,0x1bb0,0x1a00,0x1f3b,0x225c]) c.call(a);
  c.pc=0x1800; c.run({until:0x1909,maxSteps:2000000});
  const demo=crossing(m,art), halt={ [0x18dd]:()=>true };
  let count=0, checked=0;
  for(const [k,n] of demo.starts.entries()) {
    while (count<n) { c.step(); c.run({until:0x1909}); count++; }
    for (const fast of [false,true]) {
      const q=m.slice(), a=new C64Cpu.CPU(q,{ramSize:0x4000});
      const path=demo.run(k,fast);
      if(k===2 && fast){
        assert.deepEqual([168,224,280].map(n=>[path[n].row,path[n].down]),[[0,false],[0,true],[1,true]]);
      }
      for (let i=0;i<path.length;i++) {
        const s=path[i];
        if (i) {
          q[0x36d]=(fast?0xfb:0xff) & (i===1?0x7f:0xff);
          a.pc=0x1909; a.step(); a.run({until:0x1909,hooks:halt});
        }
        const cols=8*((q[0xe7]+256*q[0xe8])-0x2b00)+7-q[0x33e];
        assert.deepStrictEqual([q[0x33c],q[0x341],q[0x343],q[0x342],q[0x340],q[0x370],q[0x371],cols,a.pc===0x18dd],
          [s.row,+s.flying,+s.down,s.clock,s.gear,s.delay,s.phase,s.columns,!!s.impact], 'approach '+k+', fast '+fast+', pass '+s.passes);
        checked++;
      }
      assert.ok(path.at(-1).impact || path.at(-1).landed);
    }
  }
  console.log(checked,'states checked at the first gap');
}
verifyCrossing(original.slice(),art,crossing);

// Check the first column actually inserted for every shift of every zone,
// including the 32 columns after the 128 map bytes. Check all colour bands
// and every character bit combination against the site's TED renderer.
for(let z=0;z<16;z++){
  const m=original.slice(), c=new C64Cpu.CPU(m,{ramSize:0x4000});
  m[0x33d]=z; c.call(0x1a00);c.call(0x1f3b);
  c.pc=0x1800;c.run({until:0x181d});
  const colours=[0,m[0x1c94],m[0x1c99]];
  assert.deepEqual(art.colours(z),colours);
  for(let i=0;i<132*8;i++){
    c.call(0x2021);
    for(let y=6;y<20;y++)assert.equal(art.at(z,i,y),m[0xc00+y*40]);
  }
  assert.equal(m[0x33f],124);
  for(let y=6;y<20;y++){
    const attr=m[0x800+40*y];
    assert.equal(art.sky(z,y),attr);
    for(let v=0;v<256;v++){
      m[0xc00+y*40+(v>>3)]=v>>3;
      m[0x1000+v]=v;
    }
  }
  const ref=C16.render(m,{6:27,7:152,19:16,20:8,21:0,22:colours[1],23:colours[2]});
  for(let y=6;y<20;y++)for(let v=0;v<256;v++)for(let x=0;x<8;x++){
    assert.equal(art.pixel(v,x,art.sky(z,y),colours),ref.px[(8*y+(v&7))*320+(v&248)+x]);
  }
}
const engine=scores(original);
for(let i=0;i<3;i++){
  const m=original.slice(),cpu=new C64Cpu.CPU(m,{ramSize:0x4000});
  cpu.call(0x1a00);
  m[0x349]=[15,127,63][i]; // first $2172 with course pointer $2B04
  for(let n=1;n<=8;n++){
    for(let j=0;j<64*m[0x224c+i];j++)cpu.call(0x2346);
    const result=engine.earned(i,n);
    assert.equal(Number(Buffer.from(m.slice(0x332,0x335)).toString('hex')),result.points);
    assert.equal(m[0x349],result.remainder);
  }
}
for(let i=0;i<4;i++){
  const m=original.slice(),cpu=new C64Cpu.CPU(m,{ramSize:0x4000}), prize=engine.bonus(i);
  m[0xd8]=i;m[0x36d]=0x7f;
  cpu.pc=0x2724;cpu.run({until:0x27ab});
  assert.equal(m[0xd8],prize.index);
  assert.equal(m[0x2782],prize.rounds);assert.equal(m[0x2784],prize.each);
  assert.equal(Number(Buffer.from(m.slice(0x332,0x335)).toString('hex')),prize.points);
  assert.equal(prize.points,[10,250,500,1000][i]);
}
const frame=firstGap(original);
assert.equal(require('node:crypto').createHash('sha256').update(C16.rgba(frame)).digest('hex'),
  '27eac75d280281358d02402ffd07b810dddcfd59501f5f8d7287846e02f5e462','the 320 by 200 area of the captured first gap');
async function sound(){
  const song=melody(original),notes=song.writes.filter(([,a])=>a===0xff0e);
  assert.equal(notes.length,64);
  for(let i=0;i<64;i++){
    assert.equal(notes[i][2],original[0x1aa0+i]);assert.equal(notes[i][0],i*12*35568);
  }
  const clips=await effects();
  assert.equal(clips.length,11);
  for(const {name,log} of [{name:'Drive',log:song},...clips]){
    const wave=TEDSound.render(log,44100);
    let lo=1,hi=-1;
    for(const x of wave){lo=Math.min(x,lo);hi=Math.max(x,hi);}
    assert.ok(hi-lo>.01,name+' has audible output');
  }
}
sound().then(()=>console.log('ok - zones, colours, scores, prizes, display, and audio')).catch(e=>{console.error(e);process.exitCode=1;});
