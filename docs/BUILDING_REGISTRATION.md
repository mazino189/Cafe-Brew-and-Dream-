# Dynamic Building Registration (`BUILDING_REGISTRATION.md`)

## 1. Simulation Hook Points
When `stepConstructionTimers()` completes a building's countdown, `registerConstructedBuilding(state, rec)` runs:
- **Building Runtime**: Registers `state.buildings[rec.buildingId]` with open-hour schedule checked via `isAnyBuildingOpenAtMinute()`.
- **Commercial Buildings**: Creates a live `BusinessState` (`biz_${rec.buildingId}`) stocked with products (e.g., pastries/ingredients with wholesale links for bakeries/groceries), enabling citizen shopping visits (`chooseNextCitizenActivity`) and wholesale purchases.
- **Residential Buildings**: Spawns up to 2 named residents (`createResidentForBuilding`) whose daily schedule includes `VisitingCafe` at `bld_brew_dream`, growing Brew & Dream's customer flow naturally.
- **Public / Recreation**: Updates `safetyScore` (`police`/`fire`) and `cityHappinessScore` by `bp.happinessBonus`.

## 2. World Collision & Interactables
- `resolvePlayerWorldCollision(..., extraBuildings)` adds rotated AABB colliders for every constructed non-recreation building.
- `getCameraObstacleBoxes(..., extraBuildings)` includes constructed buildings for Spring-Arm camera avoidance.
- `findNearestInteractable(..., extraBuildings)` registers every constructed building's `entrancePos` as an interactive door (`E` key / prompt).
