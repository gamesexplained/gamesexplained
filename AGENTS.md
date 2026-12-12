# How agents work in this repository

This repository is the source of a site that explains how games actually
work, code first, one folder per game, written by contributors and their
agents. Read this file completely before doing anything else. It is short
on purpose: the detail lives in `kit/`, and you are expected
to open those files when the workflow points at them rather than working
from memory.

## What you are here to do

A contributor has a game they own (a disk image or program file) and wants
a complete, verified, published explanation of how it works. The workflow,
in order:

1. **Set up the tools.** Follow `kit/INSTALL.md`. Confirm the emulator and
   the disassembler answer before going further.
2. **Create the game folder.** `python3 kit/scripts/new_game.py <platform> <slug>`
   creates `games/<platform>/<slug>/` from the template. Copy the
   contributor's image into its `work/` folder; `work/` is gitignored.
3. **Run the skills in this order.** Each is a folder under `kit/skills/` with a
   `SKILL.md`; open the file when you reach that step.

   | Step | Skill | Produces |
   |---|---|---|
   | orient | `kit/skills/core/10-orient` | boots, reaches steady-state play, snapshot, `orientation.md`, disassembler running |
   | media | `kit/skills/core/12-media` | `media.json`: every file, stray sector, cartridge bank and tape block the game came on, listed now and each answered before Silver, where the platform has a reader |
   | parts | `kit/skills/core/15-parts` | a folder, snapshot and route for each part, when the game is more than one image |
   | features | `kit/skills/core/20-features` | `features.md` and `reference/` before any code is read |
   | text | `kit/skills/core/30-text` | the game's alphabets decoded, when it has a custom charset |
   | sweep | `kit/skills/core/40-sweep` | register census and string sweep |
   | annotate and measure | `kit/skills/core/50-coverage` | the burn-down loop until coverage is where the tier needs it |
   | verify | `kit/skills/core/60-verify` | every fact traced or observed live; `facts.md` |
   | inputs | `kit/skills/core/65-inputs` | a recording of play that replays on any machine and on the Play tab, when a step needs one |
   | minisite | `kit/skills/core/70-minisite` | `index.html` (Overview: the game, its makers and its reception, every source linked and its text linked into the other tabs), `how-it-works.html` (How it works), `discoveries.html` (Discoveries), `listing.json` (Source code), `levels.html` (Levels or Maps) for a game with more than one level, `graphics.html` (Graphics) for a game with things that move, optional `play.html` |
   | review | `kit/skills/core/75-review` | the finished site read by an agent that wrote none of it, against the notes; what it finds fixed |
   | retrospective | `kit/skills/core/80-retro` | the skill text that helped, named; fixes to the kit; `kit-feedback.md`; `game.json` complete |

   A Bronze run stops after `40-sweep`. It exports the symbol map and
   builds the listing (step 4), cuts `index.html` down to the header plus
   what it learned (the features, the reference screenshots), deletes
   `how-it-works.html`, then goes to `80-retro`. `build.py` publishes
   every game folder, so an untouched template would go live as a page of
   placeholders.

   Platform knowledge is in `kit/skills/<platform>/`. Its `steps` skill
   says which tool does each step the core skills name on that machine.
   For the C64: `kit/skills/c64/steps`, `kit/skills/c64/c64-reference`
   (facts about the machine — consult it, do not recall from training),
   `kit/skills/c64/tool-vice-mcp` and `kit/skills/c64/tool-regen2000` (how
   to drive the recommended tools).
4. **Export the symbol map** after every annotation session:
   `python3 kit/scripts/symbols_export.py games/<platform>/<slug>`. This
   file, `symbols.json`, is the canonical technical result. Then build the
   listing the Source tab renders from it and your snapshot:
   `python3 kit/scripts/listing.py games/<platform>/<slug> <snapshot>`
   (the platform's `steps` skill, "snapshot", names its format).
   Both are committed; the snapshot and disassembler project stay in
   `work/`. A game that is several loads has a symbol map and a listing
   for each part, and both scripts take the part's folder
   (`kit/skills/core/15-parts`). Preview the
   whole minisite with `python3 kit/scripts/build.py`
   and `python3 -m http.server -d _site 8000` (or any free port).
5. **Check, commit on a branch, open a pull request.** Name the branch
   `game/<platform>/<slug>`. Contributors never commit to `main`:
   contributions arrive as a pull request, so
   the checks run on a clean checkout and a maintainer sees
   what changed before it reaches readers. Before every commit run:

   ```
   python3 kit/scripts/check_binaries.py
   python3 kit/scripts/check_docs.py
   python3 kit/scripts/check_listing.py
   python3 kit/scripts/test_kit.py --changed
   ```

   The last runs the kit tests the branch can affect: the game's own,
   and those that load a file it changes. It says how many it left
   out, and CI runs every test on the pull request.

   Commit as the contributor, under the GitHub noreply address checked
   at the start (`kit/START.md`); the agent appears only in the commit
   trailers. Push the branch. Open the pull request yourself if the
   contributor said at the start that you may, and file the
   retrospective's asks for a maintainer as issues ("Finishing", below);
   otherwise tell them it is ready and open it when they say so. If you
   cannot push to this
   repository, push to the contributor's fork and open it from there. If
   there is no remote at all, leave the branch and say so.
6. **Debrief the contributor** once the pull request is open: where to
   see the pages, that it can be merged as it is, the questions only they
   can answer, and some ideas for follow-ups (`kit/START.md`, step 8).

## Working on the kit or the site

Not every task is a game. A maintainer's agent may be asked to change
the kit, the skills, the scripts or the site templates. The rules below
apply unchanged, and so does the delivery: branch as `kit/<topic>` or
`site/<topic>`, run the three checks, run
`python3 kit/scripts/test_kit.py --changed` (the kit tests the branch can
affect; CI runs every one on the pull request, and so does the command
without the option), run
`python3 kit/scripts/build.py`
to confirm every existing game still builds, and open a pull request. A
change under `kit/` or `site/` reaches every page on the site, so it gets
the same review a game does, not less. Describe the change in the pull
request.
Admins of the `gamesexplained` organization can skip the pull request: when
they ask for a change, commit straight to `main` if they wish.
`kit/lessons/` is not a list of changes: it records what the kit
learned about reverse engineering, from which game and whom, one entry
to a file (`kit/skills/core/80-retro`), and a change that does not alter
what the next agent does when it opens a game stays out of it. A skill
states the rule and, in a clause, why. The test or run that showed it,
with its date and figures, is written once, in its lesson, and the skill
may name the file: `check_docs.py` fails a date in a line a branch adds
to a core skill. When the
workflow changes, put `[kit-bump]` in the pull request's description (or
the commit message, on a push to `main`) and leave `kit/VERSION` alone:
after the merge, `.github/workflows/kit-version.yml` moves it on and
gives each entry headed `## next · ...` the new number. A pull request
adds a lesson file of its own and edits no other, so two pull requests
never conflict over either. A new platform
follows `kit/PLATFORMS.md`.

A kit test is a file matching `kit/**/test_*.py` or `kit/**/test_*.js`, or
`games/<platform>/<slug>/test_*.py` beside the page it checks: run as a script
it exercises its own subject and exits non-zero on failure, and `test_kit.py`
finds it, so a new test needs no edit to CI. A test that
needs an installed tool reads `KIT_REQUIRE_TOOLS` from the environment and
fails rather than skips when it is set. CI sets it, and there a test that
skips anyway fails too, so an oracle that is missing cannot pass for a green
run. The older `--test` self-tests on the tools stay where they are and are
listed in `test_kit.py`, which fails on a script with the flag that the list
leaves out; a new test is a `test_*.py` file, not a new flag. A browser
check is a file in a game's folder whose name ends in `-browser.js`: it
drives the built page in Chromium through `kit/scripts/play_browser.js`,
and CI runs every one after building the site.

## Titling a pull request

This applies to every pull request to this repository, a game's, the
kit's, the site's or anything else, and to every commit subject line: a
pull request of one commit can be merged under that commit's subject
rather than its title. Title it so a reader scanning the list of pull
requests knows what changed and why, without opening it:

- Start with a verb: Fix, Stop, Add, Remove, Limit, Merge.
- Name what a reader recognises: a file, a feature, a game.
- Say the problem fixed or the effect, not how the fix works. The how
  goes in the description.
- No negations or contrasts ("X, not Y"), and no abstract nouns standing
  in for concrete things ("a run", "the notes").
- Keep the area first (`kit:`, `site:`, or the game and its platform) and
  the whole title under about 70 characters.

Good: `kit: Fix INSTALL.md growing with every game run`.
Hard to read: `kit: a run corrects the install notes in place, not with a row or section of its own`.

## Writing an issue or a pull request

This applies to every issue, pull request description and comment an
agent writes, on this repository or on another project's, such as a bug
report to a tool's maintainer. The reader is a busy person who did not
see the work. Write for someone clever who knows nothing about it.

- Use plain words and full sentences, one idea to a sentence. Explain
  a term the reader may not know in a few words.
- Keep the exact facts: versions, commands, numbers, addresses.
- Lay out a bug, even one mentioned in passing, as: what we did (with
  the command), what we expected, what happened, why we think it
  happened, how we checked, and a possible fix. Give each a sentence or
  two of its own.
- Leave out shorthand picked up during the work. Say what it stands for.
- When a pull request changes a page in a way a reader can see, put
  screenshots of it before and after the change in the description, so
  a reviewer can see the difference and approve it without opening a
  preview of the site and finding the page. The screenshots belong to
  the pull request, not to the site, so they never reach `main`. How to
  host them changes as GitHub's tools do. On 15 November 2026 two ways
  worked: drag each image into the description in GitHub's editor, or,
  where the session cannot upload (a cloud session cannot), commit the
  images on the branch, link each at that commit's 12-character short
  SHA on `raw.githubusercontent.com` (some tools break links that carry
  the full 40), and remove them in the next commit, so the squash merge
  leaves them out of `main`.
- Before posting, or handing a draft to the contributor, read it again
  against this list.

Good: "We expected the two files to give the same machine at 600 million
ticks. They don't: the original is at PC `E202` and the copy is at PC
`E9EE`."
Hard to read: "The copy is stamped 0.9.9, so the quirk is off and the
copy drifts."

## Rules that are not negotiable

- **Model.** Any model may run the kit, but only a proven one can take a
  game to Silver on its own. A proven model is one the maintainers have
  declared good enough in `kit/models.json`, by its id or as every model
  of a line from a version on, or one that took a game to
  Silver before the check below was needed: `python3 kit/scripts/models.py`
  lists them, with the games. On any other model, tell the contributor
  before the first step, in plain words, that an untested model often
  produces results that read as right and are wrong, and that the game
  cannot be Silver until a maintainer has sampled its listing on a proven
  model, and audited it if the sample finds too many wrong
  (`kit/CHECKING.md`), or, for a contributor the maintainers know
  (`kit/contributors.json`), until their run has audited it on one. Then work to the tier they chose, and record `tier`
  as `bronze` until the check is done. The failures are silent: address
  arithmetic goes wrong in ways that read as confident, and the same model
  checking its own work finds fewer of them, which is why the check is
  made on another model rather than by reading the page.
  `python3 kit/scripts/models.py is-proven <id>` says whether yours is.
  Such a run still builds its whole minisite, not the cut-down Bronze
  page: the site publishes it with a banner saying it awaits a
  maintainer's check, until the check is done.
- **An imported analysis is a starting point, not a run.** Work the
  contributor did outside the kit seeds the disassembler; the listing
  still comes from a snapshot through `listing.py`, coverage and verify
  run as for any game, and its makers go in `game.json` under
  `imported` (`kit/skills/core/40-sweep`). Unless every model that wrote
  it is proven, the game needs a maintainer's check for Silver.
- **Know your model; never infer it.** Take the model id only from what
  your session states (the system prompt, the harness). Never deduce it
  from files, chat transcripts, environment variables or how you seem to
  behave: a transcript on disk may belong to another window, and a
  guessed id both hides a model that is not proven and puts a false
  record in `game.json`. When the session does not name the model, ask
  the contributor before the first step. If they cannot tell either,
  record `unknown` and say in the pull request that the model could not
  be checked.
- **No binaries, ever.** A binary is a file that holds the game or the
  machine whole: a disk image, a program file, a cartridge dump, an
  emulator snapshot, a disassembler project file that embeds the memory
  image. None is ever committed or uploaded anywhere. `work/` is
  gitignored for this reason. `check_binaries.py` must pass. Game data
  is not a binary. The listings carry the game's bytes with their
  annotations, and a page carries the data its widgets need, embedded in
  the page: a character set, a level, a tune, the pictures a viewer shows
  (`kit/skills/core/70-minisite`). What a page never carries is the
  program, or enough of the game to rebuild it. A Play tab is a port:
  the game's logic written again in JavaScript and checked against the
  game's own code, never that code run on a model of the machine, however
  faithful (`kit/skills/core/70-minisite`, "Play"). The machine's ROMs are
  never committed either, with one exception: when a mechanic depends on
  data the game reads from a ROM, a page may carry that excerpt (the
  bytes the game reads, or the values it computes from them) and names
  the ROM, its revision and the addresses. Never a whole ROM.
- **Prefer "unknown" to a plausible guess.** An admitted gap costs nothing.
  A wrong claim is copied into every downstream document.
- **Distrust your own negative results.** "It isn't there" is a claim about
  your search, not about the game. Before reporting absence, ask what
  encoding, indirection or aliasing could hide it.
- **Verify before publishing.** Anything that reaches a reader rests on
  something checked. When a claim can be tested cheaply, test it.
- **Correct in place.** Reference files (`facts.md`, `features.md`,
  `symbols.json`) state what is true now. The story of how understanding
  developed goes in `agent-history.md`, nowhere else.
- **No claims about the present.** "Current version", "the latest
  release", "not yet", "so far", "today": each is false the day after it
  is written, and nobody comes back to fix it. Date the observation ("on
  24 September 2026, v3.11.0 was the newest macOS build"), or state a rule
  the reader applies at the time ("take the newest release").
- **Consult the platform reference, don't recall it.** Register addresses,
  timing constants and memory maps come from `kit/skills/<platform>/`.
- **Search what earlier runs wrote before working it out again.** The
  skills keep what goes wrong without anyone noticing. What shows itself
  (a loader that hangs, a tool that refuses, a script that breaks) stays
  where the run that met it wrote it down: each game's `agent-history.md`
  and `kit-feedback.md`, and `kit/lessons/`. When something will not
  behave, search those for the symptom before spending an hour on it.
- **Turn analysis into an explanation.** Build the pages from what the
  analysis found (`kit/skills/core/70-minisite`), and have a reader who
  wrote none of them review the finished site (`kit/skills/core/75-review`). Article text follows
  `kit/style.md`, written as a separate, final pass; declare who wrote
  it in `game.json`.
- **Record what you used.** `game.json` names the tools, the model and the
  kit version. It is honest and it makes the work reproducible. Some
  hosted sessions tell the agent to keep model identifiers out of
  everything pushed to a repository. The kit's own record of the run is
  the exception: `game.json` keeps the model id, exactly as the session
  names it, because a result is not comparable without the model that
  produced it, and `models.py` reads its `step_models` to decide which
  models are proven. Commit messages, pull request text and code
  comments follow the environment.
- **Leave the cleanest footprint you can.** A contributor is trusting this
  repository with their computer. Everything the kit installs goes under
  the gitignored `tools/` folder, tools are started only through
  `kit/scripts/tools.py` so that their settings, logs and saved state stay
  there too, and uninstalling is deleting the folder. Throwaway files in
  the system's temporary folder (`/tmp`), which the system clears by
  itself, are the one exception. Before installing anything, tell the
  contributor what will be installed, where, how big,
  and the complete list of anything that can end up outside the folder.
  Say where it comes from, too: the project by name, that it is open
  source and under which licence, and that the download is the project's
  own release, not a mirror. The platform notes carry those facts.
  Never change system settings, shell profiles, global package managers or
  anything else outside the repository without asking first and saying
  why. On an operating system nobody has run the kit on yet, matching this
  is part of the job: see "The footprint principle" in `kit/INSTALL.md`.
- **Ask before downloading anything.** Looking the game up online (its
  pages, manual and reviews, and reference screenshots saved to its
  `reference/` folder) is asked once, at the start, as `kit/START.md`
  says, and recommended: a yes covers the whole run. Anything else, ask
  when it comes up.
- **A merged branch is finished.** Once a branch's pull request has been
  merged, never push to that branch again. New work starts a new branch
  from `main`, with its own pull request. An agent that can push to only
  one branch stops and asks for a new one rather than reuse it.

## Where knowledge lives

| Path | Contents |
|---|---|
| `AGENTS.md` | this file: agent operating rules only |
| `kit/START.md` | what a contributor is told to point their agent at |
| `kit/INSTALL.md` | tools per operating system, how to start and check them |
| `kit/EMULATOR.md` | what an emulator must do, by phase of use, and the test for each |
| `kit/style.md` | house style for minisite copy |
| `kit/CHECKING.md` | the maintainer's check that lets a run on an unproven model be Silver |
| `kit/lessons/` | what the kit learned, from which game and whom: one entry to a file |
| `kit/scripts/` | shared tooling; every script prints usage with `-h` |
| `kit/<platform>/` | one machine's tools: install notes, launcher, scripting clients |
| `kit/PLATFORMS.md` | what a platform owns, and how to add one |
| `kit/template/` | the game folder, stubbed and commented |
| `kit/skills/core/` | the workflow, platform-independent |
| `kit/skills/<platform>/` | platform facts and tool notes |
| `games/<platform>/<slug>/` | one game: article, symbols, listing, facts, features, orientation, cheats, agent history, reference images, gitignored `work/` |
| `games/<platform>/<slug>/parts/<id>/` | one part of a game that is several loads: its own symbols, listing, facts, ledger settings and gitignored `work/` (`kit/scripts/parts.py`) |
| `site/` | the shared page templates and `site/lib/` css and js; `kit/scripts/build.py` assembles `_site/` from them |

Nothing about a particular game belongs in `AGENTS.md` or `kit/skills/`.
A skill may give a game folder's path as a worked example, never the
game's name. `check_docs.py` enforces both, and fails a path that is not
there.

## Definition of done

| Tier | Requires |
|---|---|
| Bronze | a partial run, off the starting line: boots; `orientation.md`; `features.md`; coverage below 100 %; `symbols.json` and `listing.json` committed for what there is |
| Silver | 100 % coverage; `facts.md`; every item on the media answered in `media.json`, where the platform has a reader (`kit/skills/core/12-media`); a sample of the listing's comments checked, and every step behind the listing recorded in `accuracy`; the Source tab says what the sample found, and the run recommends an audit for later (`kit/skills/core/60-verify`); every feature confirmed, traced or explicitly open; `symbols.json` and `listing.json`; the minisite built, with a player for every tune when the game has music and a Graphics tab drawing every shape its moving things are drawn with (`kit/skills/core/70-minisite`), and its reader review settled (`kit/skills/core/75-review`); all of it agent-authored, copy `agent-draft`; coverage and verify done on proven models, or the listing sampled, and audited when the sample is over the mark, by a maintainer on a proven model, or audited and sampled again on proven models on a known contributor's run (`kit/CHECKING.md`) |
| Silver (claimed) | a Silver that a human has started to curate: `tier` is `silver-claimed` and `steward` names them (their GitHub login). Set it when the first edit pass begins, so the page says the work is under way and nobody starts it twice; it turns Gold when every section has had its pass. A Platinum game being curated keeps `platinum` and sets `steward` the same way, and its page reads platinum (claimed) |
| Gold | a human has curated the Silver, section by section: rewriting the clichéd copy, cutting what is dull, expanding what is interesting and adding what the agent missed, often by prompting the agent for new pieces. A pass that finds nothing to change counts, and `copy` records which it was: `agent` when the human read it and left it, `human-edited` or `human` when they changed it |
| Platinum | a Silver whose Play tab is the whole game: every routine ported to JavaScript and run in lockstep with the game's own code (`kit/skills/core/70-minisite/play.md`), `test_play.js` beside the page holding the published page in CI, and no known bug in the port. It needs no human and says nothing about the copy, so it neither needs Gold nor follows it |
| Diamond | Gold and Platinum both: `tier` is `diamond`. A Gold game moves to it when its Play tab is Platinum, and a Platinum game when its curation is done |

A game that is several loads is at a tier when every one of its parts
is. Its coverage is the sum over its parts, each byte counted once, and
a part that has a folder and no analysis keeps the game at Bronze, with
the page saying how many of its parts are done.

Silver is the default goal and the normal path: the contributor pastes the
one line, answers a few questions, walks away, and comes back to a site
that stands on its own, needing at most a few human edits. Complete
coverage and passing tests are necessary, and the pages must also pass
the reader review (`kit/skills/core/75-review`).
`agent-draft` records that no human has read the copy, not a lower aim
for it. Gold is where taste enters, and it is human work: an agent's
sense of what is actually interesting is unreliable, so the reader
review raises Silver without standing in for a person's pass. Platinum
is the Play tab's tier, and like Silver an agent reaches it unattended,
which is why it sits beside Gold rather than above it.

Set `tier` in `game.json` to the highest tier every requirement of which
is met, and list what is missing for the next one in `TODO.md`. Do not
round up: an unattended run cannot reach Gold, however good its copy
reads, because Gold is defined by a human having gone through it. The
judgement is the requirement, not the diff.

**The contributor's chosen tier is the job.** Once they have named one,
work to it. Do not stop at a convenient boundary to ask whether to carry
on, and do not offer to scale down because the remaining work looks long:
they answered that question when they chose. Stop early only if you are
genuinely blocked, if something needs a decision only they can make (a
download, a login, a file you cannot find), or if they tell you to stop.
Report progress by committing, not by pausing.

## Subagents

One agent is the default for every step. Each agent you start rereads
the brief, the notes and the code around its work before it writes, so a
fan-out multiplies the tokens a step costs and rarely shortens it much;
nine agents at once have used up a contributor's session limit in
minutes. Split the annotation only when the contributor said, in the
message that started the run, that it may use several agents
(`kit/START.md`), with at most four, as `kit/skills/core/50-coverage`
says. What a split buys is a more accurate listing, paid for in tokens,
probably because each helper reads less code more closely and the
lead's merge is a second reading. A second reading is also why
`60-verify` gives its sample to agents that wrote none of it, and why
`75-review` gives the finished pages to a reader that wrote none of
them. When you spawn agents:
force the model explicitly; give each a disjoint address range and say so
in the prompt; give each its own output file; brief them cold with the
facts established so far and the rules above; spot-check one substantive
claim per agent against the source before believing the report.

## Another provider's model

A contributor may name a model from another provider for the checker
(`kit/START.md`). Reach it through that provider's command-line tool,
signed in with the contributor's own subscription: no API key is
needed. In a hosted container the tool and the sign-in last as long as
the container, and a new container signs in again.

### Codex in a Claude Code container

1. **Install it.** It is OpenAI's Codex CLI, open source under
   Apache-2.0, from npm: `npm i -g @openai/codex`. On the contributor's
   own computer, use the Codex they have signed in already; installing
   one there follows "The footprint principle" in `kit/INSTALL.md`.
2. **Sign in.** Start `codex login --device-auth` in the background: it
   prints a web address and a one-time code, then waits. Give the
   contributor each in a code block of its own, so they can copy it; the
   code lasts 15 minutes. If the page refuses it, they turn on device
   code sign-in for Codex in their ChatGPT security settings, and you
   start the login again. `codex login status` says when it has gone
   through. The sign-in is saved in `~/.codex/auth.json`, the
   contributor's credential: never print, copy or commit it.
3. **Run each checker** with its brief on standard input:

   ```
   codex exec --ephemeral -s workspace-write -C <clone> -m <model id> \
     -c model_reasoning_effort=<level> --json -o <reply file> - < <brief>
   ```

   `-m` forces the model, and that id goes in the step's `models`;
   `codex debug models` lists the ids and efforts the account has. Set
   the effort too: the default model's default was low on 14 October
   2026. An unknown level fails with the list the server accepts, which
   on that day was none, minimal, low, medium, high, xhigh and max.
   When the contributor named Codex and no model or effort, do not ask:
   take the strongest model the account lists that
   `python3 kit/scripts/models.py` shows as proven, at `medium`. If the
   plan's usage runs down before the checkers finish, go on with the
   next proven model down, and record both ids. On 5 November 2026 an
   account on ChatGPT's $20-a-month plan had gpt-6-astra as its
   strongest, with the highest-numbered gpt-6.x-sol beneath it, and at
   `medium` a sample of 60 comments ran to its end on that plan.
   `workspace-write` lets the checker write its verdicts in the clone,
   and `-o` keeps its last reply. A prompt given as an argument needs
   `</dev/null` after it, because `codex exec` also reads standard input
   when that is not a terminal. Outside a git repository it needs
   `--skip-git-repo-check`.

## Finishing

The last skill of every run is `kit/skills/core/80-retro`: which skill text
changed what the run did, where the kit fell short, and the smallest diff
that would have saved the next contributor the trouble. A script that
catches the failure comes first, and a skill takes what would otherwise
go wrong unnoticed. Make the edits to `kit/` in the same branch and
describe them in `games/<platform>/<slug>/kit-feedback.md`. That is how
the kit improves.

What needs a maintainer's decision, and so was not changed, goes to the
issue tracker: one issue per ask, labelled `kit-ask`, the maintainers'
one inbox. Put `<!-- kit-ask -->` in the body as well: a label from an
author without triage access is dropped, and the marker makes the
repository add it. Filing needs the same yes as opening the pull
request. A run without that yes, or that cannot file (a cloud session on
the contributor's fork never can), writes each ask in full in
`kit-feedback.md` instead, and the repository files them when the pull
request merges (`kit/skills/core/80-retro`).
