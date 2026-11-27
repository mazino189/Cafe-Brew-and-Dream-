# PLAYER ITEM HANDLING AUDIT (Phase 0 — Master Prompt 16)

## 1. Current Capabilities Inspection
- **`src/cafe3d/characterRig.ts`**:
  - `ArticulatedHumanRig` contains `bodyGroup`, `hipsGroup`, `torsoGroup`, `leftLeg`, `rightLeg`, `leftArm` (single shoulder pivot), `rightArm` (single shoulder pivot), `handDrinkMount` (offset `(0, -0.4, 0.09)` on `rightArm`), and `face`.
  - `buildDrinkProp(recipeId)` creates procedural 3D meshes (`recipe_bac_xiu`, `recipe_cf_trung`, `recipe_tra_dao`, `recipe_croissant`, default iced/phin coffee) attached only to `rig.heldDrink` on served NPCs inside `Cafe3DScene.tsx`.
- **`src/city3d/City3DViewport.tsx`**:
  - `playerRig` uses `buildCharacterActorRig('player_owner', 'npc_anh_duy', ...)` and supports `buildUmbrellaProp()` toggling on rain, but **cannot hold, pick up, carry, transfer, place, or drop any physical interactive item**.

## 2. Classification Matrix

| Item Handling Feature | Current Source | Classification | Detailed Assessment |
|---|---|---|---|
| **Character Arm & Hand Hierarchy** | `src/cafe3d/characterRig.ts` | **Partially Implemented** | Shoulder pivots and `handDrinkMount` exist, but there are **no elbow pivots**, **no left-hand socket**, and **no right-hand socket** separated cleanly from forearm bone length. |
| **Two-Bone Arm IK Solver** | N/A | **Missing** | Arms currently swing with hardcoded sine curves in `animateHumanLimbs` (`Cafe3DScene.tsx`) and `animateLimbs` (`City3DViewport.tsx`). No analytical 2-bone shoulder-elbow-wrist solver exists. |
| **Grip Profile Catalog** | N/A | **Missing** | No data-driven grip offsets, wrist rotations, or two-handed carry masks (`CupGrip`, `PlateGrip`, `BottleGrip`, `TrayGrip`, `ToolGrip`, `SmallObjectGrip`). |
| **World Item State Machine** | N/A | **Missing** | Items do not track `WorldFree`, `Targeted`, `Reserved`, `PickingUp`, `HeldByPlayer`, `HeldByNPC`, `PlacedOnSurface`, `Consumed`, or `Destroyed` states. |
| **Single-Owner & Reservation Locks** | `src/city/types.ts` (`InteractionSlotReservation`) | **Partially Implemented (Slots Only)** | Seat/meetup slots are reserved cleanly, but physical cups, plates, trays, bean bags, and cleaning tools have zero ownership or atomic transfer guards. |
| **Surface Placement Validation** | N/A (`constructionSystem.ts` handles buildings only) | **Missing** | No table/counter/tray placement anchor registry, free-slot check, upright snap, visual placement ghost ring, or collision rejection. |
| **Drop & Mid-Interaction Recovery** | N/A | **Missing** | No `G`/Right-Click drop logic with obstacle check, and no Save v5 recovery for interrupted pickups or handovers. |

## 3. Required Fixes & Upgrades
1. Upgrade `ArticulatedHumanRig` with `leftElbow`, `rightElbow`, `leftHandSocket`, `rightHandSocket`, keeping `handDrinkMount` backward-compatible.
2. Implement `solveAndApplyArmIK()` supporting one-handed and two-handed target world/local positions with pole vectors.
3. Build `src/interaction/interactionCatalog.ts` and `src/interaction/interactionEngine.ts` to guarantee single ownership (`ownerActorId` + `reservedByActorId`), atomic transfers, and 100% deterministic surface placement.
4. Build `src/interaction/propMeshes.ts` with multi-part procedural 3D meshes (`3..12` parts each) and dynamic liquid fill height (`contentsMl / maxMl`).
