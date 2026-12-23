# Play: a port of the whole game

Read this when you build a Play tab (`70-minisite`, "Play"). The port is
checked against the game itself, not against a reading of it, in one of
two ways: by the game's own demonstration, or by running the game's code
beside the port. The game's code runs only there, in the tests: the page
runs the port (`SKILL.md`, "Play"). The tab says what the reader is
playing and where it can differ from the machine; the runs, passes and
cases that checked it go in `facts.md`, since the reader came to play.

## A demonstration is the test

If the game has a demonstration that replays recorded input, that is the
test for the whole port: record it, feed the port its input and compare
every pass, as `kit/skills/core/65-inputs` says. Menus, movement, fights
and spells all come in one run, and a port that matches it byte for byte
is the game's logic, not a likeness of it. Run the input scripts for what
the demonstration never does through both the port and the game's code
in the kit's simulator for the machine's processor
(`kit/skills/<platform>/steps`, "simulator").

## A whole game, checked against its own code

With no demonstration to replay, run the game's own code beside the port
and compare them pass by pass. The machine for it is the kit's simulator
with the machine's interrupt, its keyboard and its other inputs around
it, started from the listing's memory or a snapshot of play, counting
passes where the main loop begins (`kit/skills/<platform>/steps`,
"machine"). The platform's lockstep runs a port beside it and says what
the port gives it: the checkpoints it yields, its waits for the display
(a raster line on the C64, a `HALT` on the Spectrum), its polling loops
and its interrupt handlers (`kit/skills/<platform>/steps`, "lockstep").
Write the port to that from the start. A game that reads whole typed
lines through the machine's ROM, or loads from disk as it plays, may
need a different harness, and the same row says which. Each file's
header is its manual, and says how to use every option named below. A
platform with no machine yet has no lockstep: build one in
`kit/<platform>/` first, or check the port by its demonstration.

- **Port routine by routine, on the game's own memory.** One function per
  listing label, reading and writing the game's variables where the game
  keeps them, self-modified operands included. A routine that waits for
  the raster or for time becomes a generator that yields where time
  passes. Split the routines into groups, one agent each, with the routine
  addresses in the prompt.
- **Test each routine alone first**, against the game's routine run by the
  simulator (`cpu.call`) on thousands of random states made from real
  moments of play. Start calls with the stack pointer at `$FF`: a deep
  call chain started lower can run down into tables the game keeps in the
  stack page, and the failures look like the game's. Test a routine that
  waits for a frame the same way, its generator beside the game's routine
  with their memories compared at every poll (`checkGen`, where the
  platform's lockstep has it).
- **Then the whole loop in lockstep.** Make the port's main loop yield at
  checkpoints, the address of each call in its body, and compare memory
  at the start of every pass from saved moments of play with recorded
  input. While a group is unfinished, let the game's own code stand in
  for its routines (`standIn`, and `standInGen` for one that waits), so
  the whole program runs in lockstep with one group ported. Have a
  polling loop in the port yield at each turn, so the port sees the line
  and the flags the game's loop does.
- **What lockstep cannot match is the game's own races.** The port runs an
  interrupt between two steps, and the machine runs it wherever it
  falls. What the lockstep cannot close is the main code reading, in the
  middle of a stretch, what an interrupt wrote there, such as a raster
  wait that reads the line and then its top bit in two instructions.
  When a difference survives, hook the machine at the addresses involved
  and look for an interrupt between the store and the read before
  calling it a port bug. Leave a byte out of the comparison only once the
  race is shown, and say on the page what the port shows instead. Name
  and leave out, too, a byte the port does not keep the game's way (a
  register a routine saves, where the port calls it without that
  register).
- **Read what the interrupt writes through one function.** A clock, a
  key code or a shift flag can change under the main program between
  two of its reads in one stretch. List such bytes in the lockstep's
  `irqBytes` and have the port read each through `P.io.irqByte(a)`, so
  that it gets every value the game read, in order; handed only the
  first, every later read is stale.
- **Write it through one function too, when the value may repeat.** A
  main-program write of the value the interrupt left in such a byte
  changes nothing the lockstep can see, so it puts back the port's old
  value at the next checkpoint. Write those bytes through
  `P.io.store(a, v)`, which the lockstep follows. On the page, `irqByte`
  is `a => M[a]` and `store` is `M[a] = v`.
- **A level picker leaves the game as playing there would.** Jumping to a
  level by loading its record skips whatever finishing the ones before it
  left behind: items taken, counters, stored screens. Set that state
  first, the way the game's own code would, or the page shows a level no
  player could see. A game with no level records can still have a
  picker: script a player through the game's own start (the menus, the
  name, the purchases), run it faster than real time without drawing,
  and set by hand only what keys cannot reach, and only where the game
  itself would have set it, so that the state it hands over is one play
  reached.

### Pace it by the machine's clock

A game that moves a fixed step per pass is only the same game at the same
passes per second. The port executes no instructions, so give it their
cost. The lockstep's `timing` gives, for each stretch between
checkpoints, the cycles the game took (its interrupts excluded) and how
often the port called each routine; `kit/cpu/profile.js` gives each
routine's own cycles, by the listing's labels, and its header says how.

- **Cost each routine by its own cycles.** A fit of costs to the
  stretches (non-negative least squares, with the pixels drawn and rows
  filled from the port's own counters) can share the cycles of routines
  that always run together in any proportion, and a scene then runs
  several times too slow. Measure those routines with `profile.js`.
- **Charge each routine by the port's count of its calls**, and read the
  share no call paid for (`perCall`): a page that runs early has its
  reason there.
- **Leave a polling loop's cycles out of the costs.** The page's clock
  runs its turns itself, a line at a time, so a cost that holds the wait
  pays it twice and the page runs late. Put a checkpoint just before each
  loop that polls and just after it, so that the stretch holding the loop
  holds nothing else: a fit that leaves out every stretch that polls
  otherwise leaves out the work beside the loop too, and where every pass
  polls, the pass's own error it prints is measured on almost none.
- **Measure per state where the game's state decides a pass's cost** (a
  state byte the main loop dispatches on). Hook the machine where each
  pass begins and ends, leave out the interrupt handler's own cycles,
  and take the median per state over the sessions. It needs no model of
  the routines, and a state no session reached shows up as missing
  rather than as a wrong fit.
- **Check the costs on sessions they were not fitted on**, and on every
  kind of play the page offers: a scene the fit never saw can run fast
  by a routine it never costed.
- **Give the lockstep the start as `entry`** where the page runs the port
  from the game's own start (a loader's hand-over, a cold start), or the
  stretch to the first checkpoint has no row and costs the page nothing.
- **Then check the pace itself**: passes in the same frames from the same
  moment, on the machine and on the page. Count the page's pass once its
  clock reaches the checkpoint, not when the port yields it: the yield
  comes before the clock moves, so a long stretch counts the pass early
  and the check passes a page that is slow.
- **Reach every stretch.** Give the lockstep every key the game reads (a
  pause key, a key a prompt waits for) and every way out of play,
  forcing each where play seldom reaches it. Then drive the page's
  runtime alone the same way and fail on a stretch it meets with no
  cost: a loop there that waits on the interrupt, such as a pause, stands
  the page's clock still for good. Give a yield that names no cycles of
  its own a line when its stretch has no cost, so that a path no session
  reached runs slow instead of stopping.

### The page's clock

- **Move a clock, not a frame loop.** Each stretch moves a virtual clock
  on by its cost, running the raster interrupts on their lines as it
  goes; a raster wait moves the clock to its line, and the interrupts on
  the way take their own time. Let the page move a target one frame per
  real frame and run the port until the clock reaches it. Never "run to
  the next frame boundary": one long stretch then carries the clock
  frames ahead and the game runs fast.
- **A turn of a polling loop moves the clock to the start of the next
  line**, not a line on from where it stands: with a read of the raster
  that takes cycles of its own, a line a turn steps over a line every few
  turns, and a loop waiting for that line misses its frame.
- **Draw the frame due at the target**, not the newest one finished: a
  stretch that carries the clock past the target finishes a frame early,
  and showing it skips one.
- **A frame start that passes while the interrupts are off is lost.**
  Move the next interrupt past the clock when they come back on, or the
  page runs the lost ones back to back, which with a long handler never
  ends and freezes the tab.

### The page's chips and memory

- **Give the page the chip behaviour the game leans on.** The page runs
  the port on chips of its own, so it needs the raster latch (the
  platform reference), the timers a speech or sample player counts on,
  and sprite collisions if the game reads them. Use the site's model
  where one exists (on the C64, `site/lib/collide.js`, held against
  VICE) and never write one of your own.
- **Run the page's runtime in node from the cold start** before opening a
  browser: a game that stalls there (waiting for an interrupt the page
  never raises) stalls in the browser with nothing to say why.
- **Draw each frame from memory as the beam met it.** The page draws the
  last whole frame while the port runs the next, so a frame needs memory
  of its own, with each later write applied where the beam reached it
  (on the C64, `C64.videoMemory` in `site/lib/c64.js`, whose header says
  how). Drawn from memory at either end of the frame, a game that moves
  text a character in memory and a pixel in the fine scroll shows the
  text a character out for a frame.
- **Hold every line that scrolls with a test** that draws the page's
  frames in node, as the page does, and allows each line only the moves
  the game makes from one drawing to the next
  (`games/c64/storm/test_screen.js`): the lockstep compares memory and
  never the picture, so it passes a page that draws a change a frame
  late.

## Native resolution and smooth motion

A 3D game's Play tab can offer two switches: the 3D view drawn at the
screen's own resolution, and moved at the screen's frame rate from one
of the game's pictures to the next (`port/page/modern.js`). They are
views of the port, never changes to it. Smooth motion shows the game
behind its own frames, so Fast CPU (`fast-cpu.md`) replaces it in a game
once Fast CPU is shown faithful there.

- **Read, never write.** Watch the port's routines and read the game's
  memory. Hold that with two machines side by side, one with the view
  attached and asked for a smooth view several times a frame: every
  byte the same at every frame.
- **Read the scene where the game builds it.** By the time the game
  draws, what it drew from can be painted over (a game can keep its
  objects' bounds in the view's own buffer) or old (a redraw with no
  rebuild before it draws the last rebuild's objects).
- **Take the game's choices.** Draw the objects the game queued for the
  picture, sorted by its own sort on its own bounds, and leave a face
  out by the game's own test on its corners as the game rounds them. A
  sort that is not a strict order moves the others when the page keeps
  one object more: in one game a sliver a pixel across reordered one
  view in sixty until the page read the game's queue.
- **Pace the glide by when the next picture is known and when it is
  shown.** The page's machine runs a pass when its clock reaches it, so
  the next picture is known only from then. Glide from that moment to
  the first frame that shows it; paced by the blits alone, the view
  stalls or jumps at every picture.
- **Test it against the game's drawing.** At each picture the game
  draws, the same objects in the same order, the same faces, corners
  within the rounding and, in the C64's pixels, the game's own buffer
  but for a pixel at the edges; the smooth view never moving back and
  arriving as the C64 shows each picture.

## Fast CPU

A game whose speed rides on its render can offer Fast CPU: the game as
its machine with a much faster processor would play it, at 60 frames a
second, kept playable. Read `fast-cpu.md` beside this file before you
start one.

## The page's test

`test_play.js` (or `test_play.py`) beside `play.html` runs the page as it
is published, on a clean checkout: beside the game's own code in the
lockstep when the listing holds what that needs, or else against what the
port's own tests measured on the game. `test_kit.py` finds it, so CI holds
the published page. Platinum needs it, and `build.py` stops on a Platinum
game without one.

## What the port finds in the listing

Porting a routine means reading every instruction of it, and the
lockstep shows where that reading was wrong. Correct each comment the
port shows wrong in `symbols.json`, rebuild the listing, and keep count.
When the port is done, add a `play` row to `accuracy` in `game.json`,
after whatever came before it, with that count as `fixed` and the models
that wrote the port (`60-verify`, "What the repository keeps"). The row
says the port happened and what it corrected; it is not an audit, since
the port reads the code it needs and not every comment, so it changes
nothing the page says about whether the listing is checked.
