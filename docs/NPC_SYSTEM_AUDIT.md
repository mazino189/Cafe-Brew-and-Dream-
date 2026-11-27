# NPC_SYSTEM_AUDIT.md — Phase 0 Living Citizen & Social AI Audit

**Project:** Brew & Dream Mini City (`React 19 + TypeScript + Vite 6 + Tailwind CSS + Three.js ^0.187.0`)  
**Audit Date:** 2026-11-27  
**Scope:** Full inspection of existing NPC, simulation, navigation, economy, 3D character rig, UI, and persistence systems prior to Master Prompt 15 implementation.

> **Platform Reality Note:** While Master Prompt 15 references Unity terminology (Prefabs, GameObjects, Animator Controllers, NavMesh, Unity MCP), this repository is a **Web TypeScript + React + Three.js** single-page application (`mazino189/Cafe-Brew-and-Dream-`). Equivalent domain modules exist under `src/core/`, `src/city/`, `src/city3d/`, `src/cafe3d/`, and `src/components/`. No Unity Editor or Unity MCP environment exists; any Unity Editor-only verification items are marked `BLOCKED (Web/Three.js Runtime)`.

---

## 1. Subsystem Classification Matrix

| Area | Equivalent Web Module(s) | Classification | Findings & Gaps |
| :--- | :--- | :--- | :--- |
| **World Clock & Shifts** | `src/city/citySimulation.ts` (`CityClockState`, `advanceClock`) | **Existing and Verified** | 24h continuous clock (`minuteOfDay` 0..1439, `day`, `timeScale` 0/1/2/4x, `ShiftType`, `DayPhase`). Drives lighting, opening hours, weather, events. |
| **Weather System** | `src/city/citySimulation.ts` (`WeatherState`), `src/city3d/cityEnvironment.ts` | **Existing and Verified** | Sunny/Cloudy/Rainy states with temperature, rain intensity, instanced 3D rain, and umbrella props on citizens. |
| **City Map, Districts & Buildings** | `src/city/cityWorldData.ts` (`CITY_DISTRICTS`, `CITY_BUILDINGS`), `src/city/constructionSystem.ts` | **Existing and Verified** | 6 Districts, 23 core buildings + modular constructed buildings on 12 land plots with `openHour`/`closeHour`, `capacity`, `entrancePos`, and `entranceNodeId`. |
| **Pedestrian Navigation & Pathfinding** | `src/city/cityWorldData.ts` (`PEDESTRIAN_NODES`, `findPedestrianPath`), `src/city/constructionSystem.ts` | **Existing and Verified** | Connected sidewalk + crosswalk graph with BFS shortest path (`findPedestrianPath`), dynamic road graph merging (`buildMergedPedestrianGraph`), and basic stuck timer fallback. Missing explicit `RecoveringFromNavFailure` state & dynamic reroute retry telemetry. |
| **3D Character Rig & Visual Diversity** | `src/cafe3d/characterRig.ts` (`buildCharacterActorRig`, `NPC_VISUAL_SPECS`) | **Partially Implemented** | Articulated Three.js character rig with 8 `NPC_VISUAL_SPECS` archetypes, expressions (`updateFaceExpression`), and props. Missing per-citizen visual overrides (`visualOverrides`), distinct outfit/age/hair variations for >8 residents, and dynamic rig reconciliation when new residential buildings spawn citizens. |
| **NPC Animation State Machine** | `src/city3d/City3DViewport.tsx` (`animateLimbs`) | **Partially Implemented** | Only supports 2 states (`walk` vs `idle` breathing). Missing `run`, `turn`, `sit`, `stand`, `talk`, `eat`, `drink`, `work`, `shop`, `sleep`, `carry`, `gesture` procedural poses driven by `CitizenState.animationState`. |
| **Citizen Identity Model** | `src/city/types.ts` (`CitizenState`), `src/city/citySimulation.ts` (`INITIAL_CITIZENS`) | **Partially Implemented** | 16 citizens use stable `npcId` (`cit_chi_hanh`, etc.) separated from Three.js meshes (`citizenRigs`). Missing `firstName`/`lastName`, `ageCategory`, `profile`, `occupationArchetype`, `personality` trait vector, `currentDistrictId`, `importantMemories`, and dynamic resident spawning when player builds apartments/houses. |
| **Character Archetypes** | `src/core/data.ts` (`NPC_ARCHETYPES` — 8 shop customer presets) | **Partially Implemented** | Only covers 8 Brew & Dream shop archetypes. Missing configurable city archetypes (`Student`, `OfficeWorker`, `ShopOwner`, `Barista`, `Baker`, `Teacher`, `Doctor`, `RetiredCitizen`, `DeliveryWorker`, `UnemployedCitizen`) with starting schedules, income ranges, needs profiles, and social tendencies. |
| **Needs System** | `src/city/types.ts` (`CitizenNeeds`) | **Partially Implemented** | Tracks 5 flat values (`energy`, `hunger`, `caffeine`, `social`, `health`). Missing `hygiene`, `comfort`, `entertainment`, `financialSecurity`, configurable decay/recovery rates, priorities, satisfying activities, and threshold configs. |
| **Daily Life Schedule & Interruptions** | `src/city/types.ts` (`CitizenScheduleBlock`), `src/city/citySimulation.ts` | **Partially Implemented** | Static `schedule` blocks per citizen with weather/event overrides. Missing schedule adaptation by occupation/age/personality, interruption stack/resume, and personal shopping/social interrupts. |
| **Hybrid AI Decision Engine** | `src/city/citySimulation.ts` (`chooseUtilityDestination`) | **Partially Implemented** | Utility destination picker runs directly in step loop without decision cooldown or hysteresis, risking destination oscillation when needs cross thresholds. Missing explicit FSM state machine & transition lock. |
| **Residential Assignment & Capacity** | `src/city/types.ts`, `src/city/constructionSystem.ts` | **Broken / Missing** | `constructionSystem.ts` relocates displaced citizens hardcoded to `'bld_apt_alpha'` without checking capacity, bed counts, comfort, or duplicate memberships. No `ResidenceState` model exists. |
| **Occupation & Work Payroll** | `src/city/citySimulation.ts` (`lastPaydayDay`, `lastPaidShift`) | **Partially Implemented** | Pays salary once per `(day, shift)` into `walletVND` and logs `CityTransaction`. Lacks structured `JobAssignment` records (`jobId`, `employerId`, `role`, `employmentState`, `idempotentShiftKeys`) and shift completion tracking across reloads/off-screen catch-up. |
| **Social Relationships** | `src/city/types.ts` (`relationships: Record<string, number>`) | **Partially Implemented** | Stores static initial numbers (`0..100`) that are **never modified** during simulation. Missing `RelationshipType`, `familiarity`, `lastInteractionMinute`, `interactionHistory`, cooldowns, and earned progression. |
| **NPC-to-NPC Interaction & Reservation** | `src/city/citySimulation.ts` (`reservedSlotKey`) | **Missing / Broken** | `reservedSlotKey` only concatenates `currentOccupantIds.length`, which does **not** guarantee exclusivity or release! Zero NPC-to-NPC conversation coordination, orientation toward partner, mutual dialogue, or interruption handling exists. |
| **NPC Groups & Families** | — | **Missing** | No group formation, leader/follower proximity, shared destination, or group departure handling. |
| **City Business & Brew & Dream Regulars** | `src/city/citySimulation.ts`, `src/core/engines.ts`, `src/App.tsx` | **Partially Implemented** | `recordCityTransaction` & `NPCSatisfactionCalculator` exist and work, and citizens buy cafe/bakery items. Missing real stock/affordability checks on every AI shopping action, and missing persistent `RegularCustomerProfile` (`visitCount`, `favoriteProducts`, `spendingHistory`, `satisfactionHistory`, `knownStaff`, `preferredSeatSlot`) tied to POS checkout & reviews. |
| **Citizen Information & Camera UI** | `src/city3d/City3DViewport.tsx`, `src/components/CityPanels.tsx` | **Partially Implemented** | Shows citizen name, role, activity, wallet, thought, 4 needs, and schedule. Missing full 7-need view, personality, relationships list, memories, regular customer stats, **Follow NPC** camera mode, **View Home**, and **View Workplace** buttons. |
| **Off-Screen / Two-Tier LOD Simulation** | `src/city3d/cityEnvironment.ts` (`updateStreaming`), `City3DViewport.tsx` | **Partially Implemented** | District 3D geometry streams by camera distance; citizen meshes hide indoors. However, all citizens still run per-tick 3D waypoint stepping and lacks abstract elapsed-time catch-up / LOD metrics (`activeNpcCount`, `abstractNpcCount`, `lastStepMs`). |
| **Save / Load Persistence** | `src/city/citySimulation.ts` (`CITY_SAVE_VERSION = 3`, `migrateSavePayload`) | **Existing and Verified (needs v4)** | Clean JSON envelope in `localStorage` + file export/import, migrating v1→v2→v3. Must upgrade to `CITY_SAVE_VERSION = 4` with backward migration from v1/v2/v3 and idempotent transaction keys. |
| **Automated QA Acceptance Suite** | — | **Missing** | `npm run build` / `npm run lint` verified TypeScript compilation, but no automated NPC simulation acceptance suite exists yet for the 20 Master Prompt 15 test cases. |

---

## 2. Preservation Commitments

The following verified systems MUST be preserved without duplication:
1. `NPCSatisfactionCalculator` and `BrewAndDreamReviewGenerator` in `src/core/engines.ts`.
2. Double-entry cash & transaction log (`recordCityTransaction`) in `src/city/citySimulation.ts`.
3. `CITY_DISTRICTS`, `CITY_BUILDINGS`, `PEDESTRIAN_NODES`, and `findPedestrianPath` in `src/city/cityWorldData.ts`.
4. Modular Land, Road, Building, Upgrade, Relocate, and Safe Demolition in `src/city/constructionSystem.ts`.
5. Articulated `CharacterActorRig` and `updateFaceExpression` in `src/cafe3d/characterRig.ts`.
6. Existing `FullGameSaveEnvelope` compatibility via `migrateSavePayload`.
