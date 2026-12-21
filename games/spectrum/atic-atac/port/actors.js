// Movement uses signed sixteenths of a pixel. Positions in the object
// records are whole pixels. The fractional part never accumulates.
class Actors extends Atic {
  move(input) {
    const m=this.m,p=hero;
    m[0xee59]=this.room;
    if(m[p+2]&15)m[p+2]--;
    m[p+2]|=48;
    const transit=m[p+2]&15, role=(m[p]-1)>>4;
    const steps=[];
    for(let axis=0;axis<2;axis++){
      const a=p+6+axis;
      let v=signed(m[a]);
      if(!transit){
        const drag=[3,32,1][role], thrust=32;
        const dir=axis?(input&8?-1:input&4?1:0):(input&1?1:input&2?-1:0);
        v=Math.sign(v)*Math.max(0,Math.abs(v)-drag)+dir*thrust;
        v=Math.min(32,Math.max(-32,v));m[a]=v;
      }
      steps.push(transit?Math.sign(v)*(Math.abs(v)>=16?2:0):Math.trunc(v/16));
    }
    const x=m[p+3],y=m[p+4];
    m[0x5e2d]=Number(Math.abs(signed(x-88))>m[0x5e1d])+Number(Math.abs(signed(y-104))>m[0x5e1e]);
    if(!this.blocked(x+steps[0],y)){m[p+2]&=239;m[p+3]+=steps[0];}
    if(!this.blocked(x,y+steps[1])){m[p+2]&=223;m[p+4]+=steps[1];}
  }
  walk(input) {
    const m=this.m,old=this.pose(hero),role=(m[hero]-1)>>4;
    this.move(input);
    const vx=signed(m[hero+6]),vy=signed(m[hero+7]);
    if((vx||vy)&&!(this.clock&3)){
      const facing=Math.abs(vx)>=Math.abs(vy)?(vx<0?0:4):(vy<0?8:12);
      m[hero]=1+role*16+facing+(m[hero]&3);
      if(++m[0x5e2f]&1)this.audio(m[0x5e2f]&2?64:96,4);
    }
    if((input&16)&&!m[shot]&&!m[0x5e2d])this.fire(role,vx,vy);
    this.spawn();
    if(!(this.pass&15)){
      if(m[0x5e28]===1){m.set(old.slice(1),hero+3);m[hero]=old[0];this.lose();return;}
      m[0x5e28]--;this.chicken();
    }
    this.repaint(hero,old);
  }
  arrow(){
    const x=signed(this.m[shot+6]),y=signed(this.m[shot+7]);
    return 56+((y?(y<0?4:0)+Math.sign(x):x<0?6:2)&7);
  }
  fire(role,x,y) {
    const m=this.m;
    if(!(x||y))[x,y]=[[-1,0],[1,0],[0,-1],[0,1]][((m[hero]-1)&12)>>2];
    m[shot+6]=Math.sign(x)*4; m[shot+7]=Math.sign(y)*4;
    m[shot]=[64,52,this.arrow()][role];m[shot+2]=0;m[shot+15]=48;
    m[shot+1]=this.room;m[shot+3]=m[hero+3];m[shot+4]=m[hero+4];
    for(let n=[12,8,16][role];n>0;n--){
      const a=((n<<2)^7)&255;
      this.audio([n>>1|(n&1)<<7,(~n<<1|(~n&255)>>7)&255,(a<<2|a>>6)&255][role],1);
    }
    this.xor(shot);
  }
  projectile(){
    const m=this.m,t=m[shot];
    if(!t)return;
    const old=this.pose(shot);
    if(t>=64){m[shot]=64+((~this.clock>>1)&7);m[shot+5]=66;}
    else if(t>=56){m[shot]=this.arrow();m[shot+5]=70;}
    else{m[shot]=52+((t+1)&3);m[shot+5]=69+2*(this.clock&1);}
    if(m[shot+1]!==this.room){
      if(!--m[shot+15])m[shot]=0;
      return;
    }
    if(!--m[shot+15]||(m[shot+2]&1))return this.remove(shot,old);
    for(let i=0;i<2;i++){
      const next=(m[shot+3+i]+m[shot+6+i])&255;
      if(Math.abs(signed(next-[88,104][i]))>=m[0x5e1d+i]){
        m[shot+6+i]=-m[shot+6+i];this.audio(231,4);
      }else m[shot+3+i]=next;
    }
    this.repaint(shot,old);
  }
  remove(p,old){
    const m=this.m;
    this.sprite(...old);
    for(let n=(((m[0x5e25]+1)<<4)|15)&127;n>0;n-=2)this.audio(n^32,1);
    m[p+5]=this.ink;this.tint(p,m[this.shape(old[0])],old[1],old[2],this.ink,(this.lastColumn&7)?3:2);m[p]=0;
  }
  lose(){
    const m=this.m;
    if(!m[0x5e21]){this.finish(false);return;}
    m[0x5e21]--;
    m[hero+7]=m[hero];m[hero+6]=m[this.shape(m[hero])];m[hero]=103;
  }
  materialise(){
    const m=this.m,p=hero,incoming=m[p]===102;
    if(incoming&&m[0x5e3c]){
      const n=--m[0x5e3c];
      if(n && !(n&15))this.audio(128,96);
      for(let a=0x5959;a<0x595f;a++)m[a]=(m[a]&127)|(n?128:0);
      return;
    }
    const shape=m[p+7];
    if(incoming ? !(this.clock&3) : (this.clock&3)){
      m[p+6]+=incoming?1:-1;
      if(incoming&&m[p+6]===m[this.shape(shape)]){
        m[p]=shape;m[p+2]=m[p+6]=m[p+7]=0;return;
      }
      if(!incoming&&m[p+6]===255){
        for(let grave=0xeae8;grave<0xeb08;grave+=8)if(!m[grave]){
          m[p+5]=69;m.copyWithin(grave,p,p+8);m[grave]=143;this.xor(grave);break;
        }
        this.life();return;
      }
      const n=m[p+6];
      m[p+2]=m[p+4];this.sprite(shape,m[p+3],m[p+4]-n,1,n);
    }
    const n=m[p+6];
    this.tint(p,n,m[p+3],m[p+4],64+((this.clock>>2&7)||1));
    this.audio(64|(~n<<1&62)|((~n&255)>>7),16);
  }
  queue(t,n){this.m[effect]=t;this.m[effect+1]=n;}
  sound(){
    const m=this.m,t=m[effect];
    if(!t)return;
    m[effect+1]--;
    const n=m[effect+1];
    if(t===160){
      if(n>=128)m[effect]=0;
      else this.audio(m[0xa4a0+n],8);
    }else if(!n)m[effect]=0;
    else this.audio(t===100?n^67:((~(n<<3|n>>5)^64)&255),n);
  }
  noise(){
    for(const value of clicks)for(let i=1;i<=8;i++)this.audio(1,1,value>>((4+i)&7)&1);
  }
  fast(input){
    if(this.active)this.walk(input);
    else if(this.m[hero]===102||this.m[hero]===103)this.materialise();
    if(this.stage!=='play')return;
    this.projectile();this.sound();this.second();
    this.m[0x5e03]=this.clock;
  }
  velocity(p){
    for(let i=9;i>=8;i--){
      let r=this.random();
      if(i===8)r>>=1;
      this.m[p+i]=r&1?(r&4)-2:(r&2)-1;
    }
  }
  spawn(){
    const m=this.m;
    if(this.room!==m[0x5e26]){m[0x5e26]=this.room;m[0x5e27]=32;return;}
    if(m[0x5e27]?--m[0x5e27]:this.random()&15)return;
    for(let p=0xee60;p<0xee90;p+=16)if(!m[p]){
      m.copyWithin(p,0x8b6a,0x8b7a);m[p+1]=this.room;m[p+2]=m[0x8b7a+(this.clock&15)];
      for(let i=0;i<2;i++){
        const d=this.random()%(m[0x5e1d+i]-8);
        m[p+3+i]=96+(this.random()&2?d:-d);
      }
      this.velocity(p);this.xor(p);return;
    }
  }
  harm(n){
    const m=this.m;
    if(m[0x5e28]<n){this.lose();return true;}
    m[0x5e28]-=n;this.chicken();return false;
  }
  contact(p){
    if(!this.active||this.m[p+1]!==this.room||!this.near(p))return false;
    this.m[hero+2]=1;this.queue(100,16);return true;
  }
  hit(p){
    const m=this.m;
    if(!m[shot]||m[p+1]!==m[shot+1]||!this.near(p,shot))return false;
    m[shot+2]=1;return true;
  }
  burst(p){
    const m=this.m;
    this.sprite(...this.pose(p));this.tint(p,m[this.shape(m[p])],m[p+3],m[p+4],this.ink,(this.lastColumn&7)?3:2);
    m[p]=108;m[p+14]=16;this.points(155);this.xor(p);this.tint(p,m[this.shape(108)]);
  }
  drift(p,old,dx=this.m[0x5e1d],dy=this.m[0x5e1e]){
    const m=this.m;
    for(let i=0;i<2;i++){
      const q=p+3+i, next=m[q]+m[p+8+i]&255, delta=next-(i?104:88);
      if(Math.abs(delta)<(i?dy:dx))m[q]=next;
      else {
        if(delta>=0)m[p+6]&=~(1<<i);else m[p+6]|=1<<i;
        m[p+8+i]=delta>=0?-2:2;
      }
    }
    if(m[p+1]!==this.room)return;
    if(!this.active&&(m[p]&252)!==156&&(m[p]&240)!==112)return this.burst(p);
    this.repaint(p,old);
  }
  monster(p) {
    const m=this.m, t=m[p], old=this.pose(p);
    if(!t)return;
    if(t>=112&&t<128||t>=156)return this.resident(p,old);
    if(m[p+1]!==this.room){if(!--m[p+15])m[p]=0;return;}
    if(t>=108&&t<112){
      if(!--m[p+14])return this.remove(p,old);
      m[p]=108+(m[p+14]&3);this.repaint(p,old);return;
    }
    m[0x5e25]++;
    if(t>=88&&t<92){
      if(!--m[p+14])m[p]=m[p+2];
      else {
        m[p]=88+(m[p+14]&3);m[p+15]=128;
        if(!this.active)return this.burst(p);
      }
      this.repaint(p,old);return;
    }
    const weaponFirst=[76,77,92,93,98,99].includes(t);
    if(weaponFirst&&this.hit(p))return this.burst(p);
    if(this.contact(p)){
      const lethal=m[0x5e28]<=32;
      m[0x5e28]=Math.max(0,m[0x5e28]-32);this.chicken();
      if(lethal)this.lose();
      if(this.stage==='play')this.burst(p);
      return;
    }
    if(!weaponFirst&&this.hit(p))return this.burst(p);
    if(t<144||t>=156)m[p+15]=0;
    if(t===106||t===107){
      m[p+9]=(m[p+9]+1)&15;if(!m[p+9])m[p+8]=this.random()&7;
      m[p+5]=67;
      for(const i of [1,0]){
        const dir=m[p+8],step=m[0x83ca+m[p+9]*2+(i^(dir>>2&1))];
        const v=m[p+3+i]+(dir&(1<<i)?step:-step),d=v-(i?104:88);
        if(Math.abs(d)<m[0x5e1d+i])m[p+3+i]=v;
        else if(d<0)m[p+8]|=1<<i;else m[p+8]&=~(1<<i);
      }
      m[p]=(t&254)+(m[p+9]>>2&1);
      if(!this.active)return this.burst(p);
      this.repaint(p,old);return;
    }
    if(weaponFirst){
      m[p+5]=70;
      if(!(m[p+7]&(t===98||t===99?7:15)))m[p+6]=this.random()&3;
      if(!(m[p+7]&1))for(let i=0;i<2;i++){
        const v=signed(m[p+8+i])+(m[p+6]&(1<<i)?1:-1);
        m[p+8+i]=Math.max(-2,Math.min(2,v));
      }
      m[p]^=++m[p+7]&1;
    } else if(t===78||t===79){
      m[p+5]=69;m[p+7]++;if(!m[p+7])this.velocity(p);
      m[p]=(t&254)+(m[p+7]>>2&1);
    } else if(t===94||t===95||t===104||t===105){
      m[p]=(t&254)+(m[p+10]>>1&1);
      let hop=signed(++m[p+10]);
      if(hop===7){this.velocity(p);m[p+10]=-7;hop=signed(m[p+8]);}
      const y=m[p+4]+(hop>>1),delta=y-104;
      if(Math.abs(delta)>=m[0x5e1e]){
        m[p+9]=delta<0?2:-2;
        if(delta<0){m[p+6]|=2;if(m[p+10]&128)m[p+10]=0;}
        else{m[p+6]&=253;m[p+10]=-7;}
      }
      m[p+4]=y;
    } else if(t===96||t===97){
      if(!--m[p+13]){m[p+13]=17;this.velocity(p);}
      m[p]=(t&254)+(m[p+13]>>1&1);
    } else {
      if(!--m[p+13]){
        this.velocity(p);m[p+9]=signed(m[p+9])>>1;
        if(t>=148)m[p+8]=(this.clock&4)-2;
        m[p+13]=t>=148?32:16;
      }
      m[p]=(t&252)+(m[p+8]&128?0:2)+(m[p+13]>>1&1);
      m[p+5]=t>=148?66:67;
    }
    this.drift(p,old);
  }
  seek(p,x,y,away=false){
    const m=this.m,sign=away?-1:1;
    m[p+8]=Math.sign(x-m[p+3])*sign;
    m[p+9]=Math.sign(y-m[p+4])*sign;
    return !m[p+8]&&!m[p+9];
  }
  resident(p,old){
    const m=this.m,t=m[p]&252;
    const contact=this.contact(p);
    if(contact&&t===116&&this.carrying(139,69)){
      this.points(1000);this.burst(p);return;
    }
    if(contact&&this.harm(t===156?16:8))return;
    const pursue=(away=false)=>this.seek(p,m[hero+3],m[hero+4],away);
    let bound=52;
    if(t===112){
      bound=56;
      const target=0xeae0,key=0xeac8;
      let change=false;
      if(m[target]&&m[target+1]===m[p+1]){
        if(this.seek(p,m[target+3],m[target+4])){
          if(m[target+1]===this.room)this.xor(target);
          m[target+1]=107;change=true;
        }
      }else if(m[p+6]&128||!m[key]||m[key+1]!==m[p+1]){
        m[p+6]|=128;pursue();
      }else change=this.seek(p,m[p+11],m[p+12]);
      if(change){
        const flag=m[p+6]&64;
        m[p+11]=flag?140:104;m[p+12]=flag?104:56;m[p+6]^=64;
      }
    }else if(t===156){
      let dx=8,dy=0; m[p+8]=m[p+9]=0;
      let q=0xeb18;
      while(q<0xeb58&&(!m[q]||m[q+1]!==m[p+1]))q+=8;
      if(q<0xeb58){
        if(this.seek(p,m[q+3],m[q+4])){
          if(this.room===m[q+1])this.xor(q);
          m[q]=0;dx=m[p+3];dy=m[p+4];
        }else{dx=dy=60;m[p]=t+((this.pass>>2)&3);}
      }
      if(!this.active){this.seek(p,88,58);dx=88;dy=58;}
      return this.drift(p,old,dx,dy);
    }else if(t===124&&this.carrying(138,70))pursue(true);
    else if(t===124&&this.room!==m[p+1]){
      m[p+11]=m[p+12]=104;this.seek(p,138,70);
      if(!this.clock){
        const room=this.random()&127;
        if(m[0xa855+room*2]<3&&room!==this.room)m[p+1]=room;
      }
    }else pursue();
    m[p]=t+((this.pass>>2)&3);
    if(!this.active){
      bound=52;pursue(true);
      if(!(m[p+8]&m[p+9]))m[p+8]=m[p+9]=1;
    }
    this.drift(p,old,bound,bound);
  }
  object(p) {
    const m=this.m,t=m[p];
    if(!t)return;
    if(p>=0xee60)return this.monster(p);
    if(t===49)this.drop();
    else if(t>=80&&t<88)this.food(p);
    else if(t===161)this.mushroom(p);
    else if(t===143)this.tint(p);
    else if(t>=128&&t<=142)this.portable(p);
  }
  runPass(poll){
    const m=this.m;
    m[0x5e25]=0;
    if(m[0x5e14]&1){
      for(let p=0xeaa8;p<0xeee0;p+=p<0xee60?8:16){
        if(poll)poll(p);
        if(this.stage!=='play')return;
        if(p>=0xee60||m[p+1]===this.room)this.object(p);
        if(this.stage!=='play')return;
      }
    }
    for(const p of this.sides())if(this.door(p))return;
    this.put(0x5e12,this.pass+1);
    if(!(m[0x5e14]&1))this.initialPaint();
    m[0x5e14]|=1;
    const next=this.word(0x5e05)+this.word(0x5c78);
    this.put(0x5e05,(next&0xff00)|((next+this.pass)&255));
    m[0x5e20]=this.keys.has('z')?2:0;
    this.restock();
    if(this.room===142)this.finish(true);
  }
  get direction(){
    const keys=this.keys;
    return ['w','q','e','r','t'].reduce((n,k,i)=>n|(keys.has(k)?1<<i:0),0);
  }
  frame(){
    const m=this.m,k=this.keys;
    this.ticks++;
    if(this.stage==='cover'){
      if(k.size)this.menu(true);
      return;
    }
    if(this.stage==='menu'){
      for(let i=0;i<3;i++){
        if(k.has(String(i+1)))m[0x5e00]=(m[0x5e00]&249)|i<<1;
        if(k.has(String(i+4)))m[0x5e00]=(m[0x5e00]&231)|i<<3;
      }
      this.captions();
      if(k.has('0')){this.put(0x5c78,this.ticks&65535);this.start();}
      return;
    }
    if(this.stage!=='play'){if(!--this.wait)this.menu();return;}
    if(k.has(' ')){
      if(!this.pauseKey)this.paused=!this.paused;
      this.pauseKey=true;
    }else this.pauseKey=false;
    if(this.paused||this.pauseKey)return;
    this.put(0x5c78,this.word(0x5c78)+1);
    if(this.falling){this.fall();return;}
    if(!m[0x5e14]){this.runPass();this.debt=0;return;}
    this.fast(this.direction);
    if(this.stage!=='play')return;
    this.debt+=69888;
    if(this.debt>=0){
      this.runPass();
      this.debt-=m[hero]===102?131000:145000+8500*m[0x5e25];
    }
  }
}
