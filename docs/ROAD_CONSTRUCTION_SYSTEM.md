# Road Construction & Dynamic Graph System (`ROAD_CONSTRUCTION_SYSTEM.md`)

## 1. Modular Road Pieces (9 Types)
Defined in `MODULAR_ROADS` (`src/city/constructionData.ts`):
- `road_main_straight`, `road_secondary_straight`, `road_residential`, `road_corner`, `road_t_junction`, `road_cross`, `road_sidewalk_path`, `road_crosswalk`, `road_parking`.
- Placed on `1.0m` snap grid (`validateRoadPlacement`), rejecting building/existing-road overlaps and advising with Yellow warning if isolated from the main street spine.

## 2. Live Pathfinding & Plot Connectivity Sync
- **Plot Access**: `recomputePlotRoadAccess(state)` runs immediately after `placeModularRoad()` and `removeConstructedRoad()`, dynamically unlocking road-gated plots (`L03`, `L04`) when a road comes within `7.5m`.
- **NPC Navigation Merger**: `getCombinedPedestrianNodes(state)` merges static `PEDESTRIAN_NODES` with every `ConstructedRoadRecord.nodeId` (auto-linked bidirectional edges within `11.5m`) and every operational `ConstructedBuildingRecord.entranceNodeId` (auto-linked within `22m`).
- **Safe Rerouting**: `removeConstructedRoad()` refunds **50%** and immediately recalculates `waypointIds` for any walking citizen whose path referenced the removed `nodeId`.
