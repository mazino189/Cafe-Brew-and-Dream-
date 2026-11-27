# CITY BUILDER IMPLEMENTATION ROADMAP

## Vertical Slice First -> Full Modular Expansion

| Checkpoint | Deliverable | Verification Gate |
| --- | --- | --- |
| 01. Audit | Phase 0 audit documentation & coordinate verification | 4 audit docs authored |
| 02. Schema & Catalog | Land plots (`D06` + `D02/D03/D04` infills), Grid (`1m`/`0.5m`/free), Blueprints (Res/Com/Pub/Rec, Roads, Decorations) | TypeScript strict typecheck |
| 03. Land & Economy | `purchaseLandPlot`, `sellLandPlot`, duplicate-ownership prevention, `recordCityTransaction` | Automated Node transaction checks |
| 04. Grid Validator | Bounds check, plot ownership, overlap check, road access check, cash check, Green/Yellow/Red feedback | Automated placement validation tests |
| 05. Roads & Nav Graph | 8 modular road types updating `getAllPedestrianNodes` dynamically + road removal rerouting | BFS pathfinding & reroute tests |
| 06. Build Timers & Registration | Construction timer -> operational switch -> registers Business / Residents / Public happiness | Simulation tick registration tests |
| 07. Upgrades, Relocate & Demolish | Level 1–3 deterministic upgrades (no duplicate load scaling), Relocate preserving ID, 70% refund Demolish with occupancy evacuation | Automated lifecycle & reload tests |
| 08. 3D Rendering & Build UX | Procedural `modularBuilder3d.ts`, ground raycast ghost, Scaffold meshes, Plot borders, PC + Mobile Build Dock | Production build + lint + runtime test |
| 09. Persistence & Final QA | Save `v3` + v1/v2 migration + full QA docs (`OPEN` + `CITY_BUILDER_*`) | End-to-end verification suite |
