# DISTRICT STREAMING & LOD ARCHITECTURE

## 1. Visual Chunk Partitioning (`src/city3d/cityEnvironment.ts`)
- Each of the 6 districts owns a dedicated `THREE.Group` chunk inside `districtChunks`:
  - `dist_01_coffee` (`loadAlways = true`): Always mounted & visible (contains Brew & Dream, French Bakery, Grocery, Convenience, Florist).
  - `dist_02_residential`, `dist_03_commercial`, `dist_04_park`, `dist_05_service`, `dist_06_expansion`: Streamed via `updateStreaming(focusX, focusZ, playerX, playerZ, cameraHeight)`.

## 2. Hysteresis & Quality Profiles
- **Hysteresis Radii**:
  - `loadR = 54m`: loads district chunk when focus or player enters within 54m of district bounding box.
  - `unloadR = 68m`: unloads district chunk only once both focus and player exceed 68m (`14m` hysteresis band prevents pop-in oscillation).
  - **Management Overview Override**: When `cameraHeight > 22m`, all 6 districts stay visible for full city oversight.
- **Simulation LOD & Quality Profiles (`pc_high` / `mobile_eco`)**:
  - `mobile_eco`: Caps pixel ratio (`1.25`), narrows shadow map/distance updates, skips distant expression texture redraws (`distSq > 1024`), and prioritizes nearby rendering without interrupting simulation ticks.
