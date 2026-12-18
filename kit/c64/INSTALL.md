# Tools for the Commodore 64

Read `kit/INSTALL.md` first: the footprint principle and the launcher are
the same for every platform. This file is what the C64 needs on top. Only
the capabilities matter; the named tools are the ones we recommend because
they are known to work.

| Need | Capability | Recommended tool |
|---|---|---|
| Emulator with an agent interface | attach a disk, autostart, pause, read and write memory, breakpoints, screenshots, save and load snapshots | VICE with the `vice-mcp` server (https://github.com/barryw/vice-mcp) |
| Disassembler with an agent interface | load a snapshot, disassemble, label, comment, type data, export a symbol map | regenerator2000 (on crates.io) |
| A JavaScript runtime | run the site's frame renderer outside a browser, for `kit/c64/frame.py`; run the 6502 simulator (`kit/cpu/cpu6502.js`) and the widget tests | node. For the frame renderer alone, macOS's own JavaScriptCore does when node is not on the path, so nothing is installed |

## Where the emulator stands, by phase

The phases are `kit/EMULATOR.md`. `python3 kit/scripts/tools.py
check-emulator` measures them on whatever build answers, with a test
program of its own (`kit/c64/check_emulator.py`: no game needed, under a
minute). It names every check it makes, and
`kit/skills/c64/tool-vice-mcp/workarounds.md` says what to do about each
one that fails. Run it once after installing, and again after any new
build or release. After the checks it reports, without counting them,
which of the server's quirks the build has that `kit/c64/vice.py` and
`kit/c64/codemap.py` absorb. On 3 October 2026 the v3.13.2 Linux release
had `read-64k`, `key-lowercase`, `snapshot-path` and `reset-paused`, and
not `read-running`, which the v3.13.1 macOS release had on 28 September;
on 10 October it also had `monitor-run-leaves` and `monitor-paused`.

**Which build: the newest, always.** The kit pins no version of vice-mcp.
`tools.py get-vice` finds the newest release and says what this machine
can have of it ("Get the emulator", below), and `check-emulator` then
measures whatever was installed. The measurements, each dated:

| Build | Machine | Measured | Checks passed |
|---|---|---|---|
| v3.11.0 release, GUI | macOS arm64 | 22 September 2026 | 28 of 56 |
| v3.11.0 with pull requests #6, #7, #11, #14 to #24 merged, from source | macOS arm64 | 22 September 2026 | 56 of 56 |
| v3.13.0, from source | Linux x86_64 | 24 September 2026 | 56 of 56, three runs |
| v3.13.1, from source (`get-vice build`) | macOS arm64 | 24 September 2026 | 56 of 56 |
| v3.13.1, from source (`get-vice build`) | Linux x86_64 | 24 September 2026 | 53, 54, 54 and 56 of 56, four runs |
| v3.13.1 release, `v3.13.1-linux-x86_64-gui.zip` | Linux x86_64 | 26 September 2026 | 56 of 57, five runs: all but `pause-at-instruction` |
| v3.13.1 release, `v3.13.1-macos-arm64-gui.dmg` | macOS arm64 | 28 September 2026 | 56 of 57: all but `pause-at-instruction` |
| v3.13.2 release, `v3.13.2-linux-x86_64-gui.zip` | Linux x86_64 | 2 October 2026 | 57 of 57, five runs |
| v3.13.2 release, `v3.13.2-macos-arm64-gui.dmg` | macOS arm64 | 2 October 2026 | 57 of 57, five runs |
| v3.13.2, from source (`get-vice build`) | Linux x86_64 | 9 October 2026 | 57 of 57, Ubuntu 26.04.1 under WSL2 |
| v3.14.0 release, `v3.14.0-linux-x86_64-gui.zip` | Linux x86_64 | 29 October 2026 | 57 of 57, five runs |
| v3.14.0 release, `v3.14.0-macos-arm64-gui.dmg` | macOS arm64 | 2 November 2026 | 57 of 57 |
| v4.0.0 release, `v4.0.0-linux-x86_64-gui.zip` | Linux x86_64 | 17 November 2026 | 57 of 57, five runs |

One row per build on each kind of computer, the kinds being the hosts of
`site/status.json`: Linux x86_64 is one kind, on a desktop, a server or in
a container, on any distribution. Measuring a build that has a row on your
kind of computer, with the same result, changes nothing here. A different
result replaces that row's date and count, and your `kit-feedback.md` says
what changed. A new build, or a kind of computer with no row, adds one;
bring that kind's `c64` cell in `site/status.json` into line with it.
`check_docs.py` fails two rows for the same build on the same kind.

`check-emulator` counts `watch-store`, `watch-load`,
`checkpoints-survive-load` and `warp` against the test program's own
passes, not the host's clock, and reports the host's speed on a line of
its own, so a slow host does not fail them. Before 26 September 2026,
v3.13.1 on Linux failed the same few checks whichever way the build was
made: `determinism-running-save` and `determinism-restart`, and once
`step-instruction`, more of them while a compile was loading the host.
Each went on straight after `vice_execution_pause`, two to load a
snapshot and one to read the PC, and that pause there stopped four to
seven times in thirty inside the vertical sync, part way through an
instruction, where the registers read stale and a load keeps the old
ones. From 26 September 2026 `check-emulator` measures
that as `pause-at-instruction`, and the three stop with `pause()` in
`kit/c64/vice.py`; on the release they then passed in five runs out of
five. Stop the machine the same way on a build that fails it. Pull
request #30 on `barryw/vice-mcp` fixes the pause in the server, and
v3.13.2 carries it: on 2 October 2026 its Linux and macOS arm64 releases
lost no register set in thirty pauses, in each of five runs. What the
v3.11.0 release fails, by phase, is below. A contributor who declines to
build is offered the newest release with a build for their machine, and
on 24 September 2026 that was v3.11.0 for a Mac. On an emulator that has
already been driven, `ping-running` passes as well.

| Phase | Passes | Fails |
|---|---|---|
| 1 static inspection | all: reads of any size with a bank argument; registers and chip state; snapshot RAM at a fixed offset, which `listing.py` reads | |
| 2 state management | save from a running or a stopped machine; warp on and off | a load does not stop where a checkpoint armed before it says; a load kills every checkpoint when the snapshot was saved with none (`checkpoints-survive-load`); determinism cannot be shown at a stop, because the stop is late |
| 3 live measurement | non-stopping exec checkpoints count, and agree with the program's own counter; the cycle stopwatch | `vice_watch_add` ignores `load`, `store` and `stop` and makes a stopping write watchpoint, which opens the monitor window and freezes the machine |
| 4 frame stepping | keys by matrix and by host name reach the program | stops land up to a frame late; run after a stop, `run_until` and step do not do what they say; no frame advance; joystick port numbers are off by one and input lands up to a frame late |
| transport | a call during a stop answers; 1600 unpaced calls | `vice_ping` has reported `paused` on a fresh, running machine |

The failures are small changes inside the server's own code, and the
project asks for contributions: pull requests #6, #7, #11 and #14 to #24
on `barryw/vice-mcp` fix them, and all of them are merged, from v3.13.0
on. Fixing them upstream is the path, so that contributors keep
installing a release rather than compiling. The v3.11.0 figures were
measured before `stopwatch` and `determinism-running-save` were changed
to stop racing the host (see `check_emulator.py`); those two rows are not
re-measured on it.

### Using a build of your own

A contributor who already has a vice-mcp build that does better, their
own or one with fixes merged ahead of a release, can point the kit at it
instead of downloading:

```
python3 kit/scripts/tools.py use-vice <install dir>    # the folder with bin/x64sc in it
python3 kit/scripts/tools.py use-vice release          # and back
```

`tools/vice-mcp` becomes a link to that folder; a release already there
is kept at `tools/vice-mcp-release`. Nothing outside `tools/` changes, and
the build itself is the contributor's to manage. `tools.py status` names
it by where its source can be had, read from the build's git tree:
`own build of <host/owner/repo>, branch <b>, commit <c>`. Record that line
in `game.json` under `tools.emulator`, so that the game says what it was
measured with. Then run `check-emulator` on it; the checks, not the
build's name, decide which workarounds apply. Ask the contributor whether
they have one before downloading the release.

The line never carries the build's path on this computer: it is published
on the About tab, a home folder usually names a person, and nobody else
can use it (`check_docs.py` refuses one anywhere in the repository). A
commit on no public remote is said so; push it, or say in `game.json`
where the source can be had. Add what the build contains over the
release, since a commit alone does not say. A build of a pull request
still under review is named the same way, and `status` says, for example,
`own build of github.com/barryw/vice-mcp, release v3.13.1, commit
fdc435ca, with pull request #30 (962d86c0) merged`. Building with
unmerged pull requests is for maintainers, not contributors: it runs
code nobody has merged, from whoever opened the pull request ("Unmerged
fixes", below).

**Prerequisite the kit does not install:** Rust's `cargo`
(https://rustup.rs), for the disassembler. If the contributor has no
`cargo`, tell them, and let them decide whether to install Rust. Rust can
live inside this folder too, which is worth offering: rustup's own
installer, pointed into `tools/` and told to leave the shell profile
alone, puts nothing in the home folder (500 to 700 MB in `tools/`):

```
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs -o tools/rustup-init.sh
RUSTUP_HOME=$PWD/tools/rustup CARGO_HOME=$PWD/tools/cargo-home sh tools/rustup-init.sh -y --no-modify-path --profile minimal
RUSTUP_HOME=$PWD/tools/rustup CARGO_HOME=$PWD/tools/cargo-home PATH=$PWD/tools/cargo-home/bin:$PATH cargo install --locked --root tools/cargo regenerator2000 --version 0.9.20
```

Done that way on 30 September 2026 on Ubuntu 24.04; the compile took
about ten minutes on sixteen cores, most of it one dependency
(`aws-lc-sys`), and used a temporary folder under `/tmp` that cargo
removes when it finishes.

Behind an HTTPS proxy that re-signs connections, as in a cloud
container, cargo may not reach crates.io with its defaults. Give it the
proxy and the proxy's certificate bundle on the command line, so nothing
is written to a cargo configuration file:
`CARGO_HTTP_PROXY=$HTTPS_PROXY CARGO_HTTP_CAINFO=<the proxy's CA bundle>`
before `cargo install`. On 26 October 2026 that let the install above
finish in a Claude cloud container on Ubuntu 24.04.5.

## What goes where, and what is left behind

Tell the contributor this before installing anything:

| What | Where | Size |
|---|---|---|
| Emulator build | `tools/vice-mcp/`, or a link to the contributor's own build | about 100 MB |
| Emulator source and build, when built from source (`get-vice build`) | `tools/src/vice-mcp/`, with `tools/vice-mcp` a link into it | 550 MB (Linux) to 700 MB (macOS) |
| Emulator's config, log and snapshots | `tools/vice-home/` | small; snapshots are 200 KB each |
| Disassembler binary | `tools/cargo/` | about 20 MB |
| Disassembler XDG settings (Linux) | `tools/r2000-home/` | small |
| Logs | `tools/logs/` | small |

**Uninstall:** delete the repository folder. These can be left outside
it, and that is the complete list:

- On macOS, regenerator2000 writes a settings file of a few hundred bytes to its own
  config folder (`~/Library/Application Support/regenerator2000`). Delete it
  if you want no trace. On Linux the launcher points its XDG paths at
  `tools/r2000-home/`.
- Rust itself, if the contributor installed it for this (`rustup self
  uninstall` removes it).
- When the emulator was built from source: the build packages, if they
  were installed for this. On macOS they are Homebrew formulas ("Get the
  emulator", below; `brew uninstall` them, then `brew autoremove`), on
  Linux apt packages (the list is under Linux, below).
- When the Linux release zip was used: its runtime libraries, if they
  were installed for this (apt packages; the list is under Linux, below).

Verified on macOS with `tools.py --platform c64 verify-footprint`: the emulator wrote its
log, settings and snapshots under `tools/vice-home/` and nothing under the
home directory, at launch, in use and on exit. Verified the same way on
Linux, in a container with no display (below). No Windows run is
recorded.

## Get the emulator

Always the newest vice-mcp release. Nobody pins a version, because the
project does not build every platform for every release, and a build can
appear partway through a release's life: on 24 September 2026 v3.13.1 had
Linux and Windows builds only and v3.11.0 was the newest a Mac could have,
and by 28 September 2026 v3.13.1 had a macOS arm64 GUI build (the table
above). On 2 October 2026 v3.13.2 had all five of the files below. So
find out what this machine can have, with nothing changed:

```
python3 kit/scripts/tools.py get-vice
```

It names the newest release, this machine (`macos-arm64`,
`linux-x86_64` and so on) and the build installed now, then says which
of these applies. **Show the contributor what it printed and ask**; each
path is their answer, never a default.

- **The newest release has a GUI build for this machine.** Ask before
  downloading, giving the file name and size, then
  `tools.py get-vice download`. It unpacks into `tools/vice-mcp/` and
  records the version, so `status` says `release v3.13.1,
  v3.13.1-linux-x86_64-gui.zip`.
- **It has none.** Offer both, and let the contributor choose:
  1. **Build the newest release from source**, `tools.py get-vice build`.
     It clones the release into `tools/src/vice-mcp/` and compiles it:
     550 to 700 MB there. The compile needs system packages outside this
     repository (apt on Linux, Homebrew on macOS; the full macOS set is
     about 400 MB, most of it GTK 3, with Homebrew itself and Xcode's
     command line tools under it). The script lists whatever is missing,
     with the one command that installs it, and stops before anything is
     built. Many contributors will not want that on their machine; that
     is a fine answer.
  2. **Download the newest release that has a build for this machine**,
     `tools.py get-vice download <tag>`, which the plain command names.
     It is older, so it may fail checks the newest passes; the table at
     the top of this file says what v3.11.0 fails, and `workarounds.md`
     is written for it.

The compile took two minutes on a ten-core Apple silicon Mac and about
ten on a four-core Linux container. Run `check-emulator` afterwards, whichever path was taken.

What it is, and say so when you ask: VICE is the long-running open-source
Commodore emulator, under the GNU General Public License v2. vice-mcp is
a fork of it by Barry Walker that adds an MCP server, under the same
licence, with the stated aim of contributing the work back to VICE. The
builds are produced by the project's own continuous integration and
published on its GitHub releases page,
https://github.com/barryw/vice-mcp/releases; the source is cloned from
the same repository. Nothing comes from anywhere else.

A macOS release file is a `.dmg` with the usual drag-to-install
`Applications -> /Applications` symlink at its root. `get-vice` unpacks
only the release's own folder, skipping dotfiles and symlinks. Following
that link — which an earlier `get-vice` did, until it was fixed on 29
September 2026 — copies the contributor's whole real `/Applications` into
`tools/downloads/`: 19 GB there, for a 40 MB file. Delete any
`tools/downloads/unpacked/Applications` you find.

The builds the project publishes, when a release has them:

| Operating system | Asset | Notes |
|---|---|---|
| macOS, Apple silicon | `...-macos-arm64-gui.dmg` | the first three games used v3.11.0; v3.13.1's measured 56 of 57 on 28 September 2026 and v3.13.2's 57 of 57 on 2 October 2026 (table above) |
| macOS, Apple silicon | `...-macos-arm64-headless.zip` | no window; **nothing stops the CPU**, see below; no run recorded |
| Linux x86_64 | `...-linux-x86_64-gui.zip` or `-headless.zip` | the GUI zip run on 24 September 2026 in a container with no display (Linux, below) |
| Windows x86_64 | `...-windows-x86_64-headless.zip` | headless, so **stops do not work in it** at all; no run recorded |

`get-vice` only ever picks a GUI build.

### Unmerged fixes: maintainers only

A fix can sit in the project's pull-request queue for a while. An admin
of this repository can build the newest release with reviewed, unmerged
pull requests merged on top:

```
python3 kit/scripts/tools.py get-vice build --prs
```

The pull requests are listed in `kit/c64/vice-prs.json`, each with the
commit that was reviewed and why it is there. A pull request that has
been pushed to since is refused until someone reviews it again, and one
already in the release is skipped, with a note to take it out of the
list. The script checks with the GitHub CLI that whoever runs it is an
admin of the repository in `site/config.json`, and refuses otherwise.
Never do this for a contributor: it compiles and runs code that nobody
has merged, from whoever opened the pull request.

**Use the GUI build wherever one exists.** The kit talks to the emulator
only over MCP, so a headless build looks sufficient, and it is not. In
VICE's headless port the pause routine is a stub with its body commented
out, so the server's pause, a completed step and a stopping checkpoint
all set the "paused" flag and leave the CPU running: `vice_ping` reports
paused, memory reads race the running game, and every checkpoint that
should halt the machine silently does not. Keys sent by host key name
(`vice_keyboard_key_press`) also have no keymap to land in. The GUI
build stops, late by up to one frame (the pause takes hold at the next
vertical sync), which is what the tool skill's `workarounds.md` is
written for. Every Windows build the project had published by 24
September 2026 was headless, so a Windows contributor with one of those gets a build in which phase 4 of `kit/EMULATOR.md` cannot be done
and phase 3 must never use a stopping checkpoint; say so before they
start. The headless build is still the right one for unattended batch
runs that never need to stop: a cycle limit and an exit screenshot, or a
replay through the in-game input hook. **Ask the contributor
before downloading**, tell them the file name and size, and let them fetch
it if they prefer; a build fetched by hand is unpacked into `tools/vice-mcp/`
so that `tools/vice-mcp/bin/x64sc` exists, and its version goes into
`game.json` by hand. macOS may refuse to open an unsigned download; if so the
contributor clears it in System Settings, Privacy & Security, or with
`xattr -dr com.apple.quarantine tools/vice-mcp`. The project had published no
Intel macOS or ARM Linux build by 24 September 2026; `get-vice build` is
the way to one where none exists, and no run of it is recorded on either.

## Get the disassembler

```
cargo install --locked --root tools/cargo regenerator2000 --version 0.9.20
```

`--locked` builds it with the dependency versions the release was
published with. Without it cargo takes the newest that fit, and on 30
October 2026 one of those stopped 0.9.20 compiling, with `error[E0308]:
mismatched types` in `src/main.rs`.

That compiles it (about a minute on a recent machine, four in a cloud container on 30 September 2026) and puts the binary at
`tools/cargo/bin/regenerator2000`, not in `~/.cargo/bin`.

`--locked` builds it with the versions of its own pieces it was
released with. Without it, cargo takes the newest that match: on 30
October 2026 that was `regenerator2000-tui` 0.9.21, and 0.9.20 failed to
compile against it (`error[E0308]: mismatched types` in `src/main.rs`).

Install that release, from crates.io, and not a build of the project's
main branch. On 13 October 2026 main also called itself 0.9.20, and its
MCP server answered `r2000_get_blocks` and `r2000_set_data_type` with
`-32603 Failed to parse tool result`, so `symbols_export.py` could not
read the project back; the crates.io release, published on 11 July
2026, answers both. When a later release is out, try it on a test
snapshot with `symbols_export.py` before moving the version here.

Keep `--locked`, which builds the release with the dependencies it was
published with. Without it cargo takes the newest version each
dependency allows: on 30 October 2026 that was `regenerator2000-tui`
0.9.21, which does not compile with regenerator2000 0.9.20 (`error[E0308]`
at `src/main.rs:838`, `CoreError` where `anyhow::Error` was expected).

What it is, and say so when you ask: regenerator2000 is an open-source
6502 disassembler by Ricardo Quesada, source at
https://github.com/ricardoquesada/regenerator2000, licensed MIT or
Apache-2.0, published on crates.io by its author. `cargo install` fetches
that source from crates.io and compiles it on the contributor's machine;
no prebuilt binary is downloaded or run.

## Another program on port 6510

The emulator's MCP server listens on 6510. When something else on the
computer already holds that port (a contributor's own server, not an
emulator), ask before stopping it, and offer the alternative: start the
emulator elsewhere with `KIT_VICE_PORT`.

```
KIT_VICE_PORT=6520 python3 kit/scripts/tools.py vice
```

The emulator also listens for VICE's own monitor on the port above the
MCP port (6511 by default): `kit/c64/codemap.py` reads the executed-address
record through it (#236). Pick a `KIT_VICE_PORT` whose successor is free too.

The launcher writes the port it used to `tools/vice-port`, and
`kit/c64/vice.py`, `check_emulator.py` and `check_cpu6502.js` read it back,
so every later command reaches this emulator even in a shell that has
lost the variable. Without the file a client falls back to 6510 and talks
to whatever is there: on 30 September 2026 a contributor's own web server
answered the kit's first call with a 404. `.mcp.json` names the port as
`${KIT_VICE_PORT:-6510}`, which Claude Code fills in from the environment
its session started in: it cannot read `tools/vice-port`, so export the
variable before starting the session, or use `vice.py`, which reaches the
emulator on any port.

## Another program on port 3000

The disassembler's MCP server listens on 3000, and regenerator2000 0.9.20
has no option to move it. When another clone's disassembler holds the
port and should keep running, start this clone's elsewhere with
`KIT_R2000_PORT`:

```
KIT_R2000_PORT=3001 python3 kit/scripts/tools.py r2000 <snapshot.vsf>
```

On any port but 3000 the launcher starts the disassembler's stdio server
behind `kit/c64/stdio_bridge.py`, which answers on that port on 127.0.0.1
only. The stdio server opens projects only: the bridge takes a
`.regen2000proj` as it is, and turns a `.vsf` into a new project beside
the snapshot, under a name of its own each time, so a project an earlier
session saved is never overwritten. Keep both under the game's ignored
`work/`. A `.prg` needs the server on 3000.

One part of a game of several (`kit/scripts/parts.py`) needs none of
this: a disassembler started on a file in a part's folder takes the
first free port from 3000 by itself and keeps it in the part's
`work/r2000-port`, so each part can have one running. The scripts find
it by the part's folder, and `tools.py stop r2000 <part folder>` stops
that one alone.

The launcher writes the port it used to `tools/r2000-port` and
`kit/c64/r2000.py` reads it back, as for the emulator: the client, the
exporter and `tools.py stop` reach this clone's disassembler in a shell
that has lost the variable, and never the other clone's on 3000. The
port holds until a start names another; `KIT_R2000_PORT=3000` goes back
to the disassembler's own server. Stop the disassembler before changing
it. An editor's own MCP registration still names 3000.

Used for a whole run on Linux x86_64 (Wizard, 2 October 2026). On macOS
arm64 on 3 October 2026 a start on 3001, calls through `r2000.py`, the
stop that refuses while annotations are unexported and a forced stop
behaved as on 3000.

## Start, check, stop

```
python3 kit/scripts/tools.py status
python3 kit/scripts/tools.py vice                 # emulator, MCP on 127.0.0.1:6510 (or KIT_VICE_PORT),
                                                  # VICE monitor on the port above (6511)
python3 kit/scripts/tools.py r2000 <snapshot.vsf> # disassembler, MCP on :3000 (or KIT_R2000_PORT)
python3 kit/scripts/tools.py --platform c64 snapshots            # where emulator snapshots land
python3 kit/scripts/tools.py stop vice            # the emulator only
python3 kit/scripts/tools.py stop                 # both tools
```

To restart the emulator (after a crash, or a change of video standard that
leaves snapshots refusing to load), stop it alone with `stop vice`.

Stopping the disassembler loses every annotation made since the last
export. So `stop` and `stop r2000` leave it running while an annotation log
in the game's `work/` is newer than both the game's `symbols.json` and the
disassembler's start; they name the game and exit with an error, and a
bare `stop` still stops the emulator. Export (`symbols_export.py`) and stop
again, or stop it anyway with `stop r2000 --force` and rebuild the session
later from the logs (`r2000.py --replay`). A disassembler started on a file
outside `games/` is checked against every game in the clone.

The launcher, `kit/c64/tools.py`, points the emulator's XDG config, state
and cache paths into `tools/vice-home/`, gives both tools the
pseudo-terminal they need, and writes their logs to `tools/logs/`. Do not
start the tools by hand; the containment is in the launcher.

`python3 kit/c64/frame.py test` checks the site's frame renderer against
the emulator with a split-screen program of its own, then measures the
cycles the video chip takes from the processor and compares them with
`kit/c64/fixtures/vic-dma.json` (`frame.py dma` runs that part alone).
Like `check-emulator` it resets the machine, so run it before a game is
loaded. It also sets the video chip its standard is checked on, the 8565
for PAL, which a switch to NTSC and back replaces with a 6569. On 9
October 2026, on Linux x86_64 with the v3.13.2 release, the whole test
took about 75 seconds and passed; on 10 October, setting the chip as well,
about 100. On 24 September 2026, on macOS arm64 with vice-mcp 3.13.1 and
JavaScriptCore, it passed: every pixel matched but the handful at a
mid-line change of mode or scroll that the renderer does not follow to
the pixel. On 26 September, on Linux x86_64 with the v3.13.1 release and
node, the same, and on 2 October with the v3.13.2 release, there and on
macOS arm64.

## Separate ports for concurrent checkouts

The defaults are VICE 6510 and regenerator2000 3000. If they belong to
another active project, leave that project running. The launcher and Python
clients resolve ports in the same order: `KIT_VICE_PORT` / `KIT_R2000_PORT`,
then the saved `tools/vice-port` / `tools/r2000-port` files, then the legacy
`tools/ports.json`, then the defaults. The launcher saves its chosen ports
so later clients can find them. The legacy file remains supported:

```json
{"vice": 16510, "r2000": 13000}
```

Ports must be different integers from 1024 to 65535; malformed settings
fail explicitly. A separately configured MCP client must also use those
URLs; the static `.mcp.json` still names the defaults.

VICE receives its configured port directly. regenerator2000 0.9.20 has a
fixed HTTP port, so an alternate port uses its stdio server behind
`kit/c64/stdio_bridge.py`. That path accepts a `.vsf` or `.regen2000proj`;
it does not accept a `.prg`. Snapshot conversion checks the C64MEM module
boundaries and writes a uniquely named project under `tools/`, with RAM
only, not CPU/ROM metadata. Existing projects are opened directly. Export
annotations before stopping the disassembler. The bridge serializes
requests and fails closed after a broken stream; restart and replay/export
as appropriate rather than retrying mutations blindly. This stdio path was
exercised on Linux on 2 October 2026; Windows pipe support is not verified.

The launcher sets regenerator2000's XDG config/data/state/cache paths under
`tools/r2000-home/`. On 2 October 2026, release VICE-MCP 3.13.2 plus an existing
regenerator2000 0.9.20 binary copied into `tools/cargo/bin/` passed a complete
launch/snapshot/disassembler/exit footprint check on Linux x86_64 with no
display. No unexpected writes outside the repository were found. The
existing Xvfb, Chromium and JavaScript packages were reused; no system
package installation was needed for that run.

## macOS — known to work

- **The emulator** serves MCP over HTTP; `.mcp.json` registers it as the
  `vice` server. Claude Code connects to MCP servers when a session
  starts, so the `vice_*` tools appear only if the emulator was already
  running then: not on a first run, where it is installed partway
  through, and not in a session opened in the folder above the clone,
  which does not read `.mcp.json`. `kit/c64/vice.py`, below, needs no
  registration and works either way. A server that was up when the
  session started and is **restarted** comes back on the next call.
  VICE can and does die mid-session, sometimes on a single tool call, so
  check `tools.py status` before concluding that the emulator is telling
  you something surprising. Snapshots saved through MCP land in
  `tools/vice-home/config/vice/mcp_snapshots/`; copy the `.vsf` into the
  game's `work/`.

  `kit/c64/vice.py` speaks to the same server from a script, which is
  how live tests should be written: one round trip per tool call adds up
  fast, and a test that halts, pokes, runs and reads is a dozen calls. It
  also carries the joystick workaround; see
  `kit/skills/c64/tool-vice-mcp/workarounds.md`.
- **The emulator is up and answers nothing.** `tools.py vice` says the
  emulator is up, and then the first call, `check-emulator` included,
  waits for ever; `tools/logs/vice.log` ends at `Queuing trap dispatch
  for: initialize` and the process uses almost no processor time. The
  port opens as soon as the process starts, but the server answers from
  the emulated machine's own thread, and that thread has not started. On
  6 October 2026 (v3.13.2, macOS 15.6 arm64) it was waiting in CoreAudio:
  `sample <pid> 1` showed `AudioComponentInstanceNew` under it, and the
  Mac's default sound output was a remote-desktop program's virtual
  device that never answered. Stop the emulator, put VICE's own setting
  in `tools/vice-home/config/vice/vicerc`,

  ```
  [C64SC]
  SoundDeviceName="fs"
  SoundDeviceArg="/dev/null"
  ```

  and start it again: the sound goes nowhere, and the SID is still
  emulated and clocked. Not `"dummy"`: it leaves the SID stopped
  (`sid_bus.py`'s `clocked()` fails on it, v3.14.0, 1 November 2026).
  `tools.py vice` makes one call after starting and says so when it is
  not answered.
- **The disassembler** binds port 3000 with no option to change it, and
  only one instance can run on a port ("Another program on port 3000" is
  the way to a second). Drive it with
  `python3 kit/c64/r2000.py <tool> '<json args>'`, which also logs
  every mutating call to the game's `work/annotations.jsonl`.

  The two servers do not answer the same way: regenerator2000 replies with
  server-sent events and vice-mcp with a plain JSON body. Both kit clients
  handle either.
- **Sandbox PATH.** Some agent shells run with a narrower `PATH` than your
  login shell, so cargo and Homebrew binaries report "command not found"
  although they are installed. Prefix commands with
  `export PATH="/opt/homebrew/bin:$HOME/.cargo/bin:$PATH"` before
  concluding `cargo` is missing.

  That line is for a shell, which expands `$PATH`. Never paste it into an
  agent's settings file, where the value is taken literally. `$PATH` then
  stays a literal string, the system directories drop off, and every tool
  the agent shells out to goes missing. Claude Code reaches the macOS
  keychain through `/usr/bin/security`, so the first symptom is a sign-in
  that reports success followed by a session that is not there, with no
  credential stored. If you do set it there, write every directory out in
  full.

## Linux

Recorded on Ubuntu 24.04 x86_64: in cloud containers with no display from
24 September 2026 (four cores, gcc 13.3, Python 3.11, cargo 1.94), and on
desktops from 30 September. On 9 October 2026 a whole game was run on
Ubuntu 26.04.1 under WSL2 on Windows 11 (eight threads, gcc from
`build-essential`, Python 3.14; "Under WSL2 on Windows", below). What each
build measured is the table at the top of this file. No run is recorded on
ARM or another distribution.

**A network that refuses the GitHub API.** In those containers the proxy
answered `api.github.com`, the project's web pages and `codeload` with 403
("GitHub access to this repository is not enabled for this session"), for
any repository not attached to the session, while `git clone` and the
release files themselves
(`github.com/barryw/vice-mcp/releases/download/<tag>/<file>`) went
through. The first run took that for "no release downloads" and built from
source. `get-vice` now reads the tags with `git ls-remote` when the API does
not answer, and finds a release's file by the name the project's CI gives
it (`<tag>-<machine>-gui.zip`, or `.dmg` on a Mac), so the plain command
still says what this machine can have. From nothing installed, `get-vice`,
`get-vice download` (20 MB in two seconds), `vice` and `check-emulator`
(55 of 56, `determinism-restart`) then ran end to end. When the machine
lacks a library the release needs, `get-vice download` and `vice` name it
rather than leaving the emulator to fail in its log.

**The release zip.** It unpacks as `usr/local/{bin,share}` and bundles no
libraries. It was built for `/usr/local`, so from `tools/vice-mcp` it
stops at start-up with "Couldn't load kernal ROM"; the launcher links
`tools/vice-home/data/vice` (VICE's user data folder, searched first) to
the build's own `share/vice`, which fixes that and changes nothing outside
the repository. On Ubuntu 24.04 it needed these runtime packages, which
live outside the repository like the build packages below. `sudo` asks
for a password the agent cannot type, so the contributor runs it:

```
sudo apt-get install --no-install-recommends libpulse0 libpcap0.8t64 libusb-1.0-0 \
  libieee1284-3t64 libflac12t64 libvorbisenc2 libvorbisfile3 libvorbis0a libogg0 \
  libglew2.2 libevdev2 libmicrohttpd12t64 libportaudio2 libmpg123-0t64
```

Without `sudo` or a contributor to type its password, as in a cloud
container, the packages the machine lacks can stay inside the repository
instead, in the `tools/vice-libs` folder the launcher reads (below):
`apt-get download <package> ...` into `tools/vice-libs/debs`, then
`dpkg-deb -x <file>.deb tools/vice-libs` for each. On 24 October 2026 a
cloud container on Ubuntu 24.04.5 lacked libglew2.2, libevdev2,
libieee1284-3t64, libmicrohttpd12t64, libpcap0.8t64 and libportaudio2
(and libpcap's own libibverbs1, libnl-3-200 and libnl-route-3-200); with
those nine unpacked there, the v3.13.2 zip passed `check-emulator` 57 of 57
and nothing was installed on the system.

A container can start with stale package lists, and then `apt-get
download` answers "Unable to locate package" and downloads nothing; run
`apt-get update` first, which writes only apt's own lists (as root, in
the container). When `apt-get download` cannot reach the archive (on 26
October 2026, in such a container, it downloaded nothing), fetch each
`.deb` over HTTPS from the archive's pool instead, with `curl -fLO
https://archive.ubuntu.com/ubuntu/pool/<component>/<p>/<package>/<file>.deb`
(the path is on the package's page at packages.ubuntu.com), into the same
folder, and unpack it the same way.

The v3.13.2 zip needed nothing outside that set on 2 October 2026. On
Ubuntu 26.04 it cannot run: it is linked against `libFLAC.so.12`, and
26.04 ships only `libflac14` (`libFLAC.so.14`); `get-vice download` names
it as missing. Build it from source there (below); the build links
against the system's own libraries, and on 9 October 2026 the v3.13.2
source build passed 57 of 57. Or keep the release and give it the old
library inside the repository: download Ubuntu 24.04's `libflac12t64`
package (`apt-get download libflac12t64` on a machine with the 24.04
archive, or the `.deb` from packages.ubuntu.com) and unpack it with
`dpkg-deb -x libflac12t64_*.deb tools/vice-libs`. The v4.0.0 release
wants one package more on 26.04: `libportaudio.so.2`, which 26.04 no
longer carries, from 24.04's `libportaudio2` in **universe**, not main,
so the archive path is `pool/universe/p/portaudio19/` and the `main`
path answers 404. Unpack that the same way, into the same folder. The
launcher adds
`tools/vice-libs/usr/lib/x86_64-linux-gnu` to the emulator's library
path, and to the check that names missing libraries, whenever that
folder exists; nothing is installed on the system. On 6 October 2026,
on Ubuntu 26.04.1, the v3.13.2 release run that way passed 57 of 57, and
on 10 December 2026 the v4.0.0 release did too, with both packages in
`tools/vice-libs` and `check-emulator` reporting 57 of 57.
`ldd tools/vice-mcp/bin/x64sc | grep "not found"` lists what another
machine lacks. `verify-footprint` was clean with the release zip and with
the source build. Its `SHA256SUMS` file checks every file but itself (it lists
its own hash as that of an empty file).

**Build the emulator from source.** This is the path when there is no
release for the machine, or the release fails `check-emulator` where a
build might not:

```
python3 kit/scripts/tools.py get-vice build
```

That clones the newest release into `tools/src/vice-mcp` and hands it to
`kit/c64/build_vice.py` (also reachable as `build-vice <source dir>` for
a tree of your own; `-h` shows how to add a pull request by hand), which
configures the GTK3 GUI build the way the project's CI does,
installs it into `tools/src/vice-mcp/install` and links `tools/vice-mcp`
to it, so `tools.py status` names the build from its git history, pull
requests included, and that line can go into `game.json` as it stands.
About ten minutes on four cores; the source tree with its build is about
550 MB, all of it under `tools/`. The build needs system packages, which
live outside the repository: the script names whatever is missing and
stops, and installing them is the contributor's call. On Debian or Ubuntu
the complete list was:

```
sudo apt-get install --no-install-recommends build-essential autoconf automake \
  bison byacc flex xa65 dos2unix pkg-config libgtk-3-dev libglew-dev \
  libmicrohttpd-dev libevdev-dev libpng-dev libcurl4-openssl-dev \
  libasound2-dev libpulse-dev xvfb xauth
```

**Under WSL2 on Windows.** Every Windows build of the emulator is
headless (Windows, below), so a Windows contributor can run the kit in
WSL2 instead, as one did on 9 October 2026 with Ubuntu 26.04.1; WSLg
gives the GUI build a window (`DISPLAY=:0`), so no Xvfb is needed. Three
things to know:

- Clone the repository inside the WSL file system (`~/...`), not on a
  Windows drive under `/mnt`. WSL mounts those without Linux metadata, so
  every file shows as root's with mode 777 and `chmod` fails, which stops
  `get-vice download` at its first `os.chmod`; rustup and cargo would
  also be slow there.
- An agent running in Windows and calling `wsl.exe -- bash -c '...'`
  loses `$` variables and quotes, because `wsl.exe` parses the command
  line again. Put the commands in a script file and pass only its path;
  from Git Bash, set `MSYS_NO_PATHCONV=1` so that it leaves `/mnt/...`
  paths alone.
- The emulator twice fell to about 4 % of real time while using 7 % of a
  core, its log full of "Sync is ... ms behind", and once a cold boot hung
  at `LOADING`; a restart cured it each time. On 28 October 2026 its sound
  through WSLg's PulseAudio stalled it the same way (620 of those warnings,
  40 seconds in the power-on memory test). So under WSL `tools.py vice`
  writes the sound to `/dev/null` (`quiet()` in `kit/c64/tools.py`),
  which keeps the SID running and is heard by nobody; on a desktop it
  plays through the computer's speakers. Leave sound on: with `Sound=0`,
  `$D41B` and `$D41C` read the low byte of the cycle counter, so a game
  that takes its random numbers from voice 3's noise gets a smooth ramp
  and its random events come out wrong, and a snapshot saved that way
  does not start the SID when loaded with sound on (VICE v3.13.2 logs
  "Cannot initialize SID engine"). VICE's `dummy` sound device leaves the
  SID stopped as well.

**No display.** A server or container has no X display, and the GUI build
will not start without one. The launcher sees that (neither `DISPLAY` nor
`WAYLAND_DISPLAY` is set) and runs the emulator under `xvfb-run`, which
starts a virtual X server for it and stops it when the emulator exits;
`tools.py stop` stops the emulator itself so that `xvfb-run` can clean up.
An agent's shell on a desktop may have no `DISPLAY` either, and then the
same happens there.
Nothing is drawn anywhere and screenshots still work, since VICE renders
them itself. Use the GUI build here too, not the headless one: the
headless build's pause does not stop the CPU (above). The picture is
rendered in software (Mesa's llvmpipe), and the emulator uses about 80 %
of one core.

**Speed.** An unpaced MCP call took about 16 ms (61 a second), several
times a Mac's. Two things follow. A script that arms a stopping checkpoint
and then adjusts it in a second call can lose the race to the machine; arm
it on a stopped machine. And a non-stopping checkpoint on a busy loop
(77,000 hits a second) slowed the machine to 78 % of real time, after
which VICE ran faster than real time until it had caught up; a wall-clock
window just after such a measurement is skewed, so count passes or frames
instead.

**Footprint.** Everything the emulator wrote went under `tools/vice-home/`:
its snapshots, PulseAudio's runtime directory, GTK's dconf store and Mesa's
shader cache. `xvfb-run` keeps its X authority file in a temporary folder
under `/tmp` and removes it on exit. regenerator2000's settings go to
`tools/r2000-home/`, where the launcher points its XDG paths; without
them 0.9.20 writes `~/.config/regenerator2000/config.toml`, with the
paths of the projects it opened. The apt packages above, if they
were installed for this, are the Linux addition to that list, and so are the
release zip's runtime packages (above).

## Windows — no run recorded

A headless release build exists (above). regenerator2000 installs with
cargo. The `script` wrapper the launcher uses does not exist on Windows;
the tools may need a different way to get a terminal. Report what you find.
