import {
  AgeCategory,
  CitizenArchetypeDef,
  CitizenNeeds,
  CitizenPersonality,
  CitizenScheduleBlock,
  CitizenVisualProfile,
  NeedKey,
  NeedRuleConfig,
  OccupationArchetypeId,
} from './types';

export const NEED_RULES: Record<NeedKey, NeedRuleConfig> = {
  hunger: {
    key: 'hunger',
    label: 'No bụng (Hunger)',
    max: 100,
    decayPerSimMinute: 0.045,
    recoveryPerSimMinute: 0.85,
    criticalThreshold: 32,
    priorityWeight: 1.35,
    satisfyingStates: ['Eating', 'Shopping'],
  },
  energy: {
    key: 'energy',
    label: 'Năng lượng (Energy)',
    max: 100,
    decayPerSimMinute: 0.042,
    recoveryPerSimMinute: 0.65,
    criticalThreshold: 26,
    priorityWeight: 1.4,
    satisfyingStates: ['Sleeping', 'Sitting', 'Relaxing', 'Drinking'],
  },
  social: {
    key: 'social',
    label: 'Giao tiếp (Social)',
    max: 100,
    decayPerSimMinute: 0.032,
    recoveryPerSimMinute: 0.75,
    criticalThreshold: 34,
    priorityWeight: 0.95,
    satisfyingStates: ['Talking', 'Playing', 'Drinking'],
  },
  hygiene: {
    key: 'hygiene',
    label: 'Vệ sinh (Hygiene)',
    max: 100,
    decayPerSimMinute: 0.022,
    recoveryPerSimMinute: 0.95,
    criticalThreshold: 30,
    priorityWeight: 0.8,
    satisfyingStates: ['ReturningHome', 'Sleeping'],
  },
  comfort: {
    key: 'comfort',
    label: 'Thoải mái (Comfort)',
    max: 100,
    decayPerSimMinute: 0.026,
    recoveryPerSimMinute: 0.6,
    criticalThreshold: 30,
    priorityWeight: 0.85,
    satisfyingStates: ['Sitting', 'Relaxing', 'Sleeping', 'Drinking'],
  },
  entertainment: {
    key: 'entertainment',
    label: 'Giải trí (Entertainment)',
    max: 100,
    decayPerSimMinute: 0.03,
    recoveryPerSimMinute: 0.7,
    criticalThreshold: 32,
    priorityWeight: 0.8,
    satisfyingStates: ['Playing', 'Relaxing', 'Talking', 'Drinking'],
  },
  financialSecurity: {
    key: 'financialSecurity',
    label: 'An toàn tài chính',
    max: 100,
    decayPerSimMinute: 0.008,
    recoveryPerSimMinute: 0.5,
    criticalThreshold: 28,
    priorityWeight: 1.15,
    satisfyingStates: ['Working'],
  },
  caffeine: {
    key: 'caffeine',
    label: 'Caffeine',
    max: 100,
    decayPerSimMinute: 0.055,
    recoveryPerSimMinute: 1.1,
    criticalThreshold: 35,
    priorityWeight: 1.0,
    satisfyingStates: ['Drinking'],
  },
  health: {
    key: 'health',
    label: 'Sức khỏe (Health)',
    max: 100,
    decayPerSimMinute: 0.006,
    recoveryPerSimMinute: 1.25,
    criticalThreshold: 45,
    priorityWeight: 1.65,
    satisfyingStates: ['Sleeping', 'Relaxing'],
  },
};

export const CITIZEN_ARCHETYPES: Record<OccupationArchetypeId, CitizenArchetypeDef> = {
  Student: {
    archetypeKey: 'Student',
    label: 'Sinh viên & Học viên',
    ageCategory: 'YoungAdult',
    incomeRangeVND: [75000, 120000],
    workHours: [8.5, 16.5],
    preferredActivities: ['VisitingCafe', 'Shopping', 'RelaxingInPark'],
    socialTendency: 0.78,
    defaultPersonality: {
      sociability: 0.74,
      diligence: 0.64,
      frugality: 0.65,
      curiosity: 0.88,
      punctuality: 0.55,
      coffeeAffinity: 0.85,
    },
    baselineNeeds: { energy: 80, hunger: 75, caffeine: 60, entertainment: 68, financialSecurity: 58 },
    defaultPreferences: ['Bạc xỉu', 'Wifi mạnh', 'Hiệu sách', 'Trà đào cam sả'],
    visualBaseSpecId: 'npc_minh_khoa',
  },
  OfficeWorker: {
    archetypeKey: 'OfficeWorker',
    label: 'Nhân viên Văn phòng',
    ageCategory: 'Adult',
    incomeRangeVND: [165000, 230000],
    workHours: [8.0, 17.5],
    preferredActivities: ['Working', 'VisitingCafe', 'Shopping'],
    socialTendency: 0.62,
    defaultPersonality: {
      sociability: 0.6,
      diligence: 0.86,
      frugality: 0.48,
      curiosity: 0.58,
      punctuality: 0.9,
      coffeeAffinity: 0.88,
    },
    baselineNeeds: { energy: 82, caffeine: 58, comfort: 74, financialSecurity: 82 },
    defaultPreferences: ['Cà phê sữa đá', 'Đi làm đúng giờ', 'Cơm trưa văn phòng'],
    visualBaseSpecId: 'npc_chi_hanh',
  },
  ShopOwner: {
    archetypeKey: 'ShopOwner',
    label: 'Chủ cửa hàng phố',
    ageCategory: 'Adult',
    incomeRangeVND: [130000, 190000],
    workHours: [6.5, 18.5],
    preferredActivities: ['Working', 'Shopping', 'VisitingCafe'],
    socialTendency: 0.72,
    defaultPersonality: {
      sociability: 0.76,
      diligence: 0.88,
      frugality: 0.72,
      curiosity: 0.55,
      punctuality: 0.82,
      coffeeAffinity: 0.65,
    },
    baselineNeeds: { energy: 78, social: 82, financialSecurity: 80 },
    defaultPreferences: ['Giao thương nguồn hàng', 'Khách quen thân thiết', 'Cà phê trứng'],
    visualBaseSpecId: 'npc_co_tu',
  },
  Barista: {
    archetypeKey: 'Barista',
    label: 'Chuyên gia Pha chế / Barista',
    ageCategory: 'YoungAdult',
    incomeRangeVND: [135000, 210000],
    workHours: [7.0, 16.5],
    preferredActivities: ['VisitingCafe', 'Working', 'RelaxingInPark'],
    socialTendency: 0.75,
    defaultPersonality: {
      sociability: 0.78,
      diligence: 0.82,
      frugality: 0.52,
      curiosity: 0.84,
      punctuality: 0.8,
      coffeeAffinity: 0.96,
    },
    baselineNeeds: { caffeine: 74, energy: 84, entertainment: 76 },
    defaultPreferences: ['Cà phê trứng', 'Độ chuẩn chiết xuất', 'Sách pha chế'],
    visualBaseSpecId: 'npc_anh_duy',
  },
  Baker: {
    archetypeKey: 'Baker',
    label: 'Thợ làm bánh thủ công',
    ageCategory: 'YoungAdult',
    incomeRangeVND: [125000, 165000],
    workHours: [6.0, 18.0],
    preferredActivities: ['Working', 'VisitingCafe', 'Shopping'],
    socialTendency: 0.68,
    defaultPersonality: {
      sociability: 0.7,
      diligence: 0.9,
      frugality: 0.6,
      curiosity: 0.72,
      punctuality: 0.92,
      coffeeAffinity: 0.74,
    },
    baselineNeeds: { hunger: 85, energy: 76, hygiene: 90 },
    defaultPreferences: ['Nướng bánh sáng', 'Bánh sừng bò bơ Pháp', 'Trà chiều'],
    visualBaseSpecId: 'npc_mai_anh',
  },
  Teacher: {
    archetypeKey: 'Teacher',
    label: 'Giảng viên & Thủ thư',
    ageCategory: 'Adult',
    incomeRangeVND: [120000, 175000],
    workHours: [8.0, 16.5],
    preferredActivities: ['Working', 'VisitingCafe', 'RelaxingInPark'],
    socialTendency: 0.66,
    defaultPersonality: {
      sociability: 0.66,
      diligence: 0.84,
      frugality: 0.68,
      curiosity: 0.9,
      punctuality: 0.86,
      coffeeAffinity: 0.76,
    },
    baselineNeeds: { energy: 82, entertainment: 75, hygiene: 88 },
    defaultPreferences: ['Sách văn học', 'Bạc xỉu chiều', 'Không gian yên tĩnh'],
    visualBaseSpecId: 'npc_minh_khoa',
  },
  Doctor: {
    archetypeKey: 'Doctor',
    label: 'Bác sĩ & Nhân viên Y tế',
    ageCategory: 'Adult',
    incomeRangeVND: [190000, 250000],
    workHours: [7.0, 19.5],
    preferredActivities: ['Working', 'VisitingCafe', 'ClinicVisit'],
    socialTendency: 0.58,
    defaultPersonality: {
      sociability: 0.62,
      diligence: 0.94,
      frugality: 0.55,
      curiosity: 0.74,
      punctuality: 0.95,
      coffeeAffinity: 0.78,
    },
    baselineNeeds: { health: 98, hygiene: 96, financialSecurity: 88 },
    defaultPreferences: ['Trà đào giảm căng thẳng', 'Sức khỏe cộng đồng', 'Bữa ăn đủ chất'],
    visualBaseSpecId: 'npc_chi_hanh',
  },
  RetiredCitizen: {
    archetypeKey: 'RetiredCitizen',
    label: 'Cư dân Hưu trí',
    ageCategory: 'Senior',
    incomeRangeVND: [65000, 95000],
    workHours: [8.5, 11.0],
    preferredActivities: ['RelaxingInPark', 'VisitingCafe', 'Shopping'],
    socialTendency: 0.84,
    defaultPersonality: {
      sociability: 0.86,
      diligence: 0.55,
      frugality: 0.75,
      curiosity: 0.62,
      punctuality: 0.78,
      coffeeAffinity: 0.82,
    },
    baselineNeeds: { energy: 74, social: 78, comfort: 82, health: 86 },
    defaultPreferences: ['Cà phê đen phin', 'Đọc báo công viên', 'Trò chuyện hàng xóm'],
    visualBaseSpecId: 'npc_chu_sau',
  },
  DeliveryWorker: {
    archetypeKey: 'DeliveryWorker',
    label: 'Tài xế & Giao vận',
    ageCategory: 'Adult',
    incomeRangeVND: [130000, 170000],
    workHours: [6.5, 19.0],
    preferredActivities: ['Working', 'VisitingCafe', 'Shopping'],
    socialTendency: 0.65,
    defaultPersonality: {
      sociability: 0.68,
      diligence: 0.85,
      frugality: 0.64,
      curiosity: 0.54,
      punctuality: 0.88,
      coffeeAffinity: 0.8,
    },
    baselineNeeds: { energy: 76, hunger: 72, caffeine: 52 },
    defaultPreferences: ['Cà phê đá nhanh', 'Giao hàng đúng hẹn', 'Cơm sườn nướng'],
    visualBaseSpecId: 'npc_anh_tai',
  },
  UnemployedCitizen: {
    archetypeKey: 'UnemployedCitizen',
    label: 'Cư dân Tự do / Tìm việc',
    ageCategory: 'YoungAdult',
    incomeRangeVND: [45000, 80000],
    workHours: [9.5, 12.5],
    preferredActivities: ['RelaxingInPark', 'VisitingCafe', 'Shopping'],
    socialTendency: 0.72,
    defaultPersonality: {
      sociability: 0.72,
      diligence: 0.5,
      frugality: 0.82,
      curiosity: 0.8,
      punctuality: 0.5,
      coffeeAffinity: 0.68,
    },
    baselineNeeds: { financialSecurity: 42, entertainment: 64, energy: 84 },
    defaultPreferences: ['Công viên miễn phí', 'Hội chợ cuối tuần', 'Trà đá vỉa hè'],
    visualBaseSpecId: 'npc_tuan_linh',
  },
};

export function createInitialCitizenNeeds(
  archetypeKey: OccupationArchetypeId,
  walletVND: number
): CitizenNeeds {
  const def = CITIZEN_ARCHETYPES[archetypeKey];
  const finSec = Math.min(100, Math.max(20, Math.round((walletVND / 600000) * 100)));
  return {
    energy: def.baselineNeeds.energy ?? 82,
    hunger: def.baselineNeeds.hunger ?? 78,
    caffeine: def.baselineNeeds.caffeine ?? 64,
    social: def.baselineNeeds.social ?? 74,
    health: def.baselineNeeds.health ?? 94,
    hygiene: def.baselineNeeds.hygiene ?? 88,
    comfort: def.baselineNeeds.comfort ?? 80,
    entertainment: def.baselineNeeds.entertainment ?? 72,
    financialSecurity: def.baselineNeeds.financialSecurity ?? finSec,
  };
}

/**
 * Generates an adaptive 24-hour daily schedule shaped by Occupation, Age, Personality, Home & Workplace
 */
export function generateDailyScheduleForCitizen(params: {
  occupationKey: OccupationArchetypeId;
  ageCategory: AgeCategory;
  homeBuildingId: string;
  jobBuildingId: string;
  personality: CitizenPersonality;
}): CitizenScheduleBlock[] {
  const { occupationKey, ageCategory, homeBuildingId, jobBuildingId, personality } = params;

  if (occupationKey === 'RetiredCitizen' || ageCategory === 'Senior') {
    return [
      { startHour: 0, endHour: 6.0, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ ngon tại nhà' },
      { startHour: 6.0, endHour: 8.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Uống phin sáng & đọc báo' },
      { startHour: 8.5, endHour: 11.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Tập dưỡng sinh Công Viên' },
      { startHour: 11.5, endHour: 15.0, activity: 'AtHome', targetBuildingId: homeBuildingId, label: 'Ăn trưa & nghỉ tại nhà' },
      { startHour: 15.0, endHour: 17.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Trà chiều cùng hàng xóm' },
      { startHour: 17.5, endHour: 19.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Hóng mát bờ hồ' },
      { startHour: 19.5, endHour: 22.0, activity: 'ReturningHome', targetBuildingId: homeBuildingId, label: 'Về nhà sinh hoạt tối' },
      { startHour: 22.0, endHour: 24.0, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ đêm' },
    ];
  }

  if (occupationKey === 'UnemployedCitizen') {
    return [
      { startHour: 0, endHour: 6.5, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ đêm' },
      { startHour: 6.5, endHour: 8.0, activity: 'AtHome', targetBuildingId: homeBuildingId, label: 'Thức dậy & vệ sinh sáng' },
      { startHour: 8.0, endHour: 10.5, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Đi bộ tìm cảm hứng' },
      { startHour: 10.5, endHour: 12.5, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Ghé Brew & Dream xem bảng tin' },
      { startHour: 12.5, endHour: 14.5, activity: 'Shopping', targetBuildingId: 'bld_convenience', label: 'Ăn trưa tiết kiệm' },
      { startHour: 14.5, endHour: 18.0, activity: 'RelaxingInPark', targetBuildingId: 'bld_park_plaza', label: 'Gặp gỡ bạn bè công viên' },
      { startHour: 18.0, endHour: 22.0, activity: 'ReturningHome', targetBuildingId: homeBuildingId, label: 'Về nhà nghỉ ngơi' },
      { startHour: 22.0, endHour: 24.0, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ đêm' },
    ];
  }

  const morningCoffeeStart = personality.coffeeAffinity >= 0.7 ? 7.0 : 7.5;
  const workStart = occupationKey === 'Baker' || occupationKey === 'DeliveryWorker' ? 6.5 : 8.2;
  const lunchTarget = personality.frugality > 0.65 ? 'bld_convenience' : 'bld_restaurant';
  const eveningHangout = personality.sociability >= 0.7 ? 'bld_park_plaza' : 'bld_minimarket';
  const eveningActivity = personality.sociability >= 0.7 ? 'RelaxingInPark' : 'Shopping';

  return [
    { startHour: 0, endHour: 6.2, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ đêm phục hồi năng lượng' },
    { startHour: 6.2, endHour: morningCoffeeStart, activity: 'Shopping', targetBuildingId: 'bld_bakery', label: 'Mua bánh sáng' },
    { startHour: morningCoffeeStart, endHour: workStart, activity: 'VisitingCafe', targetBuildingId: 'bld_brew_dream', label: 'Ghé Brew & Dream nạp caffeine' },
    { startHour: workStart, endHour: 12.0, activity: 'Working', targetBuildingId: jobBuildingId, label: 'Làm việc ca sáng' },
    { startHour: 12.0, endHour: 13.3, activity: 'Shopping', targetBuildingId: lunchTarget, label: 'Nghỉ & ăn trưa' },
    { startHour: 13.3, endHour: 17.5, activity: 'Working', targetBuildingId: jobBuildingId, label: 'Làm việc ca chiều' },
    {
      startHour: 17.5,
      endHour: 19.8,
      activity: personality.coffeeAffinity > 0.8 ? 'VisitingCafe' : eveningActivity,
      targetBuildingId: personality.coffeeAffinity > 0.8 ? 'bld_brew_dream' : eveningHangout,
      label: personality.coffeeAffinity > 0.8 ? 'Thư giãn chiều ở Brew & Dream' : 'Dạo phố & mua sắm tối',
    },
    { startHour: 19.8, endHour: 22.2, activity: 'ReturningHome', targetBuildingId: homeBuildingId, label: 'Về nhà sum họp & nghỉ ngơi' },
    { startHour: 22.2, endHour: 24.0, activity: 'Sleeping', targetBuildingId: homeBuildingId, label: 'Ngủ đêm' },
  ];
}

const HAIR_STYLES: CitizenVisualProfile['hairStyle'][] = [
  'bun',
  'fringe',
  'flatcap',
  'chignon',
  'slick',
  'bob',
  'short',
  'couple',
];

const OUTFIT_STYLES: CitizenVisualProfile['outfitStyle'][] = [
  'blazer',
  'hoodie',
  'linen',
  'aobaba',
  'apron',
  'cardigan',
  'driver',
];

const TOP_PALETTE = [
  0x2a3b5c, 0x5c7c66, 0xe8dec9, 0x7d354c, 0x3a3734, 0xd97d54, 0x317a45, 0x8a57ea, 0x3b6ea5,
  0xb95f44, 0x4b7f78, 0xc88d32,
];

const BOTTOM_PALETTE = [0x1d2638, 0x364354, 0x4b4640, 0x221f21, 0x5c483d, 0x2c3036, 0x3f4e3c];

const SKIN_PALETTE = [0xf4cfa8, 0xf0c79e, 0xe3b88e, 0xebc299, 0xe8bd92, 0xf7d6b5, 0xe0b284];

const HAIR_PALETTE = [0x221915, 0x251e1b, 0x4d2c1c, 0x383230, 0x1f1814, 0xc8c3bc];

export function buildCitizenVisualProfile(
  npcId: string,
  baseSpecId: string,
  ageCategory: AgeCategory,
  occupationKey: OccupationArchetypeId
): CitizenVisualProfile {
  let hash = 0;
  for (let i = 0; i < npcId.length; i++) {
    hash = (hash * 31 + npcId.charCodeAt(i)) >>> 0;
  }
  const isCoreSpec = [
    'npc_chi_hanh',
    'npc_minh_khoa',
    'npc_chu_sau',
    'npc_co_tu',
    'npc_anh_duy',
    'npc_mai_anh',
    'npc_tuan_linh',
    'npc_anh_tai',
  ].includes(baseSpecId);

  const safeBase = isCoreSpec ? baseSpecId : CITIZEN_ARCHETYPES[occupationKey].visualBaseSpecId;

  const isUniqueInitial8 = npcId.startsWith('cit_') && [
    'cit_chi_hanh',
    'cit_minh_khoa',
    'cit_chu_sau',
    'cit_co_tu',
    'cit_anh_duy',
    'cit_mai_anh',
    'cit_tuan_linh',
    'cit_anh_tai',
  ].includes(npcId);

  if (isUniqueInitial8) {
    // Preserve signature iconic look for the 8 Brew & Dream protagonists
    const defaults: Record<string, Partial<CitizenVisualProfile>> = {
      cit_chi_hanh: { hairStyle: 'bun', outfitStyle: 'blazer', topHex: 0x2a3b5c, topAccentHex: 0xf7efe4, bottomHex: 0x1d2638, hairHex: 0x221915, skinHex: 0xf4cfa8, heightScale: 0.98 },
      cit_minh_khoa: { hairStyle: 'fringe', outfitStyle: 'hoodie', topHex: 0x5c7c66, topAccentHex: 0x3b4f41, bottomHex: 0x364354, hairHex: 0x251e1b, skinHex: 0xf0c79e, heightScale: 1.0, hasBackpack: true, hasHeadphones: true },
      cit_chu_sau: { hairStyle: 'flatcap', outfitStyle: 'linen', topHex: 0xe8dec9, topAccentHex: 0xb79b73, bottomHex: 0x4b4640, hairHex: 0xc8c3bc, skinHex: 0xe3b88e, heightScale: 0.96 },
      cit_co_tu: { hairStyle: 'chignon', outfitStyle: 'aobaba', topHex: 0x7d354c, topAccentHex: 0xd9a84e, bottomHex: 0x221f21, hairHex: 0x383230, skinHex: 0xebc299, heightScale: 0.94, hasGlasses: true },
      cit_anh_duy: { hairStyle: 'slick', outfitStyle: 'apron', topHex: 0x3a3734, topAccentHex: 0x6b3a1f, bottomHex: 0x2a2623, hairHex: 0x1f1814, skinHex: 0xe8bd92, heightScale: 1.04 },
      cit_mai_anh: { hairStyle: 'bob', outfitStyle: 'cardigan', topHex: 0xd97d54, topAccentHex: 0xfaf2e4, bottomHex: 0x5c483d, hairHex: 0x4d2c1c, skinHex: 0xf7d6b5, heightScale: 0.95 },
      cit_tuan_linh: { hairStyle: 'couple', outfitStyle: 'couple', topHex: 0xe5d3b7, topAccentHex: 0x68835b, bottomHex: 0x3e3b38, hairHex: 0x241a15, skinHex: 0xf3cba4, heightScale: 1.01 },
      cit_anh_tai: { hairStyle: 'short', outfitStyle: 'driver', topHex: 0x317a45, topAccentHex: 0xf2f2ec, bottomHex: 0x2c3036, hairHex: 0x1e1a18, skinHex: 0xe0b284, heightScale: 1.0 },
    };
    const d = defaults[npcId];
    return {
      baseSpecId: safeBase,
      skinHex: d.skinHex ?? 0xf0c79e,
      hairHex: d.hairHex ?? 0x221915,
      topHex: d.topHex ?? 0x3b6ea5,
      topAccentHex: d.topAccentHex ?? 0xf7efe4,
      bottomHex: d.bottomHex ?? 0x2c3036,
      heightScale: d.heightScale ?? 1.0,
      hairStyle: d.hairStyle ?? 'short',
      outfitStyle: d.outfitStyle ?? 'linen',
      hasGlasses: d.hasGlasses,
      hasBackpack: d.hasBackpack,
      hasHeadphones: d.hasHeadphones,
      heldProp: 'none',
    };
  }

  // Distinct deterministic permutation for the remaining 8+ dynamic citizens
  const outfitStyle =
    occupationKey === 'Baker' || occupationKey === 'Barista'
      ? 'apron'
      : occupationKey === 'DeliveryWorker'
      ? 'driver'
      : occupationKey === 'Doctor'
      ? 'blazer'
      : OUTFIT_STYLES[hash % OUTFIT_STYLES.length];
  const hairStyle =
    ageCategory === 'Senior'
      ? (hash % 2 === 0 ? 'flatcap' : 'chignon')
      : HAIR_STYLES[hash % 7]; // avoid duplicating 'couple' onto solo residents

  return {
    baseSpecId: safeBase,
    skinHex: SKIN_PALETTE[hash % SKIN_PALETTE.length],
    hairHex:
      ageCategory === 'Senior'
        ? 0xc8c3bc
        : HAIR_PALETTE[(hash >> 3) % (HAIR_PALETTE.length - 1)],
    topHex:
      occupationKey === 'Doctor'
        ? 0xf4f7fa
        : TOP_PALETTE[(hash >> 5) % TOP_PALETTE.length],
    topAccentHex: 0xfaf2e4,
    bottomHex: BOTTOM_PALETTE[(hash >> 8) % BOTTOM_PALETTE.length],
    heightScale:
      ageCategory === 'Senior'
        ? 0.94 + (hash % 3) * 0.015
        : ageCategory === 'YoungAdult'
        ? 0.96 + (hash % 4) * 0.018
        : 0.97 + (hash % 5) * 0.015,
    hairStyle,
    outfitStyle,
    hasGlasses: ageCategory === 'Senior' || occupationKey === 'Teacher' || hash % 4 === 0,
    hasBackpack: occupationKey === 'Student' || hash % 5 === 1,
    hasHeadphones: occupationKey === 'Student' && hash % 2 === 0,
    heldProp: 'none',
  };
}

export function splitVietnameseName(fullName: string): { firstName: string; lastName: string } {
  const cleaned = fullName.replace(/^(Chị|Anh|Chú|Cô|Bạn|Bác sĩ)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/);
  if (parts.length <= 1) {
    return { firstName: cleaned || fullName, lastName: 'Nguyễn' };
  }
  const firstName = parts[parts.length - 1];
  const lastName = parts.slice(0, -1).join(' ');
  return { firstName, lastName };
}
