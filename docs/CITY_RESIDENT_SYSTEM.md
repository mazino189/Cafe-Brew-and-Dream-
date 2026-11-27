# Brew & Dream Town — Resident NPC Simulation

## Named Permanent Population (16 Residents)
- **8 Core Coffee Shop Characters**: Chị Hạnh, Minh Khoa, Chú Sáu, Cô Tư, Anh Duy, Mai Anh, Tuấn & Linh (coupled actor rig), Anh Tài — each preserving their exact 3D visual rig (`buildCharacterActorRig`), home address, workplace, wallet, and relationships.
- **8 City Service & Business Staff**: Bảo Châu (Baker), Cô Lan (Grocery Owner), Chị Ngọc (Florist), Bác sĩ Minh Tâm (Medical Clinic), Chú Ba (Waste & Sanitation Lead), Anh Thành (City Hall), Bạn Huyền (Bookstore), Chú Hùng (Bus Route 01 Driver).

## Utility AI + Daily Schedule Loop
Each tick in `stepCitySimulation`:
1. **Needs Decay & Recovery**: `energy`, `hunger`, `caffeine`, `social`, and `health` decay gradually while awake and recover when visiting cafes, parks, home, or the clinic.
2. **Utility Overrides (`chooseUtilityDestination`)**:
   - `health < 45` overrides schedule to visit `bld_clinic`.
   - Active `CityEvent` attracts nearby residents with sufficient budget when not raining.
   - `weather.current === 'Rainy'` diverts open-air park visits indoors to `bld_brew_dream` or home, and deploys individual 3D umbrellas outdoors.
   - Low wallet (`< 25,000 đ`) redirects paid shopping/café blocks to the free Public Park or Home until next shift payday.
3. **Brew & Dream Order Sync**: When a resident arrives at `bld_brew_dream`, `onBrewOrderArrived` spawns a live ticket with their real name into the Brew & Dream POS queue.
4. **Simulation LOD**: Facial expression blending (`updateFaceExpression`) executes only for citizens within `32m` (`distSq < 1024`) of the active camera.
