# Batman — orientation

How to get from the contributor's own copy to the analysed state. Someone
else must be able to follow this exactly.

## The image

`batman[ocean_1988](pal)(!).zip` from the contributor's collection, a G64
image of Ocean's 1988 PAL disk of Batman: The Caped Crusader (the title
screen and the loading picture name it). Its SHA-256 and the five files on
it are in `media.json`. Nothing on it is a crack or a trainer: the directory
holds LOADER, F, PICCY, BAT1 and BAT2, and every file is the original's.

## From power-on to play

1. Attach the image to drive 8 and autostart it (`kit/c64/vice.py`
   `autostart`). LOADER loads at `$0316` over the system vectors and runs
   itself; it loads F to `$1000`.
2. F sends its fast loader to the drive, loads PICCY (the loading picture)
   to `$4000` and prints the menu: OCEAN SOFTWARE PRESENTS ... BATMAN,
   PRESS 1 FOR BATMAN PART 1, PRESS 2 FOR BATMAN PART 2
   (`reference/menu.png`).
3. Press 1 or 2. F shows the loading picture and loads BAT1 or BAT2
   (63,967 bytes each) to `$0620-$FFFE` from a loop in the `$0100` page,
   then jumps to `$0620` (`JMP $0620` at `$0164`).
4. The game starts at once in the Batcave with INSERT THE DISK... in the
   caption (`reference/bird-start-batcave.png`). No key is needed.

## Snapshots

- `parts/bird/work/entry.vsf` and `parts/fete/work/entry.vsf`: halted at
  `$0620`, the first instruction of each part, with the whole program in
  memory and nothing run yet. Both listings are built from these.
- `parts/bird/work/play.vsf`: part 1 in the Batcave a few seconds into play.

## The parts

| Part | Folder | File | Title |
|---|---|---|---|
| 1 | `parts/bird` | BAT1 | A Bird in the Hand (the Penguin) |
| 2 | `parts/fete` | BAT2 | A Fete Worse than Death (the Joker) |

Each is one load, the whole of memory, and nothing is read from the disk
afterwards: GAME OVER and the ending both restart the same part at
`game_start` (`$0620`). The two parts run one engine assembled at shifted
addresses, with their own rooms, objects, enemies and item routines;
the music driver and its tunes (`$F180-$FFD7`) are byte for byte the same
in both.

## The disassembler

regenerator2000 through `kit/c64/r2000.py`, one project per part
(`parts/<part>/work/batman.regen2000proj`, gitignored). Rebuild a project
from your own copy with `symbols_import.py` and the part's entry snapshot.
