import { NPC_ARCHETYPES } from '../core/data';
import { NPCPersonalityModel } from '../core/engines';
import {
  AABB2D,
  BuildingDef,
  CityEventDef,
  ConstructedBuildingRecord,
  DistrictDef,
  RoadNode,
  UnifiedInteractable,
  VehicleRoute,
} from './types';

export const CITY_SAVE_VERSION = 5;
export const CITY_SAVE_STORAGE_KEY = 'brew_and_dream_town_save_v1';

/**
 * 6 Purpose-Built City Districts arranged around Brew & Dream Coffee Shop at (0, 0)
 * Unified coordinate scale: 1 unit = 1 meter.
 */
export const CITY_DISTRICTS: DistrictDef[] = [
  {
    id: 'dist_01_coffee',
    code: 'D01',
    name: 'Phố Cà Phê (Coffee District)',
    subtitle: 'Trung tâm thương mại khởi đầu với Brew & Dream, Tiệm Bánh, Tạp Hóa & Hoa',
    bounds: { minX: -14, maxX: 27, minZ: -10, maxZ: 7.6 },
    cameraPresetPos: [4, 16, 26],
    cameraPresetTarget: [4, 1.2, 1],
    accentHex: '#6b4226',
  },
  {
    id: 'dist_02_residential',
    code: 'D02',
    name: 'Khu Dân Cư Phố Cổ (Residential Area)',
    subtitle: 'Nhà phố, chung cư mini, vườn cây, hòm thư & bãi đỗ cư dân',
    bounds: { minX: -56, maxX: -25, minZ: -25, maxZ: 7.6 },
    cameraPresetPos: [-38, 22, 22],
    cameraPresetTarget: [-40, 1.5, -7],
    accentHex: '#D9824B',
  },
  {
    id: 'dist_03_commercial',
    code: 'D03',
    name: 'Phố Thương Mại (Commercial Street)',
    subtitle: 'Thời trang, Nhà hàng, Hiệu sách, Siêu thị Mini, Nhà thuốc & Văn phòng',
    bounds: { minX: -14, maxX: 37, minZ: 15.8, maxZ: 34 },
    cameraPresetPos: [10, 22, 46],
    cameraPresetTarget: [10, 1.5, 24],
    accentHex: '#8a57ea',
  },
  {
    id: 'dist_04_park',
    code: 'D04',
    name: 'Công Viên Trung Tâm (Public Park)',
    subtitle: 'Đài phun nước, hồ nhỏ, sân chơi, thảm hoa & ghế đá thư giãn',
    bounds: { minX: 28, maxX: 58, minZ: -22, maxZ: 7.6 },
    cameraPresetPos: [44, 22, 24],
    cameraPresetTarget: [43, 1, -4],
    accentHex: '#39693b',
  },
  {
    id: 'dist_05_service',
    code: 'D05',
    name: 'Khu Tiện Ích Thành Phố (City Services)',
    subtitle: 'Tòa Thị Chính, Y Tế, Cảnh Sát, Cứu Hỏa, Trạm Buýt & Thu Gom Rác',
    bounds: { minX: -56, maxX: -25, minZ: 15.8, maxZ: 40 },
    cameraPresetPos: [-40, 24, 48],
    cameraPresetTarget: [-41, 1.5, 27],
    accentHex: '#3b6ea5',
  },
  {
    id: 'dist_06_expansion',
    code: 'D06',
    name: 'Khu Dự Trữ Mở Rộng (Expansion Zone)',
    subtitle: 'Quỹ đất quy hoạch cho Trường học, Siêu thị lớn, Bến nước & Giải trí',
    bounds: { minX: -25, maxX: 56, minZ: -44, maxZ: -25 },
    cameraPresetPos: [15, 28, -4],
    cameraPresetTarget: [15, 1, -34],
    accentHex: '#7d6b5d',
  },
];

/**
 * 22 Typed City Buildings across all 6 Districts with guaranteed non-overlapping AABBs
 */
export const CITY_BUILDINGS: BuildingDef[] = [
  // ---- DISTRICT 01: COFFEE SHOP DISTRICT ----
  {
    buildingId: 'bld_brew_dream',
    name: 'Brew & Dream Coffee Shop',
    districtId: 'dist_01_coffee',
    type: 'Commercial',
    subCategory: 'coffee_shop',
    center: [0, -0.5],
    size: [11.2, 4.4, 8.2],
    entrancePos: [0, 6.2],
    entranceFacingY: 0,
    openHour: 6.5,
    closeHour: 22.5,
    capacity: 12,
    hasRoofCover: true,
    description: 'Quán cà phê trung tâm phố cổ — nơi kết nối cư dân và nguồn thu chính của bạn.',
    businessId: 'biz_brew_dream',
    serviceLabel: 'Vào quầy POS & Pha chế',
    facadeHex: 0xf4e6cf,
    roofHex: 0x6b4226,
    awningHex: 0x39693b,
  },
  {
    buildingId: 'bld_bakery',
    name: 'Tiệm Bánh Bơ Pháp',
    districtId: 'dist_01_coffee',
    type: 'Commercial',
    subCategory: 'bakery',
    center: [-10.0, -1.2],
    size: [5.8, 4.2, 6.2],
    entrancePos: [-10.0, 6.2],
    entranceFacingY: 0,
    openHour: 6.0,
    closeHour: 20.5,
    capacity: 5,
    hasRoofCover: true,
    description: 'Lò bánh nướng thủ công cung cấp Bánh sừng bò sỉ cho Brew & Dream và khách phố.',
    businessId: 'biz_bakery',
    serviceLabel: 'Mua bánh & Đặt sỉ Croissant',
    facadeHex: 0xf7dfc2,
    roofHex: 0xc97343,
    awningHex: 0xd9824b,
  },
  {
    buildingId: 'bld_grocery',
    name: 'Tạp Hóa Phố Cổ',
    districtId: 'dist_01_coffee',
    type: 'Commercial',
    subCategory: 'grocery',
    center: [9.8, -1.2],
    size: [5.8, 4.0, 6.2],
    entrancePos: [9.8, 6.2],
    entranceFacingY: 0,
    openHour: 6.5,
    closeHour: 21.5,
    capacity: 5,
    hasRoofCover: true,
    description: 'Nguồn cung hạt Robusta, Sữa tươi Đà Lạt, Sữa đặc và bột làm bánh cho cả khu.',
    businessId: 'biz_grocery',
    serviceLabel: 'Nhập nguyên liệu sỉ',
    facadeHex: 0xede5d2,
    roofHex: 0x5c7c66,
    awningHex: 0x39693b,
  },
  {
    buildingId: 'bld_convenience',
    name: 'Cửa Hàng Tiện Lợi 24h',
    districtId: 'dist_01_coffee',
    type: 'Commercial',
    subCategory: 'convenience',
    center: [16.8, -1.2],
    size: [5.6, 4.0, 6.2],
    entrancePos: [16.8, 6.2],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 6,
    hasRoofCover: true,
    description: 'Mở cửa suốt ngày đêm phục vụ nước đóng chai, đồ ăn nhanh và đá viên sạch.',
    businessId: 'biz_convenience',
    serviceLabel: 'Mua đồ tiện lợi',
    facadeHex: 0xf3f5f7,
    roofHex: 0x456990,
    awningHex: 0x8a57ea,
  },
  {
    buildingId: 'bld_florist',
    name: 'Tiệm Hoa Hương Mai',
    districtId: 'dist_01_coffee',
    type: 'Commercial',
    subCategory: 'florist',
    center: [23.6, -1.2],
    size: [5.2, 3.8, 6.0],
    entrancePos: [23.6, 6.2],
    entranceFacingY: 0,
    openHour: 7.0,
    closeHour: 19.5,
    capacity: 4,
    hasRoofCover: true,
    description: 'Cung cấp hoa tươi trang trí bàn cà phê và quà tặng cho các cặp đôi.',
    businessId: 'biz_florist',
    serviceLabel: 'Mua hoa trang trí quán',
    facadeHex: 0xf9ebe4,
    roofHex: 0xa64d6d,
    awningHex: 0xd97d54,
  },

  // ---- DISTRICT 02: RESIDENTIAL AREA ----
  {
    buildingId: 'bld_house_1',
    name: 'Nhà Phố Chú Sáu & Cô Tư',
    districtId: 'dist_02_residential',
    type: 'Residential',
    subCategory: 'house',
    center: [-32.5, -1.5],
    size: [6.4, 4.8, 6.4],
    entrancePos: [-32.5, 6.2],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 4,
    hasRoofCover: true,
    description: 'Ngôi nhà mái ngói ấm áp có mảnh vườn nhỏ và hòm thư đầu ngõ.',
    serviceLabel: 'Kiểm tra hòm thư & Cư dân',
    facadeHex: 0xf2e2c8,
    roofHex: 0xb85236,
  },
  {
    buildingId: 'bld_house_2',
    name: 'Nhà Gia Đình Chị Hạnh',
    districtId: 'dist_02_residential',
    type: 'Residential',
    subCategory: 'house',
    center: [-42.5, -1.5],
    size: [6.4, 4.8, 6.4],
    entrancePos: [-42.5, 6.2],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 4,
    hasRoofCover: true,
    description: 'Nhà phố hiện đại có chỗ đỗ xe máy gọn gàng trước sân.',
    serviceLabel: 'Xem thông tin hộ dân',
    facadeHex: 0xe6ece4,
    roofHex: 0x526b5c,
  },
  {
    buildingId: 'bld_apt_alpha',
    name: 'Chung Cư Họa Mi',
    districtId: 'dist_02_residential',
    type: 'Residential',
    subCategory: 'apartment',
    center: [-33.5, -17.0],
    size: [8.8, 9.6, 7.2],
    entrancePos: [-33.5, -11.8],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 8,
    hasRoofCover: true,
    description: 'Khu căn hộ 3 tầng nơi Minh Khoa, Mai Anh, Tuấn & Linh sinh sống.',
    serviceLabel: 'Xem danh sách căn hộ',
    facadeHex: 0xebd8be,
    roofHex: 0x6c5442,
    awningHex: 0x8a57ea,
  },
  {
    buildingId: 'bld_apt_beta',
    name: 'Khu Căn Hộ Phố Xanh',
    districtId: 'dist_02_residential',
    type: 'Residential',
    subCategory: 'apartment',
    center: [-46.5, -17.0],
    size: [8.8, 9.0, 7.2],
    entrancePos: [-46.5, -11.8],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 8,
    hasRoofCover: true,
    description: 'Tòa nhà cư dân yên tĩnh của Anh Duy, Anh Tài và nhân sự khu phố.',
    serviceLabel: 'Xem danh sách căn hộ',
    facadeHex: 0xdde6df,
    roofHex: 0x455a50,
    awningHex: 0x39693b,
  },

  // ---- DISTRICT 03: COMMERCIAL STREET ----
  {
    buildingId: 'bld_clothing',
    name: 'Thời Trang Phố Xinh',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'clothing',
    center: [-10.0, 23.0],
    size: [6.2, 4.8, 6.4],
    entrancePos: [-10.0, 17.2],
    entranceFacingY: Math.PI,
    openHour: 9.0,
    closeHour: 21.5,
    capacity: 6,
    hasRoofCover: true,
    description: 'Cửa hàng trang phục thường ngày & đồng phục nhân viên cho khu phố.',
    businessId: 'biz_clothing',
    serviceLabel: 'Xem cửa hàng thời trang',
    facadeHex: 0xf7e7e1,
    roofHex: 0x7b4c63,
    awningHex: 0x8a57ea,
  },
  {
    buildingId: 'bld_restaurant',
    name: 'Bếp Việt Bistro',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'restaurant',
    center: [-1.5, 23.2],
    size: [7.4, 5.0, 6.8],
    entrancePos: [-1.5, 17.2],
    entranceFacingY: Math.PI,
    openHour: 10.5,
    closeHour: 22.0,
    capacity: 10,
    hasRoofCover: true,
    description: 'Nhà hàng cơm trưa & bữa tối ấm cúng, đông khách vào Ca Trưa và Ca Tối.',
    businessId: 'biz_restaurant',
    serviceLabel: 'Đặt món ăn trưa / tối',
    facadeHex: 0xf4dec1,
    roofHex: 0x8f4a21,
    awningHex: 0xc84b31,
  },
  {
    buildingId: 'bld_bookstore',
    name: 'Hiệu Sách Mơ',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'bookstore',
    center: [7.2, 23.0],
    size: [6.2, 4.8, 6.4],
    entrancePos: [7.2, 17.2],
    entranceFacingY: Math.PI,
    openHour: 8.5,
    closeHour: 21.0,
    capacity: 6,
    hasRoofCover: true,
    description: 'Tiệm sách văn học, tạp chí pha chế và văn phòng phẩm cho sinh viên.',
    businessId: 'biz_bookstore',
    serviceLabel: 'Mua sách & Tạp chí',
    facadeHex: 0xeee6d5,
    roofHex: 0x4c5c4a,
    awningHex: 0x39693b,
  },
  {
    buildingId: 'bld_minimarket',
    name: 'Siêu Thị Mini Xanh',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'minimarket',
    center: [15.4, 23.2],
    size: [6.8, 5.0, 6.8],
    entrancePos: [15.4, 17.2],
    entranceFacingY: Math.PI,
    openHour: 7.0,
    closeHour: 22.5,
    capacity: 8,
    hasRoofCover: true,
    description: 'Siêu thị tổng hợp phục vụ nhu yếu phẩm hàng ngày cho các hộ gia đình.',
    businessId: 'biz_minimarket',
    serviceLabel: 'Mua sắm siêu thị mini',
    facadeHex: 0xecf3ec,
    roofHex: 0x2f6d49,
    awningHex: 0x39693b,
  },
  {
    buildingId: 'bld_pharmacy',
    name: 'Nhà Thuốc An Tâm',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'pharmacy',
    center: [23.2, 23.0],
    size: [5.6, 4.4, 6.2],
    entrancePos: [23.2, 17.2],
    entranceFacingY: Math.PI,
    openHour: 7.5,
    closeHour: 22.0,
    capacity: 4,
    hasRoofCover: true,
    description: 'Cung cấp vitamin, thuốc cảm và bộ sơ cứu khi thời tiết mưa lạnh.',
    businessId: 'biz_pharmacy',
    serviceLabel: 'Mua vật tư y tế',
    facadeHex: 0xf4f9fa,
    roofHex: 0x2b7a78,
    awningHex: 0x2b7a78,
  },
  {
    buildingId: 'bld_office',
    name: 'Văn Phòng Công Nghệ Phố',
    districtId: 'dist_03_commercial',
    type: 'Commercial',
    subCategory: 'office',
    center: [31.5, 23.5],
    size: [7.6, 7.6, 7.2],
    entrancePos: [31.5, 17.2],
    entranceFacingY: Math.PI,
    openHour: 8.0,
    closeHour: 18.5,
    capacity: 10,
    hasRoofCover: true,
    description: 'Tòa nhà văn phòng nơi Chị Hạnh và nhân viên công sở làm việc mỗi ngày.',
    businessId: 'biz_office',
    serviceLabel: 'Xem hoạt động văn phòng',
    facadeHex: 0xdce4ea,
    roofHex: 0x3a4d5c,
    awningHex: 0x2a3b5c,
  },

  // ---- DISTRICT 04: PUBLIC PARK ----
  {
    buildingId: 'bld_park_plaza',
    name: 'Công Viên Trung Tâm',
    districtId: 'dist_04_park',
    type: 'Recreation',
    subCategory: 'park',
    center: [43.0, -5.0],
    size: [24.0, 2.5, 19.0],
    entrancePos: [36.0, 6.2],
    entranceFacingY: 0,
    openHour: 5.0,
    closeHour: 23.0,
    capacity: 18,
    hasRoofCover: false,
    description: 'Không gian xanh có đài phun nước, hồ nhỏ, sân chơi, ghế đá và lối dạo bộ.',
    serviceLabel: 'Nghỉ ngơi hồi thể lực',
    facadeHex: 0x7fb069,
    roofHex: 0x4b7f52,
  },

  // ---- DISTRICT 05: CITY SERVICE AREA ----
  {
    buildingId: 'bld_city_hall',
    name: 'Tòa Thị Chính Brew & Dream',
    districtId: 'dist_05_service',
    type: 'PublicService',
    subCategory: 'city_hall',
    center: [-34.0, 23.5],
    size: [8.8, 7.4, 7.2],
    entrancePos: [-34.0, 17.2],
    entranceFacingY: Math.PI,
    openHour: 8.0,
    closeHour: 17.5,
    capacity: 8,
    hasRoofCover: true,
    description: 'Trung tâm điều phối sự kiện lễ hội, cấp phép mở rộng và chính sách đô thị.',
    serviceLabel: 'Tổ chức sự kiện thành phố',
    facadeHex: 0xf4ebd9,
    roofHex: 0x754e35,
    awningHex: 0x8a57ea,
  },
  {
    buildingId: 'bld_clinic',
    name: 'Trạm Y Tế Thành Phố',
    districtId: 'dist_05_service',
    type: 'PublicService',
    subCategory: 'clinic',
    center: [-46.5, 23.5],
    size: [7.2, 5.2, 6.8],
    entrancePos: [-46.5, 17.2],
    entranceFacingY: Math.PI,
    openHour: 7.0,
    closeHour: 21.0,
    capacity: 6,
    hasRoofCover: true,
    description: 'Khám sức khỏe định kỳ cho cư dân và hồi phục thể lực nhanh cho người chơi.',
    serviceLabel: 'Chăm sóc sức khỏe',
    facadeHex: 0xf7fbfc,
    roofHex: 0xc84b31,
    awningHex: 0xc84b31,
  },
  {
    buildingId: 'bld_police',
    name: 'Đồn Cảnh Sát Khu Phố',
    districtId: 'dist_05_service',
    type: 'PublicService',
    subCategory: 'police',
    center: [-33.5, 34.5],
    size: [6.8, 5.2, 6.2],
    entrancePos: [-25.2, 34.5],
    entranceFacingY: Math.PI / 2,
    openHour: 0,
    closeHour: 24,
    capacity: 5,
    hasRoofCover: true,
    description: 'Giữ trật tự đường phố và an toàn giao thông tại các ngã tư.',
    serviceLabel: 'Kiểm tra an ninh khu phố',
    facadeHex: 0xe6eef5,
    roofHex: 0x2a4566,
    awningHex: 0x2a4566,
  },
  {
    buildingId: 'bld_fire',
    name: 'Trạm Cứu Hỏa',
    districtId: 'dist_05_service',
    type: 'PublicService',
    subCategory: 'fire',
    center: [-44.5, 34.5],
    size: [7.6, 5.6, 6.6],
    entrancePos: [-44.5, 29.2],
    entranceFacingY: 0,
    openHour: 0,
    closeHour: 24,
    capacity: 5,
    hasRoofCover: true,
    description: 'Đội phòng cháy chữa cháy sẵn sàng bảo vệ toàn khu dân cư & phố thương mại.',
    serviceLabel: 'Kiểm tra an toàn PCCC',
    facadeHex: 0xf6ebe8,
    roofHex: 0xb8332a,
    awningHex: 0xb8332a,
  },
  {
    buildingId: 'bld_bus_stop',
    name: 'Trạm Xe Buýt Trung Tâm',
    districtId: 'dist_05_service',
    type: 'Transportation',
    subCategory: 'bus_stop',
    center: [-25.8, 17.5],
    size: [3.6, 3.0, 2.2],
    entrancePos: [-25.5, 17.2],
    entranceFacingY: Math.PI / 2,
    openHour: 5.5,
    closeHour: 23.0,
    capacity: 6,
    hasRoofCover: true,
    description: 'Điểm dừng tuyến xe buýt số 01 đưa khách vãng lai đến Phố Cà Phê.',
    serviceLabel: 'Đón lượt khách xe buýt',
    facadeHex: 0xf4ecd8,
    roofHex: 0x3b6ea5,
    awningHex: 0x3b6ea5,
  },
  {
    buildingId: 'bld_waste_depot',
    name: 'Trạm Thu Gom Rác Sạch',
    districtId: 'dist_05_service',
    type: 'PublicService',
    subCategory: 'waste',
    center: [-53.5, 34.5],
    size: [5.6, 4.0, 6.0],
    entrancePos: [-53.5, 29.2],
    entranceFacingY: 0,
    openHour: 6.0,
    closeHour: 20.0,
    capacity: 4,
    hasRoofCover: true,
    description: 'Điều phối thu gom rác đô thị giúp nâng độ sạch & điểm hài lòng toàn thành phố.',
    serviceLabel: 'Điều xe thu gom rác',
    facadeHex: 0xe6efe4,
    roofHex: 0x39693b,
    awningHex: 0x39693b,
  },

  // ---- DISTRICT 06: CITY EXPANSION ZONE ----
  {
    buildingId: 'bld_expansion_zone',
    name: 'Khu Quy Hoạch Mở Rộng (Giai Đoạn 2)',
    districtId: 'dist_06_expansion',
    type: 'Expansion',
    subCategory: 'expansion_lot',
    center: [12.0, -34.0],
    size: [62.0, 1.5, 14.0],
    entrancePos: [0, -24.5],
    entranceFacingY: Math.PI,
    openHour: 0,
    closeHour: 24,
    capacity: 0,
    hasRoofCover: false,
    description:
      'Quỹ đất dự trữ sẵn sàng cho Trường học, Nhà hàng lớn, Siêu thị, Khu giải trí & Bến nước.',
    serviceLabel: 'Xem quy hoạch mở rộng',
    facadeHex: 0xd9cbb5,
    roofHex: 0xa68b6b,
  },
];

export const BUILDING_BY_ID: Record<string, BuildingDef> = Object.fromEntries(
  CITY_BUILDINGS.map((b) => [b.buildingId, b])
);

/**
 * Connected Sidewalk & Crosswalk Waypoint Graph for Pedestrian & Resident Navigation.
 * Ensures NPCs walk strictly along sidewalks and zebra crosswalks without clipping buildings.
 */
export const PEDESTRIAN_NODES: Record<string, RoadNode> = {
  // North Sidewalk of Central East-West Avenue (Z = 6.2)
  sw_n_w2: { id: 'sw_n_w2', x: -42.5, z: 6.2, neighbors: ['sw_n_w1', 'ent_house_2'] },
  sw_n_w1: { id: 'sw_n_w1', x: -32.5, z: 6.2, neighbors: ['sw_n_w2', 'sw_n_plaza_w', 'ent_house_1'] },
  sw_n_plaza_w: {
    id: 'sw_n_plaza_w',
    x: -25.5,
    z: 6.2,
    isCrosswalk: true,
    neighbors: ['sw_n_w1', 'sw_n_plaza_e', 'sw_s_plaza_w', 'sw_res_mid_w'],
  },
  sw_n_plaza_e: {
    id: 'sw_n_plaza_e',
    x: -14.5,
    z: 6.2,
    isCrosswalk: true,
    neighbors: ['sw_n_plaza_w', 'sw_n_bakery', 'sw_s_plaza_e', 'sw_park_w_mid'],
  },
  sw_n_bakery: {
    id: 'sw_n_bakery',
    x: -10.0,
    z: 6.2,
    neighbors: ['sw_n_plaza_e', 'sw_n_cafe', 'ent_bakery'],
  },
  sw_n_cafe: {
    id: 'sw_n_cafe',
    x: 0.0,
    z: 6.2,
    isCrosswalk: true,
    neighbors: ['sw_n_bakery', 'sw_n_grocery', 'sw_s_restaurant', 'ent_cafe'],
  },
  sw_n_grocery: {
    id: 'sw_n_grocery',
    x: 9.8,
    z: 6.2,
    neighbors: ['sw_n_cafe', 'sw_n_conv', 'ent_grocery'],
  },
  sw_n_conv: {
    id: 'sw_n_conv',
    x: 16.8,
    z: 6.2,
    isCrosswalk: true,
    neighbors: ['sw_n_grocery', 'sw_n_florist', 'sw_s_minimarket', 'ent_convenience'],
  },
  sw_n_florist: {
    id: 'sw_n_florist',
    x: 23.6,
    z: 6.2,
    neighbors: ['sw_n_conv', 'sw_n_park_gate', 'ent_florist'],
  },
  sw_n_park_gate: {
    id: 'sw_n_park_gate',
    x: 36.0,
    z: 6.2,
    isCrosswalk: true,
    neighbors: ['sw_n_florist', 'park_fountain', 'sw_s_office'],
  },

  // South Sidewalk of Central East-West Avenue (Z = 17.2)
  sw_s_clinic: {
    id: 'sw_s_clinic',
    x: -46.5,
    z: 17.2,
    neighbors: ['sw_s_cityhall', 'ent_clinic', 'sw_svc_lane_w'],
  },
  sw_s_cityhall: {
    id: 'sw_s_cityhall',
    x: -34.0,
    z: 17.2,
    neighbors: ['sw_s_clinic', 'sw_s_plaza_w', 'ent_cityhall'],
  },
  sw_s_plaza_w: {
    id: 'sw_s_plaza_w',
    x: -25.5,
    z: 17.2,
    isCrosswalk: true,
    neighbors: ['sw_s_cityhall', 'sw_s_plaza_e', 'sw_n_plaza_w', 'ent_bus_stop', 'sw_svc_corner'],
  },
  sw_s_plaza_e: {
    id: 'sw_s_plaza_e',
    x: -14.5,
    z: 17.2,
    isCrosswalk: true,
    neighbors: ['sw_s_plaza_w', 'sw_s_clothing', 'sw_n_plaza_e'],
  },
  sw_s_clothing: {
    id: 'sw_s_clothing',
    x: -10.0,
    z: 17.2,
    neighbors: ['sw_s_plaza_e', 'sw_s_restaurant', 'ent_clothing'],
  },
  sw_s_restaurant: {
    id: 'sw_s_restaurant',
    x: -1.5,
    z: 17.2,
    isCrosswalk: true,
    neighbors: ['sw_s_clothing', 'sw_s_bookstore', 'sw_n_cafe', 'ent_restaurant'],
  },
  sw_s_bookstore: {
    id: 'sw_s_bookstore',
    x: 7.2,
    z: 17.2,
    neighbors: ['sw_s_restaurant', 'sw_s_minimarket', 'ent_bookstore'],
  },
  sw_s_minimarket: {
    id: 'sw_s_minimarket',
    x: 15.4,
    z: 17.2,
    isCrosswalk: true,
    neighbors: ['sw_s_bookstore', 'sw_s_pharmacy', 'sw_n_conv', 'ent_minimarket'],
  },
  sw_s_pharmacy: {
    id: 'sw_s_pharmacy',
    x: 23.2,
    z: 17.2,
    neighbors: ['sw_s_minimarket', 'sw_s_office', 'ent_pharmacy'],
  },
  sw_s_office: {
    id: 'sw_s_office',
    x: 31.5,
    z: 17.2,
    isCrosswalk: true,
    neighbors: ['sw_s_pharmacy', 'sw_n_park_gate', 'ent_office'],
  },

  // Residential North Loop (Z = -11.8)
  sw_res_mid_w: {
    id: 'sw_res_mid_w',
    x: -25.5,
    z: -11.8,
    isCrosswalk: true,
    neighbors: ['sw_n_plaza_w', 'sw_res_apt_a', 'sw_park_w_mid'],
  },
  sw_res_apt_a: {
    id: 'sw_res_apt_a',
    x: -33.5,
    z: -11.8,
    neighbors: ['sw_res_mid_w', 'sw_res_apt_b', 'ent_apt_alpha'],
  },
  sw_res_apt_b: {
    id: 'sw_res_apt_b',
    x: -46.5,
    z: -11.8,
    neighbors: ['sw_res_apt_a', 'ent_apt_beta'],
  },
  sw_park_w_mid: {
    id: 'sw_park_w_mid',
    x: -14.5,
    z: -11.8,
    isCrosswalk: true,
    neighbors: ['sw_res_mid_w', 'sw_n_plaza_e', 'sw_expansion_gate'],
  },
  sw_expansion_gate: {
    id: 'sw_expansion_gate',
    x: 0.0,
    z: -24.5,
    neighbors: ['sw_park_w_mid', 'park_pond'],
  },

  // District 05 Service Rear Lane (Z = 29.2, X = -25.2..-53.5)
  sw_svc_corner: {
    id: 'sw_svc_corner',
    x: -25.2,
    z: 29.2,
    neighbors: ['sw_s_plaza_w', 'ent_police', 'sw_svc_fire'],
  },
  sw_svc_fire: {
    id: 'sw_svc_fire',
    x: -44.5,
    z: 29.2,
    neighbors: ['sw_svc_corner', 'sw_svc_lane_w', 'ent_fire'],
  },
  sw_svc_lane_w: {
    id: 'sw_svc_lane_w',
    x: -53.5,
    z: 29.2,
    neighbors: ['sw_svc_fire', 'sw_s_clinic', 'ent_waste'],
  },

  // Park Interior Nodes
  park_fountain: {
    id: 'park_fountain',
    x: 42.0,
    z: -1.5,
    neighbors: ['sw_n_park_gate', 'park_pond', 'park_playground'],
  },
  park_pond: {
    id: 'park_pond',
    x: 46.5,
    z: -11.5,
    neighbors: ['park_fountain', 'park_playground', 'sw_expansion_gate'],
  },
  park_playground: {
    id: 'park_playground',
    x: 37.5,
    z: -9.5,
    neighbors: ['park_fountain', 'park_pond'],
  },

  // Building Entrance Anchors
  ent_cafe: { id: 'ent_cafe', x: 0.0, z: 4.5, neighbors: ['sw_n_cafe'] },
  ent_bakery: { id: 'ent_bakery', x: -10.0, z: 3.0, neighbors: ['sw_n_bakery'] },
  ent_grocery: { id: 'ent_grocery', x: 9.8, z: 3.0, neighbors: ['sw_n_grocery'] },
  ent_convenience: { id: 'ent_convenience', x: 16.8, z: 3.0, neighbors: ['sw_n_conv'] },
  ent_florist: { id: 'ent_florist', x: 23.6, z: 3.0, neighbors: ['sw_n_florist'] },
  ent_house_1: { id: 'ent_house_1', x: -32.5, z: 3.0, neighbors: ['sw_n_w1'] },
  ent_house_2: { id: 'ent_house_2', x: -42.5, z: 3.0, neighbors: ['sw_n_w2'] },
  ent_apt_alpha: { id: 'ent_apt_alpha', x: -33.5, z: -13.0, neighbors: ['sw_res_apt_a'] },
  ent_apt_beta: { id: 'ent_apt_beta', x: -46.5, z: -13.0, neighbors: ['sw_res_apt_b'] },
  ent_clothing: { id: 'ent_clothing', x: -10.0, z: 18.8, neighbors: ['sw_s_clothing'] },
  ent_restaurant: { id: 'ent_restaurant', x: -1.5, z: 18.8, neighbors: ['sw_s_restaurant'] },
  ent_bookstore: { id: 'ent_bookstore', x: 7.2, z: 18.8, neighbors: ['sw_s_bookstore'] },
  ent_minimarket: { id: 'ent_minimarket', x: 15.4, z: 18.8, neighbors: ['sw_s_minimarket'] },
  ent_pharmacy: { id: 'ent_pharmacy', x: 23.2, z: 18.8, neighbors: ['sw_s_pharmacy'] },
  ent_office: { id: 'ent_office', x: 31.5, z: 18.8, neighbors: ['sw_s_office'] },
  ent_cityhall: { id: 'ent_cityhall', x: -34.0, z: 18.8, neighbors: ['sw_s_cityhall'] },
  ent_clinic: { id: 'ent_clinic', x: -46.5, z: 18.8, neighbors: ['sw_s_clinic'] },
  ent_bus_stop: { id: 'ent_bus_stop', x: -25.8, z: 17.5, neighbors: ['sw_s_plaza_w'] },
  ent_police: { id: 'ent_police', x: -29.0, z: 34.5, neighbors: ['sw_svc_corner'] },
  ent_fire: { id: 'ent_fire', x: -44.5, z: 30.2, neighbors: ['sw_svc_fire'] },
  ent_waste: { id: 'ent_waste', x: -53.5, z: 30.2, neighbors: ['sw_svc_lane_w'] },
};

export const BUILDING_ENTRANCE_NODE: Record<string, string> = {
  bld_brew_dream: 'ent_cafe',
  bld_bakery: 'ent_bakery',
  bld_grocery: 'ent_grocery',
  bld_convenience: 'ent_convenience',
  bld_florist: 'ent_florist',
  bld_house_1: 'ent_house_1',
  bld_house_2: 'ent_house_2',
  bld_apt_alpha: 'ent_apt_alpha',
  bld_apt_beta: 'ent_apt_beta',
  bld_clothing: 'ent_clothing',
  bld_restaurant: 'ent_restaurant',
  bld_bookstore: 'ent_bookstore',
  bld_minimarket: 'ent_minimarket',
  bld_pharmacy: 'ent_pharmacy',
  bld_office: 'ent_office',
  bld_park_plaza: 'park_fountain',
  bld_city_hall: 'ent_cityhall',
  bld_clinic: 'ent_clinic',
  bld_bus_stop: 'ent_bus_stop',
  bld_police: 'ent_police',
  bld_fire: 'ent_fire',
  bld_waste_depot: 'ent_waste',
  bld_expansion_zone: 'sw_expansion_gate',
};

/**
 * Valid Road Splines keeping vehicles inside lanes (Z: 9.6 / 13.6 and X: -22.2 / -17.8)
 */
export const CITY_VEHICLE_ROUTES: VehicleRoute[] = [
  {
    id: 'route_avenue_loop',
    points: [
      [-52, 13.6],
      [48, 13.6],
      [48, 9.6],
      [-52, 9.6],
    ],
  },
  {
    id: 'route_boulevard_bus',
    points: [
      [-22.2, -24],
      [-22.2, 37],
      [-17.8, 37],
      [-17.8, -24],
    ],
  },
];

export const CROSSWALK_ZONES: { x: number; z: number; halfW: number; halfD: number }[] = [
  { x: -20.0, z: 11.6, halfW: 5.5, halfD: 4.5 },
  { x: -0.75, z: 11.6, halfW: 2.2, halfD: 4.5 },
  { x: 16.1, z: 11.6, halfW: 2.2, halfD: 4.5 },
  { x: 33.8, z: 11.6, halfW: 2.2, halfD: 4.5 },
  { x: -20.0, z: -11.8, halfW: 5.2, halfD: 2.2 },
];

/**
 * Shortest BFS path across the Sidewalk + Crosswalk graph
 */
export function findPedestrianPath(fromNodeId: string, toNodeId: string): string[] {
  if (fromNodeId === toNodeId) return [toNodeId];
  const queue: string[] = [fromNodeId];
  const visited = new Set<string>([fromNodeId]);
  const parent: Record<string, string> = {};

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === toNodeId) {
      const path: string[] = [];
      let step: string | undefined = toNodeId;
      while (step) {
        path.unshift(step);
        step = parent[step];
      }
      return path;
    }
    const node = PEDESTRIAN_NODES[cur];
    if (!node) continue;
    for (const next of node.neighbors) {
      if (!visited.has(next)) {
        visited.add(next);
        parent[next] = cur;
        queue.push(next);
      }
    }
  }
  return [toNodeId];
}

export function findNearestRoadNode(x: number, z: number): string {
  let bestId = 'sw_n_cafe';
  let bestDist = Infinity;
  for (const node of Object.values(PEDESTRIAN_NODES)) {
    const dx = node.x - x;
    const dz = node.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

/**
 * Fine Walkable Colliders for Brew & Dream + Bakery Interiors + Exterior Buildings
 */
export const BREW_AND_DREAM_INTERIOR_BOUNDS: AABB2D = {
  minX: -5.2,
  maxX: 5.2,
  minZ: -3.9,
  maxZ: 3.4,
};

export const BAKERY_INTERIOR_BOUNDS: AABB2D = {
  minX: -12.7,
  maxX: -7.3,
  minZ: -4.1,
  maxZ: 1.7,
};

const BREW_INTERIOR_COLLIDERS: { buildingId: string; bounds: AABB2D }[] = [
  { buildingId: 'brew_back_wall', bounds: { minX: -5.5, maxX: 5.5, minZ: -4.45, maxZ: -3.95 } },
  { buildingId: 'brew_left_wall', bounds: { minX: -5.65, maxX: -5.15, minZ: -4.4, maxZ: 3.5 } },
  { buildingId: 'brew_counter', bounds: { minX: -4.2, maxX: 1.2, minZ: -2.55, maxZ: -1.45 } },
  { buildingId: 'brew_cabinet', bounds: { minX: -3.9, maxX: 0.9, minZ: -4.05, maxZ: -3.35 } },
  { buildingId: 'brew_tbl_1', bounds: { minX: -3.95, maxX: -2.75, minZ: 0.75, maxZ: 1.95 } },
  { buildingId: 'brew_tbl_2', bounds: { minX: 2.35, maxX: 3.55, minZ: -1.85, maxZ: -0.65 } },
  { buildingId: 'brew_tbl_3', bounds: { minX: 2.65, maxX: 3.85, minZ: 0.85, maxZ: 2.05 } },
  { buildingId: 'brew_tbl_4', bounds: { minX: -0.1, maxX: 1.1, minZ: 1.05, maxZ: 2.25 } },
  { buildingId: 'brew_patio_l', bounds: { minX: -3.1, maxX: -2.2, minZ: 4.9, maxZ: 5.6 } },
  { buildingId: 'brew_patio_r', bounds: { minX: 2.0, maxX: 2.9, minZ: 4.9, maxZ: 5.6 } },
];

const BAKERY_INTERIOR_COLLIDERS: { buildingId: string; bounds: AABB2D }[] = [
  { buildingId: 'bakery_wall_n', bounds: { minX: -13.1, maxX: -6.9, minZ: -4.5, maxZ: -4.05 } },
  { buildingId: 'bakery_wall_w', bounds: { minX: -13.1, maxX: -12.7, minZ: -4.4, maxZ: 2.1 } },
  { buildingId: 'bakery_wall_e', bounds: { minX: -7.3, maxX: -6.9, minZ: -4.4, maxZ: 2.1 } },
  { buildingId: 'bakery_wall_s_l', bounds: { minX: -13.1, maxX: -10.9, minZ: 1.7, maxZ: 2.15 } },
  { buildingId: 'bakery_wall_s_r', bounds: { minX: -9.1, maxX: -6.9, minZ: 1.7, maxZ: 2.15 } },
  { buildingId: 'bakery_counter', bounds: { minX: -11.9, maxX: -8.1, minZ: -2.25, maxZ: -1.35 } },
  { buildingId: 'bakery_oven', bounds: { minX: -12.6, maxX: -10.8, minZ: -4.0, maxZ: -3.1 } },
];

export function isPointInsideBrewAndDream(x: number, z: number): boolean {
  return (
    x >= BREW_AND_DREAM_INTERIOR_BOUNDS.minX &&
    x <= BREW_AND_DREAM_INTERIOR_BOUNDS.maxX &&
    z >= BREW_AND_DREAM_INTERIOR_BOUNDS.minZ &&
    z <= BREW_AND_DREAM_INTERIOR_BOUNDS.maxZ
  );
}

export function getRotatedFootprint(
  size: [number, number, number],
  rotationDeg: number
): [number, number, number] {
  const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  if (norm === 90 || norm === 270) {
    return [size[2], size[1], size[0]];
  }
  return size;
}

export function getBuildingColliders(
  activeInteriorId: string | null = null,
  extraBuildings: ConstructedBuildingRecord[] = []
): { buildingId: string; bounds: AABB2D }[] {
  if (activeInteriorId === 'bld_bakery') {
    return BAKERY_INTERIOR_COLLIDERS;
  }

  const out: { buildingId: string; bounds: AABB2D }[] = [...BREW_INTERIOR_COLLIDERS];
  for (const b of CITY_BUILDINGS) {
    if (
      b.subCategory === 'park' ||
      b.subCategory === 'expansion_lot' ||
      b.buildingId === 'bld_brew_dream'
    ) {
      continue;
    }
    out.push({
      buildingId: b.buildingId,
      bounds: {
        minX: b.center[0] - b.size[0] / 2,
        maxX: b.center[0] + b.size[0] / 2,
        minZ: b.center[1] - b.size[2] / 2,
        maxZ: b.center[1] + b.size[2] / 2,
      },
    });
  }
  for (const cb of extraBuildings) {
    if (cb.category === 'Recreation') continue;
    const rotSize = getRotatedFootprint(cb.size, cb.rotationDeg);
    out.push({
      buildingId: cb.buildingId,
      bounds: {
        minX: cb.center[0] - rotSize[0] / 2,
        maxX: cb.center[0] + rotSize[0] / 2,
        minZ: cb.center[1] - rotSize[2] / 2,
        maxZ: cb.center[1] + rotSize[2] / 2,
      },
    });
  }
  return out;
}

export function resolvePlayerWorldCollision(
  x: number,
  z: number,
  radius = 0.45,
  activeInteriorId: string | null = null,
  extraBuildings: ConstructedBuildingRecord[] = []
): { x: number; z: number } {
  let nx =
    activeInteriorId === 'bld_bakery'
      ? Math.max(BAKERY_INTERIOR_BOUNDS.minX + 0.1, Math.min(BAKERY_INTERIOR_BOUNDS.maxX - 0.1, x))
      : Math.max(-59, Math.min(59, x));
  let nz =
    activeInteriorId === 'bld_bakery'
      ? Math.max(BAKERY_INTERIOR_BOUNDS.minZ + 0.1, Math.min(BAKERY_INTERIOR_BOUNDS.maxZ - 0.1, z))
      : Math.max(-45, Math.min(41, z));

  const colliders = getBuildingColliders(activeInteriorId, extraBuildings);
  for (let pass = 0; pass < 2; pass++) {
    for (const { bounds } of colliders) {
      const cx = Math.max(bounds.minX, Math.min(nx, bounds.maxX));
      const cz = Math.max(bounds.minZ, Math.min(nz, bounds.maxZ));
      const dx = nx - cx;
      const dz = nz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          nz += radius;
        }
      }
    }
  }
  return { x: nx, z: nz };
}

export interface CameraObstacleBox3D {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function getCameraObstacleBoxes(
  activeInteriorId: string | null = null,
  extraBuildings: ConstructedBuildingRecord[] = []
): CameraObstacleBox3D[] {
  const boxes: CameraObstacleBox3D[] = [
    {
      id: 'brew_back_wall',
      minX: -5.5,
      maxX: 5.5,
      minY: 0,
      maxY: 3.8,
      minZ: -4.4,
      maxZ: -4.0,
    },
    {
      id: 'brew_left_wall',
      minX: -5.55,
      maxX: -5.2,
      minY: 0,
      maxY: 3.8,
      minZ: -4.2,
      maxZ: 3.4,
    },
  ];
  for (const b of CITY_BUILDINGS) {
    if (
      b.subCategory === 'park' ||
      b.subCategory === 'expansion_lot' ||
      b.buildingId === 'bld_brew_dream' ||
      b.buildingId === activeInteriorId
    ) {
      continue;
    }
    boxes.push({
      id: b.buildingId,
      minX: b.center[0] - b.size[0] / 2,
      maxX: b.center[0] + b.size[0] / 2,
      minY: 0,
      maxY: b.size[1],
      minZ: b.center[1] - b.size[2] / 2,
      maxZ: b.center[1] + b.size[2] / 2,
    });
  }
  for (const cb of extraBuildings) {
    if (cb.category === 'Recreation' || cb.buildingId === activeInteriorId) continue;
    const rotSize = getRotatedFootprint(cb.size, cb.rotationDeg);
    boxes.push({
      id: cb.buildingId,
      minX: cb.center[0] - rotSize[0] / 2,
      maxX: cb.center[0] + rotSize[0] / 2,
      minY: 0,
      maxY: rotSize[1] + (cb.level - 1) * 1.4,
      minZ: cb.center[1] - rotSize[2] / 2,
      maxZ: cb.center[1] + rotSize[2] / 2,
    });
  }
  return boxes;
}

/**
 * Ray-AABB slab intersection for Spring-Arm camera obstacle avoidance (t in [0, 1]).
 */
export function computeSpringArmCollisionFraction(
  px: number,
  py: number,
  pz: number,
  cx: number,
  cy: number,
  cz: number,
  boxes: CameraObstacleBox3D[]
): number {
  const dx = cx - px;
  const dy = cy - py;
  const dz = cz - pz;
  let bestT = 1.0;

  for (const box of boxes) {
    let tmin = 0.0;
    let tmax = 1.0;

    // X slab
    if (Math.abs(dx) < 1e-6) {
      if (px < box.minX || px > box.maxX) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (box.minX - px) * inv;
      let t2 = (box.maxX - px) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Y slab
    if (Math.abs(dy) < 1e-6) {
      if (py < box.minY || py > box.maxY) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (box.minY - py) * inv;
      let t2 = (box.maxY - py) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Z slab
    if (Math.abs(dz) < 1e-6) {
      if (pz < box.minZ || pz > box.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let t1 = (box.minZ - pz) * inv;
      let t2 = (box.maxZ - pz) * inv;
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    if (tmin > 0.05 && tmin < bestT) {
      bestT = tmin;
    }
  }

  return Math.max(0.24, Math.min(1.0, bestT - 0.08));
}

/**
 * Unified Interactable Registry (Street Doors + Brew & Dream Stations + Bakery Interior Stations)
 */
export const INDOOR_INTERACTABLES: UnifiedInteractable[] = [
  {
    id: 'int_brew_pos',
    kind: 'shop_counter',
    label: 'Quầy Thu Ngân Brew & Dream',
    actionLabel: 'Mở Quầy POS',
    buildingId: 'bld_brew_dream',
    interiorId: 'bld_brew_dream',
    x: 0.2,
    z: -1.1,
    range: 2.4,
  },
  {
    id: 'int_brew_espresso',
    kind: 'machine',
    label: 'Máy Pha Chế Barista',
    actionLabel: 'Mở Quầy Pha Chế',
    buildingId: 'bld_brew_dream',
    interiorId: 'bld_brew_dream',
    x: -1.6,
    z: -1.1,
    range: 2.3,
  },
  {
    id: 'int_bakery_counter',
    kind: 'shop_counter',
    label: 'Tủ Bánh Croissant Bơ Pháp',
    actionLabel: 'Mua Bánh / Nhập Sỉ',
    buildingId: 'bld_bakery',
    interiorId: 'bld_bakery',
    x: -10.0,
    z: -0.9,
    range: 2.2,
  },
  {
    id: 'int_bakery_exit',
    kind: 'interior_exit',
    label: 'Cửa Ra Phố Cà Phê',
    actionLabel: 'Ra ngoài phố',
    buildingId: 'bld_bakery',
    interiorId: 'bld_bakery',
    x: -10.0,
    z: 1.5,
    range: 1.9,
  },
];

export const STREET_INTERACTABLES: UnifiedInteractable[] = CITY_BUILDINGS.map((b) => ({
  id: `door_${b.buildingId}`,
  kind: b.type === 'PublicService' || b.type === 'Recreation' ? 'facility' : 'building_door',
  label: b.name,
  actionLabel:
    b.buildingId === 'bld_bakery'
      ? 'Vào Tiệm Bánh'
      : b.buildingId === 'bld_brew_dream'
      ? 'Mở Quán 3D / POS'
      : b.serviceLabel ?? 'Tương tác',
  buildingId: b.buildingId,
  x: b.entrancePos[0],
  z: b.entrancePos[1],
  range: 4.0,
}));

export function findNearestInteractable(
  x: number,
  z: number,
  activeInteriorId: string | null,
  extraBuildings: ConstructedBuildingRecord[] = []
): UnifiedInteractable | null {
  const dynamicDoors: UnifiedInteractable[] = extraBuildings.map((cb) => ({
    id: `door_${cb.buildingId}`,
    kind: cb.category === 'PublicService' || cb.category === 'Recreation' ? 'facility' : 'building_door',
    label: `${cb.name} (Cấp ${cb.level})`,
    actionLabel: cb.status === 'constructing' ? 'Đang thi công' : 'Kiểm tra / Nâng cấp',
    buildingId: cb.buildingId,
    x: cb.entrancePos[0],
    z: cb.entrancePos[1],
    range: 4.0,
  }));

  const pool =
    activeInteriorId === 'bld_bakery'
      ? INDOOR_INTERACTABLES.filter((i) => i.interiorId === 'bld_bakery')
      : [
          ...INDOOR_INTERACTABLES.filter((i) => i.interiorId === 'bld_brew_dream'),
          ...STREET_INTERACTABLES,
          ...dynamicDoors,
        ];

  let best: UnifiedInteractable | null = null;
  let bestDist = Infinity;
  for (const item of pool) {
    const d = Math.hypot(item.x - x, item.z - z);
    if (d <= item.range && d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

/**
 * City Events Catalog
 */
export const CITY_EVENTS: CityEventDef[] = [
  {
    eventId: 'evt_weekend_market',
    title: 'Chợ Phiên Phố Cổ (Weekend Market)',
    description: 'Các sạp hàng thủ công & bánh ngọt bày dọc vỉa hè khu trung tâm, thu hút đông đảo cư dân.',
    districtId: 'dist_01_coffee',
    targetBuildingId: 'bld_brew_dream',
    durationMinutes: 240,
    cooldownDays: 2,
    trafficMultiplier: 1.5,
    cafeDemandBoost: 1.45,
    reputationReward: 2.5,
    launchCostVND: 180000,
    icon: 'storefront',
  },
  {
    eventId: 'evt_acoustic_night',
    title: 'Đêm Nhạc Acoustic Phố Nhỏ',
    description: 'Ánh đèn vàng ấm và giai điệu guitar mộc lan tỏa từ Công viên sang Phố Cà Phê.',
    districtId: 'dist_04_park',
    targetBuildingId: 'bld_park_plaza',
    durationMinutes: 180,
    cooldownDays: 1,
    trafficMultiplier: 1.35,
    cafeDemandBoost: 1.3,
    reputationReward: 2.0,
    launchCostVND: 120000,
    icon: 'music_note',
  },
  {
    eventId: 'evt_flower_festival',
    title: 'Lễ Hội Hoa Bốn Mùa',
    description: 'Tiệm Hoa Hương Mai trang hoàng cổng hoa dọc phố, tăng sức sống & cảm hứng check-in.',
    districtId: 'dist_01_coffee',
    targetBuildingId: 'bld_florist',
    durationMinutes: 240,
    cooldownDays: 2,
    trafficMultiplier: 1.3,
    cafeDemandBoost: 1.25,
    reputationReward: 2.0,
    launchCostVND: 150000,
    icon: 'local_florist',
  },
  {
    eventId: 'evt_cafe_happy_hour',
    title: 'Giờ Vàng Brew & Dream',
    description: 'Khuyến mãi đặc biệt tại quán trung tâm kéo dân văn phòng và sinh viên ghé thưởng thức.',
    districtId: 'dist_01_coffee',
    targetBuildingId: 'bld_brew_dream',
    durationMinutes: 150,
    cooldownDays: 1,
    trafficMultiplier: 1.4,
    cafeDemandBoost: 1.6,
    reputationReward: 1.8,
    launchCostVND: 90000,
    icon: 'local_cafe',
  },
];

/**
 * Helper: Return NPCPersonalityModel for any Resident citizenId
 */
export function getArchetypeForCitizen(archetypeId: string): NPCPersonalityModel {
  return NPC_ARCHETYPES.find((a) => a.archetypeId === archetypeId) ?? NPC_ARCHETYPES[0];
}

export function getDistrictForPoint(x: number, z: number): DistrictDef['id'] {
  for (const dist of CITY_DISTRICTS) {
    if (
      x >= dist.bounds.minX &&
      x <= dist.bounds.maxX &&
      z >= dist.bounds.minZ &&
      z <= dist.bounds.maxZ
    ) {
      return dist.id;
    }
  }
  let bestId: DistrictDef['id'] = 'dist_01_coffee';
  let bestDistSq = Infinity;
  for (const dist of CITY_DISTRICTS) {
    const cx = (dist.bounds.minX + dist.bounds.maxX) / 2;
    const cz = (dist.bounds.minZ + dist.bounds.maxZ) / 2;
    const dSq = (x - cx) ** 2 + (z - cz) ** 2;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestId = dist.id;
    }
  }
  return bestId;
}
