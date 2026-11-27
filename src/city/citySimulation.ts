import { ShiftType } from '../core/engines';
import { createInitialInteractionWorldState } from '../interaction/interactionCatalog';
import { sanitizeInteractionWorldOnLoad } from '../interaction/interactionEngine';
import {
  BUILDING_BY_ID,
  CITY_BUILDINGS,
  CITY_EVENTS,
  CITY_SAVE_STORAGE_KEY,
  CITY_SAVE_VERSION,
  CITY_VEHICLE_ROUTES,
  CROSSWALK_ZONES,
  getDistrictForPoint,
  PEDESTRIAN_NODES,
} from './cityWorldData';
import { createInitialLandPlots } from './constructionData';
import {
  findDynamicNearestRoadNode,
  findDynamicPedestrianPath,
  getBuildingEntranceNodeId,
  getCombinedPedestrianNodes,
  isAnyBuildingOpenAtMinute,
  recomputePlotRoadAccess,
  stepConstructionTimers,
} from './constructionSystem';
import {
  buildCitizenVisualProfile,
  CITIZEN_ARCHETYPES,
  createInitialCitizenNeeds,
  NEED_RULES,
  splitVietnameseName,
} from './npcArchetypes';
import {
  addCitizenMemory,
  cancelCitizenInteraction,
  deriveFsmAndAnimationState,
  evaluateCitizenDecision,
  getTotalSimMinutes,
  processIdempotentPayroll,
  reconcileJobs,
  reconcileResidences,
  recordBrewDreamVisit,
  releaseCitizenSlots,
  reserveInteractionSlot,
  seedAllInitialRelationships,
  simulateAbstractCitizenElapsed,
  stepNpcGroups,
  stepSocialInteractions,
} from './npcSocialAndBusiness';
import {
  AgeCategory,
  BuildingRuntimeState,
  BusinessState,
  CitizenScheduleBlock,
  CitizenState,
  CitySimulationState,
  CityTransaction,
  ConstructedBuildingRecord,
  DayPhase,
  OccupationArchetypeId,
  VehicleEntity,
  WeatherType,
} from './types';

export function formatCityClock(minuteOfDay: number): string {
  const m = ((Math.floor(minuteOfDay) % 1440) + 1440) % 1440;
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function deriveShiftFromMinute(minuteOfDay: number): ShiftType {
  const hour = minuteOfDay / 60;
  if (hour >= 6 && hour < 11.5) return ShiftType.Morning;
  if (hour >= 11.5 && hour < 14) return ShiftType.NoonRush;
  if (hour >= 14 && hour < 18) return ShiftType.Afternoon;
  return ShiftType.AfternoonEvening;
}

export function deriveDayPhase(minuteOfDay: number): DayPhase {
  const hour = minuteOfDay / 60;
  if (hour >= 6 && hour < 11.5) return 'Morning';
  if (hour >= 11.5 && hour < 14) return 'NoonRush';
  if (hour >= 14 && hour < 18) return 'Afternoon';
  if (hour >= 18 && hour < 21) return 'Evening';
  return 'Night';
}

export function isBuildingOpenAtMinute(buildingId: string, minuteOfDay: number): boolean {
  const def = BUILDING_BY_ID[buildingId];
  if (!def) return false;
  if (def.openHour === 0 && def.closeHour >= 24) return true;
  const hour = (minuteOfDay % 1440) / 60;
  if (def.openHour <= def.closeHour) {
    return hour >= def.openHour && hour < def.closeHour;
  }
  return hour >= def.openHour || hour < def.closeHour;
}

function makeBusinesses(): Record<string, BusinessState> {
  return {
    biz_brew_dream: {
      businessId: 'biz_brew_dream',
      buildingId: 'bld_brew_dream',
      name: 'Brew & Dream Coffee Shop',
      categoryLabel: 'Cà phê & Bánh ngọt',
      ownerType: 'player',
      cashVND: 12450000,
      dailyRevenueVND: 580000,
      dailyExpenseVND: 130000,
      customersServedToday: 18,
      supplySourceBusinessId: 'biz_bakery',
      products: [
        {
          itemId: 'prod_cf_suada',
          name: 'Cà phê sữa đá Sài Gòn',
          unit: 'ly',
          stock: 40,
          maxStock: 80,
          unitCostVND: 9000,
          retailPriceVND: 25000,
        },
        {
          itemId: 'prod_bac_xiu',
          name: 'Bạc xỉu ba tầng',
          unit: 'ly',
          stock: 35,
          maxStock: 80,
          unitCostVND: 10500,
          retailPriceVND: 28000,
        },
        {
          itemId: 'prod_croissant',
          name: 'Bánh sừng bò phô mai',
          unit: 'chiếc',
          stock: 14,
          maxStock: 40,
          unitCostVND: 11000,
          retailPriceVND: 25000,
          linkedBrewIngredientId: 'ing_croissant',
        },
      ],
    },
    biz_bakery: {
      businessId: 'biz_bakery',
      buildingId: 'bld_bakery',
      name: 'Tiệm Bánh Bơ Pháp',
      categoryLabel: 'Lò bánh & Nguồn sỉ',
      ownerType: 'npc',
      cashVND: 6400000,
      dailyRevenueVND: 310000,
      dailyExpenseVND: 115000,
      customersServedToday: 12,
      supplySourceBusinessId: 'biz_grocery',
      products: [
        {
          itemId: 'bk_croissant',
          name: 'Bánh sừng bò bơ Pháp',
          unit: 'chiếc',
          stock: 28,
          maxStock: 60,
          unitCostVND: 8500,
          retailPriceVND: 22000,
          wholesalePriceVND: 11000,
          linkedBrewIngredientId: 'ing_croissant',
        },
        {
          itemId: 'bk_garlic_bread',
          name: 'Bánh mì bơ tỏi nướng giòn',
          unit: 'ổ',
          stock: 22,
          maxStock: 50,
          unitCostVND: 7000,
          retailPriceVND: 20000,
        },
      ],
    },
    biz_grocery: {
      businessId: 'biz_grocery',
      buildingId: 'bld_grocery',
      name: 'Tạp Hóa Phố Cổ',
      categoryLabel: 'Nguyên liệu & Nông sản',
      ownerType: 'npc',
      cashVND: 8200000,
      dailyRevenueVND: 420000,
      dailyExpenseVND: 180000,
      customersServedToday: 15,
      products: [
        {
          itemId: 'gr_robusta',
          name: 'Hạt Cà phê Robusta Đắk Lắk (500g)',
          unit: 'túi',
          stock: 24,
          maxStock: 50,
          unitCostVND: 55000,
          retailPriceVND: 82000,
          wholesalePriceVND: 72000,
          linkedBrewIngredientId: 'ing_robusta',
        },
        {
          itemId: 'gr_fresh_milk',
          name: 'Sữa tươi Đà Lạt hộp lớn',
          unit: 'hộp',
          stock: 30,
          maxStock: 60,
          unitCostVND: 24000,
          retailPriceVND: 35000,
          wholesalePriceVND: 30000,
          linkedBrewIngredientId: 'ing_fresh_milk',
        },
        {
          itemId: 'gr_condensed_milk',
          name: 'Sữa đặc Ông Thọ (lốc 500ml)',
          unit: 'hộp',
          stock: 26,
          maxStock: 50,
          unitCostVND: 29000,
          retailPriceVND: 42000,
          wholesalePriceVND: 38000,
          linkedBrewIngredientId: 'ing_condensed_milk',
        },
        {
          itemId: 'gr_flour_butter',
          name: 'Bột mì & Bơ lạt làm bánh',
          unit: 'kg',
          stock: 32,
          maxStock: 60,
          unitCostVND: 32000,
          retailPriceVND: 48000,
          wholesalePriceVND: 40000,
        },
      ],
    },
    biz_convenience: {
      businessId: 'biz_convenience',
      buildingId: 'bld_convenience',
      name: 'Cửa Hàng Tiện Lợi 24h',
      categoryLabel: 'Bán lẻ 24/7',
      ownerType: 'npc',
      cashVND: 5900000,
      dailyRevenueVND: 260000,
      dailyExpenseVND: 120000,
      customersServedToday: 14,
      products: [
        {
          itemId: 'cv_riceball',
          name: 'Cơm nắm & Sandwich tiện lợi',
          unit: 'phần',
          stock: 28,
          maxStock: 50,
          unitCostVND: 12000,
          retailPriceVND: 24000,
        },
        {
          itemId: 'cv_ice_pack',
          name: 'Đá viên tinh khiết (túi 1kg)',
          unit: 'túi',
          stock: 35,
          maxStock: 70,
          unitCostVND: 7000,
          retailPriceVND: 15000,
          wholesalePriceVND: 11000,
          linkedBrewIngredientId: 'ing_ice',
        },
      ],
    },
    biz_florist: {
      businessId: 'biz_florist',
      buildingId: 'bld_florist',
      name: 'Tiệm Hoa Hương Mai',
      categoryLabel: 'Hoa tươi & Trang trí',
      ownerType: 'npc',
      cashVND: 3850000,
      dailyRevenueVND: 185000,
      dailyExpenseVND: 70000,
      customersServedToday: 6,
      products: [
        {
          itemId: 'fl_bouquet',
          name: 'Lẵng hoa hướng dương trang trí bàn',
          unit: 'bó',
          stock: 16,
          maxStock: 30,
          unitCostVND: 28000,
          retailPriceVND: 55000,
        },
      ],
    },
    biz_clothing: {
      businessId: 'biz_clothing',
      buildingId: 'bld_clothing',
      name: 'Thời Trang Phố Xinh',
      categoryLabel: 'Thời trang & Phụ kiện',
      ownerType: 'npc',
      cashVND: 7200000,
      dailyRevenueVND: 290000,
      dailyExpenseVND: 140000,
      customersServedToday: 4,
      products: [
        {
          itemId: 'cl_apron',
          name: 'Tạp dề Linen Barista thủ công',
          unit: 'chiếc',
          stock: 12,
          maxStock: 24,
          unitCostVND: 65000,
          retailPriceVND: 145000,
        },
      ],
    },
    biz_restaurant: {
      businessId: 'biz_restaurant',
      buildingId: 'bld_restaurant',
      name: 'Bếp Việt Bistro',
      categoryLabel: 'Ẩm thực cơm trưa & tối',
      ownerType: 'npc',
      cashVND: 9100000,
      dailyRevenueVND: 540000,
      dailyExpenseVND: 230000,
      customersServedToday: 16,
      supplySourceBusinessId: 'biz_grocery',
      products: [
        {
          itemId: 'rs_lunch',
          name: 'Cơm sườn nướng & Canh chua',
          unit: 'suất',
          stock: 36,
          maxStock: 60,
          unitCostVND: 22000,
          retailPriceVND: 48000,
        },
      ],
    },
    biz_bookstore: {
      businessId: 'biz_bookstore',
      buildingId: 'bld_bookstore',
      name: 'Hiệu Sách Mơ',
      categoryLabel: 'Sách & Văn phòng phẩm',
      ownerType: 'npc',
      cashVND: 4600000,
      dailyRevenueVND: 195000,
      dailyExpenseVND: 85000,
      customersServedToday: 7,
      products: [
        {
          itemId: 'bk_coffee_mag',
          name: 'Sổ tay & Tạp chí Nghệ thuật Phin',
          unit: 'cuốn',
          stock: 20,
          maxStock: 40,
          unitCostVND: 25000,
          retailPriceVND: 52000,
        },
      ],
    },
    biz_minimarket: {
      businessId: 'biz_minimarket',
      buildingId: 'bld_minimarket',
      name: 'Siêu Thị Mini Xanh',
      categoryLabel: 'Bách hóa tổng hợp',
      ownerType: 'npc',
      cashVND: 8700000,
      dailyRevenueVND: 380000,
      dailyExpenseVND: 175000,
      customersServedToday: 13,
      products: [
        {
          itemId: 'mm_peach_tea',
          name: 'Siro Đào & Cốt trà Lộc Phát',
          unit: 'chai',
          stock: 24,
          maxStock: 48,
          unitCostVND: 24000,
          retailPriceVND: 40000,
          wholesalePriceVND: 34000,
          linkedBrewIngredientId: 'ing_peach_tea',
        },
        {
          itemId: 'mm_daily_pack',
          name: 'Giỏ nhu yếu phẩm gia đình',
          unit: 'giỏ',
          stock: 28,
          maxStock: 50,
          unitCostVND: 32000,
          retailPriceVND: 58000,
        },
      ],
    },
    biz_pharmacy: {
      businessId: 'biz_pharmacy',
      buildingId: 'bld_pharmacy',
      name: 'Nhà Thuốc An Tâm',
      categoryLabel: 'Dược phẩm & Chăm sóc',
      ownerType: 'npc',
      cashVND: 6150000,
      dailyRevenueVND: 210000,
      dailyExpenseVND: 95000,
      customersServedToday: 7,
      products: [
        {
          itemId: 'ph_vitamin',
          name: 'Trà gừng mật ong & Vitamin C',
          unit: 'hộp',
          stock: 25,
          maxStock: 45,
          unitCostVND: 18000,
          retailPriceVND: 36000,
        },
      ],
    },
    biz_office: {
      businessId: 'biz_office',
      buildingId: 'bld_office',
      name: 'Văn Phòng Công Nghệ Phố',
      categoryLabel: 'Doanh nghiệp & Việc làm',
      ownerType: 'npc',
      cashVND: 18500000,
      dailyRevenueVND: 750000,
      dailyExpenseVND: 380000,
      customersServedToday: 5,
      products: [
        {
          itemId: 'of_cowork',
          name: 'Gói dịch vụ hành chính & thiết kế',
          unit: 'gói',
          stock: 15,
          maxStock: 20,
          unitCostVND: 40000,
          retailPriceVND: 120000,
        },
      ],
    },
  };
}

const CITIZEN_OCCUPATION_MAP: Record<
  string,
  { occupation: OccupationArchetypeId; ageCategory: AgeCategory; profile: string }
> = {
  cit_chi_hanh: { occupation: 'OfficeWorker', ageCategory: 'Adult', profile: 'Trưởng nhóm bận rộn, chuộng cà phê sữa đá buổi sáng.' },
  cit_minh_khoa: { occupation: 'Student', ageCategory: 'YoungAdult', profile: 'Sinh viên IT làm đồ án & trực bán thời gian ở hiệu sách.' },
  cit_chu_sau: { occupation: 'RetiredCitizen', ageCategory: 'Senior', profile: 'Cư dân cao tuổi yêu thích cà phê phin và trò chuyện ở công viên.' },
  cit_co_tu: { occupation: 'ShopOwner', ageCategory: 'Senior', profile: 'Hàng xóm kỹ tính, chú trọng vệ sinh phố phường & nguyên liệu sạch.' },
  cit_anh_duy: { occupation: 'Barista', ageCategory: 'Adult', profile: 'Chuyên gia thẩm định hương vị và tư vấn F&B khu phố.' },
  cit_mai_anh: { occupation: 'OfficeWorker', ageCategory: 'YoungAdult', profile: 'Food Vlogger thích săn góc đẹp ở Brew & Dream và tiệm hoa.' },
  cit_tuan_linh: { occupation: 'OfficeWorker', ageCategory: 'YoungAdult', profile: 'Cặp đôi trẻ yêu thích trà đào cam sả và dạo công viên chiều.' },
  cit_anh_tai: { occupation: 'DeliveryWorker', ageCategory: 'Adult', profile: 'Tài xế giao vận năng nổ kết nối các cửa hàng quanh phố.' },
  cit_bao_chau_baker: { occupation: 'Baker', ageCategory: 'YoungAdult', profile: 'Thợ nướng bánh bơ Pháp cung cấp bánh tươi cho toàn khu.' },
  cit_lan_grocery: { occupation: 'ShopOwner', ageCategory: 'Adult', profile: 'Chủ Tạp Hóa Phố Cổ, đầu mối sữa tươi và hạt Robusta.' },
  cit_ngoc_florist: { occupation: 'ShopOwner', ageCategory: 'YoungAdult', profile: 'Nghệ nhân cắm hoa tươi trang trí cho quán cà phê & nhà dân.' },
  cit_bac_si_tam: { occupation: 'Doctor', ageCategory: 'Adult', profile: 'Bác sĩ tận tâm tại Trạm Y Tế khu phố.' },
  cit_chu_ba_waste: { occupation: 'DeliveryWorker', ageCategory: 'Senior', profile: 'Tổ trưởng Môi trường Đô thị giữ gìn đường phố sạch đẹp.' },
  cit_thanh_cityhall: { occupation: 'OfficeWorker', ageCategory: 'Adult', profile: 'Cán bộ Tòa Thị Chính điều phối lễ hội & quy hoạch đô thị.' },
  cit_huyen_bookstore: { occupation: 'Teacher', ageCategory: 'YoungAdult', profile: 'Thủ thư & nhân viên Hiệu Sách Mơ yêu đọc sách bên ly bạc xỉu.' },
  cit_hung_bus: { occupation: 'DeliveryWorker', ageCategory: 'Adult', profile: 'Tài xế xe buýt Tuyến 01 đưa du khách vào khu phố.' },
};

function makeCitizen(
  npcId: string,
  archetypeId: string,
  name: string,
  roleLabel: string,
  homeBuildingId: string,
  jobBuildingId: string,
  salaryPerShiftVND: number,
  walletVND: number,
  preferences: string[],
  schedule: CitizenScheduleBlock[],
  initialNodeId: string,
  thought: string,
  relationships: Record<string, number>
): CitizenState {
  const node = PEDESTRIAN_NODES[initialNodeId] ?? PEDESTRIAN_NODES.sw_n_cafe;
  const meta = CITIZEN_OCCUPATION_MAP[npcId] ?? {
    occupation: 'OfficeWorker' as OccupationArchetypeId,
    ageCategory: 'Adult' as AgeCategory,
    profile: roleLabel,
  };
  const archDef = CITIZEN_ARCHETYPES[meta.occupation];
  const { firstName, lastName } = splitVietnameseName(name);
  const personality = { ...archDef.defaultPersonality };

  return {
    npcId,
    archetypeId,
    occupationKey: meta.occupation,
    firstName,
    lastName,
    ageCategory: meta.ageCategory,
    characterProfile: meta.profile,
    name,
    roleLabel,
    homeBuildingId,
    jobBuildingId,
    salaryPerShiftVND,
    walletVND,
    needs: createInitialCitizenNeeds(meta.occupation, walletVND),
    personality,
    preferences,
    relationships,
    schedule,
    currentActivity: 'Working',
    fsmState: 'Walking',
    animationState: 'walk',
    currentDistrictId: getDistrictForPoint(node.x, node.z),
    currentBuildingId: null,
    targetBuildingId: schedule[0]?.targetBuildingId ?? 'bld_brew_dream',
    waypointIds: [initialNodeId],
    waypointIndex: 0,
    x: node.x,
    z: node.z,
    facingY: 0,
    walkSpeed: 2.35 + (name.length % 3) * 0.18,
    isOutdoors: true,
    umbrellaOpen: false,
    lastThought: thought,
    lastPaydayDay: 1,
    lastPaidShift: ShiftType.Morning,
    paidShiftKeys: ['D1_Morning'],
    lastCafeOrderMinute: -999,
    decisionCooldownUntilMinute: -999,
    lastDecisionScore: 60,
    activeInterruption: null,
    activeInteractionId: null,
    interactionPartnerId: null,
    groupId: null,
    importantMemories: [
      {
        id: `mem_init_${npcId}`,
        day: 1,
        minuteOfDay: 450,
        category: 'cafe',
        summary: thought,
        sentiment: 'positive',
      },
    ],
    visualProfile: buildCitizenVisualProfile(npcId, archetypeId, meta.ageCategory, meta.occupation),
    reservedSlotKey: null,
    stuckSeconds: 0,
    lastProgressX: node.x,
    lastProgressZ: node.z,
    navRecoveryCount: 0,
    lastEvalTotalMinutes: 465,
  };
}

function makeCitizens(): Record<string, CitizenState> {
  const list: CitizenState[] = [
    // 8 Core Brew & Dream Characters as Permanent Town Residents
    makeCitizen(
      'cit_chi_hanh',
      'npc_chi_hanh',
      'Chị Hạnh',
      'Trưởng nhóm Văn phòng',
      'bld_house_2',
      'bld_office',
      185000,
      460000,
      ['Cà phê sữa đá', 'Đi làm đúng giờ', 'Tiệm bánh sáng'],
      [
        { startHour: 6.5, endHour: 7.4, activity: 'Shopping', targetBuildingId: 'bld_bakery', label: 'Mua bánh sáng' },
        { startHour: 7.4, endHour: 8.2, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Ghé Brew & Dream' },
        { startHour: 8.2, endHour: 12.0, activity: 'Working', targetBuildingId: 'bld_office', label: 'Làm việc tại Văn Phòng' },
        { startHour: 12.0, endHour: 13.2, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Ăn trưa Bếp Việt' },
        { startHour: 13.2, endHour: 17.5, activity: 'Working', targetBuildingId: 'bld_office', label: 'Họp chiều Văn Phòng' },
        { startHour: 17.5, endHour: 19.0, activity: 'Shopping', targetBuildingId: 'bld_minimarket', label: 'Mua đồ tối' },
        { startHour: 19.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_2', label: 'Về nhà nghỉ ngơi' },
      ],
      'sw_n_cafe',
      'Chuẩn bị ghé Brew & Dream lấy ly cà phê sữa đá trước giờ họp!',
      { cit_minh_khoa: 62, cit_anh_tai: 58, cit_co_tu: 54 }
    ),
    makeCitizen(
      'cit_minh_khoa',
      'npc_minh_khoa',
      'Minh Khoa',
      'Sinh viên IT & Freelancer',
      'bld_apt_alpha',
      'bld_bookstore',
      95000,
      240000,
      ['Bạc xỉu', 'Hiệu sách', 'Wifi mạnh'],
      [
        { startHour: 7.0, endHour: 9.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Ngồi học ở Brew & Dream' },
        { startHour: 9.5, endHour: 12.2, activity: 'Working', targetBuildingId: 'bld_bookstore', label: 'Trợ lý Hiệu Sách Mơ' },
        { startHour: 12.2, endHour: 13.5, activity: 'Shopping', targetBuildingId: 'bld_convenience', label: 'Ăn trưa tiện lợi' },
        { startHour: 13.5, endHour: 17.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Chạy deadline chiều' },
        { startHour: 17.5, endHour: 20.0, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Đi dạo công viên' },
        { startHour: 20.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_alpha', label: 'Về chung cư Họa Mi' },
      ],
      'sw_n_bakery',
      'Ngồi Brew & Dream làm đồ án, lát ghé Hiệu Sách Mơ trực ca.',
      { cit_tuan_linh: 78, cit_mai_anh: 71, cit_chi_hanh: 62 }
    ),
    makeCitizen(
      'cit_chu_sau',
      'npc_chu_sau',
      'Chú Sáu',
      'Cư dân hưu trí',
      'bld_house_1',
      'bld_park_plaza',
      70000,
      380000,
      ['Cà phê đen phin', 'Đọc báo công viên', 'Trò chuyện hàng xóm'],
      [
        { startHour: 6.5, endHour: 8.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Uống phin sáng & đọc báo' },
        { startHour: 8.5, endHour: 11.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Tập dưỡng sinh Công Viên' },
        { startHour: 11.5, endHour: 15.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Nghỉ trưa tại nhà' },
        { startHour: 15.0, endHour: 17.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Trà chiều với bạn già' },
        { startHour: 17.5, endHour: 19.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Hóng mát bờ hồ' },
        { startHour: 19.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Về nhà nghỉ ngơi' },
      ],
      'sw_n_w1',
      'Sáng nào cũng phải làm ly đen phin đậm vị ở Brew & Dream mới sảng khoái.',
      { cit_co_tu: 88, cit_anh_duy: 74 }
    ),
    makeCitizen(
      'cit_co_tu',
      'npc_co_tu',
      'Cô Tư',
      'Hàng xóm kỹ tính',
      'bld_house_1',
      'bld_grocery',
      90000,
      420000,
      ['Vệ sinh sạch sẽ', 'Chợ tạp hóa', 'Cà phê trứng'],
      [
        { startHour: 6.5, endHour: 9.0, activity: 'Shopping', targetBuildingId: 'bld_grocery', label: 'Đi chợ Tạp Hóa sớm' },
        { startHour: 9.0, endHour: 11.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Ghé xem quán cô cháu pha' },
        { startHour: 11.0, endHour: 15.5, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Nấu cơm & nghỉ trưa' },
        { startHour: 15.5, endHour: 17.5, activity: 'Shopping', targetBuildingId: 'bld_pharmacy', label: 'Mua vitamin Nhà Thuốc' },
        { startHour: 17.5, endHour: 19.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Đi bộ Công Viên' },
        { startHour: 19.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Về nhà tối' },
      ],
      'sw_n_grocery',
      'Đường phố hôm nay sạch sẽ thì cô mới yên tâm ghé quán ăn uống!',
      { cit_chu_sau: 88, cit_lan_grocery: 82 }
    ),
    makeCitizen(
      'cit_anh_duy',
      'npc_anh_duy',
      'Anh Duy',
      'Chuyên gia thẩm định Cà phê',
      'bld_apt_beta',
      'bld_office',
      210000,
      620000,
      ['Cà phê trứng', 'Độ chuẩn chiết xuất', 'Sách pha chế'],
      [
        { startHour: 7.5, endHour: 10.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Thẩm định hương vị sáng' },
        { startHour: 10.0, endHour: 12.5, activity: 'Shopping', targetBuildingId: 'bld_bookstore', label: 'Đọc sách ở Hiệu Sách Mơ' },
        { startHour: 12.5, endHour: 14.0, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Ăn trưa Bếp Việt' },
        { startHour: 14.0, endHour: 18.0, activity: 'Working', targetBuildingId: 'bld_office', label: 'Tư vấn dự án F&B' },
        { startHour: 18.0, endHour: 20.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Thử mẻ rang tối' },
        { startHour: 20.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_beta', label: 'Về căn hộ Phố Xanh' },
      ],
      'sw_n_park_gate',
      'Hương Robusta phố cổ sáng nay rất triển vọng.',
      { cit_chu_sau: 74, cit_mai_anh: 68 }
    ),
    makeCitizen(
      'cit_mai_anh',
      'npc_mai_anh',
      'Mai Anh',
      'Food Vlogger Phố Cổ',
      'bld_apt_alpha',
      'bld_clothing',
      160000,
      510000,
      ['Góc check-in đẹp', 'Tiệm hoa', 'Thời trang'],
      [
        { startHour: 7.5, endHour: 9.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Quay vlog Brew & Dream' },
        { startHour: 9.5, endHour: 12.0, activity: 'Shopping', targetBuildingId: 'bld_florist', label: 'Ghé Tiệm Hoa Hương Mai' },
        { startHour: 12.0, endHour: 14.0, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Review Bếp Việt Bistro' },
        { startHour: 14.0, endHour: 17.5, activity: 'Working', targetBuildingId: 'bld_clothing', label: 'Chụp lookbook Thời Trang' },
        { startHour: 17.5, endHour: 20.0, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Quay hoàng hôn Công Viên' },
        { startHour: 20.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_alpha', label: 'Về chung cư dựng clip' },
      ],
      'sw_n_florist',
      'Góc đèn lồng phố cà phê lên video đảm bảo triệu view!',
      { cit_minh_khoa: 71, cit_tuan_linh: 80, cit_ngoc_florist: 85 }
    ),
    makeCitizen(
      'cit_tuan_linh',
      'npc_tuan_linh',
      'Tuấn & Linh',
      'Cặp đôi trẻ khu phố',
      'bld_apt_alpha',
      'bld_office',
      150000,
      440000,
      ['Trà đào cam sả', 'Bánh sừng bò', 'Công viên buổi tối'],
      [
        { startHour: 8.0, endHour: 12.0, activity: 'Working', targetBuildingId: 'bld_office', label: 'Làm việc buổi sáng' },
        { startHour: 12.0, endHour: 13.5, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Ăn trưa cùng nhau' },
        { startHour: 13.5, endHour: 16.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Hẹn hò chiều Brew & Dream' },
        { startHour: 16.5, endHour: 19.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Dạo hồ Công Viên' },
        { startHour: 19.5, endHour: 21.0, activity: 'Shopping', targetBuildingId: 'bld_bakery', label: 'Mua bánh mang về' },
        { startHour: 21.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_alpha', label: 'Về chung cư Họa Mi' },
      ],
      'park_fountain',
      'Chiều nay trời mát, tụi mình sẽ ghé Công Viên rồi qua Brew & Dream.',
      { cit_minh_khoa: 78, cit_mai_anh: 80 }
    ),
    makeCitizen(
      'cit_anh_tai',
      'npc_anh_tai',
      'Anh Tài',
      'Tài xế giao vận phố',
      'bld_apt_beta',
      'bld_convenience',
      140000,
      320000,
      ['Cà phê đá nhanh', 'Giao hàng đúng hẹn'],
      [
        { startHour: 6.5, endHour: 9.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Uống cà phê sáng đầu ca' },
        { startHour: 9.0, endHour: 12.5, activity: 'Working', targetBuildingId: 'bld_convenience', label: 'Trực giao hàng Tiện Lợi' },
        { startHour: 12.5, endHour: 14.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Nghỉ trưa nạp caffeine' },
        { startHour: 14.0, endHour: 18.5, activity: 'Working', targetBuildingId: 'bld_minimarket', label: 'Chạy đơn Siêu Thị Mini' },
        { startHour: 18.5, endHour: 20.5, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Ăn tối Bếp Việt' },
        { startHour: 20.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_beta', label: 'Về căn hộ Phố Xanh' },
      ],
      'sw_s_plaza_e',
      'Chạy xong cuốc giao bánh sẽ ghé quán làm ly cà phê đá.',
      { cit_chi_hanh: 58, cit_bao_chau_baker: 76 }
    ),

    // 8 Dedicated City Service & Business Staff Citizens
    makeCitizen(
      'cit_bao_chau_baker',
      'npc_mai_anh',
      'Bảo Châu',
      'Thợ Bánh Tiệm Bơ Pháp',
      'bld_apt_alpha',
      'bld_bakery',
      135000,
      390000,
      ['Nướng bánh sáng', 'Cung cấp Croissant cho Brew & Dream'],
      [
        { startHour: 6.0, endHour: 13.0, activity: 'Working', targetBuildingId: 'bld_bakery', label: 'Nướng mẻ bánh sáng' },
        { startHour: 13.0, endHour: 14.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Thăm đối tác Brew & Dream' },
        { startHour: 14.5, endHour: 19.5, activity: 'Working', targetBuildingId: 'bld_bakery', label: 'Bán bánh ca chiều' },
        { startHour: 19.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_alpha', label: 'Về nhà nghỉ ngơi' },
      ],
      'ent_bakery',
      'Mẻ Croissant phô mai vừa ra lò thơm phức cho cả phố!',
      { cit_anh_tai: 76, cit_lan_grocery: 84 }
    ),
    makeCitizen(
      'cit_lan_grocery',
      'npc_co_tu',
      'Cô Lan',
      'Chủ Tạp Hóa Phố Cổ',
      'bld_house_1',
      'bld_grocery',
      140000,
      480000,
      ['Hàng nông sản tươi', 'Giao sỉ cà phê & sữa'],
      [
        { startHour: 6.5, endHour: 18.5, activity: 'Working', targetBuildingId: 'bld_grocery', label: 'Bán hàng Tạp Hóa Phố Cổ' },
        { startHour: 18.5, endHour: 20.0, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Dạo mát công viên' },
        { startHour: 20.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Về nhà tối' },
      ],
      'ent_grocery',
      'Sữa tươi Đà Lạt và cà phê Robusta sáng nay về hàng đầy kho.',
      { cit_co_tu: 82, cit_bao_chau_baker: 84 }
    ),
    makeCitizen(
      'cit_ngoc_florist',
      'npc_tuan_linh',
      'Chị Ngọc',
      'Nghệ nhân Tiệm Hoa Hương Mai',
      'bld_house_2',
      'bld_florist',
      125000,
      360000,
      ['Cắm hoa nghệ thuật', 'Công viên buổi sáng'],
      [
        { startHour: 7.0, endHour: 17.5, activity: 'Working', targetBuildingId: 'bld_florist', label: 'Cắm hoa tại Hương Mai' },
        { startHour: 17.5, endHour: 19.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Thư giãn tại Brew & Dream' },
        { startHour: 19.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_2', label: 'Về nhà nghỉ ngơi' },
      ],
      'ent_florist',
      'Hoa hướng dương hôm nay rất hợp trang trí bàn gỗ Brew & Dream.',
      { cit_mai_anh: 85 }
    ),
    makeCitizen(
      'cit_bac_si_tam',
      'npc_chi_hanh',
      'Bác sĩ Minh Tâm',
      'Bác sĩ Trạm Y Tế',
      'bld_apt_beta',
      'bld_clinic',
      200000,
      580000,
      ['Sức khỏe cư dân', 'Trà đào giảm căng thẳng'],
      [
        { startHour: 7.0, endHour: 12.5, activity: 'Working', targetBuildingId: 'bld_clinic', label: 'Trực khám Trạm Y Tế' },
        { startHour: 12.5, endHour: 13.8, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Uống trà trưa tại quán' },
        { startHour: 13.8, endHour: 20.0, activity: 'Working', targetBuildingId: 'bld_clinic', label: 'Ca trực chiều Y Tế' },
        { startHour: 20.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_beta', label: 'Về căn hộ' },
      ],
      'ent_clinic',
      'Trời chuyển mưa nhớ giữ ấm để khỏi cảm lạnh nhé bà con.',
      { cit_chu_ba_waste: 72 }
    ),
    makeCitizen(
      'cit_chu_ba_waste',
      'npc_chu_sau',
      'Chú Ba',
      'Tổ trưởng Môi trường Đô thị',
      'bld_house_2',
      'bld_waste_depot',
      130000,
      340000,
      ['Đường phố xanh sạch', 'Cà phê chiều'],
      [
        { startHour: 6.0, endHour: 11.5, activity: 'Working', targetBuildingId: 'bld_waste_depot', label: 'Thu gom rác khu phố' },
        { startHour: 11.5, endHour: 13.0, activity: 'Shopping', targetBuildingId: 'bld_restaurant', label: 'Ăn cơm trưa' },
        { startHour: 13.0, endHour: 16.5, activity: 'Working', targetBuildingId: 'bld_waste_depot', label: 'Kiểm tra vệ sinh phố' },
        { startHour: 16.5, endHour: 18.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Nghỉ giải lao ở quán' },
        { startHour: 18.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_2', label: 'Về nhà nghỉ ngơi' },
      ],
      'ent_waste',
      'Giữ đường phố sạch bong giúp mọi cửa hàng đều được đánh giá cao!',
      { cit_bac_si_tam: 72, cit_co_tu: 75 }
    ),
    makeCitizen(
      'cit_thanh_cityhall',
      'npc_anh_duy',
      'Anh Thành',
      'Cán bộ Tòa Thị Chính',
      'bld_apt_beta',
      'bld_city_hall',
      175000,
      490000,
      ['Phát triển đô thị', 'Tổ chức lễ hội'],
      [
        { startHour: 8.0, endHour: 17.0, activity: 'Working', targetBuildingId: 'bld_city_hall', label: 'Điều phối tại Tòa Thị Chính' },
        { startHour: 17.0, endHour: 19.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Trao đổi với chủ quán' },
        { startHour: 19.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_beta', label: 'Về căn hộ' },
      ],
      'ent_cityhall',
      'Phường đang lên kế hoạch chợ phiên cuối tuần quanh Brew & Dream!',
      { cit_anh_duy: 79 }
    ),
    makeCitizen(
      'cit_huyen_bookstore',
      'npc_minh_khoa',
      'Bạn Huyền',
      'Nhân viên Hiệu Sách Mơ',
      'bld_apt_alpha',
      'bld_bookstore',
      115000,
      290000,
      ['Sách văn học', 'Bạc xỉu chiều'],
      [
        { startHour: 8.5, endHour: 16.0, activity: 'Working', targetBuildingId: 'bld_bookstore', label: 'Sắp xếp sách mới' },
        { startHour: 16.0, endHour: 18.0, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Đọc sách uống bạc xỉu' },
        { startHour: 18.0, endHour: 20.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Đi dạo công viên' },
        { startHour: 20.5, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_apt_alpha', label: 'Về chung cư' },
      ],
      'ent_bookstore',
      'Tuần này Hiệu Sách Mơ vừa nhập nhiều đầu sách về cà phê.',
      { cit_minh_khoa: 84 }
    ),
    makeCitizen(
      'cit_hung_bus',
      'npc_anh_tai',
      'Chú Hùng',
      'Tài xế Tuyến Buýt 01',
      'bld_house_1',
      'bld_bus_stop',
      145000,
      370000,
      ['Đúng giờ tuyến 01', 'Trà đá & Cà phê đen'],
      [
        { startHour: 6.0, endHour: 12.0, activity: 'Working', targetBuildingId: 'bld_bus_stop', label: 'Trực bến xe buýt sáng' },
        { startHour: 12.0, endHour: 13.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Nghỉ trưa tại Brew & Dream' },
        { startHour: 13.5, endHour: 20.0, activity: 'Working', targetBuildingId: 'bld_bus_stop', label: 'Chạy tuyến chiều tối' },
        { startHour: 20.0, endHour: 24.0, activity: 'ReturningHome', targetBuildingId: 'bld_house_1', label: 'Về nhà nghỉ ngơi' },
      ],
      'ent_bus_stop',
      'Chuyến buýt sáng vừa đưa thêm khách tham quan vào phố!',
      { cit_anh_tai: 70 }
    ),
  ];

  return Object.fromEntries(list.map((c) => [c.npcId, c]));
}

function makeVehicles(): VehicleEntity[] {
  return [
    {
      vehicleId: 'veh_bus_01',
      kind: 'bus',
      label: 'Xe Buýt Tuyến 01',
      routeId: 'route_boulevard_bus',
      segmentIndex: 0,
      segmentProgress: 0.12,
      x: -22.2,
      z: -16,
      facingY: 0,
      speed: 4.5,
      maxSpeed: 5.5,
      stoppedReason: 'none',
      colorHex: 0x3b6ea5,
    },
    {
      vehicleId: 'veh_delivery_bakery',
      kind: 'delivery_van',
      label: 'Xe Giao Bánh & Sữa',
      routeId: 'route_avenue_loop',
      segmentIndex: 0,
      segmentProgress: 0.25,
      x: -25,
      z: 13.6,
      facingY: Math.PI / 2,
      speed: 5.2,
      maxSpeed: 6.2,
      stoppedReason: 'none',
      colorHex: 0xd9824b,
    },
    {
      vehicleId: 'veh_car_cream',
      kind: 'car',
      label: 'Xe Con Gia Đình',
      routeId: 'route_avenue_loop',
      segmentIndex: 0,
      segmentProgress: 0.65,
      x: 14,
      z: 13.6,
      facingY: Math.PI / 2,
      speed: 5.8,
      maxSpeed: 7.0,
      stoppedReason: 'none',
      colorHex: 0x6f8564,
    },
    {
      vehicleId: 'veh_car_plum',
      kind: 'car',
      label: 'Taxi Phố Cổ',
      routeId: 'route_avenue_loop',
      segmentIndex: 2,
      segmentProgress: 0.35,
      x: 12,
      z: 9.6,
      facingY: -Math.PI / 2,
      speed: 5.8,
      maxSpeed: 7.2,
      stoppedReason: 'none',
      colorHex: 0x8a57ea,
    },
    {
      vehicleId: 'veh_scooter_shipper',
      kind: 'scooter',
      label: 'Xe Máy Giao Hàng',
      routeId: 'route_boulevard_bus',
      segmentIndex: 2,
      segmentProgress: 0.45,
      x: -17.8,
      z: 8,
      facingY: Math.PI,
      speed: 6.0,
      maxSpeed: 7.5,
      stoppedReason: 'none',
      colorHex: 0x39693b,
    },
  ];
}

export function createInitialCityState(playerCashVND = 12450000): CitySimulationState {
  const buildings: Record<string, BuildingRuntimeState> = {};
  for (const b of CITY_BUILDINGS) {
    buildings[b.buildingId] = {
      buildingId: b.buildingId,
      isOpen: isBuildingOpenAtMinute(b.buildingId, 465),
      currentOccupantIds: [],
      conditionPct: 95,
      lastVisitedMinute: 450,
    };
  }

  const businesses = makeBusinesses();
  if (businesses.biz_brew_dream) {
    businesses.biz_brew_dream.cashVND = playerCashVND;
  }

  const initialTransactions: CityTransaction[] = [
    {
      txId: 'TX-0001',
      day: 1,
      minuteOfDay: 425,
      fromEntityId: 'biz_bakery',
      toEntityId: 'biz_grocery',
      fromName: 'Tiệm Bánh Bơ Pháp',
      toName: 'Tạp Hóa Phố Cổ',
      category: 'wholesale',
      itemName: 'Bột mì & Bơ lạt làm bánh',
      quantity: 3,
      amountVND: 120000,
    },
    {
      txId: 'TX-0002',
      day: 1,
      minuteOfDay: 440,
      fromEntityId: 'cit_chi_hanh',
      toEntityId: 'biz_bakery',
      fromName: 'Chị Hạnh',
      toName: 'Tiệm Bánh Bơ Pháp',
      category: 'retail',
      itemName: 'Bánh sừng bò bơ Pháp',
      quantity: 1,
      amountVND: 22000,
    },
  ];

  const state: CitySimulationState = {
    saveVersion: CITY_SAVE_VERSION,
    clock: {
      day: 1,
      minuteOfDay: 465, // 07:45 AM
      timeScale: 1,
      shift: ShiftType.Morning,
      dayPhase: 'Morning',
    },
    weather: {
      current: 'Sunny',
      forecastNext: 'Cloudy',
      temperatureC: 27,
      rainIntensity01: 0,
      nextChangeMinute: 720,
    },
    services: {
      cleanlinessScore: 90,
      safetyScore: 94,
      cityHappinessScore: 88,
      wasteAccumulation: 18,
      lastWasteDispatchDay: 1,
      busArrivalsToday: 3,
      clinicTreatmentsToday: 1,
    },
    buildings,
    citizens: makeCitizens(),
    businesses,
    vehicles: makeVehicles(),
    transactions: initialTransactions,
    nextTransactionSeq: 3,
    activeEvent: null,
    eventLastTriggeredDay: {},
    playerStamina: 92,
    playerPosition: [0, 7.0],
    playerFacingY: 0,
    activeInteriorId: null,
    exteriorReturnPos: null,
    cameraMode: 'management',
    cameraStyle: 'spring_arm',
    activeOverlayLayers: ['boundaries'],
    qualityProfile: 'pc_high',
    cityTicketsDispatchedToday: 0,
    landPlots: createInitialLandPlots(),
    constructedBuildings: {},
    constructedRoads: {},
    placedDecorations: {},
    buildingLevels: { bld_brew_dream: 1 },
    nextConstructionSeq: 1,
    residences: {},
    jobs: {},
    relationshipRecords: {},
    slotReservations: {},
    activeInteractions: {},
    npcGroups: {},
    regularCustomers: {
      cit_chu_sau: {
        npcId: 'cit_chu_sau',
        visitCount: 5,
        lastVisitTotalMinutes: 430,
        favoriteProducts: ['Cà phê đen phin'],
        spendingHistoryVND: 110000,
        satisfactionHistory: [88, 90, 86],
        knownStaffIds: ['staff_chu_quan'],
        preferredSeatSlotId: 'cafe_seat_1',
        loyaltyTier: 'Regular',
      },
      cit_chi_hanh: {
        npcId: 'cit_chi_hanh',
        visitCount: 3,
        lastVisitTotalMinutes: 440,
        favoriteProducts: ['Cà phê sữa đá Sài Gòn'],
        spendingHistoryVND: 75000,
        satisfactionHistory: [84, 85],
        knownStaffIds: ['staff_chu_quan'],
        preferredSeatSlotId: 'cafe_seat_3',
        loyaltyTier: 'Familiar',
      },
    },
    npcLodMetrics: {
      activeNpcCount: 16,
      abstractNpcCount: 0,
      activeInteractionsCount: 0,
      activeReservationsCount: 0,
      activeGroupsCount: 0,
      lastStepMs: 0,
    },
    followedNpcId: null,
    pendingFocusBuildingId: null,
    pendingFocusNpcId: null,
    interactionWorld: createInitialInteractionWorldState(),
  };

  reconcileResidences(state);
  reconcileJobs(state);
  seedAllInitialRelationships(state);
  return state;
}

/**
 * Closed-loop Economy Transaction (Prevents infinite money & double deductions)
 */
export function recordCityTransaction(
  state: CitySimulationState,
  params: {
    fromType: 'citizen' | 'business' | 'civic';
    fromId: string;
    toType: 'citizen' | 'business' | 'civic';
    toId: string;
    category: CityTransaction['category'];
    itemName: string;
    quantity: number;
    amountVND: number;
  }
): boolean {
  const amt = Math.round(params.amountVND);
  if (amt <= 0) return false;

  let fromName = 'Ngân sách Thành phố';
  let toName = 'Ngân sách Thành phố';

  if (params.fromType === 'citizen') {
    const c = state.citizens[params.fromId];
    if (!c || c.walletVND < amt) return false;
    fromName = c.name;
  } else if (params.fromType === 'business') {
    const b = state.businesses[params.fromId];
    if (!b || b.cashVND < amt) return false;
    fromName = b.name;
  }

  if (params.toType === 'citizen') {
    const c = state.citizens[params.toId];
    if (!c) return false;
    toName = c.name;
  } else if (params.toType === 'business') {
    const b = state.businesses[params.toId];
    if (!b) return false;
    toName = b.name;
  }

  // Apply debit
  if (params.fromType === 'citizen') {
    state.citizens[params.fromId].walletVND -= amt;
  } else if (params.fromType === 'business') {
    const b = state.businesses[params.fromId];
    b.cashVND -= amt;
    b.dailyExpenseVND += amt;
  }

  // Apply credit
  if (params.toType === 'citizen') {
    state.citizens[params.toId].walletVND += amt;
  } else if (params.toType === 'business') {
    const b = state.businesses[params.toId];
    b.cashVND += amt;
    b.dailyRevenueVND += amt;
    if (params.category === 'retail') {
      b.customersServedToday += 1;
    }
  }

  const txId = `TX-${String(state.nextTransactionSeq).padStart(4, '0')}`;
  state.nextTransactionSeq += 1;

  state.transactions.unshift({
    txId,
    day: state.clock.day,
    minuteOfDay: Math.floor(state.clock.minuteOfDay),
    fromEntityId: params.fromId,
    toEntityId: params.toId,
    fromName,
    toName,
    category: params.category,
    itemName: params.itemName,
    quantity: params.quantity,
    amountVND: amt,
  });

  if (state.transactions.length > 80) {
    state.transactions.length = 80;
  }

  return true;
}

function assignCitizenPathToBuilding(
  state: CitySimulationState,
  citizen: CitizenState,
  targetBuildingId: string
) {
  const fromNode = findDynamicNearestRoadNode(state, citizen.x, citizen.z);
  const toNode = getBuildingEntranceNodeId(state, targetBuildingId);
  const path = findDynamicPedestrianPath(state, fromNode, toNode);
  citizen.targetBuildingId = targetBuildingId;
  citizen.waypointIds = path;
  citizen.waypointIndex = 0;
  citizen.currentBuildingId = null;
  citizen.reservedSlotKey = null;
  citizen.stuckSeconds = 0;
  citizen.lastProgressX = citizen.x;
  citizen.lastProgressZ = citizen.z;
  citizen.isOutdoors = true;
}

export interface CityStepCallbacks {
  onBrewOrderArrived?: (citizen: CitizenState) => void;
  onShiftChanged?: (newShift: ShiftType, newDay: number) => void;
  onConstructionCompleted?: (building: ConstructedBuildingRecord) => void;
}

/**
 * Deterministic City Simulation Tick (advances Clock, Weather, Citizens, Vehicles, Economy & Events)
 */
export function stepCitySimulation(
  state: CitySimulationState,
  realDt: number,
  callbacks?: CityStepCallbacks
): void {
  const perfStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const dt = Math.min(realDt, 0.1);
  if (state.clock.timeScale === 0) return;

  // 1 game minute per ~1.15 real seconds at 1x speed
  const gameMinutesDelta = dt * 0.88 * state.clock.timeScale;
  const prevShift = state.clock.shift;
  const prevDay = state.clock.day;

  state.clock.minuteOfDay += gameMinutesDelta;
  if (state.clock.minuteOfDay >= 1440) {
    state.clock.minuteOfDay -= 1440;
    state.clock.day += 1;

    // Daily economy & bakery restock cycle
    state.services.busArrivalsToday = 0;
    state.services.clinicTreatmentsToday = 0;
    state.cityTicketsDispatchedToday = 0;
    state.services.wasteAccumulation = Math.min(100, state.services.wasteAccumulation + 22);

    for (const biz of Object.values(state.businesses)) {
      biz.dailyRevenueVND = 0;
      biz.dailyExpenseVND = 0;
      biz.customersServedToday = 0;
      for (const prod of biz.products) {
        if (biz.ownerType === 'npc') {
          const restockQty = Math.min(prod.maxStock - prod.stock, 12);
          if (restockQty > 0 && biz.cashVND >= restockQty * prod.unitCostVND) {
            prod.stock += restockQty;
            biz.cashVND -= restockQty * prod.unitCostVND;
            biz.dailyExpenseVND += restockQty * prod.unitCostVND;
          }
        }
      }
    }
  }

  state.clock.shift = deriveShiftFromMinute(state.clock.minuteOfDay);
  state.clock.dayPhase = deriveDayPhase(state.clock.minuteOfDay);

  if (state.clock.shift !== prevShift || state.clock.day !== prevDay) {
    callbacks?.onShiftChanged?.(state.clock.shift, state.clock.day);
  }

  // 2. WeatherSystem Update
  const totalGameMinutes = getTotalSimMinutes(state);
  if (totalGameMinutes >= state.weather.nextChangeMinute) {
    state.weather.current = state.weather.forecastNext;
    const roll = (state.clock.day * 37 + Math.floor(state.clock.minuteOfDay)) % 10;
    state.weather.forecastNext = roll < 5 ? 'Sunny' : roll < 8 ? 'Cloudy' : 'Rainy';
    state.weather.temperatureC =
      state.weather.current === 'Sunny' ? 30 : state.weather.current === 'Cloudy' ? 25 : 21;
    state.weather.nextChangeMinute = totalGameMinutes + 260;
  }
  const targetRain = state.weather.current === 'Rainy' ? 1 : 0;
  state.weather.rainIntensity01 += (targetRain - state.weather.rainIntensity01) * Math.min(1, dt * 1.5);

  // 3. Active City Event Timer
  if (state.activeEvent) {
    state.activeEvent.remainingMinutes -= gameMinutesDelta;
    if (state.activeEvent.remainingMinutes <= 0) {
      state.activeEvent = null;
    }
  }

  // 3b. Step Active Construction Timers
  stepConstructionTimers(state, dt, callbacks?.onConstructionCompleted);

  // 4. Update Building Open/Closed State & Clear occupant list cleanly
  for (const b of CITY_BUILDINGS) {
    const rt = state.buildings[b.buildingId];
    if (rt) {
      rt.isOpen = isBuildingOpenAtMinute(b.buildingId, state.clock.minuteOfDay);
      rt.currentOccupantIds = [];
    }
  }
  for (const cb of Object.values(state.constructedBuildings)) {
    const rt = state.buildings[cb.buildingId];
    if (rt) {
      rt.isOpen = isAnyBuildingOpenAtMinute(state, cb.buildingId, state.clock.minuteOfDay);
      rt.currentOccupantIds = [];
    }
  }

  // 5. Update City Services metrics
  state.services.wasteAccumulation = Math.min(
    100,
    state.services.wasteAccumulation + gameMinutesDelta * 0.015
  );
  state.services.cleanlinessScore = Math.max(
    25,
    Math.round(100 - state.services.wasteAccumulation * 0.65)
  );
  const avgHealth =
    Object.values(state.citizens).reduce((s, c) => s + c.needs.health, 0) /
    Math.max(1, Object.keys(state.citizens).length);
  state.services.cityHappinessScore = Math.round(
    state.services.cleanlinessScore * 0.35 +
      avgHealth * 0.35 +
      (state.activeEvent ? 10 : 0) +
      (state.weather.current === 'Sunny' ? 22 : 14)
  );

  // 6. Update Citizens (Two-Tier LOD, Needs, Hybrid Utility AI, Idempotent Payday, Path & Recovery)
  const pedestriansOnCrosswalk: { x: number; z: number }[] = [];
  const isOpenCheck = (bId: string, min: number) => isAnyBuildingOpenAtMinute(state, bId, min);
  const combinedNodes = getCombinedPedestrianNodes(state);
  let activeNpcCount = 0;
  let abstractNpcCount = 0;

  for (const citizen of Object.values(state.citizens)) {
    const elapsedSinceEval = totalGameMinutes - (citizen.lastEvalTotalMinutes ?? totalGameMinutes);
    if (elapsedSinceEval > 8) {
      simulateAbstractCitizenElapsed(state, citizen, elapsedSinceEval, isOpenCheck);
    }

    // 9-Need continuous decay
    citizen.needs.hunger = Math.max(5, citizen.needs.hunger - gameMinutesDelta * NEED_RULES.hunger.decayPerSimMinute);
    citizen.needs.caffeine = Math.max(5, citizen.needs.caffeine - gameMinutesDelta * NEED_RULES.caffeine.decayPerSimMinute);
    citizen.needs.energy = Math.max(8, citizen.needs.energy - gameMinutesDelta * NEED_RULES.energy.decayPerSimMinute);
    citizen.needs.social = Math.max(10, citizen.needs.social - gameMinutesDelta * NEED_RULES.social.decayPerSimMinute);
    citizen.needs.hygiene = Math.max(10, citizen.needs.hygiene - gameMinutesDelta * NEED_RULES.hygiene.decayPerSimMinute);
    citizen.needs.comfort = Math.max(10, citizen.needs.comfort - gameMinutesDelta * NEED_RULES.comfort.decayPerSimMinute);
    citizen.needs.entertainment = Math.max(10, citizen.needs.entertainment - gameMinutesDelta * NEED_RULES.entertainment.decayPerSimMinute);
    citizen.needs.financialSecurity = Math.max(
      10,
      Math.min(100, Math.round((citizen.walletVND / 600000) * 100))
    );
    if (state.weather.current === 'Rainy' && citizen.isOutdoors) {
      citizen.needs.health = Math.max(20, citizen.needs.health - gameMinutesDelta * 0.025);
    } else {
      citizen.needs.health = Math.min(100, citizen.needs.health + gameMinutesDelta * 0.01);
    }

    // Idempotent Payday once per shift when working at job building
    if (citizen.currentActivity === 'Working') {
      processIdempotentPayroll(state, citizen, recordCityTransaction);
    }

    // Evaluate destination via Hybrid Utility AI + Hysteresis (skip switching mid-conversation unless emergency)
    if (!citizen.activeInteractionId) {
      const nextGoal = evaluateCitizenDecision(citizen, state, isOpenCheck);
      if (nextGoal.buildingId !== citizen.targetBuildingId) {
        releaseCitizenSlots(state, citizen.npcId);
        citizen.currentActivity = nextGoal.activity;
        citizen.fsmState = nextGoal.fsmState;
        citizen.lastThought = nextGoal.thought;
        assignCitizenPathToBuilding(state, citizen, nextGoal.buildingId);
      }
    }

    const isMoving = citizen.waypointIndex < citizen.waypointIds.length && !citizen.activeInteractionId;
    const isHighDetail =
      citizen.isOutdoors ||
      citizen.currentBuildingId === 'bld_brew_dream' ||
      citizen.currentBuildingId === 'bld_park_plaza' ||
      state.followedNpcId === citizen.npcId;

    if (isHighDetail) activeNpcCount += 1;
    else abstractNpcCount += 1;

    if (isMoving) {
      const wpId = citizen.waypointIds[citizen.waypointIndex];
      const wp = combinedNodes[wpId];
      if (!wp) {
        citizen.fsmState = 'RecoveringFromNavFailure';
        citizen.navRecoveryCount += 1;
        assignCitizenPathToBuilding(state, citizen, citizen.targetBuildingId);
      } else {
        const dx = wp.x - citizen.x;
        const dz = wp.z - citizen.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.25) {
          citizen.x = wp.x;
          citizen.z = wp.z;
          citizen.waypointIndex += 1;

          // Arrived at building threshold!
          if (citizen.waypointIndex >= citizen.waypointIds.length) {
            citizen.currentBuildingId = citizen.targetBuildingId;
            citizen.stuckSeconds = 0;
            const dynRec = state.constructedBuildings[citizen.targetBuildingId];
            citizen.isOutdoors =
              citizen.targetBuildingId === 'bld_park_plaza' || dynRec?.category === 'Recreation';

            // Reserve exclusive seat / interaction slot if supported
            const regularProf = state.regularCustomers[citizen.npcId];
            const slot = reserveInteractionSlot(
              state,
              citizen.targetBuildingId,
              citizen.npcId,
              40,
              regularProf?.preferredSeatSlotId
            );
            if (slot) {
              citizen.x = slot.x;
              citizen.z = slot.z;
              citizen.facingY = slot.facingY;
              citizen.reservedSlotKey = slot.slotId;
            } else {
              citizen.reservedSlotKey = null;
            }

            handleCitizenBuildingArrival(citizen, state, callbacks);
          }
        } else {
          const step = Math.min(dist, citizen.walkSpeed * dt);
          citizen.x += (dx / dist) * step;
          citizen.z += (dz / dist) * step;
          citizen.facingY = Math.atan2(dx, dz);
          citizen.isOutdoors = true;
          citizen.currentBuildingId = null;

          // Navigation Recovery: detect stalled pathing and reroute cleanly
          const moved = Math.hypot(
            citizen.x - (citizen.lastProgressX ?? citizen.x),
            citizen.z - (citizen.lastProgressZ ?? citizen.z)
          );
          if (moved > 0.01) {
            citizen.lastProgressX = citizen.x;
            citizen.lastProgressZ = citizen.z;
            citizen.stuckSeconds = 0;
          } else {
            citizen.stuckSeconds = (citizen.stuckSeconds ?? 0) + dt;
            if (citizen.stuckSeconds > 3.5) {
              citizen.fsmState = 'RecoveringFromNavFailure';
              citizen.navRecoveryCount += 1;
              const safeNode = combinedNodes[findDynamicNearestRoadNode(state, citizen.x, citizen.z)];
              if (safeNode) {
                citizen.x = safeNode.x;
                citizen.z = safeNode.z;
              }
              assignCitizenPathToBuilding(state, citizen, citizen.targetBuildingId);
            }
          }

          // Register if crossing street
          if (citizen.z > 6.8 && citizen.z < 16.4) {
            pedestriansOnCrosswalk.push({ x: citizen.x, z: citizen.z });
          }
        }
      }
    } else if (citizen.currentBuildingId) {
      const rt = state.buildings[citizen.currentBuildingId];
      if (rt && !rt.currentOccupantIds.includes(citizen.npcId)) {
        rt.currentOccupantIds.push(citizen.npcId);
      }
      if (
        citizen.currentActivity === 'AtHome' ||
        citizen.currentActivity === 'ReturningHome' ||
        citizen.currentActivity === 'Sleeping'
      ) {
        const homeComfort = state.residences[citizen.homeBuildingId]?.comfortScore ?? 80;
        const rate = citizen.currentActivity === 'Sleeping' ? 0.68 : 0.45;
        citizen.needs.energy = Math.min(100, citizen.needs.energy + gameMinutesDelta * rate * (homeComfort / 80));
        citizen.needs.hygiene = Math.min(100, citizen.needs.hygiene + gameMinutesDelta * 0.45);
        citizen.needs.comfort = Math.min(100, citizen.needs.comfort + gameMinutesDelta * 0.35);
      } else if (citizen.currentActivity === 'RelaxingInPark') {
        citizen.needs.social = Math.min(100, citizen.needs.social + gameMinutesDelta * 0.4);
        citizen.needs.energy = Math.min(100, citizen.needs.energy + gameMinutesDelta * 0.2);
        citizen.needs.entertainment = Math.min(100, citizen.needs.entertainment + gameMinutesDelta * 0.45);
      } else if (citizen.currentActivity === 'ClinicVisit') {
        citizen.needs.health = Math.min(100, citizen.needs.health + gameMinutesDelta * 1.2);
      } else if (citizen.currentActivity === 'VisitingCafe') {
        citizen.needs.comfort = Math.min(100, citizen.needs.comfort + gameMinutesDelta * 0.3);
      }
    }

    citizen.currentDistrictId = getDistrictForPoint(citizen.x, citizen.z);
    citizen.umbrellaOpen = state.weather.current === 'Rainy' && citizen.isOutdoors;
    const derived = deriveFsmAndAnimationState(citizen, isMoving);
    if (citizen.fsmState !== 'RecoveringFromNavFailure') {
      citizen.fsmState = derived.fsmState;
    }
    citizen.animationState = derived.animationState;
    citizen.lastEvalTotalMinutes = totalGameMinutes;
  }

  // 6b. Step 10-stage NPC-to-NPC Social Interactions & Groups
  stepSocialInteractions(state);
  stepNpcGroups(state);

  // 7. Update Pooled Vehicles along Road Lanes with Crosswalk & Traffic Separation
  for (const veh of state.vehicles) {
    const route = CITY_VEHICLE_ROUTES.find((r) => r.id === veh.routeId);
    if (!route || route.points.length < 2) continue;

    const p0 = route.points[veh.segmentIndex % route.points.length];
    const p1 = route.points[(veh.segmentIndex + 1) % route.points.length];
    const segDx = p1[0] - p0[0];
    const segDz = p1[1] - p0[1];
    const segLen = Math.max(0.1, Math.hypot(segDx, segDz));
    const dirX = segDx / segLen;
    const dirZ = segDz / segLen;

    let mustStop: VehicleEntity['stoppedReason'] = 'none';

    for (const cw of CROSSWALK_ZONES) {
      const lookX = veh.x + dirX * 4.2;
      const lookZ = veh.z + dirZ * 4.2;
      if (Math.abs(lookX - cw.x) <= cw.halfW && Math.abs(lookZ - cw.z) <= cw.halfD) {
        const pedCrossing = pedestriansOnCrosswalk.some(
          (p) => Math.abs(p.x - cw.x) <= cw.halfW + 1.5 && Math.abs(p.z - cw.z) <= cw.halfD + 1.0
        );
        if (pedCrossing) {
          mustStop = 'crosswalk';
          break;
        }
      }
    }

    if (mustStop === 'none') {
      for (const other of state.vehicles) {
        if (other.vehicleId === veh.vehicleId) continue;
        const odx = other.x - veh.x;
        const odz = other.z - veh.z;
        const forwardDist = odx * dirX + odz * dirZ;
        const lateralDist = Math.abs(-odx * dirZ + odz * dirX);
        if (forwardDist > 0 && forwardDist < 6.8 && lateralDist < 2.2) {
          mustStop = 'traffic';
          break;
        }
      }
    }

    veh.stoppedReason = mustStop;
    const targetSpeed = mustStop === 'none' ? veh.maxSpeed : 0;
    veh.speed += (targetSpeed - veh.speed) * Math.min(1, dt * 4.5);

    if (veh.speed > 0.05) {
      veh.segmentProgress += (veh.speed * dt) / segLen;
      if (veh.segmentProgress >= 1) {
        veh.segmentProgress -= 1;
        veh.segmentIndex = (veh.segmentIndex + 1) % route.points.length;
      }
    }

    const cur0 = route.points[veh.segmentIndex % route.points.length];
    const cur1 = route.points[(veh.segmentIndex + 1) % route.points.length];
    veh.x = cur0[0] + (cur1[0] - cur0[0]) * veh.segmentProgress;
    veh.z = cur0[1] + (cur1[1] - cur0[1]) * veh.segmentProgress;
    veh.facingY = Math.atan2(cur1[0] - cur0[0], cur1[1] - cur0[1]);
  }

  const perfEnd = typeof performance !== 'undefined' ? performance.now() : Date.now();
  state.npcLodMetrics = {
    activeNpcCount,
    abstractNpcCount,
    activeInteractionsCount: Object.keys(state.activeInteractions).length,
    activeReservationsCount: Object.keys(state.slotReservations).length,
    activeGroupsCount: Object.keys(state.npcGroups).length,
    lastStepMs: Number((perfEnd - perfStart).toFixed(2)),
  };
}

function handleCitizenBuildingArrival(
  citizen: CitizenState,
  state: CitySimulationState,
  callbacks?: CityStepCallbacks
) {
  const bId = citizen.targetBuildingId;
  const bDef = BUILDING_BY_ID[bId];
  const dynRec = state.constructedBuildings[bId];
  const businessId = bDef?.businessId ?? dynRec?.businessId;
  if (!bDef && !dynRec) return;

  if (bId === 'bld_brew_dream') {
    citizen.needs.caffeine = Math.min(100, citizen.needs.caffeine + 35);
    citizen.needs.social = Math.min(100, citizen.needs.social + 15);
    citizen.needs.comfort = Math.min(100, citizen.needs.comfort + 14);
    const totalNow = getTotalSimMinutes(state);
    const prevCafe = citizen.lastCafeOrderMinute < 0 ? -999 : citizen.lastCafeOrderMinute;
    if (
      totalNow - prevCafe >= 90 &&
      state.cityTicketsDispatchedToday < 22
    ) {
      citizen.lastCafeOrderMinute = Math.floor(totalNow);
      state.cityTicketsDispatchedToday += 1;
      recordBrewDreamVisit(state, citizen.npcId, citizen.preferences[0] ?? 'Cà phê sữa đá Sài Gòn', 0);
      callbacks?.onBrewOrderArrived?.(citizen);
    }
    return;
  }

  if (businessId && state.businesses[businessId]) {
    const biz = state.businesses[businessId];
    const available = biz.products.find((p) => p.stock > 0 && citizen.walletVND >= p.retailPriceVND);
    if (available) {
      const ok = recordCityTransaction(state, {
        fromType: 'citizen',
        fromId: citizen.npcId,
        toType: 'business',
        toId: biz.businessId,
        category: 'retail',
        itemName: available.name,
        quantity: 1,
        amountVND: available.retailPriceVND,
      });
      if (ok) {
        available.stock = Math.max(0, available.stock - 1);
        citizen.needs.hunger = Math.min(100, citizen.needs.hunger + 28);
        citizen.needs.social = Math.min(100, citizen.needs.social + 10);
        citizen.needs.entertainment = Math.min(100, citizen.needs.entertainment + 10);
        addCitizenMemory(
          citizen,
          state,
          'shopping',
          `Mua ${available.name} tại ${biz.name} (${available.retailPriceVND.toLocaleString('vi-VN')} đ).`,
          'positive',
          biz.businessId
        );
      }
    } else {
      citizen.lastThought = `${biz.name} hết món phù hợp hoặc ví chưa đủ tiền.`;
    }

    // Inter-business supply: Bakery auto-bakes when stock drops using Grocery stock
    if (biz.businessId === 'biz_bakery') {
      const croissant = biz.products.find((p) => p.itemId === 'bk_croissant');
      const grocery = state.businesses.biz_grocery;
      const flour = grocery?.products.find((p) => p.itemId === 'gr_flour_butter');
      if (croissant && croissant.stock < 12 && flour && flour.stock >= 2) {
        const wholesaleTotal = (flour.wholesalePriceVND ?? 40000) * 2;
        if (
          recordCityTransaction(state, {
            fromType: 'business',
            fromId: 'biz_bakery',
            toType: 'business',
            toId: 'biz_grocery',
            category: 'wholesale',
            itemName: 'Bột mì & Bơ lạt (nhập lò bánh)',
            quantity: 2,
            amountVND: wholesaleTotal,
          })
        ) {
          flour.stock -= 2;
          croissant.stock = Math.min(croissant.maxStock, croissant.stock + 12);
        }
      }
    }
  } else if (bId === 'bld_clinic') {
    citizen.needs.health = 100;
    state.services.clinicTreatmentsToday += 1;
  } else if (bId === 'bld_bus_stop') {
    state.services.busArrivalsToday += 1;
  }
}

/**
 * Player Interacts with Commercial Store or Wholesale Supplier -> Returns updated cash delta
 */
export function purchaseFromCityBusiness(
  state: CitySimulationState,
  businessId: string,
  itemId: string,
  quantity: number,
  isWholesaleForBrew: boolean,
  playerCashVND: number
): { ok: boolean; message: string; costVND: number; linkedIngredientId?: string; unitsAdded?: number } {
  const biz = state.businesses[businessId];
  if (!biz) return { ok: false, message: 'Không tìm thấy cửa hàng.', costVND: 0 };
  const prod = biz.products.find((p) => p.itemId === itemId);
  if (!prod || prod.stock < quantity) {
    return { ok: false, message: 'Tồn kho tại cửa hàng không đủ.', costVND: 0 };
  }

  const unitPrice = isWholesaleForBrew
    ? prod.wholesalePriceVND ?? prod.retailPriceVND
    : prod.retailPriceVND;
  const totalCost = unitPrice * quantity;
  if (playerCashVND < totalCost) {
    return { ok: false, message: 'Quỹ tiền mặt của bạn không đủ.', costVND: 0 };
  }

  // Sync Brew & Dream business cash with player cash before recording double-entry transfer
  state.businesses.biz_brew_dream.cashVND = playerCashVND;
  const ok = recordCityTransaction(state, {
    fromType: 'business',
    fromId: 'biz_brew_dream',
    toType: 'business',
    toId: biz.businessId,
    category: isWholesaleForBrew ? 'wholesale' : 'retail',
    itemName: `${prod.name} (${isWholesaleForBrew ? 'Nhập sỉ' : 'Mua lẻ'})`,
    quantity,
    amountVND: totalCost,
  });

  if (!ok) return { ok: false, message: 'Giao dịch bị từ chối.', costVND: 0 };
  prod.stock -= quantity;

  // Map bundle quantities into Brew & Dream ingredient units
  let unitsAdded = quantity;
  if (prod.linkedBrewIngredientId === 'ing_robusta') unitsAdded = quantity * 500;
  else if (prod.linkedBrewIngredientId === 'ing_fresh_milk') unitsAdded = quantity * 500;
  else if (prod.linkedBrewIngredientId === 'ing_condensed_milk') unitsAdded = quantity * 500;
  else if (prod.linkedBrewIngredientId === 'ing_peach_tea') unitsAdded = quantity * 500;
  else if (prod.linkedBrewIngredientId === 'ing_ice') unitsAdded = quantity * 1000;
  else if (prod.linkedBrewIngredientId === 'ing_croissant') unitsAdded = quantity;

  return {
    ok: true,
    message: `Đã thanh toán ${totalCost.toLocaleString('vi-VN')} đ cho ${biz.name}.`,
    costVND: totalCost,
    linkedIngredientId: prod.linkedBrewIngredientId,
    unitsAdded,
  };
}

/**
 * Trigger a City Event from City Hall / Event UI
 */
export function launchCityEvent(
  state: CitySimulationState,
  eventId: string,
  playerCashVND: number
): { ok: boolean; message: string; costVND: number; reputationBoost: number } {
  if (state.activeEvent) {
    return {
      ok: false,
      message: 'Đang có sự kiện thành phố diễn ra, hãy đợi sự kiện hiện tại kết thúc.',
      costVND: 0,
      reputationBoost: 0,
    };
  }
  const def = CITY_EVENTS.find((e) => e.eventId === eventId);
  if (!def) return { ok: false, message: 'Không tìm thấy sự kiện.', costVND: 0, reputationBoost: 0 };

  const lastDay = state.eventLastTriggeredDay[eventId];
  if (lastDay !== undefined && state.clock.day - lastDay < def.cooldownDays) {
    return {
      ok: false,
      message: `Sự kiện đang hồi chiêu (cần chờ ${def.cooldownDays} ngày).`,
      costVND: 0,
      reputationBoost: 0,
    };
  }
  if (playerCashVND < def.launchCostVND) {
    return { ok: false, message: 'Không đủ kinh phí tài trợ sự kiện.', costVND: 0, reputationBoost: 0 };
  }

  state.businesses.biz_brew_dream.cashVND = playerCashVND;
  recordCityTransaction(state, {
    fromType: 'business',
    fromId: 'biz_brew_dream',
    toType: 'civic',
    toId: 'city_treasury',
    category: 'event',
    itemName: `Tài trợ ${def.title}`,
    quantity: 1,
    amountVND: def.launchCostVND,
  });

  state.activeEvent = {
    eventId: def.eventId,
    startedDay: state.clock.day,
    startedMinute: Math.floor(state.clock.minuteOfDay),
    remainingMinutes: def.durationMinutes,
  };
  state.eventLastTriggeredDay[eventId] = state.clock.day;

  return {
    ok: true,
    message: `Đã khai mạc ${def.title}! Lưu lượng khách quanh phố tăng rõ rệt.`,
    costVND: def.launchCostVND,
    reputationBoost: def.reputationReward,
  };
}

/**
 * Versioned Save & Persistence (CitySaveSystem)
 */
export interface FullGameSaveEnvelope {
  schemaVersion: number;
  savedAtIso: string;
  cityState: CitySimulationState;
  shopSnapshot?: {
    cashVND: number;
    reputationScore: number;
    currentDay: number;
    currentShift: ShiftType;
    ingredientsRemaining: Record<string, number>;
    purchasedUpgradeIds: string[];
  };
}

export function migrateSavePayload(raw: unknown): FullGameSaveEnvelope | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<FullGameSaveEnvelope>;
  if (!obj.cityState || typeof obj.cityState !== 'object') return null;

  const base = createInitialCityState(obj.shopSnapshot?.cashVND ?? 12450000);
  const incoming = obj.cityState as Partial<CitySimulationState>;

  // Hydrate all citizens cleanly across v1/v2/v3 -> v4 schema
  const mergedCitizens: Record<string, CitizenState> = {};
  const rawCitizens = { ...base.citizens, ...(incoming.citizens ?? {}) };
  for (const [npcId, rawCit] of Object.entries(rawCitizens)) {
    const def = base.citizens[npcId];
    const occupationKey: OccupationArchetypeId =
      rawCit.occupationKey ?? def?.occupationKey ?? 'OfficeWorker';
    const ageCategory: AgeCategory = rawCit.ageCategory ?? def?.ageCategory ?? 'Adult';
    const split = splitVietnameseName(rawCit.name ?? def?.name ?? 'Cư dân');
    const archDef = CITIZEN_ARCHETYPES[occupationKey];

    mergedCitizens[npcId] = {
      ...(def ?? {}),
      ...rawCit,
      npcId,
      occupationKey,
      firstName: rawCit.firstName ?? def?.firstName ?? split.firstName,
      lastName: rawCit.lastName ?? def?.lastName ?? split.lastName,
      ageCategory,
      characterProfile: rawCit.characterProfile ?? def?.characterProfile ?? archDef.label,
      personality: { ...(def?.personality ?? archDef.defaultPersonality), ...(rawCit.personality ?? {}) },
      needs: {
        ...createInitialCitizenNeeds(occupationKey, rawCit.walletVND ?? 300000),
        ...(rawCit.needs ?? {}),
      },
      fsmState: rawCit.fsmState ?? 'Idle',
      animationState: rawCit.animationState ?? 'idle',
      currentDistrictId:
        rawCit.currentDistrictId ?? getDistrictForPoint(rawCit.x ?? 0, rawCit.z ?? 6),
      paidShiftKeys: Array.isArray(rawCit.paidShiftKeys)
        ? rawCit.paidShiftKeys
        : rawCit.lastPaidShift
        ? [`D${rawCit.lastPaydayDay ?? 1}_${rawCit.lastPaidShift}`]
        : [],
      decisionCooldownUntilMinute: rawCit.decisionCooldownUntilMinute ?? -999,
      lastDecisionScore: rawCit.lastDecisionScore ?? 50,
      activeInterruption: rawCit.activeInterruption ?? null,
      activeInteractionId: rawCit.activeInteractionId ?? null,
      interactionPartnerId: rawCit.interactionPartnerId ?? null,
      groupId: rawCit.groupId ?? null,
      importantMemories: Array.isArray(rawCit.importantMemories)
        ? rawCit.importantMemories
        : def?.importantMemories ?? [],
      visualProfile:
        rawCit.visualProfile ??
        buildCitizenVisualProfile(npcId, rawCit.archetypeId ?? 'npc_chi_hanh', ageCategory, occupationKey),
      navRecoveryCount: rawCit.navRecoveryCount ?? 0,
      lastEvalTotalMinutes:
        rawCit.lastEvalTotalMinutes ??
        ((incoming.clock?.day ?? 1) - 1) * 1440 + (incoming.clock?.minuteOfDay ?? 465),
    };
  }

  const mergedCity: CitySimulationState = {
    ...base,
    ...incoming,
    saveVersion: CITY_SAVE_VERSION,
    clock: { ...base.clock, ...(incoming.clock ?? {}) },
    weather: { ...base.weather, ...(incoming.weather ?? {}) },
    services: { ...base.services, ...(incoming.services ?? {}) },
    buildings: { ...base.buildings, ...(incoming.buildings ?? {}) },
    citizens: mergedCitizens,
    businesses: { ...base.businesses, ...(incoming.businesses ?? {}) },
    vehicles: Array.isArray(incoming.vehicles) && incoming.vehicles.length > 0 ? incoming.vehicles : base.vehicles,
    transactions: Array.isArray(incoming.transactions) ? incoming.transactions : base.transactions,
    activeInteriorId: incoming.activeInteriorId ?? null,
    exteriorReturnPos: Array.isArray(incoming.exteriorReturnPos) ? incoming.exteriorReturnPos : null,
    cameraMode: incoming.cameraMode ?? 'management',
    cameraStyle: incoming.cameraStyle ?? 'spring_arm',
    activeOverlayLayers: Array.isArray(incoming.activeOverlayLayers)
      ? incoming.activeOverlayLayers
      : ['boundaries'],
    qualityProfile: incoming.qualityProfile ?? 'pc_high',
    landPlots: { ...base.landPlots, ...(incoming.landPlots ?? {}) },
    constructedBuildings: { ...(incoming.constructedBuildings ?? {}) },
    constructedRoads: { ...(incoming.constructedRoads ?? {}) },
    placedDecorations: { ...(incoming.placedDecorations ?? {}) },
    buildingLevels: { ...base.buildingLevels, ...(incoming.buildingLevels ?? {}) },
    nextConstructionSeq: incoming.nextConstructionSeq ?? 1,
    residences: { ...base.residences, ...(incoming.residences ?? {}) },
    jobs: { ...base.jobs, ...(incoming.jobs ?? {}) },
    relationshipRecords: { ...base.relationshipRecords, ...(incoming.relationshipRecords ?? {}) },
    slotReservations: { ...(incoming.slotReservations ?? {}) },
    activeInteractions: { ...(incoming.activeInteractions ?? {}) },
    npcGroups: { ...(incoming.npcGroups ?? {}) },
    regularCustomers: { ...base.regularCustomers, ...(incoming.regularCustomers ?? {}) },
    npcLodMetrics: incoming.npcLodMetrics ?? base.npcLodMetrics,
    followedNpcId: incoming.followedNpcId ?? null,
    pendingFocusBuildingId: null,
    pendingFocusNpcId: null,
    interactionWorld: sanitizeInteractionWorldOnLoad(incoming.interactionWorld),
  };

  recomputePlotRoadAccess(mergedCity);
  reconcileResidences(mergedCity);
  reconcileJobs(mergedCity);
  seedAllInitialRelationships(mergedCity);

  return {
    schemaVersion: CITY_SAVE_VERSION,
    savedAtIso: obj.savedAtIso ?? new Date().toISOString(),
    cityState: mergedCity,
    shopSnapshot: obj.shopSnapshot,
  };
}

export function saveGameToLocalStorage(envelope: FullGameSaveEnvelope): boolean {
  try {
    localStorage.setItem(CITY_SAVE_STORAGE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromLocalStorage(): FullGameSaveEnvelope | null {
  try {
    const raw = localStorage.getItem(CITY_SAVE_STORAGE_KEY);
    if (!raw) return null;
    return migrateSavePayload(JSON.parse(raw));
  } catch {
    return null;
  }
}
