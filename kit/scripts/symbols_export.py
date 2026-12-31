#!/usr/bin/env python3
"""Write a game's symbols.json, the canonical, tool-independent symbol map.

Reads from the running disassembler (c64: regenerator2000 over MCP), or
from one of its own files: a .regen2000proj with --project, or a SkoolKit
control file with --ctl. Never includes the memory image.

Usage:
  symbols_export.py <game dir>                      from the live disassembler
  symbols_export.py <game dir> --project <file>     from a regenerator2000 project (c64)
  symbols_export.py <game dir> --ctl <file>         from a SkoolKit control file (spectrum)
  symbols_export.py <part dir> --from <part dir>    a part's share of the live session that was
                                                    started on another part's snapshot
  ... --force                                       write it even when it holds less than the
                                                    symbols.json it replaces (below)

An export that holds fewer user labels or comments than the symbols.json it
would replace, or fewer bytes tracked or explained by the ledger, is not
written: it says what would be lost. A session restarted on another snapshot
than the listing's rebuilds from the file and that snapshot, and where their
bytes differ it holds less than the file did (#562). A label renamed or a
comment reworded loses nothing; deleting work on purpose needs --force. The export lists each
comment whose words it changes, since a session seeded before symbols.json was corrected by hand
puts its older words back without losing a count.

A comment that names a routine or table by an automatic name the address
no longer has (s_10B4, renamed show_bonus since) is printed after the
export: the listing shows only the new name, so a reader cannot follow it.

A user label "start" at an address the machine names as its own (the C64's
and the C16's $0000, the processor's port) is written under that name, from
kit/<platform>/registers.py, and the export says so.

"not_symbols" in game.json (a part's part.json) lists the addresses where the disassembler makes a
symbol that is none, such as the placeholder operands an instruction holds until the game writes
over them: "not_symbols": ["$80C8", "$80D3"]. A session mints each one again whenever it reads
the code, so the export, and coverage.py --live, leave out the automatic symbol there; a label an
agent gave stays (#1383).

A file read with --ctl or --project that gives one label name to two
addresses is refused, naming the addresses: a link or a page that names a
routine by its label would reach one of the two, and nothing would say
which. The live regenerator2000 refuses such a label as it is set (#333);
a file has no such guard (#1069).

A program in BASIC is declared in game.json (a part's part.json) as
"basic": [["$0801", "$1A2F", "the loader"]], its first line to the two zero
bytes that end it, and the export types it "BASIC", which the disassembler
has no type for.

Coverage regions come from game.json. The platform rule is the same for
every game: "video" names the screen base (excluded: it is output) and the
character-set base (included: authored data the video chip reads through a
register, so nothing references it by address); the stack and I/O are
always excluded. "coverage" adds per-game exclusions and extra authored
blocks on top, and "include" gives back part of a default exclusion that
the game really uses (RAM under the I/O area, in a game that banks the I/O
out to run code or keep tables there). Addresses are hex strings like
"$0400".

A part of a game that is several loads (kit/scripts/parts.py) is exported
from its own folder, and takes only what lies at the addresses it owns: one
session on a snapshot that holds a level over its engine exports twice, the
engine's folder and the level's, and each gets its share. From a live session
it also leaves out the automatic symbols that only the code of a part beneath
refers to, at addresses that part wrote before this one's load replaced them:
the disassembler mints one wherever that code refers to its own bytes there,
and the part's own code may never use it.
"""
import importlib.util, json, os, re, sys

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PLATFORM_DEFAULTS = {
    "c64": {
        "cpu": "6502",             # the 6510: kit/cpu/ (opcodes.py, census.py, cpu6502.js)
        "exclude": [["$0100", "$01FF", "stack"], ["$D000", "$DFFF", "I/O and colour RAM"]],
        "extra": [],
        # the fixed edges of the memory map, where a data symbol's reach stops (kit/scripts/ledger.py):
        # zero page, the stack, the KERNAL's work area, the screen, BASIC's start, and the ROMs and I/O
        "edges": ["$0000", "$0100", "$0200", "$0400", "$0800", "$1000", "$4000", "$8000",
                  "$A000", "$C000", "$D000", "$E000"],
        "screen_size": 0x400,      # 1000 cells plus the sprite pointers
        "charset_size": 0x800,
        "snapshot_ext": "vsf",     # the hand-over default, work/entry.<ext> (listing.py)
        # for listing.py's check of data the ledger does not count: RAM that a default
        # exclusion covers but a game can still use, and the machine's own work area,
        # which is never reported as the game's data
        "hidden": [["$D000", "$DFFF", "the RAM under the I/O area",
                    "kit/skills/c64/c64-reference, \"RAM the CPU cannot see\""]],
        # where the chips' registers lie over RAM: an access to one mints an automatic symbol
        # in whatever RAM beneath the game counts, which kit/scripts/ledger.py passes over
        "chips_over": [["$D000", "$DFFF", "the VIC-II, the SID, colour RAM and the CIAs"]],
        "system": [["$0000", "$03FF", "zero page, stack and the KERNAL's work area"]],
        # where BASIC's program starts: check_listing.py asks that a BASIC line's link there be named
        "basic_start": "$0801",
    },
    "spectrum": {
        # The 48K machine's ROM owns $0000-$3FFF: the machine's own routines, never
        # the game's. The picture (the bitmap and the attributes) is added from
        # video.screen below, so it is not repeated here. The printer buffer and the
        # system variables above it ($5B00-$5CB5) are not excluded: a game that runs
        # with the ROM's interrupt off keeps its own data there.
        "cpu": "z80",
        "exclude": [["$0000", "$3FFF", "ROM"]],
        "extra": [],
        # RAM's start, the top of contended RAM, and the 128's paged bank
        # (kit/skills/spectrum/zx-spectrum-reference). Not the printer buffer or the system
        # variables: a game that runs its own interrupt keeps tables across them.
        "edges": ["$4000", "$8000", "$C000"],
        "screen_size": 0x1B00,     # $4000-$5AFF: the bitmap ($1800) and the attributes ($300)
        "charset_size": 0x300,     # the ROM font in $3D00-$3FFF
        "snapshot_ext": "sna",     # the hand-over default, work/entry.<ext> (listing.py)
        "hidden": [],              # I/O is port-mapped, so no address has two meanings
        "system": [["$0000", "$3FFF", "ROM and the machine's own routines"]],
    },
    "bbc": {
        # The Model B's paged ROM ($8000-$BFFF, BASIC or the language a loader picks) and
        # the MOS ($C000-$FFFF), with the I/O pages FRED, JIM and SHEILA ($FC00-$FEFF)
        # inside it. A game that loads into sideways RAM takes $8000-$BFFF back with
        # "include", or makes the bank a part (kit/skills/bbc/bbc-reference, "Memory map").
        "cpu": "6502",
        "exclude": [["$0100", "$01FF", "stack"], ["$8000", "$BFFF", "paged ROM"],
                    ["$C000", "$FFFF", "MOS ROM and I/O"]],
        "extra": [],
        # the stack, the MOS's pages, the language's workspace, the sound and buffer pages, the NMI
        # page, PAGE without and with the DFS, the paged ROM and the MOS (kit/skills/bbc/bbc-reference)
        "edges": ["$0100", "$0200", "$0300", "$0400", "$0800", "$0D00", "$0E00", "$1900",
                  "$8000", "$C000"],
        "screen_top": 0x7FFF,      # every mode's screen runs from its start to the top of RAM
        "charset_size": 0x300,     # 96 characters of 8 bytes, the size of the MOS's own font
        "snapshot_ext": "json.gz", # the kit's jsbeeb server saves gzipped JSON (kit/bbc/snapshot.py)
        "hidden": [],              # no RAM lies under the I/O pages or the MOS
        "system": [["$0000", "$03FF", "zero page, the stack, and the MOS's vectors and workspace"]],
        # addresses where only the chips answer, with no RAM beneath: an operand there always
        # means the register (listing.py, io_meaning)
        "io_only": [["$FC00", "$FEFF", "FRED, JIM and SHEILA"]],
    },
    "apple2": {
        # The enhanced IIe: no RAM lies beneath the soft switches ($C000-$C0FF) or the cards' ROM
        # ($C100-$CFFF). $D000-$FFFF is the Monitor's and Applesoft's ROM to most games and the
        # language card's RAM to a game that loads there. kit/apple2/snapshot.py reads the RAM, so
        # a game that keeps code or data there takes the range back with "include"; left out by
        # default, since the disassembler's flow tracer, following a call into the ROM, types the
        # RAM's unwritten bytes as code. The second 64K (aux memory) and the language card's other
        # bank are parts with "bank" in their part.json (kit/skills/apple2/apple2-reference,
        # "Memory map").
        "cpu": "65c02",
        "exclude": [["$0100", "$01FF", "stack"], ["$C000", "$CFFF", "I/O and the cards' ROM"],
                    ["$D000", "$FFFF", "the ROM, or the language card's RAM"]],
        "extra": [],
        # zero page, the stack, the input buffer, page 3, the two text pages, the two hi-res pages,
        # the I/O page and the language card's two areas (kit/skills/apple2/apple2-reference)
        "edges": ["$0000", "$0100", "$0200", "$0300", "$0400", "$0800", "$0C00", "$2000",
                  "$4000", "$6000", "$C000", "$D000", "$E000"],
        "screen_size": 0x400,      # a text page; a hi-res game lists its 8 KB pages under coverage.exclude
        "charset_size": 0x300,     # 96 characters of 8 bytes, a hi-res font's usual size
        "snapshot_ext": "json",    # the kit's Apple2TS server saves JSON (kit/apple2/snapshot.py)
        # the language card's RAM, which a game can use: the listing reports data there, and an
        # operand there means the ROM unless game.json's "io" rows say the code sees the RAM
        "hidden": [["$D000", "$FFFF", "the language card's RAM",
                    "kit/skills/apple2/apple2-reference, \"Memory map\""]],
        "system": [["$0000", "$03FF", "zero page, the stack, the input buffer and page 3's vectors"]],
        "io_only": [["$C000", "$CFFF", "the soft switches, the slots' I/O and the cards' ROM"]],
    },
    "c16": {
        # The Commodore 16 and the Plus/4, one platform (kit/skills/c16/c16-reference, "Memory
        # map"). A C16 has 16 KB of RAM, which shows four times over the 64 KB and which
        # kit/c16/snapshot.py reads once, at $0000-$3FFF, so a C16 game is counted there. A Plus/4
        # has 64 KB, with BASIC's and the KERNAL's ROMs over $8000-$FCFF and $FF40-$FFFF when they
        # are paged in and the I/O at $FD00-$FF3F always: a game written for 32 or 64 KB takes
        # back the RAM it uses above $3FFF with "include".
        "cpu": "6502",             # the 7501 or 8501, an NMOS 6502 with the 6510's port
        "exclude": [["$0100", "$01FF", "stack"], ["$4000", "$7FFF", "RAM a 16 KB C16 does not have"],
                    ["$8000", "$FFFF", "the ROMs and I/O"]],
        "extra": [],
        # zero page, the stack, the KERNAL's and BASIC's work area, the screen's attributes and its
        # characters, BASIC's start, the top of a C16's RAM, the ROMs, the I/O and the KERNAL's last page
        "edges": ["$0000", "$0100", "$0200", "$0800", "$0C00", "$1000", "$4000", "$8000",
                  "$C000", "$FD00", "$FF40"],
        "screen_size": 0x800,      # TED's screen: 1000 attribute bytes, then 1000 character codes, $400 apart
        "charset_size": 0x400,     # 128 characters, the KERNAL's mode; a game that turns on 256 lists the rest under coverage.extra
        "snapshot_ext": "p4emu",   # the kit's plus4emu server saves plus4emu's own file (kit/c16/snapshot.py)
        # the RAM under the ROMs, a 64 KB Plus/4's: the listing reports data there, and an operand
        # there means the ROM unless game.json's "io" rows say the code sees the RAM
        "hidden": [["$8000", "$FCFF", "the RAM under BASIC's and the KERNAL's ROMs",
                    "kit/skills/c16/c16-reference, \"Memory map\""],
                   ["$FF40", "$FFFF", "the RAM under the KERNAL's last page",
                    "kit/skills/c16/c16-reference, \"Memory map\""]],
        "system": [["$0000", "$07FF", "zero page, the stack, and the KERNAL's and BASIC's work area and vectors"]],
        "io_only": [["$FD00", "$FF3F", "the ACIA, the 6529s, the ROM banking port, the disk drive's port and TED"]],
        "basic_start": "$1001",    # check_listing.py, as the C64's
    },
    "nes": {
        # No system ROM: everything the CPU runs is the cartridge's, or the game's in RAM. Left out
        # are the stack, the three mirrors of the 2 KB of RAM, the PPU's registers and their
        # repeats, the APU's and the I/O's, and the expansion area no NROM board answers in
        # (kit/skills/nes/nes-reference, "Memory map"). An NROM-128 cartridge's 16 KB appears at
        # both $8000 and $C000, and the game.json "coverage" excludes the half its code does not
        # run in (kit/skills/nes/steps, "snapshot").
        "cpu": "6502",             # the 2A03's 6502, without decimal mode: kit/cpu/
        "exclude": [["$0100", "$01FF", "stack"], ["$0800", "$1FFF", "the RAM's mirrors"],
                    ["$2000", "$3FFF", "the PPU's registers and their repeats"],
                    ["$4000", "$401F", "the APU's and the I/O registers"],
                    ["$4020", "$5FFF", "the cartridge's expansion area"]],
        "extra": [],
        # zero page, the stack, the page most games copy to the sprite table, the end of RAM, the
        # registers, the cartridge's RAM, and each 16 KB of PRG ROM
        "edges": ["$0000", "$0100", "$0200", "$0300", "$0800", "$2000", "$4000", "$4020",
                  "$6000", "$8000", "$C000"],
        # The picture and the tiles are in the PPU's own memory, not the CPU's (kit/nes/snapshot.py,
        # ppu): "video" names nothing in this image, so neither size is used.
        "screen_size": 0,
        "charset_size": 0,
        "snapshot_ext": "json.gz", # the kit's jsnes server saves gzipped JSON (kit/nes/snapshot.py)
        "hidden": [],              # no RAM lies under the registers
        "system": [],              # no machine's own work area: zero page and RAM are all the game's
        # addresses where only the chips answer, with no RAM beneath: an operand there always
        # means the register (listing.py, io_meaning)
        "io_only": [["$2000", "$401F", "the PPU's, the APU's and the I/O registers"]],
    },
    "gnw": {
        # The Sharp SM5A of the early Game & Watch: the image is kit/gnw/snapshot.py's, the ROM in
        # the order the chip runs it at $0000-$073F and the data cells at $1000-$107F
        # (kit/skills/gnw/gnw-reference). Coverage is the ROM's 1,856 bytes: the rest holds nothing
        # of the game's program. A page never runs on into the next, so each starts a region.
        "cpu": "sm5a",
        "exclude": [["$0740", "$0FFF", "pages $1D-$1F, which repeat page $1C"],
                    ["$1000", "$107F", "the data memory, 4-bit cells the game reads and writes"],
                    ["$1080", "$FFFF", "outside the chip"]],
        "extra": [],
        "edges": ["$%04X" % (p << 6) for p in range(0x1D)] + ["$1000"],
        "screen_size": 0,          # the screen is fixed shapes, not memory
        "charset_size": 0,
        "snapshot_ext": "gnw.json.gz",
        "hidden": [],
        # nothing is ever loaded into the data memory: the program writes every cell as it runs
        "system": [["$1000", "$107F", "the data memory, which the program fills as it runs"]],
        "io_only": [],
    },
}


def load_by_path(path, name):
    # a platform module imports its own siblings (kit/c64/r2000.py imports ports.py); appended,
    # so kit/<platform>/tools.py cannot shadow kit/scripts/tools.py
    d = os.path.dirname(os.path.abspath(path))
    if d not in sys.path:
        sys.path.append(d)
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


def platform_fn(plat, fname, modules, needed=True):
    """The first function called fname in kit/<plat>/<module>.py, by presence; None, when it
    is not needed, from a platform that has none."""
    for m in modules:
        path = os.path.join(KIT, plat or "", m + ".py")
        if not os.path.exists(path):
            continue
        fn = getattr(load_by_path(path, f"{plat}_{m}"), fname, None)
        if fn:
            return fn
    if not needed:
        return None
    sys.exit(f"kit/{plat}/ has no module with {fname}() (looked for {', '.join(modules)}.py); "
             f"see kit/PLATFORMS.md")


def read_live(plat, gdir=None):
    """(blocks, symbols, comments) from a live disassembler, per platform. gdir is the game
    or part being read: a client that keeps one disassembler per part finds its own by it."""
    return platform_fn(plat, "read_live", ("r2000", "skoolkit"))(gdir)


def cross_references(plat, addresses, gdir=None):
    """{address: [the addresses that refer to it]} from a live disassembler, or None from a
    platform whose client cannot say."""
    fn = platform_fn(plat, "cross_references", ("r2000", "skoolkit"), needed=False)
    return fn(addresses, gdir) if fn else None


def basic_blocks(blocks, game):
    """The blocks with each range "basic" declares ([first, last, why], in game.json or a part's
    part.json) typed as one BASIC program: a disassembler with no BASIC type of its own holds it
    as bytes, and the listing reads it a line at a time (kit/<platform>/basic.py)."""
    for lo, hi, *_ in game.get("basic") or []:
        lo, hi = hexint(lo), hexint(hi)
        out = []
        for b in blocks:
            if b["end"] < lo or b["start"] > hi:
                out.append(b); continue
            if b["start"] < lo:
                out.append(dict(b, end=lo - 1))
            if b["end"] > hi:
                out.append(dict(b, start=hi + 1))
        blocks = out + [{"start": lo, "end": hi, "type": "BASIC"}]
    return blocks


def drop_named(syms, game):
    """(symbols, how many it left out): the symbols without the automatic ones at the addresses
    "not_symbols" lists, in game.json or a part's part.json."""
    never = {hexint(a) for a in game.get("not_symbols") or []}
    kept = [s for s in syms if s.get("kind") != "auto" or s["address"] not in never]
    return kept, len(syms) - len(kept)


def drop_strays(plat, session, syms, game):
    """(symbols, how many it left out): a live session's symbols without the automatic ones that
    only the code of a part beneath refers to, where this part's load replaced its bytes
    (parts.py, strays). coverage.py --live leaves out the same, so its figure is the export's."""
    from parts import owned, strays
    away, over = game.get("elsewhere") or [], game.get("replaces") or []
    ask = [s["address"] for s in syms if s.get("kind") == "auto" and owned(s["address"], away)
           and not owned(s["address"], over)]
    gone = strays(syms, away, over, (cross_references(plat, ask, session) if ask else None) or {})
    return [s for s in syms if not (s.get("kind") == "auto" and s["address"] in gone)], len(gone)


def read_file(plat, path, kind="project"):
    """(blocks, symbols, comments) from a disassembler's project or control file.

    `kind` selects the reader: "project" for the disassembler's own project file,
    "ctl" for a SkoolKit control file. A platform without that reader says so
    rather than parsing the wrong format as the right one."""
    return platform_fn(plat, "read_file", ("skoolkit",) if kind == "ctl" else ("project",))(path)


def names_twice(syms):
    """{name: [addresses]} for each label name given to more than one address."""
    at = {}
    for s in syms:
        if s.get("name"):
            at.setdefault(s["name"], set()).add(s["address"])
    return {n: sorted(a) for n, a in sorted(at.items()) if len(a) > 1}


def losses(path, out, reg):
    """What writing out over the symbols.json at path would lose, as lines to print, or []: fewer
    user labels or comments, or fewer bytes the ledger tracks or explains, both counted in reg."""
    if not os.path.isfile(path):
        return []
    try:
        B = json.load(open(path))
        old = (B["blocks"], B["symbols"], B["comments"])
    except (ValueError, KeyError):
        return []
    from ledger import compute

    def figures(blocks, syms, comments):
        state = compute(blocks, syms, comments, reg)["state"]
        return {"user labels": sum(1 for x in syms if x.get("kind") == "user"), "comments": len(comments),
                "bytes tracked": sum(1 for v in state if v), "bytes explained": sum(1 for v in state if v == 2)}
    was, now = figures(*old), figures(out["blocks"], out["symbols"], out["comments"])
    down = [k for k in was if now[k] < was[k]]
    if not down:
        return []
    users = {x["address"] for x in out["symbols"] if x.get("kind") == "user"}
    said = {(x["address"], x["type"]) for x in out["comments"]}
    gone = [f"${x['address']:04X}  {x['name']}" for x in old[1] if x.get("kind") == "user" and x["address"] not in users]
    gone += [f"${x['address']:04X}  {x['type']} comment: {x['text'][:60]}" for x in old[2]
             if (x["address"], x["type"]) not in said]
    return ([", ".join(f"{k} {was[k]} in the file, {now[k]} in this export" for k in down)]
            + [f"  {x}" for x in gone[:8]] + ([f"  and {len(gone) - 8} more"] if len(gone) > 8 else []))


def reworded(path, out):
    """The comments whose words this export changes in the symbols.json at path, as (address, type,
    the file's text, the export's text). A comment changed in the session belongs in the list; one
    nobody changed there is the session's older text put back over an edit made to the file after
    the session was seeded (a correction written straight into symbols.json), which the counts in
    losses() cannot see."""
    if not os.path.isfile(path):
        return []
    try:
        old = {(x["address"], x["type"]): x["text"] for x in json.load(open(path))["comments"]}
    except (ValueError, KeyError):
        return []
    return [(x["address"], x["type"], old[(x["address"], x["type"])], x["text"]) for x in out["comments"]
            if (x["address"], x["type"]) in old and old[(x["address"], x["type"])] != x["text"]]


def old_names(syms, comments):
    """[(old, new, comment address)]: an automatic name in a comment's text, such as s_10B4, where the
    export names that address otherwise, such as show_bonus. A reader finds no label by the old name."""
    names, now = {s["name"] for s in syms}, {}
    for s in syms:
        now.setdefault(s["address"], s["name"])
    return [(old, now[int(a, 16)], c["address"]) for c in comments
            for old, a in re.findall(r"\b([a-z]{1,4}_([0-9A-F]{4}))\b", c["text"])
            if old not in names and int(a, 16) in now]


def port_names(plat, syms):
    """[(address, new name)]: a user label "start" at an address the platform names as its own
    (kit/<platform>/registers.py, CENSUS_OTHER, such as the C64's $0000), renamed in syms. A
    project made from a snapshot begins at $0000, and that first address has come back as a user
    label "start", so a write to the processor's port read `sta start` (#643)."""
    path = os.path.join(KIT, plat or "", "registers.py")
    own = getattr(load_by_path(path, f"{plat}_registers"), "CENSUS_OTHER", {}) if os.path.exists(path) else {}
    done = []
    for s in syms:
        if s.get("kind") == "user" and s["name"] == "start" and s["address"] in own:
            s["name"] = own[s["address"]]
            done.append((s["address"], s["name"]))
    return done


def platform_of(game):
    """game.json's platform, which every game must name (kit/PLATFORMS.md)."""
    plat = game.get("platform")
    if not plat:
        sys.exit(f"{game.get('slug') or game.get('title') or 'game.json'} names no platform; "
                 "every game must (kit/PLATFORMS.md)")
    return plat


def machine_of(game):
    """What reads the image's bytes: the platform's own kit, or for a virtual address space the
    kit its part.json names (a story's, kit/zmachine), whose cpu.py and snapshot.py take the
    platform's place in listing.py and whose image has no platform's regions."""
    return (game.get("part") or {}).get("machine") or platform_of(game)


def size_of(game):
    """The bytes the image holds: 64 KB for a machine's memory, a virtual address space's own size."""
    return (game.get("part") or {}).get("size") or 0x10000


def hexint(s):
    return int(s[1:], 16) if isinstance(s, str) and s.startswith("$") else int(s)


def regions(game):
    plat = machine_of(game)
    d = PLATFORM_DEFAULTS.get(plat, {"exclude": [], "extra": []})
    exclude = [[hexint(a), hexint(b), n] for a, b, n in d["exclude"]]
    extra = [[hexint(a), hexint(b), n] for a, b, n in d["extra"]]
    video = game.get("video") or {}
    # a machine whose picture is not in the CPU's image (the NES's, in the PPU's own memory) gives
    # both sizes as 0, and "video" then names nothing here
    if video.get("screen") and ("screen_top" in d or d.get("screen_size", 0x400)):
        # a machine whose screen always ends at the top of RAM (the BBC's) gives that address
        # instead of a size: the start alone then says how much the screen takes
        a = hexint(video["screen"])
        exclude.append([a, d["screen_top"] if "screen_top" in d else a + d.get("screen_size", 0x400) - 1, "screen RAM"])
    if video.get("charset") and d.get("charset_size", 0x800):
        a = hexint(video["charset"]); extra.append([a, a + d.get("charset_size", 0x800) - 1, "character set"])
    cov = game.get("coverage", {})
    exclude += [[hexint(a), hexint(b), n] for a, b, n in cov.get("exclude", [])]
    extra += [[hexint(a), hexint(b), n] for a, b, n in cov.get("extra", [])]
    # "include" carves ranges the game really uses back out of the exclusions, such as
    # the RAM under the C64's I/O area in a game that banks the I/O out to run code there
    for a, b in [(hexint(a), hexint(b)) for a, b, _ in cov.get("include", [])]:
        carved = []
        for lo, hi, n in exclude:
            if hi < a or lo > b:
                carved.append([lo, hi, n]); continue
            if lo < a: carved.append([lo, a - 1, n])
            if hi > b: carved.append([b + 1, hi, n])
        exclude = carved
    out = {"exclude": exclude, "extra": extra, "edges": [hexint(e) for e in d.get("edges", [])]}
    # the RAM beneath the chips' registers ("chips_over") that the game counts after all: an
    # access to a register there mints an automatic symbol in the game's data, which the ledger
    # and the listing pass over (kit/scripts/ledger.py, #869)
    beneath = []
    for lo, hi in [(hexint(r[0]), hexint(r[1])) for r in d.get("chips_over", [])]:
        a = lo
        for xlo, xhi, _ in sorted(exclude):
            if xhi < a or xlo > hi:
                continue
            if xlo > a:
                beneath.append([a, xlo - 1])
            a = max(a, xhi + 1)
        if a <= hi:
            beneath.append([a, hi])
    if beneath:
        out["beneath"] = beneath
    if size_of(game) != 0x10000:
        out["size"] = size_of(game)
    # a part of a game that is several loads: the addresses another part owns are not this
    # one's to count, whatever "include" says (kit/scripts/parts.py, load_game)
    if game.get("elsewhere"):
        out["elsewhere"] = [[lo, hi, n] for lo, hi, n in game["elsewhere"]]
        out["exclude"] = exclude + out["elsewhere"]
    return out


def from_hint(gdir, argv):
    """What to say when a part's export holds less than its file, or nothing: its annotations
    may be in the session another part started, which --from reads. "" for a game that is one
    load, for an export that was not read from a live session, and when --from was given."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from parts import home
    if home(gdir)[1] is None or any(k in argv for k in ("--from", "--project", "--ctl")):
        return ""
    return ("This folder is a part's. If the part was annotated in the session another part started (one "
            "disassembler holding both), its own session is empty: export it with --from <that part's "
            "folder> (#842).")


def main():
    argv = sys.argv[1:]
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__); return
    gdir = argv[0]
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from parts import load_game, parts, clip, home, carried
    if parts(gdir):
        sys.exit(f"{gdir} is a game of several parts: export one, {os.path.join(gdir, 'parts', '<id>')}")
    game = load_game(gdir)
    plat = platform_of(game)
    key = next((k for k in ("--project", "--ctl") if k in argv), None)
    if key:
        src = argv[argv.index(key) + 1]
        blocks, syms, comments = read_file(plat, src, "ctl" if key == "--ctl" else "project")
        source = "regen2000proj" if key == "--project" else "control file"
        twice = names_twice(syms)
        if twice:
            sys.exit(f"{src}: nothing written. {len(twice)} label name(s) stand at more than one address, so a "
                     "link or a page that names one reaches only one of them. Give each address its own name:\n  "
                     + "\n  ".join(f"{n}  " + "  ".join(f"${a:04X}" for a in at) for n, at in twice.items()))
    else:
        session = argv[argv.index("--from") + 1] if "--from" in argv else gdir
        blocks, syms, comments = read_live(plat, session)
        source = "regenerator2000 live" if plat == "c64" else "live"
    blocks = basic_blocks(blocks, game)
    syms, false = drop_named(syms, game)
    ported = port_names(plat, syms)
    reg, left, stray = regions(game), [], 0
    if reg.get("elsewhere"):
        blocks, syms, comments, left = clip(blocks, syms, comments, reg["elsewhere"], game.get("names") or [])
        if game.get("names"):
            top, pid = home(gdir)
            P = parts(top)
            syms, comments, dropped = carried(P, next(p for p in P if p["id"] == pid), syms, comments, game["names"])
            if dropped:
                print(f"left out {len(dropped)} label(s) and comment(s) in this part's names rows (part.json \"names\") "
                      "that a part beneath has there word for word: the session was seeded with them before the rows "
                      "were set. Name the part's own variables in its own words:\n  "
                      + "\n  ".join(f"${x['address']:04X}  {x.get('name') or x['text'][:60]}" for x in dropped[:12])
                      + (f"\n  and {len(dropped) - 12} more" if len(dropped) > 12 else ""))
        if not key:     # only a live session says what refers to what
            syms, stray = drop_strays(plat, session, syms, game)
    syms.sort(key=lambda s: s["address"])
    comments.sort(key=lambda c: (c["address"], c["type"]))
    out = {"schema": 1, "platform": game.get("platform"), "game": game.get("slug")}
    if game.get("part"):
        out["part"] = game["part"]["id"]
    out.update({
        "build": game.get("build"),
        "source": source,
        "regions": reg,
        "blocks": sorted(blocks, key=lambda b: b["start"]),
        "symbols": syms,
        "comments": comments,
    })
    path = os.path.join(gdir, "symbols.json")
    lost = losses(path, out, reg)
    changed = reworded(path, out)
    if lost and "--force" not in argv:
        sys.exit(f"{path} not written: this export holds less than the file it would replace.\n  " + "\n".join(lost)
                 + "\nThe session holds older or other work than the file: most often it was started on another "
                 "snapshot than the listing's, and rebuilt from the file and that snapshot, which differ where "
                 "their bytes do. Start it again on the listing's snapshot, or seed it with symbols_import.py. If "
                 "the loss is meant (labels or comments deleted, a table typed again), add --force."
                 + ("\n" + from_hint(gdir, argv) if from_hint(gdir, argv) else ""))
    with open(path, "w") as f:
        json.dump(out, f, indent=1)
    users = sum(1 for s in syms if s['kind'] == 'user')
    print(f"wrote {path}: {len(blocks)} blocks, {len(syms)} symbols ({users} user), {len(comments)} comments")
    if changed:
        print(f"{len(changed)} comment(s) now read differently from the file this replaced:")
        for a, kind, was, now in changed[:8]:
            print(f"  ${a:04X} {kind}: was \"{was[:70]}\"\n{' ' * (8 + len(kind))}now \"{now[:70]}\"")
        if len(changed) > 8:
            print(f"  and {len(changed) - 8} more")
        print("Each one you changed in the session is meant. One you did not is the session's older text written "
              "over a correction made to symbols.json since the session was seeded: restore the file (git checkout "
              "-- symbols.json), seed the session with symbols_import.py, and export again.")
    if not users and not comments and from_hint(gdir, argv):
        print("no user label and no comment in it. " + from_hint(gdir, argv))
    for a, name in ported:
        print(f"renamed the user label start at ${a:04X} {name}, the name kit/{plat}/registers.py gives the "
              "machine's own byte there; rename it in the session too")
    if false:
        print(f"left out {false} automatic symbol(s) at addresses that \"not_symbols\" lists")
    if stray:
        print(f"left out {stray} automatic symbol(s) that only the code of a part beneath refers to, at addresses "
              "this part's load replaced: the session minted them tracing that code")
    if lost:
        print("written with --force, holding less than the file it replaced:\n  " + "\n".join(lost))
    renamed = old_names(syms, comments)
    if renamed:
        print(f"{len(renamed)} comment(s) name a label by an automatic name it no longer has; write the new name in:")
        for old, new, at in renamed[:8]:
            print(f"  ${at:04X}  {old} is now {new}")
        if len(renamed) > 8:
            print(f"  and {len(renamed) - 8} more")
    if left:
        # what the session holds at addresses another part owns: kept only if that part has it too
        top = home(gdir)[0]
        have, names, said = set(), {}, set()
        for p in parts(top):
            f = os.path.join(p["dir"], "symbols.json")
            if p["id"] != game["part"]["id"] and os.path.isfile(f):
                S = json.load(open(f))
                have |= {(x["address"], x["name"]) for x in S["symbols"]}
                have |= {(x["address"], x["type"], x["text"]) for x in S["comments"]}
                for x in S["symbols"]:
                    if x.get("kind") == "user":
                        names.setdefault(x["address"], x["name"])
                said |= {(x["address"], x["type"]) for x in S["comments"]}
        lost = [x for x in left if ((x["address"], x["name"]) if "name" in x else
                                    (x["address"], x["type"], x["text"])) not in have]

        def theirs(x):
            """What another part's symbols.json holds where x is: a name or comment of its own, or None."""
            if "name" in x:
                return names.get(x["address"])
            return f"a {x['type']} comment of its own" if (x["address"], x["type"]) in said else None
        if lost:
            fresh = [x for x in lost if theirs(x) is None]
            stale = [x for x in lost if theirs(x) is not None]
            print(f"\n{len(lost)} label(s) and comment(s) of yours are at addresses this part does not own and are in "
                  "no other part's symbols.json:")
            for x in (fresh + stale)[:8]:
                print(f"  ${x['address']:04X}  {x.get('name') or x['text'][:60]}"
                      + (f"  (the part that owns it has {theirs(x)})" if theirs(x) else ""))
            if len(lost) > 8:
                print(f"  and {len(lost) - 8} more")
            if stale:
                print(f"{len(stale)} of them are where the part that owns the address has a name or comment of its own. "
                      "Where that part's changed after this session was seeded with it, yours is the old one and "
                      "nothing is lost: symbols_import.py seeds a session with the current ones.")
            if fresh:
                print(f"{'The other ' + str(len(fresh)) if stale else 'They'} are lost when the project is next rebuilt, "
                      "unless you export the part that owns them from this session too (its folder in place of this one).")


if __name__ == "__main__":
    main()
