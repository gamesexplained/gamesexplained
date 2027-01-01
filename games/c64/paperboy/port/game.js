// The only processor calls here are to the Sound tab's SID driver. Keep it
// in its own bank so even a bad music pointer cannot reach the day loop.
function paperGame(ram, push = () => {}) {
  const m = ram.slice(), saved = ram.slice(0x3266, 0x3720);
  m.set(saved, 0x334);
  const v = new Uint8Array(47), colour = new Uint8Array(1024);
  const video = { mem: m, vic: v, colourMem: colour, cia2: [0,3], writes: [] };
  const audio = new Uint8Array(65536);
  audio.set(ram.subarray(0xa5fe, 0xbfd8), 0xa5fe);
  let writes = [];
  function sid(a, b) { if (a >= 0xd400 && a <= 0xd418) writes.push(a-0xd400, b); }
  const driver = new C64Cpu.CPU(audio, { port: 0x35, io: { read: () => 0, write: sid } });
  function tune(a) { driver.call(a, {}); }
  function music(n) {
    audio[0xb108] = m[0xb108];
    while (n--) driver.call(0xb06a, {}, { maxSteps: 40000 });
    m[0xb108] = audio[0xb108];
    m[0xb109] = audio[0xb109];
  }
  function thump() {
    writes.push(24,15,4,0,11,0,18,0,6,0,5,9,4,m[0x1125],0,1,1,m[0x112f]);
  }
  function call(a,...args) { return routines[a](...args); }
  const io = { input: 0, sid, tune, music, call, wait, effect(n) { m[0xb108] = n; } };
  const pages = paperPages(m,video,io);
  const routines = Object.assign({ 0xc04: wait, 0x110c: thump }, bikePort(m,io), streetPort(m,io), tilesPort(m,io));
  const word = a => m[a] | m[a+1] << 8;
  // wait_a_while counts 200 loops of 100 decrements. Interrupts on
  // the attract and name screens also clock the music.
  function* wait(n, rate = 0) {
    const crash = m[0x35a9] && m[0x35ac] && v[17] !== 0x1b;
    if (crash) paperRaster(m,video);
    for (let left = Math.round(n * (rate ? 7.2 : crash ? 6 : 5.6)); left; left--) {
      if (rate === 3 && io.input & 16) return true;
      if (rate) {
        music(rate);
        if (m[0x358c]) pages.slide();
      }
      yield;
    }
    return false;
  }
  function textScreen() {
    v[0x18] = 0x8a; v[0x16] = 0xd8; v[0x11] = 0x1b;
    v[0x15] = v[0x1d] = 0; v[0x1c] = 255;
    video.writes = [];
  }
  function reset() {
    m.fill(0,0x3209,0x3265);
    m.copyWithin(0x3759,0x3725,0x3750);
    m[0x107c] = m[0x950] = 0;
  }
  function startDay() {
    m.set(saved, 0x3266);
    m[0x35cd] = 4; m[0x3dbe] = 10; m[0x2f20] = 0;
    if (!m[0x950]) {
      call(0x107d); call(0x2914); m.fill(0,0x2a92,0x2a95);
    }
  }
  function beginPlay() {
    const day = m[0x107c];
    v[32] = 0;
    for (let i = 0; i < 3; i++) v[33+i] = m[0x2f9e+7*i+day];
    m[0x1c] = m[0x3b38] = 248; m[0x1d] = m[0x3b3d] = 227;
    m[0xb109] = m[0xb108] = audio[0xb108] = audio[0xb109] = audio[0xa699] = audio[0xa69a] = 0;
    tune(0xb4e6);
    m[0x3abe] = 0x8a; m[0x3ad4] = 0x9a;
    colour.fill(13); call(0x11f0);
  }
  function course() {
    if (word(0x35c5) === 966) {
      m[0x35a8] = 1;
      m[0x35c1] = m[0x35c2] = m[0x35c5] = 0;
      tune(0xbc16); m[0x107c]++; call(0x107d);
    }
    if (word(0x35c5) === 665) {
      m[0x35c5]++; m[0x35a3] = 128; m[0x35a2] = 1; m[0x35a4] = 0;
      m[0x3abe] = 0x8c; m[0x3ad4] = 0x9c; tune(0xba72);
    }
  }
  function cash(value) {
    const decimal = n => (n >> 4)*10 + (n & 15);
    const packed = n => (Math.floor(n/10) << 4) | n%10;
    const sum = decimal(m[0x2a93]) + decimal(value);
    m[0x2a93] = packed(sum%100);
    if (sum >= 100) m[0x2a92] = packed((decimal(m[0x2a92])+1)%100);
    m[0x35ad] = m[0x35ae] = 10; io.effect(9);
  }
  function endCourse() {
    call(0x27d8);
    if (m[0x3595]) return;
    if (!m[0x3594]) {
      if (m[0x3596]) m[0x3596]++;
      else if (m[0x3597] === 3) m[0x3594] = 1;
      else { m[0x3596]++; m[0x3597]++; }
    } else if (!m[0x3593]) {
      cash(m[0x35a3]); m[0x3593] = 1; m[0x3596] = 0;
    } else if (m[0x3596] !== (m[0x3592] ? 65 : 60)) m[0x3596]++;
    else if (!m[0x3592]) {
      call(0x27bc); m[0x3596] = 0; m[0x3592] = 1;
    } else {
      cash(m[0x35b0]); call(0x272c);
      m[0x3595] = 1; m[0x35aa] = m[0x35ab] = 0;
      if (m[0x3591]) m[0x107c]++;
      call(0x107d);
      if (m[0x3591]) { m[0x3dbe] = 10; m[0x3700] = 1; }
    }
  }
  function* top() {
    if (m[0x35a9]) { m[0x3956] = 1; m[0x35a9] = 0; }
    call(0x2b39);
    if (!m[0x35a8]) {
      if (m[0x35ac]) { call(0x1a3f); call(0x1175); return; }
      call(0x17de); call(0x1aa5);
      if (yield* call(0x1f8b)) return true;
      call(0x1175);
    }
    if (!m[0x3593] && !m[0x35ac]) music(1);
    call(0x272c);
  }
  function middle() {
    if (m[0x35ac]) return;
    if (m[0x35a8]) endCourse();
    else { call(0x3c67); call(0x119b); }
  }
  function* ride() {
    beginPlay();
    while (!m[0x3595]) {

      // Rebuilding the street after a fall runs about six rows per
      // video frame. The interrupts keep the picture blank meanwhile.
      let rows = 0;
      do {
        rt.passes++; rt.onPass?.();
        if (yield* top()) return 13;
        if (m[0x358f] && word(0x35c5) === word(0x358d)) m[0x358f] = 0;
        if (m[0x358f] && ++rows === 6) {
          if (m[0x3956]) call(0x29a6);
          rows = 0; video.writes = []; v[17] = 0x77; v[21] = 0;
          yield;
        }
      } while (m[0x358f]);
      course();
      if (m[0x3956]) call(0x29a6);
      paperRaster(m,video);
      middle();
      yield;
    }
    m[0x3595] = 0;
    yield* wait(16);
    return 0;
  }
  function* game() {
    for (;;) {
      reset(); textScreen(); v[34] = 0; v[35] = 14;
      startDay(); rt.scene = 'Paperboy';
      yield* pages.attract();
      for (;;) {
        rt.scene = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'][m[0x107c]];
        let ending = yield* ride();
        textScreen();
        if (!ending) {
          m[0x94e] = 0; rt.scene = 'Deliveries';
          ending = yield* pages.report();
        }
        if (ending) {
          rt.scene = ({13:'Game over',17:'Fired',19:'Week complete'})[ending];
          yield* pages.ending(ending); break;
        }
        startDay();
      }
    }
  }
  let run = game(), restore = false;
  const rt = {
    m, video, pages, call, io, top, middle, course, endCourse, startDay, beginPlay, reset,
    input: 0, frames: 0, passes: 0, scene: '',
    frame() {
      if (this.input & 32 && !restore && this.passes && v[17] !== 0x1b) run = game();
      restore = !!(this.input & 32);
      io.input = this.input & 31;
      run.next(); push(writes); writes = []; this.frames++;
    },
    draw(canvas) { C64.drawFrame(canvas,video); },
  };
  return rt;
}
