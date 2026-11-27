# CITY BUILDER AUDIT — MASTER PROMPT 14 (PHASE 0)

## 1. Purpose
Audit the existing Brew & Dream Town (React 19 + TypeScript + Vite 6 + Three.js) codebase prior to implementing the Modular City Builder & Construction System so existing café gameplay, NPCs, open-world camera/controls, and persistence remain intact without duplicate systems.

## 2. Existing System Inventory & Reuse Plan

| Area | Current Implementation | Status | Reuse / Extension Strategy |
| --- | --- | --- | --- |
| 3D Scene Viewport | `src/city3d/City3DViewport.tsx`, `src/city3d/cityEnvironment.ts` | Verified | Add ground raycast placement ghost preview, modular constructed buildings/roads/decorations group, land plot ground borders, and construction scaffold rings inside existing Three.js scene lifecycle. |
| Camera & Input | `CameraMode` (`exploration`, `management`, `inspection`), `UnifiedInputRouter` | Verified | Add `'construction'` mode to `CameraMode` so `OrbitControls` pan/zoom/rotate stays active while player movement (`canWalk`) is automatically suspended during placement. |
| World Data & Colliders | `src/city/cityWorldData.ts` (`CITY_BUILDINGS`, `PEDESTRIAN_NODES`, `getBuildingColliders`) | Verified | Keep 22 core buildings immutable as baseline; combine constructed building colliders dynamically into `getBuildingColliders` and widen world player bounds into `D06`. |
| Economy & Ledger | `recordCityTransaction`, `BusinessState`, `playerCashVND` | Verified | Reuse `recordCityTransaction` with typed categories (`land_purchase`, `construction`, `road`, `decoration`, `upgrade`, `demolition_refund`) and non-negative guards. |
| NPC Navigation | `findPedestrianPath` (BFS over `PEDESTRIAN_NODES`), `chooseUtilityDestination` | Verified | Build `getAllPedestrianNodes(state)` merging core nodes + custom built road segments + newly built building entrance nodes; handle road/building removal rerouting cleanly. |
| Persistence | `CITY_SAVE_VERSION = 2`, `migrateSavePayload`, LocalStorage + JSON export | Verified | Upgrade cleanly to `CITY_SAVE_VERSION = 3` storing `landPlots`, `constructedBuildings`, `constructedRoads`, `placedDecorations`, and `buildingLevels` with backward-compatible v1/v2 migration. |

## 3. Non-Negotiable Preservation Constraints
1. `bld_brew_dream` at `(0, 0)` and `bld_bakery` at `(-10, -1.2)` remain untouched walkable interiors.
2. Core café POS, Barista Station, Drink Recipes, Inventory, and Shift Ledger remain decoupled from demolition or road edits.
3. No external `.glb`/`.png` URL dependencies; all modular buildings, roads, scaffolds, and decorations are procedurally built (`THREE.Group` + procedural `CanvasTexture`).
