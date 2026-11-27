# CAMERA SYSTEM SPECIFICATION

## 1. Hybrid Modes (`src/city3d/City3DViewport.tsx`)
- **Mode A (`exploration`)**: Third-person follow camera around `playerRig.root.position` pivot `(px, 1.48, pz)`.
  - `spring_arm` style applies `computeSpringArmCollisionFraction(px, 1.48, pz, idealX, idealY, idealZ, boxes)` against exterior buildings (or interior walls when inside `bld_bakery` / `bld_brew_dream`) via exact 3D Ray-AABB slab intersection (`minFraction = 0.22`).
  - `fixed_chase` style smoothly tracks behind the player's current facing direction.
- **Mode B (`management`)**: Elevated `OrbitControls` city oversight camera with `Focus District` presets (`Overview`, `D01`..`D06`) and all 6 live visualization overlay layers.
- **Mode C (`inspection`)**: Architectural zoom preset (`focusBuilding(buildingId)`) triggered by inspecting or clicking buildings while keeping player coordinates intact.

## 2. Live Runtime Controls
- Keyboard: `M` (Management), `V` (Exploration toggle), `H` (Return to Brew & Dream).
- HUD Sliders: Distance (`4.0m–13.0m`), Height (`2.0m–6.0m`), Sensitivity (`0.4x–2.2x`), plus `Spring-Arm` / `Chase` toggle and `PC High` / `Mobile Eco` quality toggle.
