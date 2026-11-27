# Brew & Dream Town — City Event System

## Active Event Mechanics (`launchCityEvent`)
Players can sponsor city-wide events through **Tòa Thị Chính (`bld_city_hall`)** or the **Quản Lý Thành Phố -> Thời Tiết & Sự Kiện** panel. Each event checks active exclusivity (`!state.activeEvent`), cooldown days (`cooldownDays`), and sponsorship budget before recording a `CityTransaction`.

## Defined City Events (`CITY_EVENTS`)
1. **Chợ Phiên Cuối Tuần (`evt_weekend_market`)**: Cost `150,000 đ`, Duration `180` game mins, Reputation `+3.5`, Target: Brew & Dream Plaza (`bld_brew_dream`). Visually spawns dynamic colorful 3D market stalls (`eventStallsGroup`) outside Brew & Dream.
2. **Đêm Nhạc Acoustic Công Viên (`evt_park_acoustic`)**: Cost `120,000 đ`, Duration `160` game mins, Reputation `+3.0`, Target: Public Park (`bld_park_plaza`).
3. **Ngày Hội Xanh & Thu Gom Rác (`evt_green_day`)**: Cost `90,000 đ`, Duration `140` game mins, Reputation `+2.5`, Target: City Hall (`bld_city_hall`), attracting civic participation and raising town happiness.

## Gameplay Integration
While active, non-rainy residents with `walletVND >= 30,000 đ` and `social < 75` prioritize `EventGathering` toward the event venue, raising street footfall and Brew & Dream order opportunities.
