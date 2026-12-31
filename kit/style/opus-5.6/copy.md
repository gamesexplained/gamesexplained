# Copy

Write the copy **last**, from the outline and the working
demonstrations. Check any claim the outline did not have before keeping
it.

Where a shared skill or the template says how to word a heading or a
sentence, keep what it says belongs on the page and write it your own
way. What the build and the checks read stays as the skills say: the
game's name as the page title, a heading that begins `Secret:`, `Bug:`,
`Music:` or `Sound:` where a skill asks for that tag, and a routine's
name in place of its address.

When the pages are written, search them for "no", "none", "nobody" and
"nothing", headings and captions included, and check each one against
the rule in `style.md`.

Then look for "pay" used of points:

```
python3 kit/scripts/copy_lint.py games/<platform>/<slug> --rule pay
```

Rewrite each sentence it prints, unless the sentence is about money or a
cost. The script does not see the text a demonstration writes from
script, so read those strings for the same slip.
