# Brew & Dream Town — Closed-Loop City Economy

## Double-Entry Transaction Model (`recordCityTransaction`)
All financial flows between citizens, businesses, and civic treasury validate sender balance before transferring funds and append an immutable `CityTransaction` (`TX-0001`..`TX-xxxx`) to the rolling ledger:
- **Wages (`wage`)**: Once per shift while `Working`, each resident receives `salaryPerShiftVND` debited from their employer business (`biz_*`) or civic budget (`city_treasury`).
- **Retail (`retail`)**: Residents arriving at commercial shops purchase stocked items within their `walletVND`. Manual POS sales in `App.tsx` also sync revenue, COGS, customer counts, and resident wallet deductions into `biz_brew_dream`.
- **Wholesale (`wholesale`)**:
  - `biz_bakery` automatically buys `gr_flour_butter` from `biz_grocery` when Croissant stock drops below `12`.
  - The player can purchase wholesale coffee beans (`ing_robusta`), fresh milk (`ing_fresh_milk`), condensed milk (`ing_condensed_milk`), ice (`ing_ice`), peach tea (`ing_peach_tea`), and croissants (`ing_croissant`) directly from `biz_grocery`, `biz_bakery`, `biz_convenience`, and `biz_minimarket`, crediting both store revenue and Brew & Dream inventory units.
- **Civic Events (`event`)**: Sponsoring city festivals transfers event launch costs from `biz_brew_dream` to `city_treasury`.
