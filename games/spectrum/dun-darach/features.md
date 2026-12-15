# Dun Darach — features

Read this before annotating code. What the game is documented to do, with
verification status against the binary. Statuses: **open** (documented,
not found yet), **traced** (in the code, could not be exercised; say what
was tried), **confirmed** (in the code, consistent with the emulator),
**live** (observed directly), **differs** (the code does something else).
"Absent" is not a status.

Sources:

- The booklet, scanned at MOCAGH, https://mocagh.org/miscgame/dundarach-manual.pdf, read 15 December 2026
- The keyboard card, scanned at MOCAGH (archive.org item `vgmuseum_miscgame_dundarach-refcard`), read 15 December 2026
- The booklet as ZXDB keeps it, https://spectrumcomputing.co.uk/zxdb/sinclair/entries/0001538/DunDarach(EN).pdf, read 15 December 2026
- Crash 18, July 1985, pages 16-18, https://archive.org/details/Crash_No._18_1985-07_Newsfield_GB/page/n15, read 15 December 2026
- Sinclair User 41, August 1985, pages 92-94, https://archive.org/details/sinclair-user-magazine-041/page/n91, read 15 December 2026
- Hardcore Gaming 101, "Dun Darach", https://www.hardcoregaming101.net/dun-darach/, read 15 December 2026

## Features

| Feature | Status | Where |
|---|---|---|
| Options screen: 1 enter the game, 2 save, 3 restore | live | `options_screen`; the Play tab's test presses 1, 2 and 3 |
| Returning to the options screen keeps the game as it was | live | `main` (key 6); the test saves from the options screen and plays on |
| Save and restore ask for a version number | differs | `ask_version_letter` asks for a letter A-Z, which becomes the last character of the tape header's name |
| Walk left or right | live | `game_tick`, `walk_step` |
| Turn the camera 90 degrees left or right | live | `game_tick`, `draw_screen` |
| Enter a doorway: stand in front of the door and press ENTER | live | `try_door`, `go_through_door` |
| Pick up and drop, dropping only on shelves and counters | live | `pick_up`, `drop`: a drop needs an empty shelf slot in front of the player |
| Offer an object; it is shown in front of Cuchulainn | live | `offer_selected`, `offer_countdown`, `show_item` |
| Select the carried object, marked with an asterisk | confirmed | `select_next`, `draw_inventory_panel` |
| Carry 3 objects and a large amount of money | confirmed | `inventory` ($B14F) has three slots; money is 8 BCD digits (`money`, $B153) |
| Autorun on and off (key 4) | confirmed | `main` flips bit 1 of `autorun`; `read_controls` walks left while it is set |
| Freeze and unfreeze (key 5) | live | `main`; the Play tab's test holds the game frozen |
| Return to the options screen (key 6) | live | `main` |
| Quarters divided into named districts | confirmed | `district_table`, `show_district`: eight named districts |
| Every street has a name, every door a house number | confirmed | `build_sign_text`, `draw_street_sign`, `draw_door_number`; sides numbered odd and even, stepping by 2 |
| Behind every door a room or set of rooms | confirmed | `room_graph`: 107 rooms, some with doors on to further rooms |
| Characters with their own routes and personalities | confirmed | `character_records`, `ai_think`, the offer handlers at $84CA |
| Characters open to bribery with money, "normally a large amount" | differs | `offer_to_character`: money offered to any character is all taken ("how generous!") and nothing is given back; only things are exchanged |
| Cuchulainn cannot be killed | confirmed | the code has no routine that ends the game |
| Pickpockets and confidence tricks | live | `pickpocket`; `offer_exchange` keeps a thing a pickpocket did not ask for |
| One basic male and one female figure; a symbol under a new character and the name in the text display | confirmed | `sprites_women`, `sprites_men`, `show_character_names` |
| Iridi earned by working | differs | money comes in only from a buyer, a bank withdrawal and the dice: every write to `money` searched (`offer_countdown`, `pick_up`) |
| Iridi from gambling | live | `gaming_house`; a lockstep session started at the gaming house's door |
| Iridi from selling at a profit | confirmed | buyers pay more than the shops charge: a relic 500 and 750, a gold bar 600 and 800 |
| Iridi from stealing, very risky | confirmed | `exit_shop` lets most unpaid things out; `caught_stealing` takes everything |
| Banking, at a reasonable rate of interest | confirmed | `game_tick` adds 1 % at each nightfall; `bank_text` says "bank rate 1% per day" |
| Buy: pick up the thing, offer money to the shopkeeper | live | `offer_countdown`, shop kind 1 |
| Robbery | live | `pickpocket` |
| Character notes on the card: loeg, skar (invisibility), teth (jailer), bren (mapmaker), dain, mhor, ryde (pilot who lost his charts), pita (jewels), kara, keli, kahn (pickpockets) | confirmed | the offer handlers: skar unseen until the spell, ryde takes the map "galicia is far", pita takes jewels, bren sells maps, kara, keli and kahn pick pockets |

## Beyond the documentation

- Option 4, demo mode: play starts with the autorun on (`options_screen`).
- The gaming house: two dice, a minimum stake of 200, bet a at 2 to 1,
  bet b at evens; each die steps on from the face it showed last
  (`gaming_house`).
- The bank takes deposits 1,000 at a time and gives the whole balance
  back at once (`drop`, `pick_up`).
- Houses with a shelf charge 50 iridi to leave something behind
  (`exit_deposit`); portals charge 200 (`exit_portal`).
- The licence and platina, 10,000 iridi each, lock the shop's door until
  paid for (`exit_shop`). The pearl cannot leave its room without the
  licence (`exit_pearl`).
- Seven things a pickpocket never takes (`unstealable_items`).
- The telestone shows the view from skar's place for 60 ticks
  (`search_view`).
- Items $0D, $16 and $1C have empty names in `item_names`.
- The last room's text: "the end! ta from gg!" (`room_texts`).

## Open questions

- Which rooms a player reaches in a complete game, and in what order: the
  route has not been played through.
