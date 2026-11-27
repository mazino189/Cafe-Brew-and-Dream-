# Brew & Dream — City Builder Architecture

## 1. Engine & Design Principles
- **Stack**: React 19 + TypeScript + Three.js (`City3DViewport.tsx`) + pure deterministic TypeScript simulation (`citySimulation.ts`, `constructionSystem.ts`).
- **Extension Over Rewrite**: Preserves Brew & Dream (`(0, 0)`), Bakery interior cutaway, 22 core buildings, 16 base residents, 5 vehicles, and 3-mode open-world camera (`exploration`, `management`, `inspection`), adding a 4th mode (`construction`) toggled via `B` or HUD dock.
- **Acyclic Module Dependency Graph**:
  - `src/city/types.ts` (shared data contracts)
  - `src/city/cityWorldData.ts` (core geometry, colliders, interactables, `CITY_SAVE_VERSION = 3`)
  - `src/city/constructionData.ts` (7 land plots `L01–L07`, 19 building blueprints, 9 road pieces, 6 decoration props)
  - `src/city/constructionSystem.ts` (pure placement validator, land deeds, dynamic road/pathfinding merger, build timers, registration, upgrades, relocation, safe demolition)
  - `src/city/citySimulation.ts` (integrates construction countdowns, dynamic NPC pathfinding, citizen visits, and v1/v2→v3 save migration)
  - `src/city3d/modularBuilder3d.ts` (procedural 3D mesh factories for scaffolds, Level 1–3 buildings, roads, props, plot deeds, and placement ghost)
  - `src/city3d/City3DViewport.tsx` (ground-plane raycasting, diffed 3D mesh reconciliation with geometry/material disposal, desktop & mobile build HUD)
