# CITY COORDINATE STANDARD — BREW & DREAM TOWN

## 1. Canonical Axes & Scale
- **Coordinate System**: Three.js Right-Handed Y-Up Cartesian Coordinates (`1 unit = 1 meter`).
  - `+X`: East (toward Expansion Zone D06)
  - `-X`: West (toward French Bakery, Residential D02, Public Park D04)
  - `+Y`: Up (Ground plane `Y = 0.0`)
  - `-Z`: North (toward Commercial Street D03 and City Services D05)
  - `+Z`: South (toward Main Avenue `Z = 7.6..15.6` and Residential South)

## 2. Anchored World Origin
- **World Origin `(0, 0, 0)`**: Exact interior floor center of **Brew & Dream Coffee Shop** (`bld_brew_dream`), aligned 1:1 with existing `Cafe3DScene` interior props (`counter`, `espresso machine`, `tables`).
- **West Neighbor (`bld_bakery`)**: `Tiệm Bánh Bơ Pháp` centered at `(-10.0, 0, -1.2)` with South sidewalk entrance at `(-10.0, 4.4)`.
- **Road Spine**:
  - East-West Avenue: `Z ∈ [7.6, 15.6]` (Sidewalks North `Z ∈ [4.2, 7.6]`, South `Z ∈ [15.6, 19.0]`)
  - North-South Boulevard: `X ∈ [-24.0, -16.0]`
