# INTERACTION IMPLEMENTATION ROADMAP (Phase 0 — Master Prompt 16)

## Scope Confirmed
- **Unified 3D World State**: Single authoritative `InteractionWorldState` synchronized across **both** Brew & Dream inside `City3DViewport` AND the dedicated `Cafe3DScene`, synced with `INITIAL_RECIPES`, `INITIAL_INGREDIENTS`, POS Queue, Barista Station, `NPCSatisfactionCalculator`, and `BrewAndDreamReviewGenerator`.
- **Full System Scope**: Complete coffee shop service vertical slice + procedural Web Audio SFX + contextual Mobile Touch HUD + Save v5 recovery + city-wide interactable props (hinged doors, chairs/benches, storage restock crates, cleaning cloth/spills, machine repair toolkit) + 5+ diverse customer profiles + 20-case automated QA matrix.

## Execution Checkpoints

| Checkpoint | Phases Covered | Target Deliverables | Verification |
|---|---|---|---|
| **CP-01 (Complete)** | Phase 0 (Audit) | 5 Phase 0 `.md` audit & roadmap files in `/docs/` | File inspection |
| **CP-02** | Phases 1–4 (Types, Catalog, Detection, Player FSM) | `/src/interaction/types.ts`, `/src/interaction/interactionCatalog.ts` (18 interaction categories, Grip Profiles, 20+15 Animation Specs, Surface Slots, Diverse Customer Profiles, Initial Props) | TypeScript compile |
| **CP-03** | Phases 5–8 (IK Rig & 2-Bone Solver) | Upgrade `/src/cafe3d/characterRig.ts` (`leftElbow`, `rightElbow`, `leftHandSocket`, `rightHandSocket`, `solveAndApplyArmIK`, procedural animation clip evaluator) | TypeScript compile |
| **CP-04** | Phases 9–17 (Core Engine & Complete Coffee Shop Vertical Slice) | `/src/interaction/interactionEngine.ts` (Single-owner items, reservation locks, AABB line-of-sight + view-cone detection, queue manager, contextual dialogue, idempotent POS Cash/Card/QR, 9-state Barista machines, drink handover validation, seating & sipping depletion, city props, Save v5 recovery) | Headless unit checks |
| **CP-05** | Phases 18–26 (3D Visuals, Audio, Input, Save v5, Dual-Viewport Sync & HUD) | `/src/interaction/propMeshes.ts`, `/src/interaction/proceduralAudio.ts`, updates to `inputRouter.ts`, `city/types.ts`, `city/cityWorldData.ts` (`CITY_SAVE_VERSION = 5`), `city/citySimulation.ts`, `City3DViewport.tsx`, `Cafe3DScene.tsx`, `App.tsx` | `compile_applet` + `lint_applet` |
| **CP-06** | Phases 27–31 (QA Matrix, Fixes & Final Docs) | `/src/interaction/__tests__/interactionQaSuite.ts` (all 20 QA test cases), execution run, 17 Phase 31 `.md` docs in `/docs/`, final clean `compile_applet` + `lint_applet` | 20/20 QA PASS + Clean Build |

## Architectural Guardrails
1. **Single Source of Truth**: Recipes/ingredients stay in `src/core/data.ts` (`INITIAL_RECIPES`, `INITIAL_INGREDIENTS`), transactions flow through `recordCityTransaction`, satisfaction & reviews through `NPCSatisfactionCalculator` and `BrewAndDreamReviewGenerator`.
2. **Zero Backdrop Blur Over WebGL**: Keep all 3D HUD overlays crisp, readable, compact, and unblurred (`bg-[#faf6f0]/96`).
3. **Zero Static Pill Sandwiches**: Use clean `·` separated typography, tactile action buttons (`>=44px` on touch), and contextual-only prompts.
