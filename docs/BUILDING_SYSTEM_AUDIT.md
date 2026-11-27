# BUILDING SYSTEM AUDIT — MODULAR CONSTRUCTION READINESS

## 1. Current Building Representation (`BuildingDef` & `BuildingRuntimeState`)
- Currently `CITY_BUILDINGS` contains 22 static definitions + `bld_expansion_zone` with `buildingId`, `districtId`, `type`, `subCategory`, `center`, `size`, `entrancePos`, `openHour`, `closeHour`, `capacity`, and `businessId`.
- `cityEnvironment.ts` loops over `CITY_BUILDINGS` once at scene startup to build exterior meshes, Layer-1 picking proxies, and doorway rings.

## 2. Identified Gaps Addressed by Modular Pipeline
1. **Dynamic Runtime Instantiation**: Constructed buildings cannot rely on startup-only loops; `City3DViewport` / `cityEnvironment` needs a dynamic construction mesh reconciler syncing `state.constructedBuildings`, `state.constructedRoads`, and `state.placedDecorations` without rebuilding static districts.
2. **Modular Architectural Components**: New buildings must compose reusable procedural parts (foundation plinth, bevelled walls, recessed glazed windows, doors, pitched/parapet roofs, awnings, signage, plus level 2–3 architectural expansions like balconies, rooftop pergolas, and patio umbrellas) rather than bare monochrome boxes.
3. **Construction Lifecycle State**: Support `'constructing'` (scaffold + timer) before `'operational'` activation and functional registration.
4. **Reversible Registration & Upgrades**: Upgrades compute multipliers deterministically from `level` (`1..3`) so saving and reloading never double-applies stat increments.
