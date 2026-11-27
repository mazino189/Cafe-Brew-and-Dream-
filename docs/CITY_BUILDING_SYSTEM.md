# Brew & Dream Town — Interactive Building System

## Building Registry & Functional Types
All 22 buildings in `CITY_BUILDINGS` (`src/city/cityWorldData.ts`) implement a unified schema (`CityBuildingDef` + `BuildingRuntimeState`):
- **Types**: `Commercial`, `Residential`, `PublicService`, `Recreation`, `Transportation`.
- **Attributes**: `buildingId`, `districtId`, `type`, `subCategory`, `ownership` (`player` | `npc` | `civic`), `openHour`/`closeHour`, `center`, `size` (collision AABB), `entrancePos`, `entranceNodeId`, `capacity`, `businessId`, and `serviceLabel`.

## Shared Building Interaction Framework
Players interact with buildings in two ways inside `City3DViewport.tsx` and `CityPanels.tsx`:
1. **Orbit Click Raycast (Layer 1)**: Clicking any building proxy selects it, lights up its ground selection ring, and exposes contextual actions in the bottom dock (e.g., *Enter 3D Cafe*, *Open POS*, *Buy Wholesale / Retail*, *Dispatch Waste Truck*, *Medical Checkup*, *City Events*).
2. **WASD Door Proximity (`E`)**: Walking the owner avatar within `4.2m` of any `entrancePos` highlights a door prompt in the top-left HUD strip so pressing `E` triggers the building's primary gameplay function directly.

## Open/Closed State Synchronization
On each `stepCitySimulation` tick, `isBuildingOpenAtMinute(buildingId, minuteOfDay)` updates `BuildingRuntimeState.isOpen`. Closed venues redirect NPC schedules safely to the Public Park or Home.
