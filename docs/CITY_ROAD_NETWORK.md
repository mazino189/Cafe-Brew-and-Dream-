# Brew & Dream Town — Road Network & Pedestrian Graph

## Road Corridors
- **Main Avenue (East–West)**: Centerline `Z = 11.6`, two-lane asphalt (`width = 8.4m`, `Z ∈ [7.4, 15.8]`), dashed center divider, right-hand traffic lanes (`Z = 13.6` eastbound, `Z = 9.6` westbound).
- **West Boulevard (North–South)**: Centerline `X = -20.0`, two-lane asphalt (`width = 8.4m`, `X ∈ [-24.2, -15.8]`), northbound `X = -17.8` and southbound `X = -22.2`.
- **East Side Street (North–South)**: Centerline `X = 26.0`, service road separating D01/D04 from D06 Expansion Zone.
- **North Service Lane**: Centerline `Z = -10.5`, providing access behind Brew & Dream to City Service Area (`D05`).

## Zebra Crosswalks & Traffic Separation
Three marked zebra crosswalk zones (`CROSSWALK_ZONES` in `src/city/cityWorldData.ts`):
- `cw_west` (`X = -16, Z = 11.6`)
- `cw_cafe` (`X = 0, Z = 11.6`) — directly linking Brew & Dream front sidewalk to Public Park
- `cw_east` (`X = 18, Z = 11.6`)

## Pedestrian Sidewalk Graph (`PEDESTRIAN_NODES`)
- Connected bidirectional graph of sidewalk waypoints (`sw_n_*`, `sw_s_*`, `sw_w_*`), park paths (`park_fountain`), and building thresholds (`ent_*`).
- `findPedestrianPath(fromId, toId)` computes shortest sidewalk-legal routes via Breadth-First Search so residents always stay on sidewalks and crosswalks rather than cutting diagonally through buildings.
