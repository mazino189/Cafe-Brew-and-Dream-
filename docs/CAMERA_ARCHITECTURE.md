# CAMERA ARCHITECTURE — HYBRID MODES & TRANSITIONS

## 1. Camera Modes
1. **Mode A (`exploration`) — Third-Person Player Camera**
   - Two selectable styles (`CameraStyle`):
     - `spring_arm`: Free yaw/pitch look via Mouse drag, Touch look drag, or Right Gamepad stick; ray-AABB spring-arm occlusion check (`computeSpringArmCollisionFraction`) pulls camera smoothly in front of building walls and interior partitions.
     - `fixed_chase`: Camera auto-aligns yaw behind the player's movement heading with gentle exponential damping.
   - Configurable parameters in live HUD: Camera Distance (`4.0m – 13.0m`), Camera Height (`2.0m – 6.0m`), Look Sensitivity (`0.4x – 2.2x`).
2. **Mode B (`management`) — City Management Camera**
   - Elevated `OrbitControls` perspective (`minDistance = 5`, `maxDistance = 90`, `maxPolarAngle = 0.46π`) with district quick presets (`Overview`, `D01`–`D06`) and building/citizen inspection.
3. **Mode C (`inspection`) — Building & Asset Inspection**
   - Smooth interpolated focus (`focusBuilding`) centering on any of the 22 buildings for architectural & operational inspection without altering player position.

## 2. Mode Ownership & Transition Rules
- `controls.enabled = cameraMode !== 'exploration'` guarantees zero conflict between `OrbitControls` and third-person spring-arm control.
- Switching between `exploration` (`V`) and `management` (`M`) preserves `playerPosition`, `playerFacingY`, and `activeInteriorId`.
- Transition interpolation uses exponential decay (`1 - Math.exp(-k * dt)`) and clears `cameraGoalRef.active` immediately if the player drags the management camera.
