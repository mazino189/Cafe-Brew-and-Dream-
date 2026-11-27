# Brew & Dream Town — Phase 0 Project Audit

## 1. Runtime & Technology Stack Verification
- **Actual Active Stack**: **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Three.js (`^0.187.0`)** running via Vite dev server on port `3000`.
- **Legacy / Spec Docs**: `/docs/` previously held Unity GDD and Dev Blueprint planning markdown (`GDD_v0.1.md`, `Dev_Blueprint_v2.md`), while the live application is web-based TypeScript + Three.js. Per Phase 0 directive, the existing live stack was retained and extended without destructive rewrites.

## 2. Subsystem Classification Audit

| Area | Status Before Expansion | Current Post-Expansion Status | Verified File / Module |
| :--- | :--- | :--- | :--- |
| **Brew & Dream Coffee Shop (POS, Barista, Inventory, Upgrades, Reviews, Shift Ledger)** | **Existing and Verified** | **Existing and Verified** (intact + synced with CityEconomy & CityClock) | `src/App.tsx`, `src/core/engines.ts`, `src/core/data.ts` |
| **3D Coffee Shop Floor & 8 Stylized NPCs** | **Existing and Verified** | **Existing and Verified** (preserved at world origin `(0, 0, 0)` inside City D01) | `src/cafe3d/Cafe3DScene.tsx`, `src/cafe3d/cafeEnvironment.ts`, `src/cafe3d/characterRig.ts` |
| **3D City Spatial World (Districts 01–06)** | Missing | **Existing and Verified** (`tsc` + `vite build` pass) | `src/city/cityWorldData.ts`, `src/city3d/cityEnvironment.ts` |
| **Dual Exploration (Orbit + Presets + WASD Avatar)** | Missing | **Existing and Verified** | `src/city3d/City3DViewport.tsx` |
| **City Clock & Weather System** | Partially Implemented (Shift only) | **Existing and Verified** (continuous minute clock + Sunny/Cloudy/Rainy) | `src/city/citySimulation.ts` |
| **Resident AI (16 Citizens, Schedules, Needs, Pathfinding)** | Partially Implemented (Queue archetypes only) | **Existing and Verified** | `src/city/citySimulation.ts`, `src/city/cityWorldData.ts` |
| **Closed-Loop City Economy & Wholesale Supply** | Missing | **Existing and Verified** | `src/city/citySimulation.ts`, `src/App.tsx` |
| **Vehicle Traffic & Crosswalk Yielding** | Missing | **Existing and Verified** | `src/city3d/vehicles3d.ts`, `src/city/citySimulation.ts` |
| **City Services, Events & Hub Dashboards** | Missing | **Existing and Verified** | `src/components/CityPanels.tsx` |
| **Versioned CitySaveSystem (`LocalStorage` + JSON)** | Missing | **Existing and Verified** | `src/city/citySimulation.ts` |
| **Standalone Automated Runtime E2E Suite** | Missing | **Broken / Missing** (Manual & TypeScript/Vite build verified only) | Deferred to post-Phase verification |
| **Interior Scenes for Non-Cafe Commercial Buildings** | Blocked by Scope | **Blocked / Out of Initial Scope** (Doors trigger City Hub / service actions; interior geometry only built for Brew & Dream) | `src/city3d/cityEnvironment.ts` |
