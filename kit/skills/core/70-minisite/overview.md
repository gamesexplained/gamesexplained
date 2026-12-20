# Overview: what surrounds the game

Read this when you write the Overview tab (`SKILL.md`, the tab list). The
Overview is `index.html`, the first tab. It holds what surrounds the
game: its backstory, the people who made it, how it was made and how it
was received. What the game does, and how its code does it, belongs to
How it works (`how-it-works.html`) and the other tabs, because those
tabs can show it working. When the Overview mentions a mechanic, a
level or a tune, it names it in a sentence and links to the tab that
shows it, and leaves the explaining there. The worked examples are
`games/c64/mercenary/index.html` and `games/c64/encounter/index.html`.

## What sets it apart

Two things make an Overview worth more than a wiki page or a magazine
retrospective, and every one does both:

- **It gathers what others wrote, and links back to every piece.** The
  material about a game is spread over interviews, diaries, magazines,
  the manual and other people's research. The Overview brings it
  together and links each fact to where it came from, so the reader can
  go to the original and its author keeps the credit and the visit. It
  is a guide to that material, not a copy of it: quote a sentence or two
  where the exact words matter, put the rest in your own words, and link
  the source beside it. A magazine page is linked, not reproduced.
- **Its prose leads into the rest of the site.** When a sentence
  mentions something another tab shows, it links there: a tune to its
  player, a level to the Levels tab, a bug to its Discoveries section, a
  mechanic to the How it works section and its widget, the game itself
  to the Play tab, a routine to the Source tab through its address in a
  `<code>` span. A review can say the game is hard; only this site can
  link that sentence to the table that makes it hard. A link to a
  section uses the id the built page gives it, and every link is
  checked in the built site.

## Sections

The page opens with the game. The rest are in no order, and a section
that has nothing to say is left out:

- **The game.** What the game is, for a reader who has never played it:
  its backstory, who you play, what you do, what ends a level and what
  happens after failure, in two or three short paragraphs that bring in the words the
  other tabs use. Show it with the title screen and the main character
  in play (the screenshots `20-features` saved in `reference/` usually
  serve), and keep the code out of it.
- **The people who made it.** Who they were, what they made before and
  after, and how they came to make this game, in their own words where
  they gave any.
- **How it was made.** What the makers said about building it: the
  tools, the time it took, what changed on the way.
- **How it was received.** What the magazines of the time said, with
  scores, a short quotation and the reviewer's name where the magazine
  gives it, and the game's later reputation where a reliable source
  states it.
- **Where the history meets the code.** A feature a preview promised
  that the code lacks or keeps unused; a name in the game that honours
  a person; a tool or a test left in; a claim by a maker or a magazine
  that the code confirms or contradicts. Only this site can show these,
  so they go as high as the page allows, and each links to the section
  of another tab that shows it. A table of what was said beside what
  the code does keeps only its most striking rows, about six at most: a
  claim the code contradicts, a promise it never keeps, a surprise
  behind the words. A claim the code simply bears out, or misses by a
  small count, stays off, because a long table of them tires the
  reader. Each cell is a sentence or two, and the heading and the lead
  say no more than the rows show.
- **Other people's work on it.** A fan's or a researcher's work on the
  game, such as a disassembly, a map, a remake or a history: who made
  it, when, what it found, and a link that invites the reader to go and
  explore it. A reader who enjoyed this page will enjoy theirs, and the
  site is built on the same kind of work.

A heading states the finding ("The game began as a flying demo with no
game in it"), as on every tab. The length follows the sources: a game
little was written about gets a short Overview, not padding.

## Sources

Trust them in this order:

1. the makers' own words: interviews, diaries, their own websites,
   making-of features, talks;
2. the people who worked with them: the publisher, colleagues, the
   artist and the musician;
3. the magazines of the time: previews, reviews, news;
4. the manual, the box and the advertisements.

A wiki or a database is for finding sources: follow its references to
the originals. A fact that only a wiki gives stays off the page, or the
page says it rests on that one source. Other people's research into the
game, such as a published disassembly, is credited wherever it found
something first, as well as in its own section.

Read every score, date and quotation off the scanned page, not off the
archive's text layer, which misreads digits and drops words. Link the
page of the scan itself, not the front of the issue.
`python3 kit/scripts/scan_find.py <regex> <archive.org id>...` names
the page of an Internet Archive scan that holds some words, with its
link and the address of its image to read.

When the contributor said no to looking the game up online
(`kit/START.md`), the Overview comes from the manual, the box and the
game's own screens, and it is short.

Keep private details off the page, such as a home address or a family
matter. Give a death only when a reliable source reports it.

## On the page

- End each section with its sources, each one a link, in
  `<p class="cap">Sources: …</p>`: the magazine, issue, page and
  writer, or the page's title and site. Do not give it `class="src"`,
  which `site/lib/site.css` lays out as a grid.
- A game that already opens on How it works moves it to
  `how-it-works.html` and takes a new `index.html`; a `game.json` that
  lists its tabs names both, `["index.html", "Overview"]` first and
  `["how-it-works.html", "How it works"]` second, and one that lists
  none needs no change. Every section that moves keeps its old link through `game.json`'s `"redirects"`
  (`SKILL.md`, the tab list); a section with no `id` of its own takes
  one from its label, so read the ids off the built page. Then search
  the game's folder for `index.html`, in tests, other tabs' links and
  `facts.md`, and point each at the page that now holds it. "The game"
  moves to the Overview, and How it works opens on its best
  demonstration.
