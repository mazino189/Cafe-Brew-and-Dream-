# Brew & Dream Town — QA & Build Verification Report

## 1. Automated Static Checks (Measured Results)
- **`tsc --noEmit` (`lint_applet`)**: **PASSED (Exit code 0, 0 errors)** after fixing `CharacterActorRig` property references and `updateFaceExpression` signature ordering in `src/city3d/City3DViewport.tsx`.
- **`vite build` (`compile_applet`)**: **PASSED (Exit code 0)** — clean production bundle built across `src/App.tsx`, `src/cafe3d/*`, `src/city/*`, `src/city3d/*`, and `src/components/CityPanels.tsx`.

## 2. Structural & Integration Audit Checklist
- **Coordinate Integrity**: Every building footprint in `CITY_BUILDINGS` sits outside road corridors (`Z ∈ [7.4, 15.8]`, `X ∈ [-24.2, -15.8]`) and binds to an explicit `PEDESTRIAN_NODES` entrance node (`ent_*`).
- **Existing Coffee Shop Preservation**: `Cafe3DScene`, `pos-counter`, `barista-station`, `drink-recipes`, `inventory-storage`, `shop-upgrades`, `customer-reviews`, and `shift-ledger` remain intact, while POS sales, shift changes, wholesale ingredient purchases, and street cleanliness feed directly into `App.tsx`.
- **Save Schema Safety**: `migrateSavePayload` guards against malformed or partial JSON imports before mutating `cityStateRef.current`.

## 3. Known Scope Boundaries & Remaining Verification
- **Interactive Browser Walkthrough**: Live headless/manual browser WebGL click-through and multi-day soak testing should be executed in the preview runtime to inspect visual framing and frame pacing on target GPU hardware.
- **Non-Cafe Building Interiors**: Only `bld_brew_dream` renders an interior floor (`Cafe3DScene`); other buildings interact through street entrances and City Hub management panels as scoped in Phase 1.
