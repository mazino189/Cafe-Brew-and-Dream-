# NPC SERVICE SYSTEM AUDIT (Phase 0 — Master Prompt 16)

## 1. Current Workflow Inspection
- **Existing Business & Satisfaction Engines (`src/core/engines.ts`, `src/core/data.ts`)**:
  - `INITIAL_RECIPES` (`recipe_cf_suada`, `recipe_cf_den_phin`, `recipe_bac_xiu`, `recipe_cf_trung`, `recipe_tra_dao`, `recipe_croissant`) and `INITIAL_INGREDIENTS` are verified and power the POS & Barista UI.
  - `NPCSatisfactionCalculator.evaluateService` and `BrewAndDreamReviewGenerator` are **Existing and Verified**.
- **Existing Living Citizens Simulation (`src/city/npcSocialAndBusiness.ts`, `src/city/npcArchetypes.ts`)**:
  - 10+ persistent citizens with 10 occupations, 9 needs, personality traits, relationships, memories, regular customer loyalty tracking (`recordBrewDreamVisit`), and seat slot reservations (`reserveInteractionSlot`) are **Existing and Verified**.
- **Existing 3D Cafe Service (`src/cafe3d/Cafe3DScene.tsx`)**:
  - Maps `orderQueue` tickets to `RuntimeActor` instances walking from `doorEntry` -> `queueSlots` -> `reacting` -> `walking_to_seat` -> `seated_sipping` -> `leaving`.

## 2. Classification Matrix

| Service Stage | Current Source | Classification | Audit Notes |
|---|---|---|---|
| **Customer Queue Slots & Patience** | `cafeEnvironment.ts`, `Cafe3DScene.tsx`, `App.tsx` | **Existing and Verified** | Queue positions `queueSlots[0..3]` and patience countdown timers work. **Gap**: Queue doesn't dynamically re-compact in `InteractionWorld` with explicit `QueueTimeout` leaving/anger transition and payment check. |
| **Customer Contextual Dialogue** | `src/core/data.ts` (`orderQuote`, `happyQuote`, `angryQuote`) | **Partially Implemented** | Static per-archetype quotes exist. **Gap**: No interactive greeting -> order request -> dialogue reply choices (`Friendly`, `Quick`, `Recommend`) -> patience/affinity/tip modifiers. |
| **Order Data Model & 8-State FSM** | `src/App.tsx` (`OrderTicket`), `src/core/engines.ts` | **Partially Implemented** | `OrderTicket` tracks `ticketId`, `npc`, `recipeId`, `waitSeconds`, `orderNumber`. **Gap**: Lacks formal `Created -> Queued -> Ordering -> Paid -> Preparing -> Ready -> Served -> Completed` (+ `Cancelled/Expired/Refunded/Failed`) states and `assignedDrinkItemId` binding. |
| **POS Payment Validation** | `src/App.tsx` (`handleServeCurrentOrder`) | **Partially Implemented** | Revenue and ingredient deduction happen on `handleServeCurrentOrder` atomically at serve time. **Gap**: No dedicated `PaymentPending -> Processing -> Paid` idempotency guard against double-charge, insufficient customer wallet, or PaymentMethod (`Cash` / `Card` / `QR`) handling before brewing. |
| **Physical Barista Counter Stations** | `cafeEnvironment.ts` (`phinGroup`, `espressoPro`) | **Partially Implemented** | Visual counter props exist. **Gap**: No interactive `CupStack`, `Grinder`, `EspressoMachine`, `MilkSteamer`, `SyrupRack`, `PickupCounter` 9-state machine synced with `INITIAL_RECIPES` and `INITIAL_INGREDIENTS`. |
| **Physical Drink Handover Validation** | `App.tsx` + `Cafe3DScene.tsx` | **Missing** | Serving is currently a UI button click that spawns `heldDrink` magically. **Gap**: Requires player holding crafted drink (or placing at Pickup), verifying `item.orderId === order.orderId`, `drinkType === order.recipeId`, `qualityScore > 0`, and atomic ownership transfer. |
| **Seating & Drinking Consumption Loop** | `Cafe3DScene.tsx` (`seated_sipping`) | **Partially Implemented** | NPCs sit at `seatAnchors` and tilt arm periodically (`sipDuration`). **Gap**: Drink `contentsMl` does not deplete over sips, customers never finish & discard empty cup -> leave café -> release seat reservation reliably across both views. |
| **NPC Visual & Behavioral Diversity** | `npcArchetypes.ts` + `characterRig.ts` | **Partially Implemented** | 7 base archetypes + generated resident profiles exist. **Gap**: Need explicit Age/Occupation/Personality/CustomerType tags influencing order choice, patience threshold, tip generosity, and seating preference inside Brew & Dream. |

## 3. Integration Strategy
We preserve `INITIAL_RECIPES`, `INITIAL_INGREDIENTS`, `NPCSatisfactionCalculator`, `BrewAndDreamReviewGenerator`, `recordBrewDreamVisit`, and `recordCityTransaction` verbatim, binding them to the new `InteractionEngine` so UI POS, Barista Station, `Cafe3DScene`, and `City3DViewport` stay 100% synchronized.
