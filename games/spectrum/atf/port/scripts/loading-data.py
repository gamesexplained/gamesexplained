"""Write port/data/loading.json: the loading picture as the tape carries it, for the Graphics tab.

The tape's last block (block 13 of work/atf.tzx, pure data, pulses of 481 and 962 T-states) fills
$4000 onwards, so its first 6,912 bytes are the screen. The loader takes a short pulse for a 1,
so each byte is the screen's byte with its bits turned over and XORed with the high byte of the
address it lands at ($E017). The file keeps the tape's bytes as they are, for the stripes, and
the page decodes them as the loader does.

    python3 loading-data.py [tape]    (default ../../work/atf.tzx)
"""
import base64, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, '..', '..')


def blocks(data):
    p, n = 10, 0
    while p < len(data):
        bid = data[p]
        n += 1
        if bid == 0x10:
            ln = data[p + 3] | data[p + 4] << 8
            yield n, bid, data[p + 5:p + 5 + ln], data[p:p + 5]
            p += 5 + ln
        elif bid == 0x14:
            ln = data[p + 8] | data[p + 9] << 8 | data[p + 10] << 16
            yield n, bid, data[p + 11:p + 11 + ln], data[p:p + 11]
            p += 11 + ln
        elif bid == 0x12:
            p += 5
        elif bid == 0x13:
            p += 2 + 2 * data[p + 1]
        elif bid == 0x21:
            p += 2 + data[p + 1]
        elif bid == 0x22:
            p += 1
        else:
            raise SystemExit('loading-data.py: a TZX block of kind $%02X this script does not read' % bid)


def main():
    tape = sys.argv[1] if len(sys.argv) > 1 else os.path.join(GAME, 'work', 'atf.tzx')
    data = open(tape, 'rb').read()
    for n, bid, body, head in blocks(data):
        if n == 13:
            break
    else:
        raise SystemExit('loading-data.py: no block 13 in ' + tape)
    bit0, bit1 = head[1] | head[2] << 8, head[3] | head[4] << 8
    if bid != 0x14 or (bit0, bit1) != (481, 962):
        raise SystemExit('loading-data.py: block 13 is not the pure data block this script expects')
    screen = body[:6912]
    listing = json.load(open(os.path.join(GAME, 'listing.json')))
    ram = bytearray(0x10000)
    for r in listing['records']:
        for i, b in enumerate(r.get('b') or []):
            ram[r['a'] + i] = b
    same = sum(1 for k in range(0x1B00) if (screen[k] ^ 0xFF ^ ((0x4000 + k) >> 8)) == ram[0x4000 + k])
    out = {
        'about': "The first 6,912 bytes of the tape's block 13 (Digital Integration's original tape, TOSEC), "
                 "the loading picture as it arrives: a byte's bits turned over and XORed with the high byte "
                 "of its address give the screen's byte. Pulses of 481 T-states for the tape's 0 bits and 962 for its 1 bits.",
        'bit0': bit0, 'bit1': bit1,
        'tape': base64.b64encode(screen).decode(),
    }
    path = os.path.join(GAME, 'port', 'data', 'loading.json')
    with open(path, 'w') as f:
        json.dump(out, f, indent=1)
        f.write('\n')
    print('wrote', os.path.relpath(path, GAME), '-', same, 'of 6912 bytes decode to the listing\'s screen')


main()
