#!/usr/bin/env python3
"""Find, and with --write make, the routine and table names a game's pages should use in place
of addresses: a chip <code>$1CAD</code> becomes <code>choose_way</code> where the listing has that
label at that address and the sentence is about what the code does there, not about memory
(kit/skills/core/70-minisite). check_listing.py refuses a page with a chip this would change.

usage: names.py [--write] [--report] [game dir ...]     default: every game

Without --write it changes nothing, lists what it would change and exits 1 when there is any.
After words that say it is code, the "at" goes with the address: "the routine at $1CAD" becomes
"the routine choose_way". The same goes for "the table at" and "the list at", and for "the tables
at $1C4D and $1C53" when each has a name; "the tables at $1C4D" alone stays, since a name would
cover only the first.
A chip stays an address when the sentence is about memory: a range, a layout, "at", "from",
a list of addresses, arithmetic, a chip register, a value, a figure caption that starts with
one. A label changes only if it reads as a name (two or more words, snake_case or camelCase,
no disassembler name), sits at the chip's address on the Source page the chip opens, and the
name alone opens that same row. A name the page already writes loses its own address after it,
"name ($A)", "(name, $A)" or "name at $A", whatever the name: its link shows the address. A chip that should stay an
address where these rules would change it is written <code data-address>$1CAD</code>: it still
opens the Source tab, and nothing here touches it.
"""
import bisect, glob, os, re, sys, json, html.parser
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build  # noqa: E402

IO = {'c64': [(0xD000, 0xDFFF)], 'c16': [(0xFD00, 0xFF3F)], 'apple2': [(0xC000, 0xC0FF)],
      'bbc': [(0xFC00, 0xFEFF)], 'nes': [(0x2000, 0x401F)], 'spectrum': [], 'gnw': []}
GOOD = re.compile(r'[a-z][a-z0-9]*(?:_[a-z0-9]+)+')
AUTO = re.compile(r'(?:^|_)(?:[0-9a-f]{4,5}|l[0-9a-f]{4}|sub|loc|lab|unk|unknown|byte|word|data|ptr|tbl|addr|label|routine|code|func|fn|var|vec|jmp|jsr)(?:_|$)|_[0-9a-f]{2,5}$|^[a-z]_')
BEFORE = re.compile(r'(?i)(?:\b(?:such as|occupy|occupies|is|are|was|were|at|between|above|below|past|beyond|until|through|thru|over|under|address|addresses|location|locations|offset|page|pages|bytes?|screen|screens|set|sets|font|fonts|bitmap|charset|characters|matrix|buffer|buffers|bank|banks|area|block|blocks|region|back to|up to|down to|ends? at|starts? at|from|into|vector|vectors|pointer|pointers|value|values|word|words|holds?|contains?)\s*$|[-–/+=#$×*·]\s*$)')
AFTER = re.compile(r'^\s*(?:[-–/+=×*]|\)\s*[-+]\s*\d|plus\b|minus\b|times\b|to\s+<code>|and\s+<code>|or\s+<code>|,\s*<code(?: data-address)?>\$|\.\.)|^\s+(?:the|its|a|an|\d|holds?|contains?|keeps?|is the|are the|on|onwards?|upwards?|onward)\b')
NEIGHBOUR = re.compile(r'<code(?: data-address)?>\$[0-9A-Fa-f]{4,5}</code>\s*(?:,\s*(?:and\s+|or\s+)?|and\s+|or\s+|to\s+|-|–|/)\s*$')
AFTER_LIST = re.compile(r'^\s*(?:,\s*(?:and\s+|or\s+)?|and\s+|or\s+|to\s+|-|–|/)\s*<code(?: data-address)?>\$')
ALLOW_WORD = re.compile(r'(?i)\b(?:calls?|called|calling|returns|runs?|ran|jumps?|jumped|branch(?:es)?|reads?|uses?|used|using|via|by|with|through|see|then|and|or|but|in|of|named|like|as|where|while|when|so|after)\s*$')
# a number, not a place: "all moved up by $1000" gets <code data-nolink>
VALUE = re.compile(r'(?i)\b(?:up|down|moved?|moves|shift(?:s|ed)?|offset|grows?|rises?|drops?|falls?|increase[sd]?|decrease[sd]?|advances?|advanced|multiplied|divided|step(?:s|ped)?) by\s*$')
# one of a list of addresses a few words apart: "$4088 for the rooms, $57B6 for the pick-ups and $68AD"
BLOCK = re.compile(r'(?i)</?(?:td|th|tr|li|p|div|br|figcaption|h\d|section|table|ul|ol|dd|dt)\b[^>]*>')
LIST_LATER = re.compile(r'^(?:(?:[^.;:<>$|]|\$[0-9A-Fa-f]{1,2}\b){0,40}?(?:,\s*(?:and\s+|or\s+|then\s+)?|\s+and\s+|\s+or\s+)|\s+)\$[0-9A-Fa-f]{4}\b')
LIST_EARLIER = re.compile(r'\$[0-9A-Fa-f]{4}\b(?:(?:[^.;:<>$|]|\$[0-9A-Fa-f]{1,2}\b){0,40}?(?:,\s*(?:and\s+|or\s+|then\s+)?|\s+and\s+|\s+or\s+)|\s+)$')
# "the routine at $94BF": the words before the address say it is code, so the sentence is about what the
# code does, and "at" goes with the address
CODE_AT = re.compile(r"(?i)\b(?P<art>the|an?|its|their|this|that|[\w-]+(?:'|’)s)\s+(?P<mid>(?:(?!(?:the|an?|its|by|loads?|loaded|arrives?|matches|from|into|to|of|for|with|puts?)\b)[\w'’-]+\s+){0,4}?)"
                     r'(?P<noun>routine|subroutine|code|loop|check|handler|interrupt|driver|player|tables?|lists?)(?P<at>\s+at\s+)$')
# after "the table at $94BF": a range, a sum or a run of rows is about memory; "holds" is about the table
TABLE_AFTER = re.compile(r'^\s*(?:[-–/+=×*]|\)\s*[-+]\s*\d|plus\b|minus\b|times\b|to\s+<code>|through\s+(?:<code>|\$)|\.\.|(?:onwards?|upwards?)\b)')
TABLE_MORE = re.compile(r'(?:,\s*(?:and\s+)?|\s+and\s+)<code>(\$[0-9A-Fa-f]{4})</code>')
CELL_HEAD = re.compile(r'(?i)where|routine|code|source|handler|function|caller|called|\bby\b')


def allowed(pre, pre_raw, header):
    if re.search(r'<t[dh][^>]*>\s*$', pre_raw):
        return bool(CELL_HEAD.search(header or ''))
    if re.search(r'[(\[]\s*$', pre) or re.search(r'[.:;!?]\s+$', pre) or ALLOW_WORD.search(pre):
        return True
    if re.search(r',\s*$', pre):
        tail = pre[-120:]
        return tail.rfind('(') > tail.rfind(')')
    return False


def code_at(pre_raw):
    """For an address after "the routine at": (how many characters of pre_raw the name replaces, the
    text before the name, the text after it, the noun), or None. "The routine at $A reads" becomes "The routine
    name reads", "the code at $A reads" becomes "name reads", and the rest goes "the raster handler
    (name) selects"."""
    m = CODE_AT.search(re.sub(r'<[^>]+>', lambda t: '\0' * len(t.group(0)), pre_raw))
    if not m:
        return None
    space = '\n' if '\n' in m['at'] else ' '
    noun, article = m['noun'].lower(), m['art'].lower() in ('a', 'an')
    if noun == 'code' and not m['mid'] and m['art'].lower() == 'the':
        return len(pre_raw) - m.start(), '', '', noun
    text = pre_raw[:m.start('at')]
    if noun in ('routine', 'table', 'tables', 'list', 'lists') and not article or text.rfind('(') > text.rfind(')'):   # or in brackets already
        return len(m['at']), space, '', noun
    return len(m['at']), space + '(', ')', noun


def tables_after(page, end, resolve, ok):
    """After "the tables at $A": (where the rest of the list ends, the list with names) for " and $B" or
    ", $B and $C" when every address has a good name of its own, or None."""
    out, pos = '', end
    while m := TABLE_MORE.match(page, pos):
        a = int(m[1][1:], 16)
        r = resolve(a)
        if not r or not good(r[1]) or re.search(r'_(?:lo|hi)(?:_|$)', r[1]) or not ok(r[1], r[0], a):
            return None
        out += m[0].replace(m[1], r[1])
        pos = m.end()
    if not out or TABLE_AFTER.match(page[pos:pos + 40]):
        return None
    return pos, out


class Chips(html.parser.HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=False)
        self.line = [0] + [m.end() for m in re.finditer('\n', page)]
        self.open, self.code, self.out, self.head = [], None, [], []
        self.row, self.col, self.cell_head = None, -1, None

    def at(self):
        n, c = self.getpos()
        return self.line[n - 1] + c

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.code:
            self.code['bad'] = True
        if tag == 'tr':
            self.row = []; self.col = -1
        if tag in ('td', 'th'):
            self.col += 1
            if tag == 'th' and self.row is not None:
                self.row.append('')
        if tag in build.VOID_TAGS:
            return
        hidden = 'data-cut' in a or bool(self.open and self.open[-1][2])
        self.open.append((tag, a.get('data-part'), hidden))
        if tag == 'code' and not self.code:
            self.code = {'start': self.at(), 'tag': self.get_starttag_text(), 'text': '', 'depth': len(self.open),
                         'attrs': bool(attrs), 'bad': False, 'col': self.col,
                         'inside': any(t in ('a', 'pre') for t, _, _ in self.open[:-1]), 'hidden': hidden,
                         'cell': any(t in ('td', 'th') for t, _, _ in self.open[:-1])}

    def handle_data(self, d):
        if self.code:
            self.code['text'] += d
        if self.open and self.open[-1][0] == 'th' and self.row is not None and self.row:
            self.row[-1] += d

    def handle_entityref(self, n):
        if self.code:
            self.code['bad'] = True
    handle_charref = handle_entityref

    def handle_endtag(self, tag):
        if tag == 'tr' and self.row:
            self.head = self.row
        if tag == 'table':
            self.head = []
        if all(t != tag for t, _, _ in self.open):
            return
        while self.open:
            if self.code and len(self.open) == self.code['depth']:
                c, self.code = self.code, None
                end = self.at() + len('</code>')
                part = next((p for _, p, _ in reversed(self.open) if p is not None), None)
                h = self.head[c['col']] if 0 <= c['col'] < len(self.head) else ''
                self.out.append(dict(c, end=end, part=part, header=h.strip()))
            if self.open.pop()[0] == tag:
                break


def targets(gdir):
    game = json.load(open(os.path.join(gdir, 'game.json')))
    chips, pages, known = build.name_targets(gdir, game)
    return chips, pages


def resolve_addr(chips, pages, part, a):
    """(page, label) the address chip links to and the label there, or None."""
    if not pages:
        return None
    if part is None:
        # a game of parts: source.html is the first part's page again, the page a name outside any
        # data-part links to, so compare on that page
        page = next((pg for pg, _ in chips.get(None, [])), 'source.html')
    elif part == '':
        return None
    else:
        page = next((pg for pg, _ in chips.get(part, []) if pg), None)
        if page is None:
            return None
    for lab in pages.get(page, []):
        names = [n for n, x in lab.items() if x == a]
        if names:
            return page, names[0]
    return None


def pair_edit(page, start, end, word):
    """The edit that drops an address chip (or link) at page[start:end] beside its own name: right after
    <code>word</code> as "word ($A)", "(word, $A)" or "word at $A", or alone in brackets later in a
    sentence that already names word. None when it is no such pair."""
    pre_raw, post_raw = page[max(0, start - 300):start], page[end:end + 40]
    name = r'<code>' + re.escape(word) + r'</code>(?:</a>)?'
    m = re.search(name + r'(\s*\(\s*|,\s*|(?:,\s*|\s+)at\s+)$', pre_raw)
    if m and m.group(1).strip().endswith('at'):
        # "word at $A": the name's link shows the address, unless $A starts a range or a sum
        if re.match(r'\s*(?:[-–/+=×*]|\.\.|to\s+<code>|plus\b|minus\b|onwards?\b|upwards?\b)', post_raw):
            return None
        if m.group(1).startswith(',') and re.match(r'\s*,', post_raw):   # "word, at $A, for each" -> "word for each"
            return (start - len(m.group(1)), end + re.match(r'\s*,', post_raw).end(), '')
        return (start - len(m.group(1)), end, '')
    if m:
        if m.group(1).strip().startswith('(') and re.match(r'\s*\)', post_raw):
            return (start - len(m.group(1)), end + re.match(r'\s*\)', post_raw).end(), '')
        if m.group(1).strip() == ',' and re.match(r'\s*[);]', post_raw):
            return (start - len(m.group(1)), end, '')
        if m.group(1).strip() == ',' and re.match(r'\s*,', post_raw):
            # "(word, $A, has four callers" -> "(word has four callers"; inside a list of chips keep the comma
            nxt = post_raw[re.match(r'\s*,\s*', post_raw).end():]
            # "(word, $A, 26 classes" keeps its comma: drop it only before "and"/"or" or a verb
            verb = re.match(r'(?:and|or|has|have|had|is|are|was|were|does|did|runs|calls|reads|writes|sets|clears|holds|'
                            r'returns|checks|draws|moves|plays|starts|stops|picks|makes|takes|gives|keeps|turns|puts|counts|'
                            r'adds|tests|copies|waits|jumps|loads|stores|decides|chooses|handles|updates|never|only|also|through|calling)\b', nxt)
            gap = '' if verb else ','
            return (start - len(m.group(1)), end + re.match(r'\s*,', post_raw).end(), gap)
    hits = list(re.finditer(name, pre_raw[-250:]))
    if hits:
        between = re.sub(r'<[^>]+>', '', pre_raw[-250:][hits[-1].end():])
        if not re.search(r'[.!?]\s', between):
            m = re.search(r'\s*\(\s*$', pre_raw)
            if m and re.match(r'\s*\)', post_raw):
                return (start - len(m.group(0)), end + re.match(r'\s*\)', post_raw).end(), '')
            m = re.search(r',\s*$', pre_raw)
            if m and re.match(r'\s*\)', post_raw) and '<code>' not in pre_raw[pre_raw.rfind('(') + 1:]:
                return (start - len(m.group(0)), end, '')   # never in "pose_dy and pose_dx ($2559, $2560)"
    return None


def flat(html):
    """Text of html with each cell, item or paragraph boundary as '|', so a list never runs across cells."""
    t = re.sub(r'(?i)</?(?:td|th|tr|li|p|div|br|figcaption|h\d)\b[^>]*>', '|', html)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', t))


def about_addresses(page, start, end):
    """True when the sentence round page[start:end] talks about addresses as such ("in this file those
    addresses hold car pictures"): a name there would say what is stored, not where."""
    pre = re.sub(r'<[^>]+>', '', page[max(0, start - 400):start])
    post = re.sub(r'<[^>]+>', '', page[end:end + 400])
    pre = re.split(r'[.!?]\s', pre)[-1]
    post = re.split(r'[.!?](?:\s|$)', post)[0]
    return bool(re.search(r'(?i)\b(?:those|these|that|this|same) address(?:es)?\b', pre + ' ' + post))


def name_ok(chips, part, word, page, a):
    has = [(pg, lab[word]) for pg, lab in chips.get(part, chips.get(None, [])) if word in lab]
    where = {pg for pg, _ in has}
    return len(where) == 1 and None not in where and has[0] == (page, a)


def linkable(word):
    """A label the build links when a page writes it in a chip of its own (build.NameChips)."""
    return bool(re.fullmatch(r'[A-Za-z_]\w{2,}', word))


CAMEL = re.compile(r'(?:[a-z][a-z0-9]*|[A-Z][a-z0-9]+)(?:[A-Z][a-z0-9]+)+')
def good(word):
    if CAMEL.fullmatch(word) and not re.search(r'[0-9a-f]{3,}$|[0-9]{2,}', word):
        return True
    return bool(GOOD.fullmatch(word)) and not AUTO.search(word) and not word.endswith('_impl')




def convert(gdir, write=False):
    plat = gdir.split('/')[-2]
    chips, pages = targets(gdir)
    if not pages:
        return []
    io = IO.get(plat, [])
    log = []
    for f in sorted(os.listdir(gdir)):
        if not f.endswith('.html') or f.startswith('source'):
            continue
        path = os.path.join(gdir, f)
        page = open(path, encoding='utf-8').read()
        p = Chips(page); p.feed(page); p.close()
        edits, needs = [], {}
        names = {c['start']: c for c in p.out}
        for c in p.out:
            t = c['text'].strip()
            if c['attrs'] or c['bad'] or c['inside'] or c['hidden'] or not re.fullmatch(r'\$[0-9A-Fa-f]{4}', t):
                continue
            a = int(t[1:], 16)
            if any(lo <= a <= hi for lo, hi in io):
                continue
            if VALUE.search(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', page[max(0, c['start'] - 120):c['start']]))):
                edits.append((c['start'], c['end'], f'<code data-nolink>{t}</code>', 'value', t, ''))
                continue
            r = resolve_addr(chips, pages, c['part'], a)
            if not r:
                continue
            pg, word = r
            if not linkable(word) or not name_ok(chips, c['part'], word, pg, a):
                continue
            pre_raw = page[max(0, c['start'] - 300):c['start']]
            pre = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', pre_raw))
            post_raw = page[c['end']:c['end'] + 40]
            pe = pair_edit(page, c['start'], c['end'], word)
            if pe:
                edits.append(pe + ('pair', word, pre[-60:]))
                continue
            # the other order: <code>$A</code> (<code>word</code>)
            m2 = re.match(r'\s*\(\s*<code>' + re.escape(word) + r'</code>\s*\)', post_raw + page[c['end'] + 40:c['end'] + 120])
            if re.search(r'<code>[a-z][a-z0-9_]*</code>(?:</a>)?(?:\s*\(\s*|,\s*)$', pre_raw):
                continue   # "expand_text ($AB96)" where $AB96 is another label: the page pairs the address with its own name
            if m2 and not BEFORE.search(pre):   # "is at $BF00 (line_buffer)" stays: the sentence is about the place
                edits.append((c['start'], c['end'] + m2.end(), f'<code>{word}</code>', 'pair', word, pre[-60:]))
                continue
            if m2 or not good(word):
                continue   # a pair loses its address whatever the name; a chip alone becomes only a good name
            if re.search(r'_(?:lo|hi)(?:_|$)', word):
                continue   # one of a pair of byte tables names less than "a table of N" means
            if about_addresses(page, c['start'], c['end']):
                continue
            if re.search(r'<figcaption[^>]*>\s*$', pre_raw):
                continue   # a caption that starts with an address says where the picture's bytes are
            if c['cell'] and re.search(r'\$[0-9A-Fa-f]{4}\s+[^.()<>;,]{1,60};\s*$', pre) or c['cell'] and re.match(r'^\s+[^.()<>;,]{1,60};\s*\$[0-9A-Fa-f]{4}\b', post_text := re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', page[c['end']:c['end'] + 120]))):
                continue   # a memory layout: "$6918 25 row colours; $6931 the matrix codes; $6939 ..."
            post = flat(page[c['end']:c['end'] + 300])
            nbs = []   # the other addresses of a list: this one changes only if they all do
            if LIST_LATER.match(post):
                n = re.search(r'<code(?: data-address)?>\$[0-9A-Fa-f]{4}</code>', page[c['end']:])
                nbs.append(c['end'] + n.start() if n else -1)
            if LIST_EARLIER.search(flat(pre_raw)):
                n = list(re.finditer(r'<code(?: data-address)?>\$[0-9A-Fa-f]{4}</code>', pre_raw))
                nbs.append(c['start'] - len(pre_raw) + n[-1].start() if n else -1)
            n = re.match(r'\s*\(\s*<code(?: data-address)?>\$[0-9A-Fa-f]{4}</code>\s*\)', post_raw)
            if n:   # "bit 7 of $BEC0 ($B31B)": a name before a bare address would read as that address's name
                nbs.append(c['end'] + n.group(0).index('<code>'))
            if nbs:
                needs[c['start']] = nbs
            nospan = lambda h: re.sub(r'</?span\b[^>]*>', '', h)   # "<span data-part=..><code>$A912</code></span>, <span ..>"
            at = code_at(pre_raw)
            if at and at[3] in ('table', 'list'):
                if not TABLE_AFTER.match(post_raw) and not AFTER_LIST.match(nospan(page[c['end']:c['end'] + 120])):
                    edits.append((c['start'] - at[0], c['end'], f'{at[1]}<code>{word}</code>{at[2]}', 'chip', word, pre[-60:]))
                continue
            if at and at[3] in ('tables', 'lists'):
                more = tables_after(page, c['end'], lambda x: resolve_addr(chips, pages, c['part'], x),
                                    lambda w, g, x: name_ok(chips, c['part'], w, g, x))
                if more:
                    needs.pop(c['start'], None)
                    edits.append((c['start'] - at[0], more[0], f'{at[1]}<code>{word}</code>{more[1]}{at[2]}', 'chip', word, pre[-60:]))
                continue
            if at and not (AFTER.match(post_raw) or re.match(r'\s+and beyond\b', post_raw) or AFTER_LIST.match(nospan(page[c['end']:c['end'] + 120]))):
                edits.append((c['start'] - at[0], c['end'], f'{at[1]}<code>{word}</code>{at[2]}', 'chip', word, pre[-60:]))
                continue
            if BEFORE.search(pre) or AFTER.match(post_raw) or AFTER_LIST.match(nospan(page[c['end']:c['end'] + 120])) or NEIGHBOUR.search(nospan(pre_raw)):
                continue
            if not allowed(pre, pre_raw, c['header']):
                continue
            if re.search(r'<td[^>]*>\s*$', pre_raw) and c['col'] == 0:
                continue   # the first column of a table is a layout's key
            if re.search(r'(?i)\b(?:and|or)\s*$', pre) and re.search(r'<code(?: data-address)?>\$[0-9A-Fa-f]{4,5}</code>', pre_raw[-160:]):
                continue   # "at $7796 (flying) and $79A6": one of a pair of addresses
            pw = re.search(r'\b([A-Za-z_]\w{2,})\s*[(,]\s*$', pre)
            if pw and (word.startswith(pw.group(1).lower()) or pw.group(1).lower().startswith(word)):
                continue   # a plain-text name beside it: "noise ($76CD)" at noise_impl
            edits.append((c['start'], c['end'], f'<code>{word}</code>', 'chip', word, pre[-60:]))
        # explicit links: <a href="source[-part].html#ADDR"><code>$ADDR</code></a>
        spans = [(m.start(), m.end()) for m in re.finditer(r'(?is)<script\b.*?</script>|<style\b.*?</style>|<pre\b.*?</pre>', page)]
        for m in re.finditer(r'<a href="(source(?:-[\w.-]+)?\.html)#([0-9A-Fa-f]{4,5})"(?: title="[^"]*")?><code>\$([0-9A-Fa-f]{4,5})</code></a>', page):
            if m.group(2).upper() != m.group(3).upper() or any(x <= m.start() < y for x, y in spans):
                continue
            pg, a = m.group(1), int(m.group(2), 16)
            if any(lo <= a <= hi for lo, hi in io):
                continue
            word = None
            for lab in pages.get(pg, []):
                names = [n for n, x in lab.items() if x == a]
                if names:
                    word = names[0]; break
            if not word or not linkable(word):
                continue
            first = next((lab[word] for lab in pages.get(pg, []) if word in lab), None)
            if first != a:
                continue
            pre_raw = page[max(0, m.start() - 300):m.start()]
            pre = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', pre_raw))
            post_raw = page[m.end():m.end() + 40]
            pe = pair_edit(page, m.start(), m.end(), word)
            if pe:
                if name_ok(chips, None, word, pg, a):
                    edits.append(pe + ('pair', word, pre[-60:]))
                    continue
                # the name alone would not link to this part: make the name chip the link
                nm = re.search(r'<code>' + re.escape(word) + r'</code>(\s*\(\s*|,\s*|(?:,\s*|\s+)at\s+)$', pre_raw)
                if nm and pe[0] == m.start() - len(nm.group(1)):
                    t = f'${a:04X}' if a < 0x10000 else f'${a:05X}'
                    s0 = m.start() - len(nm.group(0))
                    edits.append((s0, pe[1], f'<a href="{pg}#{word}" title="{t}"><code>{word}</code></a>' + pe[2], 'pair', word, pre[-60:]))
                continue
            if not good(word):
                continue   # a pair loses its address whatever the name; a link alone becomes only a good name
            if re.search(r'(?i)\b(?:and|or)\s*$', pre) and re.search(r'<code(?: data-address)?>\$[0-9A-Fa-f]{4,5}</code>', pre_raw[-160:]):
                continue   # "at $77C3 going down and $77D9 going up": one of a pair of addresses
            if re.search(r'_(?:lo|hi)(?:_|$)', word) or about_addresses(page, m.start(), m.end()):
                continue
            t = f'${a:04X}' if a < 0x10000 else f'${a:05X}'
            at = code_at(pre_raw)
            if at and at[3] in ('tables', 'lists'):
                continue
            if at and not (TABLE_AFTER if at[3] in ('table', 'list') else AFTER).match(post_raw) \
                    and not re.match(r'^\s*(?:,|and|or|to|through|-|–|/)\s*<(?:a href="source[^>]*><)?code>\$', page[m.end():m.end() + 120]):
                edits.append((m.start() - at[0], m.end(), f'{at[1]}<a href="{pg}#{word}" title="{t}"><code>{word}</code></a>{at[2]}', 'link', word, pre[-60:]))
                continue
            if not allowed(pre, pre_raw, '') or BEFORE.search(pre) or AFTER.match(post_raw) or re.search(r'</code></a>\s*(?:,|and|or|to|-|–|/)\s*$', pre_raw) or re.match(r'^\s*(?:,|and|or|to|-|–|/)\s*<a href="source', post_raw):
                continue
            edits.append((m.start(), m.end(), f'<a href="{pg}#{word}" title="{t}"><code>{word}</code></a>', 'link', word, pre[-60:]))
        # one address, one way, in a paragraph or cell: a name changes only if every chip of its address there does
        bounds = [0] + [x.start() for x in BLOCK.finditer(page)] + [len(page)]
        for e in edits:
            if e[3] not in ('chip', 'link'):
                continue
            ma = re.search(r'<code(?: data-address)?>\$([0-9A-Fa-f]{4,5})</code>', page[e[0]:e[1]])
            if not ma:
                continue
            i = bisect.bisect_right(bounds, e[0])
            lo, hi = bounds[i - 1], bounds[min(i, len(bounds) - 1)]
            same = [lo + x.start() for x in re.finditer(r'(?i)<code(?: data-address)?>\$' + ma.group(1) + r'</code>', page[lo:hi])]
            others = [x for x in same if not e[0] <= x < e[1]]
            if others:
                needs.setdefault(e[0], []).extend(others)
        # a chip in a list of addresses stays unless every address in the list becomes a name
        while True:
            covered = lambda x: any(e[0] <= x < e[1] for e in edits)
            bad = [e for e in edits if e[0] in needs and not all(covered(n) for n in needs[e[0]])]
            if not bad:
                break
            edits = [e for e in edits if e not in bad]
        edits.sort()
        # drop overlaps
        keep, last = [], -1
        for e in edits:
            if e[0] >= last:
                keep.append(e); last = e[1]
        for s, e, new, kind, word, ctx in reversed(keep):
            page = page[:s] + new + page[e:]
        for s, e, new, kind, word, ctx in keep:
            log.append((f, kind, word, ctx))
        if write and keep:
            open(path, 'w', encoding='utf-8').write(page)
    return log


def problems(gdir):
    """check_listing.py's errors for a game: each chip names.py would change, one line each."""
    rel = os.path.relpath(gdir, ROOT)
    return [f'{rel}/{f}: the address after "…{ctx.strip()}" is <code>{w}</code> in the listing: write the name '
            f'(python3 kit/scripts/names.py --write {rel}), or <code data-address> where the sentence is about the address'
            for f, kind, w, ctx in convert(gdir)]


def main():
    argv = sys.argv[1:]
    if argv and argv[0] in ('-h', '--help'):
        print(__doc__); return 0
    write, report = '--write' in argv, '--report' in argv
    games = [g.rstrip('/') for g in argv if not g.startswith('--')] or \
        sorted(os.path.relpath(os.path.dirname(p), ROOT) for p in glob.glob(os.path.join(ROOT, 'games', '*', '*', 'game.json')))
    total = 0
    for g in games:
        log = convert(g if os.path.isabs(g) else os.path.join(ROOT, g), write)
        total += len(log)
        if not log:
            continue
        kinds = {}
        for f, k, w, ctx in log:
            kinds[k] = kinds.get(k, 0) + 1
        print(f'{g}: {len(log)} {"changed" if write else "to change"} ({", ".join(f"{v} {k}" for k, v in kinds.items())})')
        if report or not write:
            for f, k, w, ctx in log:
                print(f'   {f} [{k}] …{ctx}[[{w}]]')
    if not total:
        print(f'OK - {len(games)} game(s) name what their listings name')
    return 1 if total and not write else 0


if __name__ == '__main__':
    sys.exit(main())
