# The style guide, by model

Models have different writing habits, so a model can have a style guide
of its own. Find the model that is writing the pages, and read only the
files in its folder: the rules in another folder were written for
habits this model may not have.

| The model writing | Its folder |
|---|---|
| `gpt-<version>-astra`, such as `gpt-6.3-astra` | `kit/style/astra/` |
| every other model, and one you cannot name | `kit/style/opus/` |

Go by the model that the message starting the run names for the writing,
or else by the one your session names (`AGENTS.md`, "Know your model").
A provider in front of the id or a date after it changes nothing. An id
that stops at the family, such as `gpt-6`, does not say which model it
is: ask the contributor, and use `kit/style/opus/` if they cannot tell.
A later pass over a page follows the guide of the model making the pass.

Each folder holds:

- `style.md`, the guide itself. Where a skill or a note names a section
  of `kit/style.md`, the section is in this file.
- `copy.md`, the steps for writing the copy, with any script they run
  (`kit/skills/core/70-minisite`, "Copy").
- `reader.md`, where there is one: what the reader review is asked about
  the writing (`kit/skills/core/75-review`).

To change how one model writes, edit its folder. To give another model a
guide of its own, add a folder and a row.
