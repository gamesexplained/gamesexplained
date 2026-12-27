# Copy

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
2. Read each heading where it stands, then alone, as the section list
   shows it, and rewrite any that is an inventory of the section or a
   telegram that needs the section to make sense (`kit/style.md`,
   "Section headings"). Never write a tautology ("Every character is a
   character").
3. Collapse triplets written for rhythm into a plain list or two
   sentences. Three genuine items are fine; three arranged for a
   drumbeat are not.
4. Read each sentence for compression, which a pattern cannot catch
   (`kit/style.md`, "Sentences"). Length is not the test: rewrite the
   sentence a reader would have to read twice, long or short. Keep the
   code, the addresses and the numbers, which are the evidence.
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
