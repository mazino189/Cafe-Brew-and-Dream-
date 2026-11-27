import { INITIAL_RECIPES } from '../core/data';
import {
  CUSTOMER_DIVERSITY_PROFILES,
  GRIP_PROFILES,
  PLAYER_ANIMATION_SPECS,
  createInitialInteractionWorldState,
} from './interactionCatalog';
import {
  ActiveCustomerAgent,
  BaristaMachineStation,
  CustomerOrderRecord,
  InteractionDetectionCandidate,
  InteractionEngineCallbacks,
  InteractionWorldState,
  PaymentMethod,
  PhysicalWorldItem,
  PlayerActionType,
  SurfacePlacementSlot,
} from './types';

function nextId(world: InteractionWorldState, prefix: string): string {
  const id = `${prefix}_${world.nextSeq}`;
  world.nextSeq += 1;
  return id;
}

/**
 * Counter & wall AABB boxes inside Brew & Dream for Line-of-Sight occlusion checks
 * so players cannot pick up or interact with objects through solid back walls.
 */
const LOS_OCCLUSION_BOXES = [
  { id: 'back_wall', minX: -5.5, maxX: 5.5, minY: 0, maxY: 3.8, minZ: -4.35, maxZ: -3.95 },
  { id: 'left_wall', minX: -5.55, maxX: -5.2, minY: 0, maxY: 3.8, minZ: -4.2, maxZ: 3.4 },
];

export function isLineOfSightClear(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;

  for (const box of LOS_OCCLUSION_BOXES) {
    let tmin = 0.02;
    let tmax = 0.98;
    const axes: [number, number, number, number][] = [
      [ax, dx, box.minX, box.maxX],
      [ay, dy, box.minY, box.maxY],
      [az, dz, box.minZ, box.maxZ],
    ];
    let hit = true;
    for (const [origin, dir, bmin, bmax] of axes) {
      if (Math.abs(dir) < 1e-6) {
        if (origin < bmin || origin > bmax) {
          hit = false;
          break;
        }
      } else {
        const inv = 1 / dir;
        let t1 = (bmin - origin) * inv;
        let t2 = (bmax - origin) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) {
          hit = false;
          break;
        }
      }
    }
    if (hit) return false;
  }
  return true;
}

const QUEUE_SLOTS: { x: number; z: number; facingY: number }[] = [
  { x: -0.35, z: -0.78, facingY: Math.PI },
  { x: -1.45, z: -0.72, facingY: Math.PI },
  { x: -2.55, z: -0.66, facingY: Math.PI },
  { x: -0.95, z: 0.35, facingY: Math.PI },
];

const DOOR_ENTRY_POS = { x: 0.0, z: 6.2 };
const DOOR_EXIT_POS = { x: 4.1, z: 6.2 };

function recomputeQueuePositions(world: InteractionWorldState) {
  world.queueCustomerIds = world.queueCustomerIds.filter((cid) => {
    const c = world.customers[cid];
    return Boolean(
      c &&
        (c.serviceState === 'Entering' ||
          c.serviceState === 'WalkingToQueue' ||
          c.serviceState === 'Queuing' ||
          c.serviceState === 'Ordering' ||
          c.serviceState === 'WaitingPayment' ||
          c.serviceState === 'WaitingDrink')
    );
  });

  world.queueCustomerIds.forEach((cid, idx) => {
    const cust = world.customers[cid];
    if (!cust) return;
    const slot = QUEUE_SLOTS[Math.min(idx, QUEUE_SLOTS.length - 1)];
    if (
      cust.serviceState === 'WalkingToQueue' ||
      cust.serviceState === 'Queuing' ||
      cust.serviceState === 'Ordering' ||
      cust.serviceState === 'WaitingPayment' ||
      cust.serviceState === 'WaitingDrink'
    ) {
      const movedSlot = Math.hypot(cust.targetX - slot.x, cust.targetZ - slot.z) > 0.15;
      cust.targetX = slot.x;
      cust.targetZ = slot.z;
      cust.targetFacingY = slot.facingY;
      if (movedSlot && cust.serviceState === 'Queuing') {
        cust.serviceState = 'WalkingToQueue';
      }
    }
    if (cust.orderId && world.orders[cust.orderId]) {
      world.orders[cust.orderId].queueSlotIndex = idx;
    }
  });
}

export function spawnCustomerForService(
  world: InteractionWorldState,
  opts?: {
    profileId?: string;
    citizenId?: string | null;
    recipeId?: string;
    customerName?: string;
    archetypeId?: string;
    simMinute?: number;
  }
): ActiveCustomerAgent | null {
  if (world.queueCustomerIds.length >= 4) return null;

  const profile =
    (opts?.profileId && CUSTOMER_DIVERSITY_PROFILES.find((p) => p.profileId === opts.profileId)) ||
    (opts?.archetypeId && CUSTOMER_DIVERSITY_PROFILES.find((p) => p.archetypeId === opts.archetypeId)) ||
    CUSTOMER_DIVERSITY_PROFILES[world.nextSeq % CUSTOMER_DIVERSITY_PROFILES.length];

  const chosenRecipeId =
    opts?.recipeId ?? profile.preferredRecipeIds[world.nextSeq % profile.preferredRecipeIds.length];
  const recipe = INITIAL_RECIPES.find((r) => r.recipeId === chosenRecipeId) ?? INITIAL_RECIPES[0];

  const customerId = nextId(world, 'cust');
  const orderId = nextId(world, 'ord');
  const orderNumber = 100 + world.nextSeq;
  const simMinute = opts?.simMinute ?? 465;
  const baseMaxWait = 75 * profile.patienceMultiplier;

  const slotIndex = world.queueCustomerIds.length;
  const slot = QUEUE_SLOTS[Math.min(slotIndex, QUEUE_SLOTS.length - 1)];

  const order: CustomerOrderRecord = {
    orderId,
    orderNumber,
    customerId,
    profileId: profile.profileId,
    customerName: opts?.customerName ?? profile.displayName,
    recipeId: recipe.recipeId,
    drinkName: recipe.drinkName,
    priceVND: recipe.sellingPriceVND,
    tipVND: Math.round(recipe.sellingPriceVND * profile.tipRate),
    orderState: 'Queued',
    paymentMethod: profile.preferredPaymentMethod,
    paymentState: 'Unpaid',
    paymentIdempotencyKey: `pay_${orderId}`,
    assignedDrinkItemId: null,
    queueSlotIndex: slotIndex,
    waitSeconds: 0,
    maxWaitSeconds: baseMaxWait,
    patience01: 1,
    dialogueStage: 'none',
    dialogueReplyChosen: 'none',
    qualityScore: 0,
    starsAwarded: null,
    createdAtSimMinute: simMinute,
    paidAtSimMinute: null,
    servedAtSimMinute: null,
    failureReason: null,
  };

  const agent: ActiveCustomerAgent = {
    customerId,
    citizenId: opts?.citizenId ?? null,
    profileId: profile.profileId,
    displayName: opts?.customerName ?? profile.displayName,
    archetypeId: opts?.archetypeId ?? profile.archetypeId,
    occupationLabel: profile.occupationLabel,
    personalityTag: profile.personalityTag,
    socialType: profile.socialType,
    serviceState: 'Entering',
    orderId,
    heldItemId: null,
    seatPropId: null,
    x: DOOR_ENTRY_POS.x + (slotIndex - 1.5) * 0.28,
    y: 0,
    z: DOOR_ENTRY_POS.z,
    facingY: Math.PI,
    targetX: slot.x,
    targetZ: slot.z,
    targetFacingY: slot.facingY,
    walkCycle: 0,
    sipTimer: 2.0,
    sipDuration: 0,
    totalSipsCompleted: 0,
    stateTimerSeconds: 0,
    animationName: 'Walk',
    expression: 'curious',
    lastQuote: profile.greetingLine,
    walletVND: 280000,
  };

  world.orders[orderId] = order;
  world.customers[customerId] = agent;
  world.queueCustomerIds.push(customerId);
  return agent;
}

/**
 * Multi-criteria proximity, view-cone, and AABB line-of-sight detection engine.
 */
export function detectBestCandidates(
  world: InteractionWorldState,
  px: number,
  pz: number,
  playerYaw: number,
  maxCount = 5
): InteractionDetectionCandidate[] {
  const fwdX = Math.sin(playerYaw);
  const fwdZ = Math.cos(playerYaw);
  const candidates: InteractionDetectionCandidate[] = [];
  const heldItem = world.player.heldItemId ? world.items[world.player.heldItemId] : null;
  const eyeY = 1.45;

  const scoreCandidate = (
    tx: number,
    ty: number,
    tz: number,
    range: number,
    basePriority: number
  ): { distance: number; score: number } | null => {
    const dx = tx - px;
    const dz = tz - pz;
    const distance = Math.hypot(dx, dz);
    if (distance > range) return null;
    if (!isLineOfSightClear(px, eyeY, pz, tx, ty + 0.25, tz)) return null;

    let dot = 1;
    if (distance > 0.35) {
      dot = (dx * fwdX + dz * fwdZ) / distance;
    }
    // Generous at close quarters (<1.15m), view-cone weighted beyond
    if (distance > 1.25 && dot < -0.25) return null;

    const coneBonus = (dot + 1) * 14;
    const distScore = (1 - distance / Math.max(0.5, range)) * 32;
    return { distance, score: basePriority + coneBonus + distScore };
  };

  // 1. Seated exit priority if player is currently seated
  if (world.player.seatedPropId) {
    const seat = world.seats[world.player.seatedPropId];
    if (seat) {
      candidates.push({
        id: seat.seatId,
        category: 'ChairBench',
        label: seat.label,
        primaryAction: 'Stand',
        actionLabel: 'Đứng dậy (E)',
        x: seat.x,
        y: seat.y,
        z: seat.z,
        distance: 0.2,
        priorityScore: 200,
        canExecute: true,
        blockedReason: null,
        keyHint: 'E',
      });
      return candidates;
    }
  }

  // 2. Customers (Dialogue, POS Payment, or Drink Handover)
  for (const cust of Object.values(world.customers)) {
    if (cust.serviceState === 'Leaving' || cust.serviceState === 'QueueTimeout') continue;
    const res = scoreCandidate(cust.x, 1.0, cust.z, 2.7, 92);
    if (!res) continue;

    const order = cust.orderId ? world.orders[cust.orderId] : null;
    if (heldItem && order && (cust.serviceState === 'WaitingDrink' || order.orderState === 'Paid' || order.orderState === 'Preparing' || order.orderState === 'Ready')) {
      const matchesDrink =
        heldItem.brewStage === 'finished_drink' &&
        (heldItem.orderId === order.orderId || heldItem.recipeId === order.recipeId);
      candidates.push({
        id: cust.customerId,
        category: 'HandoverObject',
        label: `${cust.displayName} · Đơn #${order.orderNumber} (${order.drinkName})`,
        primaryAction: 'Handover',
        actionLabel: matchesDrink ? `Giao ${order.drinkName} (E)` : `Kiểm tra món (${heldItem.label})`,
        x: cust.x,
        y: 1.0,
        z: cust.z,
        distance: res.distance,
        priorityScore: res.score + (matchesDrink ? 30 : 2),
        canExecute: matchesDrink,
        blockedReason: matchesDrink
          ? null
          : heldItem.brewStage !== 'finished_drink'
          ? 'Món đang cầm chưa pha hoàn chỉnh!'
          : `Khách đặt ${order.drinkName}, không khớp món đang cầm.`,
        keyHint: 'E',
      });
    } else if (order && (order.orderState === 'Queued' || order.orderState === 'Ordering')) {
      candidates.push({
        id: cust.customerId,
        category: 'CustomerDialogue',
        label: `${cust.displayName} (${cust.occupationLabel})`,
        primaryAction: order.paymentState === 'Paid' ? 'Talk' : 'TakeOrder',
        actionLabel:
          order.dialogueStage === 'none'
            ? `Chào & Nhận Order (E)`
            : order.paymentState !== 'Paid'
            ? `Thu tiền POS ${order.priceVND.toLocaleString('vi-VN')}đ (E)`
            : `Nói chuyện với ${cust.displayName} (E)`,
        x: cust.x,
        y: 1.0,
        z: cust.z,
        distance: res.distance,
        priorityScore: res.score + 20,
        canExecute: true,
        blockedReason: null,
        keyHint: 'E',
      });
    }
  }

  // 3. Placement Surfaces when holding an item
  if (heldItem) {
    for (const slot of Object.values(world.surfaceSlots)) {
      const res = scoreCandidate(slot.x, slot.y, slot.z, 2.35, 86);
      if (!res) continue;
      const validKind = slot.acceptsKinds.includes(heldItem.kind);
      const isFree = slot.occupiedByItemId === null && slot.reservedByActorId === null;
      candidates.push({
        id: slot.slotId,
        category: 'PlaceObject',
        label: slot.label,
        primaryAction: 'Place',
        actionLabel: isFree && validKind ? `Đặt lên ${slot.label} (E)` : `Vị trí bận / không hợp lệ`,
        x: slot.x,
        y: slot.y,
        z: slot.z,
        distance: res.distance,
        priorityScore: res.score + (isFree && validKind ? 18 : -25),
        canExecute: isFree && validKind,
        blockedReason: !isFree
          ? 'Bề mặt đã có vật khác đặt.'
          : !validKind
          ? `Không thể đặt ${heldItem.label} lên ${slot.label}.`
          : null,
        keyHint: 'E',
      });
    }
  }

  // 4. Physical World Items for Pickup
  for (const item of Object.values(world.items)) {
    if (item.state !== 'WorldFree' && item.state !== 'PlacedOnSurface') continue;
    const res = scoreCandidate(item.x, item.y, item.z, 2.25, heldItem ? 35 : 88);
    if (!res) continue;
    const canPick =
      !heldItem &&
      (item.ownerActorId === null || item.ownerActorId === 'player') &&
      (item.reservedByActorId === null || item.reservedByActorId === 'player');
    candidates.push({
      id: item.itemId,
      category: 'PickupObject',
      label: item.label,
      primaryAction: 'PickUp',
      actionLabel: canPick ? `Nhặt ${item.label} (E)` : `Tay đang bận / Đang được giữ`,
      x: item.x,
      y: item.y,
      z: item.z,
      distance: res.distance,
      priorityScore: res.score + (canPick ? 12 : -40),
      canExecute: canPick,
      blockedReason: heldItem
        ? 'Bạn đang cầm vật khác — nhấn G để thả hoặc đặt xuống bàn.'
        : item.reservedByActorId
        ? 'Vật phẩm đang được người khác giữ.'
        : null,
      keyHint: 'E',
    });
  }

  // 5. Barista Counter Stations
  for (const st of Object.values(world.stations)) {
    const res = scoreCandidate(st.x, st.y, st.z, st.range, 84);
    if (!res) continue;
    let action: PlayerActionType = 'OperateEspresso';
    let label = `Dùng ${st.label} (E)`;
    if (st.kind === 'CupStack') {
      action = 'TakeCup';
      label = 'Lấy ly sạch cho đơn (E)';
    } else if (st.kind === 'Grinder') {
      action = 'OperateGrinder';
      label = 'Xay hạt cà phê (E)';
    } else if (st.kind === 'EspressoMachine') {
      action = 'OperateEspresso';
      label = 'Chiết xuất Espresso / Phin (E)';
    } else if (st.kind === 'MilkSteamer') {
      action = 'SteamMilk';
      label = 'Đánh sữa / Thêm đá (E)';
    } else if (st.kind === 'SyrupRack') {
      action = 'AddSyrup';
      label = 'Hoàn thiện Syrup & Topping (E)';
    } else if (st.kind === 'PickupCounter') {
      action = 'PlaceOnPickup';
      label = heldItem ? 'Đặt món lên Quầy trả món (E)' : 'Kiểm tra Quầy trả món (E)';
    }

    const needsRepair = st.state === 'Error' || st.state === 'MaintenanceRequired' || st.conditionPct < 25;
    if (needsRepair && heldItem?.kind === 'repair_wrench') {
      action = 'Repair';
      label = `Sửa chữa ${st.label} (E)`;
    }

    candidates.push({
      id: st.stationId,
      category:
        st.kind === 'Grinder'
          ? 'Grinder'
          : st.kind === 'MilkSteamer'
          ? 'MilkSteamer'
          : st.kind === 'SyrupRack'
          ? 'SyrupToppings'
          : 'CoffeeMachine',
      label: st.label,
      primaryAction: action,
      actionLabel: needsRepair && heldItem?.kind !== 'repair_wrench' ? `${st.label} cần bảo trì!` : label,
      x: st.x,
      y: st.y,
      z: st.z,
      distance: res.distance,
      priorityScore: res.score + (needsRepair ? 14 : 6),
      canExecute: needsRepair ? heldItem?.kind === 'repair_wrench' : st.state !== 'Processing',
      blockedReason:
        needsRepair && heldItem?.kind !== 'repair_wrench'
          ? 'Máy đang lỗi/hư hỏng — cầm Bộ cờ-lê bảo trì để sửa.'
          : st.state === 'Processing'
          ? 'Máy đang vận hành...'
          : null,
      keyHint: 'E',
    });
  }

  // 6. Doors
  for (const door of Object.values(world.doors)) {
    const res = scoreCandidate(door.x, 1.1, door.z, door.range, 66);
    if (!res) continue;
    candidates.push({
      id: door.doorId,
      category: 'Door',
      label: door.label,
      primaryAction: door.isOpen ? 'CloseDoor' : 'OpenDoor',
      actionLabel: door.isOpen ? `Đóng ${door.label} (E)` : `Mở ${door.label} (E)`,
      x: door.x,
      y: 1.0,
      z: door.z,
      distance: res.distance,
      priorityScore: res.score,
      canExecute: !door.isLocked,
      blockedReason: door.isLocked ? 'Cửa đang khóa.' : null,
      keyHint: 'E',
    });
  }

  // 7. Spills & Cleaning
  for (const sp of Object.values(world.spills)) {
    if (sp.cleaned) continue;
    const res = scoreCandidate(sp.x, 0.1, sp.z, sp.range, 72);
    if (!res) continue;
    candidates.push({
      id: sp.spillId,
      category: 'CleaningTool',
      label: sp.label,
      primaryAction: 'Clean',
      actionLabel: heldItem?.kind === 'cleaning_cloth' ? 'Lau sạch sàn (E)' : 'Lau vết đổ (E)',
      x: sp.x,
      y: 0.1,
      z: sp.z,
      distance: res.distance,
      priorityScore: res.score + (heldItem?.kind === 'cleaning_cloth' ? 25 : 0),
      canExecute: true,
      blockedReason: null,
      keyHint: 'E',
    });
  }

  // 8. Storage Crates
  for (const crate of Object.values(world.storageCrates)) {
    const res = scoreCandidate(crate.x, 0.5, crate.z, crate.range, 68);
    if (!res) continue;
    candidates.push({
      id: crate.crateId,
      category: 'StorageCrate',
      label: crate.label,
      primaryAction: 'Restock',
      actionLabel:
        crate.remainingPacks > 0
          ? `Nhập kho +${crate.unitsPerRestock} (còn ${crate.remainingPacks} kiện) (E)`
          : 'Thùng dự trữ đã hết',
      x: crate.x,
      y: 0.5,
      z: crate.z,
      distance: res.distance,
      priorityScore: res.score,
      canExecute: crate.remainingPacks > 0,
      blockedReason: crate.remainingPacks <= 0 ? 'Đã dùng hết các kiện dự trữ.' : null,
      keyHint: 'E',
    });
  }

  // 9. Chairs & Park Benches
  for (const seat of Object.values(world.seats)) {
    const res = scoreCandidate(seat.x, 0.45, seat.z, seat.range, 58);
    if (!res) continue;
    const free = seat.occupiedByActorId === null && seat.reservedByActorId === null;
    candidates.push({
      id: seat.seatId,
      category: 'ChairBench',
      label: seat.label,
      primaryAction: 'Sit',
      actionLabel: free ? `Ngồi xuống ${seat.label} (E)` : 'Ghế đang có khách ngồi',
      x: seat.x,
      y: 0.45,
      z: seat.z,
      distance: res.distance,
      priorityScore: res.score,
      canExecute: free,
      blockedReason: free ? null : 'Ghế đang có người sử dụng.',
      keyHint: 'E',
    });
  }

  candidates.sort((a, b) => b.priorityScore - a.priorityScore);
  return candidates.slice(0, maxCount);
}

/**
 * Atomic single-owner Item Pickup (validates ownership, reservation, free hand).
 */
export function pickupWorldItem(
  world: InteractionWorldState,
  itemId: string,
  actorId = 'player',
  callbacks?: InteractionEngineCallbacks
): { ok: boolean; reason: string } {
  const item = world.items[itemId];
  if (!item) return { ok: false, reason: 'Không tìm thấy vật phẩm.' };

  if (actorId === 'player' && world.player.heldItemId !== null) {
    return { ok: false, reason: 'Bạn đang cầm một vật phẩm khác.' };
  }
  if (item.ownerActorId !== null && item.ownerActorId !== actorId) {
    return { ok: false, reason: 'Vật phẩm đang thuộc sở hữu của người khác.' };
  }
  if (item.reservedByActorId !== null && item.reservedByActorId !== actorId) {
    return { ok: false, reason: 'Vật phẩm đang được giữ chỗ.' };
  }
  if (item.state !== 'WorldFree' && item.state !== 'PlacedOnSurface' && item.state !== 'Targeted') {
    return { ok: false, reason: `Không thể nhặt vật phẩm ở trạng thái ${item.state}.` };
  }

  // Clear previous surface slot atomically
  if (item.surfaceSlotId && world.surfaceSlots[item.surfaceSlotId]) {
    const slot = world.surfaceSlots[item.surfaceSlotId];
    if (slot.occupiedByItemId === item.itemId) slot.occupiedByItemId = null;
    if (slot.reservedByActorId === actorId) slot.reservedByActorId = null;
  }

  item.surfaceSlotId = null;
  item.reservedByActorId = actorId;
  item.ownerActorId = actorId;
  item.state = actorId === 'player' ? 'HeldByPlayer' : 'HeldByNPC';

  if (actorId === 'player') {
    const grip = GRIP_PROFILES[item.gripType];
    world.player.heldItemId = item.itemId;
    world.player.fsmState = 'Holding';
    world.player.activeAction = null;
    world.player.activeAnimation = grip.usesTwoHands ? 'CarryTwoHands' : 'CarryOneHand';
    world.player.lastFeedback = `Đang cầm ${item.label}`;
    world.player.lastError = null;
    callbacks?.onPlayAudio?.('cup_pickup');
  }

  return { ok: true, reason: `Đã nhặt ${item.label}.` };
}

/**
 * Begin animated pickup with reservation lock so mid-animation interrupts are 100% safe.
 */
export function startAnimatedPickup(
  world: InteractionWorldState,
  itemId: string
): { ok: boolean; reason: string } {
  const item = world.items[itemId];
  if (!item) return { ok: false, reason: 'Không tìm thấy vật phẩm.' };
  if (world.player.heldItemId !== null) return { ok: false, reason: 'Tay đang cầm vật phẩm khác.' };
  if (item.ownerActorId !== null || (item.reservedByActorId !== null && item.reservedByActorId !== 'player')) {
    return { ok: false, reason: 'Vật phẩm đang bị giữ bởi người khác.' };
  }
  if (item.state !== 'WorldFree' && item.state !== 'PlacedOnSurface') {
    return { ok: false, reason: 'Vật phẩm không sẵn sàng để nhặt.' };
  }

  item.reservedByActorId = 'player';
  item.state = 'PickingUp';
  const clip = item.y < 0.45 ? PLAYER_ANIMATION_SPECS.PickupLow : item.y > 1.25 ? PLAYER_ANIMATION_SPECS.PickupHigh : PLAYER_ANIMATION_SPECS.PickupMid;

  world.player.fsmState = 'Interacting';
  world.player.activeAction = 'PickUp';
  world.player.activeAnimation = clip.name as typeof world.player.activeAnimation;
  world.player.targetId = itemId;
  world.player.targetCategory = 'PickupObject';
  world.player.actionProgress01 = 0;
  world.player.actionDurationSeconds = clip.durationSeconds;
  world.player.syncEventFired = false;
  return { ok: true, reason: 'Đang nhặt vật phẩm...' };
}

/**
 * Safely cancels any in-progress pickup/handover/machine interaction without duplication or softlock.
 */
export function cancelPlayerInteraction(world: InteractionWorldState): void {
  const p = world.player;
  if (p.fsmState === 'Interacting' && p.activeAction === 'PickUp' && p.targetId) {
    const item = world.items[p.targetId];
    if (item && item.state === 'PickingUp' && !p.syncEventFired) {
      item.reservedByActorId = null;
      item.ownerActorId = null;
      item.state = item.surfaceSlotId ? 'PlacedOnSurface' : 'WorldFree';
    }
  }

  p.activeAction = null;
  p.targetId = null;
  p.targetCategory = null;
  p.actionProgress01 = 0;
  p.actionDurationSeconds = 0;
  p.syncEventFired = false;
  p.alignTargetX = null;
  p.alignTargetZ = null;
  p.alignTargetFacingY = null;

  if (p.heldItemId && world.items[p.heldItemId]) {
    const item = world.items[p.heldItemId];
    p.fsmState = 'Holding';
    p.activeAnimation = GRIP_PROFILES[item.gripType].usesTwoHands ? 'CarryTwoHands' : 'CarryOneHand';
  } else {
    p.fsmState = 'Idle';
    p.activeAnimation = 'Idle';
  }
}

export function placeHeldItemOnSlot(
  world: InteractionWorldState,
  slotId: string,
  callbacks?: InteractionEngineCallbacks
): { ok: boolean; reason: string } {
  const heldId = world.player.heldItemId;
  if (!heldId) return { ok: false, reason: 'Bạn không cầm vật phẩm nào.' };
  const item = world.items[heldId];
  const slot = world.surfaceSlots[slotId];
  if (!item || !slot) return { ok: false, reason: 'Bề mặt đặt không tồn tại.' };

  if (slot.occupiedByItemId !== null || (slot.reservedByActorId !== null && slot.reservedByActorId !== 'player')) {
    return { ok: false, reason: `Vị trí ${slot.label} đã có vật phẩm khác.` };
  }
  if (!slot.acceptsKinds.includes(item.kind)) {
    return { ok: false, reason: `Không thể đặt ${item.label} lên ${slot.label}.` };
  }

  item.state = 'PlacedOnSurface';
  item.ownerActorId = null;
  item.reservedByActorId = null;
  item.surfaceSlotId = slot.slotId;
  item.x = slot.x;
  item.y = slot.y;
  item.z = slot.z;
  item.rotationY = slot.facingY;
  slot.occupiedByItemId = item.itemId;
  slot.reservedByActorId = null;

  world.player.heldItemId = null;
  world.player.fsmState = 'Idle';
  world.player.activeAction = null;
  world.player.activeAnimation = 'Idle';
  world.player.lastFeedback = `Đã đặt ${item.label} lên ${slot.label}`;
  world.player.lastError = null;

  // If placed onto pickup counter & ready for a queued customer, notify
  if (slot.zone === 'counter_pickup' && item.orderId && world.orders[item.orderId]) {
    const ord = world.orders[item.orderId];
    if (item.brewStage === 'finished_drink') {
      ord.orderState = 'Ready';
    }
  }

  callbacks?.onPlayAudio?.('cup_place');
  return { ok: true, reason: `Đã đặt ${item.label} lên ${slot.label}.` };
}

export function dropHeldItem(
  world: InteractionWorldState,
  px: number,
  pz: number,
  playerYaw: number,
  callbacks?: InteractionEngineCallbacks
): { ok: boolean; reason: string } {
  const heldId = world.player.heldItemId;
  if (!heldId) return { ok: false, reason: 'Không có vật phẩm để thả.' };
  const item = world.items[heldId];
  if (!item) {
    world.player.heldItemId = null;
    world.player.fsmState = 'Idle';
    return { ok: false, reason: 'Dữ liệu vật phẩm không tồn tại.' };
  }

  const dropX = Math.max(-52, Math.min(54, px + Math.sin(playerYaw) * 0.65));
  const dropZ = Math.max(-40, Math.min(38, pz + Math.cos(playerYaw) * 0.65));

  item.state = 'WorldFree';
  item.ownerActorId = null;
  item.reservedByActorId = null;
  item.surfaceSlotId = null;
  item.x = dropX;
  item.y = 0.02;
  item.z = dropZ;
  item.rotationY = playerYaw;

  world.player.heldItemId = null;
  world.player.fsmState = 'Idle';
  world.player.activeAction = null;
  world.player.activeAnimation = 'Idle';
  world.player.lastFeedback = `Đã thả ${item.label}`;
  callbacks?.onPlayAudio?.('item_drop');
  return { ok: true, reason: `Đã thả ${item.label}.` };
}

/**
 * Customer Dialogue Response + Patience/Affinity/Tip tuning
 */
export function respondToCustomerDialogue(
  world: InteractionWorldState,
  customerId: string,
  replyChoice: 'friendly' | 'fast' | 'upsell',
  callbacks?: InteractionEngineCallbacks
): { ok: boolean; message: string } {
  const cust = world.customers[customerId];
  if (!cust || !cust.orderId) return { ok: false, message: 'Khách không có đơn đang chờ.' };
  const order = world.orders[cust.orderId];
  if (!order) return { ok: false, message: 'Không tìm thấy đơn hàng.' };

  const profile = CUSTOMER_DIVERSITY_PROFILES.find((p) => p.profileId === cust.profileId);
  order.dialogueStage = 'reply_applied';
  order.dialogueReplyChosen = replyChoice;
  if (order.orderState === 'Queued') {
    order.orderState = 'Ordering';
  }
  cust.serviceState = 'Ordering';

  if (replyChoice === 'friendly') {
    order.waitSeconds = Math.max(0, order.waitSeconds - 10);
    order.tipVND += 3000;
    cust.expression = 'happy';
    cust.lastQuote = profile?.orderLines[0] ?? `Cảm ơn bạn nhiệt tình quá! Cho mình ${order.drinkName} nhé.`;
  } else if (replyChoice === 'fast') {
    order.waitSeconds = Math.max(0, order.waitSeconds - 5);
    cust.expression = 'focused';
    cust.lastQuote = `Ok, làm giúp mình ${order.drinkName} thật nhanh nha!`;
  } else {
    order.tipVND += 5000;
    cust.expression = 'delighted';
    cust.lastQuote = `Gợi ý hay đó! Giữ giúp mình ${order.drinkName} chuẩn vị quán nhé!`;
  }

  callbacks?.onPlayAudio?.('npc_greet');
  return { ok: true, message: cust.lastQuote };
}

/**
 * Idempotent POS Payment Validation & Revenue Recording
 */
export function processOrderPayment(
  world: InteractionWorldState,
  orderId: string,
  method: PaymentMethod,
  callbacks?: InteractionEngineCallbacks,
  opts?: { simulateGatewayFailure?: boolean }
): { ok: boolean; message: string } {
  const order = world.orders[orderId];
  if (!order) return { ok: false, message: 'Không tìm thấy đơn hàng.' };

  if (order.paymentState === 'Paid' || world.processedPaymentKeys.includes(order.paymentIdempotencyKey)) {
    return { ok: false, message: 'Đơn hàng này đã được thanh toán trước đó (chống trừ tiền trùng).' };
  }

  const cust = world.customers[order.customerId];
  if (!cust) return { ok: false, message: 'Khách hàng không còn ở quầy.' };

  order.paymentMethod = method;
  order.paymentState = 'Processing';

  if (opts?.simulateGatewayFailure || cust.walletVND < order.priceVND) {
    order.paymentState = 'Failed';
    order.failureReason =
      cust.walletVND < order.priceVND
        ? 'Số dư ví khách không đủ thanh toán.'
        : 'Cổng thanh toán gặp sự cố — hãy thử lại bằng Tiền mặt hoặc Quẹt thẻ.';
    return { ok: false, message: order.failureReason };
  }

  // Charge wallet & notify App economy atomically
  cust.walletVND -= order.priceVND;
  world.processedPaymentKeys.push(order.paymentIdempotencyKey);
  order.paymentState = 'Paid';
  order.orderState = 'Paid';
  order.paidAtSimMinute = callbacks?.getCurrentSimMinute?.() ?? 465;
  order.failureReason = null;

  world.totalRevenueFromServiceVND += order.priceVND;
  callbacks?.addShopRevenueVND(
    order.priceVND,
    0,
    `POS #${order.orderNumber} (${method}) — ${order.drinkName}`,
    order.paymentIdempotencyKey
  );

  cust.serviceState = 'WaitingDrink';
  cust.animationName = method === 'Cash' ? 'PayHandCash' : 'PayTapCard';
  cust.stateTimerSeconds = 0.7;
  cust.expression = 'happy';
  cust.lastQuote = `Đã thanh toán ${order.priceVND.toLocaleString('vi-VN')}đ (${method}). Mình đợi đồ uống nhé!`;

  callbacks?.onPlayAudio?.(method === 'Cash' ? 'cash_register' : 'pos_beep');
  return { ok: true, message: `Thanh toán thành công #${order.orderNumber} (${method}).` };
}

/**
 * Pick the earliest active paid/preparing order needing preparation
 */
function findNextActivePrepOrder(world: InteractionWorldState, preferredOrderId?: string): CustomerOrderRecord | null {
  if (preferredOrderId && world.orders[preferredOrderId]) {
    const o = world.orders[preferredOrderId];
    if (o.paymentState === 'Paid' && (o.orderState === 'Paid' || o.orderState === 'Preparing')) return o;
  }
  const active = Object.values(world.orders)
    .filter((o) => o.paymentState === 'Paid' && (o.orderState === 'Paid' || o.orderState === 'Preparing'))
    .sort((a, b) => a.createdAtSimMinute - b.createdAtSimMinute);
  return active[0] ?? null;
}

/**
 * Physical 3D Barista Counter Station Operations synced with Recipes & Ingredients
 */
export function operateBaristaStation(
  world: InteractionWorldState,
  stationId: string,
  callbacks: InteractionEngineCallbacks,
  preferredOrderId?: string
): { ok: boolean; reason: string; itemId?: string } {
  const station = world.stations[stationId];
  if (!station) return { ok: false, reason: 'Không tìm thấy trạm pha chế.' };

  const heldId = world.player.heldItemId;
  const heldItem = heldId ? world.items[heldId] : null;

  // Handle repair if machine is broken or needs maintenance
  if (station.state === 'Error' || station.state === 'MaintenanceRequired' || station.conditionPct < 25) {
    if (heldItem?.kind === 'repair_wrench') {
      station.conditionPct = 100;
      station.state = 'Ready';
      station.errorReason = null;
      world.totalRepairsCompleted += 1;
      callbacks.onPlayAudio?.('repair_wrench');
      return { ok: true, reason: `Đã bảo trì & khôi phục ${station.label} (100%).` };
    }
    station.state = station.conditionPct < 25 ? 'MaintenanceRequired' : 'Error';
    station.errorReason = `${station.label} đang gặp sự cố / xuống cấp (${Math.round(station.conditionPct)}%).`;
    return { ok: false, reason: station.errorReason };
  }

  if (station.state === 'Processing') {
    return { ok: false, reason: `${station.label} đang hoạt động...` };
  }

  const ingredients = callbacks.getIngredients();

  // 1. CUP STACK: spawn fresh cup bound to earliest paid order (or practice cup)
  if (station.kind === 'CupStack') {
    if (heldItem) return { ok: false, reason: 'Tay đang bận — hãy đặt vật đang cầm xuống trước khi lấy ly mới.' };

    const targetOrder = findNextActivePrepOrder(world, preferredOrderId);
    const cupId = nextId(world, 'cup');
    const recipe = targetOrder
      ? INITIAL_RECIPES.find((r) => r.recipeId === targetOrder.recipeId)
      : INITIAL_RECIPES[0];

    const isPastry = recipe?.recipeId === 'recipe_croissant';
    const newCup: PhysicalWorldItem = {
      itemId: cupId,
      kind: isPastry ? 'pastry_plate' : 'cup_empty',
      label: targetOrder
        ? `${isPastry ? 'Đĩa' : 'Ly'} đơn #${targetOrder.orderNumber} (${recipe?.drinkName ?? 'Cà phê'})`
        : 'Ly sứ Brew & Dream sạch',
      gripType: isPastry ? 'PlateGrip' : 'CupGrip',
      state: 'HeldByPlayer',
      ownerActorId: 'player',
      reservedByActorId: 'player',
      surfaceSlotId: null,
      x: station.x,
      y: station.y,
      z: station.z,
      rotationY: 0,
      recipeId: recipe?.recipeId ?? 'recipe_cf_suada',
      orderId: targetOrder?.orderId,
      customerId: targetOrder?.customerId,
      brewStage: 'empty_cup',
      qualityScore: 0,
      contentsMl: 0,
      maxMl: isPastry ? 0 : 280,
      createdAtSimMinute: callbacks.getCurrentSimMinute(),
    };

    world.items[cupId] = newCup;
    world.player.heldItemId = cupId;
    world.player.fsmState = 'Holding';
    world.player.activeAnimation = 'CarryOneHand';
    if (targetOrder) {
      targetOrder.orderState = 'Preparing';
      targetOrder.assignedDrinkItemId = cupId;
    }
    callbacks.onPlayAudio?.('cup_pickup');
    return { ok: true, reason: `Đã lấy ${newCup.label}.`, itemId: cupId };
  }

  // 2. PICKUP COUNTER: place finished drink or pick up from pickup slot
  if (station.kind === 'PickupCounter') {
    const pickupSlot =
      world.surfaceSlots.slot_counter_pickup_1.occupiedByItemId === null
        ? world.surfaceSlots.slot_counter_pickup_1
        : world.surfaceSlots.slot_counter_pickup_2.occupiedByItemId === null
        ? world.surfaceSlots.slot_counter_pickup_2
        : null;
    if (heldItem) {
      if (!pickupSlot) return { ok: false, reason: 'Quầy trả món đã đầy.' };
      return placeHeldItemOnSlot(world, pickupSlot.slotId, callbacks);
    }
    const existingItemId =
      world.surfaceSlots.slot_counter_pickup_1.occupiedByItemId ??
      world.surfaceSlots.slot_counter_pickup_2.occupiedByItemId;
    if (existingItemId) {
      return pickupWorldItem(world, existingItemId, 'player', callbacks);
    }
    return { ok: false, reason: 'Quầy trả món đang trống.' };
  }

  // 3. BREWING MACHINES (Grinder -> Espresso -> Steamer -> Syrup)
  if (!heldItem) {
    return { ok: false, reason: `Hãy cầm ly/đĩa để sử dụng ${station.label}.` };
  }

  const recipe =
    INITIAL_RECIPES.find((r) => r.recipeId === (heldItem.recipeId ?? 'recipe_cf_suada')) ?? INITIAL_RECIPES[0];

  // Check recipe ingredient stock when grinding / starting extraction
  if (station.kind === 'Grinder') {
    const robustaStep = recipe.craftingSteps.find((s) => s.requiredIngredientId === 'ing_robusta');
    const neededRobusta = robustaStep?.targetAmount ?? 15;
    if (robustaStep && (ingredients.ing_robusta ?? 0) < neededRobusta) {
      station.state = 'OutOfResources';
      station.errorReason = 'Thiếu Hạt Cà Phê Robusta trong kho!';
      return { ok: false, reason: station.errorReason };
    }
    heldItem.kind = 'cup_ground';
    heldItem.brewStage = 'ground_dosed';
    heldItem.qualityScore = Math.max(heldItem.qualityScore ?? 0, 40);
    station.conditionPct = Math.max(0, station.conditionPct - 1.5);
    station.state = 'Completed';
    world.player.activeAnimation = 'OperateGrinder';
    callbacks.onPlayAudio?.('grinder_run');
    return { ok: true, reason: `Đã xay & đong cà phê vào ${heldItem.label}.`, itemId: heldItem.itemId };
  }

  if (station.kind === 'EspressoMachine') {
    for (const step of recipe.craftingSteps) {
      if ((ingredients[step.requiredIngredientId] ?? 0) < step.targetAmount) {
        station.state = 'OutOfResources';
        station.errorReason = `Hết nguyên liệu ${step.requiredIngredientId} để pha ${recipe.drinkName}!`;
        return { ok: false, reason: station.errorReason };
      }
    }
    const consumed = callbacks.consumeIngredients(recipe.recipeId);
    if (!consumed) {
      station.state = 'OutOfResources';
      station.errorReason = `Kho nguyên liệu không đủ cho ${recipe.drinkName}.`;
      return { ok: false, reason: station.errorReason };
    }

    heldItem.brewStage = 'espresso_extracted';
    heldItem.contentsMl = Math.max(heldItem.contentsMl, 140);
    heldItem.qualityScore = Math.min(100, Math.max(76, (heldItem.qualityScore ?? 45) + 38));
    station.conditionPct = Math.max(0, station.conditionPct - 2.0);
    station.state = 'Completed';
    world.player.activeAnimation = 'OperateEspresso';
    callbacks.onPlayAudio?.('espresso_pull');

    // Non-milk drinks (Đen phin, Trà đào, Croissant) can complete cleanly here or get topping polish
    if (recipe.recipeId === 'recipe_cf_den_phin' || recipe.recipeId === 'recipe_croissant') {
      heldItem.kind = recipe.recipeId === 'recipe_croissant' ? 'pastry_plate' : 'drink_cup';
      heldItem.brewStage = 'finished_drink';
      heldItem.contentsMl = recipe.recipeId === 'recipe_croissant' ? 0 : 240;
      heldItem.maxMl = recipe.recipeId === 'recipe_croissant' ? 0 : 240;
      heldItem.qualityScore = Math.max(88, heldItem.qualityScore ?? 88);
      if (heldItem.orderId && world.orders[heldItem.orderId]) {
        world.orders[heldItem.orderId].orderState = 'Ready';
        world.orders[heldItem.orderId].qualityScore = heldItem.qualityScore;
      }
      return {
        ok: true,
        reason: `${recipe.drinkName} đã hoàn tất (${heldItem.qualityScore} điểm) — sẵn sàng giao khách!`,
        itemId: heldItem.itemId,
      };
    }

    return { ok: true, reason: `Đã chiết xuất cốt ${recipe.drinkName}. Tiếp tục đánh sữa/hoàn thiện.`, itemId: heldItem.itemId };
  }

  if (station.kind === 'MilkSteamer') {
    if (heldItem.brewStage !== 'espresso_extracted' && heldItem.brewStage !== 'ground_dosed') {
      return { ok: false, reason: 'Hãy chiết xuất cà phê/trà trước khi đánh sữa.' };
    }
    heldItem.brewStage = 'steamed_milk';
    heldItem.contentsMl = 240;
    heldItem.qualityScore = Math.min(100, (heldItem.qualityScore ?? 70) + 14);
    station.conditionPct = Math.max(0, station.conditionPct - 1.2);
    station.state = 'Completed';
    world.player.activeAnimation = 'SteamMilk';
    callbacks.onPlayAudio?.('steam_milk');
    return { ok: true, reason: `Đã rót sữa & tạo bọt mịn cho ${recipe.drinkName}.`, itemId: heldItem.itemId };
  }

  if (station.kind === 'SyrupRack') {
    if (heldItem.brewStage === 'empty_cup') {
      return { ok: false, reason: 'Ly đang trống — hãy pha chế cốt đồ uống trước khi thêm topping!' };
    }
    heldItem.kind = recipe.recipeId === 'recipe_croissant' ? 'pastry_plate' : 'drink_cup';
    heldItem.brewStage = 'finished_drink';
    heldItem.contentsMl = recipe.recipeId === 'recipe_croissant' ? 0 : 280;
    heldItem.maxMl = recipe.recipeId === 'recipe_croissant' ? 0 : 280;
    heldItem.qualityScore = Math.min(100, Math.max(90, (heldItem.qualityScore ?? 80) + 12));
    station.state = 'Completed';
    world.player.activeAnimation = 'PourDrink';
    callbacks.onPlayAudio?.('syrup_pump');

    if (heldItem.orderId && world.orders[heldItem.orderId]) {
      world.orders[heldItem.orderId].orderState = 'Ready';
      world.orders[heldItem.orderId].qualityScore = heldItem.qualityScore;
    }
    return {
      ok: true,
      reason: `Hoàn tất ${recipe.drinkName} (${heldItem.qualityScore}/100)! Mang đến khách để giao món.`,
      itemId: heldItem.itemId,
    };
  }

  return { ok: false, reason: 'Thao tác trạm chưa được hỗ trợ.' };
}

/**
 * Validates and executes physical drink handover from Player -> Customer,
 * then reserves an available seat so the customer walks over & sips cleanly.
 */
export function handoverDrinkToCustomer(
  world: InteractionWorldState,
  customerId: string,
  callbacks?: InteractionEngineCallbacks
): { ok: boolean; reason: string; stars?: number } {
  const heldId = world.player.heldItemId;
  if (!heldId) return { ok: false, reason: 'Bạn không cầm đồ uống nào trên tay để giao.' };

  const item = world.items[heldId];
  const cust = world.customers[customerId];
  if (!item || !cust) return { ok: false, reason: 'Không tìm thấy món hoặc khách hàng.' };

  const order = cust.orderId ? world.orders[cust.orderId] : null;
  if (!order) return { ok: false, reason: `${cust.displayName} hiện không có đơn đặt món.` };

  if (item.brewStage !== 'finished_drink' || (item.qualityScore ?? 0) <= 0) {
    return { ok: false, reason: 'Ly đồ uống chưa pha hoàn chỉnh — không thể giao cho khách!' };
  }

  if (item.orderId && item.orderId !== order.orderId) {
    return { ok: false, reason: `Nhầm đơn! Ly này dành cho đơn khác, không phải ${cust.displayName}.` };
  }

  if (item.recipeId && item.recipeId !== order.recipeId) {
    return { ok: false, reason: `Sai món! ${cust.displayName} đặt ${order.drinkName}.` };
  }

  if (order.paymentState !== 'Paid') {
    return { ok: false, reason: `${cust.displayName} chưa thanh toán tại POS!` };
  }

  // Atomic transfer: Player -> Customer
  world.player.heldItemId = null;
  world.player.fsmState = 'Idle';
  world.player.activeAction = null;
  world.player.activeAnimation = 'HandoverDrink';

  item.state = 'HeldByNPC';
  item.ownerActorId = cust.customerId;
  item.reservedByActorId = cust.customerId;
  item.surfaceSlotId = null;
  item.orderId = order.orderId;
  item.customerId = cust.customerId;

  // Star rating evaluation from wait patience + quality + dialogue
  const patienceBonus = order.patience01 >= 0.55 ? 1 : 0;
  const qualityBonus = (item.qualityScore ?? 88) >= 88 ? 1 : 0;
  const dialogueBonus = order.dialogueReplyChosen === 'friendly' || order.dialogueReplyChosen === 'upsell' ? 1 : 0;
  const stars = Math.min(5, Math.max(2, 2 + patienceBonus + qualityBonus + dialogueBonus));

  order.orderState = 'Served';
  order.assignedDrinkItemId = item.itemId;
  order.starsAwarded = stars;
  order.servedAtSimMinute = callbacks?.getCurrentSimMinute?.() ?? 470;
  world.completedOrdersCount += 1;

  if (stars >= 4 && order.tipVND > 0) {
    world.totalTipsFromServiceVND += order.tipVND;
    callbacks?.addShopRevenueVND(
      0,
      order.tipVND,
      `Tip hài lòng ${stars}★ từ ${cust.displayName}`,
      `tip_${order.orderId}`
    );
  }

  const profile = CUSTOMER_DIVERSITY_PROFILES.find((p) => p.profileId === cust.profileId);
  const feedbackQuote = stars >= 4 ? profile?.satisfiedLine ?? 'Tuyệt vời!' : 'Cảm ơn quán nhé.';
  callbacks?.recordOrderEvaluation(order, stars, feedbackQuote);

  // Reserve a free Brew & Dream seat cleanly (anti-collision between multiple NPCs)
  const seatCandidates = Object.values(world.seats).filter(
    (s) =>
      s.buildingId === 'bld_brew_dream' &&
      s.occupiedByActorId === null &&
      s.reservedByActorId === null
  );
  seatCandidates.sort((a, b) => {
    const prefIndoor = profile?.prefersIndoorSeat ?? true;
    const aPref = (a.zone === 'indoor') === prefIndoor ? 0 : 1;
    const bPref = (b.zone === 'indoor') === prefIndoor ? 0 : 1;
    return aPref - bPref;
  });

  const chosenSeat = seatCandidates[0] ?? null;
  cust.heldItemId = item.itemId;
  cust.lastQuote = feedbackQuote;
  cust.expression = stars >= 5 ? 'delighted' : 'happy';
  cust.animationName = 'ReceiveDrink';
  cust.stateTimerSeconds = 1.0;

  if (chosenSeat) {
    chosenSeat.reservedByActorId = cust.customerId;
    cust.seatPropId = chosenSeat.seatId;
    cust.serviceState = 'WalkingToSeat';
    cust.targetX = chosenSeat.x;
    cust.targetZ = chosenSeat.z;
    cust.targetFacingY = chosenSeat.facingY;
  } else {
    // Takeaway if all seats are occupied
    cust.serviceState = 'Finishing';
    cust.targetX = DOOR_EXIT_POS.x;
    cust.targetZ = DOOR_EXIT_POS.z;
    cust.stateTimerSeconds = 1.5;
  }

  recomputeQueuePositions(world);
  callbacks?.onPlayAudio?.('drink_serve');
  return { ok: true, reason: `Đã giao ${order.drinkName} cho ${cust.displayName} (${stars}★)!`, stars };
}

/**
 * Executes high-level interaction on doors, seats, spills, crates, or stations
 */
export function executeCandidateInteraction(
  world: InteractionWorldState,
  candidate: InteractionDetectionCandidate,
  callbacks: InteractionEngineCallbacks
): { ok: boolean; message: string } {
  if (!candidate.canExecute && candidate.blockedReason) {
    world.player.lastError = candidate.blockedReason;
    return { ok: false, message: candidate.blockedReason };
  }

  if (candidate.primaryAction === 'PickUp') {
    const res = pickupWorldItem(world, candidate.id, 'player', callbacks);
    return { ok: res.ok, message: res.reason };
  }

  if (candidate.primaryAction === 'Place') {
    const res = placeHeldItemOnSlot(world, candidate.id, callbacks);
    return { ok: res.ok, message: res.reason };
  }

  if (candidate.primaryAction === 'Handover') {
    const res = handoverDrinkToCustomer(world, candidate.id, callbacks);
    return { ok: res.ok, message: res.reason };
  }

  if (
    candidate.primaryAction === 'TakeCup' ||
    candidate.primaryAction === 'OperateGrinder' ||
    candidate.primaryAction === 'OperateEspresso' ||
    candidate.primaryAction === 'SteamMilk' ||
    candidate.primaryAction === 'AddSyrup' ||
    candidate.primaryAction === 'PlaceOnPickup' ||
    candidate.primaryAction === 'Repair'
  ) {
    const res = operateBaristaStation(world, candidate.id, callbacks);
    return { ok: res.ok, message: res.reason };
  }

  if (candidate.primaryAction === 'OpenDoor' || candidate.primaryAction === 'CloseDoor') {
    const door = world.doors[candidate.id];
    if (!door || door.isLocked) return { ok: false, message: 'Cửa đang khóa.' };
    door.isOpen = !door.isOpen;
    world.player.activeAnimation = door.isOpen ? 'OpenDoor' : 'CloseDoor';
    callbacks.onPlayAudio?.(door.isOpen ? 'door_open' : 'door_close');
    return { ok: true, message: door.isOpen ? `Đã mở ${door.label}.` : `Đã đóng ${door.label}.` };
  }

  if (candidate.primaryAction === 'Sit') {
    const seat = world.seats[candidate.id];
    if (!seat || seat.occupiedByActorId || seat.reservedByActorId) {
      return { ok: false, message: 'Ghế không trống.' };
    }
    seat.occupiedByActorId = 'player';
    world.player.seatedPropId = seat.seatId;
    world.player.activeAnimation = 'Sit';
    callbacks.onPlayAudio?.('chair_sit');
    return { ok: true, message: `Đã ngồi xuống ${seat.label}.` };
  }

  if (candidate.primaryAction === 'Stand') {
    const seatId = world.player.seatedPropId;
    if (seatId && world.seats[seatId]) {
      world.seats[seatId].occupiedByActorId = null;
    }
    world.player.seatedPropId = null;
    world.player.activeAnimation = 'Stand';
    callbacks.onPlayAudio?.('chair_sit');
    return { ok: true, message: 'Đã đứng dậy.' };
  }

  if (candidate.primaryAction === 'Clean') {
    const spill = world.spills[candidate.id];
    if (!spill || spill.cleaned) return { ok: false, message: 'Vết bẩn đã được dọn.' };
    spill.cleaned = true;
    spill.severity01 = 0;
    world.totalCleanedSpills += 1;
    callbacks.onPlayAudio?.('clean_wipe');
    return { ok: true, message: 'Đã lau sạch vết đổ! Quán sáng bóng trở lại.' };
  }

  if (candidate.primaryAction === 'Restock') {
    const crate = world.storageCrates[candidate.id];
    if (!crate || crate.remainingPacks <= 0) {
      return { ok: false, message: 'Thùng dự trữ đã hết.' };
    }
    crate.remainingPacks -= 1;
    callbacks.addIngredientStock(crate.ingredientId, crate.unitsPerRestock);
    callbacks.onPlayAudio?.('cup_place');
    return {
      ok: true,
      message: `Đã nhập +${crate.unitsPerRestock} từ ${crate.label} (còn ${crate.remainingPacks} kiện).`,
    };
  }

  return { ok: false, message: 'Hành động chưa xử lý.' };
}

/**
 * Main per-frame Interaction World simulation step (Doors, Animated Player FSM, Customer Queue/Seating/Sipping).
 */
export function stepInteractionWorld(
  world: InteractionWorldState,
  dt: number,
  callbacks?: InteractionEngineCallbacks
): void {
  const safeDt = Math.min(0.1, Math.max(0.001, dt));

  // 1. Update Hinged Doors smoothly
  for (const door of Object.values(world.doors)) {
    const targetProg = door.isOpen ? 1 : 0;
    const step = safeDt * 3.2;
    if (door.openProgress01 < targetProg) {
      door.openProgress01 = Math.min(1, door.openProgress01 + step);
    } else if (door.openProgress01 > targetProg) {
      door.openProgress01 = Math.max(0, door.openProgress01 - step);
    }
    door.currentYaw = door.closedYaw + (door.openYaw - door.closedYaw) * door.openProgress01;
  }

  // 2. Step Animated Player Interaction FSM (sync point + fallback completion)
  const p = world.player;
  if (p.fsmState === 'Interacting' && p.activeAction) {
    const dur = Math.max(0.2, p.actionDurationSeconds);
    p.actionProgress01 = Math.min(1.2, p.actionProgress01 + safeDt / dur);

    if (!p.syncEventFired && p.actionProgress01 >= 0.55) {
      p.syncEventFired = true;
      if (p.activeAction === 'PickUp' && p.targetId) {
        pickupWorldItem(world, p.targetId, 'player', callbacks);
      }
    }

    if (p.actionProgress01 >= 1.0) {
      p.activeAction = null;
      p.targetId = null;
      p.actionProgress01 = 0;
      p.fsmState = p.heldItemId ? 'Holding' : 'Idle';
      p.activeAnimation = p.heldItemId ? 'CarryOneHand' : 'Idle';
    }
  }

  // 3. Step Customers (Entering -> WalkingToQueue -> Queuing/Patience -> WalkingToSeat -> SeatedSipping -> Leaving)
  const removeCustomerIds: string[] = [];
  for (const cust of Object.values(world.customers)) {
    const order = cust.orderId ? world.orders[cust.orderId] : null;

    if (
      cust.serviceState === 'Entering' ||
      cust.serviceState === 'WalkingToQueue' ||
      cust.serviceState === 'WalkingToSeat' ||
      cust.serviceState === 'Leaving' ||
      cust.serviceState === 'QueueTimeout'
    ) {
      const dx = cust.targetX - cust.x;
      const dz = cust.targetZ - cust.z;
      const dist = Math.hypot(dx, dz);
      const spd = cust.serviceState === 'Leaving' || cust.serviceState === 'QueueTimeout' ? 1.85 : 1.5;

      if (dist > 0.08) {
        const step = Math.min(dist, spd * safeDt);
        cust.x += (dx / dist) * step;
        cust.z += (dz / dist) * step;
        cust.facingY = Math.atan2(dx, dz);
        cust.walkCycle += safeDt * 7.2;
        cust.animationName = 'Walk';
      } else {
        cust.x = cust.targetX;
        cust.z = cust.targetZ;
        cust.facingY = cust.targetFacingY;

        if (cust.serviceState === 'Entering' || cust.serviceState === 'WalkingToQueue') {
          cust.serviceState = 'Queuing';
          cust.animationName = 'QueueStand';
        } else if (cust.serviceState === 'WalkingToSeat') {
          cust.serviceState = 'SeatedSipping';
          cust.animationName = 'SitDown';
          cust.sipTimer = 1.6;
          cust.sipDuration = 0;
          if (cust.seatPropId && world.seats[cust.seatPropId]) {
            world.seats[cust.seatPropId].reservedByActorId = null;
            world.seats[cust.seatPropId].occupiedByActorId = cust.customerId;
          }
        } else if (cust.serviceState === 'Leaving' || cust.serviceState === 'QueueTimeout') {
          removeCustomerIds.push(cust.customerId);
        }
      }
    }

    // Patience tick while waiting in queue / waiting for drink
    if (
      order &&
      (cust.serviceState === 'Queuing' ||
        cust.serviceState === 'Ordering' ||
        cust.serviceState === 'WaitingPayment' ||
        cust.serviceState === 'WaitingDrink')
    ) {
      order.waitSeconds += safeDt;
      order.patience01 = Math.max(0, 1 - order.waitSeconds / Math.max(1, order.maxWaitSeconds));
      if (order.patience01 < 0.25) {
        cust.expression = 'annoyed';
        cust.animationName = 'QueueImpatientShift';
      } else if (order.patience01 < 0.5) {
        cust.expression = 'impatient';
        cust.animationName = 'QueueImpatientShift';
      } else {
        cust.animationName = 'QueueStand';
      }

      if (order.waitSeconds >= order.maxWaitSeconds) {
        order.orderState = 'Expired';
        order.failureReason = 'Khách chờ quá lâu và đã rời đi.';
        cust.serviceState = 'QueueTimeout';
        cust.expression = 'annoyed';
        cust.targetX = DOOR_EXIT_POS.x;
        cust.targetZ = DOOR_EXIT_POS.z;
        cust.lastQuote =
          CUSTOMER_DIVERSITY_PROFILES.find((pr) => pr.profileId === cust.profileId)?.impatientLine ??
          'Chờ lâu quá, mình qua quán khác vậy!';
        recomputeQueuePositions(world);
      }
    }

    // Seated Sipping consumption loop (depletes contentsMl down to 0, then leaves cleanly)
    if (cust.serviceState === 'SeatedSipping') {
      const heldItem = cust.heldItemId ? world.items[cust.heldItemId] : null;
      if (cust.sipDuration > 0) {
        cust.sipDuration = Math.max(0, cust.sipDuration - safeDt * 0.85);
        cust.animationName = 'SipDrink';
      } else {
        cust.sipTimer -= safeDt;
        cust.animationName = 'SitDown';
        if (cust.sipTimer <= 0) {
          cust.sipDuration = 1.0;
          cust.sipTimer = 2.4;
          cust.totalSipsCompleted += 1;
          callbacks?.onPlayAudio?.('sip_slurp');

          if (heldItem) {
            if (heldItem.maxMl > 0) {
              heldItem.contentsMl = Math.max(0, heldItem.contentsMl - 75);
            }
          }

          if (!heldItem || (heldItem.maxMl > 0 && heldItem.contentsMl <= 0) || cust.totalSipsCompleted >= 4) {
            // Finished drink! Release seat & walk out
            if (heldItem) {
              heldItem.state = 'Consumed';
              heldItem.ownerActorId = null;
              heldItem.reservedByActorId = null;
              heldItem.isTrash = true;
            }
            cust.heldItemId = null;
            if (order) order.orderState = 'Completed';
            if (cust.seatPropId && world.seats[cust.seatPropId]) {
              world.seats[cust.seatPropId].occupiedByActorId = null;
              world.seats[cust.seatPropId].reservedByActorId = null;
            }
            cust.seatPropId = null;
            cust.serviceState = 'Finishing';
            cust.stateTimerSeconds = 0.85;
            cust.animationName = 'WaveGoodbye';
          }
        }
      }
    }

    if (cust.serviceState === 'Finishing') {
      cust.stateTimerSeconds -= safeDt;
      if (cust.stateTimerSeconds <= 0) {
        cust.serviceState = 'Leaving';
        cust.targetX = DOOR_EXIT_POS.x;
        cust.targetZ = DOOR_EXIT_POS.z;
        cust.animationName = 'Walk';
      }
    }

    // Sync held NPC drink position to NPC location
    if (cust.heldItemId && world.items[cust.heldItemId]) {
      const it = world.items[cust.heldItemId];
      it.x = cust.x + Math.sin(cust.facingY) * 0.28;
      it.y = cust.serviceState === 'SeatedSipping' ? 0.92 : 1.05;
      it.z = cust.z + Math.cos(cust.facingY) * 0.28;
    }
  }

  for (const cid of removeCustomerIds) {
    const cust = world.customers[cid];
    if (cust?.seatPropId && world.seats[cust.seatPropId]) {
      world.seats[cust.seatPropId].occupiedByActorId = null;
      world.seats[cust.seatPropId].reservedByActorId = null;
    }
    delete world.customers[cid];
  }
}

/**
 * Save/Load v5 sanitization: safely recovers interrupted pickups, handovers, and reservations
 * without duplicating objects or breaking order payment idempotency.
 */
export function sanitizeInteractionWorldOnLoad(
  incoming?: Partial<InteractionWorldState> | null
): InteractionWorldState {
  const base = createInitialInteractionWorldState();
  if (!incoming || typeof incoming !== 'object') return base;

  const merged: InteractionWorldState = {
    ...base,
    ...incoming,
    player: { ...base.player, ...(incoming.player ?? {}) },
    items: { ...base.items, ...(incoming.items ?? {}) },
    surfaceSlots: { ...base.surfaceSlots, ...(incoming.surfaceSlots ?? {}) },
    stations: { ...base.stations, ...(incoming.stations ?? {}) },
    orders: { ...(incoming.orders ?? {}) },
    customers: { ...(incoming.customers ?? {}) },
    doors: { ...base.doors, ...(incoming.doors ?? {}) },
    seats: { ...base.seats, ...(incoming.seats ?? {}) },
    spills: { ...base.spills, ...(incoming.spills ?? {}) },
    storageCrates: { ...base.storageCrates, ...(incoming.storageCrates ?? {}) },
    queueCustomerIds: Array.isArray(incoming.queueCustomerIds) ? [...incoming.queueCustomerIds] : [],
    processedPaymentKeys: Array.isArray(incoming.processedPaymentKeys)
      ? [...incoming.processedPaymentKeys]
      : [],
  };

  // Recover any mid-pickup / mid-animation states safely
  if (merged.player.fsmState === 'Interacting') {
    if (merged.player.heldItemId && merged.items[merged.player.heldItemId]) {
      merged.player.fsmState = 'Holding';
      merged.player.activeAnimation = 'CarryOneHand';
    } else {
      merged.player.fsmState = 'Idle';
      merged.player.activeAnimation = 'Idle';
    }
    merged.player.activeAction = null;
    merged.player.actionProgress01 = 0;
  }

  // Ensure single-owner invariant on every item & release stale PickingUp locks
  for (const item of Object.values(merged.items)) {
    if (item.state === 'PickingUp') {
      if (merged.player.heldItemId === item.itemId) {
        item.state = 'HeldByPlayer';
        item.ownerActorId = 'player';
      } else {
        item.state = item.surfaceSlotId ? 'PlacedOnSurface' : 'WorldFree';
        item.ownerActorId = null;
        item.reservedByActorId = null;
      }
    }
    if (item.state === 'HeldByPlayer' && merged.player.heldItemId !== item.itemId) {
      item.state = 'WorldFree';
      item.ownerActorId = null;
      item.reservedByActorId = null;
    }
  }

  // Clear orphaned seat reservations
  for (const seat of Object.values(merged.seats)) {
    if (seat.occupiedByActorId && seat.occupiedByActorId !== 'player' && !merged.customers[seat.occupiedByActorId]) {
      seat.occupiedByActorId = null;
    }
    if (seat.reservedByActorId && seat.reservedByActorId !== 'player' && !merged.customers[seat.reservedByActorId]) {
      seat.reservedByActorId = null;
    }
  }

  recomputeQueuePositions(merged);
  return merged;
}
