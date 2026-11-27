# OPEN WORLD QA & VERIFICATION REPORT

## 1. Evidence-Based Verification Summary

| Check | Status | Verification Method & Measured Result |
| --- | --- | --- |
| TypeScript Static Typecheck (`tsc --noEmit`) | **VERIFIED** | Passed with 0 errors across all modules including `inputRouter.ts`, `bakeryInterior.ts`, `managementOverlays.ts`, `City3DViewport.tsx`, `CityPanels.tsx`, `App.tsx`. |
| Production Bundle (`npm run build` / `compile_applet`) | **VERIFIED** | Passed cleanly with Vite bundle completion. |
| Dev Server Availability (`http://localhost:3000`) | **VERIFIED** | Returned `HTTP_STATUS: 200` after `restart_dev_server`. |
| Initial City State & Save Schema `v2` | **VERIFIED (Node Engine Run)** | `createInitialCityState(150000)` produced `saveVersion: 2`, `23` building records, `16` citizens, `5` vehicles. |
| Brew & Dream Walk-In + Interior Collision | **VERIFIED (Node Engine Run)** | `isPointInsideBrewAndDream(0, 1.5) === true`, `(0, 10) === false`; `resolvePlayerWorldCollision(0, -1.6, 0.45, 'bld_brew_dream')` pushed player out of counter (`z = -1`). |
| French Bakery Interior Bounds Clamping | **VERIFIED (Node Engine Run)** | `resolvePlayerWorldCollision(-18, 0, 0.45, 'bld_bakery')` clamped player to `x = -12.25` inside bakery interior. |
| Spring-Arm Camera Ray-AABB Collision | **VERIFIED (Node Engine Run)** | `computeSpringArmCollisionFraction(-10, 1.48, 4.5, -10, 2.5, -4.0, boxes)` returned `0.24`, preventing wall clipping through `bld_bakery`. |
| Contextual Indoor Interactable Detection | **VERIFIED (Node Engine Run)** | `findNearestInteractable` resolved `int_brew_pos` inside Brew & Dream and `int_bakery_exit` inside Bakery. |
| Citizen Simulation Stability (120 Ticks) | **VERIFIED (Node Engine Run)** | 120 simulation ticks completed with `NaN === false` on all 16 citizen positions. |
| Save v1 -> v2 Migration (`migrateSavePayload`) | **VERIFIED (Node Engine Run)** | Migrated `schemaVersion: 1` payload to `schemaVersion: 2` with defaults `cameraMode: 'management'`, `qualityProfile: 'pc_high'`. |

## 2. Interactive Visual & Hardware Benchmarks (Requires Live Browser GPU Session)
- **Interactive WebGL Canvas Visual Inspection, Frame-Time / FPS on Physical Mobile Devices, and Physical Gamepad/Touchscreen Ergonomics**: **NOT MEASURED IN THIS HEADLESS ENVIRONMENT**. Code paths are implemented and type-verified (`UnifiedInputRouter`, `QualityProfile`, `MobileTouchControls`), awaiting live interactive browser/device testing.
