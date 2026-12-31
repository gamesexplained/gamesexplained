## 0.0.437 · 2026-12-31 · Maniac Mansion (Commodore 64) · Aaron Bell with Claude

- **A loop in a script is not a routine a character repeats.** Dr. Fred's
  script waits, checks four rooms and jumps back, so the notes and two pages
  said he plays his machine "every four minutes". The loop only repeats until
  he gets to play. Then the script ends, and he comes back when one of four
  other scripts starts him again. The trace of the finished game had shown it
  all along: two starts, 14 minutes apart. Read what starts a script and what
  ends it before writing how often something happens, then count the starts in
  a trace.
- **A story's rule needs every script that touches its variable.** The count
  of calls to the police was described as read once, in the last scene. It
  also picks the officer's words on every call. `world.py uses var N` lists
  every place in a second. "Only here" in a draft is the moment to run it.
- **Reading every line against the traces finds what cannot happen.** The
  man-eating plant has a death message. The script that prints it waits for
  another script that never ends, so nobody has read it by playing.
- **Read a second language's release beside the first.** Three messages in
  the English game are one or two stray characters. The German release has
  different strays in the same three places, so they are a mistake in the
  tools or the source, and no hidden code.
