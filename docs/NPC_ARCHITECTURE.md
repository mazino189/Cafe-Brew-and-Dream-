# NPC_ARCHITECTURE.md — Living Citizen & Social AI Architecture

**Project:** Brew & Dream Mini City  
**Target Pattern:** Data-Oriented Simulation Core + Procedural Three.js Actor Presentation

---

## 1. Architectural Principles

1. **Strict Data vs. Visual Separation:**
   - Persistent citizen state (`CitizenState`, `ResidenceState`, `JobAssignment`, `RelationshipRecord`, `RegularCustomerProfile`, `NPCGroupState`, `InteractionSlotReservation`) lives strictly in `CitySimulationState` (`src/city/types.ts`).
   - 3D meshes (`CharacterActorRig` stored in `City3DViewport.tsx` `citizenRigs` Map) are disposable presentation handles keyed by stable `citizen.npcId`. Unloading a district chunk or switching tabs (`city-3d` ↔ `city-hub` ↔ `pos-counter`) never destroys citizen identity, money, relationships, or jobs.

2. **Two-Tier Simulation LOD:**
   - **High-Fidelity Active Tier (Outdoors in loaded/nearby districts):** Exact sidewalk/crosswalk graph locomotion (`[x, z]`, `facingY`), physical seat/interaction point occupancy, live 10-step NPC-to-NPC interactions, procedural limb & facial animation states, weather umbrella props, and close-range player inspection.
   - **Abstract Simulation Tier (Indoors, unloaded districts, or distant low-LOD overflow):** Elapsed-time catch-up reconciles schedule transitions, work shift progress, idempotent salary payouts, needs decay/recovery, residential rest, and business purchases without unnecessary per-frame 3D pathfinding or rig matrix updates.

3. **Hybrid Decision Engine (Schedule + Needs Utility + Cooldown Hysteresis + FSM):**
   - **Layer A — 24h Flexible Schedule:** Generated from `CitizenArchetypeDef` + age + personality + weather + opening hours + city events.
   - **Layer B — Utility Scorer with Hysteresis:** Scores competing urgent needs (`Hunger`, `Energy`, `Social`, `Hygiene`, `Comfort`, `Entertainment`, `FinancialSecurity`, `Caffeine`), weather shelter, and active events against the current state's continuation bonus (`hysteresisBonus`) and decision cooldown (`decisionCooldownSimMinutes`) to eliminate oscillation.
   - **Layer C — Explicit Finite State Machine (`CitizenFSMState`):**
     `Idle | Walking | Commuting | Working | Shopping | Eating | Drinking | Sitting | Talking | Playing | Relaxing | Sleeping | ReturningHome | Waiting | RecoveringFromNavFailure`.

4. **Exclusive Reservation Registry:**
   - Every seat (`park_bench_*`, `cafe_seat_*`, `bakery_seat_*`), counter slot, bed slot, and social meetup spot is managed by `InteractionSlotReservation` records (`slotId`, `buildingId`, `occupantNpcId`, `reservedAtMinute`, `expiresAtMinute`, `x`, `z`, `facingY`).
   - Prevents two NPCs from sitting on the same chair, colliding at a kiosk, or leaving orphan locks if interrupted.

---

## 2. Module Layout

```
src/city/
  types.ts                 # Canonical types for Identity, Archetypes, Needs, Residences, Jobs, Relationships, Interactions, Groups, Regulars, LOD, Save v4
  npcArchetypes.ts         # 10+ configurable archetypes, personalities, dynamic schedule builder, visual diversity mapper
  npcSocialAndBusiness.ts  # Needs model, Utility AI + hysteresis, Residences, Idempotent Jobs, Reservations, 10-step Social Interactions, Groups, Brew & Dream Regulars, Abstract LOD catch-up
  cityWorldData.ts         # Existing districts, 23 buildings, pedestrian graph, road access (preserved)
  citySimulation.ts        # Main step loop integrating vehicles, weather, events, citizens, double-entry economy, save v4 migration
  constructionSystem.ts    # Updated demolition relocation using ResidenceState capacity & bed assignment
  __tests__/
    npcAcceptance.ts       # Automated 20-scenario acceptance verification suite

src/cafe3d/
  characterRig.ts          # Extended with visualOverrides + held prop helpers (coffee cup, shopping bag, food)

src/city3d/
  City3DViewport.tsx       # Dynamic rig reconciliation, 14-state procedural animation controller, Follow NPC camera, View Home/Workplace, enriched Citizen Inspector

src/components/
  CityPanels.tsx           # Enriched Citizens & Social Inspector (7 needs, traits, relationships, memories, regulars, groups, Follow/Home/Work actions)
```
