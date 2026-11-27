# Brew & Dream Town — Weather & Day/Night Atmosphere System

## Day/Night Lighting & Atmosphere (`applyAtmosphere`)
`CityClock` tracks `minuteOfDay` (`0..1440`) and derives `dayPhase` (`Morning`, `NoonRush`, `Afternoon`, `Evening`, `Night`). `cityEnvironment.ts` transitions:
- **Sky & Exponential Fog (`scene.background`, `scene.fog`)**: Warm golden morning, bright noon, soft afternoon amber, violet dusk, and deep cozy indigo night.
- **Directional Sun/Moon & Hemisphere Fill**: Adjusts sun altitude angle (`theta`), color temperature, and directional shadow intensity smoothly.
- **Night Emissives**: Activates warm tungsten glow on streetlamp bulbs, vehicle headlights, and building window textures (`matWindowNight`) during `Evening`, `Night`, or `Rainy`.

## Weather Cycle (`Sunny`, `Cloudy`, `Rainy`)
- Weather transitions deterministically every 260 game minutes (`weather.nextChangeMinute`) and exposes `forecastNext` in UI dashboards, while also supporting manual weather preview controls in `CityPanels`.
- **Rain Effects**: Smoothly ramps `rainIntensity01` (`0..1`), animates a single pooled `InstancedMesh` of falling rain streaks centered around the camera target, triggers resident 3D umbrellas outdoors, shifts park visitors indoors to `bld_brew_dream` or Home, and gently reduces outdoor resident health over time if exposed.
