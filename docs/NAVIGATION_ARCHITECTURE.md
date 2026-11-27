# NAVIGATION ARCHITECTURE — AI CITIZENS & VEHICLES

## 1. Pedestrian Sidewalk Graph (`CITY_ROAD_NODES` in `src/city/cityWorldData.ts`)
- Multi-branch sidewalk/crosswalk waypoint graph connecting all 6 districts (`n_coffee_c`, `n_bakery`, `n_south_main`, `n_res_w`, `n_comm_w`, `n_comm_c`, `n_comm_e`, `n_park_s`, `n_svc_w`, `n_exp_n`, etc.).
- Pathfinding resolves shortest graph path via BFS (`findRoadPath`), then transitions citizens smoothly to their target building's `entrancePos`.

## 2. Anti-Stacking & Stalled Recovery (`src/city/citySimulation.ts`)
- **Entrance Slot Reservations (`reservedSlotKey`)**: Citizens approaching a destination claim a deterministic 6-slot radial ring (`r = 0.75m`) around the doorway so arriving NPCs stand cleanly beside each other instead of overlapping.
- **Stuck Detection & Auto-Recovery**: Tracks per-citizen `stuckSeconds`, `lastProgressX`, and `lastProgressZ`. If an outdoor walking citizen moves `< 0.05m` over `3.5` accumulated simulation seconds, the simulator recomputes `findRoadPath` or gracefully clears the stalled step and logs progress.

## 3. Vehicles & Crosswalk Yielding
- 5 persistent vehicles (`car`, `delivery_van`, `bus`, `scooter`) follow closed spline routes (`VEHICLE_ROUTES`) and yield (`stoppedReason = 'crosswalk'`) whenever an outdoor citizen enters `< 4.2m` of their forward path.
