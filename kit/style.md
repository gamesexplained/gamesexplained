# The style guide, by model

Models have different writing habits, and so do versions of one model,
so each can have a style guide of its own. Find the model that is
writing the pages, and read only the files in its folder: the rules in
another folder were written for habits this model may not have.

| The model writing | Its folder |
|---|---|
| Opus 5.5 (`claude-opus-5-5`) | `kit/style/opus-5.5/` |
| Opus 5.6 (`claude-opus-5-6`) | `kit/style/opus-5.6/` |
| Astra 6.3 (`gpt-6.3-astra`) | `kit/style/astra-6.3/` |
| any other model or version, and one you cannot name | `kit/style/vanilla/` |

`vanilla` holds only what the pages need to work, with no rules on how to
write. A new version of a model above uses it too, until it has a row:
Opus 5.7 would not use Opus 5.6's.

Go by the model that the message starting the run names for the writing,
or else by the one your session names (`AGENTS.md`, "Know your model").
A provider in front of the id, or a date or a context size such as
`[1m]` after it, changes nothing. An id that leaves out the version or
the model, such as `claude-opus` or `gpt-6`, does not say which row it
is: ask the contributor, and use `kit/style/vanilla/` if they cannot
tell. A later pass over a page follows the guide of the model making the
pass.

Each folder holds:

- `style.md`, the guide itself. Where a skill or a note names a section
  of `kit/style.md`, the section is in this file.
- `copy.md`, the steps for writing the copy, with any script they run
  (`kit/skills/core/70-minisite`, "Copy").
- `reader.md`, where there is one: what the reader review is asked about
  the writing (`kit/skills/core/75-review`).

To change how one model writes, edit its folder. To give a model or a
version a guide of its own, copy `kit/style/vanilla/` to a new folder and
add a row. Add a rule when that model's own pages show the need for it.
Leave `vanilla` without writing rules, since models nobody has tried
yet use it.
