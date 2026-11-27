# PLAYER CONTROLLER & UNIFIED INPUT ROUTER

## 1. Input Router (`src/city3d/inputRouter.ts`)
- **`UnifiedInputRouter`** aggregates four input sources per frame without conflicting state:
  1. **Keyboard**: `W/A/S/D` & Arrow keys (normalized planar vector), `Shift` (sprint `8.8 m/s` vs walk `5.4 m/s`), `E` (contextual interact), `V` (Exploration/Management toggle), `M` (Management), `H` (Teleport home).
  2. **Mouse**: Pointer drag look (`addLookDelta`) and wheel zoom in Exploration mode; Layer-1 raycast picking (`raycaster.layers.set(1)`) for buildings, citizens, and interior stations.
  3. **Gamepad**: Polls `navigator.getGamepads()[0]` (`axes[0..3]` with 0.16 deadzone, LB sprint, A interact, Y mode switch).
  4. **Mobile Touch**: Virtual bottom-left joystick (`setTouchMove`), Sprint toggle (`setTouchSprint`), Touch drag look on canvas, and contextual Interact action button (`E`).

## 2. Movement & Collision (`resolvePlayerWorldCollision`)
- Movement direction is camera-relative on the XZ plane (`_vForward`, `_vRight`).
- Every movement step calls `resolvePlayerWorldCollision(nextX, nextZ, 0.45, activeInteriorId)`:
  - Outside / `bld_brew_dream`: pushes player smoothly out of exterior building boxes and `BREW_INTERIOR_COLLIDERS` (brick walls + L-counter + tables), leaving open doorway gaps at South (`X ∈ [-2.8, 2.8], Z = 3.95`) and West (`X = -4.25, Z ∈ [-1.4, 2.2]`).
  - Inside `bld_bakery`: constrains player to bakery interior bounds (`X ∈ [-12.25, -7.75], Z ∈ [-3.75, 2.55]`) and pushes around display counter & oven (`BAKERY_INTERIOR_COLLIDERS`).
- `animateLimbs` scales arm/leg stride frequency continuously to `playerSpeedRatio` and actual moved distance.
