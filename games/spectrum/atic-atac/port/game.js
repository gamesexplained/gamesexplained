// ZEsarUX 13.0's Sinclair Spectrum 48K ROM, 48.rom (SHA-256
// d55daa439b673b0e3f5897f99ac37ecb45f974d1862b4dadb85dec34af99cb42).
// One predicate per byte at $1000..$2011, packed low bit first.
// Only the comparison with $70 determines which doors can move.
const doorMask = "7d4fcf278913d2f1e3eb59d88d373745ce5669cc3b6cec84cddd5bffb33c4ff41efffdca4475c79588c5f5f8a8559a8e4375cf993b9e1a29f53afb7ff1bfd4eb6d61dffbf7beaeefe1fffdfbfff6bfd41fa2db4d3bb96d9a3fad9f98313d4be644cc77f23fc9a4cba9ddee79f377f77b8e11f535b77f57952cffe4b5aeefaff9fef7e9edd7ede6ddedbfffafc9dffebffbbdfff79ab7ffdbfef36fd6ff57efec63d7dcae69ffa7fc7fb7e7dbef5e7b92f69d9d9fa342adb5e6ffcf1325fff133f8b3fff44fef4f4413999cf9c03f36a9039f15dd7b4efffbffd7e30ccb7ebc4ffc3bdf0f5dff9fcdfeb89b055959f6fcff4f899d6413dd792e19baf77ecfe4771be78e7392fcdeb833b8c9f997844f8ca0c3733e093b877e14b44d544e773f3bf991d3c4043b47efc4cef3bb7b848f5028ff31f1ded96cb8e3fffa8f87ec26f8ebcd9304dfce739c11000070fdfdffffebf6f7dbbe6df7eff7fb6fdbdfff77ffefbe5ba2ff68daac02ffd75eff2788973ae7efbfbfc3b007bdbfefb774aec1347f80500ffab4a499851ed3913944b8d09148129155b2ad80271708b39b91bc9166e4249b8fffce999347feefc7e9a665278feeef46629f1f4dff8fc27fc6decfe3d27e27234fa972723fb2aa7b3e3e118c2fc2397d4f56fef49f97ab1c86eb30fff763df030f2352e63912453e13e7c43989e37e97734794347edb24ded18983493f23";
// Bit patterns used for door clicks at $0000..$002F.
const clicks = [243,175,17,255,255,195,203,17,42,93,92,34,95,92,24,67,195,242,21,255,255,255,255,255,42,93,92,126,205,125,0,208,205,116,0,24,247,255,255,255,195,91,51,255,255,255,255,255];
const signed = n => n<<24>>24;
const bcd = n => ((Math.floor(n/10)%10)<<4) | n%10;
const decimal = n => (n>>4)*10+(n&15);
const hero=0xea90, shot=0xea98, effect=0xeaa0, pack=0x5e30;
class Atic extends Castle {
  random() {
    // On the Spectrum this is the refresh register. Tests supply the
    // values sampled at the corresponding reads in the original.
    if(this.readR)return this.readR();
    this.refresh=(Math.imul(this.refresh,1664525)+1013904223)>>>0;
    return this.refresh>>>25;
  }
  scatter() {
    const m=this.m, n=(this.clock+this.pass)&7;
    for(let i=0;i<3;i++)m[0x6026+8*i]=m[0x94dd+3*n+i];
    m[0x603e]=m[0x990c+(this.clock&7)];
    m[0x6046]=m[0x640e]=m[0x9914+n];
    m[0x604e]=m[0x991c+((m[0x5c79]+m[0x5e13])&7)];
    m.copyWithin(hero,0x600d,0x757d);
    let k=(this.clock&15)*256+m[0x5e12];
    for(let p=0xeee0;p<65536;p+=16,k++){
      const pair=m[p];
      if(pair!==m[p+8] || (pair!==1 && pair!==2))continue;
      if(parseInt(doorMask.slice((k>>3)*2,(k>>3)*2+2),16)&(1<<(k&7))){
        m[p]=m[p+8]=pair===1?34:32;
        m[p+5]|=8; m[p+13]|=8;
      }
    }
  }
  start() {
    const m=this.m;
    this.stage='play';
    m.fill(0,0x5e10,0x6000);
    m[0x5e21]=3; this.put(0x5e55,0xeb58);
    m.fill(0,0x4000,0x5b00);
    this.panel();this.lives();
    this.scatter();
    this.life();this.enter();
  }
  life() {
    const m=this.m;
    m[0x9488]=8+((m[0x5e00]&24)<<1);
    m[0x9482]=this.room;
    m.copyWithin(hero,0x9481,0x9489);
    m[0x5e3c]=104;
    if(m[0x5e21]!==3)this.xor(hero);
    m[0x5e28]=240;
    this.chicken(); this.lives();
  }
  enter() {
    const m=this.m;
    m[0x5e40+(this.room>>3)]|=1<<(this.room&7);
    this.clear();m[0x5e14]=0;
    this.outline(this.room);this.panelColours();this.inventory();
    this.queue(101,10);
  }
  initialPaint() {
    for(let p=hero;p<0xeee0;p+=p<0xee60?8:16)
      if(this.m[p]&&this.m[p+1]===this.room)this.xor(p);
  }
  progress() {
    let count=0;
    for(let a=0x5e40;a<0x5e53;a++){
      let byte=this.m[a];
      while(byte){count++;byte&=byte-1;}
    }
    return 1+2*Math.floor(count/3);
  }
  finish(won) {
    if(won){
      this.xor(hero);this.text(64,32,0x9710);this.text(64,48,0x9720);
    } else {
      this.clear();this.text(64,48,0x8c59);
    }
    this.m[0x5e54]=bcd(this.progress());
    for(let i=0;i<3;i++) this.text(64,64+16*i,0x967f+16*i);
    this.time(128,64);
    this.digits(128,80,0x5e2a,3);this.digits(128,96,0x5e54,1);
    this.stage=won?'escaped':'over';this.wait=487;
  }
  points(n) {
    for(let a=0x5e2c;a>=0x5e2a;a--){
      n+=decimal(this.m[a]);this.m[a]=bcd(n%100);n=Math.floor(n/100);
    }
    this.digits(200,80,0x5e2a,3);
  }
  second() {
    const m=this.m;
    if(this.clock<50)return;
    m[0x5c78]-=50;
    for(let p=0x5e3f;p>=0x5e3d;p--){
      m[p]=bcd((decimal(m[p])+1)%(p===0x5e3d?10:60));
      if(m[p])break;
    }
    this.time();
  }
  near(p,q=hero) {
    const m=this.m;
    return Math.abs(signed(m[p+3]-m[q+3]))<12 && Math.abs(signed(m[p+4]-m[q+4]))<12;
  }
  get active(){return this.m[hero]>=1&&this.m[hero]<=48;}
  carrying(id,attr) {
    for(let a=pack+2;a<pack+12;a+=4)if(this.m[a]===id&&this.m[a+1]===attr)return true;
    return false;
  }
  completeKey() {
    return [0x8c,0x8d,0x8e].every((piece,i)=>this.m[pack+2+i*4]===piece);
  }
  exchange(p=0) {
    const m=this.m, last=this.word(pack+8);
    if(last){
      m.set([m[pack+10],this.room,128,m[hero+3],m[hero+4],m[pack+11]],last);
      this.audio(32,128);this.xor(last);
    }
    m.copyWithin(pack+4,pack,pack+8);
    if(p){
      this.put(pack,p);m[pack+2]=m[p];m[pack+3]=m[p+5];
      this.xor(p);m[p+5]=this.ink;this.tint(p,this.m[this.shape(m[p])]);
      m[p]=0;this.audio(64,64);
    }else m.fill(0,pack,pack+4);
    this.inventory();
  }
  portable(p) {
    const m=this.m;
    if(!m[0x5e20])m[0x5e1f]&=253;
    else if(!(m[0x5e1f]&3)&&this.active&&this.near(p)){
      m[0x5e1f]|=3;this.exchange(p);return;
    }
    this.tint(p);
  }
  drop() {
    const m=this.m;
    if(!this.active)return;
    if(!m[0x5e20])m[0x5e1f]&=253;
    else if(!(m[0x5e1f]&3)){m[0x5e1f]|=2;this.exchange();}
    m[0x5e1f]&=254;
  }
  restock() {
    const m=this.m;
    if(this.pass&511)return;
    const p=this.word(0x5e55)+8;
    this.put(0x5e55,p>=0xedd8?0xeb58:p);
    if(p<0xedd8 && m[p+1]!==this.room && !m[p])m[p]=80+(this.clock&7);
  }
  food(p) {
    const m=this.m;
    if(!this.near(p))return this.tint(p);
    this.xor(p);m[p]=0;this.queue(160,16);
    m[0x5e28]=Math.min(240,m[0x5e28]+64);this.chicken();
  }
  mushroom(p) {
    const m=this.m;
    if(this.near(p)){
      if(!--m[0x5e28]){
        this.xor(p);m[p]=0;this.lose();return;
      }
      this.chicken();this.queue(100,16);
    }
    if((this.pass&3)===3)m[p+6]++;
    m[p+5]=m[0x98c4+(m[p+6]&3)]; this.tint(p);
  }
  // Two records eight bytes apart share a doorway. Their passage
  // rectangles use signed high nibbles and unsigned low nibbles.
  blocked(x,y) {
    const m=this.m;
    let block=Math.abs(signed(x-88))>=m[0x5e1d]||Math.abs(signed(y-104))>=m[0x5e1e];
    for(const p of this.sides()){
      const f=m[p+5];
      if((f&12)===8)continue;
      const dx=m[p+6],dy=m[p+7];
      const left=m[p+3]+(signed(dx)>>4)*4, bottom=m[p+4]+(signed(dy)>>4)*4;
      if(((x-left)&255)<=4*(dx&15)&&((bottom-y)&255)<=4*(dy&15))block=!!(f&4);
    }
    return block;
  }
  opening(p,w=17,h=17) {
    const m=this.m;
    if((m[hero+2]&15)||!this.active)return false;
    if(m[p+5]&64)w>>=1;else h>>=1;
    return ((m[hero+3]-m[p+3])&255)<w&&((m[p+4]-m[hero+4])&255)<h;
  }
  cross(p) {
    const m=this.m, q=p^8, offset=m[q+2],d=m[q+5]>>6;
    m[hero+1]=m[q+1];m[hero+3]=m[q+3]+2*(offset&15);m[hero+4]=m[q+4]-2*(offset>>4);
    this.put(hero+6,this.word(0x9883+2*d));m[hero+2]|=15;this.enter();
  }
  barrier(p,closed) {
    for(const q of [p,p^8])this.m[q+5]=(this.m[q+5]&247)|(closed?8:0);
  }
  toggle(p,pair) {
    const m=this.m,flags=m[p+5];
    m[p+5]|=3;this.fitting(p,false);m[p]^=1;
    if(pair)m[p^8]=m[p];
    this.fitting(p,false);m[p+5]=flags;
    if(pair)this.barrier(p,!(m[p]&1));
    this.noise();
  }
  door(p) {
    const m=this.m,t=m[p];
    let allowed=t>=1&&t<=3, size=t===3?32:17,height=size;
    if(t===36){
      allowed=this.completeKey();this.barrier(p,!allowed);size=32;height=48;
    } else if(t>=8&&t<=15){
      allowed=this.carrying(129,m[0x925c+(t&3)]);this.barrier(p,!allowed);
    } else if([16,23,26].includes(t)){
      allowed=this.active&&((m[hero]-1)>>4)===[16,23,26].indexOf(t);
      this.barrier(p,!allowed);
    } else if(t>=32&&t<=35){
      allowed=!!(t&1);
      if(!(this.pass&1)){
        if(m[0x5e2e])m[0x5e2e]--;
        else if(!allowed||!m[0x5e2d]){
          m[0x5e2e]=94;this.toggle(p,true);allowed=false;
        }
      }
    } else if(t===24||t===25){
      if(!(t===24?m[0x5e12]:m[0x5e05]))this.toggle(p,false);
      else if(t===25&&this.opening(p,24,24)){
        this.clear();this.outline(150);this.falling=p;this.wait=128;return true;
      }
    }
    if(allowed&&this.opening(p,size,height)){
      if(t>=8&&t<=15)m[p]=m[p^8]=t<12?2:1;
      this.cross(p);return true;
    }
    this.fitting(p,true);
    if(!m[0x5e14])this.fitting(p,false);
    return false;
  }
  fall() {
    const m=this.m;
    this.audio(255-this.wait,1);
    const colour=this.clock%8?0:71;
    for(const p of [0x596b,0x596c,0x598b,0x598c])m[p]=colour;
    let a=0x5ae0;
    for(let n=23;n>=3;n-=2){
      const v=m[a-31];
      for(const step of [1,-32,-1,32])for(let i=0;i<n;i++){m[a]=v;a+=step;}
      a-=31;
    }
    if(!--this.wait){this.cross(this.falling);this.falling=0;}
  }
}
