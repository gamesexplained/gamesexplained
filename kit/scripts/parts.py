#!/usr/bin/env python3
"""The parts of a game that is more than one load.

A part is one of the things the same addresses hold at different times.
What makes one is the machine's: where a game loads from disk or tape, a
part is a load as the player meets it, the program as it stands when the
loading is over and something happens. However many files arrive behind
one loading screen, they are one part; an intro, each level that is loaded
on its own and an ending are a part each.
The kinds of part (a load, a bank) and what is not one are written up in
kit/skills/core/15-parts.

Each part is a folder, games/<platform>/<slug>/parts/<id>/, laid out as a
small game folder, and the folder says everything about the part. No file
lists the parts: a game has the parts it has folders for, so two people
adding two parts never write the same file.

  part.json      all a part needs to exist. What the part is: "title", as the page names it; "order",
                 a number, its place among the parts as they are played;
                 "kind", "load" unless it says "bank"; for a load over
                 another part, "over", the id of the part beneath, and
                 "ranges"; for a bank, "bank", "seen_by", "window" and,
                 for a bank of the machine's RAM, "memory" (below); and
                 what the scripts read for one image:
                 "video", "coverage", "io"
  symbols.json, listing.json, facts.md, and a gitignored work/ with the
  part's snapshots (work/entry.<ext> is the hand-over, as for any game):
  these come with the work on the part. A part nobody has opened is its
  part.json alone, and shows as not analysed.

Every script that takes a <game dir> takes a part's folder in its place:
symbols_export.py, symbols_import.py, listing.py, coverage.py,
check_listing.py. The game folder keeps what is about the game as a whole
(game.json, index.html, features.md, orientation.md, its own facts.md),
and its game.json says nothing of the parts.

Every byte has one owner. A part owns every address its ledger tracks,
unless it names the part it lies "over": then it owns only its "ranges"
(the addresses its load writes, as [["$4000", "$8FFF"], ...] in part.json)
and the rest of memory is the other part's, which in turn does not own
them. So a game's coverage, the sum over its parts, counts each byte once:
a resident engine once, however many levels are loaded over it. Parts
that name no other share nothing, whatever their addresses: each is an
address space of its own. A part that lies over another keeps its own
ranges even where a load over it writes some of them again: a program
that replaces the first pages of the game for a while holds other bytes
than the game does there, so each counts its own, in its own snapshot.
The part at the bottom, which names none, may list "ranges" for the same
reason: addresses where its snapshot holds its own bytes (sprites, say)
that a load over it swaps out for a while; it keeps them.

A bank that the machine switches into a window of the CPU's addresses,
such as one bank of a cartridge's ROM or of a 128K machine's RAM, is a part
too, of another kind. Its part.json says "kind": "bank", gives the bank's
number as "bank", the part whose code reads it as "seen_by", and where it
shows as "window", as [["$C000", "$FFFF"]]; a load's "over" and "ranges"
do not belong in it, and parts() refuses the mix either way. A bank of the
machine's own RAM says "memory": "ram", so that the site calls it a memory
bank; a bank without it is a cartridge's ROM. Its bytes are
not the RAM's, so the part that sees it keeps the window's addresses: the
RAM there is its own. The platform makes the bank parts (on the C64,
kit/c64/crt.py parts; on the Spectrum, kit/spectrum/banks.py parts), and a
RAM part says which of its instructions see a bank with "banks" rows in its
part.json, [first, last, bank's id, why], as "io" rows do for the chips
(kit/scripts/listing.py). A bank whose every byte is left out of its
ledger, copied whole into RAM or blank, counts as analysed. Inside the
scripts a bank lies "over" the part that sees it and its window is its
"ranges", so that one rule lays every part over the ones beneath it.

Usage:
  parts.py <game dir>                  list the parts, with each one's coverage
  parts.py add <game dir> <id> [--title "..."] [--over <id>] [--adopt]
                                       add a part, after the ones there are: its folder,
                                       with its part.json. To move it, change "order" there.
                                       --adopt makes the game folder's own symbols.json,
                                       listing.json, facts.md and ledger settings this
                                       part's, for a game that turned out to have more
                                       loads after its first was analysed
                                       --machine <kit> --size <bytes> makes it a virtual
                                       address space read by kit/<kit>/ (below)
"""
import glob, json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ID = re.compile(r"[a-z0-9]+(-[a-z0-9]+)*")
LEDGER_KEYS = ("video", "coverage", "io")   # one image's ledger settings: a part's are in part.json
KINDS = {"load": ("over", "ranges"), "bank": ("bank", "seen_by", "window", "memory"),
         "virtual": ("machine", "size")}   # the fields each kind may have
OPTIONAL = {"memory"}                       # the fields a part of that kind may leave out
MEMORY = ("ram", "rom")                     # a bank's "memory": the machine's RAM, or a cartridge's ROM
EMPTY = {"video": {"screen": "", "charset": ""}, "coverage": {"exclude": [], "extra": [], "include": []},
         "io": []}


def hexint(s):
    return int(s[1:], 16) if isinstance(s, str) and s.startswith("$") else int(s)


def home(gdir):
    """(game folder, part id) for a game folder or the folder of one of its parts; the id
    is None for the game's own."""
    gdir = os.path.abspath(gdir)
    if os.path.isfile(os.path.join(gdir, "part.json")):
        return os.path.dirname(os.path.dirname(gdir)), os.path.basename(gdir)
    return gdir, None


def parts(gdir):
    """[{id, title, order, over, dir}] for the folders under parts/ that hold a part.json, in
    the order they are played; [] for a game that is one load."""
    out = []
    for f in glob.glob(os.path.join(gdir, "parts", "*", "part.json")):
        own, d = json.load(open(f)), os.path.dirname(f)
        pid = os.path.basename(d)
        k = kind(pid, own)
        bank = k == "bank"
        out.append({"id": pid, "title": own.get("title") or pid, "order": own.get("order", 0),
                    "over": own.get("seen_by" if bank else "over") or None,
                    "bank": own["bank"] if bank else None,
                    "memory": own.get("memory", "rom") if bank else None,
                    "machine": own["machine"] if k == "virtual" else None, "dir": d})
    return sorted(out, key=lambda p: (p["order"], p["id"]))


def kind(pid, own):
    """The kind of part a part.json describes, "load", "bank" or "virtual", once its fields are
    those of that kind and no other's; stops on a mix, which would leave "over" and "ranges"
    meaning one thing to the writer and another to the scripts."""
    k = own.get("kind", "load")
    if k not in KINDS:
        sys.exit(f'part {pid}: "kind" is "load", "bank" or "virtual", not {k!r}')
    alien = [f for other, fields in KINDS.items() if other != k for f in fields if f in own]
    if alien:
        say = ", ".join(f'"{f}"' for f in alien)
        if k == "bank":
            sys.exit(f"part {pid} is a bank, so {say} do not belong in its part.json: name the part whose "
                     'code reads it as "seen_by", and where it shows as "window" (kit/skills/core/15-parts)')
        if k == "virtual":
            sys.exit(f"part {pid} is a virtual address space, so {say} do not belong in its part.json: it "
                     'lies over no part, and shows in no window (kit/skills/core/15-parts)')
        sys.exit(f'part {pid} has {say}, which only a bank or a virtual address space has: a bank says '
                 '"kind": "bank", a virtual address space "kind": "virtual", and a load has none of them '
                 "(kit/skills/core/15-parts)")
    if k == "bank":
        missing = [f for f in KINDS["bank"] if f not in OPTIONAL and own.get(f) in (None, "", [])]
        if missing:
            sys.exit(f"part {pid} is a bank, and its part.json has no " + ", ".join(f'"{f}"' for f in missing)
                     + ': "bank" is its number, "seen_by" the part whose code reads it, and "window" where '
                     'it shows, as [["$C000", "$FFFF"]]')
        if own.get("memory", "rom") not in MEMORY:
            sys.exit(f'part {pid}: a bank\'s "memory" is "ram", for a bank of the machine\'s own RAM, or '
                     f'"rom", for a cartridge\'s (the same as leaving it out), not {own["memory"]!r}')
    if k == "virtual":
        if not own.get("machine") or not os.path.isfile(os.path.join(os.path.dirname(HERE), str(own["machine"]), "cpu.py")):
            sys.exit(f'part {pid} is a virtual address space, and its part.json\'s "machine" names no kit '
                     f'that reads one: {own.get("machine")!r}, where kit/<machine>/cpu.py should be, as kit/zmachine/ is')
        if not isinstance(own.get("size"), int) or own["size"] <= 0:
            sys.exit(f'part {pid} is a virtual address space, and its part.json has no "size": the bytes '
                     "the space holds, as a number (a story's, the length of its file)")
    return k


def under(P, p):
    """The parts p lies over, nearest first."""
    by, out = {q["id"]: q for q in P}, []
    while p.get("over"):
        q = by.get(p["over"])
        if q is None:
            sys.exit(f'part {p["id"]} lies over {p["over"]!r}, and the game has no part of that name')
        if q in out or q["id"] == p["id"]:
            sys.exit(f'part {p["id"]}: "over" goes round in a circle')
        out.append(q); p = q
    return out


def above(P, p):
    """The parts that lie over p, directly or through another."""
    return [q for q in P if any(u["id"] == p["id"] for u in under(P, q))]


def settings(p):
    """A part's part.json; {} when it has none yet."""
    f = os.path.join(p["dir"], "part.json")
    return json.load(open(f)) if os.path.isfile(f) else {}


def ranges(p):
    """The addresses a part's load owns, as (first, last) pairs, or a bank's window; [] when it
    owns its whole image."""
    key = "window" if p.get("bank") is not None else "ranges"
    return sorted((hexint(a), hexint(b)) for a, b in settings(p).get(key) or [])


def named(p):
    """[[first, last, why]] from part.json "names": addresses outside the part's ranges whose
    labels and comments are its own, such as the zero-page variables its code keeps where a part
    beneath keeps others. They name the part's operands there and count in no ledger."""
    return [[hexint(a), hexint(b), why] for a, b, why in settings(p).get("names") or []]


def started(p):
    """True once the part has a symbol map with something in it, or is a bank with nothing left
    to explain."""
    f = os.path.join(p["dir"], "symbols.json")
    if left_out(p):
        return True
    if not os.path.isfile(f):
        return False
    S = json.load(open(f))
    return bool(S.get("blocks") or S.get("symbols") or S.get("comments"))


def left_out(p):
    """For a bank, the reasons its ledger leaves out every byte it holds (copied whole into RAM,
    or blank), as a list; [] for a bank with bytes of its own to explain, and for any other part."""
    own = ranges(p) if p.get("bank") is not None else []
    if not own:
        return []
    out = [(hexint(a), hexint(b), why) for a, b, why in (settings(p).get("coverage") or {}).get("exclude") or []]
    taken = [(a, b) for a, b, _ in out]
    if any(_gaps(lo, hi, taken) for lo, hi in own):
        return []
    return [why for a, b, why in out if any(a <= hi and b >= lo for lo, hi in own)]


def _gaps(lo, hi, taken):
    """The stretches of lo..hi that no (first, last) pair of taken covers."""
    out, a = [], lo
    for t_lo, t_hi in sorted(taken):
        if t_hi < a or t_lo > hi:
            continue
        if t_lo > a:
            out.append((a, t_lo - 1))
        a = max(a, t_hi + 1)
    if a <= hi:
        out.append((a, hi))
    return out


def elsewhere(P, p):
    """[[first, last, whose]] for every address p does not own: all but its own ranges when it
    lies over another part, and the ranges of the parts that lie over it, except where they
    fall in p's own ranges (for the bottom part, the bytes its own snapshot holds there, which a
    load over it swaps out for a while)."""
    out, lower = [], under(P, p)
    own = ranges(p) if lower else []
    if lower:
        if not own:
            sys.exit(f'part {p["id"]} lies over {lower[0]["id"]} but its part.json has no "ranges": say which '
                     "addresses its load owns, or every byte of the part beneath is counted twice")
        for g_lo, g_hi in _gaps(0, 0xFFFF, own):
            a = g_lo            # each stretch is named after the part beneath whose load wrote it
            while a <= g_hi:
                for q in lower:
                    q_own = ranges(q) if q is not lower[-1] else []
                    hit = [(lo, hi) for lo, hi in q_own if lo <= a <= hi]
                    if hit or q is lower[-1]:
                        break
                if hit:
                    end = min(g_hi, hit[0][1])
                else:           # the part at the bottom: up to the next address a part above it loads
                    nxt = [lo for q2 in lower[:-1] for lo, hi in ranges(q2) if lo > a]
                    end = min([g_hi] + [x - 1 for x in nxt])
                out.append([a, end, q["title"]])
                a = end + 1
    # a bank above shows other bytes than RAM at its addresses: the RAM there stays this part's
    lent = sorted((lo, hi, q["title"]) for q in above(P, p) if q.get("bank") is None for lo, hi in ranges(q))
    # the part at the bottom may list "ranges" too: addresses its own snapshot holds bytes of its own
    # at, which a load over it swaps out for a while (sprites while a shop's code is in), so it keeps them
    kept = own or ([] if lower else ranges(p))
    if kept:
        lent = [(a, b, who) for lo, hi, who in lent for a, b in _gaps(lo, hi, kept)]
    merged = []
    for lo, hi, who in lent:    # several parts at the same addresses (one level after another) are one range
        if merged and lo <= merged[-1][1] + 1:
            merged[-1][1] = max(merged[-1][1], hi)
            if who not in merged[-1][2]:
                merged[-1][2].append(who)
        else:
            merged.append([lo, hi, [who]])
    for lo, hi, who in merged:
        out.append([lo, hi, who[0] if len(who) == 1 else f"{len(who)} parts: {', '.join(who[:3])}"
                    + (" and others" if len(who) > 3 else "")])
    return out


def replaces(P, p):
    """[[first, last, whose]]: the stretches of p's ranges that a part beneath it also wrote in
    its own load, and owns in its own snapshot. That part's code refers to them as its own."""
    own = ranges(p) if under(P, p) else []
    return [[max(lo, a), min(hi, b), q["title"]] for q in under(P, p) for lo, hi in ranges(q)
            for a, b in own if max(lo, a) <= min(hi, b)]


def load_game(gdir):
    """A game folder's game.json. For a part's folder: the game's, with the part's own ledger
    settings in place of the game's, "part" ({id, title, over}), "elsewhere", the addresses
    another part owns (symbols_export.regions leaves them out of this part's ledger), and
    "replaces", those of its own that a part beneath wrote first (parts.replaces)."""
    top, pid = home(gdir)
    game = json.load(open(os.path.join(top, "game.json")))
    if pid is None:
        return game
    P = parts(top)
    me = next(p for p in P if p["id"] == pid)
    own = settings(me)
    out = {k: v for k, v in game.items() if k not in LEDGER_KEYS}
    out.update({k: own.get(k, EMPTY[k]) for k in LEDGER_KEYS})
    out["part"] = {"id": pid, "title": me["title"], "over": [q["id"] for q in under(P, me)]}
    if me.get("bank") is not None:
        out["part"]["bank"] = me["bank"]
    if me.get("machine"):
        out["part"]["machine"], out["part"]["size"] = me["machine"], own["size"]
    if own.get("banks"):
        out["banks"] = own["banks"]
    if own.get("basic"):
        out["basic"] = own["basic"]
    if own.get("not_symbols"):
        out["not_symbols"] = own["not_symbols"]
    out["elsewhere"] = elsewhere(P, me)
    out["names"] = named(me)
    out["replaces"] = replaces(P, me)
    return out


def owned(a, away):
    return not any(lo <= a <= hi for lo, hi, _ in away)


def clip(blocks, syms, comments, away, names=()):
    """(blocks, symbols, comments, left out): what lies at addresses this part owns, and the
    user's labels and comments that do not. A block that straddles an edge is cut at it. A user's
    label or comment at an address in names (part.json "names") is the part's own as well."""
    kept = []
    for b in sorted(blocks, key=lambda b: b["start"]):
        a = b["start"]
        while a <= b["end"]:
            if not owned(a, away):
                a = min(hi for lo, hi, _ in away if lo <= a <= hi) + 1
                continue
            e = min([b["end"]] + [lo - 1 for lo, hi, _ in away if lo > a])
            kept.append(dict(b, start=a, end=e))
            a = e + 1
    def ours(x):
        return owned(x["address"], away) or (not owned(x["address"], names) and x.get("kind", "user") == "user")
    left = [s for s in syms if not ours(s) and s.get("kind", "user") == "user"] + [c for c in comments if not ours(c)]
    return kept, [s for s in syms if ours(s)], [c for c in comments if ours(c)], left


def carried(P, me, syms, comments, names):
    """(symbols, comments, dropped): the user's labels and comments at addresses in names
    (part.json "names") that a part beneath has there word for word are dropped. A session
    seeded with the part beneath before the part had its names rows still holds them, and the
    export would otherwise keep that part's names and words as this one's own."""
    if not names:
        return syms, comments, []
    theirs = set()
    for q in under(P, me):
        f = os.path.join(q["dir"], "symbols.json")
        if os.path.isfile(f):
            S = json.load(open(f))
            theirs |= {(x["address"], x["name"]) for x in S.get("symbols", []) if x.get("kind", "user") == "user"}
            theirs |= {(x["address"], x["text"]) for x in S.get("comments", [])}

    def theirs_here(x):
        return (any(lo <= x["address"] <= hi for lo, hi, _ in names)
                and (x["address"], x["name"] if "name" in x else x["text"]) in theirs
                and x.get("kind", "user") == "user")
    dropped = [x for x in syms + comments if theirs_here(x)]
    return ([s for s in syms if not theirs_here(s)], [c for c in comments if not theirs_here(c)], dropped)


def strays(syms, away, over, refs):
    """The addresses of the automatic symbols at addresses this part's load wrote over a part
    beneath (over: replaces()) that only code this part does not own refers to. A session on
    this part's snapshot traces the code beneath too, and mints a symbol wherever it refers
    to its own bytes there, which this part has replaced (#213): a name this part's own code
    may never use. refs is {address: [the addresses that refer to it]}. A symbol nothing is
    known to refer to stays, and so does every label a user gave, and every address the part
    beneath never wrote: code beneath that refers there means what this part holds (a level's
    entry, its tables)."""
    return {s["address"] for s in syms if s.get("kind") == "auto" and owned(s["address"], away)
            and not owned(s["address"], over) and refs.get(s["address"])
            and not any(owned(r, away) for r in refs[s["address"]])}


def seed(gdir):
    """(game, symbol map) to start a disassembler on a part's snapshot: its own symbols.json,
    cut to the addresses it owns as symbols_export.py cuts an export, and, where it lies over
    other parts, theirs for the addresses it does not own, so that the code it calls and the
    variables it shares are named. A map written before the part had its "over" and "ranges"
    holds the other parts' addresses too (#257): what is left out there is said."""
    game = load_game(gdir)
    f = os.path.join(gdir, "symbols.json")     # none for a part that has only been named
    sym = json.load(open(f)) if os.path.isfile(f) else {"blocks": [], "symbols": [], "comments": []}
    top, pid = home(gdir)
    if pid is None:
        return game, sym
    P = parts(top)
    me = next(p for p in P if p["id"] == pid)
    b, s, c, left = clip(sym["blocks"], sym["symbols"], sym["comments"], game["elsewhere"], game["names"])
    if left or b != sorted(sym["blocks"], key=lambda x: x["start"]):
        say_left(P, me, left)
    # every address an entry has come from already, and those whose names are this part's own
    taken = [[lo, hi, ""] for lo, hi in ranges(me)] + [[lo, hi, ""] for lo, hi, _ in game["names"]]
    sym = dict(sym, blocks=b, symbols=s, comments=c)
    for q in under(P, me):
        f = os.path.join(q["dir"], "symbols.json")
        if not os.path.isfile(f):
            continue
        other = json.load(open(f))
        b, s, c, _ = clip(other["blocks"], other["symbols"], other["comments"], taken)
        sym["blocks"] += b; sym["symbols"] += s; sym["comments"] += c
        taken += [[x["start"], x["end"], ""] for x in b]
    return game, sym


def say_left(P, me, left):
    """Say that seed() left out what part me's own symbols.json holds at addresses another part
    owns, and name the labels and comments among it that no other part's symbols.json has: the
    session never holds them, so the next export of me drops them from its file."""
    have = set()
    for q in P:
        f = os.path.join(q["dir"], "symbols.json")
        if q["id"] != me["id"] and os.path.isfile(f):
            S = json.load(open(f))
            have |= {(x["address"], x["name"]) for x in S["symbols"]}
            have |= {(x["address"], x["type"], x["text"]) for x in S["comments"]}
    lost = [x for x in left if ((x["address"], x["name"]) if "name" in x else
                                (x["address"], x["type"], x["text"])) not in have]
    print(f"left out what parts/{me['id']}/symbols.json holds at addresses another part owns, as "
          f"symbols_export.py does: the blocks there and {len(left)} label(s) and comment(s)")
    if lost:
        print(f"{len(lost)} of those label(s) and comment(s) are in no other part's symbols.json:")
        for x in lost[:8]:
            print(f"  ${x['address']:04X}  {x.get('name') or x['text'][:60]}")
        if len(lost) > 8:
            print(f"  and {len(lost) - 8} more")
        print("The session does not hold them, so the next export of this part drops them from its "
              "symbols.json. To keep them, add them to the symbols.json of the part that owns their "
              "addresses first.")


def names_under(gdir, game=None):
    """{address: name} from the parts gdir's part lies over, for the addresses it does not own,
    each from the part whose load wrote it there: how an operand that points out of the part is
    named. A deeper part's name for bytes a nearer load replaced would describe other bytes. {} for a game
    folder, or a part that lies over none. An address in the part's "names" rows is its own
    even where it has no name for it, so it takes none from beneath."""
    top, pid = home(gdir)
    out = {}
    if pid is None:
        return out
    game = game or load_game(gdir)
    away, mine = game.get("elsewhere") or [], game.get("names") or []
    P = parts(top)

    def whose(a):       # the first row is the part beneath whose load wrote the address
        return next((w for lo, hi, w in away if lo <= a <= hi), None)
    for q in under(P, next(p for p in P if p["id"] == pid)):
        f = os.path.join(q["dir"], "symbols.json")
        if os.path.isfile(f):
            for s in json.load(open(f))["symbols"]:
                a = s["address"]
                # a deeper part's name stays out where a nearer one's load replaced its bytes,
                # unless that part's "names" rows make the address its own
                w = whose(a)
                theirs = w == q["title"] or (w is not None and any(lo <= a <= hi for lo, hi, _ in named(q)))
                if theirs and not any(lo <= a <= hi for lo, hi, _ in mine):
                    out.setdefault(a, s["name"])
    return out


def table(gdir):
    """The parts with each one's coverage, as lines; and (tracked, explained, started, listed)."""
    sys.path.insert(0, HERE)
    from coverage import tracked_count
    P = parts(gdir)
    T = E = n = 0
    w = max([len(p["id"]) for p in P] + [3])
    lines = []
    for p in P:
        if not started(p):
            lines.append(f"  {p['id']:<{w}}  not started"); continue
        why = left_out(p)
        if why:
            n += 1
            lines.append(f"  {p['id']:<{w}}  nothing to explain: {'; '.join(why)}"); continue
        t, e = tracked_count(p["dir"])
        T += t; E += e; n += 1
        lines.append(f"  {p['id']:<{w}}  {e:>6} of {t:>6} bytes explained  {100 * e / t if t else 0:5.1f} %")
    lines.append(f"  {'all':<{w}}  {E:>6} of {T:>6} bytes explained  {100 * E / T if T else 0:5.1f} %"
                 f"  in {n} of {len(P)} parts")
    return lines, (T, E, n, len(P))


def add(gdir, pid, title=None, over=None, adopt=False, machine=None, size=None):
    gj = os.path.join(gdir, "game.json")
    if not os.path.isfile(gj):
        sys.exit(f"{gdir} has no game.json: give the game's folder")
    if not ID.fullmatch(pid):
        sys.exit("a part's id is lowercase letters, digits and hyphens: it becomes a folder and a URL")
    raw = open(gj, encoding="utf-8").read()
    game, P = json.loads(raw), parts(gdir)
    if pid in [p["id"] for p in P]:
        sys.exit(f"{pid} is already one of this game's parts")
    if over and over not in [p["id"] for p in P]:
        sys.exit(f"--over {over}: no such part; add the part beneath first")
    if (machine is None) != (size is None) or (machine and (over or adopt)):
        sys.exit("a virtual address space takes --machine and --size together, and neither --over nor --adopt")
    d = os.path.join(gdir, "parts", pid)
    if os.path.exists(d):
        sys.exit(f"{d} already exists")
    own = [f for f in ("symbols.json", "listing.json") if os.path.isfile(os.path.join(gdir, f))]
    has = "listing.json" in own
    if "symbols.json" in own:
        S = json.load(open(os.path.join(gdir, "symbols.json")))
        has = has or bool(S.get("blocks") or S.get("symbols") or S.get("comments"))
    if has and not adopt:
        sys.exit(f"{gdir} has a symbol map of its own: a game with parts keeps every one in a part.\n"
                 "Make it this part's with --adopt, or add the part it describes first, with --adopt.")
    if adopt and not has:
        sys.exit(f"--adopt: {gdir} has no symbol map of its own to adopt")
    os.makedirs(d)
    name = title or pid.replace("-", " ").capitalize()
    part = {"title": name, "order": max([p["order"] for p in P] + [0]) + 1}
    if over:
        part.update({"over": over, "ranges": []})
    if machine:
        part.update({"kind": "virtual", "machine": machine, "size": int(size, 0)})
        kind(pid, part)
    part.update(json.loads(json.dumps(EMPTY)))
    stale = [k for k in LEDGER_KEYS if game.get(k) not in (None, EMPTY[k])]   # game.json's own, read by nothing now
    if adopt:
        part.update({k: game[k] for k in LEDGER_KEYS if k in game})
        for f in own + ["facts.md"]:
            if os.path.isfile(os.path.join(gdir, f)):
                shutil.move(os.path.join(gdir, f), os.path.join(d, f))
        with open(os.path.join(gdir, "facts.md"), "w") as f:
            f.write(f"# {game.get('title') or game.get('slug')} — verified technical facts\n\n"
                    "What is true of the game as a whole: how its parts follow one another, and what they share.\n"
                    "Each part's own facts are in `parts/<id>/facts.md`.\n")
        # game.json is rewritten only when that changes nothing but the settings that moved: a file
        # laid out by hand is its author's, and they take the four keys out themselves
        rest = {k: v for k, v in game.items() if k not in LEDGER_KEYS}
        if json.dumps(game, indent=2) == raw.rstrip("\n"):
            with open(gj, "w", encoding="utf-8") as f:
                f.write(json.dumps(rest, indent=2) + raw[len(raw.rstrip("\n")):])
            stale = []
    else:
        if "symbols.json" in own:   # the empty symbol map new_game.py wrote: the parts hold them
            os.remove(os.path.join(gdir, "symbols.json"))
    # A part that is only named is this one file. Its symbol map, its facts and its work/ come
    # with the work on it, so a game can name forty parts it has not opened without forty stubs.
    with open(os.path.join(d, "part.json"), "w") as f:
        json.dump(part, f, indent=2)
    if "listing.json" in own and adopt:   # the same bytes, a listing that names its part now (#210)
        import subprocess
        r = subprocess.run([sys.executable, os.path.join(HERE, "listing.py"), d, "--rebuild", "--write"],
                           capture_output=True, text=True)
        if r.returncode:
            print(f"next: {r.stderr.strip() or r.stdout.strip()}")
    print(f"added {os.path.relpath(d)}" + (f", over {over}" if over else "")
          + (": the game's own symbol map, listing, facts and ledger settings are this part's now" if adopt else ""))
    if stale:
        print(f"next: take {', '.join(stale)} out of {os.path.relpath(gj)}: "
              + ("they are in this part's part.json now" if adopt else "a part's are in its own part.json")
              + ", and a game with parts reads none from game.json (check_listing.py says so while they stay)")
    if over:
        print(f'next: put the addresses its load writes in {os.path.relpath(os.path.join(d, "part.json"))} '
              'as "ranges", e.g. [["$4000", "$8FFF"]]')


def main():
    argv = sys.argv[1:]
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__); return
    if argv[0] == "add":
        rest, opt, i = [], {}, 1
        while i < len(argv):
            if argv[i] in ("--title", "--over", "--machine", "--size"):
                if i + 1 >= len(argv):
                    sys.exit(f"{argv[i]} needs a value")
                opt[argv[i][2:]] = argv[i + 1]; i += 2
            elif argv[i] == "--adopt":
                opt["adopt"] = True; i += 1
            else:
                rest.append(argv[i]); i += 1
        if len(rest) != 2:
            sys.exit('usage: parts.py add <game dir> <id> [--title "..."] [--over <id>] [--adopt] '
                     '[--machine <kit> --size <bytes>]')
        add(rest[0], rest[1], **opt); return
    if not parts(argv[0]):
        print(f"{argv[0]}: one load, no parts"); return
    print("\n".join(table(argv[0])[0]))


if __name__ == "__main__":
    main()
