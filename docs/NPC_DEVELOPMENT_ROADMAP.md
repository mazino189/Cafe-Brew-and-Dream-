# NPC_DEVELOPMENT_ROADMAP.md — Phased Implementation & Verification Plan

| Phase | Deliverable | Key Scope | Target Status After Implementation |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Audit & Architecture Docs | `NPC_SYSTEM_AUDIT.md`, `NPC_ARCHITECTURE.md`, `NPC_DEPENDENCY_MAP.md`, `NPC_DEVELOPMENT_ROADMAP.md` | **COMPLETED** |
| **Phase 1–4** | Identity, Archetypes, Needs & Schedules | Stable IDs, split names, age categories, 10+ archetypes, 7 configurable needs, 24h flexible schedules + weather/event/personal interrupts | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 5** | Hybrid AI Decision & FSM | 15 FSM states, Utility scoring with continuation hysteresis & cooldowns, nav-failure recovery | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 6–7** | Homes & Idempotent Jobs | `ResidenceState` capacity/beds/comfort + safe relocation; `JobAssignment` registry + idempotent shift payroll | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 8–10** | Relationships, Social Coordinator, Personality | Pairwise `RelationshipRecord` (`Family`/`Friend`/`Colleague`/`Acquaintance`/`Stranger`/`BusinessContact`), exclusive slot reservations, 10-step interaction lifecycle, data-driven traits | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 11–14** | City Business, Brew Regulars, Groups, Weather/Events | Real stock/money business transactions, `RegularCustomerProfile` synced with POS & reviews, `NPCGroupState`, rain/event reactions | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 15–16** | 3D Animation FSM & Visual Diversity | `CharacterActorRig` visual diversity overrides + held props; 14 procedural animation poses in `City3DViewport` + dynamic rig spawning | `IMPLEMENTED` → `COMPILE PASSED` |
| **Phase 17–18** | Citizen Inspector UI, Follow Camera & Two-Tier LOD | Enriched `CityPanels` & 3D HUD inspector, Follow NPC camera mode, View Home/Work, Abstract elapsed catch-up + LOD metrics | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 19** | Versioned Save/Load v4 | `CITY_SAVE_VERSION = 4` + clean migration from v1/v2/v3 saves | `IMPLEMENTED` → `TEST PASSED` |
| **Phase 21** | Acceptance Test Suite (20 Scenarios) | Automated TypeScript/Node suite executing all 20 scenarios & reporting exact pass/fail results | `TEST PASSED` |
| **Phase 25** | 15 Specification & QA Reports | Complete `/docs/` suite documenting every subsystem honestly | `COMPLETED` |
