# CONSTRUCTION DEPENDENCIES MATRIX

## Module Dependency Flow
```
types.ts (Schema v3 types)
  ├── cityWorldData.ts (Core districts, 22 baseline buildings, core road graph)
  ├── constructionData.ts (Land plots, modular building/road/decoration catalogs, upgrade defs)
  │     └── constructionSystem.ts (Grid snap, validator, land deeds, build timers, registration, upgrades, demolition)
  │           ├── citySimulation.ts (Dynamic node lookup, utility AI destination merge, save v3 migration)
  │           └── modularBuilder3d.ts (Reusable 3D procedural modules, scaffolds, road tiles, ghost preview, plot overlays)
  │                 └── City3DViewport.tsx (Raycast placer, Build Dock HUD, Mobile build bar, Upgrade/Demolish modal)
  │                       └── App.tsx (Cash sync, transaction hooks, Brew & Dream inventory/ingredient link, auto-save)
```

## Critical Integration Rules
- `constructionSystem.ts` MUST NOT import Three.js so all placement rules, road connectivity, economy guards, upgrade math, demolition refunds, and migration are deterministically testable in Node and React alike.
- Decoration placement (`0.5m` grid or free mode) never triggers road-graph or citizen-path recomputation.
- Demolition checks occupant lists in `state.citizens` and `state.buildings`, safely vacating any NPC inside before removing destinations or runtime entries.
