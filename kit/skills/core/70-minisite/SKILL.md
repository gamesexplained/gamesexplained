---
name: 70-minisite
description: Build the game's minisite. The Overview (index.html), the game, its makers and its reception, compiled from sources it links and linked into the other tabs; the "How it works" page (how-it-works.html) from symbols.json, facts.md and the reference images; the Discoveries tab of secrets, quirks and bugs; the listing behind the Source code tab; the Levels or Maps tab for a game with more than one level; the Graphics tab for a game with things that move; an optional Play tab. Interactivity first and the best of it high on the page, evidence beside every claim, copy written last under the house style.
---

# The minisite

The minisite is the deliverable: a small site that explains the game, where
the writing is the spine but anything that explains the game can live
(widgets, level browsers, tune players, even a full JavaScript port of the
game itself). Build what helps the reader understand it. The pages
start from what the analysis found ("Plan the explanation"), and the
finished site goes on to a reader who wrote none of it
(`kit/skills/core/75-review`).

Every game is a small site with the same tabs in the same order:
**Overview** (`index.html`, authored, what surrounds the game: its
backstory, its makers and its reception, from sources it links:
[overview.md](overview.md)), **How it
works** (`how-it-works.html`, authored), **Play** (`play.html`, authored, only
when a JavaScript version exists), **Discoveries** (`discoveries.html`,
authored, the secrets, quirks and bugs), **Levels** or **Maps**
(`levels.html`, authored, for every game with more than one level, map,
room, stage or screen; "Maps or levels", below, names it), **Graphics**
(`graphics.html`, authored, for every game with things that move;
"Graphics", below), **Source code** (`source.html`, generated from `listing.json`), **About** (generated from `game.json`, `features.md` and git).
`kit/scripts/build.py` assembles them; you write the authored ones.
`facts.md`, `cheats.md` and `orientation.md` stay in the repository and
no tab shows them, so what a reader should see from them goes on an
authored page, in copy: always a cheat the player enters in the game
itself (a word typed, keys held, a code), as players look for those. A
game that needs other tabs lists all of its tabs as `[file, label]` pairs
in `game.json`'s `"tabs"`; the build publishes the pages named there and
warns about any other `.html` in the folder. The bar always opens with
`index.html`, How it works, Play and Discoveries and closes with Source
code and About; the list orders the tabs between. Without a list, the
build names `index.html` Overview when `how-it-works.html` is beside it,
and How it works when it is not, as on a game made before the Overview.

When merging or renaming a page, keep its old URL in `game.json`'s
`"redirects"`, for example `{"old.html": "levels.html#area-name"}`. The target
must be a published tab. The build creates a small forwarding page outside
the tab bar; it carries the visitor's query and fragment to the target.
A section moved to another tab keeps its old link the same way,
`{"index.html#quirks": "discoveries.html#quirks"}`, because links to a
section are passed around: the page it left sends the link on, and the
build fails if the section is still there or the target is not.
Check an old bookmark as well as the new tab links in the browser.

Write a routine, table or variable by its label, `<code>choose_way</code>`,
not by its address: a reader follows a name through the text, and an
address tells them nothing. The build links each label in a `<code>` of its
own to its row on the Source tab, with the address on hover, and stops at a
word of two or more joined by `_` that names nothing in the listing, the
name a rename left behind; a word like that which is not one of the game's
labels (another program's name, an opcode) is written
`<code data-nolink>`. A script that writes a chip gives it the link
itself, `<a href="source.html#choose_way" title="$1CAD">`, and the build
checks that link the same way. An address belongs in the text where the
sentence is about memory rather than what the bytes are: a range, where
something sits, a byte to patch, a chip register, an address in another
game. Where the label at an address names less than the sentence means
(the first of a run of records), give the address and say how the rest
follow. `check_listing.py` refuses an address in a sentence about the
code where the listing has a name for it, and `names.py --write` puts
the names in; an address it flags that the sentence needs is written
`<code data-address>$1CAD</code>`, which still opens the Source tab.

Every `$XXXX` inside a `<code>` element on any tab becomes a link into the
Source tab, so write addresses in code spans and the evidence links itself.
A value in hex that is no address, a sound's frequency say, is written
`<code data-nolink>$1414</code>`, or it links to whatever the listing
holds at that address. A chip that links is dark and one that does not is
light, so the reader can tell the two apart.
One the listing holds no record of (a chip register, a stretch the coverage
leaves out, another part's address) opens the Source tab on a note saying
so. `build.py --addresses` lists them page by page: a chip register can
stay, but an address of the wrong part, or one the listing should hold, is
a mistake to fix. In a BASIC listing every address is inside some line,
so a wrong one opens on the wrong line with no note; the list marks a
link past a line's first byte "(inside a line)", and a line is cited by
its first byte.

# The How it works page

Audience: technical gamers who love game design and want to know how the
game works, and who do not read assembly. Assembly is evidence, shown
beside the claim; the explanation is in terms of what the player sees.

**Interactivity should explain something.** Let the reader step a
mechanic, compare outcomes, explore a map, or hear a sound in context.
For each widget, name what the reader changes and what they will learn
from the result. A picture, an animation, or prose can serve a section
on its own; add a control when it gives the reader a useful experiment.

## Plan the explanation

Start with the leads, because a run's best findings can sit in its
notes and never reach a page (`kit/lessons/2026-11-16-leads-left-in-notes.md`).
Read `features.md`, `facts.md`, `cheats.md`, `orientation.md` and
`media.json`, and list in `work/minisite-plan.md` every finding a player
who finished the game would not know:

- a bug, or a state the code accepts that its programmer never meant
  anyone to reach;
- cut content: shapes, rooms, tunes, text or code that nothing reaches,
  including whatever the notes call retained, spare or unreferenced;
- a place where the code differs from the instructions, the manual or
  another version of the game;
- one case handled differently from the rest: an enemy with its own
  counter, a room drawn another way, a combination of keys the
  instructions leave out.

Give each lead its outcome: the Discoveries or How it works section that
shows it, or a line on why it stays a lead (not yet verified, or not
reached in normal play: "Discoveries", below). A note that reads like
housekeeping, a "retained" table or a counter with a different value,
is often the best thing in the game, so none is dropped without its
line. The list, each lead with its outcome, goes in the pull request's
description, and the leads that stay go in `TODO.md`.

Find out from the code whether the game can be finished, since a test
run rarely plays to the end. When it has an intended ending that rewards
the player with a picture or an animation that nothing else in the game
shows, put that reward on the minisite, drawn or played from the game's
own data, on whichever tab it fits best: most readers never finished the
game, so it is often the one part of it they have never seen.

Then outline the pages in the same file. For each proposed section, name
the reader's question, the verified finding that answers it, its
consequence during play, and the example or demonstration that will
make it clear, with the supporting fact or routine. An implication not
yet checked is a question to verify, not a finding to publish. Place the
strongest findings as high as their context allows, and explain the
ordinary behaviour well even when the game yields no secrets.

The outline is a working aid, not a quota of sections. Select detail for
what it teaches, and leave research process in the notes. A finished
page with a fitting explanation or interaction (the worked examples in
[`75-review/reader.md`](../75-review/reader.md)) lends its pattern, not its
structure. Write the final prose after the demonstrations work.

## Design the demonstrations

- **Use actions the reader understands.** Let them move a character,
  place a target, throw an object, or step a decision when those actions
  explain the rule. Sliders suit quantities such as time or score. A
  rule about movement shows the figures moving on a piece of the map,
  not their distances as numbers.
- **Start with an informative case.** Show the relevant objects and an
  outcome on arrival or after one obvious action. Make the controls and
  the meaning of colours clear. Provide a contrasting case or boundary
  that shows why the rule matters, without requiring a lucky combination
  of settings. Keep mobile and keyboard use practical.
- **Show cause and consequence together.** A decision shows the
  situation, the choice the code makes and why. A formula shows a worked
  result. A sound can sit beside the event or message it
  accompanies. Label the inputs, result, and units in the reader's terms.
- **Choose a useful view of a collection.** Show related moving figures
  together when comparison is the point. Use a picker for a large set
  that needs exploration. Explain what a pose, picture, or sound does
  in the game, and make animation visible without a search for settings.
- **Keep the demonstration faithful.** Verify its rules as described
  under "Building it". When it leaves out something that changes what a
  reader would conclude (the walls, the real speed), its caption says
  what. A mechanic demo can be small; it need not become a full Play
  port.

## Sections

Not every game has every section below, and they are in no order: each
page chooses its own ("The order", below). What the game is, who made it
and how it was received open the Overview (`overview.md`), not this page. The sound is the exception: a game with music gets its player,
at every tier above Bronze.
It is a starting set, not a form: the page is open to any structure that
works for this game, any number of sections at any depth. The agent
develops what is interesting and cuts what does not serve the explanation
before Silver. Human curation can refine it further. What stays fixed is
the tab bar, the address links into the Source tab, and the house style
in `kit/style.md`.

- **One frame, rebuilt from memory.** Draw the play screen from memory
   with the page's own code, not a screenshot. It proves the data is
   understood and it is the base for overlays. A screen whose video
   registers change during the frame (a split by interrupts, which often
   moves the sprite pointers too) draws the wrong picture from one read
   of them, so record the whole frame where the platform can, and draw
   with the site's library for the machine
   (`kit/skills/<platform>/steps`, "frame"). The comparison that counts
   the pixels that differ from the emulator's picture of the same frame
   is the drawing's test, and its count goes in `facts.md`. The caption
   says what the frame shows. Where the drawing differs from the game in
   a way the reader would notice, it says what differs and why: a row the
   game draws from the machine's ROM, a picture the game changes while the
   screen is being drawn. If the renderer lacks something the game does,
   extend it in the site's library and in its test, so that the next game
   has it too.
- **The player and the enemies.** What they are drawn with (character
   graphics, sprites, both), how they move, how they collide, shown on
   one of them, with a link to the Graphics tab, where every shape is
   drawn (below).
- **Controls.** What the game reads and how, including anything the
   manual never mentioned.
- **Levels and data.** Where the level lives and what format, shown on
   one level, with a link to the Levels or Maps tab, where every level is
   drawn (below). If placement is procedural, show the rule and let the
   reader roll it.
- **Enemy movement and AI.** The actual decision rule, steppable.
- **Progression and difficulty.** The tables, as tables, and what they
   do to play.
- **The sound.** The player for the stored tunes and effects, tied to
   the bytes that produce each note. When the game has music, the player
   is required, with a button for every tune the game stores, unused
   ones too: a run that names the music driver and leaves the player to
   `TODO.md` has not built the page. A tune the loader plays while the
   game loads gets its button here too, played from the bytes
   `media.json` found on the tape or disk (`12-media`), with its driver
   and data embedded in the page, since no listing holds them. It plays through the site's model
   of the machine's sound chip, and what drives the model is the game's
   own music: its driver ported, or run on the kit's processor, on the
   page or ahead of time into a recording of what it wrote to the chip,
   which a test beside the page makes again from the listing. The game's
   own driver run on the kit's processor counts as a port, its code and
   tables embedded in the page as data like any widget's. Music the
   machine's own ROM plays for the game, from a queue the game fills, is
   recorded at the chip in the emulator. The platform's steps skill names
   the model and how its pages drive it (`kit/skills/<platform>/steps`,
   "sound"). Say in the caption what the reader hears: the game's own
   tune, from its own driver. How it was checked against the game goes
   in the test's header and `facts.md`. Say beside a sound below about 100 Hz that laptop
   and phone speakers barely play it: a reader who hears nothing reports
   it missing. Before believing such a report, render the writes through
   the model in node and measure the output. In the text, say what is
   unusual about the game's sound, such as two drivers or a tune timed
   apart from the frame, and leave out what nearly every game does, such
   as one driver for all its music: a reader learns nothing from it.
- **Secrets, quirks and bugs.** These have a tab of their own,
   Discoveries (below). A section here whose mechanic leads to one links
   to it.

## The order

The order serves the explanation and the reader's attention at once. A
section should not lean on one that comes after it, and attention is
highest at the top of the page and falls with every screen, so the best
thing on the page goes as high as the explanation lets it. The page's
order is its own, chosen for this game: no two games have the same best
thing, and no two pages need the same shape.

The reader arrives from the Overview knowing what the game is, so the
page opens on the best thing it has. In the outline, choose
the one or two things a reader would most regret missing; once the
widgets work, check that they deliver that promise. They are often
things that move or make a sound:
a tune player, a map to scrub through, a replay of the game playing.
Sound effects are among them: their player goes straight after the
music's, not at the foot of the page, where few readers reach it
(games/c64/speedball, games/c64/power-drift). Move each into the two or
three sections after the opening, as far as the sections it relies on
allow, and read the moved section again for anything it now mentions
before the page has explained it. No other
section has a fixed place, not even the rebuilt frame: it is a natural
first look inside, the establishing shot, but a page whose best thing is
its music or its maps can put that first instead.

## Building it

- Each page is one self-contained file. Inline CSS and JavaScript; no
  build step; external resources only for fonts. It must open from disk,
  all but the widgets built on the site's shared scripts, which say so
  when the script is missing. Test for a script with
  `typeof Name === 'undefined'`, never `window.Name`: a script's
  top-level `const`, `let` or `class` is no property of `window`, so the
  widget says its script is missing when it is loaded.
- Any page may use the site's shared scripts. Each machine has a library
  that draws its glyphs and screens and rebuilds the game image from
  `listing.json`, so a page draws from the bytes the Source tab shows,
  and a model of its sound chip (`kit/skills/<platform>/steps`, "page"
  and "sound"). `../../lib/cpu6502.js` is the kit's 6502 simulator,
  `kit/cpu/cpu6502.js`, as `C64Cpu`, for a widget that runs the game's
  own code on the listing's bytes. A page never carries a processor of
  its own, and a test hands a block the same one with `g.lib('cpu6502')`
  (`kit/scripts/port_check.js`). Those work only in the built site,
  served as in "Check it in a browser" below. A widget the next game could use as it is belongs
  there, not in the page. One that grew inside a page moves there with a
  test that the page still gives the same result.
- A page draws from the listing through its machine library's loader,
  such as `C64.load('listing.json')`, or `parts/<id>/listing.json` for a part,
  fetches the whole listing, one download the browser caches for every
  tab of the game, the Source tab included.
- Only a game whose listing is withheld (`"publish_source": false`)
  names the pieces of the listing a page reads, because the site serves
  none of it: `<script type="application/json"
  data-listing="listing.json">["charset", "$4000-$43FF"]</script>`, a
  label standing for its record and those after it up to the next label.
  The build puts those records in the page with their addresses, types,
  labels and bytes, and the loaders read them in place of a fetch
  (`kit/scripts/build.py`, `embed_listings`). A byte the pieces leave out
  reads as 0 with no error: a picture drawn black, text drawn as `@`. So
  copy the game's `listing.json` into its folder under `_site/`, open each
  built page with `?listing-reads` after its address and exercise every
  widget, a slider through its values for each choice of the menu beside
  it, and let every animation run its course: the console then names
  each byte and label the page read that its pieces leave out, with the
  line that read it, as the list to add (`site/lib/listing-reads.js`). Do
  it again whenever a widget changes, and after merging `main` into a
  branch that changed one.
- The build publishes the authored pages, `listing.json`, `symbols.json`
  and `reference/`, and nothing else from the game folder; for a game
  whose `game.json` has `"publish_source": false`, neither JSON file. A
  link to any other file would build and then fail in the reader's
  browser, so `build.py` stops on one. It reads every `src=` and `href=` in the page,
  the comments of an inlined script included, so a comment that names a
  file should not put it in an attribute.
- The built page also loads the site's stylesheet, `site/lib/site.css`,
  which has class names of its own (`.strip` is one). A page class with
  the same name picks up its rules and the layout breaks only in the
  built site. `check_docs.py` fails on a class the page's styles (its
  `<style>` or its own stylesheet) share with `site.css`, unless the rule
  is the site's copied word for word or one of the template's. Prefix the
  page's own classes and it never comes up.
- Buttons, menus, fields and sliders take their look from `site.css`, so
  a reader meets the same controls on every game. A page's rules for them
  give size and place only (padding, widths, gaps, font size); a state of
  the page's own, a key held or a tune playing, is drawn with
  `var(--btn-on-bg)`, `var(--btn-on-ink)` and `var(--btn-on-line)`. Where
  the buttons are the picture (a keyboard, a joystick, swatches, a map
  grid), mark the widget's container `data-own-look` and put
  `[data-own-look]` in its rules' selectors. `check_docs.py` fails any
  other rule that colours, borders, rounds or sets the typeface of a
  control.
- Start from the template's pages, `kit/template/index.html` (the
  Overview) and `kit/template/how-it-works.html`, for the design tokens
  and layout.
  Keep its `<!-- tabs -->` marker first in the body, above the header; the
  build puts the tab bar there, so a marker lower down moves the bar down.
  A finished example to borrow patterns from is any Gold game in `games/`:
  canvas renderers for character sets and screens, Web Audio note
  players, table explorers.
- Keep every section a top-level `<section>` with the template's label
  line (`<p class="fig">01 · label</p>`) and an `<h2>` heading, on the
  Discoveries, Play, `levels.html` and `graphics.html` pages too. The build lists each
  page's sections in its left margin by their headings (any further
  `<h2>` gets an entry of its own, and so does a section or heading the
  page's script adds), so the headings are what a reader scans to choose
  where to go. A heading that begins `Bug:`, `Secret:`, `Music:` or
  `Sound:`, or is one of those words alone, is tagged in that list, and
  nothing else is: the word is the only way to get a tag. Head the
  section about the tunes `Music:` and the one about sound effects
  `Sound:`. A section off the screen is skipped,
  not laid out or painted (`section.cv` in `site.css`), which makes each
  section a box its contents stay inside: nothing in it can be
  `position: fixed`, and nothing it shows, a tooltip or a pop-up, can
  reach more than 200px past its edges.
- Give each section an `id` of its own, and keep it when the section is
  reworded or moved: readers' reactions to a section are counted by its
  page and that id, and a section without one is given an id made from
  its label line (or its heading), so rewording that starts its count
  again. Write it in letters, digits, `_`, `.` and `-`, at most 80
  characters: the counter takes no other, and the build stops on an id
  it would refuse.
- Embed the data a widget needs in the page: extracted character set,
  level data, tables, tune bytes, the pictures a viewer shows. That is
  not what "No binaries" (`AGENTS.md`) forbids, which is files holding
  the game or the machine whole. Small excerpts for commentary; never the
  program. Data the game fetches into a buffer during play, a portrait
  for each fight or a tune for each room, goes in the page that shows
  it, from the game's own loads in the emulator, and not into a part made
  to hold it (`15-parts`).
- A game can read the machine's ROM as data: a table, or code used as
  noise. When a mechanic on the page depends on it, embed only the bytes
  the game reads, or the values it computes from them, and never the
  whole ROM. Read them from the ROM the emulator runs, not from memory,
  and say beside the widget which ROM, which revision and which addresses
  they came from. If the emulator has other revisions of that ROM,
  compare the same addresses: when they differ, the mechanic differs
  between machines, and the page says so.
- Every claim shows its evidence: the table, the bytes, the register, the
  screenshot from `reference/`.
- A table of bare text is a flag. Ask what the reader could see in it
  instead of read: the picture of each thing a row names (its sprite,
  tile or icon, drawn from the game's own data in its colours), a bar
  for a number, a dot on the map for a place. Put it in the row beside
  the text, as the terrain, creature and spell tables of
  `games/spectrum/lords-of-chaos/index.html` do (pull request #751).
- A map or screen a page draws from the game's data takes its character
  set, colour mode and shared colours from the registers the game sets for
  that band of the screen, read off a recorded frame, not from the
  comments: a test that matches only the screen codes passes with the
  wrong font or mode. Hold the drawing's sources to the frame's registers
  in its test, or compare its pixels with the emulator's picture.
- A widget that runs a mechanic is a claim too. Port the routine, then
  test the port against the game itself before it goes on the page:
  against a pass-by-pass trace of the game's own variables recorded in
  the emulator (the platform's tool notes say how) while the mechanic
  runs, its objects alive and its counters moving, since a trace taken
  between waves passes any port (`60-verify`, "A test must contain cases
  that have to succeed"); or, for a routine that
  only computes, against the original code run in the kit's simulator
  for the machine's processor on the snapshot's memory. Write node tests that do the comparison, and say
  in `facts.md` how it was checked; the caption says what the widget
  shows, since the reader came for the game. A test that needs only the committed
  listing goes beside the page as `test_<what>.js`, where CI runs it, and
  takes the port from the page itself, so the two cannot drift apart:
  `kit/scripts/port_check.js` cuts the block out, runs it and gives the
  listing's memory, and `kit/scripts/port_check.py` does the same for a
  test whose simulator is in Python. Open the block with a line
  `/* name */`, or end a function inside the page's own script with a
  line `// end of name`; the header is the manual. When more than one
  page carries the block, `g.sameBlock(name)` fails when any copy
  differs, so a page that gains a copy is checked without a change to
  the test. A page that draws with the Play tab's port carries a copy of
  each file of it the page needs, in a `<script>` that opens with the
  file's path from the game's folder, `/* port/src/core.js */`.
  `python3 kit/scripts/port_pages.py <game folder>` writes each file into
  every block that names it, an empty block included; run it again after
  any change to the port, since the build stops on a copy that differs
  from its file, which would show code the lockstep never ran. Use the kit's simulator rather than writing one
  (`kit/skills/<platform>/steps`, "simulator"); its header is the
  manual. For random cases in
  JavaScript, a generator written `seed * 1103515245 + 12345` overflows the
  doubles' 53 bits and loses its low bits, so its "random" inputs repeat far
  sooner than they seem to; use `Math.imul(seed, 1103515245)` or xorshift. A trace is a copy of game memory, so it
  and the tests that read it stay in the game's gitignored `work/`, like
  the snapshots.
  Porting is work that splits well across agents: one mechanic each, each
  with its own trace and its own files.
  **Sweep the whole input space, not a few plausible values.** A port that
  is right on the game's own numbers can still be wrong at the edges of the
  arithmetic. Run the routine and the port over every boundary value of each
  input register, plus a few hundred random ones, and record in `facts.md`
  how many cases there were. One port of a shift-and-add masked its accumulator
  to 16 bits *before* taking the carry out of the top for the routine's
  final fold, so the carry was always zero: it agreed with the game on the
  page's own inputs and returned 29 where the routine returns 285. A sweep
  of 789 cases found it in one run; reading the two implementations side by
  side had not.
  **Start each case where the game starts it, and feed it what the page
  feeds it.** Every value the test sets before it calls the routine, a
  flag, a timer, the frame a request arrives on, is a case of its own
  choosing, and the port is checked only for that choice. List what the
  routine reads that the test sets, and take each from where the game sets
  it (the object's spawn record, the routine that resets it) and from where
  the page sends it (its own button data). One sound driver's port matched
  the game on 99,762 calls while every effect button on its page stayed
  silent: the test asked a frame after the mode change, and the page on the
  same frame. One animation port matched the engine on every script while
  the page ran two enemies that stand still until shot: the test started
  every object running, and their spawn records start them stopped.
  The page's own state counts the same way: before a widget calls the
  routine, do what the game's code does before it calls it (a table it
  builds from the map, squares it clears, a level it finishes), the way
  the game does it. One blast widget, its routine in lockstep with the
  game, ran on the map as the tape loads it, and its readout turned a
  bush into a unit and a square for placing units into an object: the
  map no player ever plays on.
- **Draw from the memory the game draws from.** A renderer fed from the
  listing reads the hand-over image, and a game that swaps character
  shapes per area or per level has different glyphs there than in play:
  one map drawn that way showed letters where the stalactites belong.
  Compare the character set and the colour table of the hand-over with a
  play snapshot, and embed the bytes that differ for the state the
  picture claims to show.
- Reference images go in `reference/`; the page refers to them by
  relative path from the game folder (`reference/<name>.png`).
- **A game of several parts** (`15-parts`) gets a Source page for each
  part that has a listing, `source-<id>.html`, with the parts named above
  the listing and a control beside it that steps from one to the next.
  `source.html` is the first part's. The build makes these; the page's
  part is to say which part an address belongs to. The site links a bare
  `<code>$1234</code>` to `source.html`, so put `data-part="<id>"` on the
  section (or any element) whose addresses are one part's, and
  `data-part=""` where they are several parts' and should link nowhere.
  Write a link by the part's own page, `source-<id>.html#1234`, never
  `source.html#1234`: the first part changes when a part is added before
  it. A part that lies over another is shown laid over it, its own rows
  marked. The About tab keeps one map of memory, as for any game:
  the part the others are loaded over, with what they load marked as
  varying with the part. An About layout of the game's own writes
  `{{data_links}}` where the symbol maps and listings are named.
- **Stepping through things of one kind**, the rooms of a levels page as
  much as the parts of a game, uses one control: the one before, a list
  of them all, the one after. Write it as the build writes the parts'
  (`<div class="pick">`, a `step` either side of a `select`; `site.css`
  styles it), so the reader meets the same control on every page.

## Copy

Write the copy **last**, under `kit/style.md`, from the outline and the
working demonstrations. It takes three steps: a draft, the lint, and one
edit. An agent reads a rule list once and drifts back to its own voice
while it drafts, so the lint and the edit are where the house style
lands.

**Draft** each page for its reader from the start. Each section answers
the question the outline gave it with the finding, its consequence
during play and the example, so the depth is written in rather than
added later (`kit/style.md`, "Depth and clarity"). Write to the sentence
rules (`kit/style.md`, "Sentences"). Check any claim the outline did not
have before keeping it. Then commit the pages, so that `git diff` puts
each sentence the edit changes beside the one it replaced.

**Lint** the pages:

```
python3 kit/scripts/copy_lint.py games/<platform>/<slug>
```

It prints each sentence that breaks a rule a pattern can catch: a dash
joining two clauses, a sentence that announces the next one, an
instruction to the reader, "it's not X, it's Y", "no X" or "nothing"
in place of a thing ("nothing reads it", "found by no player"), a hype
word, and "pay" for points ("a star pays 500"). Fix each line it
prints, or keep it for a reason you can state. It skips the game's own
words in a
`<blockquote>` or `<q>`, in quotation marks or in capitals; mark any
other quotation with `data-copy-lint="off"`. It cannot see the strings a
widget writes from script, so the edit reads those. Run it again after
the edit.

**Edit** each authored page once, paragraph by paragraph, for what a
pattern cannot catch. The Source tab stays as it is, since its reader
came for the code.

1. Give every paragraph its purpose, in a line written to yourself
   (`kit/style.md`, "Paragraphs"). First check that purpose against the
   page's subtitle and the section's heading, and move the paragraph to
   the tab or section it serves if it serves another. Then read each
   sentence against it. Move or cut any sentence that serves another
   point, however interesting; split a paragraph whose purpose needs an
   "and"; put the point first or last; reorder sentences until each
   opens with something the last one gave the reader; and replace any
   "it" that could mean more than one thing. Do this first, before
   polishing sentences that are about to move.
2. Read each heading for a list: two or more things joined by commas or
   "and", with no verb saying what they do, is an inventory of the
   section ("Five digits, one key and one column: how the bomb is
   defused"). Rewrite it as the one finding, or as the plain name of
   the subject, never a tautology ("Every character is a character").
   Then read each heading alone, as the section list shows it, and
   wherever it needs the section to make sense ("Secret: the dungeon's
   hawk can be killed, the palace's only driven off"), put back the
   words it squeezed out: who acts, on what, with a plain verb
   (`kit/style.md`, "Section headings").
3. Collapse triplets written for rhythm into a plain list or two
   sentences. Three genuine items are fine; three arranged for a
   drumbeat are not.
4. Read each sentence for compression, which a pattern cannot catch
   (`kit/style.md`, "Sentences"): a phrase made up for the page; a
   thing given a person's verb; a noun used as a verb; a subject held
   apart from its verb; a "that" left out; a term used before the page
   explains it, since a reader can open any tab first; two names for one
   thing; a passive that hides who acts; a stack of nouns. Length is not
   the test: rewrite the sentence a reader would have to read twice,
   long or short. Keep the code, the addresses and the numbers, which
   are the evidence.
5. Read the standfirst, the captions, the table cells and the text the
   widgets write. They are copy too, and follow `kit/style.md` like the
   rest.
6. Check the diff sentence by sentence against the draft. Every fact the
   draft gave (a number, a name, an address, a condition, a cause) is
   still on the page, and every explanation added is true. Put back what
   was lost, and check what was added against `facts.md` and the
   platform reference.

Before/after, from real drafts:

- "Using the font for graphics is a classic C64 move — it costs almost no
  memory and the hardware draws it for free."
  → "Using the font for graphics costs almost no memory, and the hardware
  draws it for free."
- "Not a screenshot — a reconstruction."
  → "A reconstruction, not a screenshot."
- "That's the whole renderer — there is no interpolation, no sprite
  multiplexing, no in-between frames."
  → "That's the whole renderer. There is no interpolation, no sprite
  multiplexing and no in-between frames."
- "Listen to the last note: it's held twice as long as the rest."
  → "The last note is held twice as long as the rest."
- A story paragraph doing four jobs: the plot, where it is set, who else is
  there, and why one enemy looks the way it does (a licensing detail placed
  in the middle of the plot).
  → Two paragraphs. The first is the plot, each sentence the cause of the
  next: what was stolen, why the villain needs the place, what the hero is
  sent to do. The second is who else is there, ending on that enemy and
  why it looks the way it does.

Set `copy` in `game.json` honestly: `agent-draft` when the agent wrote it
and no human has read it yet, `agent` once a human has read it and left it
as it was, `human-edited` when a human changed it, `human` when a human
wrote it. An unattended run ends at `agent-draft` and at Silver. Gold is
a human going through it section by section, whether or not that changes
anything: `agent` records a pass that found nothing to cut or add.

The page is titled with the game's name and nothing else, in both the
`<title>` and the `<h1>`, with the year and publisher in the
eyebrow above it. Readers arrive looking for a game, and a headline in
place of the name hides it in a tab, a search result and a link. Say the
interesting thing in the standfirst under the title, where the template
puts it, and in the section headings. The standfirst is yours to write,
a sentence or two, with the rest of the copy: leave it neither empty nor
for the contributor. The home page shows it on the game's card unless
`game.json` has a `blurb`, and the Gold pass may rewrite it.

## Discoveries

Secrets, quirks and bugs are the best part of the minisite: things a
player who finished the game would not know, each verified live, with the
evidence beside it, one section each. Head each one `Secret:` or `Bug:`
with the finding in the heading, so the section list tags it, and put the
best first. Where a discovery rests on a mechanic the How it works page
explains, link to that section rather than explaining it again.

A `Bug:` is shown happening in a state normal play reaches: spend a few
minutes reproducing it from the start of its level with input, as
`60-verify` proves reachability. A bug only a forced setup has shown (a
poked variable, a routine called directly) is a lead: it stays in
`facts.md` with the setup that showed it and gets no section, so the
page never hedges about whether ordinary play meets it.

One kind deserves a special look: a state the code accepts but the
programmer never meant anyone to reach (the open questions `50-coverage`
notes and `60-verify`, "What a test lets through", settles). It is classic
tool-assisted-speedrun material, invisible in play and plain in the
listing. Landing while climbing, and scoring more for it, is one. When
you find one, do not stop at the poke: prove a player could get there
(`60-verify`, reachability), and build the section around a stepper the
reader can walk through. It is one kind of discovery among several.

Another is what the game left on its media and never loads: each
`unused` item in `media.json` (`12-media`). A
monster no script sends, a level no door leads to or a tune nothing
plays is cut content; show it, drawn or played from its bytes, beside
the search that found nothing loads it. The developers' tools and
leftover sectors are worth a line when they say how the game was made.

How the game's loader, unpacker or protection works is not a discovery
and gets no section on any page: its paragraph stays in
`orientation.md`. A secret found inside one still counts, a message to
crackers or a name in the loading picture, told as the secret and not
as a tour of the loader. The loading picture and the loading tune are
not the loader's workings and are always shown: the picture on the
Graphics tab and the tune with "The sound".

When the run found none, leave the tab out and say so in
`agent-history.md`.

## Maps or levels

A game with more than one level, map, room, stage or screen gets this
tab: a shooter's stages, a platformer's rooms, an adventure's map, a
puzzle game's boards, the bonus stages between levels. Draw every one
of them as a picture from the extracted bytes, with the per-level
parameter tables beside them, and reuse the How it works page's
renderers. A scrolling level is drawn whole, or scrolled at the game's
speed. The How it works page keeps the format, shown on one level, and
links here for the rest, so the levels are never a run of sections on
that page.

Leave the tab out only when every level is the same screen (one arena,
or one board whose contents a table changes), and say why in
`agent-history.md`.

Name the tab in one word for what it draws, in `game.json`'s
`"levels_tab"` (or as its label in `"tabs"`, for a game that lists its
tabs): **Levels** for a game played level by level, stage by stage or
board by board, **Maps** for places the player explores, **Map** when
they are one world. Another word, such as Rooms or Arenas, only when
neither fits, and never the two joined: each tab in the bar is one thing.
The build warns about a `levels.html` with no name and calls it Levels.

## Graphics

A game with things that move gets this tab at every tier above Bronze,
like the music player, since a reader sees at a glance what a table of
addresses only lists, and a viewer that asks for every frame finds the
shapes the listing missed. A run that describes the shapes in a table,
or leaves the pictures to `TODO.md`, has not built the page.

The tab opens with the viewer: every shape the game stores for the
things that move (the player, the enemies, the shots, the pickups,
unused ones too), drawn from the listing's bytes in the game's colours.
A shape the game animates plays at the game's rate, from its own
animation tables, and is not drawn again as a still on a sheet, since
a second copy of what the reader has just watched tells them nothing.
Stills go on one sheet or behind one control ("Stepping through things
of one kind", above) only where they show what nothing on the page
moves: shapes the game never animates (games/c64/shadowfire), the
pieces an animation is put together from (games/c64/kane), and the
unused shapes, in a small group of their own. A shape the game paints
into the screen itself is drawn by the game's own routine on the kit's
processor, or by a port of it. A 3D game's models are drawn the way the
game draws them, edge by edge or face by face, and turn when the reader
drags them or presses the buttons beside them (games/c64/space-rogue,
`ships.html`). How the screen is built, its modes, character sets and
splits, follows the viewer on this tab.

The picture the tape or disk shows while the game loads is drawn on
this tab too, in a section of its own after the game's shapes. Readers
remember it, and the game has usually loaded over it, so no listing
holds it: draw it from the bytes `media.json` found on the medium
(`12-media`), embedded in the page as a picture's data, and name that
page in the items' answers (games/c64/shadowfire).

Name the tab in one word in `game.json`'s `"graphics_tab"` (or as its
label in `"tabs"`): **Graphics**, or a word for the cast when the cast
is what the tab is about, such as Fighters or Ships. The file is
`graphics.html` whatever the tab is called. Leave the tab out only when
nothing drawn moves (a text adventure, a board of fixed squares) and
the game has no loading picture, and say why in `agent-history.md`.

## Play

A behavioural port of the full game in JavaScript, built from the
documented mechanics and the extracted data, not a transpile.

**The Play tab is always a port.** Never put the game's own code on the
page to run on a model of the machine, even when that would be quicker
and play exactly like the original. A port runs only if every routine in
it was understood, and the lockstep shows it does what the original does,
so it is new work that rests on the listing. The original code on an
emulator is the original product shipped again, and it plays the same
whether the listing is right or wrong. The maintainers have ruled on
this: do not offer the choice to the contributor. The game's own code
runs only in the tests, as the game the port is checked against (and a
music driver run on the kit's processor counts as a port, as "The
sound" above says).

This is a first-class part of the minisite, not an extra: a reader who
can play the game while reading how it works understands it better than
one who only reads. The page's mechanic widgets are usually the seed.
Omit the tab only if there is genuinely nothing playable to put on it.
Only Platinum needs the Play tab (`AGENTS.md`, "Definition of done"),
so it never blocks Silver or Gold.

Every Play tab that draws on a canvas offers the site's CRT screen, on
by default: load `../../lib/crt.js`, put a "📺 CRT screen" button with
`data-crt` and `aria-pressed="true"` in the page's bar, and call
`CRT.attach(canvas, { button })` once the canvas exists. It draws the
picture again on the GPU each time the page draws, so the page adds
nothing to its loop; the header of
`site/lib/crt.js` says what to pass for a picture scaled into the canvas
from another (`source`), one drawn at twice the size (`pixel`), and a
view at the screen's own resolution, which goes off when the CRT screen
goes on (`onChange`). `kit/scripts/test_crt_screen.js` fails a Play page that
leaves it out, and a CRT button on any page that starts unpressed.

Every Play tab whose game makes a sound offers the site's sound switch,
on by default: load `../../lib/sound.js`, put
`<button type="button" data-sound aria-pressed="true">🔊 Sound</button>`
in the page's bar, and call `Sound.attach(button, set)` with the page's
own `set(on)`, which starts or stops its sound and resolves to whether
it is on. A browser lets a page start sound only inside a click or a key
press, so the switch starts it at the viewer's first one and keeps the
viewer's choice for every Play tab; the page starts no sound of its own,
neither when its game starts nor in its key handlers.
`kit/scripts/test_sound_switch.js` fails a Play page that leaves it out.
The page hands its game's writes to the sound chip's model through the
site's live queue (`kit/skills/<platform>/steps`, "sound") and keeps no
queue of its own: the site's holds half a second, since a page's frames
come unevenly and the audio device can take 100 ms at once, and a
shorter queue runs dry and overflows by turns, which is heard as the
music skipping. `kit/scripts/test_live_sound.js` fails a Play page with
a queue of its own.

Every Play tab that draws on a canvas loads `../../lib/play-controls.js`
and calls `PlayControls.attach({ screen, canvas, bar })` once the two
switches above exist, `screen` being the element that holds the canvas
(the CRT screen puts its canvas in the same parent, so a bare canvas
gets a `<div>` round it). It moves the sound and CRT switches into a
row over the picture, adds Full screen after them, and carries the
screen, the row and the bar into full screen, so every Play tab keeps
its switches in the same place. It also marks `screen` and the thumb
joystick with `data-nav-clear`, so the floating Contents button steps
aside while either is in its corner of a phone's window; a Play tab whose screen is
not a canvas (an SVG, a text screen) puts that attribute on it itself.
A game played with a joystick passes
`pad: true` and an `onPad(bits)` that feeds the bits to the game as its
keys are fed: a touch screen then gets a thumb joystick under the
picture and a bigger one in full screen, and the page keeps no pad of
its own. A game played another way leaves the joystick off, since one
the game does not read only gets in the way. The page's text says
nothing about how the joystick or Full screen works, since each shows
what it does and a paragraph about them is one more for the reader to
skip. A page holds
the keys the player presses with `PlayControls.hold`: each stays down
for a least time of the game's own, a key tapped in the page's list
until the game has looked at the keys as well, and what is due is let go
at every refresh of the display by the holder itself, since a key let go
only after the game's frames or loops stays down through a screen that
runs none (`games/c64/castle-master`, `games/spectrum/driller`). The header of
`site/lib/play-controls.js` gives the bits and the other options.
No key of a Play tab is Right Ctrl, since a MacBook has none.
`kit/scripts/test_play_controls.js` fails a Play page that does not
attach it, a page with the joystick that keeps its own pad, a page
whose text explains the joystick or Full screen, a page that uses
Right Ctrl, and a page with a button that starts the game again.

A Play tab has no Start again or Reset button, since reloading the page
starts the game again. It has a Pause button only for a game whose
action goes on in time and that has no pause of its own: look in the
listing for a pause key, or a menu or screen that holds the game's clock,
before adding one, since a second pause beside the game's, or one on a
game that waits for the player, is a button that adds nothing. The loop
catches whatever a frame throws, says the port stopped and that
reloading the page starts it again, and goes no further.

Before you start one, read `play.md` beside this file: how to check the
port against the game's own demonstration, or against the game's code in
lockstep, pace it by the machine's clock, give it a level picker and the
chips it leans on. A game with a recorded route can play it on the page
(`kit/skills/core/65-inputs`, "Publish it"). A game whose speed rides on its render can also offer Fast CPU,
at 60 frames a second: `fast-cpu.md` beside it says how.

## Check it in a browser

The page is a visual, interactive artefact. `check_docs.py` and
`check_listing.py` read files; `build.py` assembles the site and checks
its links without opening a page. These checks cannot catch a blank
canvas, a widget that throws on load, or a collapsed layout. Browser
tests catch only the outcomes they assert.

So load it and look at it before calling this step done:

```
python3 kit/scripts/build.py
python3 -m http.server -d _site 8000
```

then open `http://127.0.0.1:8000/<platform>/<slug>/index.html`; if 8000
is taken, any free port will do. The agent
needs a browser it can screenshot and click: either a browser extension
that exposes the page to it, or a harness desktop app with a built-in browser. Without one you are writing a visual artefact blind.

When the session's browser connector lacks its bundled executable but Firefox
is already installed, the shared launcher offers `python3 kit/scripts/tools.py
browser`. It starts an isolated headless profile under `tools/firefox/`,
with the WebDriver BiDi endpoint at `ws://127.0.0.1:9222/session`.
Use a BiDi client to navigate, exercise controls and capture screenshots,
and record its name/version and Firefox package origin. With the kit's
Chromium in `tools/` (below) it starts that instead, with the DevTools
protocol at `http://127.0.0.1:9222`, which `shoot.js --cdp` drives.
`tools.py stop browser` stops only this clone's test browser. It downloads
nothing and does not use the contributor's personal browser session. See
`kit/INSTALL.md`, "Browser checks", for the tested host and containment.

`node kit/scripts/shoot.js <page url> <output prefix> --click` clicks every
button and steps every select, then saves one picture of each section,
scrolled into view first: a full-page screenshot is blank below the first
screen, because the page skips drawing a section off the screen. It prints
the console, exits 1 on an error, and with `?listing-reads` prints
`ListingReads.report()`. It needs Playwright and a Chromium:
`tools.py get-node` installs the client, and `tools.py get-chromium`,
with the contributor's yes, a headless Chromium in `tools/`
(`kit/INSTALL.md`, "Browser checks").

Check every canvas has drawn the intended scene, the console has no
errors (including withheld listing reads), and the rebuilt screen
matches a reference screenshot from `reference/`. Exercise every widget
from its initial state, including on a narrow screen, and check the
result its label and explanation promise.

Keep those outcomes in a browser check beside the page (a file whose
name ends in `-browser.js`, run through `kit/scripts/play_browser.js`,
whose `watchErrors` gathers the page's errors).
A click or a changed button label alone does not establish that a
demonstration works. Assert the relevant
visible result: a different rendered state, an object reaching the
expected place, or the displayed calculation. For sound, check the page's
actual selected input produces non-silent output as well as exercising
playback in the browser. A switch needs a scene its effect shows on,
or nothing changes for the check to see. For a repeating animation, sample over enough time to
observe distinct states; two samples can land on the same phase.
Pair the visible check with the rule's expected result, since changing
pixels alone does not show that it is right.

Then the finished site goes to `75-review`.

## Outputs

`index.html` opening cleanly from disk, loaded in a browser with every
widget exercised, its best thing high on the page; `discoveries.html`
with every secret, quirk and bug; `levels.html` with
every level, map or room drawn, or the line in `agent-history.md` saying
why the game has none; `graphics.html` with every shape the moving
things are drawn with, or the line saying why it has none; `listing.json` built and passing
`check_listing.py`; `game.json` with `copy` set; `build.py` producing the
minisite without errors; browser checks asserting the widgets' promised
results; the leads list, each lead with its outcome, for `75-review`
and the pull request.
