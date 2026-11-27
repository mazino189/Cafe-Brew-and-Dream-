# Brew & Dream Town — Technical Architecture

## Separation of Concerns
1. **Simulation Layer (`src/city/`)**:
   - `types.ts`: Strict TypeScript interfaces for simulation state, entities, economy transfers, and React/3D viewport contracts.
   - `cityWorldData.ts`: Immutable world topology—AABB building footprints, entrance coordinates, 2D pedestrian waypoint graph (`findPedestrianPath`), closed road splines (`CITY_VEHICLE_ROUTES`), and crosswalk bounds.
   - `citySimulation.ts`: Deterministic `stepCitySimulation(state, dt, callbacks)` advancing clock, weather, resident utility AI, economy transactions, vehicle traffic, and civic metrics.
2. **3D Presentation Layer (`src/city3d/`)**:
   - `cityTextures.ts`: Procedural `CanvasTexture` generator for asphalt, grass, windows, and Vietnamese storefront signage.
   - `vehicles3d.ts`: Procedural multi-mesh vehicle builders with wheel spin and headlight emissive control.
   - `cityEnvironment.ts`: Composes the existing `buildCafeEnvironment` at `(0, 0, 0)` inside the 6-district city geometry, instanced trees, streetlamps, market event stalls, and rain particle pool.
   - `City3DViewport.tsx`: Isolated WebGL canvas lifecycle with `RoomEnvironment` IBL, Layer-1 raycast picking proxies, Orbit + District camera interpolation, Third-Person WASD explorer avatar, and software-WebGL GPU fence pacing.
3. **Management UI & State Coordinator (`src/components/CityPanels.tsx` & `src/App.tsx`)**:
   - Coordinates POS ticket queue, inventory units, Shift Ledger, and `CitySimulationState` without duplicating source-of-truth financial state.
