import { ShiftType } from '../core/engines';

export type InteractionCategory =
  | 'Door'
  | 'ChairBench'
  | 'PickupObject'
  | 'PlaceObject'
  | 'CarryObject'
  | 'HandoverObject'
  | 'CustomerDialogue'
  | 'POSOrderRegister'
  | 'CoffeeMachine'
  | 'Grinder'
  | 'MilkSteamer'
  | 'SyrupToppings'
  | 'StorageCrate'
  | 'TrashBin'
  | 'CleaningTool'
  | 'RepairStation'
  | 'CityProp'
  | 'BuildingTerminal';

export type PlayerInteractionFSMState =
  | 'Idle'
  | 'Detecting'
  | 'Approaching'
  | 'Aligning'
  | 'Interacting'
  | 'Holding'
  | 'Completing'
  | 'Cancelled';

export type PlayerActionType =
  | 'PickUp'
  | 'Place'
  | 'Drop'
  | 'Handover'
  | 'OpenDoor'
  | 'CloseDoor'
  | 'Sit'
  | 'Stand'
  | 'OperateGrinder'
  | 'OperateEspresso'
  | 'SteamMilk'
  | 'AddSyrup'
  | 'TakeCup'
  | 'PlaceOnPickup'
  | 'Restock'
  | 'Clean'
  | 'Repair'
  | 'Talk'
  | 'TakeOrder'
  | 'ProcessPayment'
  | 'ThrowTrash';

export type ItemState =
  | 'WorldFree'
  | 'Targeted'
  | 'Reserved'
  | 'PickingUp'
  | 'HeldByPlayer'
  | 'HeldByNPC'
  | 'PlacedOnSurface'
  | 'Consumed'
  | 'Destroyed';

export type ItemKind =
  | 'cup_empty'
  | 'cup_ground'
  | 'drink_cup'
  | 'pastry_plate'
  | 'milk_bottle'
  | 'serving_tray'
  | 'bean_bag'
  | 'cleaning_cloth'
  | 'repair_wrench'
  | 'package_box';

export type GripType =
  | 'OneHanded'
  | 'TwoHanded'
  | 'CupGrip'
  | 'PlateGrip'
  | 'BottleGrip'
  | 'TrayGrip'
  | 'ToolGrip'
  | 'SmallObjectGrip';

export interface GripProfileSpec {
  gripType: GripType;
  label: string;
  usesTwoHands: boolean;
  rightSocketOffset: [number, number, number];
  rightSocketRotEuler: [number, number, number];
  leftSocketOffset: [number, number, number];
  leftSocketRotEuler: [number, number, number];
  ikRightCarryOffset: [number, number, number];
  ikLeftCarryOffset: [number, number, number] | null;
  weightMultiplier: number;
}

export type OrderState =
  | 'Created'
  | 'Queued'
  | 'Ordering'
  | 'Paid'
  | 'Preparing'
  | 'Ready'
  | 'Served'
  | 'Completed'
  | 'Cancelled'
  | 'Expired'
  | 'Refunded'
  | 'Failed';

export type PaymentMethod = 'Cash' | 'Card' | 'QR';

export type PaymentState = 'Unpaid' | 'Pending' | 'Processing' | 'Paid' | 'Failed' | 'Refunded';

export type MachineKind =
  | 'CupStack'
  | 'Grinder'
  | 'EspressoMachine'
  | 'MilkSteamer'
  | 'SyrupRack'
  | 'PickupCounter';

export type MachineState =
  | 'Idle'
  | 'Ready'
  | 'Active'
  | 'Processing'
  | 'Completed'
  | 'OutputReady'
  | 'OutOfResources'
  | 'Error'
  | 'MaintenanceRequired';

export type CustomerServiceState =
  | 'Entering'
  | 'WalkingToQueue'
  | 'Queuing'
  | 'Ordering'
  | 'WaitingPayment'
  | 'WaitingDrink'
  | 'ReceivingDrink'
  | 'WalkingToSeat'
  | 'SeatedSipping'
  | 'Finishing'
  | 'Leaving'
  | 'QueueTimeout';

export type CustomerPersonalityTag =
  | 'Polite'
  | 'Impatient'
  | 'Friendly'
  | 'Talkative'
  | 'Shy'
  | 'Picky'
  | 'Generous'
  | 'Busy'
  | 'Relaxed'
  | 'Regular';

export type CustomerSocialType =
  | 'Regular'
  | 'FirstTime'
  | 'OfficeWorker'
  | 'Student'
  | 'Tourist'
  | 'BusyCommuter'
  | 'FriendGroup'
  | 'Senior'
  | 'VIP';

export interface DiverseCustomerProfile {
  profileId: string;
  archetypeId: string;
  displayName: string;
  ageCategory: 'YoungAdult' | 'Adult' | 'Senior';
  occupationLabel: string;
  personalityTag: CustomerPersonalityTag;
  socialType: CustomerSocialType;
  patienceMultiplier: number;
  tipRate: number; // 0..0.35
  preferredRecipeIds: string[];
  prefersIndoorSeat: boolean;
  preferredPaymentMethod: PaymentMethod;
  greetingLine: string;
  orderLines: string[];
  satisfiedLine: string;
  impatientLine: string;
}

export type PlayerAnimationName =
  | 'Idle'
  | 'Walk'
  | 'Run'
  | 'ReachForObject'
  | 'PickupLow'
  | 'PickupMid'
  | 'PickupHigh'
  | 'CarryOneHand'
  | 'CarryTwoHands'
  | 'PlaceOnSurface'
  | 'DropItem'
  | 'OpenDoor'
  | 'CloseDoor'
  | 'OperateGrinder'
  | 'OperateEspresso'
  | 'SteamMilk'
  | 'PourDrink'
  | 'HandoverDrink'
  | 'TalkGesture'
  | 'Sit'
  | 'Stand';

export type NPCAnimationName =
  | 'IdleWait'
  | 'Walk'
  | 'QueueStand'
  | 'QueueImpatientShift'
  | 'GreetNod'
  | 'OrderPoint'
  | 'PayTapCard'
  | 'PayHandCash'
  | 'ReceiveDrink'
  | 'InspectDrink'
  | 'SitDown'
  | 'SipDrink'
  | 'TalkSeated'
  | 'StandUp'
  | 'WaveGoodbye';

export interface AnimationClipSpec {
  name: PlayerAnimationName | NPCAnimationName;
  actorScope: 'player' | 'npc';
  durationSeconds: number;
  loop: boolean;
  syncEventNormalized: number; // 0..1 when physical transfer/effect triggers
  upperBodyOnly: boolean;
  requiresIK: boolean;
  fallbackCompletionSeconds: number;
  audioCue?: InteractionAudioCue;
}

export interface ArmIKTarget {
  side: 'left' | 'right';
  worldTarget: [number, number, number];
  poleOffset?: [number, number, number];
  weight: number; // 0..1
}

export interface SurfacePlacementSlot {
  slotId: string;
  label: string;
  zone: 'counter_prep' | 'counter_pickup' | 'indoor_table' | 'patio_table' | 'bakery' | 'storage' | 'park';
  x: number;
  y: number;
  z: number;
  radius: number;
  acceptsKinds: ItemKind[];
  occupiedByItemId: string | null;
  reservedByActorId: string | null;
  facingY: number;
}

export interface PhysicalWorldItem {
  itemId: string;
  kind: ItemKind;
  label: string;
  gripType: GripType;
  state: ItemState;
  ownerActorId: string | null;
  reservedByActorId: string | null;
  surfaceSlotId: string | null;
  x: number;
  y: number;
  z: number;
  rotationY: number;
  // Drink & preparation metadata
  recipeId?: string;
  orderId?: string;
  customerId?: string;
  brewStage?: 'empty_cup' | 'ground_dosed' | 'espresso_extracted' | 'steamed_milk' | 'finished_drink';
  qualityScore?: number; // 0..100
  contentsMl: number;
  maxMl: number;
  temperatureC?: number;
  isTrash?: boolean;
  durabilityPct?: number;
  createdAtSimMinute: number;
}

export interface BaristaMachineStation {
  stationId: string;
  kind: MachineKind;
  label: string;
  x: number;
  y: number;
  z: number;
  facingY: number;
  range: number;
  state: MachineState;
  activeOrderId: string | null;
  activeRecipeId: string | null;
  heldItemId: string | null;
  progress01: number;
  durationSeconds: number;
  requiredIngredientIds: string[];
  conditionPct: number; // 0..100 -> <25 triggers MaintenanceRequired
  errorReason: string | null;
  lastCompletedItemId: string | null;
}

export interface CustomerOrderRecord {
  orderId: string;
  orderNumber: number;
  customerId: string;
  profileId: string;
  customerName: string;
  recipeId: string;
  drinkName: string;
  priceVND: number;
  tipVND: number;
  orderState: OrderState;
  paymentMethod: PaymentMethod;
  paymentState: PaymentState;
  paymentIdempotencyKey: string;
  assignedDrinkItemId: string | null;
  queueSlotIndex: number; // -1 if not queuing
  waitSeconds: number;
  maxWaitSeconds: number;
  patience01: number;
  dialogueStage: 'none' | 'greeted' | 'order_confirmed' | 'reply_applied' | 'served';
  dialogueReplyChosen: 'none' | 'friendly' | 'fast' | 'upsell';
  qualityScore: number;
  starsAwarded: number | null;
  createdAtSimMinute: number;
  paidAtSimMinute: number | null;
  servedAtSimMinute: number | null;
  failureReason: string | null;
}

export interface ActiveCustomerAgent {
  customerId: string;
  citizenId: string | null;
  profileId: string;
  displayName: string;
  archetypeId: string;
  occupationLabel: string;
  personalityTag: CustomerPersonalityTag;
  socialType: CustomerSocialType;
  serviceState: CustomerServiceState;
  orderId: string | null;
  heldItemId: string | null;
  seatPropId: string | null;
  x: number;
  y: number;
  z: number;
  facingY: number;
  targetX: number;
  targetZ: number;
  targetFacingY: number;
  walkCycle: number;
  sipTimer: number;
  sipDuration: number;
  totalSipsCompleted: number;
  stateTimerSeconds: number;
  animationName: NPCAnimationName;
  expression: 'neutral' | 'curious' | 'happy' | 'delighted' | 'focused' | 'impatient' | 'annoyed' | 'skeptical';
  lastQuote: string;
  walletVND: number;
}

export interface WorldDoorProp {
  doorId: string;
  buildingId: string;
  label: string;
  x: number;
  y: number;
  z: number;
  closedYaw: number;
  openYaw: number;
  currentYaw: number;
  isOpen: boolean;
  isLocked: boolean;
  openProgress01: number;
  range: number;
}

export interface WorldSeatProp {
  seatId: string;
  buildingId: string;
  label: string;
  zone: 'indoor' | 'patio' | 'park';
  x: number;
  y: number;
  z: number;
  facingY: number;
  seatHeight: number;
  tableSlotId: string | null;
  occupiedByActorId: string | null;
  reservedByActorId: string | null;
  range: number;
}

export interface WorldSpillProp {
  spillId: string;
  label: string;
  x: number;
  z: number;
  severity01: number; // 0..1
  cleaned: boolean;
  range: number;
}

export interface WorldStorageCrate {
  crateId: string;
  label: string;
  ingredientId: string;
  unitsPerRestock: number;
  remainingPacks: number;
  x: number;
  y: number;
  z: number;
  range: number;
}

export interface PlayerInteractionRuntime {
  fsmState: PlayerInteractionFSMState;
  activeAction: PlayerActionType | null;
  activeAnimation: PlayerAnimationName;
  heldItemId: string | null;
  seatedPropId: string | null;
  targetId: string | null;
  targetCategory: InteractionCategory | null;
  actionProgress01: number;
  actionDurationSeconds: number;
  syncEventFired: boolean;
  alignTargetX: number | null;
  alignTargetZ: number | null;
  alignTargetFacingY: number | null;
  lastError: string | null;
  lastFeedback: string | null;
}

export interface InteractionDetectionCandidate {
  id: string;
  category: InteractionCategory;
  label: string;
  primaryAction: PlayerActionType;
  actionLabel: string;
  secondaryAction?: PlayerActionType;
  secondaryLabel?: string;
  x: number;
  y: number;
  z: number;
  distance: number;
  priorityScore: number;
  canExecute: boolean;
  blockedReason: string | null;
  keyHint: string;
}

export type InteractionAudioCue =
  | 'cup_pickup'
  | 'cup_place'
  | 'item_drop'
  | 'door_open'
  | 'door_close'
  | 'grinder_run'
  | 'espresso_pull'
  | 'steam_milk'
  | 'syrup_pump'
  | 'pos_beep'
  | 'cash_register'
  | 'drink_serve'
  | 'sip_slurp'
  | 'chair_sit'
  | 'clean_wipe'
  | 'repair_wrench'
  | 'npc_greet'
  | 'footstep';

export interface InteractionKeyBindings {
  interact: string; // default 'e'
  confirm: string; // default 'f'
  dropOrCancel: string; // default 'g'
  toggleAudioMute: string; // default 'n'
}

export interface InteractionEngineCallbacks {
  getIngredients: () => Record<string, number>;
  consumeIngredients: (recipeId: string) => boolean;
  addIngredientStock: (ingredientId: string, units: number) => void;
  addShopRevenueVND: (amountVND: number, tipVND: number, description: string, idempotencyKey: string) => boolean;
  recordOrderEvaluation: (order: CustomerOrderRecord, stars: number, feedbackQuote: string) => void;
  getCurrentShift: () => ShiftType;
  getCurrentSimMinute: () => number;
  onPlayAudio?: (cue: InteractionAudioCue) => void;
  onNotify?: (msg: string) => void;
}

export interface InteractionWorldState {
  version: number;
  nextSeq: number;
  player: PlayerInteractionRuntime;
  items: Record<string, PhysicalWorldItem>;
  surfaceSlots: Record<string, SurfacePlacementSlot>;
  stations: Record<string, BaristaMachineStation>;
  orders: Record<string, CustomerOrderRecord>;
  customers: Record<string, ActiveCustomerAgent>;
  doors: Record<string, WorldDoorProp>;
  seats: Record<string, WorldSeatProp>;
  spills: Record<string, WorldSpillProp>;
  storageCrates: Record<string, WorldStorageCrate>;
  queueCustomerIds: string[];
  processedPaymentKeys: string[];
  completedOrdersCount: number;
  totalRevenueFromServiceVND: number;
  totalTipsFromServiceVND: number;
  totalCleanedSpills: number;
  totalRepairsCompleted: number;
  audioMuted: boolean;
}
