import { NPCPersonalityModel, ShiftType } from '../core/engines';
import { CustomerOrderRecord, InteractionWorldState } from '../interaction/types';

export type DistrictId =
  | 'dist_01_coffee'
  | 'dist_02_residential'
  | 'dist_03_commercial'
  | 'dist_04_park'
  | 'dist_05_service'
  | 'dist_06_expansion';

export type BuildingType =
  | 'Commercial'
  | 'Residential'
  | 'PublicService'
  | 'Recreation'
  | 'Transportation'
  | 'Expansion';

export type WeatherType = 'Sunny' | 'Cloudy' | 'Rainy';

export type DayPhase = 'Morning' | 'NoonRush' | 'Afternoon' | 'Evening' | 'Night';

export type CameraMode = 'exploration' | 'management' | 'inspection' | 'construction';

export type CameraStyle = 'spring_arm' | 'fixed_chase';

export type QualityProfile = 'pc_high' | 'mobile_eco';

export type OverlayLayerKey =
  | 'boundaries'
  | 'business'
  | 'residential'
  | 'traffic'
  | 'population'
  | 'navigation';

export type InteractableKind =
  | 'building_door'
  | 'shop_counter'
  | 'machine'
  | 'furniture'
  | 'npc'
  | 'facility'
  | 'interior_exit';

export interface UnifiedInteractable {
  id: string;
  kind: InteractableKind;
  label: string;
  actionLabel: string;
  buildingId?: string;
  interiorId?: string;
  npcId?: string;
  x: number;
  z: number;
  range: number;
}

export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DistrictDef {
  id: DistrictId;
  code: string;
  name: string;
  subtitle: string;
  bounds: AABB2D;
  cameraPresetPos: [number, number, number];
  cameraPresetTarget: [number, number, number];
  accentHex: string;
}

export interface BuildingDef {
  buildingId: string;
  name: string;
  districtId: DistrictId;
  type: BuildingType;
  subCategory:
    | 'coffee_shop'
    | 'bakery'
    | 'grocery'
    | 'convenience'
    | 'florist'
    | 'house'
    | 'apartment'
    | 'clothing'
    | 'restaurant'
    | 'bookstore'
    | 'minimarket'
    | 'pharmacy'
    | 'office'
    | 'park'
    | 'city_hall'
    | 'police'
    | 'fire'
    | 'clinic'
    | 'bus_stop'
    | 'waste'
    | 'expansion_lot';
  center: [number, number]; // [x, z]
  size: [number, number, number]; // [width, height, depth]
  entrancePos: [number, number]; // [x, z] on sidewalk
  entranceFacingY: number;
  openHour: number; // 0..24
  closeHour: number; // 0..24 (24 = 24/7 or midnight)
  capacity: number;
  hasRoofCover: boolean;
  description: string;
  businessId?: string;
  serviceLabel?: string;
  facadeHex: number;
  roofHex: number;
  awningHex?: number;
}

export interface BuildingRuntimeState {
  buildingId: string;
  isOpen: boolean;
  currentOccupantIds: string[];
  conditionPct: number;
  lastVisitedMinute: number;
}

export interface RoadNode {
  id: string;
  x: number;
  z: number;
  isCrosswalk?: boolean;
  neighbors: string[];
}

export interface VehicleRoute {
  id: string;
  points: [number, number][];
}

export interface VehicleEntity {
  vehicleId: string;
  kind: 'car' | 'delivery_van' | 'bus' | 'scooter';
  label: string;
  routeId: string;
  segmentIndex: number;
  segmentProgress: number; // 0..1
  x: number;
  z: number;
  facingY: number;
  speed: number;
  maxSpeed: number;
  stoppedReason: 'none' | 'crosswalk' | 'traffic';
  colorHex: number;
}

export type CitizenActivity =
  | 'AtHome'
  | 'Commuting'
  | 'Working'
  | 'Shopping'
  | 'VisitingCafe'
  | 'RelaxingInPark'
  | 'ClinicVisit'
  | 'EventGathering'
  | 'ReturningHome'
  | 'Socializing'
  | 'Sleeping';

export type CitizenFSMState =
  | 'Idle'
  | 'Walking'
  | 'Commuting'
  | 'Working'
  | 'Shopping'
  | 'Eating'
  | 'Drinking'
  | 'Sitting'
  | 'Talking'
  | 'Playing'
  | 'Relaxing'
  | 'Sleeping'
  | 'ReturningHome'
  | 'Waiting'
  | 'RecoveringFromNavFailure';

export type NPCAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'turn'
  | 'sit'
  | 'stand'
  | 'talk'
  | 'eat'
  | 'drink'
  | 'work'
  | 'shop'
  | 'sleep'
  | 'carry'
  | 'gesture';

export type AgeCategory = 'YoungAdult' | 'Adult' | 'Senior';

export type OccupationArchetypeId =
  | 'Student'
  | 'OfficeWorker'
  | 'ShopOwner'
  | 'Barista'
  | 'Baker'
  | 'Teacher'
  | 'Doctor'
  | 'RetiredCitizen'
  | 'DeliveryWorker'
  | 'UnemployedCitizen';

export interface CitizenPersonality {
  sociability: number; // 0..1
  diligence: number; // 0..1
  frugality: number; // 0..1
  curiosity: number; // 0..1
  punctuality: number; // 0..1
  coffeeAffinity: number; // 0..1
}

export interface CitizenScheduleBlock {
  startHour: number;
  endHour: number;
  activity: CitizenActivity;
  targetBuildingId: string;
  label: string;
}

export interface CitizenNeeds {
  energy: number; // 0..100
  hunger: number; // 0..100 (100 = full)
  caffeine: number; // 0..100 (100 = energized)
  social: number; // 0..100
  health: number; // 0..100
  hygiene: number; // 0..100
  comfort: number; // 0..100
  entertainment: number; // 0..100
  financialSecurity: number; // 0..100
}

export type NeedKey = keyof CitizenNeeds;

export interface NeedRuleConfig {
  key: NeedKey;
  label: string;
  max: number;
  decayPerSimMinute: number;
  recoveryPerSimMinute: number;
  criticalThreshold: number;
  priorityWeight: number;
  satisfyingStates: CitizenFSMState[];
}

export interface CitizenMemoryEntry {
  id: string;
  day: number;
  minuteOfDay: number;
  category: 'social' | 'work' | 'cafe' | 'shopping' | 'event' | 'housing';
  summary: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  relatedEntityId?: string;
}

export interface CitizenVisualProfile {
  baseSpecId: string;
  skinHex: number;
  hairHex: number;
  topHex: number;
  topAccentHex: number;
  bottomHex: number;
  heightScale: number;
  hairStyle: 'bun' | 'fringe' | 'flatcap' | 'chignon' | 'slick' | 'bob' | 'short' | 'couple';
  outfitStyle: 'blazer' | 'hoodie' | 'linen' | 'aobaba' | 'apron' | 'cardigan' | 'driver' | 'couple';
  hasGlasses?: boolean;
  hasBackpack?: boolean;
  hasHeadphones?: boolean;
  heldProp?: 'none' | 'cup' | 'bag' | 'bread' | 'tool';
}

export interface CitizenArchetypeDef {
  archetypeKey: OccupationArchetypeId;
  label: string;
  ageCategory: AgeCategory;
  incomeRangeVND: [number, number];
  workHours: [number, number];
  preferredActivities: CitizenActivity[];
  socialTendency: number;
  defaultPersonality: CitizenPersonality;
  baselineNeeds: Partial<CitizenNeeds>;
  defaultPreferences: string[];
  visualBaseSpecId: string;
}

export interface ScheduleInterruption {
  kind:
    | 'coffee_stop'
    | 'friend_meetup'
    | 'shopping'
    | 'rain_shelter'
    | 'city_event'
    | 'player_invite'
    | 'nav_recovery';
  targetBuildingId: string;
  activity: CitizenActivity;
  fsmState: CitizenFSMState;
  expiresAtTotalMinutes: number;
  reason: string;
}

export interface CitizenState {
  npcId: string;
  archetypeId: string;
  occupationKey: OccupationArchetypeId;
  firstName: string;
  lastName: string;
  ageCategory: AgeCategory;
  characterProfile: string;
  name: string;
  roleLabel: string;
  homeBuildingId: string;
  jobBuildingId: string;
  salaryPerShiftVND: number;
  walletVND: number;
  needs: CitizenNeeds;
  personality: CitizenPersonality;
  preferences: string[];
  relationships: Record<string, number>; // npcId -> affinity 0..100 (legacy sync)
  schedule: CitizenScheduleBlock[];
  currentActivity: CitizenActivity;
  fsmState: CitizenFSMState;
  animationState: NPCAnimationState;
  currentDistrictId: DistrictId;
  currentBuildingId: string | null;
  targetBuildingId: string;
  waypointIds: string[];
  waypointIndex: number;
  x: number;
  z: number;
  facingY: number;
  walkSpeed: number;
  isOutdoors: boolean;
  umbrellaOpen: boolean;
  lastThought: string;
  lastPaydayDay: number;
  lastPaidShift: ShiftType | null;
  paidShiftKeys: string[];
  lastCafeOrderMinute: number;
  decisionCooldownUntilMinute: number;
  lastDecisionScore: number;
  activeInterruption: ScheduleInterruption | null;
  activeInteractionId: string | null;
  interactionPartnerId: string | null;
  groupId: string | null;
  importantMemories: CitizenMemoryEntry[];
  visualProfile: CitizenVisualProfile;
  reservedSlotKey?: string | null;
  stuckSeconds?: number;
  lastProgressX?: number;
  lastProgressZ?: number;
  navRecoveryCount: number;
  lastEvalTotalMinutes: number;
}

export interface ResidenceState {
  buildingId: string;
  name: string;
  capacity: number;
  residentIds: string[];
  availableBeds: number;
  comfortScore: number; // 0..100
  entrancePos: [number, number];
  isOperational: boolean;
}

export interface JobAssignment {
  jobId: string;
  employeeId: string;
  employerId: string;
  workplaceBuildingId: string;
  roleTitle: string;
  salaryPerShiftVND: number;
  workStartHour: number;
  workEndHour: number;
  employmentState: 'Active' | 'OnBreak' | 'Unassigned';
  paidShiftKeys: string[];
  totalShiftsCompleted: number;
}

export type RelationshipType =
  | 'Family'
  | 'Friend'
  | 'Colleague'
  | 'Acquaintance'
  | 'Stranger'
  | 'BusinessContact';

export interface RelationshipRecord {
  pairKey: string;
  aId: string;
  bId: string;
  type: RelationshipType;
  affinity: number; // 0..100
  familiarity: number; // 0..100
  lastInteractionTotalMinutes: number;
  cooldownUntilTotalMinutes: number;
  interactionCount: number;
  history: string[];
}

export interface InteractionPointDef {
  slotId: string;
  buildingId: string;
  kind:
    | 'cafe_seat'
    | 'park_bench'
    | 'bakery_seat'
    | 'restaurant_seat'
    | 'meetup_spot'
    | 'work_station';
  x: number;
  z: number;
  facingY: number;
  outdoors: boolean;
}

export interface InteractionSlotReservation {
  slotId: string;
  buildingId: string;
  occupantNpcId: string;
  reservedAtTotalMinutes: number;
  expiresAtTotalMinutes: number;
  x: number;
  z: number;
  facingY: number;
}

export interface NPCInteractionSession {
  interactionId: string;
  participantIds: [string, string];
  step: 'Approach' | 'Orient' | 'Animating' | 'Completed';
  startedTotalMinutes: number;
  durationSimMinutes: number;
  topic: string;
  slotId: string | null;
  spotX: number;
  spotZ: number;
  outcomeApplied: boolean;
}

export interface NPCGroupState {
  groupId: string;
  name: string;
  memberIds: string[];
  leaderId: string;
  sharedDestinationBuildingId: string;
  sharedActivity: CitizenActivity;
  groupState: 'Forming' | 'Traveling' | 'Participating' | 'Disbanded';
  createdAtTotalMinutes: number;
  expiresAtTotalMinutes: number;
}

export interface RegularCustomerProfile {
  npcId: string;
  visitCount: number;
  lastVisitTotalMinutes: number;
  favoriteProducts: string[];
  spendingHistoryVND: number;
  satisfactionHistory: number[];
  knownStaffIds: string[];
  preferredSeatSlotId: string | null;
  loyaltyTier: 'Visitor' | 'Familiar' | 'Regular' | 'VIP';
}

export interface NPCSimulationLODMetrics {
  activeNpcCount: number;
  abstractNpcCount: number;
  activeInteractionsCount: number;
  activeReservationsCount: number;
  activeGroupsCount: number;
  lastStepMs: number;
}

export interface CityProductItem {
  itemId: string;
  name: string;
  unit: string;
  stock: number;
  maxStock: number;
  unitCostVND: number;
  retailPriceVND: number;
  wholesalePriceVND?: number;
  linkedBrewIngredientId?: string;
}

export interface BusinessState {
  businessId: string;
  buildingId: string;
  name: string;
  categoryLabel: string;
  ownerType: 'player' | 'npc';
  cashVND: number;
  dailyRevenueVND: number;
  dailyExpenseVND: number;
  customersServedToday: number;
  products: CityProductItem[];
  supplySourceBusinessId?: string;
}

export interface CityTransaction {
  txId: string;
  day: number;
  minuteOfDay: number;
  fromEntityId: string;
  toEntityId: string;
  fromName: string;
  toName: string;
  category: 'wage' | 'retail' | 'wholesale' | 'service'  | 'event'
  | 'upkeep'
  | 'land_purchase'
  | 'land_sale'
  | 'construction'
  | 'road'
  | 'decoration'
  | 'upgrade'
  | 'demolition_refund';
  itemName: string;
  quantity: number;
  amountVND: number;
  relatedObjectId?: string;
}

export type LandType = 'residential' | 'commercial' | 'mixed' | 'public' | 'recreation';

export interface LandPlotState {
  plotId: string;
  code: string;
  name: string;
  districtId: DistrictId;
  bounds: AABB2D;
  landType: LandType;
  allowedCategories: ('Residential' | 'Commercial' | 'PublicService' | 'Recreation')[];
  purchasePriceVND: number;
  roadAccessRequired: boolean;
  hasAdjacentRoad: boolean;
  owned: boolean;
  occupyingBuildingId: string | null;
}

export type ModularBuildingCategory = 'Residential' | 'Commercial' | 'PublicService' | 'Recreation';

export interface ModularBuildingBlueprint {
  blueprintId: string;
  name: string;
  category: ModularBuildingCategory;
  subCategory: BuildingDef['subCategory'];
  footprintSize: [number, number, number]; // [width, height, depth]
  buildCostVND: number;
  buildDurationSeconds: number;
  capacity: number;
  openHour: number;
  closeHour: number;
  description: string;
  facadeHex: number;
  roofHex: number;
  awningHex?: number;
  maxLevel: number;
  upgradeCostBaseVND: number;
  revenueBonusPerLevelVND: number;
  residentCapacityBonusPerLevel: number;
  happinessBonus: number;
}

export type ModularRoadKind =
  | 'main_straight'
  | 'secondary_straight'
  | 'residential_road'
  | 'corner'
  | 't_junction'
  | 'cross_intersection'
  | 'sidewalk_path'
  | 'crosswalk'
  | 'parking_area';

export interface ModularRoadBlueprint {
  blueprintId: string;
  kind: ModularRoadKind;
  name: string;
  size: [number, number]; // [width, depth]
  costVND: number;
  connectsNorth: boolean;
  connectsSouth: boolean;
  connectsEast: boolean;
  connectsWest: boolean;
  description: string;
}

export interface DecorationBlueprint {
  blueprintId: string;
  name: string;
  kind: 'lamp' | 'bench' | 'tree' | 'planter' | 'umbrella' | 'signpost';
  footprintSize: [number, number];
  costVND: number;
  happinessBonus: number;
  description: string;
}

export interface ConstructedBuildingRecord {
  buildingId: string;
  blueprintId: string;
  name: string;
  category: ModularBuildingCategory;
  subCategory: BuildingDef['subCategory'];
  districtId: DistrictId;
  plotId: string;
  center: [number, number];
  size: [number, number, number];
  rotationDeg: number; // 0, 90, 180, 270
  entrancePos: [number, number];
  entranceFacingY: number;
  entranceNodeId: string;
  level: number;
  status: 'constructing' | 'operational';
  buildDurationSeconds: number;
  buildRemainingSeconds: number;
  totalInvestedVND: number;
  businessId?: string;
  assignedCitizenIds: string[];
  facadeHex: number;
  roofHex: number;
  awningHex?: number;
  createdAtDay: number;
}

export interface ConstructedRoadRecord {
  roadId: string;
  blueprintId: string;
  kind: ModularRoadKind;
  center: [number, number];
  size: [number, number];
  rotationDeg: number;
  nodeId: string;
  neighborIds: string[];
  costPaidVND: number;
}

export interface PlacedDecorationRecord {
  decorationId: string;
  blueprintId: string;
  kind: DecorationBlueprint['kind'];
  center: [number, number];
  rotationDeg: number;
  costPaidVND: number;
}

export type PlacementValidationStatus = 'valid' | 'warning' | 'invalid';

export interface PlacementValidationResult {
  status: PlacementValidationStatus;
  canPlace: boolean;
  reason: string;
  snappedCenter: [number, number];
  plotId: string | null;
  hasRoadAccess: boolean;
  gridSizeUsed: number;
}

export interface DemolitionImpactInfo {
  canDemolish: boolean;
  activeOccupantCount: number;
  hasLinkedBusiness: boolean;
  businessCashVND: number;
  inventoryUnits: number;
  refundVND: number;
  warnings: string[];
}

export type BuildToolMode =
  | { kind: 'inspect' }
  | { kind: 'land' }
  | { kind: 'building'; blueprintId: string }
  | { kind: 'road'; blueprintId: string }
  | { kind: 'decoration'; blueprintId: string }
  | { kind: 'relocate'; buildingId: string }
  | { kind: 'demolish' };

export interface CityEventDef {
  eventId: string;
  title: string;
  description: string;
  districtId: DistrictId;
  targetBuildingId: string;
  durationMinutes: number;
  cooldownDays: number;
  trafficMultiplier: number;
  cafeDemandBoost: number;
  reputationReward: number;
  launchCostVND: number;
  icon: string;
}

export interface ActiveCityEvent {
  eventId: string;
  startedDay: number;
  startedMinute: number;
  remainingMinutes: number;
}

export interface CityClockState {
  day: number;
  minuteOfDay: number; // 0..1439 (starts at 450 = 07:30)
  timeScale: 0 | 1 | 2 | 4;
  shift: ShiftType;
  dayPhase: DayPhase;
}

export interface WeatherState {
  current: WeatherType;
  forecastNext: WeatherType;
  temperatureC: number;
  rainIntensity01: number; // 0..1
  nextChangeMinute: number;
}

export interface CityServiceMetrics {
  cleanlinessScore: number; // 0..100
  safetyScore: number; // 0..100
  cityHappinessScore: number; // 0..100
  wasteAccumulation: number; // 0..100 (dispatched by waste depot)
  lastWasteDispatchDay: number;
  busArrivalsToday: number;
  clinicTreatmentsToday: number;
}

export interface CitySimulationState {
  saveVersion: number;
  clock: CityClockState;
  weather: WeatherState;
  services: CityServiceMetrics;
  buildings: Record<string, BuildingRuntimeState>;
  citizens: Record<string, CitizenState>;
  businesses: Record<string, BusinessState>;
  vehicles: VehicleEntity[];
  transactions: CityTransaction[];
  nextTransactionSeq: number;
  activeEvent: ActiveCityEvent | null;
  eventLastTriggeredDay: Record<string, number>;
  playerStamina: number; // 0..100
  playerPosition: [number, number]; // [x, z]
  playerFacingY: number;
  activeInteriorId: string | null; // null = outdoors, 'bld_brew_dream' | 'bld_bakery'
  exteriorReturnPos: [number, number] | null;
  cameraMode: CameraMode;
  cameraStyle: CameraStyle;
  activeOverlayLayers: OverlayLayerKey[];
  qualityProfile: QualityProfile;
  cityTicketsDispatchedToday: number;
  // Master Prompt 14: Modular City Builder & Construction State
  landPlots: Record<string, LandPlotState>;
  constructedBuildings: Record<string, ConstructedBuildingRecord>;
  constructedRoads: Record<string, ConstructedRoadRecord>;
  placedDecorations: Record<string, PlacedDecorationRecord>;
  buildingLevels: Record<string, number>; // Includes core buildings like bld_brew_dream
  nextConstructionSeq: number;
  // Master Prompt 15: Living Citizens & Social AI State
  residences: Record<string, ResidenceState>;
  jobs: Record<string, JobAssignment>;
  relationshipRecords: Record<string, RelationshipRecord>;
  slotReservations: Record<string, InteractionSlotReservation>;
  activeInteractions: Record<string, NPCInteractionSession>;
  npcGroups: Record<string, NPCGroupState>;
  regularCustomers: Record<string, RegularCustomerProfile>;
  npcLodMetrics: NPCSimulationLODMetrics;
  followedNpcId: string | null;
  pendingFocusBuildingId: string | null;
  pendingFocusNpcId: string | null;
  // Master Prompt 16: Unified Realistic Physical Interaction & NPC Service State
  interactionWorld: InteractionWorldState;
}

export interface CafeOrderDispatch {
  npc: NPCPersonalityModel;
  preferredRecipeId?: string;
}

export interface CityViewportProps {
  cityState: CitySimulationState;
  isPaused: boolean;
  playerCashVND: number;
  recipesCount: number;
  upgradesPurchasedIds: string[];
  ingredientsRemaining?: Record<string, number>;
  onConsumeRecipeIngredients?: (recipeId: string) => boolean;
  onAddIngredientStock?: (ingredientId: string, units: number) => void;
  onRecordServicePayment?: (
    amountVND: number,
    tipVND: number,
    description: string,
    idempotencyKey: string
  ) => boolean;
  onRecordServiceEvaluation?: (
    order: CustomerOrderRecord,
    stars: number,
    feedbackQuote: string
  ) => void;
  onPlayerMove: (
    x: number,
    z: number,
    facingY: number,
    activeInteriorId: string | null
  ) => void;
  onCameraStateChange: (
    cameraMode: CameraMode,
    cameraStyle: CameraStyle,
    activeOverlayLayers: OverlayLayerKey[],
    qualityProfile: QualityProfile
  ) => void;
  onEnterInterior: (buildingId: string, returnPos: [number, number]) => void;
  onExitInterior: () => void;
  onEnterBrewAndDream: () => void;
  onOpenPosQueue: () => void;
  onOpenBaristaStation: () => void;
  onOpenCityTab: (subView: 'map' | 'buildings' | 'citizens' | 'businesses' | 'economy' | 'events') => void;
  onInteractBuildingAction: (buildingId: string, action: string, payload?: string) => void;
  onBuyPastryFromBakery: (itemId: string, isWholesale: boolean) => void;
  onTalkCitizen: (npcId: string) => void;
  onTriggerSpawnAtCafe: (npcId: string) => void;
  onFollowCitizen?: (npcId: string | null) => void;
  onConsumePendingFocus?: () => void;
  onBuilderCashDelta?: (deltaVND: number, noticeMsg?: string) => void;
  onNotify?: (msg: string) => void;
}
