#!/usr/bin/env python3
"""The Commodore 64 launcher: start, check and stop the emulator and the disassembler, all inside this repository.

Reached through `python3 kit/scripts/tools.py`, which picks the platform; do not run this file directly.

Everything the kit installs lives under tools/ (gitignored):
  tools/vice-mcp/    the emulator build, unpacked from the upstream release (`tools.py get-vice`),
                     or a link to a build (`get-vice build`, or `use-vice <dir>` for one of your own)
  tools/src/         vice-mcp source and its build, when built here
  tools/vice-home/   the emulator's config, log and snapshots (XDG paths pointed here)
  tools/r2000-home/  the disassembler's settings, where it follows the XDG paths (Linux)
  tools/cargo/bin/   the disassembler, from `cargo install --locked --root tools/cargo regenerator2000 --version 0.9.20`
  tools/logs/        terminal logs of both
Deleting the repository removes all of it. See kit/c64/INSTALL.md, "Uninstall".

Usage:
  tools.py status
  tools.py vice [x64sc]            start the emulator with its MCP server on 127.0.0.1:6510
                                   (or $KIT_VICE_PORT, when something else holds 6510)
                                   and VICE's monitor on the port above it (#236)
  tools.py r2000 <file>            start the disassembler's MCP server on :3000 on a .vsf/.prg/project
                                   (or $KIT_R2000_PORT, when something else holds 3000: a .vsf or a
                                   project then, served through kit/c64/stdio_bridge.py).
                                   A file in the folder of one part of a game (kit/scripts/parts.py)
                                   gets a port of that part's own, the first free from 3000, kept in
                                   the part's work/r2000-port: each part can have one running, and
                                   every script given the part's folder reaches the right one.
                                   A .vsf in a game's or part's folder that has exported annotations
                                   starts as the project symbols_import.py builds from them, in its
                                   work/, so a restarted session holds the work of the last export.
                                   So does a cartridge bank's work/bank.crt, always (kit/c64/crt.py),
                                   and another machine's snapshot in its game's folder, always, as
                                   that machine's kit/<platform>/project.py builds it (the BBC's)
  tools.py stop [vice|r2000|all] [--force]
                                   the disassembler stays up while an annotation log written since
                                   it started is newer than the game's symbols.json: export first,
                                   or --force
  tools.py stop r2000 <folder> [--force]
                                   only the disassembler started on a file in that game's or part's
                                   folder; the others of this clone keep running
  tools.py get-vice [download|build]   the newest vice-mcp for this machine; plain, it only says what that is (kit/c64/get_vice.py)
  tools.py use-vice <dir>          use a vice-mcp build of your own: link tools/vice-mcp to it
  tools.py use-vice release        go back to the release (kept at tools/vice-mcp-release)
  tools.py check-emulator          test the emulator against kit/EMULATOR.md (kit/c64/check_emulator.py)
  tools.py build-vice <src dir>    build a vice-mcp source tree into <src dir>/install and use it (kit/c64/build_vice.py)
  tools.py ghidra-fixture <installation>  regenerate the synthetic Ghidra importer fixture
  tools.py snapshots               where emulator snapshots are, and what is there
  tools.py verify-footprint        prove the tools write nothing outside this repository

verify-footprint is how the clean-footprint principle (AGENTS.md, kit/INSTALL.md) is
checked on any operating system: it starts the emulator, makes it write a snapshot,
stops it, and then lists every file outside the repository that changed meanwhile and
looks like it belongs to one of the tools. An empty list is the pass.
"""
import glob, os, re, shlex, shutil, subprocess, sys, time
from pathlib import Path

# What this launcher serves, read by the dispatcher (kit/scripts/tools.py) when several
# platforms have a launcher. Keep in step with main() below.
COMMANDS = ("status", "vice", "r2000", "stop", "verify-footprint", "use-vice", "check-emulator",
            "get-vice", "build-vice", "snapshots", "ghidra-fixture")
TOOL_NAMES = ("vice", "r2000")   # what `stop` takes

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOOLS = os.path.join(ROOT, "tools")
VICE_DIR = os.path.join(TOOLS, "vice-mcp")
VICE_RELEASE = os.path.join(TOOLS, "vice-mcp-release")
VICE_HOME = os.path.join(TOOLS, "vice-home")
LOGS = os.path.join(TOOLS, "logs")
SNAPSHOTS = os.path.join(VICE_HOME, "config", "vice", "mcp_snapshots")
# Clients and launcher resolve environment overrides, saved ports and legacy settings together.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ports import resolve_ports
PORT_FILE = os.path.join(TOOLS, "vice-port")
R2000_PORT_FILE = os.path.join(TOOLS, "r2000-port")
BRIDGE = os.path.join(ROOT, "kit", "c64", "stdio_bridge.py")


def vice_port():
    return resolve_ports(Path(PORT_FILE).parent)["vice"]


def r2000_port():
    return resolve_ports(Path(R2000_PORT_FILE).parent)["r2000"]


VICE_PORT, R2000_PORT = vice_port(), r2000_port()
# VICE's own remote monitor (#236: the memmap is the executed-address record).
# One above the MCP port, so KIT_VICE_PORT moves it too; VICE refuses to start
# when something else holds it, and vice() below says so plainly.
MONITOR_PORT = VICE_PORT + 1
if MONITOR_PORT > 65535:
    sys.exit("KIT_VICE_PORT is 65535: the monitor needs the next port, pick a lower one")
RELEASE_NOTE = ".kit-release"    # written by get-vice into a downloaded release: "<tag> <asset>"

sys.path.append(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
from launcher import (up, start, foreign_detail, missing_libraries, kill_matching,   # noqa: E402
                      elapsed, footprint_signatures, written_outside, judge_footprint, port_owner, foreign)
import launcher  # noqa: E402


def say_missing(libs):
    return launcher.say_missing(libs, "kit/c64/INSTALL.md, 'The release zip'")


def vice_environment(base=None):
    """Add this clone's optional VICE compatibility libraries to its child process only."""
    env = dict(os.environ if base is None else base)
    if sys.platform.startswith("linux"):
        libdir = os.path.join(TOOLS, "vice-libs", "usr", "lib", "x86_64-linux-gnu")
        if os.path.isdir(libdir):
            env["LD_LIBRARY_PATH"] = os.pathsep.join(
                p for p in (libdir, env.get("LD_LIBRARY_PATH", "")) if p)
    return env


def virtual_display(cmd, env):
    """The GUI build needs an X display. A Linux server or container has none; give it a virtual one.

    xvfb-run starts Xvfb on a free display number, runs the emulator on it and stops it when the
    emulator exits. Nothing is drawn anywhere, and screenshots still work: VICE renders them itself."""
    if not sys.platform.startswith("linux") or env.get("DISPLAY") or env.get("WAYLAND_DISPLAY"):
        return cmd
    if not shutil.which("xvfb-run"):
        sys.exit("no display and no xvfb-run: install Xvfb (Debian/Ubuntu: xvfb), or run with a desktop session")
    env["NO_AT_BRIDGE"] = "1"      # no accessibility bus in a container; GTK waits for it otherwise
    return ["xvfb-run", "-a", "-s", "-screen 0 1280x1024x24"] + cmd


def vice_command(exe, env=None):
    """The emulator with its MCP server, its monitor (#236), RAM that powers on the same every time,
    and, where the computer's own sound output is missing or stalls it, its sound written to
    nowhere (quiet() and SOUND, below).

    VICE fills RAM at power-on with a pattern of $00 and $FF runs and then flips random bits in it
    (its RAMInitRandomChance), so two cold boots of one disk differ wherever nothing has written yet,
    a few hundred bits over the whole RAM. At 0 the pattern is exact on every boot and hard reset, and
    two captures of a game differ only where it did something."""
    return [exe, "-mcpserver", "-mcpserverport", str(VICE_PORT),
            "-remotemonitor", "-remotemonitoraddress", f"127.0.0.1:{MONITOR_PORT}",
            "-raminitrandomchance", "0"] + (SOUND if quiet(os.environ if env is None else env) else [])


# Sound stays on everywhere. With it off the SID's reads are not the chip's ($D41B and $D41C read
# the low byte of the cycle counter, the write-only registers 0; VICE's sid.c), and a snapshot saved
# that way does not start the SID when loaded with sound on. VICE's `dummy` device is no better:
# nothing drains its buffer, so the SID is not clocked (sid_bus.clocked() fails on it). On a
# desktop the sound goes to the computer's speakers, so a contributor hears the game. Where there
# is no display there is usually no sound device either, and VICE would turn its sound off; under
# WSL, WSLg's PulseAudio stalled the emulator (#634). There the `fs` device writes it to /dev/null,
# which clocks the chip and is heard by nobody (kit/c64/sid_bus.py, #194).
SOUND = ["-sound", "-sounddev", "fs", "-soundarg", os.devnull]


def quiet(env):
    """True where the emulator's sound goes to /dev/null: Linux with no display, and WSL."""
    if not sys.platform.startswith("linux"):
        return False
    if not (env.get("DISPLAY") or env.get("WAYLAND_DISPLAY")):
        return True
    return bool(env.get("WSL_DISTRO_NAME")) or "microsoft" in os.uname().release.lower()


def monitor_holds(owner, port):
    """True when the emulator with command line `owner`, which listens on `port`, has its monitor there
    and not its MCP server. Every emulator the kit starts has both, on two ports, so the MCP server's
    own port is what tells them apart."""
    words = (owner or "").split()
    return "x64sc" in (owner or "") and "-remotemonitoraddress" in words \
        and ("-mcpserverport", str(port)) not in zip(words, words[1:])


def vice(machine="x64sc"):
    exe = os.path.join(VICE_DIR, "bin", machine)
    if not os.path.exists(exe):
        sys.exit(f"no emulator at {os.path.relpath(exe, ROOT)}; see kit/c64/INSTALL.md, 'Get the emulator'")
    env = vice_environment()
    libs = missing_libraries(exe, env)
    if libs:
        sys.exit(say_missing(libs))
    detail = foreign_detail(VICE_PORT)
    if detail:
        # the MCP server and this clone's scripts would drive that machine, and its snapshots land in its own clone
        sys.exit(f"an emulator started from another folder already answers on :{VICE_PORT}:\n{detail}\n"
                 "stop it there (its own `tools.py stop vice`) before starting this clone's")
    detail = foreign_detail(MONITOR_PORT)
    if detail:
        sys.exit(f"something from another folder already listens on :{MONITOR_PORT} (the monitor port):\n{detail}\n"
                 "stop it before starting this clone's emulator")
    owner = port_owner(VICE_PORT)
    if monitor_holds(owner, VICE_PORT):
        # `start` would see the port answering and stop, leaving no usable emulator.
        sys.exit(f":{VICE_PORT} is a VICE monitor, not an MCP server:\n  {owner}\n"
                 f"pick a KIT_VICE_PORT other than {VICE_PORT} (the monitor takes the port above it)")
    os.makedirs(TOOLS, exist_ok=True)
    with open(PORT_FILE, "w") as f:
        f.write(str(VICE_PORT))
    for var, sub in (("XDG_CONFIG_HOME", "config"), ("XDG_STATE_HOME", "state"),
                     ("XDG_CACHE_HOME", "cache"), ("XDG_DATA_HOME", "data")):
        env[var] = os.path.join(VICE_HOME, sub); os.makedirs(env[var], exist_ok=True)
    # The Linux release is built for /usr/local and looks for its ROMs, keymaps and fonts there, not
    # beside the binary, so unpacked in tools/ it stops with "Couldn't load kernal ROM". VICE searches
    # $XDG_DATA_HOME/vice before its built-in folder: point that at the build's own share/vice.
    # Harmless for a build that already finds its data (the same files, found first).
    data, share = os.path.join(env["XDG_DATA_HOME"], "vice"), os.path.join(VICE_DIR, "share", "vice")
    if os.path.isdir(share) and not os.path.lexists(data):
        os.symlink(os.path.relpath(share, env["XDG_DATA_HOME"]), data)
    start(virtual_display(vice_command(exe, env), env), os.path.join(LOGS, "vice.log"), env=env, cwd=VICE_DIR,
          port=VICE_PORT, name="emulator")
    if not mcp_answers(VICE_PORT):
        print(f"but its MCP server did not answer a first call within 10 s: the port is open and the emulated machine is not\n"
              f"running, so every call (check-emulator too) will wait. Seen on macOS when the default sound output never\n"
              f"answered; kit/c64/INSTALL.md, 'The emulator is up and answers nothing', has the test and the cure.")


def mcp_answers(port, timeout=10):
    """Does the emulator's MCP server answer a call? The server takes the connection as soon as the
    process is up, but it answers only from the emulated machine's own thread, so an emulator whose
    machine never started (its CPU thread waiting on the host's sound device, say) has an open port,
    reads as up, and answers nothing. One `initialize`, with a short timeout, tells the two apart."""
    import json, urllib.request
    req = urllib.request.Request(f"http://127.0.0.1:{port}/mcp", headers={"Content-Type": "application/json",
                                 "Accept": "application/json, text/event-stream"},
                                 data=json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
                                     "protocolVersion": "2024-11-05", "capabilities": {},
                                     "clientInfo": {"name": "kit", "version": "0"}}}).encode())
    try:
        urllib.request.urlopen(req, timeout=timeout).read()
        return True
    except Exception:
        return False


def r2000_exe():
    """The disassembler: tools/cargo/bin first, then one on the path; None when there is neither."""
    local = os.path.join(TOOLS, "cargo", "bin", "regenerator2000")
    return local if os.path.exists(local) else shutil.which("regenerator2000")


def part_dir(path):
    """The folder of the part of a game that a file lies in (kit/scripts/parts.py: the folder
    with a part.json), or None."""
    d = os.path.abspath(path) if path else ""
    while d and d != os.path.dirname(d):
        if os.path.isfile(os.path.join(d, "part.json")):
            return d
        d = os.path.dirname(d)
    return None


def part_port(part):
    """The port for a part's own disassembler: the one it had last time (its work/r2000-port)
    while that is free or still its own, else the first free from 3000 up. So each part of a
    game can have a disassembler running, and none takes another's."""
    try:
        with open(os.path.join(part, "work", "r2000-port")) as f:
            last = int(f.read())
    except (OSError, ValueError):
        last = None
    if last and (not up(last) or any(port == last and part_dir(f) == part for port, f, _ in r2000_instances())):
        return last
    for port in range(3000, 3100):
        if not up(port):
            return port
    sys.exit("no free port from 3000 to 3099 for a disassembler: `tools.py stop r2000` stops this clone's")


def forget_port(port):
    """No part keeps a port its disassembler no longer holds: a script given that part's folder would
    read, and export, the session of whichever part started on the port next."""
    for f in glob.glob(os.path.join(ROOT, "games", "*", "*", "parts", "*", "work", "r2000-port")):
        try:
            with open(f) as h:
                if int(h.read()) == port:
                    os.remove(f)
        except (OSError, ValueError):
            pass


def game_folder(path):
    """The folder of the game, or of the part of one, that a file lies in: the nearest above it
    with a game.json or a part.json. None for a file in no game's folder."""
    d = os.path.dirname(os.path.abspath(path))
    while d != os.path.dirname(d):
        if any(os.path.isfile(os.path.join(d, f)) for f in ("game.json", "part.json")):
            return d
        d = os.path.dirname(d)
    return None


def seeded(path):
    """The file to start the disassembler on, and the game folder it belongs to (#273).

    A snapshot in a game's or a part's folder that has annotations exported starts as the project
    symbols_import.py builds from them and that snapshot, so a session restarted after a crash or a
    stop comes back with the work of the last export, not with none. Built at every start, it can
    never hold older work than symbols.json. A cartridge bank's work/bank.crt always starts that
    way, since the disassembler cannot open a .crt. Anything else starts as it is: a project, a .prg, a
    snapshot outside the games, the first session of a game, the top of a game of several parts.

    A snapshot of another machine's game (game.json's platform, the BBC Micro's) always starts as
    the project that machine's own writer builds, kit/<platform>/project.py, which names the machine
    to the disassembler: it cannot open that machine's snapshots itself."""
    other = other_machine(path)
    if other:
        return other
    crt = path.lower().endswith(".crt")
    gdir = game_folder(path) if path.lower().endswith(".vsf") or crt else None
    if not gdir:
        if crt:
            sys.exit(f"{path}: the disassembler starts on one bank of a cartridge, its part's work/bank.crt "
                     "(kit/c64/crt.py parts)")
        return path, gdir
    from parts import parts, seed
    if parts(gdir):
        if crt:
            sys.exit(f"{path}: start the disassembler on one bank, its part's work/bank.crt (kit/c64/crt.py parts)")
        return path, gdir      # each part is started from a snapshot in its own folder
    _, sym = seed(gdir)
    if not crt and not (sym["blocks"] or sym["symbols"] or sym["comments"]):   # the disassembler cannot open a .crt
        return path, gdir
    from project import write
    out = write(gdir, path)
    print(f"starting on {os.path.relpath(out, ROOT)}: the annotations of the last export over "
          f"{os.path.basename(path)}, rebuilt from symbols.json")
    return out, gdir


def other_machine(path):
    """(project, folder) for a snapshot in the folder of a game, or of one part of a game, on a
    machine other than the C64, built by that machine's writer from it and the last export; None
    for anything else."""
    gdir = None if path.lower().endswith(".regen2000proj") else game_folder(path)
    if not gdir:
        return None
    from parts import load_game, parts
    plat = load_game(gdir).get("platform")
    if not plat or plat == "c64":
        return None
    if parts(gdir):
        sys.exit(f"{path}: start the disassembler on the snapshot of one part, in its own folder "
                 f"({os.path.join(os.path.relpath(gdir, ROOT), 'parts', '<id>', 'work')})")
    from symbols_export import platform_fn
    out = platform_fn(plat, "write", ("project",))(gdir, path)
    print(f"starting on {os.path.relpath(out, ROOT)}: the {plat} snapshot {os.path.basename(path)}, with the "
          f"annotations of the last export, as kit/{plat}/project.py builds it")
    return out, gdir


def logged_since_export(gdir):
    """The annotation logs in a game's work/ written after its symbols.json: what a session held
    that the last export did not."""
    sym = os.path.join(gdir, "symbols.json")
    since = os.path.getmtime(sym) if os.path.isfile(sym) else 0
    return sorted(f for f in glob.glob(os.path.join(gdir, "work", "*.jsonl")) if os.path.getmtime(f) > since)


def deleted_again(gdir):
    """Delete again, in a session started on a project rebuilt from symbols.json, the automatic
    symbols that were deleted before the last export (#578). Returns them as (address, name,
    whether the deletion held).

    The rebuild leaves automatic symbols out, since the disassembler mints them again from the
    code, and it mints every one, those an agent deleted too: symbols.json has no record of a
    deletion. An export keeps every automatic symbol the session holds at the addresses the
    folder owns, so one there that symbols.json has no symbol for was deleted on purpose. It is
    renamed and then cleared, the way 0.9.20 removes one (kit/skills/c64/tool-regen2000)."""
    import json
    from parts import load_game, owned
    from r2000 import make_client, call
    sym = os.path.join(gdir, "symbols.json")
    if not os.path.isfile(sym):
        return []
    have = {s["address"] for s in json.load(open(sym))["symbols"]}
    away = load_game(gdir).get("elsewhere") or []
    rpc, live, n = make_client(gdir), None, -1
    for _ in range(20):                       # the analysis of the rebuilt project, settled
        live = json.loads(call(rpc, "r2000_get_symbols", {}))
        if len(live) == n:
            break
        n = len(live)
        time.sleep(0.5)
    gone = [(x["address"], x["name"]) for x in live if str(x.get("kind", "")).lower() == "auto"
            and x["address"] not in have and owned(x["address"], away)]
    for a, name in gone:
        call(rpc, "r2000_set_label_name", {"address": a, "name": f"deleted_{a:04X}"})
        call(rpc, "r2000_set_label_name", {"address": a, "name": ""})
    left = {x["address"] for x in json.loads(call(rpc, "r2000_get_symbols", {}))}
    return [(a, name, a not in left) for a, name in gone]


def r2000(path):
    exe = r2000_exe()
    if not exe:
        sys.exit("no regenerator2000; run: cargo install --locked --root tools/cargo regenerator2000 --version 0.9.20")
    port, part = R2000_PORT, part_dir(path)
    if part and not os.environ.get("KIT_R2000_PORT"):
        port = part_port(part)
    if up(port):
        detail = foreign_detail(port)
        if detail:
            sys.exit(f"a disassembler started from another folder already answers on :{port}:\n{detail}\n"
                     "stop it there (its own `tools.py stop r2000`) before starting this clone's, or start this\n"
                     "clone's on another port with KIT_R2000_PORT (kit/c64/INSTALL.md, 'Another program on port 3000')")
        sys.exit(f"something already answers on :{port}; only one disassembler can run on a port. "
                 "`tools.py stop r2000` first")
    given = path
    path, gdir = seeded(path)
    rebuilt = gdir and os.path.abspath(path) != os.path.abspath(given)
    os.makedirs(TOOLS, exist_ok=True)
    forget_port(port)
    if part:        # the part's own, read back by every script given the part's folder (kit/c64/r2000.py):
        # a part's session is reached through its folder, never as the clone's last disassembler
        os.makedirs(os.path.join(part, "work"), exist_ok=True)
        with open(os.path.join(part, "work", "r2000-port"), "w") as f:
            f.write(str(port))
    else:
        with open(R2000_PORT_FILE, "w") as f:
            f.write(str(port))
    env = dict(os.environ)
    for var, sub in (("XDG_CONFIG_HOME", "config"), ("XDG_STATE_HOME", "state"),
                     ("XDG_CACHE_HOME", "cache"), ("XDG_DATA_HOME", "data")):
        env[var] = os.path.join(TOOLS, "r2000-home", sub)
        os.makedirs(env[var], exist_ok=True)
    cmd = [exe, "--mcp-server", os.path.abspath(path)]
    if port != 3000:
        cmd = [sys.executable, BRIDGE, exe, os.path.abspath(path), str(port)]
    start(cmd, os.path.join(LOGS, "r2000.log" if port == R2000_PORT else f"r2000-{port}.log"), env=env, port=port,
          name="disassembler")
    gone = deleted_again(gdir) if rebuilt else []
    if gone:
        done = [f"${a:04X} {name}" for a, name, ok in gone if ok]
        stuck = [f"${a:04X} {name}" for a, name, ok in gone if not ok]
        if done:
            print(f"deleted again {len(done)} automatic symbol(s) that symbols.json does not hold, deleted before "
                  f"the last export: " + ", ".join(done[:12]) + (f" and {len(done) - 12} more" if len(done) > 12 else ""))
        if stuck:
            print(f"{len(stuck)} automatic symbol(s) symbols.json does not hold came back and could not be deleted, "
                  "and the next export will hold them: " + ", ".join(stuck[:12]))
    logs = logged_since_export(gdir) if gdir else []
    if logs:
        print(f"\n{', '.join(os.path.relpath(f, ROOT) for f in logs)}: written after the last export, by a session "
              "that held work this one does not. Replay into this session to bring that work back:")
        for f in logs:
            print(f"  python3 kit/c64/r2000.py --replay {os.path.relpath(f, ROOT)}")


# only this clone's tools: another clone on the same machine keeps its emulator and disassembler
# scoped by path rather than anchored to the start of the command line: the launcher runs the
# emulator through `script`, and on a macOS release build bin/x64sc is a shell wrapper that execs
# VICE.app/Contents/Resources/bin/x64sc, so the process holding :6510 has neither of those as its
# first word. Matches use this clone's tools/ or its resolved installation target; an external
# shared target also requires this clone's MCP port, so other ports and clones are left alone.
# The emulator alone is killed (kill_matching): its wrappers (script, xvfb-run) exit with it. Killing
# xvfb-run as well stops it before it can shut its Xvfb down and delete its folder under /tmp,
# which left one of each behind per start on Linux (2 October 2026). On macOS the release's two
# shell wrappers match the pattern and are signalled with the emulator; `script` exits after them,
# and nothing was left (v3.13.2 dmg, 2 October 2026).
R2000_NATIVE = "regenerator2000 --mcp-server " + re.escape(os.path.join(ROOT, ""))   # on :3000, as it serves HTTP itself
R2000_BRIDGED = re.escape(BRIDGE)                                                     # on any other port
def vice_stop_pattern(install_dir, port):
    """Match a wrapper's real executable too; a shared external build also needs this clone's port."""
    alias = re.escape(install_dir + os.sep) + ".*-mcpserver( |$)"
    target = os.path.realpath(install_dir)
    if target == install_dir:
        return alias
    real = re.escape(target + os.sep) + ".*-mcpserver( |$)"
    if os.path.commonpath((os.path.realpath(TOOLS), target)) != os.path.realpath(TOOLS):
        real += ".*-mcpserverport " + str(port) + "( |$)"
    return "(" + alias + ")|(" + real + ")"


STOP_PATTERNS = {"vice": vice_stop_pattern(VICE_DIR, VICE_PORT),
                 "r2000": "regenerator2000 --mcp-server(-stdio)? " + re.escape(os.path.join(ROOT, "")) + "|" + re.escape(os.path.join(ROOT, "kit", "c64", "stdio_bridge.py")) + "( |$)"}


def process_args(pid, command):
    """Use real argv on Linux; ps shell quoting is only a fallback elsewhere."""
    try:
        with open(f"/proc/{int(pid)}/cmdline", "rb") as f:
            raw = f.read()
        if raw:
            return [os.fsdecode(a) for a in raw.rstrip(b"\0").split(b"\0")]
    except (OSError, ValueError):
        pass
    try:
        return shlex.split(command)
    except ValueError:
        return []


def r2000_source(args, port=None):
    """Recognize an actual server/bridge argv, never a wrapper containing its text."""
    if len(args) == 3 and os.path.basename(args[0]) == "regenerator2000" and args[1] in (
            "--mcp-server", "--mcp-server-stdio"):
        source = args[2]
    elif (len(args) == 5 and os.path.basename(args[0]).startswith("python")
          and os.path.abspath(args[1]) == os.path.join(ROOT, "kit", "c64", "stdio_bridge.py")
          and args[4] == str(R2000_PORT if port is None else port)):
        source = args[3]
    else:
        return None
    # A path boundary matters: /clone-other is not contained in /clone.
    try:
        if os.path.isabs(source) and os.path.commonpath((os.path.realpath(ROOT), os.path.realpath(source))) == os.path.realpath(ROOT):
            return source
    except ValueError:                    # different drives, or an unusable path
        pass
    return None


def r2000_running():
    """(file, start time) of this clone's disassembler: the file it was started on, and when it started.
    ("", 0) when one answers but ps cannot tell which or since when; None when none runs."""
    owner = port_owner(R2000_PORT)
    if foreign(owner):
        return None
    if not owner and not up(R2000_PORT):
        return None
    try:
        result = subprocess.run(["ps", "-A", "-ww", "-o", "pid=,etime=,command="], capture_output=True, text=True)
    except OSError:
        return ("", 0) if up(R2000_PORT) else None
    candidates = []
    for line in result.stdout.splitlines():
        parts = line.strip().split(None, 2)
        if len(parts) != 3:
            continue
        pid, etime, command = parts
        source = r2000_source(process_args(pid, command))
        if source is None:
            continue
        try:
            started = time.time() - elapsed(etime) - 1   # etime drops the fraction
        except ValueError:
            started = 0
        if owner == command:
            return source, started
        candidates.append((source, started))
    # An unidentifiable listener may hold annotations for any game. Fail closed
    # rather than mistaking a shell wrapper or a second process for its source.
    if owner:
        return "", 0
    if len(candidates) == 1:
        return candidates[0]
    return ("", 0) if candidates or up(R2000_PORT) else None


def r2000_instances():
    """This clone's actual native servers and bridges, including each part's session.

    Read argv rather than matching command text inside shell wrappers. Unknown
    listeners retain an empty source, so unexported annotations remain protected.
    """
    try:
        result = subprocess.run(["ps", "-A", "-ww", "-o", "pid=,etime=,command="], capture_output=True, text=True)
    except OSError:
        running = r2000_running()
        return [(R2000_PORT, *running)] if running else []
    found = {}
    for line in result.stdout.splitlines():
        fields = line.strip().split(None, 2)
        if len(fields) != 3:
            continue
        pid, etime, command = fields
        args = process_args(pid, command)
        if len(args) == 3 and args[1] == "--mcp-server":
            port = 3000
        elif len(args) == 5:
            try:
                port = int(args[4])
            except ValueError:
                continue
            if not 1024 <= port <= 65535:
                continue
        else:
            continue
        source = r2000_source(args, port)
        if source is None:
            continue
        owner = port_owner(port)
        if foreign(owner):
            continue
        if owner and owner != command:
            found.setdefault(port, ("", 0))
            continue
        try:
            started = time.time() - elapsed(etime) - 1
        except ValueError:
            started = 0
        found[port] = (source, started)
    if R2000_PORT not in found:
        running = r2000_running()
        if running:
            found[R2000_PORT] = running
    return [(port, path, started) for port, (path, started) in found.items()]


def unexported(path, started):
    """Games whose annotation logs are newer than their symbols.json, as (game dir, newest log, export time).

    Every log r2000.py writes lands in the game's work/ as a .jsonl, after the call it records. A log
    newer than the last export, written since the disassembler started, is work it holds that stopping
    it would lose. Logs from before the start went to an earlier session: a fresh one does not hold
    them (exporting it would overwrite a good symbols.json), and one rebuilt from them with
    r2000.py --replay can be rebuilt again. The game is the one the disassembler was started on; a
    file outside games/ leaves every game in the clone."""
    parts = os.path.relpath(path, ROOT).split(os.sep) if path else []
    if part_dir(path):       # one part of a game: its own logs, beside its own symbols.json
        games = [part_dir(path)]
    elif len(parts) > 3 and parts[0] == "games" and os.path.isfile(os.path.join(ROOT, *parts[:3], "game.json")):
        games = [os.path.join(ROOT, *parts[:3])]
    else:
        base = os.path.join(ROOT, "games")
        games = [os.path.join(base, p, s) for p in sorted(os.listdir(base)) if os.path.isdir(os.path.join(base, p))
                 for s in sorted(os.listdir(os.path.join(base, p)))
                 if os.path.isfile(os.path.join(base, p, s, "game.json"))] if os.path.isdir(base) else []
        games += [os.path.dirname(f) for f in glob.glob(os.path.join(base, "*", "*", "parts", "*", "part.json"))]
    found = []
    for g in games:
        work = os.path.join(g, "work")
        logs = [os.path.join(work, f) for f in os.listdir(work) if f.endswith(".jsonl")] if os.path.isdir(work) else []
        if not logs:
            continue
        newest = max(logs, key=os.path.getmtime)
        sym = os.path.join(g, "symbols.json")
        exported = os.path.getmtime(sym) if os.path.exists(sym) else None
        if os.path.getmtime(newest) > max(exported or 0, started):
            found.append((g, newest, exported))
    return found


def stop(which="all", force=False, only=None):
    if which not in STOP_PATTERNS and which != "all" or (only and which != "r2000"):
        sys.exit("usage: tools.py stop [vice|r2000|all] [--force] | stop r2000 <game or part folder> [--force]")
    kinds = list(STOP_PATTERNS) if which == "all" else [which]
    held, mine = [], r2000_instances() if "r2000" in kinds else []
    if only:      # the one started on a file in that folder; the other parts' keep running
        base = os.path.join(os.path.abspath(only), "")
        mine = [i for i in mine if i[1].startswith(base)]
    if "r2000" in kinds and not force:
        held = [h for _, path, started in mine for h in unexported(path, started)]
        if held:
            kinds.remove("r2000")    # the disassembler stays up; anything else asked for still stops
    for k in kinds:
        if k != "r2000":
            kill_matching(STOP_PATTERNS[k])
        elif only:
            for port, path, _ in mine:
                kill_matching(("regenerator2000 --mcp-server " if port == 3000 else R2000_BRIDGED + " .*") + re.escape(path))
        else:     # every one this clone started, on :3000 and on any other port
            kill_matching(STOP_PATTERNS["r2000"])
        if k == "r2000":
            for port, _, _ in mine:
                forget_port(port)
    if kinds:
        time.sleep(1)
    status()
    if held:
        when = lambda t: time.strftime("%H:%M:%S", time.localtime(t))
        lines = ["", "the disassembler is still running: it holds annotations made since the last export"]
        for g, log, exported in held:
            lines.append(f"  {os.path.relpath(g, ROOT)}: {os.path.basename(log)} written {when(os.path.getmtime(log))}, "
                         + (f"symbols.json exported {when(exported)}" if exported else "never exported (no symbols.json)"))
        lines += ["export first:"]
        lines += [f"  python3 kit/scripts/symbols_export.py {os.path.relpath(g, ROOT)}" for g, _, _ in held]
        lines += ["or stop it anyway, and rebuild from the logs later (r2000.py --replay):",
                  "  python3 kit/scripts/tools.py stop r2000 --force"]
        sys.exit("\n".join(lines))


def public_url(url):
    """host/owner/repo for a git remote, credentials dropped; None for a remote on this computer."""
    if not url or url.startswith(("/", "~", ".", "file:")) or re.match(r"[A-Za-z]:[\\/]", url):
        return None
    u = re.sub(r"^[A-Za-z][\w+.-]*://", "", url)     # scheme
    u = re.sub(r"^[^@/]*@", "", u)                   # user, and a token if one is embedded
    u = re.sub(r"^([^/:]+):(?!\d+/)", r"\1/", u)     # scp style, host:owner/repo
    return re.sub(r"\.git$", "", u.rstrip("/"))


def vice_build():
    """Which emulator build tools/vice-mcp is: the release, or a build of the contributor's own.

    An own build is named by where its source can be had, never by its path here: this line
    goes into game.json and onto the About tab, and a home folder usually names a person."""
    if not os.path.isdir(VICE_DIR):
        return "MISSING"
    if not os.path.islink(VICE_DIR):
        try:
            tag, asset = open(os.path.join(VICE_DIR, RELEASE_NOTE)).read().split()[:2]
            return f"release {tag}, {asset}"
        except (OSError, ValueError):
            return "release, version not recorded (downloaded by hand): say which in game.json"
    real = os.path.realpath(VICE_DIR)
    git = lambda *a: subprocess.run(["git", "-C", real, *a], capture_output=True, text=True).stdout.strip()
    commit, branch = git("rev-parse", "--short", "HEAD"), git("rev-parse", "--abbrev-ref", "HEAD")
    if not commit:
        return "own build, not in a git tree: say in game.json where its source can be had"

    def public(rev):
        """(url, branch) of a public remote branch holding rev: a branch before a pull request."""
        found = []
        for ref in git("branch", "-r", "--contains", rev).splitlines():
            ref = ref.strip()
            if " -> " in ref or "/" not in ref:
                continue
            remote, rbranch = ref.split("/", 1)
            url = public_url(git("remote", "get-url", remote))
            if url:
                found.append((url, rbranch))
        found.sort(key=lambda f: f[1].startswith("pr/"))
        return found[0] if found else None

    def name(rbranch, rev=None):    # pull requests fetched as <remote>/pr/<n> (kit/c64/build_vice.py says how)
        m = re.match(r"pr/(\d+)$", rbranch)
        if m:
            return f"pull request #{m.group(1)}"
        tag = git("describe", "--tags", "--exact-match", rev) if rev else ""
        return f"release {tag}" if tag else f"branch {rbranch}"

    hit = public("HEAD")
    if hit:
        return f"own build of {hit[0]}, {name(hit[1], 'HEAD')}, commit {commit}"
    # A local branch: name the public commit it starts from and every head merged into it.
    merged, local = [], False
    for c in git("rev-list", "--first-parent", "--max-count=500", "HEAD").splitlines():
        base = public(c)
        if base:
            parts = []
            for p in reversed(merged):
                m = public(p)
                parts.append(f"{name(m[1])} ({p[:8]})" if m else f"commit {p[:8]} on no public remote")
                local = local or not m
            said = f"own build of {base[0]}, {name(base[1], c)}, commit {c[:8]}"
            said += f", with {', '.join(parts)} merged" if parts else ""
            if local:
                said += "; and local changes: push them, or say in game.json what they are"
            return said + f" (local commit {commit})"
        parents = git("rev-list", "--parents", "-n", "1", c).split()[1:]
        merged.extend(parents[1:])
        local = local or len(parents) < 2
    return (f"own build, commit {commit} on {branch}, on no public remote: "
            "push it, or say in game.json where its source can be had")


def use_vice(target):
    """Point tools/vice-mcp at a build of the contributor's own, or back at the release."""
    if target == "release":
        if not os.path.islink(VICE_DIR):
            print("tools/vice-mcp is already the release"); return
        if not os.path.isdir(VICE_RELEASE):
            sys.exit("no release kept at tools/vice-mcp-release; download it (kit/c64/INSTALL.md, 'Get the emulator')")
        os.remove(VICE_DIR); os.rename(VICE_RELEASE, VICE_DIR)
    else:
        target = os.path.abspath(os.path.expanduser(target))
        if not os.path.exists(os.path.join(target, "bin", "x64sc")):
            sys.exit(f"no bin/x64sc under {target}; point at the build's install folder")
        if os.path.islink(VICE_DIR):
            os.remove(VICE_DIR)
        elif os.path.isdir(VICE_DIR):
            if os.path.exists(VICE_RELEASE):
                sys.exit("tools/vice-mcp and tools/vice-mcp-release both exist; remove one first")
            os.rename(VICE_DIR, VICE_RELEASE)
            print("the release is kept at tools/vice-mcp-release; `tools.py use-vice release` goes back to it")
        os.makedirs(TOOLS, exist_ok=True)   # a fresh clone with no release downloaded has no tools/ yet
        os.symlink(target, VICE_DIR)
    if up(VICE_PORT):
        print("the emulator is still running the old build: `tools.py stop vice` and `tools.py vice`")
    print("emulator build:", vice_build())


def status():
    print(f"emulator      :{VICE_PORT}  {'up' if up(VICE_PORT) else 'down'}   build: {vice_build()} (tools/vice-mcp)")
    detail = foreign_detail(VICE_PORT)
    if detail:
        print(f"  WARNING: :{VICE_PORT} is answered by an emulator from another folder:\n{detail}")
    local = os.path.join(TOOLS, "cargo", "bin", "regenerator2000")
    where = "tools/cargo/bin" if os.path.exists(local) else (shutil.which("regenerator2000") or "MISSING")
    print(f"disassembler  :{R2000_PORT}  {'up' if up(R2000_PORT) else 'down'}   binary: {where}")
    detail = foreign_detail(R2000_PORT)
    if detail:
        print(f"  WARNING: :{R2000_PORT} is answered by a disassembler from another folder:\n{detail}")
    for port, path, _ in sorted(r2000_instances()):     # one for each part of a game being worked on at once
        if path:
            print(f"                :{port}  on {os.path.relpath(path, ROOT)}")


# Leftovers we know about and list under "Uninstall" in kit/c64/INSTALL.md. Anything else is a failure.
KNOWN_RESIDUE = ("Library/Application Support/regenerator2000/",   # macOS
                 ".config/regenerator2000/",                        # Linux, expected; unverified
                 "regenerator2000\\config")                         # Windows, expected; unverified


def verify_footprint():
    import json
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    t0 = time.time() - 1
    was_up = up(VICE_PORT)
    if was_up:
        sys.exit("stop the emulator first (tools.py stop vice): the check has to see a whole launch-to-exit cycle")
    words = ("vice", "x64", "regenerator", "r2000")
    before = footprint_signatures(words)
    vice()
    from vice import connect, call
    rpc = connect()
    name = f"footprint_check_{int(t0)}"
    out = call(rpc, "vice_snapshot_save", {"name": name, "description": "verify-footprint"})
    try:
        where = json.loads(out).get("path", "")
    except Exception:
        where = out[:200]
    print("snapshot written to:", where)
    # exercise the disassembler too, where it can be; the check still covers the emulator where it cannot
    covered = "the emulator only"
    if not r2000_exe():
        print("no regenerator2000, so the disassembler is not checked; install it (kit/c64/INSTALL.md) "
              "and run this again to cover it")
    elif up(R2000_PORT):
        print(f"a disassembler already answers on :{R2000_PORT}, so it is not checked; stop it and run this again to cover it")
    elif where and os.path.exists(where):
        r2000(where)
        stop("r2000", force=True)          # its own, on a throwaway snapshot: nothing to export
        covered = "the emulator and the disassembler"
    stop("vice")
    hits = written_outside(before, words)
    for f in (name + ".vsf", name + ".json"):
        try: os.remove(os.path.join(SNAPSHOTS, f))
        except OSError: pass
    judge_footprint(hits, KNOWN_RESIDUE, where, covered)


def main():
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help"):
        print(__doc__); return
    if a[0] == "status": status()
    elif a[0] == "vice": vice(a[1] if len(a) > 1 else "x64sc")
    elif a[0] == "r2000":
        if len(a) < 2: sys.exit("usage: tools.py r2000 <file>")
        r2000(a[1])
    elif a[0] == "stop":
        rest = [x for x in a[1:] if x != "--force"]
        stop(rest[0] if rest else "all", force="--force" in a[1:], only=rest[1] if len(rest) > 1 else None)
    elif a[0] == "verify-footprint": verify_footprint()
    elif a[0] == "use-vice":
        if len(a) < 2: sys.exit("usage: tools.py use-vice <dir> | release")
        use_vice(a[1])
    elif a[0] == "check-emulator":
        sys.exit(subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "check_emulator.py"), *a[1:]]).returncode)
    elif a[0] == "get-vice":
        sys.exit(subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "get_vice.py"), *a[1:]]).returncode)
    elif a[0] == "build-vice":
        sys.exit(subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_vice.py"), *a[1:]]).returncode)
    elif a[0] == "ghidra-fixture":
        script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "ghidra_export", "regenerate_fixture.py")
        sys.exit(subprocess.run([sys.executable, script, *a[1:]]).returncode)
    elif a[0] == "snapshots":
        print(os.path.relpath(SNAPSHOTS, ROOT))
        for f in sorted(os.listdir(SNAPSHOTS)) if os.path.isdir(SNAPSHOTS) else []:
            print("  ", f)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
