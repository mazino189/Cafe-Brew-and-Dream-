# WORLD PERSISTENCE & SCHEMA MIGRATION (`CitySaveSystem v2`)

## 1. Persisted State (`src/city/types.ts`, `src/city/citySimulation.ts`)
- **Save Schema Version**: `CITY_SAVE_VERSION = 2`.
- Every auto-save cycle and manual Save / JSON export envelope persists:
  - `clock`, `weather`, `services`, `buildings` (by `buildingId`), `citizens` (by `npcId`, including `reservedSlotKey`, `stuckSeconds`), `businesses` (by `businessId`), `vehicles`, `transactions`.
  - **Open-World State**: `playerPosition`, `playerFacingY`, `playerStamina`, `activeInteriorId`, `exteriorReturnPos`, `cameraMode`, `cameraStyle`, `activeOverlayLayers`, and `qualityProfile`.

## 2. Backward-Compatible Migration (`migrateSavePayload`)
- `v1` saves (`schemaVersion: 1`) are automatically upgraded on load or JSON import:
  - Missing `activeInteriorId` defaults to `null`, `exteriorReturnPos` to `null`.
  - Missing `cameraMode` defaults to `'management'`, `cameraStyle` to `'spring_arm'`, `activeOverlayLayers` to `['boundaries']`, `qualityProfile` to `'pc_high'`.
  - Missing citizen reservation/stuck recovery fields are safely backfilled so legacy saves never crash.
