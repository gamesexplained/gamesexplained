# Dropzone — kit feedback

Written in the retrospective (`kit/skills/core/80-retro`). Which skill text
changed what the run did, what the skills and kit got wrong or left out,
what was changed, what needs a maintainer's decision, what cost the most
time, operating system and tool versions.

Run: Silver-tier attempt on Dropzone (C64), 28 December 2026, branch
`game/c64/dropzone`, model Mistral 5 Flash (Preview). The contributor asked
that retrospective asks stay in this file rather than being filed as issues,
and that the pull request wait for them — so the asks below are listed here
only.

## Skill text that changed what I did

- `50-coverage`: "Before calling 100 %, go through that list and say what each stretch is": sent me through listing.py's uncounted list before calling 100 % — all 15 startup-copied stretches (1023 bytes) were typed, labelled and described with their hand-over sources.
- `50-coverage`: "Bytes no instruction reads may still be read": stopped me from calling the write-only stride-3 arrays at $5B70-$5B7B and $BC04-$BC0F unused — the VIC sprite pointers at $47F8/$BBF8 confirmed they are sprite shape data the chip fetches.
- `50-coverage`: "a symbol owns the bytes from itself to the next boundary symbol": shaped the fix for the copied stretches — type the exact range and put a user label at its start (0x400 reach inside typed data) instead of loose 64-byte comments.
- `60-verify`: "Start the sample check without asking: one checker is not a fan-out": started the sample checker as a single read-only subagent, run alone and waited on, which kept to the contributor's one-agent constraint.
- `60-verify`: "a caller list that misses one or names a wrong one": the sample found exactly this class (the $0280 buffer comment listing 8 of its 16 references), which is where most of the real errors were.

## What was changed in the kit

None. Every candidate below is listed under "Candidates" or "Maintainer
asks" instead: I could not name another game folder where the same mistake
shows, and the contributor asked that asks not be filed as issues.

## Candidates

- `c64/tool-regen2000` (or the c64 steps table): list which r2000 tools are read-only and which mutate. This run's helper script fired ~276 `r2000_disassemble` calls while trying to *read* instructions — a mutating control-flow call; all landed inside existing code so nothing changed, but the same call with misconverted addresses had already carved bogus code blocks twice earlier in the run. `r2000_read_region` is the read-only tool. (Found here only; the next run that meets it should make the edit.)
- `core/60-verify`: tell the lead to give a checker targeted-read guidance up front (work comment-by-comment from the draw, never load the whole listing.json) and a fallback for when the checker cannot write files (verdicts in its final message). This run's checker spun on the 974 KB listing.json until nudged, could not write verdicts.json (approval denied) and returned the JSON in its final message; the sample took ~40 minutes.
- `core/12-media`: `media.py answer` matches items by fnmatch glob, not substring — `answer … "DROPZONE"` matches nothing when the label is "DROPZONE (2010)"; the pattern must be `DROPZONE*`. The error message says only "no item matches", which cost a couple of minutes.

## Maintainer asks

(Kept in this file per the contributor's instruction; not filed as issues.)

1. `kit/c64/r2000.py`: accept `$hex` addresses on the command line. The decimal-only convention cost this run two bogus code-block repairs (earlier batches) and a 276-call accidental disassemble sweep; every wrapper script has to carry its own `$((16#HEX))` conversion.
2. `kit/scripts/media.py`: accept substring patterns for `answer` (or say "glob pattern" in the error message).
3. Checker subagents need file-write approval for their verdicts file, or a documented fallback (verdicts returned in the final message) — this run's checker was denied the write and the lead had to save the JSON from its message.
4. `kit/skills/c64` steps: name the read-only r2000 tools beside the mutating ones (see Candidates).

## What cost the most time

An `r2000.py` that accepted `$hex` addresses — or a steps table naming the read-only tools — would have saved the most: the decimal-only CLI convention cost two bogus code-block repairs and one accidental 276-call disassemble sweep across the run, each needing a coverage re-check to prove no damage.

Other time costs: the repo-wide `check_listing.py` and `test_kit.py --changed` chains take 5-10 minutes each under load and must run in the background (nohup in the bash tool gets killed); `check_docs.py` fails facts.md lines that narrate a past mistake outside the error-rate section (the words "corrected"/"was wrong"), which cost one check cycle in the live-tests list.

## Operating system and tool versions

Ubuntu 26.04.1 LTS x86_64 (hostname omistaja-hpelitebook820g1), Python 3.14.4, node v22.22.1; VICE vice-mcp release v4.0.0 (v4.0.0-linux-x86_64-gui.zip) with libFLAC.so.12 and libportaudio.so.2 from Ubuntu 24.04 in `tools/vice-libs/`; regenerator2000 0.9.20; model Mistral 5 Flash (Preview) for every step (50-coverage, 60-verify, and the sample checker — no second provider was available, so the checker was on the same model as the run).
