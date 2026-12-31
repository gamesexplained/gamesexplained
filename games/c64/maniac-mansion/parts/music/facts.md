# Maniac Mansion, the music player — verified technical facts

From the listing of sound 2 as the opening leaves it in the heap at
`$B5AC` (`parts/music/work/music.vsf`). Symbols are this part's.

- Sounds 1 and 2 are one program on two disk sides: 1,471 bytes with the
  heap's header, loaded by the scripts before a tune plays and thrown out
  like any sound. It is position-independent only through main's tables of
  its own offsets (`player_offsets_lo`, main `$547E`), which main turns into
  addresses each time the heap moves it.
- `music_start` begins a tune; `music_frame` runs once a frame. A tune's
  byte 4 has a bit for each voice it uses and byte 5 its tempo A; note
  length k is k times A less 2 frames, k 1 to 32 (`build_lengths`).
- A voice's part is a list of events: 0 ends it, `$FF` rests, anything else
  is a note 0 to 96 (`read_event`, `pitch_table`), followed by a length and
  up to two more bytes choosing an instrument (`event_extras`).
- Instruments are not data of the player's: they are the bytes of a sound
  effect, 5 and then 17, copied into sound 3, 4 or 5 (`set_instrument`), which
  the ordinary sound engine then plays. The music is effects started in time.
- The pitch table is tuned to an NTSC machine's clock, so on a PAL one the
  music is about two thirds of a semitone flat, and slower by a sixth.
- A byte with bit 6 set is read as an instrument (`event_extras`); in the
  next game's player it is a cue for the scripts.
