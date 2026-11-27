# Brew & Dream Town — Versioned Save & Persistence System

## Storage Contract (`CitySaveSystem`)
- **Storage Key**: `brew_and_dream_town_save_v1` (`CITY_SAVE_STORAGE_KEY`)
- **Schema Version**: `1` (`CITY_SAVE_VERSION`)
- **Auto-Save Interval**: Every 100 simulation loop iterations (~14 seconds while unpaused) in `App.tsx`.

## Saved Payload (`FullGameSaveEnvelope`)
- `schemaVersion` & `savedAtIso`
- `cityState`: `clock`, `weather`, `services`, `buildings`, `citizens`, `businesses`, `vehicles`, `transactions`, `activeEvent`, `playerStamina`, `playerPosition`, `playerFacingY`
- `shopSnapshot`: `cashVND`, `reputationScore`, `currentDay`, `currentShift`, `ingredientsRemaining`, `purchasedUpgradeIds`

## Migration & Manual Backup
- `migrateSavePayload(raw)` safely merges missing nested keys with `createInitialCityState()` defaults so older/partial JSON snapshots remain backwards-compatible without crashing.
- **City Hub -> Thời Tiết, Sự Kiện & Lưu** provides one-click **Lưu ngay**, **Khôi phục**, **Xuất JSON** (`.json` download), **Nhập JSON** (file upload), and **Đặt lại Thành phố**.
