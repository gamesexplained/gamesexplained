'use strict';
// Run the same blocks as the published pages, with the game's own code
// as the oracle. Only this test runs the Z80. No ROM or snapshot needed.
const path=require('node:path'),assert=require('node:assert/strict');
const kit=path.resolve(__dirname,'../../../kit/spectrum');
const {CPU}=require(kit+'/z80');
const g=require(kit+'/../scripts/port_check').game(__dirname);
const source=g.listing().ram;
const blocks=['castle','game','actors'].map(n=>g.sameBlock('port/'+n+'.js').text);
const {Actors,doorMask,clicks}=new Function(blocks.join('\n')+'\nreturn {Actors,doorMask,clicks}')();
const hex=n=>n.toString(16);
function oracle(seed,role) {
  const port=new Actors(source),ram=source.slice();
  let keys=0;
  const cpu=new CPU(ram,{io:{in(port){if(port===0xfbfe)return 255^(keys&28|(keys&1)<<1|(keys&2)>>1);return 255;}}});
  for(let i=0;i<doorMask.length*4;i++)ram[4096+i]=parseInt(doorMask.slice((i>>3)*2,(i>>3)*2+2),16)&(1<<(i&7))?0:255;
  ram.set(clicks);
  ram[0x5e00]=port.m[0x5e00]=role*8;
  ram[0x5c78]=port.m[0x5c78]=seed;
  const r=[];
  port.readR=()=>{if(!r.length)throw Error('missing R');return r.shift();};
  function run(start,end,regs={}){
    Object.assign(cpu,{pc:start,sp:0x5dfe},regs);
    cpu.push(0x3ffe);
    let left=2000000;
    do{
      if(!--left)throw Error('stuck '+hex(cpu.pc));
      const sample=ram[cpu.pc]===237&&ram[cpu.pc+1]===95;
      cpu.step();
      if(sample)r.push(cpu.a);
    }while(cpu.pc!==end);
  }
  function compare(label,regions=[[0x4000,0x5b00],[0x5e12,0x5e15],[0x5e1a,0x5e1b],[0x5e1d,0x5e22],[0x5e25,0x5e57],[0xea90,0x10000]]){
    let dif=[];
    for(const [a,b] of regions)if(!Buffer.from(port.m.buffer,a,b-a).equals(Buffer.from(ram.buffer,a,b-a)))for(let i=a;i<b;i++)if(port.m[i]!==ram[i])dif.push(hex(i)+'='+hex(port.m[i])+'/'+hex(ram[i]));
    if(dif.length)throw Error(label+' '+dif.length+' mismatches port/Z80 '+dif.slice(0,14).join(', ')+' last '+dif.slice(-3));
  }
  function begin(){
    run(0x7d9a,0x7dc3);port.start();compare('initial');
  }
  function pass(n) {
    run(0x7dc3,0x7dc3);port.runPass();compare('pass '+n);
  }
  function tick(n,bits) {
    keys=bits;
    ram[0x5c78]++;port.m[0x5c78]++;
    run(0x7eb2,0x3ffe);
    port.fast(bits);compare('tick '+n);
  }
  return {port,ram,cpu,begin,pass,tick,run,compare};
}
for(let role=0;role<3;role++){
 let o=oracle(17,role);o.begin();o.pass(0);
 for(let n=1;n<=480;n++){
   o.tick(n,n<185?0:[1,2,8,4,17,18,24,20][Math.floor(n/22)%8]);
   if(!(n%2))o.pass(n);
 }
 console.log('passed',role);
}
{
 const o=oracle(0,0);o.begin();
 for(let i=0;i<150;i++){
  o.ram[0xea91]=o.port.m[0xea91]=i;
  o.run(0x9147,0x7dc3);o.port.enter();o.compare('entry '+i);
  if(i!==142)o.pass('fittings '+i);
 }
 console.log('rooms passed');
 o.run(0x96ec,0x8c4a);o.port.finish(true);o.compare('win');
 for(let i=0;i<=152;i++){
   o.ram.fill(0,0x5e40,0x5e53);
   for(let j=0;j<i;j++)o.ram[0x5e40+(j>>3)]|=1<<(j&7);
   o.port.m.set(o.ram.slice(0x5e40,0x5e53),0x5e40);
   o.run(0x96c9,0x3ffe);
   assert.equal(parseInt(hex(o.ram[0x5e54]),10),o.port.progress()%100);
 }
 console.log('win and progress passed');
}
// Read back the actual object rooms after each of the eight starts.
{
 const columns=[[],[],[]],keys=[];
 for(let seed=0;seed<8;seed++){
   const o=oracle(seed,0);o.begin();
   columns.forEach((rooms,j)=>rooms.push(o.ram[0xeaa9+8*j]));
   // The Green and Red Keys use the same three bits of the clock, and the
   // mummy starts beside the Red one: Discoveries, "one sighting".
   keys.push([o.ram[0xeac1],o.ram[0xeac9]]);
   assert.equal(o.ram[0xee91],o.ram[0xeac9]);
 }
 assert.deepEqual(keys,[[5,23],[6,19],[7,9],[109,13],[37,137],[36,135],[35,128],[34,133]]);
 assert.deepEqual(columns.map(rooms=>new Set(rooms).size),[8,8,2]);
 assert.deepEqual(columns[2],[124,43,124,43,124,43,124,43]);
 assert.deepEqual(columns.map(rooms=>rooms[7]),[23,16,43]);
}
// Put the knight on either side of the vampire.
// Check the original's position after every call, with and without the cross.
for(const side of [-1,1])for(const cross of [false,true]){
 const o=oracle(0,0);o.begin();
 const p=0xeea0;
 for(const m of [o.ram,o.port.m]){
   m[0xea90]=5;m[0xea91]=m[p+1];
   m.set([88+44*side,104],0xea93);m.set([88,104],p+3);
   if(cross)m.set([138,70],0x5e32);
 }
 for(let i=0;i<28;i++){
   o.ram[0x5e12]=o.port.m[0x5e12]=i;
   o.run(0x7e7e,0x3ffe,{ix:p,h:0x3f,l:0xfe});o.port.monster(p);
   assert.equal(o.ram[p+3],88+(i+1)*side*(cross?-1:1));
   o.compare('vampire '+side+' '+cross+' '+i,[[p,p+16]]);
 }
}
console.log('key clues and vampire pursuit passed');
// Values around every main door comparison, including repeated and absent pieces.
{
 const o=oracle(0,0);o.begin();o.pass(0);
 const p=o.port.sides().find(p=>o.ram[p]===36);
 const choices=[0,140,141,142];
 for(const a of choices)for(const b of choices)for(const c of choices){
   for(const m of [o.ram,o.port.m]){
     m[0x5e32]=a;m[0x5e36]=b;m[0x5e3a]=c;
     m.set([1,0,0,152,127],0xea90);
   }
   const ok=a===140&&b===141&&c===142;
   o.run(0x961b,ok?0x7dc3:0x3ffe,{ix:p});
   assert.equal(!!o.port.door(p),ok);
   assert.equal(o.ram[0xea91],ok?142:0);
   o.compare('door '+[a,b,c]);
 }
}
// A shaft is eleven nested squares of colour, redrawn at each frame.
{
 const o=oracle(0,0);o.begin();o.port.falling=1;o.port.wait=129;
 o.run(0x8093,0x3ffe);o.run(0x9bf1,0x3ffe,{a:150});
 o.port.clear();o.port.outline(150);o.compare('shaft');
 for(let t=1;t<=128;t++){
   o.ram[0x5c78]=o.port.m[0x5c78]=t;
   o.run(0x975a,0x976e,{a:t});o.port.fall();o.compare('shaft '+t);
 }
}
// Put the hero over each open trap on the two-drop route. The shaft
// loop above covers the display; resume at its jump to cross_threshold.
for(const [from,to] of [[33,3],[3,101]]){
 const o=oracle(0,0);o.begin();
 const p=o.port.sides(from).find(q=>o.ram[q]===25);
 assert(p);
 for(const m of [o.ram,o.port.m]){
   m[0x5e05]=1;
   m.set([1,from,0,m[p+3],m[p+4],71,0,0],0xea90);
 }
 o.run(0x91c5,0x9746,{ix:p});assert(o.port.door(p));
 o.run(0x9771,0x7dc3,{ix:p});o.port.cross(p);
 assert.equal(o.ram[0xea91],to);
 o.compare('trap '+from,[[0xea90,0xea98]]);
}
console.log('both trapdoor landings passed');
// Attribute and bitmap orientations.
for(let i=0;i<8;i++){
 const o=oracle(0,0);
 for(let col=0;col<2;col++){
   o.run(col?0x9980:0x9962,0x3ffe,{b:i*32,c:1,d:80,e:48});
   o.port.picture(1,48,80,i*32,!!col);o.compare('orientation '+i,[[0x4000,0x5b00]]);
 }
}
{
 const o=oracle(0,0);o.port.menu(true);
 o.run(0x6000,0x7c32);o.run(0x7c32,0x7c2f);o.run(0x7c2f,0x7c32);
 o.compare('menu',[[0x4000,0x5b00]]);
}
console.log('main door, shaft, orientations and menu passed');
{
 const o=oracle(33,1);o.begin();o.pass(0);
 for(const a of [0xeab8,0xeab0,0xeaa8,0xeac0,0,0,0]){
   for(const m of [o.ram,o.port.m]){
     m[0xea90]=17;m[0x5e20]=2;m[0x5e1f]=0;
     if(a){m[a+1]=0;m[a+3]=m[0xea93];m[a+4]=m[0xea94];}
   }
   if(a){o.run(0x92f5,0x3ffe,{ix:a});o.port.portable(a);}
   else{o.run(0x93e3,0x3ffe,{ix:0xee58});o.port.drop();}
   o.compare('take/drop '+hex(a));
 }
 o.run(0x8c35,0x8c4a);o.port.finish(false);o.compare('game over');
}
{
 const o=oracle(1,0);o.begin();
 for(const n of [...Array.from({length:241},(_,i)=>240-i),...Array.from({length:241},(_,i)=>i)]){
   o.ram[0x5e28]=o.port.m[0x5e28]=n;
   o.run(0x8b8a,0x3ffe);o.port.chicken();o.compare('energy '+n);
 }
}
for(let role=0;role<3;role++){
 const c=new Actors(source);
 c.menu(true);c.keys.add(String(role+4));c.frame();c.keys.clear();c.keys.add('0');c.frame();c.keys.clear();
 for(let i=0;i<220;i++)c.frame();
 assert.equal(c.stage,'play');assert.equal((c.m[0xea90]-1)>>4,role);
 c.keys.add(' ');c.frame();assert(c.paused);const before=Buffer.from(c.m);c.keys.clear();c.frame();
 assert(before.equals(Buffer.from(c.m)));
 c.keys.add(' ');c.frame();c.keys.clear();c.frame();assert(!c.paused);
 for(let n=0;n<15000&&c.stage==='play';n++)c.frame();
 assert.equal(c.stage,'over');
 for(let n=0;n<500;n++)c.frame();
 assert.equal(c.stage,'menu');
}
console.log('inventory, energy and autonomous game cycle passed');
// Run each permanent resident's dispatcher in its own room. Start at
// distance, start in contact, and supply the items they test for.
for(let i=0;i<5;i++)for(let trial=0;trial<3;trial++){
 const o=oracle(1,0);o.begin();const p=0xee90+16*i;
 for(const m of [o.ram,o.port.m]){
   m[0xea90]=1;m[0xea91]=m[p+1];
   if(trial)m.set([80,80],0xea93);
   if(trial===2){
     m.set([138,70],0x5e32);m.set([139,69],0x5e36);
     for(const a of [0xeae0,0xeb18]){m[a+1]=m[p+1];m[a+3]=m[p+3]+1;m[a+4]=m[p+4];}
   }
 }
 o.run(0x9147,0x7dc3);o.port.enter();o.pass('resident '+i);
 for(let step=0;step<28&&o.ram[p]&&o.port.active;step++){
   o.ram[0x5e12]=o.port.m[0x5e12]=step;
   o.run(0x7e7e,0x3ffe,{ix:p,h:0x3f,l:0xfe});o.port.object(p);
   o.compare('resident '+i+' trial '+trial+' step '+step);
 }
}
console.log('residents passed');
for(const [type,count] of [[100,16],[101,10],[160,16]]){
 const o=oracle(1,0);o.begin();
 o.port.queue(type,count);o.ram.set([type,count],0xeaa0);
 for(let n=0;n<=count&&o.ram[0xeaa0];n++){
  o.run(0x7e7e,0x3ffe,{ix:0xeaa0,h:0x3f,l:0xfe});
  o.port.sound();o.compare('sound '+type+' step '+n);
 }
 assert.equal(o.port.m[0xeaa0],0);
}
console.log('timed effects passed');
// Each class and each colour at a real opening. Choose faces from the
// live pair table and pass IX as the scenery dispatcher does.
{
 const o=oracle(1,0);o.begin();o.pass(0);
 for(const type of [1,2,3,8,9,10,11,12,13,14,16,23,26,32,33,34,35]){
  const gate=[16,23,26].indexOf(type);
  const isKey=type>=8&&type<16;
  let offset=0x645d;
  const original=type>=32?type<34?2:1:type;
  while(offset<0x757d&&source[offset]!==original)offset+=8;
  assert(offset<0x757d);
  const p=offset+0x8a83;
  for(let variant=0;variant<5;variant++){
   for(const m of [o.ram,o.port.m]){
     m[p]=type;m[p^8]=type;
     m[0x5e14]=1;m[0x5e12]=1;
     m.set([1+16*(variant%3),m[p+1],0,m[p+3],m[p+4],71,0,0],0xea90);
     m.set([variant===4?0:129,m[0x925c+(variant&3)]],0x5e32);
   }
   const ok=gate>=0?gate===variant%3:isKey?variant===(type&3):type<32||!!(type&1);
   o.run(source[0x802a+2*type]+256*source[0x802b+2*type],ok?0x7dc3:0x3ffe,{ix:p});
   assert.equal(!!o.port.door(p),ok);
   o.compare('cross '+type+' variant '+variant);
  }
 }
}
console.log('ordinary, stair, coloured, secret and timed doors passed');
// Hold W's opposite key (Q), then in a separate game hold E. Both
// crossings must happen through ordinary input. Continue past transit.
for(const bits of [2,4]){
 const o=oracle(17,0);o.begin();o.pass(0);let crossed=0;
 for(let k=1;k<=350;k++){
   if(!o.ram[0x5e14])o.pass('arrival '+k);
   o.tick(k,k<186?0:bits);
   if(!(k%2))o.pass(k);
   if(o.port.room!==0&&!crossed)crossed=k;
   if(crossed&&k>=crossed+22)break;
 }
 assert(crossed);assert.equal(o.port.room,bits===2?25:7);
}
console.log('entrance to rooms 25 and 7 by keyboard passed');
// Traverse the original room lists once for each class.
for(const passage of [16,23,26]){
 const c=new Actors(source);c.start();
 const seen=new Set([0]);
 for(const i of seen)for(const p of c.sides(i,false)){
   const t=source[p],q=0x645d+((p-0x645d)^8);
   if([1,2,3,8,9,10,11,12,13,14,15,24,25,36,passage].includes(t))seen.add(source[q+1]);
 }
 assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:149},(_,i)=>i));
}
console.log('connectivity passed for all three characters');
// The floor plans on Rooms: every room once, and each ordinary doorway
// leads to a room drawn on that side of it. Room 102 sits half a room off
// the grid between two rows, so doors may be half a room out of line.
{
 const page=require('node:fs').readFileSync(path.join(__dirname,'levels.html'),'utf8');
 const plans=new Function('return '+page.match(/plans=(\[\n[\s\S]*?\n  \]);/)[1])();
 const spots=new Map();
 plans.forEach(([,rows,extra=[]],floor)=>{
   const add=(room,x,y)=>{assert(!spots.has(room),'room '+room+' drawn twice');spots.set(room,{floor,x,y});};
   extra.forEach(s=>add(...s));
   rows.forEach((row,y)=>row.split(' ').forEach((cell,x)=>{if(cell&&cell!=='.')cell.split('/').forEach(n=>add(+n,x,y));}));
 });
 assert.deepEqual([...spots.keys()].sort((a,b)=>a-b),Array.from({length:150},(_,i)=>i));
 const c=new Actors(source);c.start();
 let doors=0;
 for(const [room,at] of spots)for(const p of c.sides(room)){
   const m=c.m,t=m[p],other=m[p^8];
   if(m[p+1]!==room||other===3||!(t===1||t===2||t>=8&&t<=15||t>=32&&t<=35))continue;
   const to=spots.get(m[(p^8)+1]),label='door '+room+' to '+m[(p^8)+1];
   assert.equal(to.floor,at.floor,label);
   const across=!!(m[p+5]&64),sign=(across?m[p+3]>88:m[p+4]>104)?1:-1;
   const [along,off]=across?[to.x-at.x,to.y-at.y]:[to.y-at.y,to.x-at.x];
   assert(along*sign>=1&&along*sign<=2&&Math.abs(off)<=0.5,label);
   doors++;
 }
 console.log('floor plans agree with '+doors+' doorways');
}
