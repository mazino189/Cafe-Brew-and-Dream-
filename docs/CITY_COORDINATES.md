# CITY COORDINATES & WORLD REFERENCE TABLE

## 1. District Bounds (`[minX..maxX] x [minZ..maxZ]`)
- `dist_01_coffee` (Coffee Shop District): `[-24..22] x [-12..10]` — Origin `(0, 0)` at Brew & Dream floor center
- `dist_02_residential` (Residential Area): `[-58..-25] x [-10..42]`
- `dist_03_commercial` (Commercial Street): `[-15..26] x [-44..-13]`
- `dist_04_park` (Public Park): `[-58..-25] x [-44..-11]`
- `dist_05_service` (City Service Area): `[27..58] x [-44..-13]`
- `dist_06_expansion` (Expansion Zone): `[23..58] x [-12..42]`

## 2. Walkable Interior Coordinate Mapping
- **`bld_brew_dream` (Seamless Walk-In)**: `X ∈ [-4.2, 4.2], Z ∈ [-3.9, 3.9]`, POS station at `(-1.0, -2.0)`, Espresso station at `(0.4, -2.1)`.
- **`bld_bakery` (Entry/Exit Interior)**: Center `(-10.0, -1.2)`, Walkable interior `X ∈ [-12.25, -7.75], Z ∈ [-3.75, 2.55]`, Pastry display counter at `(-10.0, -1.2)`, Exit doormat at `(-10.0, 2.35)`, Exterior return position stored in `exteriorReturnPos`.
