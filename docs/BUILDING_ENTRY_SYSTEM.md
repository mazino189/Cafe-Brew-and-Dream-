# BUILDING ENTRY & INTERACTIVE INTERIOR SYSTEM

## 1. Two Walkable Interiors + 20 Service Storefronts
1. **Brew & Dream Coffee Shop (`bld_brew_dream` — Seamless Walk-In)**
   - South and West doorways are open collision gaps (`BREW_INTERIOR_COLLIDERS`) allowing direct walking from sidewalk `(0, 5.2)` straight into the café floor without a loading screen.
   - `isPointInsideBrewAndDream(x, z)` updates `activeInteriorId = 'bld_brew_dream'` automatically.
   - Interactive stations (`INDOOR_INTERACTABLES` + Layer-1 hit proxies):
     - `int_brew_pos` (`(-1.0, -2.0)`): opens Brew & Dream POS Counter.
     - `int_brew_espresso` (`(0.4, -2.1)`): opens Barista Precision Station.
2. **Tiệm Bánh Bơ Pháp (`bld_bakery` — Guided Interior Entry/Exit)**
   - Triggering `E` / Interact at `door_bld_bakery` (`(-10.0, 4.4)`) saves `exteriorReturnPos` in city state, calls `setActiveInterior('bld_bakery')` (revealing `bakeryInterior.ts` oven hearth, glass display counter, Baker Bảo Châu rig, and exit doormat while hiding the bakery's exterior shell), and places the player inside at `(-10.0, 0.7)`.
   - Interacting with `int_bakery_counter` opens the live Bakery HUD for direct retail pastry purchase or wholesale supply delivery (`handleBuyFromCityBusiness`).
   - Interacting with `int_bakery_exit` restores the player cleanly to `exteriorReturnPos` on the street.
3. **Remaining 20 Buildings**
   - Doorway proximity (`STREET_INTERACTABLES`) and building selection cards connect directly to City Hub service actions (Clinic treatment, Waste truck dispatch, Park rest, City Hall events, or Storefront wholesale/retail markets).
