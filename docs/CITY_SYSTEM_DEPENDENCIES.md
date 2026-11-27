# Brew & Dream Town — System Dependencies

## Architectural Dependency Graph

```text
[src/core/engines.ts & data.ts]  <-- Shared ShiftType, Recipes, Ingredients, NPC Archetypes
        ^
        |
[src/city/types.ts]              <-- Pure domain interfaces (Districts, Buildings, Citizens, Transactions)
        ^
        |
[src/city/cityWorldData.ts]      <-- Coordinate map, AABB collisions, Pedestrian BFS Graph, Vehicle Routes, Events
        ^
        |
[src/city/citySimulation.ts]     <-- Pure simulation step: Clock, Weather, Utility AI, Economy Ledger, Save/Migration
        ^
        +-------------------------------+-------------------------------+
        |                               |                               |
[src/city3d/cityEnvironment.ts]  [src/city3d/City3DViewport.tsx] [src/components/CityPanels.tsx]
  (Reuses buildCafeEnvironment)    (Reuses buildCharacterActorRig)   (Read-only inspection + actions)
        ^                               ^                               ^
        +-------------------------------+-------------------------------+
                                        |
                                  [src/App.tsx]
        (Master coordinator: syncs POS queue, ingredients, cashVND, ShiftLedger, and Auto-Save)
```

## Key Contract Boundaries
- **No Circular Dependencies**: `cityWorldData.ts` never imports React or Three.js; `citySimulation.ts` never holds DOM or WebGL references.
- **Preserved Coffee Shop Core**: `cafe3d/` components (`buildCafeEnvironment`, `buildCharacterActorRig`, `createCafeTextures`) remain self-contained and are composed into `city3d/` via direct imports.
- **Unidirectional UI Updates**: `App.tsx` owns `cityStateRef` for 140ms simulation steps, pushing throttled snapshots to `City3DViewport` and `CityPanels`, while user actions dispatch back through explicit handler callbacks.
