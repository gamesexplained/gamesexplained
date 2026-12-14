# Auto Zone

The listing explains 12,288 of 12,288 tracked bytes. The full minisite
awaits a maintainer's check under kit/CHECKING.md. The first sample
found four errors in 80 comments. All four were fixed. A later audit
of all 289 comments followed by a new sample is recommended.

## Questions for someone who played it

- Does the driving tune have a name or an earlier source?
- What did the cassette or a player call the shapes above the platforms
  in the machine zones?

## Follow-ups

- Record a route through the sixteen zones with ordinary controls and
  show where the driver changes speed.
- Add a way to put the same stretch of two different zones side by side.
- Trace the fifth group of buggy characters and XTRA in another release.
  Their intended use here is unknown, as is the purpose of $27FA.
- Follow repeated crashes through a wrap of the stack pointer. Check
  whether the retained return addresses ever affect play.
- Look for a visible consequence of the final cell skipped by $225C,
  the two bytes after the zone caption and the compare after the fade.
