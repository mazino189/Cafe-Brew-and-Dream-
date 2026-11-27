# Modular Building System (`MODULAR_BUILDING_SYSTEM.md`)

## 1. Blueprint Catalog (19 Archetypes)
Defined in `MODULAR_BUILDINGS` (`src/city/constructionData.ts`):
- **Residential (5)**: `bp_house_small` (Nhà Nhỏ Gác Xép), `bp_house_medium` (Nhà Phố 2 Tầng), `bp_house_large` (Biệt Thự Vườn), `bp_townhouse` (Nhà Liền Kề Phố Cổ), `bp_apartment` (Chung Cư Mini Mới).
- **Commercial (6)**: `bp_bakery_mod`, `bp_grocery_mod`, `bp_cafe_branch`, `bp_bookstore_mod`, `bp_boutique_mod`, `bp_office_mod`.
- **Public Service (4)**: `bp_clinic_mod`, `bp_police_mod`, `bp_school_mod`, `bp_library_mod`.
- **Recreation (4)**: `bp_park_mod`, `bp_playground_mod`, `bp_fountain_mod`, `bp_community_mod`.

## 2. Construction Lifecycle
1. Player places a validated blueprint -> `placeModularBuilding()` creates a `ConstructedBuildingRecord` with `status: 'constructing'`, `buildDurationSeconds` (`4–7s`), and deducts `buildCostVND`.
2. `buildModularBuildingGroup()` renders a rising timber scaffold + orange construction banner during `status === 'constructing'`.
3. `stepConstructionTimers()` ticks countdowns inside `stepCitySimulation()`. Upon completion, `registerConstructedBuilding()` flips status to `'operational'`, swaps 3D geometry to the finished structure, and emits an in-game completion notice.
