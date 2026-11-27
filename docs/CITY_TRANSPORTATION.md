# Brew & Dream Town — Transportation & Vehicle Traffic

## Pooled Vehicle Fleet (`makeVehicles`)
To maintain steady frame budgets without runtime allocations, `CitySimulationState.vehicles` maintains 5 active procedural 3D vehicles (`src/city3d/vehicles3d.ts`):
- `veh_bus_01` (`bus`): Route 01 public transit bus looping West Boulevard & Main Avenue.
- `veh_delivery_bakery` (`delivery_van`): Bakery & dairy supply van serving Main Avenue & D01.
- `veh_car_cream` & `veh_car_plum` (`car`): Family sedan and town taxi.
- `veh_scooter_shipper` (`scooter`): Local delivery scooter.

## Traffic Rules & Crosswalk Safety
Each frame in `stepCitySimulation`:
1. Vehicles follow right-hand lane waypoints (`CITY_VEHICLE_ROUTES`) with smooth velocity damping (`THREE.MathUtils`-style exponential catch-up in simulation).
2. **Crosswalk Yielding**: Before entering any `CROSSWALK_ZONES` box (`4.2m` lookahead), vehicles check `pedestriansOnCrosswalk`. If a resident is crossing, `stoppedReason = 'crosswalk'` smoothly decelerates speed to `0`.
3. **Vehicle-to-Vehicle Spacing**: If another vehicle is `< 6.8m` ahead in the same lane (`lateralDist < 2.2m`), `stoppedReason = 'traffic'` prevents bumper overlap.
4. **Lighting & Wheel Animation**: `City3DViewport` spins `vr.wheels` proportional to `veh.speed * dt` and boosts `headlightsMat.emissiveIntensity` during `Evening`, `Night`, or `Rainy` weather.
