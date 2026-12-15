#!/usr/bin/env python3
"""Seed the reactions aggregate from every page's own counts.

The counter (site/reactions/worker.mjs) keeps each page's counts in an object of
its own, and one Aggregate object holding every total for GET /all. A press
tells Aggregate its count's new total, so the dump keeps itself up to date.
Counts from before Aggregate existed, or a telling it missed, are not in it.

This script reads the site's catalogue, then each game's reactions.json (the
tabs that carry reaction buttons, as build.py writes it), and sends those tabs
to POST /all/seed in batches. The Worker copies each tab's counts from the
tab's own object, so the seed can only put in counts that are already there.
Run it once after the aggregate first deploys, and again whenever the dump is
suspected of missing something. It prints the dump's totals at the end.

Usage: seed_reactions.py [--site URL] [--api URL] [--dry-run]
"""
import argparse
import concurrent.futures
import json
import re
import sys
import time
import urllib.request

SITE = "https://gamesexplained.com"
API = "https://reactions.gamesexplained.workers.dev"
BATCH = 40   # the most pages one seed request takes (worker.mjs MAX_SEED_PAGES)
AGENT = {"User-Agent": "gamesexplained seed_reactions.py"}


def get(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=30) as r:
                return r.read().decode("utf-8", "replace")
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)


def post_json(url, body):
    # seeding the same pages twice copies the same counts, so a retry is safe
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                         headers={**AGENT, "Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8", "replace"))
        except OSError:
            if attempt == 2:
                raise
            time.sleep(1 + attempt)


def game_hrefs(home):
    """The catalogue's game folders, "platform/slug/", from the home page's links.
    A platform's own page is one folder deep, so it is left out."""
    return sorted(set(re.findall(r'href=["\']([a-z0-9-]+/[a-z0-9-]+/)["\']', home)))


def batches(items, size=BATCH):
    return [items[i:i + size] for i in range(0, len(items), size)]


def pages_of(site, href):
    """One game's tabs that carry reaction buttons, as site paths."""
    game = json.loads(get(f"{site}/{href}reactions.json"))
    return [f"/{href}{name}" for name in sorted(game.get("pages") or {})]


def main(argv=None):
    ap = argparse.ArgumentParser(description="Seed the reactions aggregate from every page's own counts.")
    ap.add_argument("--site", default=SITE, help=f"the site to read the catalogue from (default {SITE})")
    ap.add_argument("--api", default=API, help=f"the reactions counter (default {API})")
    ap.add_argument("--dry-run", action="store_true", help="list what would be seeded, and seed nothing")
    args = ap.parse_args(argv)
    site, api = args.site.rstrip("/"), args.api.rstrip("/")

    hrefs = game_hrefs(get(site + "/"))
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        pages = [page for game_pages in pool.map(lambda href: pages_of(site, href), hrefs)
                 for page in game_pages]
    print(f"{len(hrefs)} games, {len(pages)} tabs with reaction buttons")
    if args.dry_run:
        print("dry run: nothing seeded")
        return 0

    entries = 0
    for batch in batches(pages):
        entries += post_json(api + "/all/seed", {"pages": batch})["entries"]
    dump = json.loads(get(api + "/all"))
    print(f"seeded {entries} counts; the dump now holds {dump['total']} presses "
          f"on {dump['pages']} pages: {dump['reactions']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
