// Draw from the sorted list prepared on the previous pass. Sprites 4–7
// are free as soon as the papers and bonus move up into the top border.
// The next group uses slots 0–7. The score and lives occupy the bottom.
function paperRaster(m, video) {
  const v = video.vic, events = video.writes = [];
  const write = (line, address, value) => events.push([line, 1, address, value & 255]);
  const odd = m[0x35ce] & 1, pointers = odd ? 0xe3f8 : 0xe7f8;
  const scroll = m[0x35c4];
  v[0x18] = m[odd ? 0x3abe : 0x3ad4];
  v[0x11] = 0x78 | (scroll ^ 7); v[0x16] = 0xd8;
  v[0x15] = v[0x1c] = 255; v[0x25] = 6; v[0x26] = 3;
  v[0x10] = 8; v[0x1d] = 63;
  for (let i = 0; i < 8; i++) {
    v[i*2] = [62,110,218,4,193,235,30,55][i];
    v[i*2+1] = i < 4 ? 31 : 251;
    v[39+i] = i < 2 ? 1 : 14;
  }
  m.set([11,12,m[0x35ad],m[0x35ae],10,10,10,10],pointers);
  write(56,0xd016,0xd0 | scroll);
  write(56,0xd011,v[17] & 0x9f);
  write(56,0xd026,0);
  let high = 8, wide = 63, line = 28;
  for (let j = 0; j < m[0x35d3]; j++) {
    const i = m[0x3f62+j], y = m[0x3f0e+j], colour = m[0x3f38+i];
    const slot = (j+4)%8, bit = 1 << slot;
    if (!slot) {
      if (y >= 240) break;
      line = Math.max(60,y-10);
    }
    high = m[0x3f00+i] ? high | bit : high & ~bit;
    wide = colour & 16 ? wide | bit : wide & ~bit;
    write(line,0xd000+slot*2,m[0x3ef2+i]);
    write(line,0xd001+slot*2,y);
    write(line,0xd010,high); write(line,0xd01d,wide);
    write(line,0xd027+slot,colour & 15);
    write(Math.max(56,line),pointers+slot,m[0x3f2a+i]);
  }
  write(236,0xd011,0x78);
  write(248,0xd011,0x77); write(248,0xd018,0x8a);
  write(248,0xd010,192); write(248,0xd01d,63); write(248,0xd026,3);
  for (let i = 0; i < 8; i++) {
    write(236,0xd001+i*2,251);
    write(236,0xd027+i,i < 6 ? 14 : 7);
    write(248,0xd000+i*2,[25,67,109,151,193,235,30,55][i]);
    write(248,0xe3f8+i,i < 6 ? m[0x35b8-i] : 103+i);
  }
  events.sort((a,b) => a[0]-b[0]);
}
