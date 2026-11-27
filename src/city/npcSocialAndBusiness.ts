import { BUILDING_BY_ID, CITY_BUILDINGS, CITY_EVENTS, getDistrictForPoint } from './cityWorldData';
import { NEED_RULES } from './npcArchetypes';
import {
  CitizenActivity,
  CitizenFSMState,
  CitizenMemoryEntry,
  CitizenState,
  CitySimulationState,
  InteractionPointDef,
  JobAssignment,
  NPCAnimationState,
  NPCGroupState,
  NPCInteractionSession,
  RegularCustomerProfile,
  RelationshipRecord,
  RelationshipType,
  ResidenceState,
} from './types';

export const CITY_INTERACTION_POINTS: InteractionPointDef[] = [
  // Brew & Dream Cafe Seats (inside & terrace around origin 0,0)
  { slotId: 'cafe_seat_1', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: -2.2, z: 2.1, facingY: 0, outdoors: false },
  { slotId: 'cafe_seat_2', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: -1.1, z: 2.1, facingY: Math.PI, outdoors: false },
  { slotId: 'cafe_seat_3', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: 1.8, z: 2.2, facingY: 0, outdoors: false },
  { slotId: 'cafe_seat_4', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: 2.9, z: 2.2, facingY: Math.PI, outdoors: false },
  { slotId: 'cafe_seat_5', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: -2.4, z: 4.5, facingY: 0.4, outdoors: true },
  { slotId: 'cafe_seat_6', buildingId: 'bld_brew_dream', kind: 'cafe_seat', x: 2.6, z: 4.5, facingY: -0.4, outdoors: true },
  // Park Plaza Benches (matching cityEnvironment.ts bench geometry)
  { slotId: 'park_bench_1', buildingId: 'bld_park_plaza', kind: 'park_bench', x: 38.0, z: -1.5, facingY: Math.PI / 2, outdoors: true },
  { slotId: 'park_bench_2', buildingId: 'bld_park_plaza', kind: 'park_bench', x: 46.0, z: -1.5, facingY: -Math.PI / 2, outdoors: true },
  { slotId: 'park_bench_3', buildingId: 'bld_park_plaza', kind: 'park_bench', x: 42.0, z: 2.5, facingY: Math.PI, outdoors: true },
  { slotId: 'park_bench_4', buildingId: 'bld_park_plaza', kind: 'park_bench', x: 42.5, z: -10.5, facingY: 0.3, outdoors: true },
  { slotId: 'park_fountain_meet', buildingId: 'bld_park_plaza', kind: 'meetup_spot', x: 40.5, z: -1.5, facingY: 0.8, outdoors: true },
  // Bakery & Restaurant Seats
  { slotId: 'bakery_seat_1', buildingId: 'bld_bakery', kind: 'bakery_seat', x: -9.6, z: 1.8, facingY: 0, outdoors: false },
  { slotId: 'bakery_seat_2', buildingId: 'bld_bakery', kind: 'bakery_seat', x: -10.8, z: 1.8, facingY: 0, outdoors: false },
  { slotId: 'restaurant_seat_1', buildingId: 'bld_restaurant', kind: 'restaurant_seat', x: 0.0, z: 21.8, facingY: 0, outdoors: false },
  { slotId: 'restaurant_seat_2', buildingId: 'bld_restaurant', kind: 'restaurant_seat', x: 1.5, z: 21.8, facingY: Math.PI, outdoors: false },
  { slotId: 'restaurant_seat_3', buildingId: 'bld_restaurant', kind: 'restaurant_seat', x: 3.0, z: 21.8, facingY: 0, outdoors: false },
];

export function getTotalSimMinutes(state: CitySimulationState): number {
  return (state.clock.day - 1) * 1440 + state.clock.minuteOfDay;
}

export function getPairKey(aId: string, bId: string): [string, string, string] {
  return aId < bId ? [`${aId}__${bId}`, aId, bId] : [`${bId}__${aId}`, bId, aId];
}

export function addCitizenMemory(
  citizen: CitizenState,
  state: CitySimulationState,
  category: CitizenMemoryEntry['category'],
  summary: string,
  sentiment: CitizenMemoryEntry['sentiment'] = 'neutral',
  relatedEntityId?: string
): void {
  const entry: CitizenMemoryEntry = {
    id: `mem_${state.clock.day}_${Math.floor(state.clock.minuteOfDay)}_${citizen.importantMemories.length}`,
    day: state.clock.day,
    minuteOfDay: Math.floor(state.clock.minuteOfDay),
    category,
    summary,
    sentiment,
    relatedEntityId,
  };
  citizen.importantMemories.unshift(entry);
  if (citizen.importantMemories.length > 18) {
    citizen.importantMemories.length = 18;
  }
}

/* ========================================================================== *
 * 1. RESIDENCE ASSIGNMENT, CAPACITY & SAFE RELOCATION
 * ========================================================================== */
export function reconcileResidences(state: CitySimulationState): void {
  const residences: Record<string, ResidenceState> = {};

  for (const b of CITY_BUILDINGS) {
    if (b.type === 'Residential') {
      residences[b.buildingId] = {
        buildingId: b.buildingId,
        name: b.name,
        capacity: b.capacity,
        residentIds: [],
        availableBeds: b.capacity,
        comfortScore: b.subCategory === 'house' ? 88 : 80,
        entrancePos: b.entrancePos,
        isOperational: true,
      };
    }
  }

  for (const cb of Object.values(state.constructedBuildings ?? {})) {
    if (cb.category === 'Residential') {
      const cap = 4 + (cb.level - 1) * 2;
      residences[cb.buildingId] = {
        buildingId: cb.buildingId,
        name: cb.name,
        capacity: cap,
        residentIds: [],
        availableBeds: cap,
        comfortScore: Math.min(98, 78 + cb.level * 6),
        entrancePos: cb.entrancePos,
        isOperational: cb.status === 'operational',
      };
    }
  }

  // Assign each citizen without duplicates & respect capacity if possible
  for (const cit of Object.values(state.citizens)) {
    let targetRes = residences[cit.homeBuildingId];
    if (!targetRes || !targetRes.isOperational) {
      // Find nearest operational residence with an open bed
      const fallback = Object.values(residences).find(
        (r) => r.isOperational && r.availableBeds > 0
      ) ?? residences.bld_apt_alpha;
      if (fallback) {
        cit.homeBuildingId = fallback.buildingId;
        targetRes = fallback;
      }
    }
    if (targetRes && !targetRes.residentIds.includes(cit.npcId)) {
      targetRes.residentIds.push(cit.npcId);
      targetRes.availableBeds = Math.max(0, targetRes.capacity - targetRes.residentIds.length);
    }
  }

  state.residences = residences;
}

export function relocateDisplacedResidents(
  state: CitySimulationState,
  demolishedBuildingId: string
): string[] {
  reconcileResidences(state);
  const relocatedNames: string[] = [];

  for (const cit of Object.values(state.citizens)) {
    if (cit.homeBuildingId !== demolishedBuildingId) continue;

    // Pick operational residence (excluding demolished one) with highest available beds
    const candidates = Object.values(state.residences)
      .filter((r) => r.buildingId !== demolishedBuildingId && r.isOperational && r.availableBeds > 0)
      .sort((a, b) => b.availableBeds - a.availableBeds || b.comfortScore - a.comfortScore);

    const chosen = candidates[0] ?? state.residences.bld_apt_alpha;
    const newHomeId = chosen ? chosen.buildingId : 'bld_apt_alpha';
    const newHomeName = chosen ? chosen.name : 'Chung cư Họa Mi';

    // Remove from old residence if still present
    const oldRes = state.residences[demolishedBuildingId];
    if (oldRes) {
      oldRes.residentIds = oldRes.residentIds.filter((id) => id !== cit.npcId);
      oldRes.availableBeds = Math.max(0, oldRes.capacity - oldRes.residentIds.length);
    }

    cit.homeBuildingId = newHomeId;
    cit.schedule = cit.schedule.map((blk) =>
      blk.targetBuildingId === demolishedBuildingId
        ? { ...blk, targetBuildingId: newHomeId, label: `Về ${newHomeName}` }
        : blk
    );
    if (chosen && !chosen.residentIds.includes(cit.npcId)) {
      chosen.residentIds.push(cit.npcId);
      chosen.availableBeds = Math.max(0, chosen.capacity - chosen.residentIds.length);
    }
    addCitizenMemory(
      cit,
      state,
      'housing',
      `Chuyển chỗ ở an toàn sang ${newHomeName} sau khi giải tỏa nhà cũ.`,
      'neutral',
      newHomeId
    );
    relocatedNames.push(cit.name);
  }

  reconcileResidences(state);
  return relocatedNames;
}

/* ========================================================================== *
 * 2. OCCUPATION & IDEMPOTENT WORK PAYROLL
 * ========================================================================== */
export function reconcileJobs(state: CitySimulationState): void {
  const jobs: Record<string, JobAssignment> = { ...(state.jobs ?? {}) };

  for (const cit of Object.values(state.citizens)) {
    const existing = jobs[`job_${cit.npcId}`];
    const workBuildingExists = Boolean(
      BUILDING_BY_ID[cit.jobBuildingId] || state.constructedBuildings?.[cit.jobBuildingId]
    );
    const employerDef = BUILDING_BY_ID[cit.jobBuildingId];
    const dynEmployer = state.constructedBuildings?.[cit.jobBuildingId];
    const employerId = employerDef?.businessId ?? dynEmployer?.businessId ?? 'city_treasury';

    const workBlock = cit.schedule.find((s) => s.activity === 'Working');
    const employmentState: JobAssignment['employmentState'] =
      cit.occupationKey === 'UnemployedCitizen' || !workBuildingExists
        ? 'Unassigned'
        : cit.currentActivity === 'Working'
        ? 'Active'
        : 'OnBreak';

    const mergedKeys = Array.from(
      new Set([...(existing?.paidShiftKeys ?? []), ...(cit.paidShiftKeys ?? [])])
    );

    jobs[`job_${cit.npcId}`] = {
      jobId: `job_${cit.npcId}`,
      employeeId: cit.npcId,
      employerId,
      workplaceBuildingId: cit.jobBuildingId,
      roleTitle: cit.roleLabel,
      salaryPerShiftVND: cit.salaryPerShiftVND,
      workStartHour: workBlock?.startHour ?? 8,
      workEndHour: workBlock?.endHour ?? 17,
      employmentState,
      paidShiftKeys: mergedKeys.slice(-24),
      totalShiftsCompleted: existing?.totalShiftsCompleted ?? mergedKeys.length,
    };
    cit.paidShiftKeys = mergedKeys.slice(-24);
  }

  state.jobs = jobs;
}

export function processIdempotentPayroll(
  state: CitySimulationState,
  citizen: CitizenState,
  recordTxFn: (
    s: CitySimulationState,
    p: {
      fromType: 'citizen' | 'business' | 'civic';
      fromId: string;
      toType: 'citizen' | 'business' | 'civic';
      toId: string;
      category: 'wage';
      itemName: string;
      quantity: number;
      amountVND: number;
    }
  ) => boolean
): boolean {
  if (citizen.salaryPerShiftVND <= 0) return false;
  const shiftKey = `D${state.clock.day}_${state.clock.shift}`;
  const job = state.jobs[`job_${citizen.npcId}`];

  // Strict idempotency guard: never double-pay same day+shift across reloads or ticks
  if (
    citizen.paidShiftKeys.includes(shiftKey) ||
    job?.paidShiftKeys.includes(shiftKey) ||
    (citizen.lastPaydayDay === state.clock.day && citizen.lastPaidShift === state.clock.shift)
  ) {
    return false;
  }

  const employerDef = BUILDING_BY_ID[citizen.jobBuildingId];
  const dynEmployer = state.constructedBuildings?.[citizen.jobBuildingId];
  const employerBizId = employerDef?.businessId ?? dynEmployer?.businessId;
  const fromBusiness =
    employerBizId && employerBizId !== 'biz_brew_dream' && state.businesses[employerBizId];

  const paid = recordTxFn(state, {
    fromType: fromBusiness ? 'business' : 'civic',
    fromId: fromBusiness ? fromBusiness.businessId : 'city_treasury',
    toType: 'citizen',
    toId: citizen.npcId,
    category: 'wage',
    itemName: `Lương ${state.clock.shift} (${citizen.roleLabel})`,
    quantity: 1,
    amountVND: citizen.salaryPerShiftVND,
  });

  if (!paid) return false;

  citizen.lastPaydayDay = state.clock.day;
  citizen.lastPaidShift = state.clock.shift;
  citizen.paidShiftKeys = [...citizen.paidShiftKeys, shiftKey].slice(-24);
  citizen.needs.financialSecurity = Math.min(100, citizen.needs.financialSecurity + 18);

  if (job) {
    job.paidShiftKeys = [...job.paidShiftKeys, shiftKey].slice(-24);
    job.totalShiftsCompleted += 1;
    job.employmentState = 'Active';
  }
  addCitizenMemory(
    citizen,
    state,
    'work',
    `Nhận lương ${state.clock.shift} (+${citizen.salaryPerShiftVND.toLocaleString('vi-VN')} đ).`,
    'positive',
    citizen.jobBuildingId
  );
  return true;
}

/* ========================================================================== *
 * 3. EXCLUSIVE SEAT & INTERACTION POINT RESERVATIONS
 * ========================================================================== */
export function pruneExpiredReservations(state: CitySimulationState): void {
  const now = getTotalSimMinutes(state);
  for (const [slotId, res] of Object.entries(state.slotReservations)) {
    if (res.expiresAtTotalMinutes <= now || !state.citizens[res.occupantNpcId]) {
      delete state.slotReservations[slotId];
    }
  }
}

export function releaseCitizenSlots(state: CitySimulationState, npcId: string): void {
  for (const [slotId, res] of Object.entries(state.slotReservations)) {
    if (res.occupantNpcId === npcId) {
      delete state.slotReservations[slotId];
    }
  }
  const cit = state.citizens[npcId];
  if (cit) cit.reservedSlotKey = null;
}

export function reserveInteractionSlot(
  state: CitySimulationState,
  buildingId: string,
  npcId: string,
  durationSimMinutes = 45,
  preferredSlotId?: string | null
): InteractionPointDef | null {
  pruneExpiredReservations(state);
  releaseCitizenSlots(state, npcId);

  const now = getTotalSimMinutes(state);
  const candidates = CITY_INTERACTION_POINTS.filter((p) => p.buildingId === buildingId);
  if (candidates.length === 0) return null;

  const sorted = preferredSlotId
    ? [...candidates].sort((a, b) => (a.slotId === preferredSlotId ? -1 : b.slotId === preferredSlotId ? 1 : 0))
    : candidates;

  for (const pt of sorted) {
    const existing = state.slotReservations[pt.slotId];
    if (!existing || existing.occupantNpcId === npcId) {
      state.slotReservations[pt.slotId] = {
        slotId: pt.slotId,
        buildingId: pt.buildingId,
        occupantNpcId: npcId,
        reservedAtTotalMinutes: now,
        expiresAtTotalMinutes: now + durationSimMinutes,
        x: pt.x,
        z: pt.z,
        facingY: pt.facingY,
      };
      const cit = state.citizens[npcId];
      if (cit) cit.reservedSlotKey = pt.slotId;
      return pt;
    }
  }
  return null;
}

/* ========================================================================== *
 * 4. SOCIAL RELATIONSHIPS & 10-STEP NPC-TO-NPC INTERACTIONS
 * ========================================================================== */
export function getOrCreateRelationship(
  state: CitySimulationState,
  id1: string,
  id2: string
): RelationshipRecord {
  const [pairKey, aId, bId] = getPairKey(id1, id2);
  let rec = state.relationshipRecords[pairKey];
  if (!rec) {
    const c1 = state.citizens[aId];
    const c2 = state.citizens[bId];
    const legacyAffinity = c1?.relationships[bId] ?? c2?.relationships[aId] ?? 35;
    let type: RelationshipType = 'Stranger';
    if (c1 && c2) {
      if (c1.homeBuildingId === c2.homeBuildingId && c1.homeBuildingId.startsWith('bld_house')) {
        type = 'Family';
      } else if (c1.jobBuildingId === c2.jobBuildingId && c1.jobBuildingId !== 'bld_park_plaza') {
        type = 'Colleague';
      } else if (legacyAffinity >= 68) {
        type = 'Friend';
      } else if (legacyAffinity >= 45) {
        type = 'Acquaintance';
      }
    }
    rec = {
      pairKey,
      aId,
      bId,
      type,
      affinity: legacyAffinity,
      familiarity: Math.max(10, Math.round(legacyAffinity * 0.75)),
      lastInteractionTotalMinutes: -999,
      cooldownUntilTotalMinutes: -999,
      interactionCount: 0,
      history: [],
    };
    state.relationshipRecords[pairKey] = rec;
  }
  return rec;
}

export function seedAllInitialRelationships(state: CitySimulationState): void {
  const citizens = Object.values(state.citizens);
  for (const cit of citizens) {
    for (const [otherId, affinity] of Object.entries(cit.relationships)) {
      if (!state.citizens[otherId]) continue;
      const rec = getOrCreateRelationship(state, cit.npcId, otherId);
      rec.affinity = Math.max(rec.affinity, affinity);
      rec.familiarity = Math.max(rec.familiarity, Math.round(rec.affinity * 0.8));
      if (rec.type === 'Stranger' && rec.affinity >= 65) rec.type = 'Friend';
      else if (rec.type === 'Stranger' && rec.affinity >= 45) rec.type = 'Acquaintance';
    }
  }
}

export function applyInteractionRelationshipDelta(
  state: CitySimulationState,
  aId: string,
  bId: string,
  affinityDelta: number,
  familiarityDelta: number,
  summary: string
): RelationshipRecord {
  const now = getTotalSimMinutes(state);
  const rec = getOrCreateRelationship(state, aId, bId);
  rec.affinity = Math.max(0, Math.min(100, Math.round(rec.affinity + affinityDelta)));
  rec.familiarity = Math.max(0, Math.min(100, Math.round(rec.familiarity + familiarityDelta)));
  rec.lastInteractionTotalMinutes = now;
  rec.cooldownUntilTotalMinutes = now + 55; // 55 sim-min cooldown before re-triggering
  rec.interactionCount += 1;
  rec.history = [`N${state.clock.day}: ${summary}`, ...rec.history].slice(0, 6);

  if (rec.type !== 'Family') {
    if (rec.affinity >= 68 && rec.familiarity >= 50) rec.type = 'Friend';
    else if (rec.affinity >= 42 || rec.familiarity >= 25) {
      if (rec.type === 'Stranger') rec.type = 'Acquaintance';
    }
  }

  // Mirror to CitizenState.relationships for UI backward compatibility
  const a = state.citizens[aId];
  const b = state.citizens[bId];
  if (a) a.relationships[bId] = rec.affinity;
  if (b) b.relationships[aId] = rec.affinity;

  return rec;
}

const CONVERSATION_TOPICS = [
  'Hỏi thăm hương vị cà phê Brew & Dream hôm nay',
  'Trao đổi lịch sinh hoạt & công việc trong khu phố',
  'Khen không khí công viên & độ sạch đường phố',
  'Chia sẻ mẹo chọn bánh sừng bò nóng hổi',
  'Bàn về lễ hội sắp tới tại Phố Cà Phê',
];

function isAvailableForSocial(cit: CitizenState): boolean {
  if (cit.activeInteractionId) return false;
  if (cit.currentActivity === 'Sleeping' || cit.fsmState === 'Sleeping') return false;
  if (cit.fsmState === 'RecoveringFromNavFailure') return false;
  if (cit.currentActivity === 'Working' && cit.currentBuildingId === cit.jobBuildingId) return false;
  if (cit.needs.energy < 22 || cit.needs.health < 40) return false;
  return true;
}

export function cancelCitizenInteraction(state: CitySimulationState, npcId: string): void {
  const cit = state.citizens[npcId];
  if (!cit || !cit.activeInteractionId) return;
  const session = state.activeInteractions[cit.activeInteractionId];
  if (session) {
    for (const pid of session.participantIds) {
      const p = state.citizens[pid];
      if (p) {
        p.activeInteractionId = null;
        p.interactionPartnerId = null;
        if (p.fsmState === 'Talking') p.fsmState = 'Idle';
      }
      releaseCitizenSlots(state, pid);
    }
    if (session.slotId && state.slotReservations[session.slotId]) {
      delete state.slotReservations[session.slotId];
    }
    delete state.activeInteractions[session.interactionId];
  } else {
    cit.activeInteractionId = null;
    cit.interactionPartnerId = null;
  }
}

export function stepSocialInteractions(state: CitySimulationState): void {
  const now = getTotalSimMinutes(state);

  // Step 1-9: Advance existing interaction sessions
  for (const session of Object.values(state.activeInteractions)) {
    const [aId, bId] = session.participantIds;
    const a = state.citizens[aId];
    const b = state.citizens[bId];
    if (!a || !b) {
      delete state.activeInteractions[session.interactionId];
      continue;
    }

    // Interruption check: rain outdoors without shelter or sleeping schedule triggers abort
    if (
      (state.weather.current === 'Rainy' && a.isOutdoors && b.isOutdoors) ||
      a.needs.health < 38 ||
      b.needs.health < 38
    ) {
      cancelCitizenInteraction(state, aId);
      continue;
    }

    const dist = Math.hypot(a.x - b.x, a.z - b.z);
    if (session.step === 'Approach') {
      // Gently bring partners within conversation distance (1.35m)
      if (dist > 1.65) {
        const midX = session.spotX;
        const midZ = session.spotZ;
        a.x += (midX - 0.65 - a.x) * 0.22;
        a.z += (midZ - a.z) * 0.22;
        b.x += (midX + 0.65 - b.x) * 0.22;
        b.z += (midZ - b.z) * 0.22;
        a.facingY = Math.atan2(b.x - a.x, b.z - a.z);
        b.facingY = Math.atan2(a.x - b.x, a.z - b.z);
        a.animationState = 'walk';
        b.animationState = 'walk';
      } else {
        session.step = 'Orient';
      }
    } else if (session.step === 'Orient') {
      a.facingY = Math.atan2(b.x - a.x, b.z - a.z);
      b.facingY = Math.atan2(a.x - b.x, a.z - b.z);
      a.fsmState = 'Talking';
      b.fsmState = 'Talking';
      a.animationState = 'talk';
      b.animationState = 'gesture';
      a.lastThought = `Đang trò chuyện cùng ${b.name}: ${session.topic}`;
      b.lastThought = `Đang nghe ${a.name} chia sẻ về ${session.topic.toLowerCase()}.`;
      session.step = 'Animating';
    } else if (session.step === 'Animating') {
      a.facingY = Math.atan2(b.x - a.x, b.z - a.z);
      b.facingY = Math.atan2(a.x - b.x, a.z - b.z);
      a.fsmState = 'Talking';
      b.fsmState = 'Talking';
      a.animationState = Math.floor(now * 2) % 2 === 0 ? 'talk' : 'gesture';
      b.animationState = Math.floor(now * 2) % 2 === 0 ? 'gesture' : 'talk';
      a.needs.social = Math.min(100, a.needs.social + 0.8);
      b.needs.social = Math.min(100, b.needs.social + 0.8);
      a.needs.entertainment = Math.min(100, a.needs.entertainment + 0.4);
      b.needs.entertainment = Math.min(100, b.needs.entertainment + 0.4);

      if (now >= session.startedTotalMinutes + session.durationSimMinutes) {
        session.step = 'Completed';
      }
    }

    if (session.step === 'Completed' && !session.outcomeApplied) {
      session.outcomeApplied = true;
      const compatibility =
        4 + Math.round((a.personality.sociability + b.personality.sociability) * 3);
      applyInteractionRelationshipDelta(
        state,
        aId,
        bId,
        compatibility,
        6,
        session.topic
      );
      addCitizenMemory(a, state, 'social', `Trò chuyện vui vẻ cùng ${b.name}.`, 'positive', bId);
      addCitizenMemory(b, state, 'social', `Gặp gỡ & hàn huyên với ${a.name}.`, 'positive', aId);
      cancelCitizenInteraction(state, aId);
    }
  }

  // Step 10: Opportunistic new social interaction coordination
  if (Object.keys(state.activeInteractions).length >= 3) return;
  const outdoorPool = Object.values(state.citizens).filter(
    (c) => (c.isOutdoors || c.currentBuildingId === 'bld_brew_dream' || c.currentBuildingId === 'bld_park_plaza') && isAvailableForSocial(c)
  );

  for (let i = 0; i < outdoorPool.length; i++) {
    const a = outdoorPool[i];
    if (a.activeInteractionId) continue;
    for (let j = i + 1; j < outdoorPool.length; j++) {
      const b = outdoorPool[j];
      if (b.activeInteractionId) continue;
      if (a.isOutdoors !== b.isOutdoors) continue;
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      if (dist > 4.2) continue;

      const rel = getOrCreateRelationship(state, a.npcId, b.npcId);
      if (now < rel.cooldownUntilTotalMinutes) continue;
      const desire =
        (a.needs.social < 78 || b.needs.social < 78 || rel.affinity >= 65) &&
        a.personality.sociability + b.personality.sociability >= 1.05;
      if (!desire) continue;

      // Reserve optional park/cafe meetup slot if available
      let slotId: string | null = null;
      let spotX = (a.x + b.x) / 2;
      let spotZ = (a.z + b.z) / 2;
      if (a.currentBuildingId === 'bld_park_plaza' || a.currentDistrictId === 'dist_04_park') {
        const pt = reserveInteractionSlot(state, 'bld_park_plaza', a.npcId, 16);
        if (pt) {
          slotId = pt.slotId;
          spotX = pt.x;
          spotZ = pt.z;
        }
      }

      const interactionId = `int_${Math.floor(now)}_${a.npcId}_${b.npcId}`;
      const topicIdx = (Math.floor(now) + a.name.length + b.name.length) % CONVERSATION_TOPICS.length;
      state.activeInteractions[interactionId] = {
        interactionId,
        participantIds: [a.npcId, b.npcId],
        step: 'Approach',
        startedTotalMinutes: now,
        durationSimMinutes: 10,
        topic: CONVERSATION_TOPICS[topicIdx],
        slotId,
        spotX,
        spotZ,
        outcomeApplied: false,
      };
      a.activeInteractionId = interactionId;
      a.interactionPartnerId = b.npcId;
      b.activeInteractionId = interactionId;
      b.interactionPartnerId = a.npcId;
      return;
    }
  }
}

/* ========================================================================== *
 * 5. NPC GROUPS & FAMILIES
 * ========================================================================== */
export function stepNpcGroups(state: CitySimulationState): void {
  const now = getTotalSimMinutes(state);

  // Seed default close-friend/couple group if absent at daytime
  if (
    Object.keys(state.npcGroups).length === 0 &&
    state.clock.minuteOfDay >= 810 &&
    state.clock.minuteOfDay <= 1140 &&
    state.citizens.cit_tuan_linh &&
    state.citizens.cit_minh_khoa
  ) {
    const gId = `grp_d${state.clock.day}_friends`;
    const tuan = state.citizens.cit_tuan_linh;
    const khoa = state.citizens.cit_minh_khoa;
    if (!tuan.groupId && !khoa.groupId) {
      state.npcGroups[gId] = {
        groupId: gId,
        name: 'Nhóm bạn trẻ Phố Cà Phê',
        memberIds: ['cit_tuan_linh', 'cit_minh_khoa'],
        leaderId: 'cit_tuan_linh',
        sharedDestinationBuildingId: 'bld_brew_dream',
        sharedActivity: 'VisitingCafe',
        groupState: 'Forming',
        createdAtTotalMinutes: now,
        expiresAtTotalMinutes: now + 90,
      };
      tuan.groupId = gId;
      khoa.groupId = gId;
    }
  }

  for (const [gId, grp] of Object.entries(state.npcGroups)) {
    // Filter out invalid or sleeping/exhausted departing members
    grp.memberIds = grp.memberIds.filter((id) => {
      const c = state.citizens[id];
      if (!c || c.needs.energy < 20 || c.needs.health < 40) {
        if (c) c.groupId = null;
        return false;
      }
      return true;
    });

    if (grp.memberIds.length < 2 || now >= grp.expiresAtTotalMinutes) {
      for (const id of grp.memberIds) {
        if (state.citizens[id]) state.citizens[id].groupId = null;
      }
      grp.groupState = 'Disbanded';
      delete state.npcGroups[gId];
      continue;
    }

    if (!grp.memberIds.includes(grp.leaderId)) {
      grp.leaderId = grp.memberIds[0];
    }
    const leader = state.citizens[grp.leaderId];
    if (!leader) continue;

    const allAtDest = grp.memberIds.every(
      (id) => state.citizens[id]?.currentBuildingId === grp.sharedDestinationBuildingId
    );
    grp.groupState = allAtDest ? 'Participating' : 'Traveling';
  }
}

/* ========================================================================== *
 * 6. BREW & DREAM REGULAR CUSTOMERS & REAL TRANSACTIONS
 * ========================================================================== */
export function recordBrewDreamVisit(
  state: CitySimulationState,
  npcId: string,
  productName?: string,
  spentVND = 0,
  satisfactionScore?: number,
  staffId = 'staff_chu_quan'
): RegularCustomerProfile | null {
  const cit = state.citizens[npcId];
  if (!cit) return null;

  const now = getTotalSimMinutes(state);
  const existing = state.regularCustomers[npcId] ?? {
    npcId,
    visitCount: 0,
    lastVisitTotalMinutes: -999,
    favoriteProducts: [],
    spendingHistoryVND: 0,
    satisfactionHistory: [],
    knownStaffIds: [],
    preferredSeatSlotId: null,
    loyaltyTier: 'Visitor',
  };

  existing.visitCount += 1;
  existing.lastVisitTotalMinutes = now;
  existing.spendingHistoryVND += Math.max(0, spentVND);

  if (productName && !existing.favoriteProducts.includes(productName)) {
    existing.favoriteProducts = [productName, ...existing.favoriteProducts].slice(0, 4);
  }
  if (satisfactionScore !== undefined) {
    existing.satisfactionHistory = [
      Math.round(satisfactionScore),
      ...existing.satisfactionHistory,
    ].slice(0, 8);
  }
  if (staffId && !existing.knownStaffIds.includes(staffId)) {
    existing.knownStaffIds.push(staffId);
  }
  if (!existing.preferredSeatSlotId) {
    const seatIdx = (existing.visitCount + npcId.length) % 6;
    existing.preferredSeatSlotId = `cafe_seat_${seatIdx + 1}`;
  }

  const avgSat =
    existing.satisfactionHistory.length > 0
      ? existing.satisfactionHistory.reduce((a, b) => a + b, 0) / existing.satisfactionHistory.length
      : 80;

  if (existing.visitCount >= 8 && avgSat >= 75) existing.loyaltyTier = 'VIP';
  else if (existing.visitCount >= 4) existing.loyaltyTier = 'Regular';
  else if (existing.visitCount >= 2) existing.loyaltyTier = 'Familiar';
  else existing.loyaltyTier = 'Visitor';

  state.regularCustomers[npcId] = existing;

  // Boost satisfaction & memory
  cit.needs.caffeine = Math.min(100, cit.needs.caffeine + 28);
  cit.needs.comfort = Math.min(100, cit.needs.comfort + 14);
  cit.needs.entertainment = Math.min(100, cit.needs.entertainment + 12);
  if (spentVND > 0 && productName) {
    addCitizenMemory(
      cit,
      state,
      'cafe',
      `Thưởng thức ${productName} tại Brew & Dream (${spentVND.toLocaleString('vi-VN')} đ).`,
      satisfactionScore !== undefined && satisfactionScore < 55 ? 'negative' : 'positive',
      'bld_brew_dream'
    );
  }

  return existing;
}

/* ========================================================================== *
 * 7. HYBRID UTILITY AI WITH HYSTERESIS & SCHEDULE INTERRUPTIONS
 * ========================================================================== */
export interface UtilityDecisionOutput {
  activity: CitizenActivity;
  fsmState: CitizenFSMState;
  buildingId: string;
  thought: string;
  score: number;
}

export function evaluateCitizenDecision(
  citizen: CitizenState,
  state: CitySimulationState,
  isBuildingOpenFn: (buildingId: string, minuteOfDay: number) => boolean
): UtilityDecisionOutput {
  const now = getTotalSimMinutes(state);
  const hour = (state.clock.minuteOfDay % 1440) / 60;
  const isRaining = state.weather.current === 'Rainy';

  // Expire outdated interruption
  if (citizen.activeInterruption && now >= citizen.activeInterruption.expiresAtTotalMinutes) {
    citizen.activeInterruption = null;
  }

  // 1. Critical Health override (bypasses cooldown!)
  if (citizen.needs.health < NEED_RULES.health.criticalThreshold && isBuildingOpenFn('bld_clinic', state.clock.minuteOfDay)) {
    return {
      activity: 'ClinicVisit',
      fsmState: 'Waiting',
      buildingId: 'bld_clinic',
      thought: 'Sức khỏe giảm sút, mình ghé Trạm Y Tế khám ngay.',
      score: 120,
    };
  }

  // 2. Active Player Invite or Valid Interruption
  if (citizen.activeInterruption && isBuildingOpenFn(citizen.activeInterruption.targetBuildingId, state.clock.minuteOfDay)) {
    return {
      activity: citizen.activeInterruption.activity,
      fsmState: citizen.activeInterruption.fsmState,
      buildingId: citizen.activeInterruption.targetBuildingId,
      thought: citizen.activeInterruption.reason,
      score: 98,
    };
  }

  // 3. Decision Cooldown & Hysteresis Guard (prevents frame-to-frame thrashing)
  const currentTargetOpen = isBuildingOpenFn(citizen.targetBuildingId, state.clock.minuteOfDay);
  const isEmergencyLow =
    citizen.needs.hunger < 22 ||
    citizen.needs.energy < 18 ||
    (isRaining && citizen.targetBuildingId === 'bld_park_plaza');

  if (
    currentTargetOpen &&
    !isEmergencyLow &&
    now < citizen.decisionCooldownUntilMinute
  ) {
    return {
      activity: citizen.currentActivity,
      fsmState: citizen.fsmState,
      buildingId: citizen.targetBuildingId,
      thought: citizen.lastThought,
      score: citizen.lastDecisionScore,
    };
  }

  // Score candidate goals cleanly
  interface Candidate {
    activity: CitizenActivity;
    fsmState: CitizenFSMState;
    buildingId: string;
    thought: string;
    score: number;
  }
  const candidates: Candidate[] = [];

  // A. Scheduled block candidate
  const block =
    citizen.schedule.find((s) => hour >= s.startHour && hour < s.endHour) ??
    citizen.schedule[citizen.schedule.length - 1];
  if (block) {
    let targetBld = block.targetBuildingId;
    let act = block.activity;
    let fsm: CitizenFSMState =
      act === 'Working'
        ? 'Working'
        : act === 'Sleeping'
        ? 'Sleeping'
        : act === 'VisitingCafe'
        ? 'Drinking'
        : act === 'Shopping'
        ? 'Shopping'
        : act === 'RelaxingInPark'
        ? 'Relaxing'
        : act === 'ReturningHome'
        ? 'ReturningHome'
        : 'Idle';
    let thought = block.label;

    if (!isBuildingOpenFn(targetBld, state.clock.minuteOfDay)) {
      targetBld = citizen.homeBuildingId;
      act = 'ReturningHome';
      fsm = 'ReturningHome';
      thought = 'Địa điểm theo lịch đang đóng cửa, mình về nhà nghỉ.';
    }

    candidates.push({
      activity: act,
      fsmState: fsm,
      buildingId: targetBld,
      thought,
      score: 52 + citizen.personality.punctuality * 16,
    });
  }

  // B. Hunger need -> Restaurant or Bakery (real affordability check)
  if (citizen.needs.hunger < NEED_RULES.hunger.criticalThreshold + 15) {
    const canAffordRestaurant =
      citizen.walletVND >= 48000 &&
      isBuildingOpenFn('bld_restaurant', state.clock.minuteOfDay) &&
      (state.businesses.biz_restaurant?.products[0]?.stock ?? 0) > 0;
    const canAffordBakery =
      citizen.walletVND >= 22000 &&
      isBuildingOpenFn('bld_bakery', state.clock.minuteOfDay) &&
      (state.businesses.biz_bakery?.products[0]?.stock ?? 0) > 0;

    if (canAffordRestaurant || canAffordBakery) {
      const target = canAffordRestaurant ? 'bld_restaurant' : 'bld_bakery';
      candidates.push({
        activity: 'Shopping',
        fsmState: 'Eating',
        buildingId: target,
        thought: target === 'bld_restaurant' ? 'Đói bụng rồi, qua Bếp Việt Bistro ăn cơm nóng!' : 'Ghé Tiệm Bánh Bơ Pháp lót dạ.',
        score: (100 - citizen.needs.hunger) * NEED_RULES.hunger.priorityWeight,
      });
    } else {
      candidates.push({
        activity: 'ReturningHome',
        fsmState: 'Eating',
        buildingId: citizen.homeBuildingId,
        thought: 'Về nhà nấu bữa cơm tiết kiệm.',
        score: (100 - citizen.needs.hunger) * 1.1,
      });
    }
  }

  // C. Energy / Hygiene / Sleep -> Home
  if (citizen.needs.energy < NEED_RULES.energy.criticalThreshold + 12 || hour >= 22 || hour < 5.5) {
    candidates.push({
      activity: hour >= 21.5 || hour < 6 ? 'Sleeping' : 'ReturningHome',
      fsmState: 'Sleeping',
      buildingId: citizen.homeBuildingId,
      thought: 'Thấm mệt rồi, về nhà nghỉ ngơi nạp lại năng lượng.',
      score:
        (100 - citizen.needs.energy) * NEED_RULES.energy.priorityWeight +
        (hour >= 22 || hour < 6 ? 35 : 0),
    });
  }

  // D. Caffeine / Comfort / Brew & Dream Regular affinity
  const regularProf = state.regularCustomers[citizen.npcId];
  const regularBonus = regularProf ? Math.min(18, regularProf.visitCount * 2.5) : 0;
  if (
    (citizen.needs.caffeine < 50 || citizen.personality.coffeeAffinity > 0.72) &&
    citizen.walletVND >= 28000 &&
    isBuildingOpenFn('bld_brew_dream', state.clock.minuteOfDay) &&
    hour >= 6.5 &&
    hour <= 21.5
  ) {
    candidates.push({
      activity: 'VisitingCafe',
      fsmState: 'Drinking',
      buildingId: 'bld_brew_dream',
      thought: isRaining
        ? 'Trời mưa lâm râm, vào Brew & Dream nhâm nhi ly cà phê ấm!'
        : 'Thèm một ly cà phê tại Brew & Dream!',
      score:
        (100 - citizen.needs.caffeine) * 0.78 +
        citizen.personality.coffeeAffinity * 16 +
        regularBonus +
        (isRaining ? 14 : 0),
    });
  }

  // E. Park / Social / Entertainment (avoid during rain)
  if (!isRaining && (citizen.needs.entertainment < 48 || citizen.needs.social < 45)) {
    candidates.push({
      activity: 'RelaxingInPark',
      fsmState: 'Relaxing',
      buildingId: 'bld_park_plaza',
      thought: 'Ra Công Viên Trung Tâm hít thở không khí và trò chuyện cùng mọi người.',
      score:
        (100 - Math.min(citizen.needs.entertainment, citizen.needs.social)) * 0.75 +
        citizen.personality.sociability * 12,
    });
  }

  // F. Active City Event attraction
  if (state.activeEvent) {
    const evtDef = CITY_EVENTS.find((e) => e.eventId === state.activeEvent?.eventId);
    if (evtDef && hour >= 8 && hour <= 22 && (!isRaining || evtDef.targetBuildingId === 'bld_brew_dream')) {
      candidates.push({
        activity: 'EventGathering',
        fsmState: 'Playing',
        buildingId: evtDef.targetBuildingId,
        thought: `Đang có ${evtDef.title}, ghé tham gia cùng cả phố!`,
        score: 72 + citizen.personality.curiosity * 15,
      });
    }
  }

  // Apply Hysteresis Bonus (+16) to current destination so NPC doesn't flip-flop on tie
  for (const c of candidates) {
    if (c.buildingId === citizen.targetBuildingId && c.activity === citizen.currentActivity) {
      c.score += 16;
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const chosen = candidates[0] ?? {
    activity: 'AtHome',
    fsmState: 'Idle',
    buildingId: citizen.homeBuildingId,
    thought: 'Đang sinh hoạt yên bình tại khu phố.',
    score: 40,
  };

  citizen.decisionCooldownUntilMinute = now + 12; // 12 sim minutes hysteresis lock
  citizen.lastDecisionScore = Math.round(chosen.score);

  return {
    activity: chosen.activity,
    fsmState: chosen.fsmState,
    buildingId: chosen.buildingId,
    thought: chosen.thought,
    score: chosen.score,
  };
}

export function deriveFsmAndAnimationState(
  citizen: CitizenState,
  isMoving: boolean
): { fsmState: CitizenFSMState; animationState: NPCAnimationState } {
  if (citizen.activeInteractionId) {
    const session = citizen.interactionPartnerId;
    if (session) {
      return { fsmState: 'Talking', animationState: 'talk' };
    }
  }

  if (isMoving) {
    const isUrgent =
      citizen.currentActivity === 'ClinicVisit' ||
      citizen.umbrellaOpen ||
      citizen.walkSpeed > 2.75;
    const fsm: CitizenFSMState =
      citizen.currentActivity === 'ReturningHome'
        ? 'ReturningHome'
        : citizen.currentActivity === 'Working'
        ? 'Commuting'
        : 'Walking';
    return {
      fsmState: fsm,
      animationState: isUrgent ? 'run' : citizen.currentActivity === 'Shopping' ? 'carry' : 'walk',
    };
  }

  if (citizen.currentActivity === 'Sleeping') {
    return { fsmState: 'Sleeping', animationState: 'sleep' };
  }
  if (citizen.currentActivity === 'Working') {
    return { fsmState: 'Working', animationState: 'work' };
  }
  if (citizen.currentActivity === 'VisitingCafe') {
    return {
      fsmState: citizen.reservedSlotKey ? 'Sitting' : 'Drinking',
      animationState: 'drink',
    };
  }
  if (citizen.currentActivity === 'Shopping') {
    return {
      fsmState: citizen.targetBuildingId === 'bld_restaurant' ? 'Eating' : 'Shopping',
      animationState: citizen.targetBuildingId === 'bld_restaurant' ? 'eat' : 'shop',
    };
  }
  if (citizen.currentActivity === 'RelaxingInPark') {
    return {
      fsmState: citizen.reservedSlotKey ? 'Sitting' : 'Relaxing',
      animationState: citizen.reservedSlotKey ? 'sit' : 'idle',
    };
  }
  if (citizen.currentActivity === 'EventGathering') {
    return { fsmState: 'Playing', animationState: 'gesture' };
  }
  if (citizen.currentActivity === 'AtHome' || citizen.currentActivity === 'ReturningHome') {
    return { fsmState: 'Idle', animationState: 'idle' };
  }
  return { fsmState: 'Idle', animationState: 'idle' };
}

/* ========================================================================== *
 * 8. TWO-TIER OFF-SCREEN / ABSTRACT SIMULATION CATCH-UP
 * ========================================================================== */
export function simulateAbstractCitizenElapsed(
  state: CitySimulationState,
  citizen: CitizenState,
  elapsedSimMinutes: number,
  isBuildingOpenFn: (buildingId: string, minuteOfDay: number) => boolean
): void {
  if (elapsedSimMinutes <= 0) return;

  // Apply bounded catch-up needs decay/recovery
  const steps = Math.min(24, Math.max(1, Math.round(elapsedSimMinutes / 10)));
  const chunkMin = elapsedSimMinutes / steps;

  for (let s = 0; s < steps; s++) {
    citizen.needs.hunger = Math.max(8, citizen.needs.hunger - chunkMin * NEED_RULES.hunger.decayPerSimMinute);
    citizen.needs.caffeine = Math.max(8, citizen.needs.caffeine - chunkMin * NEED_RULES.caffeine.decayPerSimMinute);
    citizen.needs.energy = Math.max(10, citizen.needs.energy - chunkMin * NEED_RULES.energy.decayPerSimMinute);
    citizen.needs.social = Math.max(10, citizen.needs.social - chunkMin * NEED_RULES.social.decayPerSimMinute);
    citizen.needs.hygiene = Math.max(12, citizen.needs.hygiene - chunkMin * NEED_RULES.hygiene.decayPerSimMinute);
    citizen.needs.comfort = Math.max(12, citizen.needs.comfort - chunkMin * NEED_RULES.comfort.decayPerSimMinute);
    citizen.needs.entertainment = Math.max(12, citizen.needs.entertainment - chunkMin * NEED_RULES.entertainment.decayPerSimMinute);

    if (citizen.currentActivity === 'Sleeping' || citizen.currentActivity === 'AtHome' || citizen.currentActivity === 'ReturningHome') {
      const homeComfort = state.residences[citizen.homeBuildingId]?.comfortScore ?? 80;
      const bonus = homeComfort / 80;
      citizen.needs.energy = Math.min(100, citizen.needs.energy + chunkMin * 0.52 * bonus);
      citizen.needs.hygiene = Math.min(100, citizen.needs.hygiene + chunkMin * 0.45);
      citizen.needs.comfort = Math.min(100, citizen.needs.comfort + chunkMin * 0.35);
    } else if (citizen.currentActivity === 'VisitingCafe') {
      citizen.needs.caffeine = Math.min(100, citizen.needs.caffeine + chunkMin * 0.4);
      citizen.needs.comfort = Math.min(100, citizen.needs.comfort + chunkMin * 0.3);
    } else if (citizen.currentActivity === 'RelaxingInPark') {
      citizen.needs.entertainment = Math.min(100, citizen.needs.entertainment + chunkMin * 0.45);
      citizen.needs.social = Math.min(100, citizen.needs.social + chunkMin * 0.35);
    }
  }

  // Reconcile district & building target cleanly
  const decision = evaluateCitizenDecision(citizen, state, isBuildingOpenFn);
  citizen.currentActivity = decision.activity;
  citizen.targetBuildingId = decision.buildingId;
  citizen.currentDistrictId = getDistrictForPoint(citizen.x, citizen.z);
  citizen.lastEvalTotalMinutes = getTotalSimMinutes(state);
}
