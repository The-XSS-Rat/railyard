# Roadmap

The plan for Railyard, in order. Checked items are done.

## 1. Grid and level format

- [x] Grid model with track pieces, fixed cells, stations and signals
- [x] Level JSON format and `parseLevel` validation
- [x] Starter levels 001 to 003 with documented solutions

## 2. Simulation core

- [x] Basic tick simulation: movement, derailment, collisions, arrival
- [ ] Signal toggling during play
- [ ] Full test coverage of the tick rules

## 3. Signal blocks and deadlock detection

- [ ] Group track into signal blocks
- [ ] Detect deadlocks with graph cycle checks over the track network
- [ ] Report deadlocks to the player with a clear reason

## 4. Renderer and editor polish

- [ ] Canvas renderer for track, trains and stations
- [ ] Piece placement editor with undo and redo
- [ ] Playback controls: play, pause, step, speed

## 5. Level solver

- [ ] Search for a track layout within the piece budget
- [ ] Prove each shipped level is winnable
- [ ] Run the solver in CI for every level file

## 6. Campaign and sharing

- [ ] Ten levels with increasing difficulty
- [ ] Replay share link that encodes a level and a solution
