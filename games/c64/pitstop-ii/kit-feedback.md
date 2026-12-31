# Pitstop II — kit feedback

## Skill text that changed what I did

- `75-review`: "Compare the notes with the pages": the reader found the rule for one car running into the back of another in `facts.md` and on no page. It is a section of its own now.
- `70-minisite`: "Read every score, date and quotation off the scanned page": looking for the page led to Stephen Landrum's own account in Commodore Magazine of the black screen and of starting the game again, which the wikis leave out.
- `70-minisite`: "including on a phone with touch on": the traffic table was cut off on a phone, and the letters in five wide canvases were too small to read.

## What was changed in the kit

- `kit/skills/core/70-minisite`, "Check it in a browser": a widget that can end more than one way has every ending asserted. The other game is `games/c64/yie-ar-kung-fu`, whose `kit-feedback.md` has the same failure as a candidate. The lesson is in `kit/lessons/2026-12-31-pitstop-ii.md`.

## Candidates

Letters drawn into a wide canvas shrink with it. A canvas 1,200 pixels wide is shown at 320 on a phone, so 20-pixel letters arrive at 5. The pictures from `shoot.js --phone` were looked at, and the letters were passed over until the reader measured them. The skill (`70-minisite`) would say: put results in HTML, and scale a canvas's letters by its width on the screen.

## Maintainer asks

None.

## What cost the most time

A picture of every section at phone size with the smallest letters named, canvases included, would have saved a round of repairs to five widgets.

## Tools

Linux x86_64 in a cloud container, VICE 4.1.1 with its MCP server and regenerator2000. Both worked throughout.
