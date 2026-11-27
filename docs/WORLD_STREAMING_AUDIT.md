# WORLD STREAMING AUDIT — DISTRICT CHUNK & SIMULATION SEPARATION

## 1. Audit Findings
- All 6 districts (`D01`–`D06`) fit within `[-62..+62] x [-46..+44]` meters in Brew & Dream Town.
- Simulation entities (16 Citizens, 5 Vehicles, 22 Building runtime states, 9 Business ledgers) are updated inside `stepCitySimulation` independently of 3D mesh chunk visibility so citizen schedules, needs, wages, and supply chains never freeze when distant districts stream out.

## 2. Adopted Streaming Design
- **Resident Core**: `dist_01_coffee` (Brew & Dream Coffee Shop + French Bakery + Flower Shop + Grocery + Convenience) remains resident at all times (`loadAlways = true`).
- **Proximity Chunk Streaming (`updateStreaming` in `src/city3d/cityEnvironment.ts`)**:
  - `loadR = 54m`, `unloadR = 68m` with 14m hysteresis gap to prevent frame-border thrashing.
  - High-altitude City Management cameras (`cameraHeight > 22m`) automatically reveal all district chunks so city-wide panning and overlay inspection never show missing neighborhoods.
  - Player-occupied district is always forced visible regardless of camera distance.
