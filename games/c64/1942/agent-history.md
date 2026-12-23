# 1942 — agent history

Narrative of how the analysis went, including wrong turns, for the next
agent's benefit. This is the only file that narrates; `facts.md` and
`features.md` state current truth only.

## 23 December 2026: tools, boot, first snapshots

- vice-mcp v4.0.0 installed from the release; eight Ubuntu libraries
  unpacked into `tools/vice-libs` as `kit/c64/INSTALL.md` says.
- Fire was first tried on port 2, then port 1; port 2 starts the game. The
  route in `orientation.md` was then run again with port 2 alone.
- Every web page fetch failed with an account usage limit, so the C64-Wiki
  page, The Cutting Room Floor's page on the C64 version (which reports a
  message at `$B8E7`) and the instructions have not been read. Two web
  searches had answered before that. The wiki's cheats, as a search result
  quoted them, patch 3237 (`$0CA5`) and 5765 (`$1685`): leads, untested.
- `work/entry.vsf`, the hand-over at `$0A50`, has not been saved.
