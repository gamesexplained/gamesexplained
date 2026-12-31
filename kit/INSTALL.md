# Tools

The kit needs three things: an emulator with an agent interface, a
disassembler with an agent interface, and Python 3.9 or later to run
`kit/scripts/` (no packages required). Which emulator and disassembler
depends on the machine the game runs on, so the tools themselves, how to
get them, and what is known to work on each operating system are in the
platform's own notes:

| Platform | Notes |
|---|---|
| Commodore 64 | `kit/c64/INSTALL.md` |
| ZX Spectrum | `kit/spectrum/INSTALL.md` |
| BBC Micro | `kit/bbc/INSTALL.md` |
| Apple II | `kit/apple2/INSTALL.md` |
| Commodore 16 and Plus/4 | `kit/c16/INSTALL.md` |
| NES | `kit/nes/INSTALL.md` |
| Game & Watch | `kit/gnw/INSTALL.md` |

What "an emulator with an agent interface" has to be able to do, phase
by phase, and the test for each, is `kit/EMULATOR.md`. Read it before
choosing or recommending one.

Python 3 is the one prerequisite the kit never installs. A platform's
notes may name another; if the contributor lacks it, tell them and let
them decide.

This file holds what is true for every platform: the footprint principle,
where things go, and how the tools are started.

## The footprint principle

**The kit leaves the cleanest footprint we can reasonably manage, so that a
contributor can trust it with their computer.** In practice:

1. Everything installed lives inside this repository, under `tools/`.
2. Everything the tools write while running (settings, logs, snapshots,
   caches) lives there too, by pointing each tool's paths inside. The one
   exception is throwaway files in the system's temporary folder (`/tmp`
   on macOS and Linux, `%TEMP%` on Windows): it is made for files nobody
   needs after the run, and the system clears it, so a tool may use it
   the normal way. Anything that must outlast the tool that wrote it,
   such as a snapshot or a setting, stays in `tools/`.
3. Uninstalling is deleting the folder. Whatever cannot be contained is
   listed, completely, in the platform's notes under "Uninstall", and the
   contributor is told before anything is installed.
4. It is verified, not assumed: `python3 kit/scripts/tools.py --platform <platform> verify-footprint`
   runs a whole launch, use and exit and lists anything written outside the
   repository and the temporary folder. An empty list is the pass.
5. Nothing outside the repository is changed without asking first: no
   shell profiles, no system settings, no global package installs.
6. Everything installed is open source and comes from the project's own
   release page or package registry, never a third-party download site.
   The platform notes name each project, its licence and its source, and
   the contributor hears all three before anything is fetched.

**If you are the first on an operating system**, that is, your kind of
computer has no cell for the platform in `site/status.json`, or its cell
is `untested`, the macOS setup is the standard to match, and
matching it is part of your run. Another distribution or version of a
system with a run recorded, or a desktop where a server was recorded, is
not a first:

- Install the tools inside `tools/` exactly as the platform's notes say.
- Make the platform's launcher, `kit/<platform>/tools.py`, contain the
  tools' state on your system. On macOS and Linux that is the XDG
  variables it already sets. On Windows find the equivalent (the tool's
  own config and directory options, or environment variables such as
  `APPDATA`) and add it to the launcher for that platform; do not leave it
  to each contributor to remember.
- Run `verify-footprint`. Fix what it finds, or, if something cannot be
  contained, add it to the Uninstall list with its exact path and size.
- Add the locations your system's tools habitually use to
  `home_candidates()` in the launcher, so the check looks in the right
  places next time.
- Write the section for your operating system in the platform's notes,
  replace "no run recorded" with what you ran and when, and record it in your game's
  `kit-feedback.md`.
- Set your system's cell for the platform in `site/status.json`, which
  the status page is built from: `works`, `limited` or `untested`, a
  sentence on what was measured, and the date. Add a row to `hosts` if
  your kind of computer has none; its `match` is a pattern that finds
  it in `tools.host` in `game.json`.

Every other run changes the platform's notes only where they are wrong,
or lack what the next run on that system needs (a library its machine
lacked, a command that failed), and corrects the sentence in place, as in
a game's `facts.md`. A run that found the notes right leaves them alone;
how it went belongs in the game's `agent-history.md`. `check_docs.py`
fails a second section of a platform's notes for one system, and a second
row of its measurements for one build on one kind of computer.

## Everything goes in `tools/`, and uninstalling is deleting the folder

The kit installs nothing outside this repository. `tools/` is gitignored
and the binary scan skips it. Before installing anything, tell the
contributor what will go there, where and how big, from the table in the
platform's notes, and give them the complete list of what can be left
outside the repository, which the same notes carry under "Uninstall".
**To uninstall, delete the repository folder**, then remove whatever that
list names.

## Start, check, stop

```
python3 kit/scripts/tools.py status
python3 kit/scripts/tools.py stop            # every tool; stop <tool> for one
python3 kit/scripts/tools.py --platform <platform> verify-footprint
```

`kit/scripts/tools.py` handles browser commands itself and hands platform
commands to the platform's launcher,
`kit/<platform>/tools.py`, and that is where the containment lives: it
points each tool's settings, state and cache paths into `tools/`, gives
the tools the terminal they need, and writes their logs to `tools/logs/`.
Do not start the tools by hand. The commands that start each tool are in
the platform's notes, with what `stop` leaves running: a tool holding work
that the game folder lacks stays up until that work is saved or the stop
is forced.

With one platform under `kit/` it is the default. With more,
`--platform <name>` or `KIT_PLATFORM` chooses; failing that, a command
only one platform serves (`vice` is the C64's), or a game folder among
the arguments or as the working directory. `status` and `stop` with
nothing else to go on cover every platform's tools in this clone;
anything else ambiguous (`check-emulator`, `verify-footprint`,
`snapshots`) is refused until a platform is named. `tools.py -h` lists
each platform's commands.

## Node for a machine without it

The page tests (`test_*.js`), the frame renderers, some platforms' emulator
servers and `kit/scripts/shoot.js` run on Node, and the browser checks
drive a browser through a Playwright client. A machine that has Node needs
nothing here. On one that has none, the contributor chooses between their
own install and this one, which stays inside the clone:

```
python3 kit/scripts/tools.py get-node                      # or: get-node --version v24.18.0
python3 kit/scripts/tools.py node run <command> [args]     # e.g. node run python3 kit/scripts/test_kit.py
```

`get-node` (`kit/scripts/node.py`) installs two things. Tell the
contributor all of this before running it:

- **Node.js** (the OpenJS Foundation's, open source, MIT licence), into
  `tools/node/`: the newest LTS release for the machine, taken from the
  project's own site, `https://nodejs.org/dist/`. The download is checked
  against the SHA-256 in the release's own `SHASUMS256.txt`, which catches
  a broken download and does not prove who published it. npm comes in it.
- **playwright-core** (Microsoft's, open source, Apache-2.0), into
  `tools/npm/node_modules/`, from the npm registry, its publisher's own
  channel. It is the client alone: no browser is downloaded. A Chromium
  for it is a separate step, `get-chromium`, under "Browser checks".

On 11 November 2026, on Linux x86_64, that was Node v26.13.0 at 230 MB and
playwright-core 1.65.0 at 35 MB with npm's cache. A run on macOS arm64
that did the same steps by hand on 8 November 2026 measured 222 MB for
Node v26.13.0. npm runs with its home, its settings file, its cache and
its logs under `tools/npm/`, so it neither reads nor writes `~/.npmrc` or
`~/.npm`. On the Linux install above, with no other Node on the path,
nothing outside the clone was created or changed (a search of the home
folder and `/tmp` for files newer than the start). Up to that day
`get-node` itself had run on Linux only. It serves macOS and Linux on
x86_64 and arm64; on any other machine it says so and installs nothing.

`node run` starts a command with `tools/node/bin` first on its `PATH` and
`tools/npm/node_modules` as its `NODE_PATH`, and what that command starts
inherits both. A platform's launcher gets the same from `tools.py` whenever
`tools/node/` is there, so its server needs no `node run`. `tools.py
status` names the versions. Deleting `tools/node/` and `tools/npm/` removes
all of it.

## Browser checks

The scripted checks (`kit/c64/sid_check.js`, `kit/scripts/shoot.js` and
every game's `-browser.js` check) drive Chromium through Playwright, never
Firefox, and find both as `kit/scripts/chromium.js` says. CI runs them
with the runner's own Chrome. A machine with no Chromium that Playwright
can launch gets one inside the clone, after `get-node`:

```
python3 kit/scripts/tools.py get-chromium
```

It installs two things. Tell the contributor all of this, and wait for
their yes, before running it:

- **Chrome Headless Shell**, into `tools/playwright/`: Google's Chrome for
  Testing build of the Chromium project's headless shell, whose code is
  Chromium's, open source under the BSD licence and the licences its
  `LICENSE.headless_shell` lists. It is the version the playwright-core in
  `tools/npm/` is made for, the same build the hosted containers carry,
  and it has no updater. Playwright's own installer fetches it from
  Playwright's download site, `cdn.playwright.dev`, which serves Google's
  Chrome for Testing files.
- **FFmpeg**, Playwright's build, which its installer puts beside it.

On 16 November 2026, on Linux x86_64, that was Chrome Headless Shell
159.0.8154.6 (Playwright's revision 1255) at 282 MB and FFmpeg at 5 MB,
in 12 seconds. The installer runs with npm's home and XDG folders under
`tools/npm/`, and nothing outside the clone was created or changed (a
search of the whole disk, `/tmp` included, for files newer than the
start). Up to that day `get-chromium` had run on Linux only. On Linux
the shell needs the system libraries Playwright's `install-deps` lists:
`get-chromium` checks that it starts and says so when it does not, and
installing them needs root, so ask first.

Once it is there, every scripted check launches it when given no other
(`--chromium <path>` comes first; with neither, Playwright's own, as in
the hosted containers), `tools.py browser` starts it before any Firefox,
and `tools.py status` names it. Deleting `tools/playwright/` removes it.

A Chromium installed as a snap (`/snap/bin/chromium`, Ubuntu's own
package) writes outside the clone whatever profile it is given: its
settings, font cache and crash-report settings go under
`~/snap/chromium/`. Tell the contributor so and wait for their yes before
starting it, whether for a scripted check (`--chromium`) or through
`tools.py browser`, or offer `get-chromium`, which keeps to `tools/`.

The shared launcher works for every game platform; neither `browser` nor
`stop browser` needs `--platform`. It uses `kit/scripts/browser.py`.

For page checks, `tools.py browser` can use an installed Firefox. It creates
an independent profile, XDG directories and temporary directory under
`tools/firefox/`, and a log under `tools/logs/`; it does not download a browser
or use the personal profile. Firefox 157.0 was exercised through WebDriver
BiDi on Ubuntu 24.04.5 x86_64 on 30 September 2026, including screenshots,
script-error collection,
all page controls and narrow-screen layouts. Stop it with `tools.py stop
browser`. The package origin (native package, Mozilla archive or snap) and
BiDi client were not recorded for that run; it establishes page behavior,
not containment of an arbitrary Firefox package. A snap can create
`~/snap/firefox/` through snapd regardless of the supplied profile and XDG
paths. Use a native Firefox executable and check its footprint before
claiming containment; `verify-footprint` does not scan Firefox state.
Deleting `tools/firefox/` removes its local state.

An existing Chromium executable can be selected explicitly with
`KIT_BROWSER_CHROMIUM=/absolute/path/to/chrome-headless-shell python3
kit/scripts/tools.py browser`. Nothing is installed or downloaded. The
launcher supplies an independent profile, XDG state, and temporary
directory under `tools/chromium/`, disables crash reporting, and exposes
CDP on port 9222. `KIT_BROWSER_PORT` selects another free port; retain that
setting for `status` and `stop browser`. Full Chromium can fail when a deep
clone path exceeds its Unix profile-singleton socket limit; an existing
`chrome-headless-shell` avoids that socket. Deleting `tools/chromium/`
removes the local state. Chromium runs with `--no-sandbox` in this launcher;
use it for the local page checks, with an executable whose origin you know.
On 4 October 2026, Ubuntu x86_64 page checks used Chromium
153.0.8010.12 from an existing Playwright cache (headless-shell build 1243),
controlled by an existing Playwright Core 1.59.1 client. No browser package
was downloaded in that run. This establishes the tested configuration;
`verify-footprint` still does not scan browser state.

`kit/scripts/shoot.js`, which takes a picture of each section of a page,
drives Chromium through Playwright. With `--cdp
http://127.0.0.1:9222` it uses the Chromium started above; without it, it
starts the kit's, else Playwright's own, with its profile, temporary
files and XDG state under `tools/shoot/`.

A game's browser check (a file in its folder whose name ends in
`-browser.js`) drives Chromium through Playwright too, by
`kit/scripts/play_browser.js`. With `--chromium <path>` it launches that
Chromium; without it, the kit's, else Playwright's own, with a temporary
profile that Playwright deletes when the check closes it.

On a Mac, a Firefox in `/Applications` is found without being on `PATH`.
With no Firefox at all and no Chromium in `tools/`, `tools.py browser`
suggests `get-chromium`, names the Chrome, Chromium or
Edge it finds there and starts nothing, because using one is the
contributor's call: ask first. With their yes, point
`KIT_BROWSER_CHROMIUM` at the executable inside the app, as in
`KIT_BROWSER_CHROMIUM='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' python3 kit/scripts/tools.py browser`,
and drive it over CDP as above; `stop browser` stops it. The profile and
its state go under `tools/chromium/`, but Google Chrome can start
Google's own updater, which runs and writes outside the folder: the
Bubble Bobble run on a Mac without Firefox saw it start (#331). The
launcher's Mac paths were written from that run's report and tested on
Linux only, on 16 October 2026. The Mac's own Chrome has done a whole page
check: on 19 October 2026, on macOS 27.0.1 on Apple silicon, the Balloon
Fight run started it with `--headless=new` and a profile of its own under
`tools/`, took pictures with `--screenshot=<file.png> <url>`, drove it
over CDP for keys and the console, and saw every widget draw. Whether that
Chrome wrote outside `tools/` was not checked.

On Windows 11 with the kit under WSL2, where WSL had no browser, a
browser on the Windows host does the page check without installing
anything. Serve the site from WSL with
`python3 -m http.server -d _site <port>`, which Windows reaches as
`http://localhost:<port>/`. The Microsoft Edge that Windows ships did it
on 12 October 2026, with `msedge.exe --headless=new --disable-gpu
--no-first-run --user-data-dir=<a new folder in the session's temporary
space> --window-size=1100,7200 --virtual-time-budget=8000
--enable-logging=stderr --screenshot=<file.png> <url>` run from Windows.
The page's console messages come out on stderr as `CONSOLE` lines among
Edge's own. A screenshot of a URL with a `#fragment` came out blank, so
take the whole page in one tall window and crop it. Edge was not driven
(no clicks); the profile went to the folder given, and whether Edge wrote
anywhere else was not checked. Google Chrome on the Windows host did the
same on 1 November 2026, in The Detective's run:
`chrome.exe --headless=new --virtual-time-budget=15000 --dump-dom <url>`
prints the page as its scripts left it, so a widget that never filled in
shows as its empty element, and `--screenshot=<file.png> <url>` shows
what drew. Neither way presses a button or plays a sound, so a control
or a player is checked only in a browser the kit drives over CDP, as
above.

The launcher uses `pkill` to stop the process whose command names this
clone's exact profile. The recorded host test is Linux; verify containment
before using this launcher on another host OS.

## The shell you are given

Some agents run their commands in a sandbox of their own. Others, such as
Cline on macOS, type them into the contributor's own interactive shell
(zsh on a Mac). There, a heredoc, a bare `python3 -`, or a `;` late in a
long line can leave the shell waiting for input or run only part of the
line, and nothing says so. When the shell is the contributor's, or you
cannot tell:

- put anything longer than one line in a script file under the game's
  `work/` folder and run the file;
- send one command per call;
- set `GH_PAGER=cat` for `gh`, and `git --no-pager` for git, so nothing
  waits on a pager.

macOS ships no `timeout` command. A long-running probe needs a guard inside
the script, or a background run you poll, rather than `timeout 60 ...`.

## Keep the machine awake

Anything above Bronze can run for hours, mostly unattended, and all of it
happens on the contributor's own computer. Advise the user to enable any 'keep the computer awake while working' features in their agent.

## Health check

`python3 kit/scripts/tools.py status`. Both tools die with the session
that started them; start them again next time.
