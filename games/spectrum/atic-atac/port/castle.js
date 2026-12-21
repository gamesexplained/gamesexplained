// The page reads artwork and tables from the listing. All drawing happens
// in a private Spectrum screen, so overlapping objects combine by XOR.
class Castle {
  constructor(source) {
    this.m = new Uint8Array(65536);
    for (const [a, b] of Castle.data) this.m.set(source.subarray(a, b), a);
    this.stage = 'cover';
    this.ticks = 0;
    this.keys = new Set();
    this.refresh = 1983;
    this.audio = () => {};
  }
  static data = [[0x4000,0x5b00],[0x600d,0x7c19],[0x7cea,0x7d8a],
    [0x83ca,0x83ea],[0x8b6a,0x8b8a],[0x8c59,0x8c63],[0x925c,0x9260],
    [0x9481,0x9489],[0x94dd,0x94f5],[0x967f,0x96af],[0x9710,0x9731],
    [0x97a9,0x986a],[0x9883,0x988b],[0x98c4,0x98c8],[0x990c,0x9924],
    [0xa331,0xa379],[0xa4a0,0xa4b0],[0xa4be,0xd505]];
  word(p) { return this.m[p] | this.m[p+1]<<8; }
  put(p,n) { this.m[p]=n; this.m[p+1]=n>>8; }
  get room() { return this.m[0xea91]; }
  get pass() { return this.word(0x5e12); }
  get clock() { return this.m[0x5c78]; }
  get ink() { return this.m[0x5e1a]; }
  pixel(x,y) { return 0x4000 | (y&192)<<5 | (y&7)<<8 | (y&56)<<2 | (x&255)>>3; }
  cell(x,y) { return 0x5800+((y&248)<<2)+((x&255)>>3); }
  clear() {
    for (let p=0x4000;p<0x5800;p+=32) this.m.fill(0,p,p+24);
  }
  rect(x,y,w,h,ink) {
    for(let i=0,p=this.cell(x,y);i<h;i++,p+=32) this.m.fill(ink,p,p+w);
  }
  glyph(x,y,code,base=0xbe4c) {
    const m=this.m;
    for(let j=0;j<8;j++) m[this.pixel(x,y+j)]=m[base+code*8+j];
  }
  text(x,y,addr,ink=this.m[addr++]) {
    let code;
    do {
      code=this.m[addr++];
      this.glyph(x,y,code&127);
      this.m[this.cell(x,y)]=ink;
      x+=8;
    } while(code<128 && addr<65536);
    return addr;
  }
  digits(x,y,p,count) {
    for(let i=0;i<count;i++){
      const v=this.m[p+i];
      this.glyph(x+16*i,y,v>>4,0xbfcc);
      this.glyph(x+16*i+8,y,v&15,0xbfcc);
    }
  }
  time(x=200,y=64) {
    this.glyph(x,y,this.m[0x5e3d]&15,0xbfcc);
    this.digits(x+8,y,0x5e3e,1);
    this.digits(x+32,y,0x5e3f,1);
  }
  panel() {
    for(let i=0;i<192;i++) this.glyph(192+8*(i%8),i&248,this.m[0xb32a+i],0xb03a);
    this.digits(200,80,0x5e2a,3);
  }
  panelColours() {
    const ink=this.ink, paper=(~ink)&7, c=paper<2?68:paper;
    this.rect(192,0,8,24,c);
    this.rect(200,144,3,3,ink);
    this.rect(208,168,1,1,ink);
    this.rect(208,176,2,2,ink);
    this.rect(208,152,1,1,c);
    for(const [y,h,col] of [[125,3,71],[95,4,70],[72,1,69],[80,1,71],[56,1,67],[64,1,71]])
      this.rect(200,y,6,h,col);
  }
  line(x,y,u,v) {
    const dx=Math.abs(u-x),dy=Math.abs(v-y),steep=dy>dx;
    const n=Math.max(dx,dy), sign=Math.sign(steep?u-x:v-y);
    const step=sign*Math.min(255,Math.floor(Math.min(dx,dy)*256/(n||1)));
    const plot=(a,b)=>{this.m[this.pixel(a,b)]|=128>>(a&7);};
    let frac=step&255;
    for(let i=0;i<=n;i++,frac+=step){
      const d=frac>>8;
      plot(steep?x+d:x+i*Math.sign(u-x),steep?y+i*Math.sign(v-y):y+d);
    }
    plot(u,v);
  }
  outline(id) {
    const m=this.m, style=0xa854+id*2, layout=0xa982+m[style+1]*6;
    m[0x5e1a]=m[style];
    m[0x5e1d]=m[layout]; m[0x5e1e]=m[layout+1];
    this.rect(0,0,24,24,this.ink);
    const points=this.word(layout+2);
    let p=this.word(layout+4);
    while(p && p<65536 && m[p]!==255) {
      const a=points+2*m[p++];
      while(p<65536 && m[p]!==255) {
        const b=points+2*m[p++];
        this.line(m[a],m[a+1],m[b],m[b+1]);
      }
      p++;
    }
  }
  sides(room=this.room,live=true) {
    const out=[],m=this.m;
    for(let p=this.word(0x757d+room*2);p<65536 && this.word(p);p+=2) {
      let a=this.word(p)+(live?0x8a83:0);
      if(m[a+1]!==room) a+=8;
      out.push(a);
    }
    return out;
  }
  // Both the attribute tiles and their bitmaps use the same eight
  // reflections. A rotated bitmap trades rows for individual bit columns.
  picture(id,x,y,flags,colours=false,cut=0,rows=Infinity) {
    const m=this.m, p=this.word((colours?0xa64e:0xa600)+2*(id-1));
    const stride=m[p], w=stride*(colours?1:8), h=Math.min(rows,m[p+1]-cut);
    const turn=flags&64;
    const across=turn?h:w, high=turn?w:h;
    for(let j=0;j<high;j++) for(let i=0;i<across;i++) {
      const sx=turn?(flags&32?j:w-1-j):(flags&32?w-1-i:i);
      const sy=turn?(flags&128?h-1-i:i):(flags&128?h-1-j:j);
      const a=p+2+(cut+sy)*stride;
      if(colours) {
        const c=m[a+sx];
        if(c) m[this.cell(x,y)-32*j+i]=c===255?this.ink:c;
      } else {
        const bit=m[a+(sx>>3)]&(128>>(sx&7)), q=this.pixel((x&248)+i,y-j);
        const mask=128>>(i&7);
        if(!(flags&3)) m[q]&=~mask;
        if(bit) {if(flags&2)m[q]^=mask;else m[q]|=mask;}
      }
    }
  }
  fitting(p,colour) {
    const m=this.m;
    this.picture(m[p],m[p+3],m[p+4]-(colour?1:0),m[p+5],colour);
  }
  shape(type) { return this.word(0xa4be+2*(type-1)); }
  sprite(type,x,y,rows=Infinity,skip=0) {
    if(!type)return;
    const m=this.m,a=this.shape(type),n=Math.min(rows,m[a]-skip);
    for(let j=0;j<n;j++) {
      const p=a+1+2*(j+skip),q=this.pixel(x,y-j);
      const bits=(m[p]<<16|m[p+1]<<8) >>> (x&7);
      m[q]^=bits>>16; m[q+1]^=bits>>8;
      if(x&7)m[q+2]^=bits;
    }
  }
  xor(p) { this.lastColumn=this.m[p+3]>>3; this.sprite(this.m[p],this.m[p+3],this.m[p+4]); }
  tint(p,height=16,ox=this.m[p+3],oy=this.m[p+4],ink=this.m[p+5],width=0) {
    const x=this.m[p+3],y=this.m[p+4],w=width||(x&7?3:2),h=(((height+4)>>3)&31)+1;
    const col=this.cell(x,y),bg=this.ink;
    const dx=Math.sign(x-ox),dy=Math.sign(y-oy);
    for(let j=0;j<h;j++){
      const a=col-32*j;
      this.m.fill(ink,a,a+w);
      if(dx)this.m[a+(dx>0?-1:w)]=bg;
    }
    if(dy){
      const a=col+(dy>0?-32*h:32);
      if(a>=0x5800)this.m.fill(bg,a-(dx>0),a+w+(dx<0));
    }
  }
  pose(p) {return [this.m[p],this.m[p+3],this.m[p+4]];}
  repaint(p,old) {
    this.sprite(...old); this.xor(p);
    this.tint(p,this.m[this.shape(this.m[p])],old[1],old[2]);
  }
  icon(id,x,y,attr,clear=true) {
    if(clear) for(let i=0;i<20;i++){
      const q=this.pixel(x,y-i);this.m[q]=this.m[q+1]=0;
    }
    this.xorIcon(id,x,y,attr);
  }
  xorIcon(id,x,y,attr) {
    const p=0xa17d;
    this.m[p]=id; this.m[p+3]=x; this.m[p+4]=y; this.m[p+5]=attr;
    this.xor(p);
    this.tint(p,this.m[this.shape(id)]);
  }
  inventory() {
    for(let i=0;i<3;i++){
      const p=0x5e30+4*i;
      this.icon(this.word(p)?this.m[p+2]:49,200+16*i,44,this.m[p+3]);
    }
  }
  lives() {
    for(let i=0;i<3;i++){
      const x=200+16*i;
      for(let j=0;j<20;j++){
        const q=this.pixel(x,141-j);
        this.m[q]=this.m[q+1]=0;
      }
      if(i<this.m[0x5e21])this.sprite(1+((this.m[0x5e00]&24)<<1),x,141);
    }
  }
  chicken() {
    const m=this.m,now=m[0x5e28]>>3,was=m[0x5e29]>>3;
    if(now===was)return;
    const gain=now>was, y=gain?119:119-now;
    this.picture(gain?19:20,200,y,0,false,gain?0:now,gain?now:30-now);
    const q=this.pixel(200,y-(gain?now:0));
    m.fill(0,q,q+6);
    m[0x5e29]=m[0x5e28];
  }
  menu(reset=false) {
    const m=this.m;
    this.stage='menu';
    if(reset)m.fill(0,0x5e00,0x5e10);
    m.fill(0,0x4000,0x5b00);
    for(let p=0xa331;p<0xa379;p+=8)this.icon(m[p],m[p+3],m[p+4],m[p+5],false);
    this.captions();
  }
  captions() {
    const m=this.m, choice=m[0x5e00];
    let addr=0x7cf8;
    for(let i=0;i<7;i++){
      const active=i===(choice>>1&3)||i===3+(choice>>3&3);
      m[0x7cea+i]=(m[0x7cea+i]&127)|(active?128:0);
      addr=this.text(88,m[0x7cf1+i],addr,m[0x7cea+i]);
    }
    this.text(0,184,0x7d51); this.text(32,0,0x7d72);
  }
}
if(typeof module!=='undefined') module.exports=Castle;
