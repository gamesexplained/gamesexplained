# Yie Ar Kung-Fu — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

- Run of 24 December 2026, one agent, model `claude-opus-5-6`, in a hosted
  Linux session. The European disk was the image analysed.
- The first seed for the disassembler took 26 entries of the sound
  driver's command table where there are 25, and typed junk as code. The
  session was started again with a clean seed.
- The four attacks that never land were found by reading: one instruction
  uses the wrong index. They were checked with the game's own test run on
  the kit's processor over every opponent, pose and distance, then with
  random play, then in the emulator, then the other way round by setting
  the four bytes and seeing each attack land.
- The simulator with the video chip's stolen cycles switched on gave fewer
  passes than frames in a bout and suggested that the fight slows down.
  The emulator counts one pass a frame. The emulator was believed.
- The 4 KB under the chips at `$D000` was first taken for an older build
  of the fight. The comparison had been made with a cracked tape version,
  which does not hold it. The original tape, from the Internet Archive,
  settled it: the block is the tape's own code, byte for byte, and the
  "12-byte routine that was removed" is a copy trap. Its undocumented
  opcode had been read as data.
- The original tape crashed from its title in the emulator. That was the
  other trap: it looks for a disk drive, and the emulator had one. With
  the drive switched off in the settings it plays.
- C64-Wiki's POKEs did not fit the disk's code. They are for the tape,
  whose code lies three bytes further on there.
- Run of 25 December 2026, one agent, same model, a new session: the
  pages. Building the demonstrations changed five statements in the
  notes, because each scene had to agree with the game's own code.
  - `facts.md` said six attacks work. The lookup lets six through, and
    that had been taken as enough. The rising kick and the leaping punch
    never touched anybody in the reach demonstration; both are tested
    while Oolong is too high.
  - A practice scene facing left landed the ground kick, one of the four
    dead attacks. The stick table has one wrong entry.
  - The page's rule for a clash disagreed with the running game in the
    first test of it. The rule was right about the design and wrong about
    the program, which looks up the wrong fighter.
  - The two stray bytes that let the roundhouse and the rising kick
    through were written down in the wrong order.
  - Drawing every pose found one that no opponent ever makes.
- The browser check found a scene that could never say it had finished:
  its end condition read a decimal byte of the score as if it held one
  digit more.
- The reader review, 25 December 2026: one fresh agent, model
  `claude-opus-5-6`, read the five pages at two widths and ran the game's
  code to check what looked doubtful.
  - It found three wrong statements, each confirmed here before it was
    changed. The pages and `facts.md` blamed the wrong lookup for a
    standing Club, Tonfun and Blues turning blows aside; that is a guard
    of their own and holds with the bytes put right. The Graphics page
    called Nuncha's swing and Pole's twirl still drawings and gave the
    later opponents brown outlines. The Stages page said Pole walks
    straight in.
  - Checking its suggestion of a scene for the dead attacks found a
    fourth: the lunge punch was said to swat stars and fans, and strikes
    at a height where neither flies.
  - Changed as well: the list of attacks opens on blows that miss, so the
    marker moves; scenes stop on the frame a blow is tested, with a close
    view for the leaping punch; the reach chart opens on Tonfun and says
    what to use on whom; the screen before a bout repeats; the weapons are
    shown in use; blows are named high, middle or low; the score table and
    the two-player rules have a section; the time each opponent needs to
    win is the first column of the Stages table.
  - Left: a switch that takes the arrow's second use of the sprite away
    (two frames on the picture mark it instead). The tape's loading tune
    and the American title picture, which need the tape and the American
    disk; this session had only the European disk (`TODO.md`).
- 26 December 2026, a third session, same model. Two other sets of pages had
  been made for this game, one from the same notes and one a full analysis
  by another model, `gpt-6.3-astra` with a `gpt-6` host. This version was
  chosen, corrected and given the best of theirs.
  - Wrong here until then: the wait of a tenth of a second before the stick
    is obeyed (one frame is enough), Buchu flying at three heights (always
    the first) and the waterfall's ten rows a second (twelve).
  - From the first set: the tape's tune, the list of throws and Buchu's
    flight. It said the list starts again in every bout. Looking for the
    writers of `fixed_random_step` showed that it never does.
  - From the other analysis: the last blow's points counted twice in a
    PERFECT, and the stick going unread during an attack. Both were worked
    out again here on the game's own code before they were written up. Our
    own replays had shown the PERFECT adding 22,000 on stage 2, and nobody
    had read the figure.
  - A second reader, a fresh agent on `claude-opus-5-6`, read the pages
    again on 26 December 2026 and ran the game's code. It found four wrong
    statements, each reproduced here before it was changed: that holding
    the stick never repeats an attack (the flying ones go again), that
    holding is always the cure for a kick asked for too soon (the same kick
    again never comes), that Star throws from a distance unprovoked, and
    that a hit from her star earns her another. It also asked what to do
    about each throw. Its answer for the fans did not hold from every
    starting place, so the page leaves the fans out. Left as they are: the
    list of throws is mentioned on two pages, and the reviewer's words are
    quoted on two.

## 30 December 2026: the Sound tab

The music and sound sections moved from `how-it-works.html` to a
`sound.html` of their own, with the text and the players unchanged. Links
to the old addresses are redirected in `game.json`.
