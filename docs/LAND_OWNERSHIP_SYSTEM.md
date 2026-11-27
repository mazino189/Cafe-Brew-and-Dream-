# Land Ownership & Plot Deed System (`LAND_OWNERSHIP_SYSTEM.md`)

## 1. Available Land Plots (`L01–L07`)
Initialized via `createInitialLandPlots()` in `src/city/constructionData.ts`:
- **`plot_d06_west` (`L01`)**: `D06` Expansion West (`[-24..-10, -42..-28]`), Mixed, `260.000 đ`, road connected.
- **`plot_d06_center` (`L02`)**: `D06` Central Plaza (`[-8..12, -42..-28]`), Commercial/Public/Recreation, `380.000 đ`, road connected.
- **`plot_d06_east` (`L03`)**: `D06` East (`[14..34, -42..-28]`), Residential/Recreation, `320.000 đ`, **requires extending a modular road first** (`hasAdjacentRoad: false` initially).
- **`plot_d06_far_east` (`L04`)**: `D06` Park Corner (`[36..54, -42..-28]`), Mixed, `300.000 đ`, **requires extending a modular road first**.
- **`plot_d02_infill` (`L05`)**: `D02` West Residential Infill (`[-56..-47, -9..4]`), Residential/Recreation, `240.000 đ`.
- **`plot_d03_infill` (`L06`)**: `D03` South Commercial Infill (`[-12..-2, 20..32]`), Commercial/Public, `340.000 đ`.
- **`plot_d04_park_east` (`L07`)**: `D04` Park East Recreation Plot (`[49..58, -16..-4]`), Recreation/Commercial, `220.000 đ`.

## 2. Transactions & Protections
- `purchaseLandPlot(state, plotId, playerCashVND)` prevents duplicate purchases, verifies funds, sets `owned = true`, recomputes road access, and records a `land_purchase` transaction.
- `sellLandPlot(state, plotId)` blocks sale if `occupyingBuildingId` is non-null, otherwise refunds **75%** of purchase price and logs `land_sale`.
