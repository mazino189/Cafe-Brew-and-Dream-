# INTERACTION SYSTEM AUDIT (Phase 0 — Master Prompt 16)

## 1. Platform & Engine Context
- **Runtime**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Three.js (`^0.187.0`) browser SPA (`port 3000`), **not** a native Unity Editor project.
- **Implication**: Physics raycasting (`THREE.Raycaster`), world bounds (`resolvePlayerWorldCollision`, `getCameraObstacleBoxes`), animation blending (`THREE.MathUtils.damp`), procedural 3D meshes (`THREE.Group`), and Web Audio API synthesis replace Unity `Collider`/`Trigger`/`Animator`/`AudioSource`. Unity Editor checks and external `.fbx`/`.anim` clip imports are classified `BLOCKED (Web/Three.js Runtime)` with TypeScript/Three.js procedural equivalents verified or scheduled.

## 2. System Audit Classification Table

| Subsystem | Current Source | Classification | Findings & Gaps |
|---|---|---|---|
| **Player Input System** | `src/city3d/inputRouter.ts` | **Existing and Verified** | Handles WASD/Arrow movement, Shift sprint, Gamepad axes/buttons, Mobile Virtual Joystick, `E`/`M`/`V`/`H`/`R`/`B` keys. **Gap**: Lacks `F`/Left-Click confirm, `G`/Right-Click drop/cancel, `ESC` cancel, configurable binding map, and contextual action locks. |
| **Player Avatar & Camera** | `src/city3d/City3DViewport.tsx`, `src/cafe3d/characterRig.ts` | **Existing and Verified** | 3rd-person Exploration mode (`spring_arm` + `fixed_chase`) with collision resolution (`resolvePlayerWorldCollision`) and procedural walk/run/idle animations. **Gap**: No dedicated `InteractionController` FSM (`Idle->Detecting->Approaching->Aligning->Interacting->Holding->Completing`). |
| **Proximity Interactable Registry** | `src/city/cityWorldData.ts` (`INDOOR_INTERACTABLES`, `STREET_INTERACTABLES`) | **Partially Implemented** | Simple Euclidean distance `findNearestInteractable()` for doors, bakery counter, Brew POS (`int_brew_pos`), and espresso machine (`int_brew_espresso`). **Gap**: No view-cone dot product check, no line-of-sight AABB occlusion check, no priority ranking (object vs NPC vs station), no hover highlight ring or world tooltip. |
| **World Objects & Doors** | `src/cafe3d/cafeEnvironment.ts`, `src/city3d/cityEnvironment.ts` | **Partially Implemented** | Static doors, counters, chairs, tables, and park benches exist visually; `seatAnchors` provides chair/table coordinates. **Gap**: Doors do not physically swing/animate open; chairs/benches have no player sit/stand state; no pickupable 3D cups/plates/trays/crates/sponges/tools; no surface placement slots. |
| **Dual-Viewport Cafe Interior** | `src/cafe3d/Cafe3DScene.tsx` & `src/city3d/City3DViewport.tsx` | **Partially Implemented** | Both views share `buildCafeEnvironment` and `characterRig.ts`, yet `Cafe3DScene` runs local actor movement from `orderQueue` while `City3DViewport` runs city citizens. **Gap**: No unified `InteractionWorldState` syncing physical stations, items, NPCs, orders, and seated drinkers across both viewports. |
| **Interaction Audio System** | N/A | **Missing** | No procedural Web Audio API SFX synthesizer exists for pickup, place, door swing, grinder, espresso pump, steamer, POS chime, cash register, serve, or failure feedback. |
| **Mobile Touch Interaction HUD** | `src/city3d/City3DViewport.tsx` | **Partially Implemented** | Virtual joystick, sprint, and single `Interact` button exist. **Gap**: Lacks contextual `Pickup`, `Place`, `Drop`, `Talk`, `Serve`, `Cancel` buttons gated strictly by state and ≥44px touch targets. |
| **Save / Load Interaction State** | `src/city/citySimulation.ts` (`CITY_SAVE_VERSION = 4`) | **Existing and Verified (City/NPC)** / **Missing (Items & Orders)** | v4 persists citizens, businesses, buildings, slots, and player position. **Gap**: Held item state, world item placements, active barista machine step, and paid order idempotency need v5 persistence with mid-transfer recovery. |
| **Unity Scene / Prefab Collider Setup** | N/A (Unity Editor) | **BLOCKED (Web/Three.js Runtime)** | Project has no Unity C#/Scene runtime; equivalent Three.js `Box3`/AABB obstacle checks and raycast Layer 1 proxies are used instead. |

## 3. Audit Conclusion
Existing navigation, collision, building registries, and `seatAnchors` are solid and must be preserved. Master Prompt 16 will layer a single authoritative TypeScript `src/interaction/` module over existing systems—zero duplicate economies, recipes, or NPC registries.
