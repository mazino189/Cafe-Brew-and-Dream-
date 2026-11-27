# NPC_DEPENDENCY_MAP.md — Living Citizen Integration & Dependency Map

```
                         +-----------------------------+
                         |     CityClockState          |
                         | (day, minute, shift, phase) |
                         +--------------+--------------+
                                        |
         +------------------------------+------------------------------+
         |                              |                              |
         v                              v                              v
+--------+---------+         +----------+---------+         +----------+---------+
|  WeatherState    |         |  ActiveCityEvent   |         |  BuildingRuntime   |
| (Rain/Umbrella/  |         | (Festival/Market/  |         | (OpenHours/Stock/  |
|  Indoor Shelter) |         |  Demand Boost)     |         |  Capacity/Slots)   |
+--------+---------+         +----------+---------+         +----------+---------+
         |                              |                              |
         +------------------------------+------------------------------+
                                        |
                                        v
+---------------------------------------------------------------------------------+
|                         CITIZEN SIMULATION CORE                                 |
|  - CitizenState (Stable ID, Identity, Personality, District, Memories)          |
|  - CitizenArchetypeDef (10+ Archetypes -> Schedule Generator)                   |
|  - CitizenNeeds (Hunger, Energy, Social, Hygiene, Comfort, Entertainment, Fin.) |
|  - Hybrid AI FSM + Utility Hysteresis (15 Behavior States + Cooldown Lock)      |
+-------+------------------+------------------+------------------+----------------+
        |                  |                  |                  |
        v                  v                  v                  v
+-------+-------+  +-------+-------+  +-------+-------+  +-------+-------+
| ResidenceMgr  |  | EmploymentMgr |  | SocialCoord   |  | BusinessEcon  |
| - Capacity    |  | - JobRecords  |  | - 10-step     |  | - Real Stock  |
| - Beds/Rest   |  | - Idempotent  |  |   Interaction |  | - DoubleEntry |
| - Safe Reloc. |  |   Payroll Tx  |  | - Reservations|  |   Tx Ledger   |
+---------------+  +---------------+  | - Affinity    |  | - BrewRegulars|
                                      | - NPC Groups  |  +-------+-------+
                                      +---------------+          |
                                                                 v
                                                       +---------+---------+
                                                       | Brew & Dream POS  |
                                                       | NPCSatisfaction   |
                                                       | ReviewGenerator   |
                                                       +-------------------+
        |
        +-----------------------------------+-----------------------------------+
        |                                   |                                   |
        v                                   v                                   v
+-------+---------------+       +-----------+-----------+       +---------------+-------+
| Pedestrian PathGraph  |       | City3DViewport        |       | Save / Load v4        |
| (PEDESTRIAN_NODES +   |       | - CharacterActorRig   |       | - LocalStorage & JSON |
|  Constructed Roads +  |       | - 14 Animation States |       | - v1/v2/v3 -> v4      |
|  Stuck Recovery)      |       | - Follow NPC Camera   |       | - Idempotent Tx Keys  |
+-----------------------+       +-----------------------+       +-----------------------+
```

## Critical Cross-System Invariants

1. **Money Conservation:** Citizen wages, retail purchases, cafe POS checkouts, and service fees must debit payer and credit payee via `recordCityTransaction`.
2. **Idempotent Payroll:** Salary payout checks `paidShiftKeys` / deterministic `txId` (`PAY_${citizenId}_D${day}_${shift}`) so saving/loading or district streaming never pays twice for the same shift.
3. **Exclusive Slot Ownership:** Every seat/interaction slot has at most one `occupantNpcId`; demolition or departure immediately clears the slot.
4. **Demolition Integrity:** Demolishing a residential or commercial building safely reassigns residents to available beds (creating a temporary fallback if city capacity is full) and marks affected `JobAssignment`s `unassigned` without throwing null errors.
5. **Save Determinism:** Only plain serializable JSON objects are stored in `CitySimulationState`; Three.js `Object3D` references stay outside state.
