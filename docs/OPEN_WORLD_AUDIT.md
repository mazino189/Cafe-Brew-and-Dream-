# OPEN WORLD ARCHITECTURE AUDIT — BREW & DREAM TOWN

## 1. Stack & Baseline Verification
- **Runtime Stack**: React 19 + TypeScript 5.8 + Vite 6 + Three.js (`WebGLRenderer`, `OrbitControls`, `RoomEnvironment`) + Tailwind CSS v4.
- **Preserved Existing Systems**: Brew & Dream POS Counter, Barista Station, Drink Recipes, Inventory & Upgrades, NPC Satisfaction Calculator, Shift Ledger, and City Simulation (`CityClock`, `Weather`, `Economy`, `16 Citizens`, `5 Vehicles`).

## 2. Sub-System Audit Matrix

| Subsystem | Prior State | Open World Status | Notes |
| --- | --- | --- | --- |
| Existing 3D Scene (`City3DViewport.tsx`) | Management OrbitControls + basic WASD exploration | **Upgraded** | Added Hybrid Camera, Smooth Transitions, Mobile Touch HUD, 5 Management Overlays, Quality Profile |
| Camera System | Fixed OrbitControls + simple follow lerp | **Upgraded** | Mode A (Spring-Arm + Fixed Chase), Mode B (Management Pan/Zoom/Rotate), Mode C (Inspection) |
| Player Controller & Input | Keyboard WASD only | **Upgraded** | `UnifiedInputRouter` (Keyboard + Mouse Drag + Gamepad API + Mobile Virtual Thumbstick) |
| World Coordinates & Collisions | Solid bounding box around `bld_brew_dream` & `bld_bakery` | **Upgraded** | Walkable interiors (`BREW_INTERIOR_COLLIDERS`, `BAKERY_INTERIOR_COLLIDERS`) on shared Y-up world origin |
| NPC Navigation (`citySimulation.ts`) | RoadNode BFS + radial sidewalk movement | **Upgraded** | Added building entrance slot reservations (`reservedSlotKey`) & 3.5s stalled recovery (`stuckSeconds`) |
| Building Entry | Clicking/pressing E opened Café 3D tab or Hub | **Upgraded** | Direct street walk-in for Brew & Dream; seamless interior entry/exit with `exteriorReturnPos` for French Bakery |
| World Streaming | Static full scene visibility | **Upgraded** | D01 permanent + D02–D06 proximity chunk streaming with hysteresis (`loadR=54`, `unloadR=68`) |
| Save/Load (`CitySaveSystem`) | Schema `v1` | **Upgraded to `v2`** | Persists `activeInteriorId`, `exteriorReturnPos`, `cameraMode`, `cameraStyle`, `activeOverlayLayers`, `qualityProfile` with v1->v2 migration |
