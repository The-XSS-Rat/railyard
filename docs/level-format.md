# Level format

Levels live in `levels/*.json` and are validated by `parseLevel` in `src/core/level.ts`.
The authoritative types are in `src/core/types.ts`.

## Top-level fields

| Field         | Type                | Meaning                                                        |
|---------------|---------------------|----------------------------------------------------------------|
| `id`          | string              | Stable identifier, matches the file name, e.g. `001-first-line`. |
| `name`        | string              | Human-readable title shown to the player.                      |
| `width`       | integer             | Grid width in cells.                                           |
| `height`      | integer             | Grid height in cells.                                          |
| `fixed`       | array               | Pre-placed cells the player cannot change (see below).         |
| `trains`      | array               | Trains to route (see below).                                   |
| `pieceBudget` | integer             | Maximum number of track pieces the player may place.           |
| `maxTicks`    | integer             | The level is lost if the simulation reaches this tick.         |

## Coordinates and directions

- `(0,0)` is the top-left cell. `x` grows east, `y` grows south.
- Directions are `N`, `E`, `S`, `W`. `N` is `(0,-1)`, `E` is `(1,0)`, `S` is `(0,1)`, `W` is `(-1,0)`.

## Pieces

| Piece | Joins                 |
|-------|-----------------------|
| `NS`  | north and south (straight) |
| `EW`  | east and west (straight)   |
| `NE`  | north and east (curve)     |
| `ES`  | east and south (curve)     |
| `SW`  | south and west (curve)     |
| `WN`  | west and north (curve)     |
| `X`   | crossing: `NS` and `EW` at once; trains go straight through |

## Fixed cells

Each entry in `fixed` places an unchangeable cell. Every field except `x` and `y` is optional:

```json
{ "x": 7, "y": 2, "piece": "EW", "station": "red", "signal": "green" }
```

- `piece`: a track piece id. Omitted means no track.
- `station`: a colour (`red`, `blue`, `yellow`, `green`). Stations sit on track.
- `signal`: `red` or `green`. Omitted means no signal.

Any cell not listed in `fixed` starts empty and may receive a piece from the player, up to `pieceBudget`.

## Trains

```json
{ "id": "t1", "color": "red", "x": 0, "y": 2, "heading": "E", "departTick": 0 }
```

- `id`: unique within the level.
- `color`: the train's colour. It only scores at a station of the same colour.
- `x`, `y`: spawn cell. It must hold track.
- `heading`: the direction the train leaves its spawn cell.
- `departTick`: the train waits until tick `departTick + 1` and then starts moving.

## Tick rules (summary)

These match the contract in `src/core/types.ts`. Each tick, in order:

1. `tick += 1`. Waiting trains whose `departTick <= tick - 1` start moving.
2. Each moving train computes its target cell `(x,y) + delta(heading)`.
   - Off-grid, no track on the target, or the track does not connect to the entry edge: the train crashes (derails).
   - Target has a red signal: the train waits in place this tick.
3. All other moving trains move at once. The new heading is `exitFor(targetPiece, opposite(oldHeading))`.
4. Two or more non-arrived trains on one cell, or two trains that swap cells: all of them crash.
5. A moving train on a station of its own colour arrives and leaves the collision checks.
6. Status: `won` when every train has arrived; `lost` when any train crashed or `tick >= maxTicks`; otherwise `running`.

Consequences worth remembering when designing levels:

- A train moves one cell per tick, so a train spawned at tick 0 reaches the cell `n` steps away at tick `n`.
- A waiting train sits on its spawn cell and counts for collisions even before it departs. Avoid routes that pass through another train's spawn cell before it has left.
- An arrived train is removed from collision checks, so other trains may pass through its station afterwards.

## Designing a level

1. Sketch the intended route on paper and count the cells each train passes, giving the tick at which it reaches each cell.
2. Check every crossing: two trains must never share a cell on the same tick.
3. Set `pieceBudget` to the number of empty cells the solution needs, plus one spare.
4. Set `maxTicks` generously: the longest train's route plus a margin.
5. Describe the intended solution under "Starter level solutions" below.

## Starter level solutions

### 001 First Line (8x5, `pieceBudget` 3, `maxTicks` 30)

The red train spawns at `(0,2)` heading east. Cells `(3,2)` and `(4,2)` are empty, and the player places an `EW` straight in each.

- Place `EW` at `(3,2)` and `(4,2)`.
- Timeline: tick 1 at `(1,2)`, tick 2 at `(2,2)`, tick 3 at `(3,2)`, tick 4 at `(4,2)`, tick 5 at `(5,2)`, tick 6 at `(6,2)`, tick 7 arrives at the red station `(7,2)`. Won at tick 7.

### 002 The Bend (8x6, `pieceBudget` 3, `maxTicks` 40)

The red train spawns at `(0,1)` heading east, and the station is at `(4,3)`. The route must go south and then east, so the player places two curves in the empty cells `(1,1)` and `(1,3)`.

- Place `SW` at `(1,1)`: the train enters from the west and leaves south.
- Place `NE` at `(1,3)`: the train enters from the north and leaves east.
- Timeline: tick 1 at `(1,1)` (heading south), tick 2 at `(1,2)`, tick 3 at `(1,3)` (heading east), tick 4 at `(2,3)`, tick 5 at `(3,3)`, tick 6 arrives at the red station `(4,3)`. Won at tick 6.

### 003 Crossing (9x7, `pieceBudget` 2, `maxTicks` 40)

The red train runs east along row 3. The blue train starts at `(4,0)` heading south along column 4, and both routes cross at `(4,3)`. The only empty cell is the crossing itself.

- Place `X` at `(4,3)`. Both trains pass straight through it.
- The blue train has `departTick` 3, so it starts moving at tick 4 and reaches the crossing later than the red train.
- Timeline:
  - Red: tick 4 at `(4,3)`, tick 5 at `(5,3)`, tick 6 at `(6,3)`, tick 7 at `(7,3)`, tick 8 arrives at the red station `(8,3)`.
  - Blue: tick 4 at `(4,1)`, tick 5 at `(4,2)`, tick 6 at `(4,3)`, tick 7 at `(4,4)`, tick 8 at `(4,5)`, tick 9 arrives at the blue station `(4,6)`.
- The trains are never on the same cell on the same tick, so there is no collision. Won at tick 9.
- If the blue train departed at tick 1 instead, it would reach `(4,3)` on tick 4, the same tick as the red train, and both would crash.
