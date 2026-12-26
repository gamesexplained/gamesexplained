# Impossible Mission — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## Run of 1 October 2026 (claude-opus-5-5, one agent, a cloud container)

**The image.** The contributor's file was named `.d64` but its header
read `GCR-1541`: a G64. Renamed in `work/`, it autostarted in VICE with
its default true drive emulation and loaded in about two minutes with
warp on.

**Getting into play.** Fire on port 2 starts the game, but the joystick
then drives the pocket computer's hand, and nothing said which button
turns it off. Clicking through the buttons found it (right-hand block,
middle row, left). After that the stick walks the agent out of the lift.

**Finding the game's entry.** The loader is a chain of KERNAL loads
(`im...`, `bpage`, `load-0800`, `loader2`) ending in a jump to `$B000`.
A stopping execute checkpoint on `$0D00`-`$BFFF` found `$B000`, which is
the `bpage` unpacker, not the game: it moves the program, unpacks it and
jumps to `$3855`. The first hand-over snapshot was saved at `$B000` as
`entry.vsf`; `listing.py` compares the play snapshot with `entry.vsf`
to find untracked authored data, and with the pre-unpack image it found
almost nothing. Renaming the `$3855` snapshot to `entry.vsf` (and the
`$B000` one to `loader-b000.vsf`) turned up 12 KB of authored data the
ledger had not been counting. The loader's three "patched" bytes looked
at first like a sabotage of failing copies; comparing with the file on
the disk showed the opposite: the file is broken and the check repairs it.

**False code under the I/O area.** The tracer followed `jsr $DD03` (the
CIA register used as an `rts`) into the RAM under CIA 2 and decoded the
end picture's screen as code, twice: once at the first trace and again
when `$8396` was disassembled, which re-traced the same call. Each time
the range was set back to undefined; the second time it was typed `byte`
so it stays data.

**Wrong readings corrected on the way.**
- `$BEB8` was first taken for a delay; it adds A to the pointer at
  `$18`. Three descriptions that said "with a pause" were rewritten.
- The interrupt was first described as two a frame everywhere; a hit
  count on `$82F4` in a room showed one a frame there, since a room fills
  the screen and needs no split.
- The text sets were first counted as two; the rooms use a third
  character set at `$5000`, selected by `draw_room` and left alone by the
  interrupt in a room.
- The code room puzzle's reward was first written the wrong way round
  (snooze for even levels); `tbl_counter_offsets` puts lift inits first.
- The terminal's pointer was described as starting on the first choice;
  the live screenshot shows it on LOG OFF.
- The frame header format of the speech data is still not fully
  understood: two attempts to parse the headers with the reading in the
  listing gave one frame per voice line. It stays an open question.

**Untraced code.** Two routines were described but not disassembled,
because they are reached only through a patched `jsr` (`$7FD7`) or the
IRQ vector (`$8396`); `listing.py`'s list of untracked bytes pointed at
the first, a search for comments outside code blocks found the second.

**The web.** The contributor said yes to looking the game up, but the
container's network refused every game site; only the summaries of a
web search could be read, and `features.md` marks those rows "(search)".

## 2 October 2026: the page split into tabs

At the contributor's request the single How it works page was split into
tabs on the pattern of other games' minisites: an Overview, The
stronghold (the room browser and the room record), How it works (the
puzzle pieces, the pocket computer, the robots, time and score), Sound
and speech, and Discoveries (the protection, the phone, the PAL ending,
the claims the code contradicts and the open questions). The content is
the verified material of the single page, regrouped; each page embeds
only the memory excerpts its widgets draw from.

## 4 October 2026: the speech player

The frame headers had been left as an open question: parsing the data by
the listing's reading gave one frame per line. Instead of parsing the
data, the game's own driver was run for each line on the kit's C64 model
with its CIA timers, recording every write to `$D418`, and a port of the
driver was written against that record until both gave the same levels
on the same NMIs for all eight lines. The port showed where the reading
had gone wrong: a header's end-of-line test is bit 7 of the previous
header's byte 3, not of byte 0, and a header covers several decodes of
its samples. Two other slips were corrected on the way: the timer is
CIA 2's timer B, not A, and the comment on `$0BE3` described a decoder
no line uses. The page's first build decoded silence: it embedded the
speech data but not the sample base at `$0CFE`/`$0CFF`, which the port
reads; the browser test now compares whole streams with the checked
ones, not their lengths.

## 4 October 2026: The release and Reception

The contributor asked for two Overview sections on the game's release and
reception from the web. The environment's network policy refused every
source page, before and after the contributor tried to widen it, so the
sections were drafted, at the contributor's request, from web search
summaries alone, keeping what several agreed on. The summaries
contradicted each other on Zzap!64's score and poll placings, which is
why no review score appears; they also differed on the British price.
`features.md` lists the sources to check.

## 4 October 2026: the map generator

The contributor asked for a map generator on The stronghold tab. The game's
`random` mixes in the raster line, so one game's map cannot be replayed;
instead `make_map` was ported register for register (the loop counter
continues from the column a room was actually placed in, and the column
search starts from the row neighbour's square) and run against the game's
own routine in the kit's 6502 simulator, with `random` hooked to answer
from a scripted byte stream: 200 streams, every byte the same. On the way
two listing comments were found to say 18 map columns where the code
uses 17, and the open question about the six glyphs at `$B56D` closed:
they are the map's frame. The page's colour view first drew green rooms
on green rock and hid nine of them; it draws the rock black.

## 4 October 2026: a second pass on The release and Reception

Asked to look again now that the internet should be reachable, the run
found the same proxy refusals; the contributor's network change had not
reached the session. A second round of web searches added what more than
one result agreed on (see `features.md`). It also showed that the two
Zzap!64 placings first read as a contradiction are two different lists,
editors' and readers', and a third figure for the review score appeared,
so the score stays out.

## 6 October 2026: Reception from the magazines

This session could reach Wikipedia, C64-Wiki and the Internet Archive.
The magazine scans corrected the page: Zzap!64's first issue did not
review the game (it predates the magazine) but ran the Zzap Challenge on
it, so the three review scores the search summaries gave belong to no
issue checked; the British release was CBS Software's, later US Gold's;
the Zzap!64 readers' chart that put it first is issue 2's. The reception
section was rewritten from the scans, with links to them. At the
contributor's request the Overview no longer says the timing was written
for American televisions.

## Typed data no label reached (22 October 2026)

The ledger began counting typed data that no label's reach covers, and
two stretches of this game's turned out bare, missing from the listing:
`$349D`-`$34A2`, the last six characters of the pocket computer's screen,
past the 64-byte reach of the password letters' label at `$345D`; and
`$A000`-`$A00B`, the last twelve of the terminal's fifteen line offsets,
cut off from `tbl_terminal_lines` at `$9FFD` by the memory-map edge at
`$A000`. Each has a line comment now. The snapshots were made again by
the route in `orientation.md` from the same image (SHA-256 checked); the
new play snapshot's bytes that the listing already held were written
back over it (60 bytes, variables and zero page), so the rebuilt listing
keeps every byte it had and adds these 18. The raw snapshot is kept as
`work/play-room1-raw.vsf`.

## The words of the voice lines, and the ending's timing (24 October 2026)

The contributor, Aaron, listened to the eight lines on the Sound and
speech tab and gave their words. Their order matches the code's numbers:
the lengths from the speech port fit the words (6, "Ah", is 0.21 s; 2,
"Another visitor", 1.5 s), and each line's words fit the moment the code
plays it. The words went into the player, the table beside it, `facts.md`
and `features.md`, and the open question closed.

Putting line 4 under Elvin's face showed that The ending tab played the
mouth six times too slowly. It counted six ticks for each count of the
timing table; `end_twinkle` waits one tick and then recolours six cells
at once, X + 1 times. With one tick a count the
mouth's three openings land on the three words of the line, which the
slow version could not do (it lasted 27 s against a 3.3 s line). The
speech port moved from the Sound and speech tab into
`reference/speech.js` so that both tabs play it. The listing's comment on
`end_twinkle` still says "X times"; the count is X + 1.

## 7 November 2026: the Graphics tab

The contributor asked for a Graphics tab like other games' (Wizball, Zak
McKracken, World Games). The container was new and `work/` was gone, so
everything was drawn from `listing.json`, and the code that moves the
agent was ported and held against the game's own routines in the kit's
6502 simulator; the check is committed as `test_graphics.py`, with
`graphics-browser.js` for the page. Overlaying the lift car and the
terminal's corner sprites on the reference screenshots confirmed their
positions. The `robot_zap` comment gave the zap's offsets in half-pixels
(9 and 22); it was corrected with `listing.py --recomment`, since the
snapshot was no longer here.

## 21 November 2026: the Controls tab and the tab names

The contributor asked for the site to be brought up to the newer C64
games' tabs (Gauntlet, Spy vs Spy and Delta each gained a Controls tab).
The new `controls.html` is built from the routines that read `$DC00` and
`$DC01`, found with `opcodes.py --refs` and read from `listing.json`: the
room loop, the lift loop, `agent_read_stick`, `agent_animate`, the
search, the terminal, the hand, the messages, `read_key` and the name
entry. Its stick and keyboard widgets run a port of them, held against
the game in the simulator by `test_controls.py`; five deliberate breaks
in the port were each caught. `controls-browser.js` drives the page. Two
details came out of reading the code rather than from any earlier note:
up while standing skips the agent's update, and the minus key types the
same character as the equals key.

Two tab labels were renamed to the one-word names `70-minisite` asks
for: The stronghold became Map (one world the player explores) and Sound
and speech became Sound. The files and links are unchanged. Reading the
code also suggested that a robot's hit, which sets `$43` from the
interrupt, is not acted on while up is held in an empty spot, since
nothing calls `agent_death` until the agent's update runs again. That
was not observed live (no emulator in this container) and is left out
of the pages; it is open in `TODO.md`.

## The ending joins How it works (21 November 2026)

At the contributor's request the ending's one section, Elvin's face with
the lip-synced "No! No! NO!", moved to the end of How it works as
section 06, and its tab was removed. The page's memory excerpts and the
speech player came with it; the links from Sound and Discoveries now
point at `mechanics.html#elvin`.

## The Overview rebuilt from the sources themselves (22 December 2026)

The Overview was checked against the rules in
`kit/skills/core/70-minisite/overview.md`. Every magazine score and quote
was read again off the scanned page, and each link now opens that page
rather than the front of the issue. The development story had rested on
search summaries; this session could read the Mayhem64 interview and
Retro Gamer's 2021 feature, which bore out the ten months, WarGames, the
graph paper and the voice. Caswell's quoted words on the title came from
Wikipedia's quotation of Retro Gamer 122 and could not be read there, so
the page now paraphrases the Mayhem64 account. The Epyx company history,
the 1988 date for the Ricochet release and Retro Gamer's 2004 vote rested
only on search summaries and were removed. A new section sets Caswell's
and Zzap!64's words beside the code: the robots' random scripts, the fixed
rooms behind the shuffled map, the end scream as voice line 4, and the
code rooms' scale beside Simon. Each section now ends with its sources,
and the prose links into the other tabs.

## The Play tab (23 December 2026)

The contributor asked for a Play tab holding the whole game. The routines
were ported in the listing's order (start-up and lift, agent and robots,
searching and terminals, pocket computer and ending) and each part was
run in lockstep as it was finished. The scripted player in `test_play.js`
moves furniture, passwords and pieces about in memory so that a short
session reaches rooms, solved puzzles and endings that take hours of play.
The lockstep stopped the port on six kinds of mistake, among them a map
loop that skipped its first row, an inverted colour on the electrocuted
agent, and an address compared as a word where the game compares bytes.
Every one was the port's; no comment in the listing was found wrong.

Two things about the game came out of it: the hang when the agent dies as
a search begins, and the answer to the open question about holding up.

## The other tabs brought up to date (26 December 2026)

The contributor asked for every tab but the Overview and Play to meet the
newer guidance on demonstrations (`70-minisite`, "Design the
demonstrations"). The Play tab's port made that cheap: one script,
`reference/mission-scene.js`, runs a room, the lift, or the pocket computer
from any state, so each section shows the game itself where it had a table
or a screenshot. Discoveries had held mostly notes on sources and a list of
links. The leads in `facts.md` and the hit check's code gave it four new
secrets, each played first by the game's own code with the stick alone.

Three errors on the pages came out of the work: a code room's first puzzle
has three notes, where the page said two; the table of hiding places names
two pieces of furniture twice, so there are 126 and not 128 (corrected on
the Overview too); and the code window on Discoveries was white on cream,
because the page's own rule set only the background. The sections on the
copy studied and the open questions left Discoveries: `orientation.md` has
the first, and the About tab lists the second.
