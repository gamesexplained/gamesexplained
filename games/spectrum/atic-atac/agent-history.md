# Atic Atac · agent history

Started from gamesexplained/gamesexplained at a5972d95 on claude/project-thread-p8vh5x. The game branch is game/spectrum/atic-atac. The supplied Z80 snapshot was already at the end of loading. Stopping at the BASIC handover gave a clean listing and the cover in the same image. The Spectrum probe failures and repeatable capture method are in orientation.md.

I collected the inlay, catalogue, CRASH review and studio history before following the menu into the object dispatcher. I mapped execution for all three classes, then chased vectors, return paths and the patched control flow. The codemap records 7,335 executed code bytes and 1,942 reached statically. The object copy ends at the last byte of RAM. Counting both sides of that copy as separate artwork would inflate the denominator. The retained loading screen and the single dispatch instruction in the system area do count.

An independent gpt-6 checker read a random sample of 60 out of 537 comments, seed 1983. I accepted all three errors of detail and corrected $7E23, $A331 and $A3EF. The observed rate was 5%, the weighted estimate 4.6%, and the 95% Wilson interval for the raw sample about 1.7–13.7%. The sample and verdicts are local under work/reports/sample-1983. This check cannot replace the maintainer check on a proven model.

The port comparison corrected the acceleration at $8DC4 and $8E26 and the ring fill at $9774. Aligning the movement led to two more traps in the JavaScript. On the turn of a hop the direction routine changes the value used for the vertical step. On erasure, the apparent spare column of ink depends on a column number left by the preceding draw. Testing just the actor coordinates would miss it. The comparison now checks the whole screen as well as state. Test setup and limits are in facts.md.

The first changed-test selection compared the contributor's requested branch to main, so it included unrelated kit changes. Use origin/claude/project-thread-p8vh5x as the explicit reference for this contribution. The first full listing check requested two existing routine names on the pages. Both references now use their names.

Extended the comparison to the five residents, sound lifetimes and actual crossings. Reading the two direction bits one place too low made the hero enter certain rooms heading back towards the doorway. The same test exposed an error in the comment at $986A. The timed food effect previously ran a wave too long because the JavaScript expression gave minus one before the stored value wrapped to 255. The port now tests the stored byte. Walking out to rooms 7 and 25 from the original starting pose passed as well.

The browser checks used Chromium 156.0.8078.79 on Debian 13 through kit/scripts/play_browser.js and the environment's Playwright. First I mistook the red wax seal for a collectible. The initial inventory and room list ruled that out. The key labelled 1 in the layout menu has value 0, so the browser check selects by index to distinguish the first two arrangements.

An independent gpt-6 reader reviewed the built pages on desktop and a touch Pixel 5. The report is in work/reports/reader-review.md. I isolated the spare artwork experiment so navigating back to the knight and arrow preserves their actual metadata, then added browser assertions for both. Maps now distinguishes three kinds of passage from sixteen links, with examples, and shows where the mummy moves with the red key. Both checks are in the browser test. I put the sounds on one logarithmic scale, explained the timing of hunger and food replacement, the spanner kill, burst score and collector, and clarified the effect of pause and right Alt. The menu compares Serf with the inlay transcription. The speculation about reusing furniture is gone. I corrected the entrance caption and rebuilt About with the corrected feature table. No review item was deferred.

## PR 1287, second reading

Revisited the five authored articles using the Astra 6.3 guidance on PR 1310. No port blocks, listing, shared kit or tier changes. The route comparison suggested the two-drop trip and the shortcut on the way back. The Knightmare account made that example relevant to the Overview too. Added direct Z80 checks for the hiding places, each landing and the vampire encounters. The browser test now exercises the routes in both directions, the fragment deductions, the altered spelling, pursuit, erasure, colour layers and reduced motion.

The independent gpt-6 reader's report is in work/reports/new-reader.md. Pausing a picture really did reset it. The catalogue now holds the visible pose and updates the metadata with the animation. The walk can show the region recoloured behind the figure. Removed an assumption about blank pictures, linked the reflected door to the direction of arrival, named the mummy and simplified the clock note. The clues point to the actual menus, the spelling text identifies the original version and the rating explanation no longer assumes a complete tour. The single idle game remains in facts.md because its time is not a general survival limit.

## Model record and Silver

Codex reports gpt-6.3-astra for the thread that started the Spectrum run. The original record used the less specific gpt-6 throughout. The contributor confirmed this thread as the run and requested Silver with the Astra 6.3 declaration in #1412. The session metadata is thread-wide. There is no separate historical version field for each turn. The original sample, corrections and audit recommendation stand. This change records no new audit or maintainer sample.

## The castle on one plan

Aaron asked for a view of every room at once, and pointed out that the red key and passage buttons changed a picture that had scrolled off the screen. Claude Opus 5.6 placed the rooms from their doorways and added the plans to Maps. The red key and the passages now have pictures of their own beside their buttons. The first render joined the stairs' far ends as ordinary doors, which merged the floors: only one face of a staircase has type 3. A key drawn on the first pass takes the wall's colour, so the red key's picture runs a second pass to tint it.

## Two runs merged

A second run (`gemini-4-neon`, the id Aaron gave; PR 1425) analysed the same snapshot without seeing the first. Aaron preferred its pages and asked for them to replace the first run's, keeping what only the first had found, and for the two listings to be compared.

Both listings hold the same 29,957 bytes from $6000 and agree everywhere on what is code and what is data. The first also covers the loading picture and splits the game into 537 blocks against 251. They differed only in what the comments said. Claude Opus 5.6 settled each difference by reading the code again or running it on the kit's Z80. The first run was right about the Z and Caps Shift keys, the acceleration, the 149 rooms, the three spare lives, the mushroom, the chicken's redraw, the spanner's score and the menu order. The second was right about the Serf's sword (the first called it an arrow), the leaf sent to Room 107, the five unused fragments, the two unused room outlines and the monsters that burst as the hero appears. The merged listing keeps the first run's blocks with the second's names and opening lines.

Checking the key tables turned up something neither had: the pieces, the Green Key and the Red Key all use the same three bits of the clock, so one sighting places the rest. Drawing the diagonal sword beside its missing row showed that the row belongs to the hilt, where both the first run and the first draft of the merge had called it the tip. The two health meter drawings had also been named the wrong way round.

## 30 December 2026: the Sound tab

The sound section moved from `how-it-works.html` to a `sound.html` of its
own, with the text and the players unchanged. Links to the old addresses
are redirected in `game.json`.
