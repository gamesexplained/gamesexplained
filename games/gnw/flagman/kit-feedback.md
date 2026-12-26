# Flagman — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

## Skill text that changed what I did

- `gnw-reference`: "Run each helper once with the bit set and once clear on `kit/gnw/sm5a.js` before naming it": test_held, read_keys, compare_count and score_up were each run both ways in `work/tools/call.js` before they were named, and all four return with a skip on the condition their names give.
- `steps`: "Drive that run with a player that can score": random presses never got past a round of two flags; the players that read the sequence from get_flag reached 100 in both games and every branch but one.
- `steps`: "clear `halt` as well as setting `pc`, `rsub`, `stack` and `skip`": `work/tools/call.js` runs one routine alone that way, and the tones' pitches and the delays' lengths came from it.

## What was changed in the kit

None.

## Candidates

- **A player that presses during a tone makes the game look harder than it is.** Flagman reads no button while a flag's tone or a delay runs, so a scripted player that pressed on a timer lost presses at random, fell a press behind the game and took misses; the first long run seemed to show the game stalling at 20 and failing at 30, 60 and 100. It was caught when a hook on the game's compare showed the expected flag one position ahead of the pressed one. The steps skill's references row would say: press only when the program is back in the loop that reads the buttons, and let go once the game has taken the press. No other game's notes show it yet.

## Maintainer asks

- **Have `check_listing.py` name the words in a game's comments that look like labels and match none.** The sample of 60 found two comments naming routines that do not exist (`key_to_index`, `read_keys`), and a search afterwards found six more stale names in this listing (`digit_1`, `pick_flag`, `best_a` and others). Each reads as right and sends a reader looking for nothing. Across the repository the same pattern matches 6,164 words in 368 listings, most of them fine (names from BASIC, another program's labels), so a check that fails is not possible; a warning for the game a branch changes, listing the words, would have caught all eight here before the sample.

## What cost the most time

A player that presses only when the program is back in its input loop, written first instead of after two runs that missed at random.

macOS 27.0.1 on Apple silicon, Python 3.9.6, Node 24.18.0; the kit's SM5A, MAME 0.289 for the ROM set's checksums.
