# Brew & Dream Town — City Master Plan

## Core Design Vision
Brew & Dream Town is a compact, walkable, stylized 3D urban block centered on **Brew & Dream Coffee Shop** (`(0, 0)`), designed so every building has road/sidewalk access, distinct civic or commercial gameplay value, and live NPC foot traffic.

## Coordinate Origin & Bounds
- **Origin `(0, 0)`**: Center of Brew & Dream Coffee Shop.
- **Playable Bounds**: `X ∈ [-52, 52]`, `Z ∈ [-34, 42]` (~104m × 76m compact town footprint).
- **Primary Spine**:
  - **East-West Main Avenue** along `Z = +11.6` (separating North Coffee/Residential frontages from South Commercial/Park/Service blocks).
  - **North-South West Boulevard** along `X = -20.0` (connecting Residential, Commercial Street, and City Service Area).
  - **East Side Street** along `X = +26.0` (serving Park & City Expansion Zone).

## Design Guarantees
- **Zero-Overlap AABBs**: Every building footprint is separated by sidewalks (`Z = +6.5`, `Z = +16.6`, `X = -25.2`, `X = -14.8`) and grass setbacks.
- **Every Building Has an Entrance Node**: Each `CityBuildingDef` binds directly to a verified `ent_*` node inside `PEDESTRIAN_NODES`.
- **Single-Floor Accessibility**: Sidewalks sit cleanly at `y = 0.05` and roads at `y = 0.01`, preventing clipping or floating characters.
