# OPEN WORLD ARCHITECTURE — BREW & DREAM TOWN

## 1. Layered Module Topology
- **Core Simulation (`src/city/types.ts`, `src/city/cityWorldData.ts`, `src/city/citySimulation.ts`)**:
  - Deterministic TypeScript state holding clock, weather, 22 buildings, 16 citizens, 5 vehicles, 9 linked businesses, player transform, active interior ID, camera mode/style, overlay layers, and quality profile.
- **3D Presentation & Spatial Systems (`src/city3d/`)**:
  - `City3DViewport.tsx`: WebGLRenderer (`RoomEnvironment` IBL, ACES Filmic, dynamic DayPhase + Weather lighting, 60fps loop).
  - `cityEnvironment.ts`: Procedural district geometry chunks (`dist_01_coffee` .. `dist_06_expansion`), Brew & Dream café floor reuse (`buildCafeEnvironment`), Bakery walkable interior (`buildBakeryInterior`), and chunk streaming controller.
  - `inputRouter.ts`: Unified input router (Keyboard, Mouse look/zoom, Gamepad API, Mobile virtual thumbstick + buttons).
  - `managementOverlays.ts`: 6 toggleable visualization layers (`boundaries`, `business`, `residential`, `traffic`, `population`, `navigation`).
  - `bakeryInterior.ts`: Dedicated walkable interior scene with wood-fired oven, bread racks, Baker Bảo Châu rig, Layer-1 glass counter proxy, and exit doormat.
- **Integration Layer (`src/App.tsx`, `src/components/CityPanels.tsx`)**:
  - Syncs live city simulation ticks (140ms) with Brew & Dream POS orders, wholesale/retail inventory, shift ledger cash, and v2 LocalStorage auto-save.
