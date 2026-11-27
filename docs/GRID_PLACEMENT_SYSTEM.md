# Grid & Placement System (`GRID_PLACEMENT_SYSTEM.md`)

## 1. Dual-Precision Grid Snapping
Defined in `CONSTRUCTION_GRID_SIZES` (`src/city/constructionData.ts`) and enforced by `snapToGrid()` (`src/city/constructionSystem.ts`):
- **Buildings**: `1.0m` grid snap (`Math.round(coord / 1.0) * 1.0`).
- **Modular Roads & Sidewalks**: `1.0m` grid snap.
- **Environment Decorations**: `0.5m` grid snap, with optional **Free Placement** toggle (`freeDecoPlacement`) rounding to `0.01m`.

## 2. Rotation Rules
- **Buildings & Roads**: `90°` increments (`0°`, `90°`, `180°`, `270°`) via `R` key (`UnifiedInputRouter.rotatePressed`) or HUD `Xoay (R)` button.
- **Rotated Footprint Bounds**: `getRotatedFootprint(size, rotationDeg)` swaps width and depth for `90°` and `270°` so AABB overlap checks, plot boundary checks, and entrance offsets (`computeEntranceFromCenter`) remain exact.
- **Decorations**: `15°` increments via `R` key or HUD rotate button.

## 3. Ghost Preview & Validation States
`createPlacementGhostPreview()` (`src/city3d/modularBuilder3d.ts`) projects the ground plane (`Y = 0`) and updates a translucent footprint + front entrance direction cone:
- **Valid (`0x39693b` Green)**: Inside an owned plot matching allowed category, zero collision overlap, road connected, sufficient cash.
- **Warning (`0xe09f24` Amber)**: Placeable with advisory notice (e.g., isolated road segment not yet connected to main network, or plot without required road lock).
- **Invalid (`0xc84b31` Red)**: Outside bounds, unowned plot, incompatible zoning category, occupied lot, building/road overlap, missing required road connection (`L03`/`L04`), or insufficient VND.
