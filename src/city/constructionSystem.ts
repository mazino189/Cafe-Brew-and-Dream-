import { ShiftType } from '../core/engines';
import {
  BUILDING_BY_ID,
  BUILDING_ENTRANCE_NODE,
  CITY_BUILDINGS,
  getDistrictForPoint,
  getRotatedFootprint,
  PEDESTRIAN_NODES,
} from './cityWorldData';
import {
  CONSTRUCTION_GRID_SIZES,
  MODULAR_BUILDING_BY_ID,
  MODULAR_DECO_BY_ID,
  MODULAR_ROAD_BY_ID,
} from './constructionData';
import {
  buildCitizenVisualProfile,
  CITIZEN_ARCHETYPES,
  createInitialCitizenNeeds,
  generateDailyScheduleForCitizen,
  splitVietnameseName,
} from './npcArchetypes';
import {
  cancelCitizenInteraction,
  reconcileJobs,
  reconcileResidences,
  releaseCitizenSlots,
  relocateDisplacedResidents,
} from './npcSocialAndBusiness';
import {
  AABB2D,
  BusinessState,
  CitizenState,
  CitySimulationState,
  CityTransaction,
  ConstructedBuildingRecord,
  ConstructedRoadRecord,
  DemolitionImpactInfo,
  LandPlotState,
  OccupationArchetypeId,
  PlacementValidationResult,
  RoadNode,
} from './types';

function distToAABB(x: number, z: number, box: AABB2D): number {
  const cx = Math.max(box.minX, Math.min(x, box.maxX));
  const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
  return Math.hypot(x - cx, z - cz);
}

function aabbOverlaps(a: AABB2D, b: AABB2D, margin = 0): boolean {
  return (
    a.minX - margin < b.maxX &&
    a.maxX + margin > b.minX &&
    a.minZ - margin < b.maxZ &&
    a.maxZ + margin > b.minZ
  );
}

function logConstructionTx(
  state: CitySimulationState,
  params: {
    fromId: string;
    fromName: string;
    toId: string;
    toName: string;
    category: CityTransaction['category'];
    itemName: string;
    quantity: number;
    amountVND: number;
    relatedObjectId?: string;
  }
) {
  const amt = Math.round(params.amountVND);
  if (amt <= 0) return;

  const txId = `TX-${String(state.nextTransactionSeq).padStart(4, '0')}`;
  state.nextTransactionSeq += 1;

  state.transactions.unshift({
    txId,
    day: state.clock.day,
    minuteOfDay: Math.floor(state.clock.minuteOfDay),
    fromEntityId: params.fromId,
    toEntityId: params.toId,
    fromName: params.fromName,
    toName: params.toName,
    category: params.category,
    itemName: params.itemName,
    quantity: params.quantity,
    amountVND: amt,
    relatedObjectId: params.relatedObjectId,
  });

  if (state.transactions.length > 100) {
    state.transactions.length = 100;
  }
}

export function snapToGrid(x: number, z: number, gridSize: number): [number, number] {
  if (gridSize <= 0) return [Number(x.toFixed(2)), Number(z.toFixed(2))];
  return [
    Math.round(x / gridSize) * gridSize,
    Math.round(z / gridSize) * gridSize,
  ];
}

export function computeEntranceFromCenter(
  center: [number, number],
  footprintSize: [number, number, number],
  rotationDeg: number
): { entrancePos: [number, number]; entranceFacingY: number } {
  const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  const rotSize = getRotatedFootprint(footprintSize, norm);
  const offset = rotSize[2] / 2 + 1.1;
  const offsetW = rotSize[0] / 2 + 1.1;

  if (norm === 0) {
    // Facing South (+Z)
    return { entrancePos: [center[0], center[1] + offset], entranceFacingY: 0 };
  }
  if (norm === 90) {
    // Facing East (+X)
    return { entrancePos: [center[0] + offsetW, center[1]], entranceFacingY: Math.PI / 2 };
  }
  if (norm === 180) {
    // Facing North (-Z)
    return { entrancePos: [center[0], center[1] - offset], entranceFacingY: Math.PI };
  }
  // 270 Facing West (-X)
  return { entrancePos: [center[0] - offsetW, center[1]], entranceFacingY: -Math.PI / 2 };
}

/**
 * Checks whether a world AABB or point is adjacent to core city road spines, pedestrian nodes,
 * or player-constructed roads.
 */
export function hasRoadAccessNearBounds(state: CitySimulationState, box: AABB2D): boolean {
  const maxDist = 7.5;

  // Core avenue (Z in [6..17.5], X in [-56..54]) & north-south boulevard (X in [-24..-16], Z in [-25..39])
  const coreAvenue: AABB2D = { minX: -56, maxX: 54, minZ: 6, maxZ: 17.5 };
  const coreBoulevard: AABB2D = { minX: -24.5, maxX: -15.5, minZ: -25, maxZ: 39 };
  if (aabbOverlaps(box, coreAvenue, maxDist) || aabbOverlaps(box, coreBoulevard, maxDist)) {
    return true;
  }

  for (const node of Object.values(PEDESTRIAN_NODES)) {
    if (distToAABB(node.x, node.z, box) <= maxDist) {
      return true;
    }
  }

  for (const road of Object.values(state.constructedRoads)) {
    if (distToAABB(road.center[0], road.center[1], box) <= maxDist) {
      return true;
    }
  }

  return false;
}

export function recomputePlotRoadAccess(state: CitySimulationState): void {
  for (const plot of Object.values(state.landPlots)) {
    plot.hasAdjacentRoad = hasRoadAccessNearBounds(state, plot.bounds);
  }
}

/**
 * Merges static PEDESTRIAN_NODES with player-constructed road segments and dynamic building entrances
 */
export function getCombinedPedestrianNodes(state: CitySimulationState): Record<string, RoadNode> {
  const nodes: Record<string, RoadNode> = {};
  for (const [id, n] of Object.entries(PEDESTRIAN_NODES)) {
    nodes[id] = { ...n, neighbors: [...n.neighbors] };
  }

  const linkBidirectional = (idA: string, idB: string) => {
    const a = nodes[idA];
    const b = nodes[idB];
    if (!a || !b || idA === idB) return;
    if (!a.neighbors.includes(idB)) a.neighbors.push(idB);
    if (!b.neighbors.includes(idA)) b.neighbors.push(idA);
  };

  // Add constructed road nodes
  const roadList = Object.values(state.constructedRoads);
  for (const r of roadList) {
    nodes[r.nodeId] = {
      id: r.nodeId,
      x: r.center[0],
      z: r.center[1],
      isCrosswalk: r.kind === 'crosswalk',
      neighbors: [],
    };
  }

  // Link each constructed road node to nearby core nodes and other constructed roads (<= 11m)
  const existingKeys = Object.keys(nodes);
  for (const r of roadList) {
    for (const otherId of existingKeys) {
      if (otherId === r.nodeId) continue;
      const other = nodes[otherId];
      if (!other) continue;
      const d = Math.hypot(other.x - r.center[0], other.z - r.center[1]);
      if (d <= 11.5) {
        linkBidirectional(r.nodeId, otherId);
      }
    }
  }

  // Add constructed operational building entrance nodes linked to up to 2 nearest road/sidewalk nodes
  for (const cb of Object.values(state.constructedBuildings)) {
    if (cb.status !== 'operational') continue;
    const entId = cb.entranceNodeId;
    nodes[entId] = {
      id: entId,
      x: cb.entrancePos[0],
      z: cb.entrancePos[1],
      neighbors: [],
    };

    const candidates = Object.values(nodes)
      .filter((n) => n.id !== entId && !n.id.startsWith('ent_dyn_'))
      .map((n) => ({
        id: n.id,
        dist: Math.hypot(n.x - cb.entrancePos[0], n.z - cb.entrancePos[1]),
      }))
      .sort((a, b) => a.dist - b.dist);

    for (const cand of candidates.slice(0, 2)) {
      if (cand.dist <= 22) {
        linkBidirectional(entId, cand.id);
      }
    }
  }

  return nodes;
}

export function findDynamicNearestRoadNode(state: CitySimulationState, x: number, z: number): string {
  const nodes = getCombinedPedestrianNodes(state);
  let bestId = 'sw_n_cafe';
  let bestDist = Infinity;
  for (const node of Object.values(nodes)) {
    const d = (node.x - x) ** 2 + (node.z - z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestId = node.id;
    }
  }
  return bestId;
}

export function findDynamicPedestrianPath(
  state: CitySimulationState,
  fromNodeId: string,
  toNodeId: string
): string[] {
  if (fromNodeId === toNodeId) return [toNodeId];
  const nodes = getCombinedPedestrianNodes(state);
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
    const node = nodes[cur];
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

export function getBuildingEntranceNodeId(state: CitySimulationState, buildingId: string): string {
  const dyn = state.constructedBuildings[buildingId];
  if (dyn) return dyn.entranceNodeId;
  return BUILDING_ENTRANCE_NODE[buildingId] ?? 'ent_cafe';
}

export function isAnyBuildingOpenAtMinute(
  state: CitySimulationState,
  buildingId: string,
  minuteOfDay: number
): boolean {
  const dyn = state.constructedBuildings[buildingId];
  if (dyn) {
    if (dyn.status !== 'operational') return false;
    const bp = MODULAR_BUILDING_BY_ID[dyn.blueprintId];
    if (!bp) return true;
    if (bp.openHour === 0 && bp.closeHour >= 24) return true;
    const hour = (minuteOfDay % 1440) / 60;
    return bp.openHour <= bp.closeHour
      ? hour >= bp.openHour && hour < bp.closeHour
      : hour >= bp.openHour || hour < bp.closeHour;
  }

  const def = BUILDING_BY_ID[buildingId];
  if (!def) return false;
  if (def.openHour === 0 && def.closeHour >= 24) return true;
  const hour = (minuteOfDay % 1440) / 60;
  return def.openHour <= def.closeHour
    ? hour >= def.openHour && hour < def.closeHour
    : hour >= def.openHour || hour < def.closeHour;
}

/**
 * Land Ownership Actions
 */
export function purchaseLandPlot(
  state: CitySimulationState,
  plotId: string,
  playerCashVND: number
): { ok: boolean; message: string; cashDeltaVND: number } {
  const plot = state.landPlots[plotId];
  if (!plot) {
    return { ok: false, message: 'Không tìm thấy lô đất.', cashDeltaVND: 0 };
  }
  if (plot.owned) {
    return { ok: false, message: `Bạn đã sở hữu ${plot.name}, không thể mua trùng.`, cashDeltaVND: 0 };
  }
  if (playerCashVND < plot.purchasePriceVND) {
    return {
      ok: false,
      message: `Không đủ ${plot.purchasePriceVND.toLocaleString('vi-VN')} đ để mua ${plot.name}.`,
      cashDeltaVND: 0,
    };
  }

  plot.owned = true;
  recomputePlotRoadAccess(state);

  logConstructionTx(state, {
    fromId: 'biz_brew_dream',
    fromName: 'Brew & Dream Coffee Shop',
    toId: 'city_treasury',
    toName: 'Quỹ Đất Thành Phố',
    category: 'land_purchase',
    itemName: `Mua quyền sử dụng ${plot.code} (${plot.name})`,
    quantity: 1,
    amountVND: plot.purchasePriceVND,
    relatedObjectId: plot.plotId,
  });

  return {
    ok: true,
    message: `Đã mua thành công ${plot.name} (${plot.code})!`,
    cashDeltaVND: -plot.purchasePriceVND,
  };
}

export function sellLandPlot(
  state: CitySimulationState,
  plotId: string
): { ok: boolean; message: string; cashDeltaVND: number } {
  const plot = state.landPlots[plotId];
  if (!plot) return { ok: false, message: 'Không tìm thấy lô đất.', cashDeltaVND: 0 };
  if (!plot.owned) return { ok: false, message: 'Bạn chưa sở hữu lô đất này.', cashDeltaVND: 0 };
  if (plot.occupyingBuildingId) {
    return { ok: false, message: 'Cần tháo dỡ hoặc di dời công trình trên lô đất trước khi bán.', cashDeltaVND: 0 };
  }

  plot.owned = false;
  const refund = Math.round(plot.purchasePriceVND * 0.75);
  logConstructionTx(state, {
    fromId: 'city_treasury',
    fromName: 'Quỹ Đất Thành Phố',
    toId: 'biz_brew_dream',
    toName: 'Brew & Dream Coffee Shop',
    category: 'land_sale',
    itemName: `Chuyển nhượng lại ${plot.code} (hoàn 75%)`,
    quantity: 1,
    amountVND: refund,
    relatedObjectId: plot.plotId,
  });

  return {
    ok: true,
    message: `Đã bán ${plot.code} và thu hồi ${refund.toLocaleString('vi-VN')} đ (75%).`,
    cashDeltaVND: refund,
  };
}

/**
 * Placement Validation (Green / Yellow / Red with clear text reason)
 */
export function validateBuildingPlacement(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number,
  playerCashVND: number,
  relocateBuildingId?: string
): PlacementValidationResult {
  const bp = MODULAR_BUILDING_BY_ID[blueprintId];
  if (!bp) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Không tìm thấy mẫu công trình.',
      snappedCenter: [rawX, rawZ],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  const [sx, sz] = snapToGrid(rawX, rawZ, CONSTRUCTION_GRID_SIZES.building);
  const rotSize = getRotatedFootprint(bp.footprintSize, rotationDeg);
  const fpBox: AABB2D = {
    minX: sx - rotSize[0] / 2,
    maxX: sx + rotSize[0] / 2,
    minZ: sz - rotSize[2] / 2,
    maxZ: sz + rotSize[2] / 2,
  };

  // 1. Must sit completely inside an owned plot
  let matchingPlot: LandPlotState | null = null;
  for (const plot of Object.values(state.landPlots)) {
    const inside =
      fpBox.minX >= plot.bounds.minX - 0.1 &&
      fpBox.maxX <= plot.bounds.maxX + 0.1 &&
      fpBox.minZ >= plot.bounds.minZ - 0.1 &&
      fpBox.maxZ <= plot.bounds.maxZ + 0.1;
    if (inside) {
      matchingPlot = plot;
      break;
    }
  }

  if (!matchingPlot) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Vị trí nằm ngoài ranh giới lô đất quy hoạch.',
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  if (!matchingPlot.owned) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Lô ${matchingPlot.code} chưa được mua — hãy mua đất trước khi xây.`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: matchingPlot.hasAdjacentRoad,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  if (!matchingPlot.allowedCategories.includes(bp.category)) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Lô ${matchingPlot.code} không cho phép loại hình ${bp.category}.`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: matchingPlot.hasAdjacentRoad,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  if (matchingPlot.occupyingBuildingId && matchingPlot.occupyingBuildingId !== relocateBuildingId) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Lô ${matchingPlot.code} đã có công trình đang hoạt động.`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: matchingPlot.hasAdjacentRoad,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  // 2. Overlap check against core and other constructed buildings
  for (const b of CITY_BUILDINGS) {
    if (b.subCategory === 'expansion_lot' || b.subCategory === 'park') continue;
    const box: AABB2D = {
      minX: b.center[0] - b.size[0] / 2,
      maxX: b.center[0] + b.size[0] / 2,
      minZ: b.center[1] - b.size[2] / 2,
      maxZ: b.center[1] + b.size[2] / 2,
    };
    if (aabbOverlaps(fpBox, box, 0.3)) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: `Chồng lấn lên ${b.name}.`,
        snappedCenter: [sx, sz],
        plotId: matchingPlot.plotId,
        hasRoadAccess: matchingPlot.hasAdjacentRoad,
        gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
      };
    }
  }

  for (const cb of Object.values(state.constructedBuildings)) {
    if (cb.buildingId === relocateBuildingId) continue;
    const rSize = getRotatedFootprint(cb.size, cb.rotationDeg);
    const box: AABB2D = {
      minX: cb.center[0] - rSize[0] / 2,
      maxX: cb.center[0] + rSize[0] / 2,
      minZ: cb.center[1] - rSize[2] / 2,
      maxZ: cb.center[1] + rSize[2] / 2,
    };
    if (aabbOverlaps(fpBox, box, 0.3)) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: `Chồng lấn lên ${cb.name}.`,
        snappedCenter: [sx, sz],
        plotId: matchingPlot.plotId,
        hasRoadAccess: matchingPlot.hasAdjacentRoad,
        gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
      };
    }
  }

  // 3. Road connectivity requirement
  const roadOk = hasRoadAccessNearBounds(state, fpBox) || matchingPlot.hasAdjacentRoad;
  if (matchingPlot.roadAccessRequired && !roadOk) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Lô ${matchingPlot.code} chưa nối đường — hãy đặt đường nối vào trước.`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  // 4. Funds check (only when placing new building)
  if (!relocateBuildingId && playerCashVND < bp.buildCostVND) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Thiếu kinh phí (${bp.buildCostVND.toLocaleString('vi-VN')} đ).`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: roadOk,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  if (!roadOk) {
    return {
      status: 'warning',
      canPlace: true,
      reason: `Cảnh báo: Chưa có đường sát cạnh lô ${matchingPlot.code} (vẫn xây được).`,
      snappedCenter: [sx, sz],
      plotId: matchingPlot.plotId,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
    };
  }

  return {
    status: 'valid',
    canPlace: true,
    reason: relocateBuildingId
      ? `Hợp lệ — Di dời tới ${matchingPlot.code}`
      : `Hợp lệ — Đặt tại ${matchingPlot.code} (Kết nối đường tốt)`,
    snappedCenter: [sx, sz],
    plotId: matchingPlot.plotId,
    hasRoadAccess: true,
    gridSizeUsed: CONSTRUCTION_GRID_SIZES.building,
  };
}

export function validateRoadPlacement(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number,
  playerCashVND: number
): PlacementValidationResult {
  const bp = MODULAR_ROAD_BY_ID[blueprintId];
  if (!bp) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Không tìm thấy mẫu đường.',
      snappedCenter: [rawX, rawZ],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
    };
  }

  const [sx, sz] = snapToGrid(rawX, rawZ, CONSTRUCTION_GRID_SIZES.road);
  if (sx < -57 || sx > 57 || sz < -43 || sz > 40) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Ngoài phạm vi quy hoạch Brew & Dream Town.',
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
    };
  }

  const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  const rw = norm === 90 || norm === 270 ? bp.size[1] : bp.size[0];
  const rd = norm === 90 || norm === 270 ? bp.size[0] : bp.size[1];
  const roadBox: AABB2D = {
    minX: sx - rw / 2,
    maxX: sx + rw / 2,
    minZ: sz - rd / 2,
    maxZ: sz + rd / 2,
  };

  // Reject overlap with core or constructed buildings
  for (const b of CITY_BUILDINGS) {
    if (b.subCategory === 'expansion_lot' || b.subCategory === 'park') continue;
    const box: AABB2D = {
      minX: b.center[0] - b.size[0] / 2,
      maxX: b.center[0] + b.size[0] / 2,
      minZ: b.center[1] - b.size[2] / 2,
      maxZ: b.center[1] + b.size[2] / 2,
    };
    if (aabbOverlaps(roadBox, box, -0.1)) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: `Đoạn đường đè lên ${b.name}.`,
        snappedCenter: [sx, sz],
        plotId: null,
        hasRoadAccess: false,
        gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
      };
    }
  }
  for (const cb of Object.values(state.constructedBuildings)) {
    const rSize = getRotatedFootprint(cb.size, cb.rotationDeg);
    const box: AABB2D = {
      minX: cb.center[0] - rSize[0] / 2,
      maxX: cb.center[0] + rSize[0] / 2,
      minZ: cb.center[1] - rSize[2] / 2,
      maxZ: cb.center[1] + rSize[2] / 2,
    };
    if (aabbOverlaps(roadBox, box, -0.1)) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: `Đoạn đường đè lên công trình ${cb.name}.`,
        snappedCenter: [sx, sz],
        plotId: null,
        hasRoadAccess: false,
        gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
      };
    }
  }

  for (const er of Object.values(state.constructedRoads)) {
    if (Math.hypot(er.center[0] - sx, er.center[1] - sz) < 2.4) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: 'Đã có đoạn đường tại ô lưới này.',
        snappedCenter: [sx, sz],
        plotId: null,
        hasRoadAccess: true,
        gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
      };
    }
  }

  if (playerCashVND < bp.costVND) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Không đủ ${bp.costVND.toLocaleString('vi-VN')} đ làm đường.`,
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
    };
  }

  const connectsNetwork = hasRoadAccessNearBounds(state, {
    minX: sx - 1,
    maxX: sx + 1,
    minZ: sz - 1,
    maxZ: sz + 1,
  });

  if (!connectsNetwork) {
    return {
      status: 'warning',
      canPlace: true,
      reason: 'Cảnh báo: Đoạn đường chưa nối với mạng đường chính (nối thêm để NPC đi tới).',
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
    };
  }

  return {
    status: 'valid',
    canPlace: true,
    reason: 'Hợp lệ — Kết nối vào mạng giao thông thành phố.',
    snappedCenter: [sx, sz],
    plotId: null,
    hasRoadAccess: true,
    gridSizeUsed: CONSTRUCTION_GRID_SIZES.road,
  };
}

export function validateDecorationPlacement(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  freePlacement: boolean,
  playerCashVND: number
): PlacementValidationResult {
  const bp = MODULAR_DECO_BY_ID[blueprintId];
  if (!bp) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Không tìm thấy vật trang trí.',
      snappedCenter: [rawX, rawZ],
      plotId: null,
      hasRoadAccess: true,
      gridSizeUsed: CONSTRUCTION_GRID_SIZES.decoration,
    };
  }

  const grid = freePlacement ? 0 : CONSTRUCTION_GRID_SIZES.decoration;
  const [sx, sz] = snapToGrid(rawX, rawZ, grid);
  if (sx < -57 || sx > 57 || sz < -43 || sz > 40) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: 'Vị trí ngoài ranh giới thành phố.',
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: false,
      gridSizeUsed: grid,
    };
  }

  const pBox: AABB2D = {
    minX: sx - bp.footprintSize[0] / 2,
    maxX: sx + bp.footprintSize[0] / 2,
    minZ: sz - bp.footprintSize[1] / 2,
    maxZ: sz + bp.footprintSize[1] / 2,
  };
  for (const cb of Object.values(state.constructedBuildings)) {
    if (cb.category === 'Recreation') continue;
    const rSize = getRotatedFootprint(cb.size, cb.rotationDeg);
    const box: AABB2D = {
      minX: cb.center[0] - rSize[0] / 2,
      maxX: cb.center[0] + rSize[0] / 2,
      minZ: cb.center[1] - rSize[2] / 2,
      maxZ: cb.center[1] + rSize[2] / 2,
    };
    if (aabbOverlaps(pBox, box, -0.05)) {
      return {
        status: 'invalid',
        canPlace: false,
        reason: `Không thể đặt xuyên vào tường ${cb.name}.`,
        snappedCenter: [sx, sz],
        plotId: null,
        hasRoadAccess: true,
        gridSizeUsed: grid,
      };
    }
  }

  if (playerCashVND < bp.costVND) {
    return {
      status: 'invalid',
      canPlace: false,
      reason: `Thiếu ${bp.costVND.toLocaleString('vi-VN')} đ.`,
      snappedCenter: [sx, sz],
      plotId: null,
      hasRoadAccess: true,
      gridSizeUsed: grid,
    };
  }

  return {
    status: 'valid',
    canPlace: true,
    reason: freePlacement
      ? 'Hợp lệ — Đặt tự do không khóa lưới.'
      : 'Hợp lệ — Khớp lưới chi tiết 0.5m.',
    snappedCenter: [sx, sz],
    plotId: null,
    hasRoadAccess: true,
    gridSizeUsed: grid,
  };
}

/**
 * Construction Execution
 */
export function placeModularBuilding(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number,
  playerCashVND: number
): { ok: boolean; message: string; cashDeltaVND: number; buildingId?: string } {
  const check = validateBuildingPlacement(
    state,
    blueprintId,
    rawX,
    rawZ,
    rotationDeg,
    playerCashVND
  );
  if (!check.canPlace || !check.plotId) {
    return { ok: false, message: check.reason, cashDeltaVND: 0 };
  }

  const bp = MODULAR_BUILDING_BY_ID[blueprintId];
  const plot = state.landPlots[check.plotId];
  if (!bp || !plot) {
    return { ok: false, message: 'Dữ liệu lô đất không hợp lệ.', cashDeltaVND: 0 };
  }

  const seq = state.nextConstructionSeq;
  state.nextConstructionSeq += 1;
  const buildingId = `bld_mod_${seq}`;
  const normRot = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  const { entrancePos, entranceFacingY } = computeEntranceFromCenter(
    check.snappedCenter,
    bp.footprintSize,
    normRot
  );

  const rec: ConstructedBuildingRecord = {
    buildingId,
    blueprintId: bp.blueprintId,
    name: `${bp.name} #${seq}`,
    category: bp.category,
    subCategory: bp.subCategory,
    districtId: plot.districtId,
    plotId: plot.plotId,
    center: check.snappedCenter,
    size: [...bp.footprintSize],
    rotationDeg: normRot,
    entrancePos,
    entranceFacingY,
    entranceNodeId: `ent_dyn_${buildingId}`,
    level: 1,
    status: 'constructing',
    buildDurationSeconds: bp.buildDurationSeconds,
    buildRemainingSeconds: bp.buildDurationSeconds,
    totalInvestedVND: bp.buildCostVND,
    assignedCitizenIds: [],
    facadeHex: bp.facadeHex,
    roofHex: bp.roofHex,
    awningHex: bp.awningHex,
    createdAtDay: state.clock.day,
  };

  state.constructedBuildings[buildingId] = rec;
  state.buildingLevels[buildingId] = 1;
  plot.occupyingBuildingId = buildingId;

  logConstructionTx(state, {
    fromId: 'biz_brew_dream',
    fromName: 'Brew & Dream Coffee Shop',
    toId: 'city_treasury',
    toName: 'Sở Xây Dựng Thành Phố',
    category: 'construction',
    itemName: `Khởi công ${rec.name} tại ${plot.code}`,
    quantity: 1,
    amountVND: bp.buildCostVND,
    relatedObjectId: buildingId,
  });

  return {
    ok: true,
    message: `Đã khởi công ${rec.name} trên lô ${plot.code} (${bp.buildDurationSeconds}s)!`,
    cashDeltaVND: -bp.buildCostVND,
    buildingId,
  };
}

export function placeModularRoad(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number,
  playerCashVND: number
): { ok: boolean; message: string; cashDeltaVND: number; roadId?: string } {
  const check = validateRoadPlacement(
    state,
    blueprintId,
    rawX,
    rawZ,
    rotationDeg,
    playerCashVND
  );
  if (!check.canPlace) {
    return { ok: false, message: check.reason, cashDeltaVND: 0 };
  }

  const bp = MODULAR_ROAD_BY_ID[blueprintId];
  if (!bp) return { ok: false, message: 'Không tìm thấy mẫu đường.', cashDeltaVND: 0 };

  const seq = state.nextConstructionSeq;
  state.nextConstructionSeq += 1;
  const roadId = `road_mod_${seq}`;
  const normRot = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;

  const rec: ConstructedRoadRecord = {
    roadId,
    blueprintId: bp.blueprintId,
    kind: bp.kind,
    center: check.snappedCenter,
    size: [...bp.size],
    rotationDeg: normRot,
    nodeId: `road_node_${seq}`,
    neighborIds: [],
    costPaidVND: bp.costVND,
  };

  state.constructedRoads[roadId] = rec;
  recomputePlotRoadAccess(state);

  logConstructionTx(state, {
    fromId: 'biz_brew_dream',
    fromName: 'Brew & Dream Coffee Shop',
    toId: 'city_treasury',
    toName: 'Công Chính Đô Thị',
    category: 'road',
    itemName: `Thi công ${bp.name}`,
    quantity: 1,
    amountVND: bp.costVND,
    relatedObjectId: roadId,
  });

  return {
    ok: true,
    message:
      check.status === 'warning'
        ? `Đã đặt ${bp.name} (chú ý: chưa nối mạng đường chính).`
        : `Đã thi công ${bp.name} & cập nhật mạng giao thông!`,
    cashDeltaVND: -bp.costVND,
    roadId,
  };
}

export function placeDecoration(
  state: CitySimulationState,
  blueprintId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number,
  freePlacement: boolean,
  playerCashVND: number
): { ok: boolean; message: string; cashDeltaVND: number; decorationId?: string } {
  const check = validateDecorationPlacement(
    state,
    blueprintId,
    rawX,
    rawZ,
    freePlacement,
    playerCashVND
  );
  if (!check.canPlace) {
    return { ok: false, message: check.reason, cashDeltaVND: 0 };
  }

  const bp = MODULAR_DECO_BY_ID[blueprintId];
  if (!bp) return { ok: false, message: 'Không tìm thấy mẫu trang trí.', cashDeltaVND: 0 };

  const seq = state.nextConstructionSeq;
  state.nextConstructionSeq += 1;
  const decorationId = `dec_mod_${seq}`;

  state.placedDecorations[decorationId] = {
    decorationId,
    blueprintId: bp.blueprintId,
    kind: bp.kind,
    center: check.snappedCenter,
    rotationDeg: Math.round(rotationDeg) % 360,
    costPaidVND: bp.costVND,
  };

  state.services.cityHappinessScore = Math.min(
    100,
    Math.round(state.services.cityHappinessScore + bp.happinessBonus)
  );

  logConstructionTx(state, {
    fromId: 'biz_brew_dream',
    fromName: 'Brew & Dream Coffee Shop',
    toId: 'city_treasury',
    toName: 'Cảnh Quan Đô Thị',
    category: 'decoration',
    itemName: `Lắp đặt ${bp.name}`,
    quantity: 1,
    amountVND: bp.costVND,
    relatedObjectId: decorationId,
  });

  return {
    ok: true,
    message: `Đã đặt ${bp.name}!`,
    cashDeltaVND: -bp.costVND,
    decorationId,
  };
}

const NEW_CITIZEN_NAMES = [
  'Bạn Ngọc Lan',
  'Anh Hoàng Nam',
  'Chị Thảo Vy',
  'Bạn Quốc Bảo',
  'Cô Mỹ Linh',
  'Anh Trọng Nghĩa',
  'Bạn Hà My',
  'Chú Văn Thành',
];
const NEW_CITIZEN_ARCHETYPES = [
  'npc_mai_anh',
  'npc_minh_khoa',
  'npc_tuan_linh',
  'npc_chi_hanh',
  'npc_co_tu',
  'npc_anh_tai',
];
const NEW_CITIZEN_OCCUPATIONS: OccupationArchetypeId[] = [
  'Student',
  'OfficeWorker',
  'Barista',
  'Baker',
  'Teacher',
  'ShopOwner',
  'DeliveryWorker',
  'RetiredCitizen',
];

function createResidentForBuilding(
  state: CitySimulationState,
  buildingId: string,
  entrancePos: [number, number],
  indexOffset: number
): CitizenState {
  const idx = Object.keys(state.citizens).length + indexOffset;
  const npcId = `cit_res_${buildingId}_${indexOffset}`;
  const name = NEW_CITIZEN_NAMES[idx % NEW_CITIZEN_NAMES.length];
  const archetypeId = NEW_CITIZEN_ARCHETYPES[idx % NEW_CITIZEN_ARCHETYPES.length];
  const occupationKey = NEW_CITIZEN_OCCUPATIONS[idx % NEW_CITIZEN_OCCUPATIONS.length];
  const archDef = CITIZEN_ARCHETYPES[occupationKey];
  const { firstName, lastName } = splitVietnameseName(name);
  const personality = { ...archDef.defaultPersonality };
  const walletVND = 320000;
  const salaryPerShiftVND = Math.round(
    (archDef.incomeRangeVND[0] + archDef.incomeRangeVND[1]) / 2
  );
  const schedule = generateDailyScheduleForCitizen({
    occupationKey,
    ageCategory: archDef.ageCategory,
    homeBuildingId: buildingId,
    jobBuildingId: 'bld_office',
    personality,
  });

  return {
    npcId,
    archetypeId,
    occupationKey,
    firstName,
    lastName,
    ageCategory: archDef.ageCategory,
    characterProfile: `${archDef.label} mới dọn đến khu quy hoạch.`,
    name: `${name}`,
    roleLabel: archDef.label,
    homeBuildingId: buildingId,
    jobBuildingId: 'bld_office',
    salaryPerShiftVND,
    walletVND,
    needs: createInitialCitizenNeeds(occupationKey, walletVND),
    personality,
    preferences: [...archDef.defaultPreferences],
    relationships: { cit_anh_duy: 72 },
    schedule,
    currentActivity: 'AtHome',
    fsmState: 'Idle',
    animationState: 'idle',
    currentDistrictId: getDistrictForPoint(entrancePos[0], entrancePos[1]),
    currentBuildingId: buildingId,
    targetBuildingId: buildingId,
    waypointIds: [],
    waypointIndex: 0,
    x: entrancePos[0],
    z: entrancePos[1],
    facingY: 0,
    walkSpeed: 2.25,
    isOutdoors: false,
    umbrellaOpen: false,
    lastThought: 'Ngôi nhà mới thật tiện nghi, sáng mai ghé Brew & Dream uống cà phê!',
    lastPaydayDay: 0,
    lastPaidShift: null,
    paidShiftKeys: [],
    lastCafeOrderMinute: -90,
    decisionCooldownUntilMinute: -999,
    lastDecisionScore: 50,
    activeInterruption: null,
    activeInteractionId: null,
    interactionPartnerId: null,
    groupId: null,
    importantMemories: [
      {
        id: `mem_movein_${npcId}`,
        day: state.clock.day,
        minuteOfDay: Math.floor(state.clock.minuteOfDay),
        category: 'housing',
        summary: 'Chuyển đến sinh sống tại khu dân cư mới của Brew & Dream Town.',
        sentiment: 'positive',
        relatedEntityId: buildingId,
      },
    ],
    visualProfile: buildCitizenVisualProfile(npcId, archetypeId, archDef.ageCategory, occupationKey),
    reservedSlotKey: null,
    stuckSeconds: 0,
    lastProgressX: entrancePos[0],
    lastProgressZ: entrancePos[1],
    navRecoveryCount: 0,
    lastEvalTotalMinutes: (state.clock.day - 1) * 1440 + state.clock.minuteOfDay,
  };
}

function makeBusinessForConstructedShop(
  rec: ConstructedBuildingRecord
): BusinessState {
  const businessId = `biz_${rec.buildingId}`;
  const isBakery = rec.subCategory === 'bakery';
  const isGrocery = rec.subCategory === 'grocery';
  return {
    businessId,
    buildingId: rec.buildingId,
    name: rec.name,
    categoryLabel:
      isBakery
        ? 'Lò bánh khu mới'
        : isGrocery
        ? 'Nông sản & Nguyên liệu'
        : 'Cửa hàng khu mới',
    ownerType: 'npc',
    cashVND: 3200000,
    dailyRevenueVND: 0,
    dailyExpenseVND: 0,
    customersServedToday: 0,
    products: [
      {
        itemId: `${businessId}_item_1`,
        name: isBakery
          ? 'Bánh mì bơ sữa nóng'
          : isGrocery
          ? 'Sữa tươi & Hạt cà phê chọn lọc'
          : `Sản phẩm đặc trưng ${rec.name}`,
        unit: isGrocery ? 'túi' : 'phần',
        stock: 25,
        maxStock: 50,
        unitCostVND: 12000,
        retailPriceVND: 28000,
        wholesalePriceVND: isBakery || isGrocery ? 16000 : undefined,
        linkedBrewIngredientId: isBakery ? 'ing_croissant' : isGrocery ? 'ing_fresh_milk' : undefined,
      },
    ],
  };
}

/**
 * Registers operational gameplay functionality (Business, Residents, Public buffs, BuildingRuntime)
 * Called once construction countdown reaches zero. Reversible via demolishConstructedBuilding.
 */
export function registerConstructedBuilding(
  state: CitySimulationState,
  rec: ConstructedBuildingRecord
): void {
  const bp = MODULAR_BUILDING_BY_ID[rec.blueprintId];
  rec.status = 'operational';

  state.buildings[rec.buildingId] = {
    buildingId: rec.buildingId,
    isOpen: isAnyBuildingOpenAtMinute(state, rec.buildingId, state.clock.minuteOfDay),
    currentOccupantIds: [],
    conditionPct: 100,
    lastVisitedMinute: Math.floor(state.clock.minuteOfDay),
  };

  if (rec.category === 'Commercial') {
    const biz = makeBusinessForConstructedShop(rec);
    rec.businessId = biz.businessId;
    state.businesses[biz.businessId] = biz;
  } else if (rec.category === 'Residential') {
    const spawnCount = Math.min(2, bp?.capacity ?? 2);
    for (let i = 0; i < spawnCount; i++) {
      const cit = createResidentForBuilding(state, rec.buildingId, rec.entrancePos, i);
      if (!state.citizens[cit.npcId]) {
        state.citizens[cit.npcId] = cit;
        rec.assignedCitizenIds.push(cit.npcId);
      }
    }
    reconcileResidences(state);
    reconcileJobs(state);
  } else if (rec.subCategory === 'police' || rec.subCategory === 'fire') {
    state.services.safetyScore = Math.min(100, state.services.safetyScore + 4);
  }

  if (bp) {
    state.services.cityHappinessScore = Math.min(
      100,
      Math.round(state.services.cityHappinessScore + bp.happinessBonus)
    );
  }
}

export function stepConstructionTimers(
  state: CitySimulationState,
  realDt: number,
  onCompleted?: (rec: ConstructedBuildingRecord) => void
): void {
  if (state.clock.timeScale === 0) return;
  const speed = Math.max(1, state.clock.timeScale * 0.85);
  for (const rec of Object.values(state.constructedBuildings)) {
    if (rec.status !== 'constructing') continue;
    rec.buildRemainingSeconds = Math.max(0, rec.buildRemainingSeconds - realDt * speed);
    if (rec.buildRemainingSeconds <= 0) {
      registerConstructedBuilding(state, rec);
      onCompleted?.(rec);
    }
  }
}

/**
 * Deterministic Upgrade System (Level 1..3; computes stats cleanly from level so reload never duplicates effects)
 */
export function upgradeBuilding(
  state: CitySimulationState,
  buildingId: string,
  playerCashVND: number
): { ok: boolean; message: string; cashDeltaVND: number; newLevel: number } {
  const currentLevel = state.buildingLevels[buildingId] ?? 1;
  if (currentLevel >= 3) {
    return { ok: false, message: 'Công trình đã đạt cấp tối đa (Cấp 3).', cashDeltaVND: 0, newLevel: currentLevel };
  }

  // Support upgrading core Brew & Dream Coffee Shop outdoor terrace/capacity!
  if (buildingId === 'bld_brew_dream') {
    const cost = currentLevel === 1 ? 260000 : 420000;
    if (playerCashVND < cost) {
      return {
        ok: false,
        message: `Cần ${cost.toLocaleString('vi-VN')} đ để nâng cấp Brew & Dream lên Cấp ${currentLevel + 1}.`,
        cashDeltaVND: 0,
        newLevel: currentLevel,
      };
    }
    const nextLevel = currentLevel + 1;
    state.buildingLevels[buildingId] = nextLevel;
    state.services.cityHappinessScore = Math.min(100, state.services.cityHappinessScore + 3);
    logConstructionTx(state, {
      fromId: 'biz_brew_dream',
      fromName: 'Brew & Dream Coffee Shop',
      toId: 'city_treasury',
      toName: 'Nhà Thầu Kiến Trúc',
      category: 'upgrade',
      itemName: `Nâng cấp Brew & Dream lên Cấp ${nextLevel}`,
      quantity: 1,
      amountVND: cost,
      relatedObjectId: buildingId,
    });
    return {
      ok: true,
      message: `Brew & Dream đã nâng lên Cấp ${nextLevel}! Mở rộng sân vườn & thu hút thêm khách.`,
      cashDeltaVND: -cost,
      newLevel: nextLevel,
    };
  }

  const rec = state.constructedBuildings[buildingId];
  if (!rec) {
    return { ok: false, message: 'Chỉ có thể nâng cấp Brew & Dream hoặc công trình do bạn xây.', cashDeltaVND: 0, newLevel: currentLevel };
  }
  if (rec.status !== 'operational') {
    return { ok: false, message: 'Chờ xây dựng hoàn tất trước khi nâng cấp.', cashDeltaVND: 0, newLevel: currentLevel };
  }

  const bp = MODULAR_BUILDING_BY_ID[rec.blueprintId];
  const baseCost = bp?.upgradeCostBaseVND ?? 150000;
  const cost = baseCost * currentLevel;
  if (playerCashVND < cost) {
    return {
      ok: false,
      message: `Không đủ ${cost.toLocaleString('vi-VN')} đ để nâng cấp lên Cấp ${currentLevel + 1}.`,
      cashDeltaVND: 0,
      newLevel: currentLevel,
    };
  }

  const nextLevel = currentLevel + 1;
  rec.level = nextLevel;
  rec.totalInvestedVND += cost;
  state.buildingLevels[buildingId] = nextLevel;

  // Apply level-based deterministic expansion
  if (rec.category === 'Residential') {
    const newCit = createResidentForBuilding(state, rec.buildingId, rec.entrancePos, nextLevel + 5);
    if (!state.citizens[newCit.npcId]) {
      state.citizens[newCit.npcId] = newCit;
      rec.assignedCitizenIds.push(newCit.npcId);
    }
  } else if (rec.category === 'Commercial' && rec.businessId && state.businesses[rec.businessId]) {
    const biz = state.businesses[rec.businessId];
    for (const prod of biz.products) {
      prod.maxStock = 50 + (nextLevel - 1) * 25;
      prod.stock = Math.min(prod.maxStock, prod.stock + 15);
    }
  } else {
    state.services.cityHappinessScore = Math.min(100, state.services.cityHappinessScore + 3);
  }

  logConstructionTx(state, {
    fromId: 'biz_brew_dream',
    fromName: 'Brew & Dream Coffee Shop',
    toId: 'city_treasury',
    toName: 'Nhà Thầu Kiến Trúc',
    category: 'upgrade',
    itemName: `Nâng cấp ${rec.name} lên Cấp ${nextLevel}`,
    quantity: 1,
    amountVND: cost,
    relatedObjectId: rec.buildingId,
  });

  return {
    ok: true,
    message: `Đã nâng cấp ${rec.name} lên Cấp ${nextLevel}!`,
    cashDeltaVND: -cost,
    newLevel: nextLevel,
  };
}

/**
 * Relocation preserving stable Building ID, Level, Business Ledger, and Residents
 */
export function relocateConstructedBuilding(
  state: CitySimulationState,
  buildingId: string,
  rawX: number,
  rawZ: number,
  rotationDeg: number
): { ok: boolean; message: string } {
  const rec = state.constructedBuildings[buildingId];
  if (!rec) return { ok: false, message: 'Không tìm thấy công trình để di dời.' };

  const check = validateBuildingPlacement(
    state,
    rec.blueprintId,
    rawX,
    rawZ,
    rotationDeg,
    999999999,
    buildingId
  );
  if (!check.canPlace || !check.plotId) {
    return { ok: false, message: check.reason };
  }

  const oldPlot = state.landPlots[rec.plotId];
  if (oldPlot && oldPlot.occupyingBuildingId === buildingId) {
    oldPlot.occupyingBuildingId = null;
  }

  const newPlot = state.landPlots[check.plotId];
  if (newPlot) {
    newPlot.occupyingBuildingId = buildingId;
    rec.plotId = newPlot.plotId;
    rec.districtId = newPlot.districtId;
  }

  const normRot = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  rec.center = check.snappedCenter;
  rec.rotationDeg = normRot;
  const { entrancePos, entranceFacingY } = computeEntranceFromCenter(
    rec.center,
    rec.size,
    normRot
  );
  rec.entrancePos = entrancePos;
  rec.entranceFacingY = entranceFacingY;

  // Safely reposition any citizen currently inside to the new entrance
  for (const cit of Object.values(state.citizens)) {
    if (cit.currentBuildingId === buildingId) {
      cit.x = entrancePos[0];
      cit.z = entrancePos[1];
    }
  }

  return {
    ok: true,
    message: `Đã di dời ${rec.name} sang ${newPlot?.code ?? 'vị trí mới'} (giữ nguyên dữ liệu & cấp ${rec.level})!`,
  };
}

/**
 * Safe Demolition Pre-flight Check & Execution (Occupancy check + 70% Refund)
 */
export function getDemolitionImpact(
  state: CitySimulationState,
  buildingId: string
): DemolitionImpactInfo {
  const rec = state.constructedBuildings[buildingId];
  if (!rec) {
    return {
      canDemolish: false,
      activeOccupantCount: 0,
      hasLinkedBusiness: false,
      businessCashVND: 0,
      inventoryUnits: 0,
      refundVND: 0,
      warnings: ['Công trình cốt lõi của thành phố không thể tháo dỡ.'],
    };
  }

  const rt = state.buildings[buildingId];
  const occupantCount = rt ? rt.currentOccupantIds.length : 0;
  const biz = rec.businessId ? state.businesses[rec.businessId] : undefined;
  const invUnits = biz ? biz.products.reduce((s, p) => s + p.stock, 0) : 0;
  const refund = Math.round(rec.totalInvestedVND * 0.7);
  const warnings: string[] = [];

  if (occupantCount > 0) {
    warnings.push(`${occupantCount} cư dân đang bên trong sẽ được đưa ra vỉa hè an toàn.`);
  }
  if (rec.assignedCitizenIds.length > 0) {
    warnings.push(`${rec.assignedCitizenIds.length} cư dân đăng ký hộ khẩu tại đây sẽ chuyển sang khu chung cư.`);
  }
  if (biz) {
    warnings.push(`Cửa hàng "${biz.name}" (${invUnits} tồn kho) sẽ ngừng hoạt động.`);
  }

  return {
    canDemolish: true,
    activeOccupantCount: occupantCount,
    hasLinkedBusiness: Boolean(biz),
    businessCashVND: biz?.cashVND ?? 0,
    inventoryUnits: invUnits,
    refundVND: refund,
    warnings,
  };
}

export function demolishConstructedBuilding(
  state: CitySimulationState,
  buildingId: string
): { ok: boolean; message: string; cashDeltaVND: number } {
  const rec = state.constructedBuildings[buildingId];
  if (!rec) {
    return { ok: false, message: 'Không thể tháo dỡ công trình mặc định.', cashDeltaVND: 0 };
  }

  const impact = getDemolitionImpact(state, buildingId);
  const safeNodeId = findDynamicNearestRoadNode(state, rec.entrancePos[0], rec.entrancePos[1]);
  const safeNodes = getCombinedPedestrianNodes(state);
  const safeCoord = safeNodes[safeNodeId] ?? { x: 0, z: 6.2 };

  // Evacuate & reassign all citizens safely via ResidenceState capacity + slot cleanup
  relocateDisplacedResidents(state, buildingId);

  for (const cit of Object.values(state.citizens)) {
    cancelCitizenInteraction(state, cit.npcId);
    releaseCitizenSlots(state, cit.npcId);
    if (cit.jobBuildingId === buildingId) {
      cit.jobBuildingId = 'bld_office';
    }
    if (cit.currentBuildingId === buildingId || cit.targetBuildingId === buildingId) {
      cit.currentBuildingId = null;
      cit.isOutdoors = true;
      cit.x = safeCoord.x;
      cit.z = safeCoord.z;
      cit.targetBuildingId = cit.homeBuildingId;
      cit.waypointIds = [safeNodeId];
      cit.waypointIndex = 0;
      cit.reservedSlotKey = null;
      cit.fsmState = 'ReturningHome';
    }
  }

  // Unregister business, runtime building, plot occupancy, and building level
  if (rec.businessId) {
    delete state.businesses[rec.businessId];
  }
  delete state.buildings[buildingId];
  delete state.buildingLevels[buildingId];
  delete state.residences[buildingId];

  const plot = state.landPlots[rec.plotId];
  if (plot && plot.occupyingBuildingId === buildingId) {
    plot.occupyingBuildingId = null;
  }

  delete state.constructedBuildings[buildingId];
  reconcileResidences(state);
  reconcileJobs(state);

  logConstructionTx(state, {
    fromId: 'city_treasury',
    fromName: 'Quỹ Tái Thiết Đô Thị',
    toId: 'biz_brew_dream',
    toName: 'Brew & Dream Coffee Shop',
    category: 'demolition_refund',
    itemName: `Tháo dỡ ${rec.name} (hoàn 70%)`,
    quantity: 1,
    amountVND: impact.refundVND,
    relatedObjectId: buildingId,
  });

  return {
    ok: true,
    message: `Đã tháo dỡ ${rec.name} an toàn và hoàn trả ${impact.refundVND.toLocaleString('vi-VN')} đ (70%).`,
    cashDeltaVND: impact.refundVND,
  };
}

export function removeConstructedRoad(
  state: CitySimulationState,
  roadId: string
): { ok: boolean; message: string; cashDeltaVND: number } {
  const road = state.constructedRoads[roadId];
  if (!road) return { ok: false, message: 'Không tìm thấy đoạn đường.', cashDeltaVND: 0 };

  const removedNodeId = road.nodeId;
  delete state.constructedRoads[roadId];
  recomputePlotRoadAccess(state);

  // Reroute any citizen currently walking through removedNodeId
  for (const cit of Object.values(state.citizens)) {
    if (cit.waypointIds.includes(removedNodeId)) {
      const fromNode = findDynamicNearestRoadNode(state, cit.x, cit.z);
      const toNode = getBuildingEntranceNodeId(state, cit.targetBuildingId);
      cit.waypointIds = findDynamicPedestrianPath(state, fromNode, toNode);
      cit.waypointIndex = 0;
    }
  }

  const refund = Math.round(road.costPaidVND * 0.5);
  logConstructionTx(state, {
    fromId: 'city_treasury',
    fromName: 'Công Chính Đô Thị',
    toId: 'biz_brew_dream',
    toName: 'Brew & Dream Coffee Shop',
    category: 'demolition_refund',
    itemName: 'Thu hồi đoạn đường (hoàn 50%)',
    quantity: 1,
    amountVND: refund,
    relatedObjectId: roadId,
  });

  return {
    ok: true,
    message: `Đã tháo dỡ đoạn đường & cập nhật lộ trình NPC (+${refund.toLocaleString('vi-VN')} đ).`,
    cashDeltaVND: refund,
  };
}

export function removeDecoration(
  state: CitySimulationState,
  decorationId: string
): { ok: boolean; message: string; cashDeltaVND: number } {
  const deco = state.placedDecorations[decorationId];
  if (!deco) return { ok: false, message: 'Không tìm thấy vật trang trí.', cashDeltaVND: 0 };

  delete state.placedDecorations[decorationId];
  const refund = Math.round(deco.costPaidVND * 0.5);
  logConstructionTx(state, {
    fromId: 'city_treasury',
    fromName: 'Cảnh Quan Đô Thị',
    toId: 'biz_brew_dream',
    toName: 'Brew & Dream Coffee Shop',
    category: 'demolition_refund',
    itemName: `Thu hồi vật trang trí (hoàn 50%)`,
    quantity: 1,
    amountVND: refund,
    relatedObjectId: decorationId,
  });

  return {
    ok: true,
    message: `Đã tháo dỡ vật trang trí (+${refund.toLocaleString('vi-VN')} đ).`,
    cashDeltaVND: refund,
  };
}

