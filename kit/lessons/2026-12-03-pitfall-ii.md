## 0.0.365 · 3 December 2026 · Pitfall II: Lost Caverns (Commodore 64) · chunkypixel with Claude

- Two tables that describe the same map need not share its rows. In
  Pitfall II the table of each cell's picture has three rows more than the
  tables of its floor and its creatures, the jungle above the surface: one
  routine indexes it by the view's row plus the band, another takes 3 off
  for the other two. The first round of comments called both by one row
  number and read right everywhere, and three comments were three rows
  out (`check_won`'s cells, the map's picture, the template rows). Before
  writing that two tables are indexed alike, put each reader's arithmetic
  for the index side by side, constants included.
- A table of zones can list where the floor is for one kind of row and
  where the holes are for another, chosen by a flag, with the same
  `AND`. Read what the caller does with a match on each path before
  naming the table: here one table listed ledges and the other holes, and
  the flag that chose between them meant "this band has a floor", not
  "this is a shaft", which six comments had copied.
