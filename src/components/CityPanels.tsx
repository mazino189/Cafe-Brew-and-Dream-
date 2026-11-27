import React, { useMemo, useState } from 'react';
import { formatCityClock } from '../city/citySimulation';
import { BUILDING_BY_ID, CITY_BUILDINGS, CITY_DISTRICTS, CITY_EVENTS } from '../city/cityWorldData';
import { BusinessState, CitizenState, CitySimulationState, DistrictId } from '../city/types';

export type CitySubView = 'map' | 'buildings' | 'citizens' | 'businesses' | 'economy' | 'events';

interface CityPanelsProps {
  subView: CitySubView;
  onChangeSubView: (v: CitySubView) => void;
  cityState: CitySimulationState;
  playerCashVND: number;
  onSetTimeScale: (scale: 0 | 1 | 2 | 4) => void;
  onSetWeatherManual: (weather: 'Sunny' | 'Cloudy' | 'Rainy') => void;
  onBuyFromBusiness: (businessId: string, itemId: string, quantity: number, isWholesale: boolean) => void;
  onDispatchWaste: () => void;
  onVisitClinic: () => void;
  onRestInPark: () => void;
  onLaunchEvent: (eventId: string) => void;
  onInviteCitizenToCafe: (npcId: string) => void;
  onOpenBrewPos: () => void;
  onOpen3DCity: () => void;
  onFollowNpcIn3D?: (npcId: string) => void;
  onFocusBuildingIn3D?: (buildingId: string) => void;
  onSaveNow: () => void;
  onLoadSave: () => void;
  onResetCity: () => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
}

function fmtVND(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
}

export const CityPanels: React.FC<CityPanelsProps> = ({
  subView,
  onChangeSubView,
  cityState,
  playerCashVND,
  onSetTimeScale,
  onSetWeatherManual,
  onBuyFromBusiness,
  onDispatchWaste,
  onVisitClinic,
  onRestInPark,
  onLaunchEvent,
  onInviteCitizenToCafe,
  onOpenBrewPos,
  onOpen3DCity,
  onFollowNpcIn3D,
  onFocusBuildingIn3D,
  onSaveNow,
  onLoadSave,
  onResetCity,
  onExportJson,
  onImportJson,
}) => {
  const [selectedDistrict, setSelectedDistrict] = useState<DistrictId | 'all'>('all');
  const [selectedCitizenId, setSelectedCitizenId] = useState<string>('cit_chi_hanh');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('bld_bakery');

  const citizensList = useMemo(() => Object.values(cityState.citizens), [cityState.citizens]);
  const businessesList = useMemo(() => Object.values(cityState.businesses), [cityState.businesses]);
  const constructedBuildingsList = useMemo(
    () => Object.values(cityState.constructedBuildings ?? {}),
    [cityState.constructedBuildings]
  );
  const constructedRoadsList = useMemo(
    () => Object.values(cityState.constructedRoads ?? {}),
    [cityState.constructedRoads]
  );
  const landPlotsList = useMemo(
    () => Object.values(cityState.landPlots ?? {}),
    [cityState.landPlots]
  );
  const decorationsCount = Object.keys(cityState.placedDecorations ?? {}).length;
  const ownedPlotsCount = landPlotsList.filter((p) => p.owned).length;

  const totalCityGDP = useMemo(
    () => businessesList.reduce((sum, b) => sum + b.dailyRevenueVND, 0),
    [businessesList]
  );
  const totalCitizenWealth = useMemo(
    () => citizensList.reduce((sum, c) => sum + c.walletVND, 0),
    [citizensList]
  );

  const selectedCitizen: CitizenState | undefined =
    cityState.citizens[selectedCitizenId] ?? citizensList[0];
  const selectedConstructedDef = cityState.constructedBuildings?.[selectedBuildingId];
  const selectedBuildingDef =
    BUILDING_BY_ID[selectedBuildingId] ??
    (selectedConstructedDef
      ? {
          buildingId: selectedConstructedDef.buildingId,
          name: `${selectedConstructedDef.name} (Cấp ${selectedConstructedDef.level})`,
          districtId: selectedConstructedDef.districtId,
          type: selectedConstructedDef.category,
          subCategory: selectedConstructedDef.subCategory,
          center: selectedConstructedDef.center,
          size: selectedConstructedDef.size,
          entrancePos: selectedConstructedDef.entrancePos,
          entranceFacingY: selectedConstructedDef.entranceFacingY,
          openHour: 6,
          closeHour: 22,
          capacity: 6 + selectedConstructedDef.level * 2,
          hasRoofCover: true,
          description: `Công trình quy hoạch mô-đun trên lô ${selectedConstructedDef.plotId}.`,
          businessId: selectedConstructedDef.businessId,
          facadeHex: selectedConstructedDef.facadeHex,
          roofHex: selectedConstructedDef.roofHex,
        }
      : CITY_BUILDINGS[0]);
  const selectedBuildingRt = cityState.buildings[selectedBuildingDef.buildingId];
  const selectedBuildingBiz: BusinessState | undefined = selectedBuildingDef.businessId
    ? cityState.businesses[selectedBuildingDef.businessId]
    : undefined;

  const filteredBuildings = useMemo(() => {
    const merged = [
      ...CITY_BUILDINGS,
      ...constructedBuildingsList.map((cb) => ({
        buildingId: cb.buildingId,
        name: `${cb.name} (Lv.${cb.level})`,
        districtId: cb.districtId,
        type: cb.category,
        subCategory: cb.subCategory,
        center: cb.center,
        size: cb.size,
        entrancePos: cb.entrancePos,
        entranceFacingY: cb.entranceFacingY,
        openHour: 6,
        closeHour: 22,
        capacity: 6 + cb.level * 2,
        hasRoofCover: true,
        description: `Công trình do bạn xây dựng (${cb.status === 'constructing' ? 'Đang thi công' : 'Đang hoạt động'})`,
        businessId: cb.businessId,
        facadeHex: cb.facadeHex,
        roofHex: cb.roofHex,
      })),
    ];
    return selectedDistrict === 'all'
      ? merged
      : merged.filter((b) => b.districtId === selectedDistrict);
  }, [selectedDistrict, constructedBuildingsList]);

  return (
    <div className="flex flex-col gap-5">
      {/* Shared Top Control Strip: Live Clock, Speed, Weather, Navigation Sub-tabs */}
      <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/40 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 bg-surface-container-high p-1 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'map', label: 'Bản Đồ & Khu Vực' },
              { id: 'buildings', label: 'Công Trình & Tiện Ích' },
              { id: 'citizens', label: 'Cư Dân & Lịch Trình' },
              { id: 'businesses', label: 'Kinh Doanh & Nguồn Hàng' },
              { id: 'economy', label: 'Kinh Tế & Giao Dịch' },
              { id: 'events', label: 'Thời Tiết, Sự Kiện & Lưu' },
            ] as { id: CitySubView; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => onChangeSubView(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                subView === tab.id
                  ? 'bg-primary text-white shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Live Clock Speed & Weather Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-primary tabular-nums">
            Ngày {cityState.clock.day} · {formatCityClock(cityState.clock.minuteOfDay)} ({cityState.clock.dayPhase})
          </span>
          <div className="flex items-center gap-1 bg-surface p-1 rounded-lg border border-outline-variant/40">
            {([0, 1, 2, 4] as const).map((sp) => (
              <button
                key={sp}
                onClick={() => onSetTimeScale(sp)}
                className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                  cityState.clock.timeScale === sp
                    ? 'bg-primary-container text-white'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {sp === 0 ? 'Tạm dừng' : `${sp}x`}
              </button>
            ))}
          </div>
          <button
            onClick={onOpen3DCity}
            className="px-3 py-1.5 rounded-lg bg-secondary text-white font-bold cursor-pointer whitespace-nowrap"
          >
            Mở Thành Phố 3D
          </button>
        </div>
      </div>

      {/* ================= VIEW 1: INTERACTIVE CITY MAP & 6 DISTRICTS OVERVIEW ================= */}
      {subView === 'map' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Interactive SVG Blueprint Map */}
          <div className="lg:col-span-8 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-quicksand text-lg font-bold text-primary">
                  Bản Đồ Quy Hoạch Brew &amp; Dream Town (6 Khu Vực)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Dữ liệu vị trí thời gian thực: {CITY_BUILDINGS.length + constructedBuildingsList.length} công trình,{' '}
                  {ownedPlotsCount}/{landPlotsList.length} lô đất, {constructedRoadsList.length} đoạn đường mới,{' '}
                  {citizensList.length} cư dân
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs text-on-surface-variant tabular-nums">
                <span>Sạch phố: {cityState.services.cleanlinessScore}%</span>
                <span aria-hidden="true">·</span>
                <span>Hài lòng dân: {cityState.services.cityHappinessScore}%</span>
              </div>
            </div>

            <svg
              viewBox="-60 -46 120 90"
              className="w-full h-[410px] rounded-xl bg-[#dce3cb] border border-outline-variant/50"
            >
              {/* Districts */}
              {CITY_DISTRICTS.map((d) => (
                <g key={d.id}>
                  <rect
                    x={d.bounds.minX}
                    y={d.bounds.minZ}
                    width={d.bounds.maxX - d.bounds.minX}
                    height={d.bounds.maxZ - d.bounds.minZ}
                    fill={d.accentHex}
                    fillOpacity={0.12}
                    stroke={d.accentHex}
                    strokeWidth={0.4}
                    strokeDasharray={d.id === 'dist_06_expansion' ? '1.5 1' : undefined}
                    rx={1.2}
                  />
                  <text
                    x={d.bounds.minX + 1.2}
                    y={d.bounds.minZ + 2.4}
                    fontSize="2.1"
                    fontWeight="700"
                    fill={d.accentHex}
                  >
                    {d.code} · {d.name.split(' (')[0]}
                  </text>
                </g>
              ))}

              {/* Purchasable Land Plots */}
              {landPlotsList.map((plot) => (
                <rect
                  key={plot.plotId}
                  x={plot.bounds.minX}
                  y={plot.bounds.minZ}
                  width={plot.bounds.maxX - plot.bounds.minX}
                  height={plot.bounds.maxZ - plot.bounds.minZ}
                  fill={plot.owned ? '#39693b' : '#d9824b'}
                  fillOpacity={plot.owned ? 0.14 : 0.08}
                  stroke={plot.owned ? '#39693b' : '#d9824b'}
                  strokeWidth={0.35}
                  strokeDasharray="1 0.8"
                  rx={0.5}
                />
              ))}

              {/* Main Roads + Player Constructed Roads */}
              <rect x={-58} y={7.6} width={116} height={8.0} fill="#47464b" />
              <rect x={-24} y={-26} width={8.0} height={68} fill="#47464b" />
              {constructedRoadsList.map((road) => (
                <rect
                  key={road.roadId}
                  x={road.center[0] - road.size[0] / 2}
                  y={road.center[1] - road.size[1] / 2}
                  width={road.size[0]}
                  height={road.size[1]}
                  fill={road.kind === 'sidewalk_path' ? '#c9b89c' : '#57555a'}
                  rx={0.3}
                />
              ))}

              {/* Core + Player Constructed Buildings */}
              {CITY_BUILDINGS.map((b) => {
                const rt = cityState.buildings[b.buildingId];
                const isSelected = selectedBuildingId === b.buildingId;
                return (
                  <g
                    key={b.buildingId}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedBuildingId(b.buildingId);
                      onChangeSubView('buildings');
                    }}
                  >
                    <rect
                      x={b.center[0] - b.size[0] / 2}
                      y={b.center[1] - b.size[2] / 2}
                      width={b.size[0]}
                      height={b.size[2]}
                      fill={b.buildingId === 'bld_brew_dream' ? '#6b4226' : '#faf6f0'}
                      stroke={isSelected ? '#8a57ea' : rt?.isOpen ? '#39693b' : '#9c8b7e'}
                      strokeWidth={isSelected ? 0.9 : 0.45}
                      rx={0.6}
                    />
                    <text
                      x={b.center[0]}
                      y={b.center[1] + 0.5}
                      textAnchor="middle"
                      fontSize="1.45"
                      fontWeight="700"
                      fill={b.buildingId === 'bld_brew_dream' ? '#ffffff' : '#2c1810'}
                    >
                      {b.name.slice(0, 14)}
                    </text>
                  </g>
                );
              })}

              {constructedBuildingsList.map((cb) => {
                const isSelected = selectedBuildingId === cb.buildingId;
                return (
                  <g
                    key={cb.buildingId}
                    className="cursor-pointer"
                    onClick={() => {
                      setSelectedBuildingId(cb.buildingId);
                      onChangeSubView('buildings');
                    }}
                  >
                    <rect
                      x={cb.center[0] - cb.size[0] / 2}
                      y={cb.center[1] - cb.size[2] / 2}
                      width={cb.size[0]}
                      height={cb.size[2]}
                      fill={cb.status === 'constructing' ? '#d9824b' : '#fff8ec'}
                      stroke={isSelected ? '#8a57ea' : '#39693b'}
                      strokeWidth={isSelected ? 0.9 : 0.55}
                      rx={0.6}
                    />
                    <text
                      x={cb.center[0]}
                      y={cb.center[1] + 0.5}
                      textAnchor="middle"
                      fontSize="1.35"
                      fontWeight="700"
                      fill="#2c1810"
                    >
                      {cb.name.slice(0, 12)}
                    </text>
                  </g>
                );
              })}

              {/* Vehicles */}
              {cityState.vehicles.map((v) => (
                <rect
                  key={v.vehicleId}
                  x={v.x - 1.1}
                  y={v.z - 0.7}
                  width={2.2}
                  height={1.4}
                  fill="#d9824b"
                  stroke="#ffffff"
                  strokeWidth={0.25}
                  rx={0.3}
                />
              ))}

              {/* Live Citizens */}
              {citizensList.map((c) => (
                <circle
                  key={c.npcId}
                  cx={c.x}
                  cy={c.z}
                  r={1.05}
                  fill="#8a57ea"
                  stroke="#ffffff"
                  strokeWidth={0.3}
                  className="cursor-pointer"
                  onClick={() => {
                    setSelectedCitizenId(c.npcId);
                    onChangeSubView('citizens');
                  }}
                >
                  <title>{`${c.name} — ${c.currentActivity}`}</title>
                </circle>
              ))}

              {/* Player Avatar */}
              <circle
                cx={cityState.playerPosition[0]}
                cy={cityState.playerPosition[1]}
                r={1.35}
                fill="#39693b"
                stroke="#fff8f2"
                strokeWidth={0.45}
              />
            </svg>

            <div className="flex flex-wrap items-center gap-4 text-xs text-on-surface-variant">
              <span>Chấm xanh lá: Vị trí của bạn</span>
              <span>·</span>
              <span>Chấm tím: 16 cư dân đang di chuyển</span>
              <span>·</span>
              <span>Khối cam: Xe buýt &amp; giao hàng</span>
              <span>·</span>
              <span>Bấm vào công trình hoặc cư dân để kiểm tra</span>
            </div>
          </div>

          {/* 6 District Summary Cards */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            {CITY_DISTRICTS.map((dist) => {
              const distBuildings = CITY_BUILDINGS.filter((b) => b.districtId === dist.id);
              const openCount = distBuildings.filter(
                (b) => cityState.buildings[b.buildingId]?.isOpen
              ).length;
              return (
                <div
                  key={dist.id}
                  className="bg-surface-container-lowest rounded-xl p-3.5 border border-outline-variant/40 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-quicksand font-bold text-sm text-primary">
                      {dist.code} · {dist.name}
                    </span>
                    <span className="text-xs font-semibold text-secondary tabular-nums">
                      {openCount}/{distBuildings.length} mở
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">{dist.subtitle}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= VIEW 2: INTERACTIVE BUILDINGS & PUBLIC SERVICES ================= */}
      {subView === 'buildings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setSelectedDistrict('all')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  selectedDistrict === 'all' ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                Tất cả ({CITY_BUILDINGS.length})
              </button>
              {CITY_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setSelectedDistrict(d.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    selectedDistrict === d.id
                      ? 'bg-primary text-white'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {d.code}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
              {filteredBuildings.map((b) => {
                const rt = cityState.buildings[b.buildingId];
                const isSel = selectedBuildingId === b.buildingId;
                return (
                  <button
                    key={b.buildingId}
                    onClick={() => setSelectedBuildingId(b.buildingId)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      isSel
                        ? 'border-primary bg-primary/8'
                        : 'border-outline-variant/40 bg-surface hover:bg-surface-container'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-primary truncate">{b.name}</span>
                      <span
                        className={`text-[11px] font-bold shrink-0 ${
                          rt?.isOpen ? 'text-secondary' : 'text-danger-red'
                        }`}
                      >
                        {rt?.isOpen ? 'Mở' : 'Đóng'}
                      </span>
                    </div>
                    <div className="text-[11px] text-on-surface-variant mt-1 flex items-center gap-1.5 tabular-nums">
                      <span>{b.type}</span>
                      <span>·</span>
                      <span>
                        {b.openHour}:00-{b.closeHour}:00
                      </span>
                      <span>·</span>
                      <span>{rt?.currentOccupantIds.length ?? 0}/{b.capacity} người</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Building Detail & Service Actions */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-4">
            <div>
              <span className="text-xs font-semibold text-on-surface-variant">
                {selectedBuildingDef.type} · {selectedBuildingDef.districtId}
              </span>
              <h3 className="font-quicksand text-xl font-bold text-primary mt-0.5">
                {selectedBuildingDef.name}
              </h3>
              <p className="text-xs text-on-surface-variant mt-1">{selectedBuildingDef.description}</p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs bg-surface-container p-3 rounded-xl tabular-nums">
              <div>
                <div className="text-on-surface-variant">Trạng thái</div>
                <div className={`font-bold ${selectedBuildingRt?.isOpen ? 'text-secondary' : 'text-danger-red'}`}>
                  {selectedBuildingRt?.isOpen ? 'Đang mở cửa' : 'Đóng cửa'}
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">Giờ hoạt động</div>
                <div className="font-bold text-on-surface">
                  {selectedBuildingDef.openHour}:00 - {selectedBuildingDef.closeHour}:00
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">Sức chứa hiện tại</div>
                <div className="font-bold text-on-surface">
                  {selectedBuildingRt?.currentOccupantIds.length ?? 0}/{selectedBuildingDef.capacity}
                </div>
              </div>
            </div>

            {/* Real Building Type Interactions */}
            {selectedBuildingDef.buildingId === 'bld_brew_dream' && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={onOpenBrewPos}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
                >
                  Mở Quầy Thu Ngân (POS)
                </button>
                <button
                  onClick={onOpen3DCity}
                  className="px-4 py-2 rounded-xl bg-primary-container text-white text-xs font-bold cursor-pointer"
                >
                  Xem trong Thành Phố 3D
                </button>
              </div>
            )}

            {selectedBuildingBiz && selectedBuildingDef.buildingId !== 'bld_brew_dream' && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs font-bold text-primary">
                  <span>Mặt hàng &amp; Nguồn cung thực tế</span>
                  <span className="tabular-nums">Quỹ cửa hàng: {fmtVND(selectedBuildingBiz.cashVND)}</span>
                </div>
                {selectedBuildingBiz.products.map((prod) => (
                  <div
                    key={prod.itemId}
                    className="p-3 rounded-xl border border-outline-variant/40 bg-surface flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-on-surface">{prod.name}</div>
                      <div className="text-[11px] text-on-surface-variant tabular-nums">
                        Tồn: {prod.stock}/{prod.maxStock} {prod.unit} · Lẻ: {fmtVND(prod.retailPriceVND)}
                        {prod.wholesalePriceVND ? ` · Sỉ: ${fmtVND(prod.wholesalePriceVND)}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onBuyFromBusiness(selectedBuildingBiz.businessId, prod.itemId, 1, false)}
                        className="px-2.5 py-1 rounded-lg bg-primary-container text-white text-[11px] font-bold cursor-pointer"
                      >
                        Mua 1
                      </button>
                      {prod.linkedBrewIngredientId && (
                        <button
                          onClick={() => onBuyFromBusiness(selectedBuildingBiz.businessId, prod.itemId, 2, true)}
                          className="px-2.5 py-1 rounded-lg bg-secondary text-white text-[11px] font-bold cursor-pointer"
                        >
                          Nhập sỉ về Quán (x2)
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {selectedBuildingDef.subCategory === 'waste' && (
              <button
                onClick={onDispatchWaste}
                className="px-4 py-2.5 rounded-xl bg-secondary text-white text-xs font-bold cursor-pointer"
              >
                Điều xe thu gom rác toàn phố (Sạch phố hiện tại: {cityState.services.cleanlinessScore}%)
              </button>
            )}

            {selectedBuildingDef.subCategory === 'clinic' && (
              <button
                onClick={onVisitClinic}
                className="px-4 py-2.5 rounded-xl bg-danger-red text-white text-xs font-bold cursor-pointer"
              >
                Khám sức khỏe &amp; Hồi đầy Thể lực ({Math.round(cityState.playerStamina)}%)
              </button>
            )}

            {selectedBuildingDef.subCategory === 'park' && (
              <button
                onClick={onRestInPark}
                className="px-4 py-2.5 rounded-xl bg-secondary text-white text-xs font-bold cursor-pointer"
              >
                Ngồi ghế đá Công Viên thư giãn (+25% Thể lực)
              </button>
            )}

            {selectedBuildingDef.subCategory === 'city_hall' && (
              <button
                onClick={() => onChangeSubView('events')}
                className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
              >
                Mở Lịch Sự Kiện &amp; Phép Thành Phố
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= VIEW 3: CITIZENS & SCHEDULES ================= */}
      {subView === 'citizens' && selectedCitizen && (() => {
        const resolveBuildingName = (bId: string) =>
          BUILDING_BY_ID[bId]?.name ?? cityState.constructedBuildings?.[bId]?.name ?? bId;
        const residenceInfo = cityState.residences?.[selectedCitizen.homeBuildingId];
        const jobInfo = cityState.jobs?.[`job_${selectedCitizen.npcId}`];
        const regularProfile = cityState.regularCustomers?.[selectedCitizen.npcId];
        const groupInfo = selectedCitizen.groupId ? cityState.npcGroups?.[selectedCitizen.groupId] : undefined;
        const citizenRelations = Object.values(cityState.relationshipRecords ?? {})
          .filter((r) => r.aId === selectedCitizen.npcId || r.bId === selectedCitizen.npcId)
          .sort((a, b) => b.affinity - a.affinity);
        const totalBeds = Object.values(cityState.residences ?? {}).reduce((s, r) => s + r.capacity, 0);
        const usedBeds = Object.values(cityState.residences ?? {}).reduce((s, r) => s + r.residentIds.length, 0);
        const lod = cityState.npcLodMetrics;
        const avgSat =
          regularProfile && regularProfile.satisfactionHistory.length > 0
            ? Math.round(
                regularProfile.satisfactionHistory.reduce((a, b) => a + b, 0) /
                  regularProfile.satisfactionHistory.length
              )
            : null;

        return (
          <div className="flex flex-col gap-4">
            {/* Simulation LOD & Housing Overview Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Cư dân Active / LOD</div>
                <div className="text-sm font-bold text-primary">
                  {lod?.activeNpcCount ?? citizensList.length} trực tiếp · {lod?.abstractNpcCount ?? 0} nền
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Nhà ở &amp; Chỗ ngủ</div>
                <div className="text-sm font-bold text-primary">
                  {usedBeds}/{totalBeds} giường sử dụng
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Tương tác xã hội</div>
                <div className="text-sm font-bold text-secondary">
                  {lod?.activeInteractionsCount ?? 0} cặp đang trò chuyện
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Đặt chỗ / Ghế ngồi</div>
                <div className="text-sm font-bold text-primary">
                  {lod?.activeReservationsCount ?? 0} slot giữ chỗ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Nhóm hoạt động</div>
                <div className="text-sm font-bold text-primary">
                  {lod?.activeGroupsCount ?? 0} nhóm di chuyển
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/40">
                <div className="text-[11px] text-on-surface-variant">Chi phí bước AI</div>
                <div className="text-sm font-bold text-primary">
                  {(lod?.lastStepMs ?? 0).toFixed(2)} ms
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left list */}
              <div className="lg:col-span-4 bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 flex flex-col gap-2 max-h-[760px] overflow-y-auto">
                <h3 className="font-quicksand text-base font-bold text-primary mb-1">
                  Danh Sách Cư Dân Thành Phố ({citizensList.length})
                </h3>
                {citizensList.map((c) => {
                  const reg = cityState.regularCustomers?.[c.npcId];
                  return (
                    <button
                      key={c.npcId}
                      onClick={() => setSelectedCitizenId(c.npcId)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        selectedCitizen.npcId === c.npcId
                          ? 'border-primary bg-primary/8'
                          : 'border-outline-variant/40 bg-surface hover:bg-surface-container'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-primary truncate">{c.name}</span>
                        <span className="text-xs font-bold text-secondary tabular-nums shrink-0">
                          {fmtVND(c.walletVND)}
                        </span>
                      </div>
                      <div className="text-[11px] text-on-surface-variant flex flex-wrap items-center gap-1 mt-0.5">
                        <span>{c.roleLabel}</span>
                        <span>·</span>
                        <span className="font-semibold text-primary">{c.fsmState}</span>
                        <span>·</span>
                        <span>{resolveBuildingName(c.targetBuildingId)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-on-surface-variant mt-1">
                        <span>
                          {c.ageCategory} · {c.occupationKey}
                        </span>
                        {reg && reg.visitCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-secondary/15 text-secondary font-bold">
                            {reg.loyaltyTier} ({reg.visitCount} lượt)
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right inspector */}
              <div className="lg:col-span-8 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-quicksand text-xl font-bold text-primary">
                        {selectedCitizen.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-bold">
                        {selectedCitizen.ageCategory} · {selectedCitizen.occupationKey}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-secondary/15 text-secondary text-[11px] font-bold">
                        FSM: {selectedCitizen.fsmState} · Anim: {selectedCitizen.animationState}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1">
                      ID: {selectedCitizen.npcId} · Quận hiện tại: {selectedCitizen.currentDistrictId}
                    </p>
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      Nhà: <strong>{resolveBuildingName(selectedCitizen.homeBuildingId)}</strong>
                      {residenceInfo ? ` (${residenceInfo.residentIds.length}/${residenceInfo.capacity} chỗ)` : ''} · Nơi làm:{' '}
                      <strong>{resolveBuildingName(selectedCitizen.jobBuildingId)}</strong>
                      {jobInfo ? ` (${jobInfo.workStartHour}:00–${jobInfo.workEndHour}:00 · ${jobInfo.employmentState})` : ''}
                    </p>
                    <p className="text-xs text-on-surface mt-1">{selectedCitizen.characterProfile}</p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {onFollowNpcIn3D && (
                      <button
                        onClick={() => onFollowNpcIn3D(selectedCitizen.npcId)}
                        className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
                      >
                        Theo dõi trong 3D
                      </button>
                    )}
                    {onFocusBuildingIn3D && (
                      <button
                        onClick={() => onFocusBuildingIn3D(selectedCitizen.homeBuildingId)}
                        className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/60 text-primary text-xs font-bold cursor-pointer"
                      >
                        Xem Nhà 3D
                      </button>
                    )}
                    {onFocusBuildingIn3D && (
                      <button
                        onClick={() => onFocusBuildingIn3D(selectedCitizen.jobBuildingId)}
                        className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/60 text-primary text-xs font-bold cursor-pointer"
                      >
                        Xem Nơi làm 3D
                      </button>
                    )}
                    <button
                      onClick={() => onInviteCitizenToCafe(selectedCitizen.npcId)}
                      className="px-3 py-1.5 rounded-xl bg-secondary text-white text-xs font-bold cursor-pointer"
                    >
                      Mời ghé Brew &amp; Dream
                    </button>
                  </div>
                </div>

                {/* Thought & Interruption */}
                <div className="p-3 rounded-xl bg-surface-container text-xs text-on-surface flex flex-col gap-1">
                  <div className="italic">“{selectedCitizen.lastThought}”</div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-on-surface-variant">
                    <span>Hoạt động: {selectedCitizen.currentActivity}</span>
                    {selectedCitizen.activeInterruption && (
                      <span className="text-secondary font-semibold">
                        · Gián đoạn lịch: {selectedCitizen.activeInterruption.reason}
                      </span>
                    )}
                    {selectedCitizen.reservedSlotKey && (
                      <span>· Giữ chỗ: {selectedCitizen.reservedSlotKey}</span>
                    )}
                    {selectedCitizen.umbrellaOpen && <span>· Đang che ô dưới mưa</span>}
                  </div>
                </div>

                {/* Wallet & 9 Needs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs tabular-nums">
                  {[
                    { label: 'Ví cá nhân', valText: fmtVND(selectedCitizen.walletVND), pct: 100, low: false },
                    { label: 'No bụng (Hunger)', valText: `${Math.round(selectedCitizen.needs.hunger)}%`, pct: selectedCitizen.needs.hunger, low: selectedCitizen.needs.hunger < 30 },
                    { label: 'Năng lượng (Energy)', valText: `${Math.round(selectedCitizen.needs.energy)}%`, pct: selectedCitizen.needs.energy, low: selectedCitizen.needs.energy < 28 },
                    { label: 'Xã hội (Social)', valText: `${Math.round(selectedCitizen.needs.social)}%`, pct: selectedCitizen.needs.social, low: selectedCitizen.needs.social < 35 },
                    { label: 'Vệ sinh (Hygiene)', valText: `${Math.round(selectedCitizen.needs.hygiene)}%`, pct: selectedCitizen.needs.hygiene, low: selectedCitizen.needs.hygiene < 30 },
                    { label: 'Thoải mái (Comfort)', valText: `${Math.round(selectedCitizen.needs.comfort)}%`, pct: selectedCitizen.needs.comfort, low: selectedCitizen.needs.comfort < 35 },
                    { label: 'Giải trí (Fun)', valText: `${Math.round(selectedCitizen.needs.entertainment)}%`, pct: selectedCitizen.needs.entertainment, low: selectedCitizen.needs.entertainment < 30 },
                    { label: 'Caffeine', valText: `${Math.round(selectedCitizen.needs.caffeine)}%`, pct: selectedCitizen.needs.caffeine, low: selectedCitizen.needs.caffeine < 35 },
                    { label: 'Sức khỏe (Health)', valText: `${Math.round(selectedCitizen.needs.health)}%`, pct: selectedCitizen.needs.health, low: selectedCitizen.needs.health < 45 },
                    { label: 'An toàn tài chính', valText: `${Math.round(selectedCitizen.needs.financialSecurity)}%`, pct: selectedCitizen.needs.financialSecurity, low: selectedCitizen.needs.financialSecurity < 30 },
                  ].map((stat) => (
                    <div key={stat.label} className="p-2.5 rounded-xl bg-surface border border-outline-variant/40">
                      <div className="flex justify-between gap-1 text-[10px] text-on-surface-variant">
                        <span className="truncate">{stat.label}</span>
                        <strong className={stat.low ? 'text-error' : 'text-primary'}>{stat.valText}</strong>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                        <div
                          className={`h-full ${stat.low ? 'bg-error' : 'bg-primary'}`}
                          style={{ width: `${Math.min(100, Math.max(4, stat.pct))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Personality & Preferences */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-surface border border-outline-variant/40">
                    <h4 className="font-bold text-xs text-primary mb-2">Tính Cách &amp; Sở Thích</h4>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums mb-2">
                      <div>Hòa đồng: <strong>{Math.round(selectedCitizen.personality.sociability * 100)}%</strong></div>
                      <div>Chăm chỉ: <strong>{Math.round(selectedCitizen.personality.diligence * 100)}%</strong></div>
                      <div>Tiết kiệm: <strong>{Math.round(selectedCitizen.personality.frugality * 100)}%</strong></div>
                      <div>Khám phá: <strong>{Math.round(selectedCitizen.personality.curiosity * 100)}%</strong></div>
                      <div>Đúng giờ: <strong>{Math.round(selectedCitizen.personality.punctuality * 100)}%</strong></div>
                      <div>Mê cà phê: <strong>{Math.round(selectedCitizen.personality.coffeeAffinity * 100)}%</strong></div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {selectedCitizen.preferences.map((pref) => (
                        <span
                          key={pref}
                          className="px-2 py-0.5 rounded-md bg-surface-container text-[10px] font-semibold text-on-surface"
                        >
                          {pref}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Brew & Dream Regular Customer Loyalty */}
                  <div className="p-3 rounded-xl bg-surface border border-outline-variant/40">
                    <div className="flex items-center justify-between mb-1.5">
                      <h4 className="font-bold text-xs text-primary">Hồ Sơ Khách Quen Brew &amp; Dream</h4>
                      <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary text-[10px] font-bold">
                        {regularProfile?.loyaltyTier ?? 'Visitor'}
                      </span>
                    </div>
                    {regularProfile ? (
                      <div className="text-[11px] text-on-surface-variant flex flex-col gap-1 tabular-nums">
                        <div>
                          Số lần ghé: <strong className="text-primary">{regularProfile.visitCount}</strong> · Tổng chi:{' '}
                          <strong className="text-secondary">{fmtVND(regularProfile.spendingHistoryVND)}</strong>
                        </div>
                        <div>
                          Hài lòng TB: <strong>{avgSat !== null ? `${avgSat}/100` : 'Chưa đánh giá'}</strong> · Ghế ưa thích:{' '}
                          <strong>{regularProfile.preferredSeatSlotId ?? 'Linh hoạt'}</strong>
                        </div>
                        <div className="truncate">
                          Món hay gọi:{' '}
                          <strong className="text-on-surface">
                            {regularProfile.favoriteProducts.length > 0
                              ? regularProfile.favoriteProducts.join(', ')
                              : 'Chưa có lịch sử'}
                          </strong>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] text-on-surface-variant">
                        Cư dân chưa từng ghé Brew &amp; Dream. Hãy mời ghé quán để bắt đầu tích lũy độ thân thiết!
                      </div>
                    )}
                    {groupInfo && (
                      <div className="mt-2 pt-2 border-t border-outline-variant/30 text-[11px] text-primary">
                        Nhóm hiện tại: <strong>{groupInfo.name}</strong> ({groupInfo.groupState} · tới{' '}
                        {resolveBuildingName(groupInfo.sharedDestinationBuildingId)})
                      </div>
                    )}
                  </div>
                </div>

                {/* Relationships & Important Memories */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <h4 className="font-bold text-xs text-primary mb-2">
                      Mối Quan Hệ Xã Hội ({citizenRelations.length})
                    </h4>
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                      {citizenRelations.slice(0, 6).map((rel) => {
                        const partnerId = rel.aId === selectedCitizen.npcId ? rel.bId : rel.aId;
                        const partner = cityState.citizens[partnerId];
                        return (
                          <div
                            key={rel.pairKey}
                            className="p-2 rounded-lg bg-surface border border-outline-variant/30 text-[11px] flex flex-col gap-0.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-primary">{partner?.name ?? partnerId}</span>
                              <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                                {rel.type}
                              </span>
                            </div>
                            <div className="text-on-surface-variant tabular-nums">
                              Thiện cảm: <strong>{Math.round(rel.affinity)}</strong> · Quen thuộc:{' '}
                              <strong>{Math.round(rel.familiarity)}</strong> · Gặp: {rel.interactionCount} lần
                            </div>
                            {rel.history[0] && (
                              <div className="text-[10px] italic text-on-surface-variant truncate">
                                {rel.history[0]}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {citizenRelations.length === 0 && (
                        <div className="text-[11px] text-on-surface-variant">Chưa có mối quan hệ ghi nhận.</div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="font-bold text-xs text-primary mb-2">
                      Ký Ức Đáng Nhớ ({selectedCitizen.importantMemories.length})
                    </h4>
                    <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                      {selectedCitizen.importantMemories.slice(0, 6).map((mem) => (
                        <div
                          key={mem.id}
                          className="p-2 rounded-lg bg-surface border border-outline-variant/30 text-[11px]"
                        >
                          <div className="flex items-center justify-between text-[10px] text-on-surface-variant tabular-nums">
                            <span>Ngày {mem.day} · {Math.floor(mem.minuteOfDay / 60).toString().padStart(2, '0')}:{(mem.minuteOfDay % 60).toString().padStart(2, '0')}</span>
                            <span className="uppercase font-bold text-primary">{mem.category}</span>
                          </div>
                          <div className="text-on-surface mt-0.5">{mem.summary}</div>
                        </div>
                      ))}
                      {selectedCitizen.importantMemories.length === 0 && (
                        <div className="text-[11px] text-on-surface-variant">Chưa có ký ức mới hôm nay.</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Daily Schedule */}
                <div>
                  <h4 className="font-bold text-xs text-primary mb-2">Lịch Trình Hàng Ngày (24h)</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {selectedCitizen.schedule.map((blk, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface border border-outline-variant/30 text-xs tabular-nums"
                      >
                        <span className="font-bold text-primary shrink-0">
                          {Math.floor(blk.startHour).toString().padStart(2, '0')}:00–
                          {Math.floor(blk.endHour).toString().padStart(2, '0')}:00
                        </span>
                        <span className="text-on-surface truncate mx-2">{blk.label}</span>
                        <span className="text-on-surface-variant truncate">
                          {resolveBuildingName(blk.targetBuildingId)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= VIEW 4: INTERCONNECTED BUSINESSES & SUPPLY CHAIN ================= */}
      {subView === 'businesses' && (
        <div className="flex flex-col gap-4">
          <div className="bg-surface-container rounded-2xl p-4 border border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-quicksand text-lg font-bold text-primary">
                Chuỗi Cung Ứng Liên Kết: Tạp Hóa Phố Cổ ↔ Tiệm Bánh Bơ Pháp ↔ Brew &amp; Dream
              </h3>
              <p className="text-xs text-on-surface-variant">
                Nhập nguyên liệu sỉ trực tiếp từ Tiệm Bánh, Tạp Hóa, Siêu Thị Mini hoặc Tiện Lợi vào kho Brew &amp; Dream với giá gốc doanh nghiệp.
              </p>
            </div>
            <span className="text-sm font-bold text-secondary tabular-nums">
              Tiền mặt của bạn: {fmtVND(playerCashVND)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {businessesList.map((biz) => {
              const bDef = BUILDING_BY_ID[biz.buildingId];
              const rt = cityState.buildings[biz.buildingId];
              return (
                <div
                  key={biz.businessId}
                  className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-quicksand font-bold text-base text-primary">{biz.name}</h4>
                      <span className="text-[11px] text-on-surface-variant">
                        {biz.categoryLabel} · {rt?.isOpen ? 'Mở cửa' : 'Đóng'} · {bDef?.openHour}:00–
                        {bDef?.closeHour}:00
                      </span>
                    </div>
                    <span className="text-xs font-bold text-secondary tabular-nums">
                      Thu: {fmtVND(biz.dailyRevenueVND)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {biz.products.map((prod) => (
                      <div
                        key={prod.itemId}
                        className="p-2.5 rounded-xl bg-surface border border-outline-variant/30 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface truncate">{prod.name}</div>
                          <div className="text-[11px] text-on-surface-variant tabular-nums">
                            Tồn: {prod.stock}/{prod.maxStock} · Giá: {fmtVND(prod.retailPriceVND)}
                          </div>
                        </div>
                        {biz.ownerType === 'npc' && prod.linkedBrewIngredientId && (
                          <button
                            onClick={() => onBuyFromBusiness(biz.businessId, prod.itemId, 1, true)}
                            className="px-2.5 py-1 rounded-lg bg-primary text-white text-[11px] font-bold shrink-0 cursor-pointer"
                          >
                            Nhập sỉ
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= VIEW 5: CITY ECONOMY & REAL TRANSACTION LEDGER ================= */}
      {subView === 'economy' && (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 tabular-nums">
            <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
              <div className="text-xs text-on-surface-variant">Tổng Doanh Thu Hôm Nay</div>
              <div className="font-quicksand text-2xl font-bold text-secondary mt-1">{fmtVND(totalCityGDP)}</div>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
              <div className="text-xs text-on-surface-variant">Tổng Ngân Sách 16 Cư Dân</div>
              <div className="font-quicksand text-2xl font-bold text-primary mt-1">{fmtVND(totalCitizenWealth)}</div>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
              <div className="text-xs text-on-surface-variant">Giao Dịch Đã Ghi Nhận</div>
              <div className="font-quicksand text-2xl font-bold text-on-surface mt-1">
                {cityState.transactions.length} TX
              </div>
            </div>
            <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/40">
              <div className="text-xs text-on-surface-variant">Khách Thành Phố Ghé Quán</div>
              <div className="font-quicksand text-2xl font-bold text-primary-container mt-1">
                {cityState.cityTicketsDispatchedToday} lượt
              </div>
            </div>
          </div>

          <div className="bg-surface-container-lowest rounded-2xl p-4 border border-outline-variant/40 overflow-x-auto">
            <h3 className="font-quicksand text-base font-bold text-primary mb-3">
              Sổ Cái Giao Dịch Thành Phố (City Economy Ledger)
            </h3>
            <table className="w-full text-xs text-left tabular-nums">
              <thead>
                <tr className="border-b border-outline-variant/40 text-on-surface-variant">
                  <th className="py-2 pr-3">Mã Giao Dịch</th>
                  <th className="py-2 pr-3">Thời Gian</th>
                  <th className="py-2 pr-3">Loại</th>
                  <th className="py-2 pr-3">Bên Chi</th>
                  <th className="py-2 pr-3">Bên Nhận</th>
                  <th className="py-2 pr-3">Nội Dung</th>
                  <th className="py-2 text-right">Số Tiền</th>
                </tr>
              </thead>
              <tbody>
                {cityState.transactions.slice(0, 35).map((tx) => (
                  <tr key={tx.txId} className="border-b border-outline-variant/20">
                    <td className="py-2 pr-3 font-mono font-semibold text-primary">{tx.txId}</td>
                    <td className="py-2 pr-3">
                      N{tx.day} · {formatCityClock(tx.minuteOfDay)}
                    </td>
                    <td className="py-2 pr-3 uppercase font-semibold text-on-surface-variant">{tx.category}</td>
                    <td className="py-2 pr-3">{tx.fromName}</td>
                    <td className="py-2 pr-3">{tx.toName}</td>
                    <td className="py-2 pr-3">
                      {tx.itemName} (x{tx.quantity})
                    </td>
                    <td className="py-2 text-right font-bold text-secondary">{fmtVND(tx.amountVND)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================= VIEW 6: WEATHER, CITY EVENTS & VERSIONED SAVE SYSTEM ================= */}
      {subView === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* City Events */}
          <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-quicksand text-lg font-bold text-primary">
                Lịch Sự Kiện &amp; Lễ Hội Thành Phố
              </h3>
              {cityState.activeEvent && (
                <span className="text-xs font-bold text-secondary tabular-nums">
                  Đang diễn ra ({Math.ceil(cityState.activeEvent.remainingMinutes)} phút còn lại)
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CITY_EVENTS.map((evt) => {
                const isRunning = cityState.activeEvent?.eventId === evt.eventId;
                return (
                  <div
                    key={evt.eventId}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 ${
                      isRunning ? 'border-primary bg-primary/8' : 'border-outline-variant/40 bg-surface'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-primary">{evt.title}</div>
                      <p className="text-xs text-on-surface-variant mt-1">{evt.description}</p>
                      <div className="text-[11px] text-secondary font-semibold mt-2 tabular-nums">
                        Tăng khách +{Math.round((evt.cafeDemandBoost - 1) * 100)}% · Uy tín +{evt.reputationReward}
                      </div>
                    </div>
                    <button
                      disabled={Boolean(cityState.activeEvent)}
                      onClick={() => onLaunchEvent(evt.eventId)}
                      className={`w-full py-2 rounded-lg text-xs font-bold cursor-pointer ${
                        isRunning
                          ? 'bg-secondary text-white'
                          : cityState.activeEvent
                          ? 'bg-surface-container-highest text-on-surface-variant cursor-not-allowed'
                          : 'bg-primary text-white hover:opacity-90'
                      }`}
                    >
                      {isRunning ? 'Đang Diễn Ra' : `Tổ chức (${fmtVND(evt.launchCostVND)})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weather Control + CitySaveSystem */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-3">
              <h3 className="font-quicksand text-base font-bold text-primary">
                Thời Tiết &amp; Khí Hậu Đồng Bộ CityClock
              </h3>
              <p className="text-xs text-on-surface-variant">
                Hiện tại: <strong>{cityState.weather.current}</strong> ({cityState.weather.temperatureC}°C) · Dự báo
                tiếp theo: <strong>{cityState.weather.forecastNext}</strong>. Trời mưa giúp cư dân dùng ô và ưu tiên vào Brew &amp; Dream trú mưa.
              </p>
              <div className="flex gap-2">
                {(['Sunny', 'Cloudy', 'Rainy'] as const).map((w) => (
                  <button
                    key={w}
                    onClick={() => onSetWeatherManual(w)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      cityState.weather.current === w
                        ? 'bg-primary text-white'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    {w === 'Sunny' ? 'Nắng' : w === 'Cloudy' ? 'Mây' : 'Mưa'}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-surface-container-lowest rounded-2xl p-5 border border-outline-variant/40 flex flex-col gap-3">
              <h3 className="font-quicksand text-base font-bold text-primary">
                Hệ Thống Lưu Trữ Thành Phố (Save v{cityState.saveVersion})
              </h3>
              <p className="text-xs text-on-surface-variant">
                Lưu tự động vào LocalStorage theo Stable IDs kèm cơ chế Migration và sao lưu tệp JSON.
              </p>
              <div className="p-2.5 rounded-xl bg-surface border border-outline-variant/40 text-[11px] text-on-surface-variant grid grid-cols-2 gap-1.5 tabular-nums">
                <span>
                  Vị trí: <strong className="text-primary">({cityState.playerPosition[0].toFixed(1)}, {cityState.playerPosition[1].toFixed(1)})</strong>
                </span>
                <span>
                  Không gian: <strong className="text-primary">{cityState.activeInteriorId ? BUILDING_BY_ID[cityState.activeInteriorId]?.name ?? cityState.activeInteriorId : 'Đường phố'}</strong>
                </span>
                <span>
                  Lô đất sở hữu: <strong className="text-primary">{ownedPlotsCount}/{landPlotsList.length}</strong>
                </span>
                <span>
                  Đã xây: <strong className="text-primary">{constructedBuildingsList.length} nhà · {constructedRoadsList.length} đường · {decorationsCount} prop</strong>
                </span>
                <span>
                  Camera: <strong className="text-primary">{cityState.cameraMode}</strong>
                </span>
                <span>
                  Chất lượng: <strong className="text-primary">{cityState.qualityProfile}</strong>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onSaveNow}
                  className="py-2 rounded-xl bg-secondary text-white text-xs font-bold cursor-pointer"
                >
                  Lưu Ngay (LocalStorage)
                </button>
                <button
                  onClick={onLoadSave}
                  className="py-2 rounded-xl bg-primary-container text-white text-xs font-bold cursor-pointer"
                >
                  Nạp Bản Lưu
                </button>
                <button
                  onClick={onExportJson}
                  className="py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
                >
                  Xuất JSON Backup
                </button>
                <label className="py-2 rounded-xl bg-surface-container text-center text-on-surface text-xs font-bold cursor-pointer">
                  Nhập JSON
                  <input
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          onImportJson(reader.result);
                        }
                      };
                      reader.readAsText(f);
                    }}
                  />
                </label>
              </div>
              <button
                onClick={onResetCity}
                className="w-full py-1.5 rounded-lg border border-danger-red/40 text-danger-red text-xs font-semibold cursor-pointer"
              >
                Khởi tạo lại Thành Phố mặc định
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
