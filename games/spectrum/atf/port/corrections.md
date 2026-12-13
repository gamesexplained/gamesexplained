# Comments the port corrected

Porting each routine to JavaScript meant reading every instruction of it,
and running the port in lockstep with the game showed where an earlier
reading was wrong. These comments in the listing were corrected, in
`work/atf.ctl` and so in `symbols.json` and `listing.json`.

| Address | What the comment says now | What the port showed |
|---|---|---|
| `$89A0` | The enemy's half of each kind is the half farthest from the kind's first object, because `$B976` returns through IX and the later distances are measured from the code at `$89E3` | The comment described what the routine was meant to do, not what it does |
| `$B976` | The distance routine takes its return address off the stack into IX and returns with JP (IX) | The comment left out that IX is changed |
| `$876C` | The factories are placed at least 100 units from the comms bases too, since `$8947` is not moved on for them | The comment left out the factories' distance from the comms bases |
| `$6D74` | A score equal to one in the hall of fame goes below it | The comment left out where an equal score goes |
| `$ECE2` | The security check's screen address routine, under a label of its own | Two routines shared one label |
| `$C96A` | Effect 4 is a missile's launch, noise from the ROM's first 4 KB | It called effect 4 the engine, which only the sound chip plays |
| `$E243` | The tune's stop writes its 0 into the ROM, from the key scan's HL, so the tune's flags stay set | The comment left out where the stop's write lands |
| `$A93E`, `$A8F4` | The far hit's burst has seven pictures, the last empty, which rubs the burst out | It said six pictures (found while drawing them for the Graphics tab) |
