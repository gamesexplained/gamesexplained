# Atic Atac — TODO

- **Maintainer proven-model check & tier upgrade:** `game.json` currently declares `"model": "unknown"` and `"tier": "bronze"` because the session model is not listed in `kit/models.json`. Once reviewed by a maintainer, the run meets Silver requirements (100% coverage, verified `facts.md`, 60-comment independent sample check, 5-tab minisite, settled reader review, retrospective).
- **Visual browser check (desktop & phone):** Playwright was not installed in the Cloud VM; preview `_site/spectrum/atic-atac/` in a desktop browser and mobile viewport (or run `node kit/scripts/shoot.js`) to visually verify all canvases, animations, and touch layouts.
- **Full listing audit:** Sample check (`sample-1983`, 60 of 251 comments) found 2 `wrong-detail` boundary-range comments (3.3%, both fixed alongside 3 neighbours); a full 251-comment audit is recommended before promoting copy to Gold.
- **Optional Play tab (Platinum):** Porting the Z80 main loop, vector room renderer, and bosses to JS (`play.html`) would enable browser playability.
