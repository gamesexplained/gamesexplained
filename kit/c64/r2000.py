#!/usr/bin/env python3
"""regenerator2000 MCP client, with an annotation log.

Every mutating call is appended to the game's work/annotations.jsonl so the
session can be rebuilt after a crash (`--replay`). The game folder is found
from --game, the GAME_DIR environment variable, or the current directory
(when it holds a game.json).

Usage:
  r2000.py <tool> '<json arguments>'          call one tool; an address is 49152 or "$C000"
  r2000.py --list                             list tools
  r2000.py --replay <annotations.jsonl>       replay a log into a fresh session
  r2000.py --apply <file> [--batch <n>]       apply a file of annotations, one per line:
      $C000 init_screen : clears the screen and sets the border    a label and a line comment
      $C000 init_screen                        a label alone
      $C000 : clears the screen                a line comment alone
      $C100-$C1FF byte                         a data type (lower case, as set_data_type takes)
      # a note to yourself                     ignored, as are blank lines
    or, for a file ending .json, a list of {"address", "comment", "label", "type"} (an audit's
    corrections, kit/skills/core/60-verify/checker.md): address a number or "$C000", label and
    comment each optional, type "line" or "side", by default the type the address's comment has
    in the game's symbols.json, else "line";
    sent as batches of r2000_batch_execute in the file's order; the calls that succeed are logged
    one by one, and each that fails is printed with its line number (its entry, for .json). A file
    that names one label at two addresses, or leaves a comment's type to an address that has both
    kinds, sends nothing: the disassembler would refuse the second label and go on with the rest.
    A range typed lo_hi_address whose bytes read as side-by-side pointers, the `address` type,
    is sent with a warning that names it (#870). A batch is 200 calls, or n with --batch. When a
    batch gets no answer in time, which of its calls took effect is unknown: the run stops and
    names the batch's lines and the last line confirmed, to be checked against the session
    before any is sent again (#1078); a smaller batch keeps that stretch short on a busy machine
  r2000.py --seed <codemap.json>              disassemble from every start the code map records
      (kit/c64/codemap.py), 60 a round, until each is inside a code block: regenerator2000 stops
      at an RTS, an RTI or an indirect JMP, and a routine that starts on the next byte is in the
      same run of the map, so seeding each run's first address leaves it out (#642). Says how
      many it seeded, in how many rounds, and which starts no round reached
  r2000.py --game games/c64/<slug> <tool> '<json>'
  r2000.py --log annotations-3.jsonl <tool> '<json>'   write to that log instead

Parallel agents share one disassembler but must not share one log: appends
from several processes interleave and the replay is then unusable. Give each
agent its own --log (or set ANNOTATION_LOG) and merge the files afterwards.

Requires `regenerator2000 --mcp-server <file>` listening on :3000 (or KIT_R2000_PORT; `tools.py r2000` starts either).

Calls that come back as an error are not logged, so a replay does not
reproduce your mistakes. A batch called by name is logged as a whole, so
check its result; `--apply` logs only the calls of its batches that succeed.
"""
import json, os, re, socket, sys, urllib.error, urllib.request

from kernal import entry_points
from ports import resolve_ports


def _port(gdir=None):
    """An explicit environment override, the part's own session, or the clone's port."""
    if gdir and "KIT_R2000_PORT" not in os.environ:
        try:
            with open(os.path.join(gdir, "work", "r2000-port")) as f:
                raw = f.read().strip()
        except FileNotFoundError:
            if os.path.isfile(os.path.join(gdir, "part.json")):
                sys.exit(f"no disassembler is running on a snapshot of {gdir} (`tools.py r2000 <its snapshot>` starts one).\n"
                         "To read this part's share of another part's session, name that part's folder:\n"
                         "  symbols_export.py <this part> --from <that part>      coverage.py <this part> --live --from <that part>")
        else:
            return resolve_ports(environ=dict(os.environ, KIT_R2000_PORT=raw))["r2000"]
    return resolve_ports()["r2000"]


URL = f"http://127.0.0.1:{_port()}/mcp"
WAIT = 60       # seconds a call waits for its answer

MUTATING = {"r2000_set_label_name", "r2000_set_comment", "r2000_set_data_type",
            "r2000_disassemble", "r2000_batch_execute", "r2000_toggle_splitter",
            "r2000_add_scope", "r2000_set_immediate_format", "r2000_apply_enum_usage",
            "r2000_create_project_enum", "r2000_update_project_enum", "r2000_delete_project_enum"}


def make_client(gdir=None):
    """A session with the disassembler: the one started on gdir's snapshot when a game of
    several parts runs one each (kit/scripts/parts.py), else the clone's."""
    url = f"http://127.0.0.1:{_port(gdir)}/mcp" if gdir else URL
    session = [None]
    _id = [0]

    def rpc(method, params=None, notif=False):
        body = {"jsonrpc": "2.0", "method": method}
        if not notif:
            _id[0] += 1
            body["id"] = _id[0]
        if params is not None:
            body["params"] = params
        headers = {"Content-Type": "application/json",
                   "Accept": "application/json, text/event-stream"}
        if session[0]:
            headers["Mcp-Session-Id"] = session[0]
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers)
        r = urllib.request.urlopen(req, timeout=WAIT)
        if not session[0]:
            session[0] = dict(r.getheaders()).get("mcp-session-id")
        txt = r.read().decode()
        if notif:
            return None
        lines = [l[len("data:"):].strip() for l in txt.splitlines()
                 if l.startswith("data:") and len(l.strip()) > 5]
        if lines:                       # server-sent events
            return json.loads(lines[-1])
        txt = txt.strip()               # or a plain JSON body
        return json.loads(txt) if txt else None

    rpc("initialize", {"protocolVersion": "2024-11-05", "capabilities": {},
                        "clientInfo": {"name": "kit", "version": "0"}})
    rpc("notifications/initialized", notif=True)
    return rpc


def call(rpc, name, arguments):
    res = rpc("tools/call", {"name": name, "arguments": arguments})
    try:
        return res["result"]["content"][0]["text"]
    except Exception:
        return json.dumps(res, indent=2)


def failed(out):
    """True when a tool call came back as an error rather than a result."""
    return out.lstrip().startswith("{") and '"error"' in out


def read_live(gdir=None):
    """(blocks, symbols, comments) from the running server, in symbols.json's
    vocabulary, with the KERNAL's entry points named the same whatever file the session
    started on (kernal.py). symbols_export.py calls this for a c64 game, with the game's or
    the part's folder."""
    rpc = make_client(gdir)
    blocks = json.loads(call(rpc, "r2000_get_blocks", {}))
    syms = json.loads(call(rpc, "r2000_get_symbols", {}))
    comments = json.loads(call(rpc, "r2000_get_comments", {}))
    return ([{"start": b["start_address"], "end": b["end_address"], "type": b["type"]} for b in blocks],
            entry_points([{"address": s["address"], "name": s["name"], "type": s["type"],
                           "kind": s.get("kind", "user").lower()} for s in syms]),
            [{"address": c["address"], "type": c["type"], "text": c["comment"]}
             for c in comments if c["comment"].strip()])


def cross_references(addresses, gdir=None):
    """{address: [the addresses that refer to it]} from the running server, asked 200 at a
    time. symbols_export.py asks about the automatic symbols of a part's session (#213); an
    address the server gave no answer for is left out."""
    rpc, out, addresses = make_client(gdir), {}, list(addresses)
    for i in range(0, len(addresses), 200):
        ask = addresses[i:i + 200]
        got = json.loads(call(rpc, "r2000_batch_execute", {"calls": [
            {"name": "r2000_get_cross_references", "arguments": {"address": a}} for a in ask]}))
        for a, r in zip(ask, got):
            if r.get("status") == "success":
                out[a] = json.loads(r["result"]["content"][0]["text"])
    return out


def game_dir(explicit=None, strict=True):
    if strict and explicit and not any(os.path.exists(os.path.join(explicit, f)) for f in ("game.json", "part.json")):
        # A --game that names no folder (a part's id given from the wrong directory) must not fall
        # back to the current directory: that sends the call to whichever session answers there.
        sys.exit(f"r2000.py: --game {explicit}: no game.json or part.json there (run from the folder "
                 f"that holds it, or give its path)")
    for cand in (explicit, os.environ.get("GAME_DIR"), os.getcwd()):
        if cand and any(os.path.exists(os.path.join(cand, f)) for f in ("game.json", "part.json")):
            return cand      # a game's folder, or the folder of one part of it (kit/scripts/parts.py)
    return None


def log_path(gdir, explicit=None):
    name = explicit or os.environ.get("ANNOTATION_LOG") or "annotations.jsonl"
    return os.path.join(gdir, "work", os.path.basename(name))


def log_call(gdir, name, arguments, log=None):
    if not gdir or name not in MUTATING:
        return
    os.makedirs(os.path.join(gdir, "work"), exist_ok=True)
    with open(log_path(gdir, log), "a") as f:
        if name == "r2000_batch_execute":
            for c in arguments.get("calls", []):       # a batch's reads stay out of the replay log
                if c.get("name") in MUTATING and c.get("name") != "r2000_batch_execute":
                    f.write(json.dumps({"kind": "call", "name": c["name"], "arguments": c["arguments"]}) + "\n")
        else:
            f.write(json.dumps({"kind": "call", "name": name, "arguments": arguments}) + "\n")


def replay(path):
    rpc = make_client(game_dir(os.path.dirname(os.path.dirname(os.path.abspath(path))), strict=False))
    entries = [json.loads(l) for l in open(path) if l.strip()]
    calls = []
    for e in entries:
        if e["kind"] == "disassemble":
            calls.append({"name": "r2000_disassemble", "arguments": {"address": e["address"]}})
        elif e["kind"] == "call":
            calls.append({"name": e["name"], "arguments": e["arguments"]})
    print(f"replaying {len(calls)} calls from {path}")
    for i in range(0, len(calls), 200):
        print(call(rpc, "r2000_batch_execute", {"calls": calls[i:i + 200]})[:300])


DATA_TYPES = {"code", "byte", "word", "address", "petscii", "screencode", "lo_hi_address", "hi_lo_address",
              "lo_hi_word", "hi_lo_word", "external_file", "undefined"}
RANGE = re.compile(r"^\$([0-9A-Fa-f]{1,4})\s*-\s*\$([0-9A-Fa-f]{1,4})\s+(\S+)\s*$")
ENTRY = re.compile(r"^\$([0-9A-Fa-f]{1,4})(?:\s+([A-Za-z_][\w.]*))?\s*(?::\s*(.*?))?\s*$")


def parse_annotations(text):
    """([(line number, call), ...], [(line number, problem), ...]) from a file for --apply.

    Each agent of the Mayhem in Monsterland run wrote its own script for this format, and some
    sent their calls one at a time instead (#306)."""
    calls, problems = [], []
    for n, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        m = RANGE.match(line)
        if m:
            start, end, kind = int(m.group(1), 16), int(m.group(2), 16), m.group(3)
            if kind not in DATA_TYPES:
                problems.append((n, f"{kind!r} is not a data type: one of {', '.join(sorted(DATA_TYPES))}"))
            elif end < start:
                problems.append((n, "the range ends before it starts"))
            else:
                calls.append((n, {"name": "r2000_set_data_type",
                                  "arguments": {"start_address": start, "end_address": end, "data_type": kind}}))
            continue
        m = ENTRY.match(line)
        if not m or not (m.group(2) or m.group(3)):
            problems.append((n, "not `$ADDR name : comment`, `$ADDR name`, `$ADDR : comment` or `$ADDR-$END type`"))
            continue
        address = int(m.group(1), 16)
        if m.group(2) and m.group(2).lower() in DATA_TYPES and not m.group(3):
            # `$C100 byte` would name a label "byte": a type takes the range form, `$C100-$C100 byte`
            problems.append((n, f"{m.group(2)!r} is a data type: write `${m.group(1)}-${m.group(1)} {m.group(2)}` to type "
                                f"one address, or give the label a name of its own"))
            continue
        if m.group(2):
            calls.append((n, {"name": "r2000_set_label_name", "arguments": {"address": address, "name": m.group(2)}}))
        if m.group(3):
            calls.append((n, {"name": "r2000_set_comment",
                              "arguments": {"address": address, "type": "line", "comment": m.group(3)}}))
    return calls, problems


def comment_types(gdir):
    """{address: {"line", "side"}}: the kinds of comment each address has in the game's symbols.json."""
    out = {}
    try:
        with open(os.path.join(gdir or "", "symbols.json"), encoding="utf-8") as f:
            comments = json.load(f).get("comments", [])
    except (OSError, ValueError):
        return out
    for c in comments:
        out.setdefault(c["address"], set()).add(c.get("type", "line"))
    return out


def parse_fixes(entries, types=None):
    """([(entry number, call), ...], [(entry number, problem), ...]) from a list of corrections,
    {address, comment, label, type}, as an audit's checkers write them (#386). A comment's type is
    the one given, else the one its address has in types (comment_types), else line."""
    calls, problems, types = [], [], types or {}
    if not isinstance(entries, list):
        return [], [(0, "not a JSON list of {address, comment, label, type}")]
    for n, e in enumerate(entries, 1):
        a = e.get("address") if isinstance(e, dict) else None
        if isinstance(a, str) and re.fullmatch(r"\$[0-9A-Fa-f]{1,4}", a.strip()):
            a = int(a.strip()[1:], 16)
        if not isinstance(a, int) or isinstance(a, bool) or not 0 <= a <= 0xFFFF:
            problems.append((n, "no address: a number or \"$C000\""))
            continue
        label, comment, kind = e.get("label"), e.get("comment"), e.get("type")
        if label is None and comment is None:
            problems.append((n, "neither a label nor a comment"))
            continue
        if label is not None:
            if not isinstance(label, str) or not re.fullmatch(r"[A-Za-z_][\w.]*", label):
                problems.append((n, f"{label!r} is not a label name"))
                continue
            calls.append((n, {"name": "r2000_set_label_name", "arguments": {"address": a, "name": label}}))
        if comment is not None:
            has = types.get(a, set())
            if kind is None and len(has) > 1:
                problems.append((n, f"${a:04X} has a line and a side comment in symbols.json: say which, "
                                    "\"type\": \"line\" or \"side\""))
                continue
            kind = kind or (next(iter(has)) if has else "line")
            if kind not in ("line", "side"):
                problems.append((n, f"type {kind!r}: \"line\" or \"side\""))
                continue
            calls.append((n, {"name": "r2000_set_comment", "arguments": {"address": a, "type": kind, "comment": comment}}))
    return calls, problems


def same_label_twice(calls):
    """[(number, problem)] for a label name a file gives two addresses (#333): the disassembler
    refuses the second inside its batch and applies the rest."""
    first, problems = {}, []
    for n, c in calls:
        if c["name"] != "r2000_set_label_name":
            continue
        name, a = c["arguments"]["name"], c["arguments"]["address"]
        if first.setdefault(name, (n, a))[1] != a:
            problems.append((n, f"{name} is already given to ${first[name][1]:04X} at {first[name][0]}"))
    return problems


def hexdump_bytes(text, start, end):
    """The bytes start..end from r2000_read_region's hexdump view ("$1100: 20 10 30 10 ..."), or
    None when it does not hold them all."""
    got = {}
    for ln in text.splitlines():
        m = re.match(r"\s*\$([0-9A-Fa-f]{4}):((?:\s+[0-9A-Fa-f]{2}\b)+)", ln)
        if m:
            a = int(m.group(1), 16)
            for i, b in enumerate(m.group(2).split()):
                got[a + i] = int(b, 16)
    return bytes(got[a] for a in range(start, end + 1)) if all(a in got for a in range(start, end + 1)) else None


def pointer_readings(data):
    """(side by side, split): the addresses a table's bytes give when each pointer's low and high
    bytes sit together (the `address` type) and when all the low bytes come first, then all the
    high bytes (`lo_hi_address`)."""
    n = len(data) // 2
    return ([data[2 * i] | data[2 * i + 1] << 8 for i in range(n)],
            [data[i] | data[n + i] << 8 for i in range(n)])


def reads_as_pairs(data, plausible):
    """True when a table typed lo_hi_address reads as side-by-side pairs instead: every pointer
    of that reading lands somewhere plausible (a label, a typed or code block, the loaded file) and
    some pointer of the split reading does not. Typing such a table lo_hi_address invents an
    address for each of its pointers and mints an automatic symbol at each (#870). A null pointer,
    a table's end marker, is left out of both readings."""
    if len(data) < 4 or len(data) % 2:
        return False
    pairs, split = ([a for a in r if a] for r in pointer_readings(data))
    return bool(pairs) and all(map(plausible, pairs)) and not all(map(plausible, split))


def split_tables_misread(rpc, calls):
    """[(number, warning)] for each lo_hi_address range among the calls whose bytes read as
    side-by-side pointers (reads_as_pairs). The session says what is plausible: its labels, its
    typed and code blocks, the loaded file when it is not a whole memory image, and the labels and
    types the calls themselves give. A session that cannot answer is not checked."""
    tables = [(n, c["arguments"]) for n, c in calls
              if c["name"] == "r2000_set_data_type" and c["arguments"]["data_type"] == "lo_hi_address"]
    if not tables:
        return []
    try:
        labels = {x["address"] for x in json.loads(call(rpc, "r2000_get_symbols", {}))}
        spans = [(b["start_address"], b["end_address"]) for b in json.loads(call(rpc, "r2000_get_blocks", {}))
                 if b["type"] != "Undefined"]
        info = json.loads(call(rpc, "r2000_get_binary_info", {}))
        origin, size = info.get("origin", 0), info.get("size", 0x10000)
    except (ValueError, TypeError, KeyError, AttributeError):
        return []
    for _, c in calls:
        a = c["arguments"]
        if c["name"] == "r2000_set_label_name":
            labels.add(a["address"])
        elif c["name"] == "r2000_set_data_type" and a["data_type"] not in ("undefined", "lo_hi_address"):
            spans.append((a["start_address"], a["end_address"]))
    whole = size >= 0x10000

    def plausible(a):
        return a in labels or any(lo <= a <= hi for lo, hi in spans) or (not whole and origin <= a < origin + size)

    out = []
    for n, a in tables:
        lo, hi = a["start_address"], a["end_address"]
        data = hexdump_bytes(call(rpc, "r2000_read_region", {"start_address": lo, "end_address": hi, "view": "hexdump"}),
                             lo, hi)
        if data is None or not reads_as_pairs(data, plausible):
            continue
        pairs, split = pointer_readings(data)
        bad = [x for x in split if x and not plausible(x)]
        out.append((n, f"${lo:04X}-${hi:04X} reads as side-by-side pointers ({', '.join(f'${x:04X}' for x in pairs[:4])}"
                       f"{', ...' if len(pairs) > 4 else ''}), which is the `address` type. As lo_hi_address, all its "
                       f"low bytes first, it points at {', '.join(f'${x:04X}' for x in bad[:4])}"
                       f"{', ...' if len(bad) > 4 else ''}, where nothing is, and the disassembler makes a symbol at "
                       f"each: retype it `address` unless its low bytes really do come first"))
    return out


def timed_out(e):
    """True for a call that got no answer in time, however urllib reports it."""
    return isinstance(e, (TimeoutError, socket.timeout)) or (
        isinstance(e, urllib.error.URLError) and isinstance(e.reason, (TimeoutError, socket.timeout)))


def unanswered(path, part, confirmed, batch):
    """What to say when a batch got no answer: its lines, the last line confirmed, what to do."""
    first, last = part[0][0], part[-1][0]
    return (f"{path}: the batch of lines {first}-{last} ({len(part)} calls) got no answer within {WAIT} s, so "
            "which of them the disassembler applied is unknown, and none of them is logged. "
            + (f"The {confirmed[0]} call(s) before it were applied and logged, the last from line {confirmed[1]}. "
               if confirmed[0] else "Nothing before it was sent. ")
            + f"Before sending lines {first}-{last} again, check them against the session: symbols_export.py "
            "writes what it holds, or ask r2000_get_symbols and r2000_get_comments. Then --apply a file of the "
            f"lines it lacks. On a busy machine, a smaller --batch (this run sent {batch}) keeps an unanswered "
            "stretch short.")


def apply(path, explicit=None, log=None, batch=200):
    """Send the file's annotations in batches, log each call that succeeds, and return how many
    failed. Nothing is sent when a line does not parse."""
    gdir = game_dir(explicit)
    with open(path, encoding="utf-8") as f:
        if path.endswith(".json"):
            try:
                calls, problems = parse_fixes(json.load(f), comment_types(gdir))
            except ValueError as e:
                calls, problems = [], [(0, f"not JSON: {e}")]
        else:
            calls, problems = parse_annotations(f.read())
    problems += same_label_twice(calls)
    for n, msg in problems:
        print(f"{path}:{n}: {msg}")
    if problems:
        sys.exit(f"nothing sent: {len(problems)} line(s) to fix first")
    rpc, done, bad = make_client(gdir), 0, 0
    warned = split_tables_misread(rpc, calls)
    for n, msg in warned:
        print(f"{path}:{n}: warning: {msg}")
    last = None
    for i in range(0, len(calls), batch):
        part = calls[i:i + batch]
        try:
            out = call(rpc, "r2000_batch_execute", {"calls": [c for _, c in part]})
        except Exception as e:
            if not timed_out(e):
                raise
            sys.exit(unanswered(path, part, (done, last), batch))
        try:
            results = json.loads(out)
        except ValueError:
            results = None
        if not isinstance(results, list) or len(results) != len(part):
            sys.exit(f"the batch from line {part[0][0]} came back without a result for each call; "
                     f"{done} call(s) before it were applied and logged:\n{out[:300]}")
        for (n, c), r in zip(part, results):
            if r.get("status") == "success" and not (r.get("result") or {}).get("isError"):
                log_call(gdir, c["name"], c["arguments"], log)
                done, last = done + 1, n
            else:
                bad += 1
                print(f"{path}:{n}: {c['name']} failed: {json.dumps(r.get('error') or r.get('result'))[:200]}")
    print(f"applied {done} of {len(calls)} call(s) from {path}" + (f"; {bad} failed" if bad else "")
          + (f"; {len(warned)} warning(s) above" if warned else ""))
    return bad


def code_blocks(rpc):
    """[(first, last)] of the session's code blocks, both ends inside."""
    return [(b["start_address"], b["end_address"]) for b in json.loads(call(rpc, "r2000_get_blocks", {}))
            if b["type"] == "Code"]


def outside(starts, blocks):
    """The starts that no block holds."""
    blocks, out, i = sorted(blocks), [], 0
    for a in sorted(starts):
        while i < len(blocks) and blocks[i][1] < a:
            i += 1
        if not (i < len(blocks) and blocks[i][0] <= a):
            out.append(a)
    return out


def seed(path, explicit=None, log=None, per_round=60):
    """Disassemble from the code map's starts until each is inside code; return how many no round
    reached. Each round asks for the blocks again and seeds the first per_round starts still
    outside that no round has tried: one start's walk takes in many of the others."""
    with open(path) as f:
        starts = json.load(f)["starts"]
    gdir = game_dir(explicit)
    rpc, tried, n = make_client(gdir), set(), 0
    left = outside(starts, code_blocks(rpc))
    print(f"{len(starts)} starts in {path}, {len(left)} outside code")
    while True:
        ask = [a for a in left if a not in tried][:per_round]
        if not ask:
            break
        n += 1
        tried |= set(ask)
        got = json.loads(call(rpc, "r2000_batch_execute", {"calls": [
            {"name": "r2000_disassemble", "arguments": {"address": a}} for a in ask]}))
        for a, r in zip(ask, got if isinstance(got, list) else []):
            if r.get("status") == "success" and not (r.get("result") or {}).get("isError"):
                log_call(gdir, "r2000_disassemble", {"address": a}, log)
        left = outside(left, code_blocks(rpc))
        print(f"round {n}: seeded {len(ask)}, {len(left)} outside code")
    print(f"seeded {len(tried)} start(s) in {n} round(s); {len(left)} still outside code"
          + (": " + " ".join(f"${a:04X}" for a in left[:16]) + (" ..." if len(left) > 16 else "")
             + "\nthe disassembler would not walk from these; look for bytes the game rewrote after they ran"
             if left else ""))
    return len(left)


def main():
    argv = sys.argv[1:]
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__); return
    explicit, log = None, None
    while argv and argv[0] in ("--game", "--log"):
        if argv[0] == "--game":
            explicit, argv = argv[1], argv[2:]
        else:
            log, argv = argv[1], argv[2:]
    if argv[0] == "--replay":
        replay(argv[1]); return
    if argv[0] == "--seed":
        sys.exit(1 if seed(argv[1], explicit, log) else 0)
    if argv[0] == "--apply":
        batch = 200
        if "--batch" in argv:
            try:
                batch = int(argv[argv.index("--batch") + 1])
            except (IndexError, ValueError):
                batch = 0
            if batch < 1:
                sys.exit("--batch takes the number of calls to send at a time, 1 or more")
        sys.exit(1 if apply(argv[1], explicit, log, batch) else 0)
    rpc = make_client(game_dir(explicit))
    if argv[0] == "--list":
        for t in rpc("tools/list", {})["result"]["tools"]:
            print(f"{t['name']}: {t.get('description','')[:110]}")
        return
    name = argv[0]
    args = json.loads(argv[1]) if len(argv) > 1 else {}
    out = call(rpc, name, args)
    if not failed(out):
        log_call(game_dir(explicit), name, args, log)   # a failed call must not enter the replay log
    print(out)


if __name__ == "__main__":
    main()
