import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  applyInteractionArmPose,
  buildCharacterActorRig,
  CharacterActorRig,
  updateFaceExpression,
} from '../cafe3d/characterRig';
import { createCafeTextures } from '../cafe3d/textures';
import { ExpressionType } from '../cafe3d/types';
import {
  GRIP_PROFILES,
} from '../interaction/interactionCatalog';
import {
  cancelPlayerInteraction,
  detectBestCandidates,
  dropHeldItem,
  executeCandidateInteraction,
  handoverDrinkToCustomer,
  operateBaristaStation,
  processOrderPayment,
  respondToCustomerDialogue,
  spawnCustomerForService,
  startAnimatedPickup,
  stepInteractionWorld,
} from '../interaction/interactionEngine';
import { ProceduralInteractionAudio } from '../interaction/proceduralAudio';
import {
  buildHingedDoorMesh,
  buildPhysicalItemMesh,
  buildSpillDecalMesh,
  buildStorageCrateMesh,
} from '../interaction/propMeshes';
import {
  InteractionDetectionCandidate,
  InteractionEngineCallbacks,
  PaymentMethod,
} from '../interaction/types';
import { formatCityClock } from '../city/citySimulation';
import {
  BUILDING_BY_ID,
  CITY_BUILDINGS,
  CITY_DISTRICTS,
  computeSpringArmCollisionFraction,
  findNearestInteractable,
  getCameraObstacleBoxes,
  isPointInsideBrewAndDream,
  resolvePlayerWorldCollision,
} from '../city/cityWorldData';
import {
  MODULAR_BUILDING_BY_ID,
  MODULAR_BUILDINGS,
  MODULAR_DECO_BY_ID,
  MODULAR_DECORATIONS,
  MODULAR_ROAD_BY_ID,
  MODULAR_ROADS,
} from '../city/constructionData';
import {
  demolishConstructedBuilding,
  getDemolitionImpact,
  placeDecoration,
  placeModularBuilding,
  placeModularRoad,
  purchaseLandPlot,
  relocateConstructedBuilding,
  removeConstructedRoad,
  removeDecoration,
  sellLandPlot,
  upgradeBuilding,
  validateBuildingPlacement,
  validateDecorationPlacement,
  validateRoadPlacement,
} from '../city/constructionSystem';
import {
  BuildToolMode,
  CameraMode,
  CameraStyle,
  CitizenState,
  CityViewportProps,
  DistrictId,
  ModularBuildingCategory,
  NPCAnimationState,
  OverlayLayerKey,
  PlacementValidationResult,
  QualityProfile,
  UnifiedInteractable,
} from '../city/types';
import { buildCityEnvironment, CityEnvironmentHandle } from './cityEnvironment';
import { createCityTextures } from './cityTextures';
import { UnifiedInputRouter } from './inputRouter';
import { buildManagementOverlays } from './managementOverlays';
import {
  buildDecorationGroup,
  buildLandPlotOverlays,
  buildModularBuildingGroup,
  buildModularRoadGroup,
  createPlacementGhostPreview,
} from './modularBuilder3d';
import { buildVehicleRig, VehicleRig } from './vehicles3d';

const _vCamGoal = new THREE.Vector3();
const _vLookGoal = new THREE.Vector3();
const _vPivot = new THREE.Vector3();
const _vIdealCam = new THREE.Vector3();
const _vMoveDir = new THREE.Vector3();
const _vForward = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _groundHit = new THREE.Vector3();

function disposeGroupChildren(group: THREE.Group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
        const renderable = obj as THREE.Mesh;
        renderable.geometry?.dispose();
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => m.dispose());
        } else if (renderable.material) {
          renderable.material.dispose();
        }
      }
    });
  }
}

const OVERLAY_LAYER_OPTIONS: { key: OverlayLayerKey; label: string }[] = [
  { key: 'boundaries', label: 'Ranh giới' },
  { key: 'business', label: 'Kinh doanh' },
  { key: 'residential', label: 'Dân cư' },
  { key: 'traffic', label: 'Giao thông' },
  { key: 'population', label: 'Cư dân' },
  { key: 'navigation', label: 'Đường đi AI' },
];

function buildUmbrellaProp(): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.65, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.6 })
  );
  handle.position.y = 0.32;
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 0.24, 10),
    new THREE.MeshStandardMaterial({
      color: 0x8a57ea,
      roughness: 0.45,
      side: THREE.DoubleSide,
    })
  );
  canopy.position.y = 0.62;
  g.add(handle, canopy);
  g.position.set(0.24, 1.48, 0.14);
  g.visible = false;
  return g;
}

export const City3DViewport: React.FC<CityViewportProps> = (props) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const inputRouterRef = useRef<UnifiedInputRouter>(new UnifiedInputRouter());

  // Hybrid Camera & Open-World Exploration State (hydrated from persisted cityState)
  const [cameraMode, setCameraMode] = useState<CameraMode>(props.cityState.cameraMode ?? 'management');
  const [cameraStyle, setCameraStyle] = useState<CameraStyle>(props.cityState.cameraStyle ?? 'spring_arm');
  const [activeLayers, setActiveLayers] = useState<OverlayLayerKey[]>(
    props.cityState.activeOverlayLayers ?? ['boundaries']
  );
  const [qualityProfile, setQualityProfile] = useState<QualityProfile>(
    props.cityState.qualityProfile ?? 'pc_high'
  );
  const [activeInteriorId, setActiveInteriorId] = useState<string | null>(
    props.cityState.activeInteriorId ?? null
  );
  const [loadedDistrictCount, setLoadedDistrictCount] = useState<number>(6);
  const [camDistance, setCamDistance] = useState<number>(7.8);
  const [camHeight, setCamHeight] = useState<number>(3.4);
  const [lookSensitivity, setLookSensitivity] = useState<number>(1.0);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860 : false
  );
  const [showBakeryPanel, setShowBakeryPanel] = useState<boolean>(false);

  const [activeDistrictId, setActiveDistrictId] = useState<DistrictId | 'overview'>('overview');
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>('bld_brew_dream');
  const [selectedCitizenId, setSelectedCitizenId] = useState<string | null>(null);
  const [followedNpcId, setFollowedNpcId] = useState<string | null>(props.cityState.followedNpcId ?? null);
  const [selectedPlotId, setSelectedPlotId] = useState<string | null>('plot_d06_west');
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);
  const [selectedDecoId, setSelectedDecoId] = useState<string | null>(null);

  // Modular City Builder State
  const [buildTool, setBuildTool] = useState<BuildToolMode>({ kind: 'land' });
  const [buildingCategoryFilter, setBuildingCategoryFilter] = useState<ModularBuildingCategory | 'All'>('All');
  const [placementRotation, setPlacementRotation] = useState<number>(0);
  const [freeDecoPlacement, setFreeDecoPlacement] = useState<boolean>(false);
  const [validationPreview, setValidationPreview] = useState<PlacementValidationResult | null>(null);
  const [demolitionConfirmId, setDemolitionConfirmId] = useState<string | null>(null);

  const [nearbyInteractable, setNearbyInteractable] = useState<UnifiedInteractable | null>(null);
  const [nearbyCitizenId, setNearbyCitizenId] = useState<string | null>(null);
  const [nearbyCandidates, setNearbyCandidates] = useState<InteractionDetectionCandidate[]>([]);
  const [activeDialogueCustId, setActiveDialogueCustId] = useState<string | null>(null);
  const [interactionNotice, setInteractionNotice] = useState<string | null>(null);
  const [audioMuted, setAudioMuted] = useState<boolean>(
    props.cityState.interactionWorld?.audioMuted ?? false
  );
  const [interactionHudTick, setInteractionHudTick] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const audioRef = useRef<ProceduralInteractionAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new ProceduralInteractionAudio();
  }

  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const cameraStyleRef = useRef<CameraStyle>(cameraStyle);
  const activeLayersRef = useRef<OverlayLayerKey[]>(activeLayers);
  const qualityProfileRef = useRef<QualityProfile>(qualityProfile);
  const activeInteriorRef = useRef<string | null>(activeInteriorId);
  const camDistanceRef = useRef<number>(camDistance);
  const camHeightRef = useRef<number>(camHeight);
  const selectedBuildingRef = useRef<string | null>(selectedBuildingId);
  const selectedCitizenRef = useRef<string | null>(selectedCitizenId);
  const followedNpcRef = useRef<string | null>(followedNpcId);
  const buildToolRef = useRef<BuildToolMode>(buildTool);
  const placementRotationRef = useRef<number>(placementRotation);
  const freeDecoPlacementRef = useRef<boolean>(freeDecoPlacement);
  const hoverWorldPosRef = useRef<[number, number]>([2, -33]);
  const nearbyInteractableRef = useRef<UnifiedInteractable | null>(null);
  const nearbyCitizenRef = useRef<string | null>(null);
  const nearbyCandidatesRef = useRef<InteractionDetectionCandidate[]>([]);

  followedNpcRef.current = followedNpcId;

  cameraModeRef.current = cameraMode;
  cameraStyleRef.current = cameraStyle;
  activeLayersRef.current = activeLayers;
  qualityProfileRef.current = qualityProfile;
  activeInteriorRef.current = activeInteriorId;
  camDistanceRef.current = camDistance;
  camHeightRef.current = camHeight;
  selectedBuildingRef.current = selectedBuildingId;
  selectedCitizenRef.current = selectedCitizenId;
  buildToolRef.current = buildTool;
  placementRotationRef.current = placementRotation;
  freeDecoPlacementRef.current = freeDecoPlacement;
  nearbyInteractableRef.current = nearbyInteractable;
  nearbyCitizenRef.current = nearbyCitizenId;
  nearbyCandidatesRef.current = nearbyCandidates;

  useEffect(() => {
    inputRouterRef.current.sensitivity = lookSensitivity;
  }, [lookSensitivity]);

  // Keep parent state synced whenever camera/overlay/quality toggles
  useEffect(() => {
    propsRef.current.onCameraStateChange(cameraMode, cameraStyle, activeLayers, qualityProfile);
  }, [cameraMode, cameraStyle, activeLayers, qualityProfile]);

  const cameraGoalRef = useRef<{
    active: boolean;
    durationLeft: number;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    durationLeft: 0,
    pos: new THREE.Vector3(0, 32, 44),
    target: new THREE.Vector3(0, 1.0, 6),
  });

  // Exploration spherical offset & player teleport cue
  const exploreYawRef = useRef<number>(0);
  const explorePitchRef = useRef<number>(0.36);
  const playerTeleportRef = useRef<{ pending: boolean; x: number; z: number; facingY: number }>({
    pending: false,
    x: props.cityState.playerPosition[0],
    z: props.cityState.playerPosition[1],
    facingY: props.cityState.playerFacingY,
  });

  const switchCameraMode = useCallback((nextMode: CameraMode) => {
    setCameraMode(nextMode);
    if (nextMode === 'management') {
      cameraGoalRef.current.pos.set(0, 36, 46);
      cameraGoalRef.current.target.set(0, 1.0, 5);
      cameraGoalRef.current.durationLeft = 0.6;
      cameraGoalRef.current.active = true;
    } else if (nextMode === 'construction') {
      cameraGoalRef.current.pos.set(8, 34, -4);
      cameraGoalRef.current.target.set(6, 0.5, -28);
      cameraGoalRef.current.durationLeft = 0.6;
      cameraGoalRef.current.active = true;
    } else if (nextMode === 'exploration') {
      cameraGoalRef.current.durationLeft = 0.55;
      cameraGoalRef.current.active = false;
    }
  }, []);

  const focusDistrict = useCallback((id: DistrictId | 'overview') => {
    setActiveDistrictId(id);
    setCameraMode('management');
    if (id === 'overview') {
      cameraGoalRef.current.pos.set(0, 38, 48);
      cameraGoalRef.current.target.set(0, 0.8, 5);
    } else {
      const dist = CITY_DISTRICTS.find((d) => d.id === id);
      if (dist) {
        cameraGoalRef.current.pos.set(...dist.cameraPresetPos);
        cameraGoalRef.current.target.set(...dist.cameraPresetTarget);
      }
    }
    cameraGoalRef.current.durationLeft = 0.6;
    cameraGoalRef.current.active = true;
  }, []);

  const toggleFollowNpc = useCallback((npcId: string | null) => {
    setFollowedNpcId(npcId);
    followedNpcRef.current = npcId;
    propsRef.current.onFollowCitizen?.(npcId);
    if (npcId) {
      setSelectedCitizenId(npcId);
      setSelectedBuildingId(null);
      setCameraMode('inspection');
    }
  }, []);

  const focusBuilding = useCallback((buildingId: string) => {
    setFollowedNpcId(null);
    followedNpcRef.current = null;
    propsRef.current.onFollowCitizen?.(null);

    const def = BUILDING_BY_ID[buildingId];
    const dyn = propsRef.current.cityState.constructedBuildings?.[buildingId];
    const center = def?.center ?? dyn?.center;
    const distId = def?.districtId ?? dyn?.districtId;
    if (!center) return;
    setSelectedBuildingId(buildingId);
    setSelectedCitizenId(null);
    setCameraMode('inspection');
    const zOffset = distId === 'dist_03_commercial' || distId === 'dist_05_service' ? -15 : 15;
    cameraGoalRef.current.pos.set(center[0] + 6, 11, center[1] + zOffset);
    cameraGoalRef.current.target.set(center[0], 1.8, center[1]);
    cameraGoalRef.current.durationLeft = 0.55;
    cameraGoalRef.current.active = true;
  }, []);

  const enterBakeryInterior = useCallback((fromX: number, fromZ: number) => {
    propsRef.current.onEnterInterior('bld_bakery', [fromX, fromZ]);
    setActiveInteriorId('bld_bakery');
    setShowBakeryPanel(true);
    setCameraMode('exploration');
    playerTeleportRef.current = { pending: true, x: -10.0, z: 0.7, facingY: Math.PI };
    exploreYawRef.current = 0;
    explorePitchRef.current = 0.42;
    setCamDistance(5.2);
  }, []);

  const exitBakeryInterior = useCallback(() => {
    const ret = propsRef.current.cityState.exteriorReturnPos ?? [-10.0, 4.4];
    propsRef.current.onExitInterior();
    setActiveInteriorId(null);
    setShowBakeryPanel(false);
    playerTeleportRef.current = { pending: true, x: ret[0], z: ret[1], facingY: 0 };
    setCamDistance(7.8);
  }, []);

  const buildInteractionCallbacks = useCallback((): InteractionEngineCallbacks => {
    const p = propsRef.current;
    return {
      getIngredients: () => p.ingredientsRemaining ?? {
        ing_robusta: 1200,
        ing_condensed_milk: 420,
        ing_fresh_milk: 900,
        ing_egg_cream: 450,
        ing_peach_tea: 1100,
        ing_ice: 3200,
        ing_croissant: 40,
      },
      consumeIngredients: (recipeId) => p.onConsumeRecipeIngredients?.(recipeId) ?? true,
      addIngredientStock: (ingredientId, units) => p.onAddIngredientStock?.(ingredientId, units),
      addShopRevenueVND: (amountVND, tipVND, description, idempotencyKey) =>
        p.onRecordServicePayment?.(amountVND, tipVND, description, idempotencyKey) ?? true,
      recordOrderEvaluation: (order, stars, feedbackQuote) =>
        p.onRecordServiceEvaluation?.(order, stars, feedbackQuote),
      getCurrentShift: () => p.cityState.clock.currentShift,
      getCurrentSimMinute: () => p.cityState.clock.minuteOfDay,
      onPlayAudio: (cue) => {
        if (audioRef.current) {
          audioRef.current.muted = p.cityState.interactionWorld?.audioMuted ?? false;
          audioRef.current.play(cue);
        }
      },
      onNotify: (msg) => {
        setInteractionNotice(msg);
        p.onNotify?.(msg);
      },
    };
  }, []);

  const executeDropOrCancel = useCallback(() => {
    const world = propsRef.current.cityState.interactionWorld;
    if (!world) return;
    const cbs = buildInteractionCallbacks();

    if (world.player.fsmState === 'Interacting') {
      cancelPlayerInteraction(world);
      setInteractionNotice('Đã hủy tương tác an toàn.');
      setInteractionHudTick((t) => t + 1);
      return;
    }

    if (world.player.heldItemId) {
      const [px, pz] = propsRef.current.cityState.playerPosition;
      const res = dropHeldItem(world, px, pz, propsRef.current.cityState.playerFacingY, cbs);
      setInteractionNotice(res.reason);
      setInteractionHudTick((t) => t + 1);
      return;
    }

    if (world.player.seatedPropId) {
      const seat = world.seats[world.player.seatedPropId];
      if (seat) {
        const res = executeCandidateInteraction(
          world,
          {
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
          },
          cbs
        );
        setInteractionNotice(res.message);
        setInteractionHudTick((t) => t + 1);
      }
      return;
    }

    if (activeDialogueCustId) {
      setActiveDialogueCustId(null);
    }
  }, [activeDialogueCustId, buildInteractionCallbacks]);

  const executeContextualInteract = useCallback(() => {
    const world = propsRef.current.cityState.interactionWorld;
    const top = nearbyCandidatesRef.current[0];

    if (world && top) {
      const cbs = buildInteractionCallbacks();
      if (top.category === 'CustomerDialogue') {
        setActiveDialogueCustId(top.id);
        const cust = world.customers[top.id];
        const ord = cust?.orderId ? world.orders[cust.orderId] : null;
        if (ord && ord.dialogueStage === 'none') {
          const r = respondToCustomerDialogue(world, top.id, 'friendly', cbs);
          setInteractionNotice(r.message);
        } else {
          setInteractionNotice(`Đang phục vụ ${top.label}`);
        }
        setInteractionHudTick((t) => t + 1);
        return;
      }

      if (top.primaryAction === 'PickUp') {
        const res = startAnimatedPickup(world, top.id);
        setInteractionNotice(res.reason);
        if (!res.ok) propsRef.current.onNotify?.(res.reason);
        setInteractionHudTick((t) => t + 1);
        return;
      }

      const res = executeCandidateInteraction(world, top, cbs);
      setInteractionNotice(res.message);
      if (!res.ok) propsRef.current.onNotify?.(res.message);
      setInteractionHudTick((t) => t + 1);
      return;
    }

    const citId = nearbyCitizenRef.current;
    if (citId) {
      setSelectedCitizenId(citId);
      setSelectedBuildingId(null);
      propsRef.current.onTalkCitizen(citId);
      return;
    }

    const item = nearbyInteractableRef.current;
    if (!item) return;

    if (item.id === 'int_brew_pos') {
      propsRef.current.onOpenPosQueue();
      return;
    }
    if (item.id === 'int_brew_espresso') {
      propsRef.current.onOpenBaristaStation();
      return;
    }
    if (item.id === 'int_bakery_counter') {
      setShowBakeryPanel((v) => !v);
      return;
    }
    if (item.id === 'int_bakery_exit') {
      exitBakeryInterior();
      return;
    }
    if (item.buildingId === 'bld_bakery') {
      const [px, pz] = propsRef.current.cityState.playerPosition;
      enterBakeryInterior(px, pz);
      return;
    }
    if (item.buildingId === 'bld_brew_dream') {
      propsRef.current.onEnterBrewAndDream();
      return;
    }
    if (item.buildingId) {
      if (propsRef.current.cityState.constructedBuildings[item.buildingId]) {
        setSelectedBuildingId(item.buildingId);
        setSelectedCitizenId(null);
        setSelectedPlotId(null);
        setSelectedRoadId(null);
        setSelectedDecoId(null);
        setBuildTool({ kind: 'inspect' });
        switchCameraMode('construction');
        return;
      }
      setSelectedBuildingId(item.buildingId);
      setSelectedCitizenId(null);
      propsRef.current.onInteractBuildingAction(item.buildingId, 'primary');
    }
  }, [buildInteractionCallbacks, enterBakeryInterior, exitBakeryInterior, switchCameraMode]);

  const rotatePlacement = useCallback(() => {
    const step = buildToolRef.current.kind === 'decoration' ? 15 : 90;
    setPlacementRotation((prev) => (prev + step) % 360);
  }, []);

  const executePlacementAt = useCallback(
    (worldX: number, worldZ: number) => {
      const tool = buildToolRef.current;
      const state = propsRef.current.cityState;
      const cash = propsRef.current.playerCashVND;
      const rot = placementRotationRef.current;

      if (tool.kind === 'building') {
        const res = placeModularBuilding(state, tool.blueprintId, worldX, worldZ, rot, cash);
        if (!res.ok) {
          propsRef.current.onNotify?.(res.message);
          return;
        }
        if (res.buildingId) {
          setSelectedBuildingId(res.buildingId);
          setSelectedPlotId(null);
        }
        propsRef.current.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
      } else if (tool.kind === 'road') {
        const res = placeModularRoad(state, tool.blueprintId, worldX, worldZ, rot, cash);
        if (!res.ok) {
          propsRef.current.onNotify?.(res.message);
          return;
        }
        propsRef.current.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
      } else if (tool.kind === 'decoration') {
        const res = placeDecoration(
          state,
          tool.blueprintId,
          worldX,
          worldZ,
          rot,
          freeDecoPlacementRef.current,
          cash
        );
        if (!res.ok) {
          propsRef.current.onNotify?.(res.message);
          return;
        }
        propsRef.current.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
      } else if (tool.kind === 'relocate') {
        const res = relocateConstructedBuilding(state, tool.buildingId, worldX, worldZ, rot);
        if (!res.ok) {
          propsRef.current.onNotify?.(res.message);
          return;
        }
        setSelectedBuildingId(tool.buildingId);
        setBuildTool({ kind: 'inspect' });
        propsRef.current.onBuilderCashDelta?.(0, res.message);
      }
    },
    []
  );

  const executeInteractRef = useRef(executeContextualInteract);
  executeInteractRef.current = executeContextualInteract;

  const executeDropOrCancelRef = useRef(executeDropOrCancel);
  executeDropOrCancelRef.current = executeDropOrCancel;

  const switchModeRef = useRef(switchCameraMode);
  switchModeRef.current = switchCameraMode;

  const rotatePlacementRef = useRef(rotatePlacement);
  rotatePlacementRef.current = rotatePlacement;

  const executePlacementRef = useRef(executePlacementAt);
  executePlacementRef.current = executePlacementAt;

  const toggleLayer = (layer: OverlayLayerKey) => {
    setActiveLayers((prev) =>
      prev.includes(layer) ? prev.filter((k) => k !== layer) : [...prev, layer]
    );
  };

  // Persistent Three.js WebGL Lifecycle
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Trình duyệt hiện chưa hỗ trợ WebGL để hiển thị Thành Phố 3D.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(mountEl.clientWidth || 1000, mountEl.clientHeight || 620);
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    const aspect = (mountEl.clientWidth || 1000) / Math.max(1, mountEl.clientHeight || 620);
    const camera = new THREE.PerspectiveCamera(45, aspect, 0.25, 220);
    const initPx = propsRef.current.cityState.playerPosition[0];
    const initPz = propsRef.current.cityState.playerPosition[1];
    if (cameraModeRef.current === 'exploration') {
      camera.position.set(initPx, 3.4, initPz + 7.2);
    } else {
      camera.position.set(0, 32, 44);
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    if (cameraModeRef.current === 'exploration') {
      controls.target.set(initPx, 1.48, initPz);
    } else {
      controls.target.set(0, 1.0, 6);
    }
    controls.minDistance = 5;
    controls.maxDistance = 90;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = 0.2;

    const onControlStart = () => {
      if (cameraModeRef.current !== 'exploration') {
        cameraGoalRef.current.active = false;
      }
    };
    controls.addEventListener('start', onControlStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const cafeTextures = createCafeTextures(maxAniso);
    const cityTextures = createCityTextures(maxAniso);
    const envHandle: CityEnvironmentHandle = buildCityEnvironment(
      scene,
      cafeTextures,
      cityTextures,
      !isSoftwareGl
    );
    const overlaysHandle = buildManagementOverlays();
    scene.add(overlaysHandle.root);

    // Master Prompt 14: Dynamic Modular City Builder Scene Groups + Ghost Preview
    const dynamicConstructionRoot = new THREE.Group();
    dynamicConstructionRoot.name = 'DynamicConstructionRoot';
    scene.add(dynamicConstructionRoot);

    const landPlotsRoot = new THREE.Group();
    landPlotsRoot.name = 'LandPlotsRoot';
    scene.add(landPlotsRoot);

    const placementGhost = createPlacementGhostPreview();
    scene.add(placementGhost.group);

    const applyShopUpgrades = (ids: string[]) => {
      const has = (id: string) => ids.includes(id);
      envHandle.cafeEnv.upgradeProps.espressoPro.visible = has('upg_espresso_pro');
      envHandle.cafeEnv.upgradeProps.copperPhin.visible = has('upg_phin_copper');
      envHandle.cafeEnv.upgradeProps.acousticCorner.visible = has('upg_acoustic_corner');
      envHandle.cafeEnv.upgradeProps.uvSterilizer.visible = has('upg_uv_sterilizer');
      envHandle.cafeEnv.upgradeProps.wifiMesh.visible = has('upg_wifi_mesh');
    };
    applyShopUpgrades(propsRef.current.upgradesPurchasedIds);

    // Dynamic Citizen 3D Rigs + Umbrellas (with Phase 16 visual diversity overrides)
    const citizenRigs = new Map<
      string,
      { rig: CharacterActorRig; umbrella: THREE.Group; walkCycle: number }
    >();
    const spawnCitizenRig = (cit: CitizenState) => {
      const vp = cit.visualProfile;
      const rig = buildCharacterActorRig(
        `cit_${cit.npcId}`,
        vp?.baseSpecId ?? cit.archetypeId,
        cafeTextures.contactShadow,
        !isSoftwareGl,
        vp
          ? {
              skinHex: vp.skinHex,
              hairHex: vp.hairHex,
              topHex: vp.topHex,
              topAccentHex: vp.topAccentHex,
              bottomHex: vp.bottomHex,
              heightScale: vp.heightScale,
              hairStyle: vp.hairStyle,
              outfitStyle: vp.outfitStyle,
              hasGlasses: vp.hasGlasses,
              hasBackpack: vp.hasBackpack,
              hasHeadphones: vp.hasHeadphones,
            }
          : undefined
      );
      rig.root.position.set(cit.x, 0, cit.z);
      rig.root.rotation.y = cit.facingY;
      rig.hitProxy.userData = { pickType: 'citizen', citizenId: cit.npcId };

      const umbrella = buildUmbrellaProp();
      rig.root.add(umbrella);
      scene.add(rig.root);
      citizenRigs.set(cit.npcId, { rig, umbrella, walkCycle: Math.random() * 6 });
    };

    for (const cit of Object.values(propsRef.current.cityState.citizens)) {
      spawnCitizenRig(cit);
    }

    // Build Third-Person Player Avatar (Brew & Dream Owner)
    const playerRig = buildCharacterActorRig(
      'player_owner',
      'npc_anh_duy',
      cafeTextures.contactShadow,
      !isSoftwareGl
    );
    playerRig.selectionRing.material = new THREE.MeshBasicMaterial({
      color: 0x39693b,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    playerRig.root.position.set(
      propsRef.current.cityState.playerPosition[0],
      0,
      propsRef.current.cityState.playerPosition[1]
    );
    playerRig.root.rotation.y = propsRef.current.cityState.playerFacingY;
    scene.add(playerRig.root);

    // Master Prompt 16: Physical World Props, Hinged Doors, Spills, Crates, Service Customers & Highlight Ring
    const interactionPropsRoot = new THREE.Group();
    interactionPropsRoot.name = 'InteractionPropsRoot';
    scene.add(interactionPropsRoot);

    const interactionHighlightRing = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: 0x8a57ea,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    interactionHighlightRing.rotation.x = -Math.PI / 2;
    interactionHighlightRing.visible = false;
    scene.add(interactionHighlightRing);

    const iItemMeshes = new Map<string, { group: THREE.Group; sig: string }>();
    const iDoorMeshes = new Map<string, THREE.Group>();
    const iSpillMeshes = new Map<string, THREE.Group>();
    const iCrateMeshes = new Map<string, THREE.Group>();
    const iServiceCustomerRigs = new Map<string, CharacterActorRig>();
    let lastFootstepPhase = 0;

    const disposeInteractionObj = (obj: THREE.Object3D) => {
      obj.traverse((ch) => {
        if ((ch as THREE.Mesh).isMesh) {
          const m = ch as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    };

    // Build Pooled Vehicle Rigs
    const vehicleRigs = new Map<string, VehicleRig>();
    for (const veh of propsRef.current.cityState.vehicles) {
      const vr = buildVehicleRig(veh, !isSoftwareGl);
      vr.group.position.set(veh.x, 0, veh.z);
      vr.group.rotation.y = veh.facingY;
      scene.add(vr.group);
      vehicleRigs.set(veh.vehicleId, vr);
    }

    // Attach Shared Input Router + Pointer Look/Raycasting
    const detachInput = inputRouterRef.current.attach();
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let pointerDownPos = { x: 0, y: 0 };
    let isPointerDragging = false;
    let lastDragPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      lastDragPos = { x: e.clientX, y: e.clientY };
      isPointerDragging = true;
    };

    const projectGroundPlane = (clientX: number, clientY: number): [number, number] | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, camera);
      const hit = raycaster.ray.intersectPlane(_groundPlane, _groundHit);
      return hit ? [hit.x, hit.z] : null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isPointerDragging && cameraModeRef.current === 'exploration') {
        const dx = e.clientX - lastDragPos.x;
        const dy = e.clientY - lastDragPos.y;
        inputRouterRef.current.addLookDelta(dx, dy);
      }
      lastDragPos = { x: e.clientX, y: e.clientY };

      if (cameraModeRef.current === 'construction') {
        const pt = projectGroundPlane(e.clientX, e.clientY);
        if (pt) {
          hoverWorldPosRef.current = pt;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isPointerDragging = false;
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 7) return;

      // Construction Mode Placement / Land / Demolish Click Handling
      if (cameraModeRef.current === 'construction') {
        const tool = buildToolRef.current;
        if (
          tool.kind === 'building' ||
          tool.kind === 'road' ||
          tool.kind === 'decoration' ||
          tool.kind === 'relocate'
        ) {
          const pt = projectGroundPlane(e.clientX, e.clientY);
          if (pt) {
            hoverWorldPosRef.current = pt;
            if (e.pointerType !== 'touch') {
              executePlacementRef.current(pt[0], pt[1]);
            }
          }
          return;
        }
      }

      const rect = renderer.domElement.getBoundingClientRect();
      _mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      for (const hit of hits) {
        const ud = hit.object.userData;
        if (ud?.pickType === 'interactable' && ud.interactableId === 'int_bakery_counter') {
          setShowBakeryPanel(true);
          return;
        }
        if (ud?.pickType === 'interactable' && ud.interactableId === 'int_brew_pos') {
          propsRef.current.onOpenPosQueue();
          return;
        }
        if (ud?.pickType === 'interactable' && ud.interactableId === 'int_brew_espresso') {
          propsRef.current.onOpenBaristaStation();
          return;
        }
        if (ud?.pickType === 'citizen' && ud.citizenId) {
          setSelectedCitizenId(ud.citizenId);
          setSelectedBuildingId(null);
          return;
        }
        if (ud?.pickType === 'constructed_building' && ud.buildingId) {
          setSelectedBuildingId(ud.buildingId);
          setSelectedCitizenId(null);
          setSelectedPlotId(null);
          setSelectedRoadId(null);
          setSelectedDecoId(null);
          if (cameraModeRef.current === 'construction' && buildToolRef.current.kind === 'demolish') {
            setDemolitionConfirmId(ud.buildingId);
          }
          return;
        }
        if (ud?.pickType === 'constructed_road' && ud.roadId) {
          setSelectedRoadId(ud.roadId);
          setSelectedBuildingId(null);
          setSelectedPlotId(null);
          setSelectedDecoId(null);
          return;
        }
        if (ud?.pickType === 'decoration' && ud.decorationId) {
          setSelectedDecoId(ud.decorationId);
          setSelectedBuildingId(null);
          setSelectedPlotId(null);
          setSelectedRoadId(null);
          return;
        }
        if (ud?.pickType === 'land_plot' && ud.plotId) {
          setSelectedPlotId(ud.plotId);
          setSelectedBuildingId(null);
          setSelectedRoadId(null);
          setSelectedDecoId(null);
          return;
        }
        if (ud?.pickType === 'building' && ud.buildingId) {
          setSelectedBuildingId(ud.buildingId);
          setSelectedCitizenId(null);
          setSelectedPlotId(null);
          setSelectedRoadId(null);
          setSelectedDecoId(null);
          return;
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (cameraModeRef.current === 'exploration') {
        e.preventDefault();
        const nextD = Math.max(4.0, Math.min(13.5, camDistanceRef.current + e.deltaY * 0.005));
        camDistanceRef.current = nextD;
        setCamDistance(Number(nextD.toFixed(1)));
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      if (!mountEl) return;
      const w = mountEl.clientWidth || 1000;
      const h = mountEl.clientHeight || 620;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mountEl);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglError('Ngữ cảnh đồ họa WebGL tạm ngưng. Đang chờ khôi phục...');
    };
    const onContextRestored = () => setWebglError(null);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastAtmoKey = '';
    let lastInteriorSynced: string | null = '__init__';
    let lastQualitySynced: QualityProfile | '' = '';
    let playerWalkPhase = 0;
    let proximityAccum = 0;
    let streamingAccum = 0;
    let lastUpgradesKey = '';
    let lastConstructionKey = '';
    let lastLandPlotsKey = '';
    let lastGhostUiKey = '';

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function animateLimbs(
      rig: CharacterActorRig,
      animState: NPCAnimationState,
      speedRatio: number,
      phase: number,
      elapsed: number,
      dt: number
    ) {
      const bodies = rig.companion ? [rig.primary, rig.companion] : [rig.primary];
      for (const body of bodies) {
        if (animState === 'walk' || animState === 'run' || animState === 'carry' || speedRatio > 0.05) {
          const amp = animState === 'run' ? 0.68 : 0.48 + speedRatio * 0.2;
          const swing = Math.sin(phase) * amp;
          body.leftLeg.rotation.x = swing;
          body.rightLeg.rotation.x = -swing;
          body.leftArm.rotation.x = animState === 'carry' ? -0.55 : -swing * 0.72;
          body.rightArm.rotation.x = animState === 'carry' ? -0.55 : swing * 0.72;
          body.leftArm.rotation.z = THREE.MathUtils.damp(body.leftArm.rotation.z, 0, 8, dt);
          body.rightArm.rotation.z = THREE.MathUtils.damp(body.rightArm.rotation.z, 0, 8, dt);
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.72, 10, dt);
          body.torsoGroup.position.y = Math.abs(Math.cos(phase)) * (0.03 + speedRatio * 0.025);
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(
            body.torsoGroup.rotation.x,
            animState === 'run' ? 0.12 : 0.02,
            8,
            dt
          );
        } else if (animState === 'sit' || animState === 'eat' || animState === 'drink') {
          // Seated / dining / coffee sipping posture
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.56, 10, dt);
          body.leftLeg.rotation.x = THREE.MathUtils.damp(body.leftLeg.rotation.x, -1.15, 10, dt);
          body.rightLeg.rotation.x = THREE.MathUtils.damp(body.rightLeg.rotation.x, -1.15, 10, dt);
          const sipWave =
            animState === 'drink' || animState === 'eat'
              ? -0.85 + Math.sin(elapsed * 3.0) * 0.25
              : -0.35;
          body.rightArm.rotation.x = THREE.MathUtils.damp(body.rightArm.rotation.x, sipWave, 8, dt);
          body.leftArm.rotation.x = THREE.MathUtils.damp(body.leftArm.rotation.x, -0.35, 8, dt);
          body.torsoGroup.position.y = Math.sin(elapsed * 1.6) * 0.01;
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(body.torsoGroup.rotation.x, 0.06, 8, dt);
        } else if (animState === 'talk' || animState === 'gesture') {
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.72, 10, dt);
          body.leftLeg.rotation.x = THREE.MathUtils.damp(body.leftLeg.rotation.x, 0, 8, dt);
          body.rightLeg.rotation.x = THREE.MathUtils.damp(body.rightLeg.rotation.x, 0, 8, dt);
          const g = Math.sin(elapsed * 5.2) * 0.42 - 0.35;
          body.leftArm.rotation.x = THREE.MathUtils.damp(body.leftArm.rotation.x, g, 10, dt);
          body.rightArm.rotation.x = THREE.MathUtils.damp(body.rightArm.rotation.x, -g - 0.25, 10, dt);
          body.rightArm.rotation.z = THREE.MathUtils.damp(
            body.rightArm.rotation.z,
            animState === 'gesture' ? -0.35 : -0.1,
            8,
            dt
          );
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(
            body.torsoGroup.rotation.x,
            Math.sin(elapsed * 3.4) * 0.05,
            8,
            dt
          );
        } else if (animState === 'work' || animState === 'shop') {
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.72, 10, dt);
          body.leftLeg.rotation.x = THREE.MathUtils.damp(body.leftLeg.rotation.x, 0, 8, dt);
          body.rightLeg.rotation.x = THREE.MathUtils.damp(body.rightLeg.rotation.x, 0, 8, dt);
          body.leftArm.rotation.x = THREE.MathUtils.damp(
            body.leftArm.rotation.x,
            -0.45 + Math.sin(elapsed * 4.2) * 0.14,
            8,
            dt
          );
          body.rightArm.rotation.x = THREE.MathUtils.damp(
            body.rightArm.rotation.x,
            -0.45 - Math.sin(elapsed * 4.2) * 0.14,
            8,
            dt
          );
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(body.torsoGroup.rotation.x, 0.08, 8, dt);
        } else if (animState === 'sleep') {
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.45, 8, dt);
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(body.torsoGroup.rotation.x, 0.35, 8, dt);
          body.leftArm.rotation.x = THREE.MathUtils.damp(body.leftArm.rotation.x, -0.2, 8, dt);
          body.rightArm.rotation.x = THREE.MathUtils.damp(body.rightArm.rotation.x, -0.2, 8, dt);
        } else {
          // 'idle' | 'stand' | 'turn'
          body.hipsGroup.position.y = THREE.MathUtils.damp(body.hipsGroup.position.y, 0.72, 10, dt);
          body.leftLeg.rotation.x = THREE.MathUtils.damp(body.leftLeg.rotation.x, 0, 8, dt);
          body.rightLeg.rotation.x = THREE.MathUtils.damp(body.rightLeg.rotation.x, 0, 8, dt);
          body.leftArm.rotation.x = THREE.MathUtils.damp(
            body.leftArm.rotation.x,
            Math.sin(elapsed * 1.4) * 0.05,
            6,
            dt
          );
          body.rightArm.rotation.x = THREE.MathUtils.damp(
            body.rightArm.rotation.x,
            -Math.sin(elapsed * 1.4) * 0.05,
            6,
            dt
          );
          body.leftArm.rotation.z = THREE.MathUtils.damp(body.leftArm.rotation.z, 0, 8, dt);
          body.rightArm.rotation.z = THREE.MathUtils.damp(body.rightArm.rotation.z, 0, 8, dt);
          body.torsoGroup.position.y = Math.sin(elapsed * 2.0) * 0.015;
          body.torsoGroup.rotation.x = THREE.MathUtils.damp(body.torsoGroup.rotation.x, 0, 8, dt);
        }
      }
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;
      const { cityState, upgradesPurchasedIds } = propsRef.current;

      // Handle pending teleport from Bakery entry/exit or save load
      if (playerTeleportRef.current.pending) {
        playerRig.root.position.set(playerTeleportRef.current.x, 0, playerTeleportRef.current.z);
        playerRig.root.rotation.y = playerTeleportRef.current.facingY;
        playerTeleportRef.current.pending = false;
      }

      // Sync Quality Profile (PC High vs Mobile Eco)
      if (qualityProfileRef.current !== lastQualitySynced) {
        lastQualitySynced = qualityProfileRef.current;
        const eco = isSoftwareGl || qualityProfileRef.current === 'mobile_eco';
        renderer.setPixelRatio(eco ? 1 : Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = !eco;
      }

      // Sync Active Interior Visibility (Bakery Cutaway & Brew & Dream)
      const desiredInterior = activeInteriorRef.current;
      if (desiredInterior !== lastInteriorSynced) {
        lastInteriorSynced = desiredInterior;
        envHandle.setActiveInterior(desiredInterior);
      }

      // Sync Shop Upgrades
      const upgKey = upgradesPurchasedIds.join(',');
      if (upgKey !== lastUpgradesKey) {
        lastUpgradesKey = upgKey;
        applyShopUpgrades(upgradesPurchasedIds);
      }

      // Sync Atmosphere
      const atmoKey = `${cityState.clock.dayPhase}_${cityState.weather.current}_${Math.round(
        cityState.weather.rainIntensity01 * 20
      )}`;
      if (atmoKey !== lastAtmoKey) {
        lastAtmoKey = atmoKey;
        envHandle.applyAtmosphere(
          cityState.clock.dayPhase,
          cityState.weather.current,
          cityState.weather.rainIntensity01,
          scene
        );
      }

      // Consume Unified Input Action Frame
      const input = inputRouterRef.current.consumeFrame(cameraModeRef.current, dt);
      if (input.toggleHudPressed) setDockCollapsed((c) => !c);
      if (input.toggleModePressed) {
        const nextMode = cameraModeRef.current === 'exploration' ? 'management' : 'exploration';
        switchModeRef.current(nextMode);
      }
      if (input.buildModePressed) {
        const nextMode = cameraModeRef.current === 'construction' ? 'management' : 'construction';
        switchModeRef.current(nextMode);
      }
      if (input.rotatePressed && cameraModeRef.current === 'construction') {
        rotatePlacementRef.current();
      }
      if (input.toggleStylePressed) {
        setCameraStyle((s) => (s === 'spring_arm' ? 'fixed_chase' : 'spring_arm'));
      }
      if (input.interactPressed) {
        executeInteractRef.current();
      }
      if (input.dropOrCancelPressed) {
        executeDropOrCancelRef.current();
      }
      if (input.toggleAudioMutePressed) {
        const iw = cityState.interactionWorld;
        if (iw) {
          iw.audioMuted = !iw.audioMuted;
          if (audioRef.current) audioRef.current.muted = iw.audioMuted;
          setAudioMuted(iw.audioMuted);
          setInteractionNotice(iw.audioMuted ? 'Đã tắt âm thanh tương tác.' : 'Đã bật âm thanh tương tác.');
        }
      }
      if (input.confirmPressed) {
        const iw = cityState.interactionWorld;
        if (iw) {
          const cbs = buildInteractionCallbacks();
          const waitingOrd = Object.values(iw.orders).find(
            (o) => o.paymentState !== 'Paid' && (o.orderState === 'Queued' || o.orderState === 'Ordering')
          );
          if (waitingOrd) {
            const res = processOrderPayment(iw, waitingOrd.orderId, waitingOrd.paymentMethod, cbs);
            setInteractionNotice(res.message);
            setInteractionHudTick((t) => t + 1);
          } else {
            executeInteractRef.current();
          }
        }
      }

      // Highlight selected Building Ring
      for (const [bId, ring] of envHandle.buildingSelectionRings.entries()) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        mat.opacity = selectedBuildingRef.current === bId ? 0.85 : 0;
      }

      // Mode Ownership: OrbitControls enabled ONLY in Management / Inspection modes
      controls.enabled = cameraModeRef.current !== 'exploration';

      // Step Unified Interaction World Simulation (Doors, Animated Player FSM, Service Customers)
      const iWorld = cityState.interactionWorld;
      const iCallbacks = buildInteractionCallbacks();
      if (iWorld && !propsRef.current.isPaused) {
        stepInteractionWorld(iWorld, dt, iCallbacks);
      }

      // Player Controller Movement (Mode A: Exploration)
      let playerSpeedRatio = 0;
      const isPlayerSeated = Boolean(iWorld?.player.seatedPropId);
      const isPlayerLockedAnim =
        iWorld?.player.fsmState === 'Interacting' && iWorld.player.activeAction === 'PickUp';

      if (cameraModeRef.current === 'exploration') {
        if (cameraStyleRef.current === 'spring_arm') {
          exploreYawRef.current -= input.lookDeltaX;
          explorePitchRef.current = Math.max(0.14, Math.min(1.05, explorePitchRef.current + input.lookDeltaY));
        }

        if (isPlayerSeated && iWorld?.player.seatedPropId && iWorld.seats[iWorld.player.seatedPropId]) {
          const seat = iWorld.seats[iWorld.player.seatedPropId];
          playerRig.root.position.set(seat.x, 0, seat.z);
          playerRig.root.rotation.y = seat.facingY;
          if (Math.abs(input.moveX) > 0.35 || Math.abs(input.moveY) > 0.35) {
            // Moving automatically stands up smoothly from chair/bench
            executeDropOrCancelRef.current();
          }
        } else if (!isPlayerLockedAnim && (Math.abs(input.moveX) > 0.04 || Math.abs(input.moveY) > 0.04)) {
          camera.getWorldDirection(_vForward);
          _vForward.y = 0;
          if (_vForward.lengthSq() < 0.0001) _vForward.set(0, 0, -1);
          _vForward.normalize();
          _vRight.set(-_vForward.z, 0, _vForward.x);

          _vMoveDir
            .set(0, 0, 0)
            .addScaledVector(_vForward, input.moveY)
            .addScaledVector(_vRight, input.moveX);

          if (_vMoveDir.lengthSq() > 0.001) {
            _vMoveDir.normalize();
            const baseSpeed = input.sprint ? 8.8 : 5.4;
            const stepDist = baseSpeed * dt;
            const extraBlds = Object.values(cityState.constructedBuildings);
            const resolved = resolvePlayerWorldCollision(
              playerRig.root.position.x + _vMoveDir.x * stepDist,
              playerRig.root.position.z + _vMoveDir.z * stepDist,
              0.45,
              activeInteriorRef.current,
              extraBlds
            );
            const movedDist = Math.hypot(
              resolved.x - playerRig.root.position.x,
              resolved.z - playerRig.root.position.z
            );
            playerRig.root.position.x = resolved.x;
            playerRig.root.position.z = resolved.z;

            const targetAngle = Math.atan2(_vMoveDir.x, _vMoveDir.z);
            playerRig.root.rotation.y = targetAngle;

            if (cameraStyleRef.current === 'fixed_chase') {
              const diff = Math.atan2(
                Math.sin(targetAngle + Math.PI - exploreYawRef.current),
                Math.cos(targetAngle + Math.PI - exploreYawRef.current)
              );
              exploreYawRef.current += diff * Math.min(1, dt * 3.5);
            }

            if (movedDist > 0.002) {
              playerSpeedRatio = input.sprint ? 1.0 : 0.62;
              playerWalkPhase += dt * (input.sprint ? 14.5 : 10.2);
              if (Math.floor(playerWalkPhase / Math.PI) !== lastFootstepPhase) {
                lastFootstepPhase = Math.floor(playerWalkPhase / Math.PI);
                iCallbacks.onPlayAudio?.('footstep');
              }
            }
          }
        }

        // Hybrid Mode A Camera: Spring-Arm Obstacle Avoidance + Smooth Exponential Damping
        const px = playerRig.root.position.x;
        const pz = playerRig.root.position.z;
        _vPivot.set(px, 1.48, pz);

        const dist = camDistanceRef.current;
        const horizDist = Math.cos(explorePitchRef.current) * dist;
        const vertHeight = Math.sin(explorePitchRef.current) * dist + (camHeightRef.current - 2.6);

        _vIdealCam.set(
          px + Math.sin(exploreYawRef.current) * horizDist,
          Math.max(0.85, vertHeight),
          pz + Math.cos(exploreYawRef.current) * horizDist
        );

        let frac = 1.0;
        if (cameraStyleRef.current === 'spring_arm') {
          const boxes = getCameraObstacleBoxes(
            activeInteriorRef.current,
            Object.values(cityState.constructedBuildings)
          );
          frac = computeSpringArmCollisionFraction(
            _vPivot.x,
            _vPivot.y,
            _vPivot.z,
            _vIdealCam.x,
            _vIdealCam.y,
            _vIdealCam.z,
            boxes
          );
        }

        _vCamGoal.lerpVectors(_vPivot, _vIdealCam, frac);
        _vCamGoal.y = Math.max(0.85, _vCamGoal.y);
        const camLambda = 1 - Math.exp(-10 * dt);
        camera.position.lerp(_vCamGoal, camLambda);
        controls.target.lerp(_vPivot, 1 - Math.exp(-12 * dt));
        camera.lookAt(controls.target);
      }

      // Handle pending focus from CityPanels (Follow NPC / View Home / View Workplace)
      if (cityState.pendingFocusNpcId && cityState.citizens[cityState.pendingFocusNpcId]) {
        const targetId = cityState.pendingFocusNpcId;
        setFollowedNpcId(targetId);
        followedNpcRef.current = targetId;
        setSelectedCitizenId(targetId);
        setSelectedBuildingId(null);
        setCameraMode('inspection');
        propsRef.current.onConsumePendingFocus?.();
      } else if (cityState.pendingFocusBuildingId) {
        const bId = cityState.pendingFocusBuildingId;
        const bDef = BUILDING_BY_ID[bId];
        const bDyn = cityState.constructedBuildings?.[bId];
        const center = bDef?.center ?? bDyn?.center;
        if (center) {
          setFollowedNpcId(null);
          followedNpcRef.current = null;
          setSelectedBuildingId(bId);
          setSelectedCitizenId(null);
          setCameraMode('inspection');
          cameraGoalRef.current.pos.set(center[0] + 6, 11, center[1] + 15);
          cameraGoalRef.current.target.set(center[0], 1.8, center[1]);
          cameraGoalRef.current.durationLeft = 0.6;
          cameraGoalRef.current.active = true;
        }
        propsRef.current.onConsumePendingFocus?.();
      }

      if (cameraModeRef.current !== 'exploration') {
        const followed = followedNpcRef.current ? cityState.citizens[followedNpcRef.current] : undefined;
        if (followed) {
          const prevTargetX = controls.target.x;
          const prevTargetZ = controls.target.z;
          const nextTx = THREE.MathUtils.damp(prevTargetX, followed.x, 7, dt);
          const nextTz = THREE.MathUtils.damp(prevTargetZ, followed.z, 7, dt);
          const nextTy = THREE.MathUtils.damp(controls.target.y, 1.3, 7, dt);
          camera.position.x += nextTx - prevTargetX;
          camera.position.z += nextTz - prevTargetZ;
          controls.target.set(nextTx, nextTy, nextTz);
        } else if (cameraGoalRef.current.active) {
          const lambda = 1 - Math.exp(-5.0 * dt);
          camera.position.lerp(cameraGoalRef.current.pos, lambda);
          controls.target.lerp(cameraGoalRef.current.target, lambda);
          cameraGoalRef.current.durationLeft -= dt;
          if (
            cameraGoalRef.current.durationLeft <= 0 ||
            (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.2 &&
              controls.target.distanceTo(cameraGoalRef.current.target) < 0.2)
          ) {
            cameraGoalRef.current.active = false;
          }
        }
      }

      const heldPlayerItem = iWorld?.player.heldItemId ? iWorld.items[iWorld.player.heldItemId] : null;
      const playerAnimState: NPCAnimationState = isPlayerSeated
        ? 'sit'
        : playerSpeedRatio > 0.05
        ? playerSpeedRatio > 0.8
          ? 'run'
          : 'walk'
        : heldPlayerItem
        ? 'carry'
        : 'idle';

      animateLimbs(
        playerRig,
        playerAnimState,
        playerSpeedRatio,
        playerWalkPhase,
        elapsed,
        dt
      );

      // Apply 2-bone analytical arm IK overlay for Player Pickup / Carry / Barista / Handover
      if (iWorld) {
        const usesTwoHands = heldPlayerItem
          ? GRIP_PROFILES[heldPlayerItem.gripType].usesTwoHands
          : false;
        const activeClip =
          iWorld.player.fsmState === 'Interacting'
            ? iWorld.player.activeAnimation
            : heldPlayerItem
            ? usesTwoHands
              ? 'CarryTwoHands'
              : 'CarryOneHand'
            : '';
        applyInteractionArmPose(
          playerRig.primary,
          activeClip,
          iWorld.player.actionProgress01,
          usesTwoHands,
          dt,
          elapsed
        );
      }

      // Render InteractionWorld Doors, Spills, Crates, Service Customers & Physical Items
      if (iWorld) {
        for (const door of Object.values(iWorld.doors)) {
          let dMesh = iDoorMeshes.get(door.doorId);
          if (!dMesh) {
            dMesh = buildHingedDoorMesh(1.18);
            dMesh.position.set(door.x, door.y, door.z);
            interactionPropsRoot.add(dMesh);
            iDoorMeshes.set(door.doorId, dMesh);
          }
          dMesh.rotation.y = door.currentYaw;
        }

        for (const sp of Object.values(iWorld.spills)) {
          let sMesh = iSpillMeshes.get(sp.spillId);
          if (!sp.cleaned && !sMesh) {
            sMesh = buildSpillDecalMesh();
            sMesh.position.set(sp.x, 0.01, sp.z);
            interactionPropsRoot.add(sMesh);
            iSpillMeshes.set(sp.spillId, sMesh);
          } else if (sp.cleaned && sMesh) {
            interactionPropsRoot.remove(sMesh);
            disposeInteractionObj(sMesh);
            iSpillMeshes.delete(sp.spillId);
          }
        }

        for (const crate of Object.values(iWorld.storageCrates)) {
          let cMesh = iCrateMeshes.get(crate.crateId);
          if (!cMesh && crate.remainingPacks > 0) {
            cMesh = buildStorageCrateMesh(crate.ingredientId === 'ing_robusta' ? 0x6b4226 : 0x4b93c8);
            cMesh.position.set(crate.x, crate.y, crate.z);
            interactionPropsRoot.add(cMesh);
            iCrateMeshes.set(crate.crateId, cMesh);
          } else if (cMesh) {
            cMesh.visible = crate.remainingPacks > 0;
          }
        }

        for (const cust of Object.values(iWorld.customers)) {
          let rig = iServiceCustomerRigs.get(cust.customerId);
          if (!rig) {
            rig = buildCharacterActorRig(
              `svc_city_${cust.customerId}`,
              cust.archetypeId,
              cafeTextures.contactShadow,
              !isSoftwareGl
            );
            rig.root.position.set(cust.x, 0, cust.z);
            rig.root.rotation.y = cust.facingY;
            interactionPropsRoot.add(rig.root);
            iServiceCustomerRigs.set(cust.customerId, rig);
          }
          rig.root.position.set(cust.x, 0, cust.z);
          rig.root.rotation.y = cust.facingY;
          const isWalk =
            cust.serviceState === 'Entering' ||
            cust.serviceState === 'WalkingToQueue' ||
            cust.serviceState === 'WalkingToSeat' ||
            cust.serviceState === 'Leaving' ||
            cust.serviceState === 'QueueTimeout';
          const animSt: NPCAnimationState =
            cust.serviceState === 'SeatedSipping'
              ? cust.sipDuration > 0
                ? 'drink'
                : 'sit'
              : isWalk
              ? 'walk'
              : cust.heldItemId
              ? 'carry'
              : 'idle';
          animateLimbs(rig, animSt, isWalk ? 0.65 : 0, cust.walkCycle, elapsed, dt);
          if (cust.sipDuration > 0 || cust.heldItemId || cust.animationName === 'PayTapCard' || cust.animationName === 'PayHandCash' || cust.animationName === 'ReceiveDrink' || cust.animationName === 'WaveGoodbye') {
            applyInteractionArmPose(
              rig.primary,
              cust.sipDuration > 0 ? 'SipDrink' : cust.heldItemId ? 'CarryOneHand' : cust.animationName,
              cust.sipDuration > 0 ? 1 - cust.sipDuration : 0.5,
              false,
              dt,
              elapsed
            );
          }
          updateFaceExpression(rig.primary.face, cust.expression, dt, elapsed);
        }
        for (const [cid, rig] of iServiceCustomerRigs.entries()) {
          if (!iWorld.customers[cid]) {
            interactionPropsRoot.remove(rig.root);
            disposeInteractionObj(rig.root);
            iServiceCustomerRigs.delete(cid);
          }
        }

        for (const item of Object.values(iWorld.items)) {
          if (item.state === 'Consumed' || item.state === 'Destroyed') {
            const ex = iItemMeshes.get(item.itemId);
            if (ex) {
              ex.group.parent?.remove(ex.group);
              disposeInteractionObj(ex.group);
              iItemMeshes.delete(item.itemId);
            }
            continue;
          }
          const sig = `${item.kind}:${item.brewStage ?? ''}:${Math.round(item.contentsMl / 35)}:${item.recipeId ?? ''}`;
          let entry = iItemMeshes.get(item.itemId);
          if (!entry || entry.sig !== sig) {
            if (entry) {
              entry.group.parent?.remove(entry.group);
              disposeInteractionObj(entry.group);
            }
            entry = { group: buildPhysicalItemMesh(item), sig };
            iItemMeshes.set(item.itemId, entry);
          }

          if (item.state === 'HeldByPlayer') {
            if (entry.group.parent !== playerRig.primary.rightHandSocket) {
              entry.group.parent?.remove(entry.group);
              playerRig.primary.rightHandSocket.add(entry.group);
            }
            const grip = GRIP_PROFILES[item.gripType];
            entry.group.position.set(...grip.rightSocketOffset);
            entry.group.rotation.set(...grip.rightSocketRotEuler);
          } else if (item.state === 'HeldByNPC' && item.ownerActorId && iServiceCustomerRigs.has(item.ownerActorId)) {
            const ownerRig = iServiceCustomerRigs.get(item.ownerActorId)!;
            if (entry.group.parent !== ownerRig.primary.rightHandSocket) {
              entry.group.parent?.remove(entry.group);
              ownerRig.primary.rightHandSocket.add(entry.group);
            }
            const grip = GRIP_PROFILES[item.gripType];
            entry.group.position.set(...grip.rightSocketOffset);
            entry.group.rotation.set(...grip.rightSocketRotEuler);
          } else {
            if (entry.group.parent !== interactionPropsRoot) {
              entry.group.parent?.remove(entry.group);
              interactionPropsRoot.add(entry.group);
            }
            entry.group.position.set(item.x, item.y, item.z);
            entry.group.rotation.set(0, item.rotationY, 0);
          }
        }
      }

      // Reconcile dynamically created or removed citizens (newly built housing!)
      for (const cit of Object.values(cityState.citizens)) {
        if (!citizenRigs.has(cit.npcId)) {
          spawnCitizenRig(cit);
        }
      }
      for (const [npcId, entry] of citizenRigs.entries()) {
        if (!cityState.citizens[npcId]) {
          scene.remove(entry.rig.root);
          citizenRigs.delete(npcId);
        }
      }

      // Update Citizen Rigs with Simulation LOD & 14-state procedural Animation FSM
      const camPos = camera.position;
      for (const [npcId, entry] of citizenRigs.entries()) {
        const cit: CitizenState | undefined = cityState.citizens[npcId];
        if (!cit) continue;

        const visibleOutside =
          cit.isOutdoors ||
          cit.currentBuildingId === 'bld_park_plaza' ||
          cit.currentBuildingId === 'bld_brew_dream';
        entry.rig.root.visible = visibleOutside;
        if (!visibleOutside) continue;

        const prevX = entry.rig.root.position.x;
        const prevZ = entry.rig.root.position.z;
        entry.rig.root.position.x = THREE.MathUtils.damp(prevX, cit.x, 12, dt);
        entry.rig.root.position.z = THREE.MathUtils.damp(prevZ, cit.z, 12, dt);
        entry.rig.root.rotation.y = cit.facingY;

        const isMoving = cit.waypointIndex < cit.waypointIds.length && !cit.activeInteractionId;
        if (isMoving) entry.walkCycle += dt * cit.walkSpeed * 3.8;
        animateLimbs(
          entry.rig,
          cit.animationState ?? (isMoving ? 'walk' : 'idle'),
          isMoving ? 0.65 : 0,
          entry.walkCycle,
          elapsed,
          dt
        );

        entry.umbrella.visible = cit.umbrellaOpen;

        const ringMat = entry.rig.selectionRing.material as THREE.MeshBasicMaterial;
        const isFocus = selectedCitizenRef.current === npcId || followedNpcRef.current === npcId;
        ringMat.opacity = isFocus ? 0.9 : 0;

        const distToCamSq = entry.rig.root.position.distanceToSquared(camPos);
        if (distToCamSq < 1024) {
          let expr: ExpressionType = 'neutral';
          if (cit.needs.health < 50) expr = 'impatient';
          else if (cit.activeInteractionId) expr = 'happy';
          else if (cit.currentActivity === 'VisitingCafe' || cit.currentActivity === 'EventGathering')
            expr = 'delighted';
          else if (cit.currentActivity === 'RelaxingInPark') expr = 'happy';
          else if (cit.currentActivity === 'Working') expr = 'focused';
          else if (cit.needs.caffeine < 35) expr = 'curious';
          updateFaceExpression(entry.rig.primary.face, expr, dt, elapsed);
          if (entry.rig.companion) {
            updateFaceExpression(entry.rig.companion.face, expr, dt, elapsed);
          }
        }
      }

      // Update Pooled Vehicles
      for (const veh of cityState.vehicles) {
        const vr = vehicleRigs.get(veh.vehicleId);
        if (!vr) continue;
        vr.group.position.x = THREE.MathUtils.damp(vr.group.position.x, veh.x, 14, dt);
        vr.group.position.z = THREE.MathUtils.damp(vr.group.position.z, veh.z, 14, dt);
        vr.group.rotation.y = veh.facingY;

        const wheelSpin = veh.speed * dt * 1.4;
        for (const w of vr.wheels) w.rotation.x += wheelSpin;
        const nightOrRain =
          cityState.clock.dayPhase === 'Evening' ||
          cityState.clock.dayPhase === 'Night' ||
          cityState.weather.current === 'Rainy';
        vr.headlightsMat.emissiveIntensity = nightOrRain ? 1.4 : 0.2;
      }

      // Proximity Interactables & Seamless Brew & Dream Interior Detection (4Hz)
      proximityAccum += dt;
      if (proximityAccum >= 0.25) {
        proximityAccum = 0;
        const px = playerRig.root.position.x;
        const pz = playerRig.root.position.z;

        let detectedInterior = activeInteriorRef.current;
        if (detectedInterior !== 'bld_bakery') {
          detectedInterior = isPointInsideBrewAndDream(px, pz) ? 'bld_brew_dream' : null;
          if (detectedInterior !== activeInteriorRef.current) {
            setActiveInteriorId(detectedInterior);
          }
        }

        propsRef.current.onPlayerMove(px, pz, playerRig.root.rotation.y, detectedInterior);

        const nearestInt = findNearestInteractable(
          px,
          pz,
          detectedInterior,
          Object.values(cityState.constructedBuildings)
        );
        setNearbyInteractable(nearestInt);

        if (iWorld) {
          const cands = detectBestCandidates(iWorld, px, pz, playerRig.root.rotation.y, 4);
          setNearbyCandidates(cands);
          if (cands[0]) {
            interactionHighlightRing.visible = true;
            interactionHighlightRing.position.set(cands[0].x, Math.max(0.03, cands[0].y + 0.02), cands[0].z);
            const rMat = interactionHighlightRing.material as THREE.MeshBasicMaterial;
            rMat.color.setHex(cands[0].canExecute ? 0x8a57ea : 0xc84b31);
          } else {
            interactionHighlightRing.visible = false;
          }
          setInteractionHudTick((t) => (t + 1) % 10000);
        }

        let nearCit: string | null = null;
        let minCitDist = 3.2;
        for (const cit of Object.values(cityState.citizens)) {
          if (!cit.isOutdoors && cit.currentBuildingId !== 'bld_park_plaza') continue;
          const d = Math.hypot(cit.x - px, cit.z - pz);
          if (d < minCitDist) {
            minCitDist = d;
            nearCit = cit.npcId;
          }
        }
        setNearbyCitizenId(nearCit);
      }

      // Proximity District Chunk Streaming (3Hz)
      streamingAccum += dt;
      if (streamingAccum >= 0.35) {
        streamingAccum = 0;
        const px = playerRig.root.position.x;
        const pz = playerRig.root.position.z;
        const focusX = cameraModeRef.current === 'exploration' ? px : controls.target.x;
        const focusZ = cameraModeRef.current === 'exploration' ? pz : controls.target.z;
        const loaded = envHandle.updateStreaming(focusX, focusZ, px, pz, camera.position.y);
        setLoadedDistrictCount(loaded.length);
      }

      // Reconcile Modular City Builder 3D Meshes (only when construction signatures change)
      const cKey =
        Object.values(cityState.constructedBuildings)
          .map(
            (b) =>
              `${b.buildingId}:${b.center[0]}:${b.center[1]}:${b.rotationDeg}:${b.level}:${b.status}:${Math.ceil(
                b.buildRemainingSeconds
              )}`
          )
          .join('|') +
        '#' +
        Object.values(cityState.constructedRoads)
          .map((r) => `${r.roadId}:${r.center[0]}:${r.center[1]}:${r.rotationDeg}`)
          .join('|') +
        '#' +
        Object.values(cityState.placedDecorations)
          .map((d) => `${d.decorationId}:${d.center[0]}:${d.center[1]}:${d.rotationDeg}`)
          .join('|');

      if (cKey !== lastConstructionKey) {
        lastConstructionKey = cKey;
        disposeGroupChildren(dynamicConstructionRoot);
        for (const rec of Object.values(cityState.constructedBuildings)) {
          dynamicConstructionRoot.add(
            buildModularBuildingGroup(rec, cafeTextures, cityTextures, !isSoftwareGl)
          );
        }
        for (const road of Object.values(cityState.constructedRoads)) {
          dynamicConstructionRoot.add(
            buildModularRoadGroup(road, cafeTextures, cityTextures, !isSoftwareGl)
          );
        }
        for (const deco of Object.values(cityState.placedDecorations)) {
          dynamicConstructionRoot.add(buildDecorationGroup(deco, cafeTextures));
        }
      }

      const showPlots = cameraModeRef.current === 'construction';
      landPlotsRoot.visible = showPlots;
      const plotKey = showPlots
        ? Object.values(cityState.landPlots)
            .map((p) => `${p.plotId}:${p.owned ? 1 : 0}:${p.occupyingBuildingId ?? ''}`)
            .join('|')
        : 'hidden';
      if (plotKey !== lastLandPlotsKey) {
        lastLandPlotsKey = plotKey;
        disposeGroupChildren(landPlotsRoot);
        if (showPlots) {
          landPlotsRoot.add(buildLandPlotOverlays(cityState.landPlots));
        }
      }

      // Live Placement Ghost Preview & Validation
      const tool = buildToolRef.current;
      const showGhost =
        cameraModeRef.current === 'construction' &&
        (tool.kind === 'building' ||
          tool.kind === 'road' ||
          tool.kind === 'decoration' ||
          tool.kind === 'relocate');
      placementGhost.group.visible = showGhost;
      if (showGhost) {
        const [hx, hz] = hoverWorldPosRef.current;
        const rot = placementRotationRef.current;
        const cash = propsRef.current.playerCashVND;
        let valRes: PlacementValidationResult | null = null;
        let ghostSize: [number, number, number] = [4, 2, 4];

        if (tool.kind === 'building') {
          const bp = MODULAR_BUILDING_BY_ID[tool.blueprintId];
          if (bp) ghostSize = bp.footprintSize;
          valRes = validateBuildingPlacement(cityState, tool.blueprintId, hx, hz, rot, cash);
        } else if (tool.kind === 'road') {
          const bp = MODULAR_ROAD_BY_ID[tool.blueprintId];
          if (bp) ghostSize = [bp.size[0], 0.35, bp.size[1]];
          valRes = validateRoadPlacement(cityState, tool.blueprintId, hx, hz, rot, cash);
        } else if (tool.kind === 'decoration') {
          const bp = MODULAR_DECO_BY_ID[tool.blueprintId];
          if (bp) ghostSize = [bp.footprintSize[0], 1.6, bp.footprintSize[1]];
          valRes = validateDecorationPlacement(
            cityState,
            tool.blueprintId,
            hx,
            hz,
            freeDecoPlacementRef.current,
            cash
          );
        } else if (tool.kind === 'relocate') {
          const rec = cityState.constructedBuildings[tool.buildingId];
          if (rec) {
            ghostSize = rec.size;
            valRes = validateBuildingPlacement(
              cityState,
              rec.blueprintId,
              hx,
              hz,
              rot,
              cash,
              rec.buildingId
            );
          }
        }

        if (valRes) {
          placementGhost.update(valRes.snappedCenter, ghostSize, rot, valRes.status);
          const gKey = `${valRes.status}:${valRes.snappedCenter[0]}:${valRes.snappedCenter[1]}:${rot}:${valRes.reason}`;
          if (gKey !== lastGhostUiKey) {
            lastGhostUiKey = gKey;
            setValidationPreview(valRes);
          }
        }
      } else if (lastGhostUiKey !== '') {
        lastGhostUiKey = '';
        setValidationPreview(null);
      }

      // Update 5 Management Overlay Visualization Layers
      overlaysHandle.update(
        cityState,
        activeLayersRef.current,
        cameraModeRef.current !== 'exploration',
        elapsed
      );

      envHandle.updateDynamicProps(
        elapsed,
        dt,
        cityState.weather.rainIntensity01,
        cityState.activeEvent?.eventId ?? null,
        controls.target
      );

      if (controls.enabled) controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      detachInput();
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      cafeTextures.dispose();
      cityTextures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  const { cityState, playerCashVND } = props;
  const inspectedBuilding = selectedBuildingId ? BUILDING_BY_ID[selectedBuildingId] : null;
  const inspectedConstructed = selectedBuildingId
    ? cityState.constructedBuildings[selectedBuildingId]
    : null;
  const inspectedPlot = selectedPlotId ? cityState.landPlots[selectedPlotId] : null;
  const inspectedRoad = selectedRoadId ? cityState.constructedRoads[selectedRoadId] : null;
  const inspectedDeco = selectedDecoId ? cityState.placedDecorations[selectedDecoId] : null;
  const inspectedBuildingRt = inspectedBuilding
    ? cityState.buildings[inspectedBuilding.buildingId]
    : inspectedConstructed
    ? cityState.buildings[inspectedConstructed.buildingId]
    : null;
  const inspectedBiz =
    inspectedBuilding?.businessId
      ? cityState.businesses[inspectedBuilding.businessId]
      : inspectedConstructed?.businessId
      ? cityState.businesses[inspectedConstructed.businessId]
      : null;
  const inspectedCitizen = selectedCitizenId ? cityState.citizens[selectedCitizenId] : null;
  const nearbyCitizen = nearbyCitizenId ? cityState.citizens[nearbyCitizenId] : null;
  const bakeryBiz = cityState.businesses.biz_bakery;
  const demolitionImpact = demolitionConfirmId
    ? getDemolitionImpact(cityState, demolitionConfirmId)
    : null;
  const demolitionTargetRec = demolitionConfirmId
    ? cityState.constructedBuildings[demolitionConfirmId]
    : null;

  const filteredBlueprints =
    buildingCategoryFilter === 'All'
      ? MODULAR_BUILDINGS
      : MODULAR_BUILDINGS.filter((bp) => bp.category === buildingCategoryFilter);

  const brewLevel = cityState.buildingLevels.bld_brew_dream ?? 1;

  const weatherLabel =
    cityState.weather.current === 'Sunny'
      ? `Nắng ấm ${cityState.weather.temperatureC}°C`
      : cityState.weather.current === 'Cloudy'
      ? `Nhiều mây ${cityState.weather.temperatureC}°C`
      : `Mưa rào ${cityState.weather.temperatureC}°C`;

  const interiorLabel =
    activeInteriorId === 'bld_brew_dream'
      ? 'Bên trong Brew & Dream'
      : activeInteriorId === 'bld_bakery'
      ? 'Bên trong Tiệm Bánh Bơ Pháp'
      : 'Đang ngoài phố';

  // Mobile Virtual Thumbstick Handler
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const [joyOffset, setJoyOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [mobileSprint, setMobileSprint] = useState<boolean>(false);

  const handleJoystickMove = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyOffset({ x: dx, y: dy });
    inputRouterRef.current.setVirtualJoystick(dx / maxR, -dy / maxR);
  };

  const resetJoystick = () => {
    setJoyOffset({ x: 0, y: 0 });
    inputRouterRef.current.setVirtualJoystick(0, 0);
  };

  return (
    <div className="relative w-full h-[calc(100vh-104px)] min-h-[560px] rounded-2xl overflow-hidden border border-outline-variant/50 shadow-[0_8px_24px_rgba(44,24,16,0.12)] bg-[#f6ead8]">
      {/* Isolated WebGL Container */}
      <div ref={canvasMountRef} className="w-full h-full touch-none" />

      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#faf6f0] p-6 text-center gap-3">
          <span className="material-symbols-outlined text-5xl text-primary">location_city</span>
          <h3 className="font-quicksand text-xl font-bold text-primary">Brew &amp; Dream Town 3D</h3>
          <p className="text-sm text-on-surface-variant max-w-md">{webglError}</p>
        </div>
      )}

      {/* Minimal Top-Left City & Open-World Strip (Solid surface, ZERO backdrop-filter, ZERO pulsing dots) */}
      <div className="absolute top-3 left-3 z-10 pointer-events-auto bg-[#faf6f0]/96 border border-[#d5c3b9] rounded-xl px-4 py-2.5 shadow-[0_4px_14px_rgba(44,24,16,0.12)] max-w-[640px]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-quicksand font-bold text-sm text-primary whitespace-nowrap">
              Brew &amp; Dream Town
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-bold text-on-surface tabular-nums whitespace-nowrap">
              Ngày {cityState.clock.day} · {formatCityClock(cityState.clock.minuteOfDay)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">{weatherLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap font-semibold text-secondary">{interiorLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums whitespace-nowrap">Khu tải {loadedDistrictCount}/6</span>
          </div>
          <button
            onClick={() => {
              const iw = cityState.interactionWorld;
              if (!iw) return;
              iw.audioMuted = !iw.audioMuted;
              if (audioRef.current) audioRef.current.muted = iw.audioMuted;
              setAudioMuted(iw.audioMuted);
            }}
            className="px-2 py-0.5 rounded border border-[#d5c3b9] bg-white text-[11px] font-semibold text-primary cursor-pointer whitespace-nowrap"
          >
            {audioMuted ? 'Âm thanh: Tắt (N)' : 'Âm thanh: Bật (N)'}
          </button>
        </div>

        <p className="text-[11px] text-on-surface-variant mt-0.5">
          {cameraMode === 'exploration'
            ? `Khám phá góc nhìn thứ 3 (${
                cameraStyle === 'spring_arm' ? 'Spring-Arm tránh tường' : 'Chase cố định'
              }) · WASD/Shift chạy · E tương tác · G thả / ESC hủy · V đổi cam · M quản lý · B xây dựng`
            : cameraMode === 'construction'
            ? 'Chế độ Quy Hoạch & Xây Dựng · Bấm chọn lô đất / Click mặt đất đặt công trình · R xoay · B thoát'
            : cameraMode === 'inspection'
            ? 'Chế độ Cận Cảnh Công Trình · Kéo xoay kiểm tra · M quay lại đi dạo'
            : 'Chế độ Quản Lý Thành Phố · Pan/Zoom/Xoay · Bật 5 lớp phân tích · M đi dạo · B xây dựng'}
        </p>

        {/* Live Held Item / Seated / Active Animation Status Strip */}
        {(() => {
          void interactionHudTick;
          const iw = cityState.interactionWorld;
          if (!iw) return null;
          const held = iw.player.heldItemId ? iw.items[iw.player.heldItemId] : null;
          if (!held && !iw.player.seatedPropId && iw.player.fsmState !== 'Interacting') return null;
          return (
            <div className="mt-1.5 pt-1.5 border-t border-[#e2d9cb] flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-primary">
                {iw.player.fsmState === 'Interacting'
                  ? `Đang thao tác (${Math.min(100, Math.round(iw.player.actionProgress01 * 100))}%)`
                  : iw.player.seatedPropId
                  ? `Đang ngồi: ${iw.seats[iw.player.seatedPropId]?.label ?? 'Ghế'}`
                  : `Trên tay: ${held?.label}${held?.brewStage ? ` · ${held.brewStage}` : ''}`}
              </span>
              <div className="flex items-center gap-1.5">
                {held && (
                  <button
                    onClick={executeDropOrCancel}
                    className="px-2 py-0.5 rounded border border-[#d5c3b9] bg-white font-semibold text-on-surface cursor-pointer"
                  >
                    Thả vật phẩm (G)
                  </button>
                )}
                {(iw.player.fsmState === 'Interacting' || iw.player.seatedPropId) && (
                  <button
                    onClick={executeDropOrCancel}
                    className="px-2 py-0.5 rounded bg-[#c84b31] text-white font-semibold cursor-pointer"
                  >
                    {iw.player.seatedPropId ? 'Đứng dậy (G)' : 'Hủy (ESC)'}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Live Placement Validation Feedback Banner (Construction Mode) */}
        {cameraMode === 'construction' && validationPreview && (
          <div className="mt-2 pt-2 border-t border-[#e2d9cb] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`px-2 py-0.5 rounded font-bold text-[11px] whitespace-nowrap ${
                  validationPreview.status === 'valid'
                    ? 'bg-[#39693b] text-white'
                    : validationPreview.status === 'warning'
                    ? 'bg-[#e09f24] text-[#2c1810]'
                    : 'bg-[#c84b31] text-white'
                }`}
              >
                {validationPreview.status === 'valid'
                  ? 'Hợp lệ'
                  : validationPreview.status === 'warning'
                  ? 'Cảnh báo'
                  : 'Không thể đặt'}
              </span>
              <span className="font-semibold text-on-surface truncate">
                {validationPreview.reason} ({validationPreview.snappedCenter[0]}m, {validationPreview.snappedCenter[1]}m · {placementRotation}°)
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={rotatePlacement}
                className="px-2.5 py-1 rounded-lg border border-[#d5c3b9] bg-white text-[11px] font-bold text-primary cursor-pointer"
              >
                Xoay (R)
              </button>
              <button
                disabled={!validationPreview.canPlace}
                onClick={() =>
                  executePlacementAt(
                    validationPreview.snappedCenter[0],
                    validationPreview.snappedCenter[1]
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  validationPreview.canPlace
                    ? 'bg-[#39693b] text-white'
                    : 'bg-[#e2d9cb] text-[#7c6e65] cursor-not-allowed'
                }`}
              >
                Xác nhận đặt
              </button>
              <button
                onClick={() => setBuildTool({ kind: 'inspect' })}
                className="px-2 py-1 rounded-lg border border-[#d5c3b9] bg-white text-[11px] font-semibold text-on-surface cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {/* Contextual Physical Interaction Candidate Prompt + Service Dialogue / POS / Barista Panel */}
        {(nearbyCandidates[0] || nearbyCitizen || nearbyInteractable || activeInteriorId === 'bld_bakery' || activeInteriorId === 'bld_brew_dream') && (
          <div className="mt-2 pt-2 border-t border-[#e2d9cb] flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-semibold text-primary truncate">
                  {nearbyCandidates[0]
                    ? `${nearbyCandidates[0].label} (${nearbyCandidates[0].distance.toFixed(1)}m)`
                    : nearbyCitizen
                    ? `Gặp gỡ ${nearbyCitizen.name} (${nearbyCitizen.roleLabel})`
                    : nearbyInteractable
                    ? nearbyInteractable.label
                    : activeInteriorId === 'bld_brew_dream'
                    ? 'Bên trong Brew & Dream · Quầy phục vụ 3D'
                    : 'Đang trong Tiệm Bánh Bơ Pháp'}
                </span>
                {nearbyCandidates[0]?.blockedReason && (
                  <span className="text-[11px] font-semibold text-[#c84b31]">
                    {nearbyCandidates[0].blockedReason}
                  </span>
                )}
                {!nearbyCandidates[0]?.blockedReason && interactionNotice && (
                  <span className="text-[11px] text-on-surface-variant truncate">{interactionNotice}</span>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeInteriorId === 'bld_bakery' && (
                  <button
                    onClick={exitBakeryInterior}
                    className="px-2.5 py-1 rounded-lg bg-[#6b4226] hover:bg-[#57341d] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                  >
                    Ra ngoài phố
                  </button>
                )}
                {(nearbyCandidates[0] || nearbyCitizen || nearbyInteractable) && (
                  <button
                    onClick={executeContextualInteract}
                    className={`px-3 py-1 rounded-lg text-white text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                      nearbyCandidates[0] && !nearbyCandidates[0].canExecute
                        ? 'bg-[#b38e83]'
                        : 'bg-[#8a57ea] hover:bg-[#7543d6]'
                    }`}
                  >
                    {nearbyCandidates[0]
                      ? nearbyCandidates[0].actionLabel
                      : nearbyCitizen
                      ? 'Trò chuyện (E)'
                      : `${nearbyInteractable?.actionLabel ?? 'Tương tác'} (E)`}
                  </button>
                )}
              </div>
            </div>

            {/* Inline Customer Dialogue, POS Payment & Physical Barista Controls when inside Brew & Dream */}
            {activeInteriorId === 'bld_brew_dream' && cityState.interactionWorld && (() => {
              const iw = cityState.interactionWorld;
              const cbs = buildInteractionCallbacks();
              const cust =
                (activeDialogueCustId && iw.customers[activeDialogueCustId]) ||
                Object.values(iw.customers)[0] ||
                null;
              const ord = cust?.orderId ? iw.orders[cust.orderId] : null;
              return (
                <div className="bg-[#f3eadc] rounded-lg px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  {cust && ord ? (
                    <>
                      <span className="font-semibold text-[#2c1810]">
                        #{ord.orderNumber} {cust.displayName} · {ord.drinkName} ({ord.paymentState === 'Paid' ? 'Đã trả' : `${ord.priceVND.toLocaleString('vi-VN')}đ`})
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {ord.dialogueStage === 'none' && (
                          <>
                            <button
                              onClick={() => {
                                const r = respondToCustomerDialogue(iw, cust.customerId, 'friendly', cbs);
                                setInteractionNotice(r.message);
                                setInteractionHudTick((t) => t + 1);
                              }}
                              className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer"
                            >
                              Chào thân thiện
                            </button>
                            <button
                              onClick={() => {
                                const r = respondToCustomerDialogue(iw, cust.customerId, 'upsell', cbs);
                                setInteractionNotice(r.message);
                                setInteractionHudTick((t) => t + 1);
                              }}
                              className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer"
                            >
                              Gợi ý (+Tip)
                            </button>
                          </>
                        )}
                        {ord.paymentState !== 'Paid' && (
                          {(['Cash', 'Card', 'QR'] as PaymentMethod[]).map((m) => (
                            <button
                              key={m}
                              onClick={() => {
                                const r = processOrderPayment(iw, ord.orderId, m, cbs);
                                setInteractionNotice(r.message);
                                setInteractionHudTick((t) => t + 1);
                              }}
                              className="px-2 py-0.5 rounded bg-[#39693b] text-white font-bold cursor-pointer"
                            >
                              {m === 'Cash' ? 'Tiền mặt' : m === 'Card' ? 'Thẻ' : 'QR'}
                            </button>
                          ))
                        )}
                        {ord.paymentState === 'Paid' && ord.orderState !== 'Served' && ord.orderState !== 'Completed' && (
                          <button
                            onClick={() => {
                              const r = handoverDrinkToCustomer(iw, cust.customerId, cbs);
                              setInteractionNotice(r.reason);
                              setInteractionHudTick((t) => t + 1);
                            }}
                            className="px-2 py-0.5 rounded bg-[#8a57ea] text-white font-bold cursor-pointer"
                          >
                            Giao món trên tay
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="flex items-center justify-between w-full">
                      <span className="text-on-surface-variant">Quầy dịch vụ Brew &amp; Dream sẵn sàng đón khách.</span>
                      <button
                        onClick={() => {
                          const c = spawnCustomerForService(iw, { simMinute: cityState.clock.minuteOfDay });
                          if (c) setActiveDialogueCustId(c.customerId);
                          setInteractionHudTick((t) => t + 1);
                        }}
                        className="px-2 py-0.5 rounded bg-[#6b4226] text-white font-semibold cursor-pointer"
                      >
                        + Gọi khách vào quán
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Inline Bakery Interior Pastry Counter HUD when inside Bakery */}
        {activeInteriorId === 'bld_bakery' && showBakeryPanel && bakeryBiz && (
          <div className="mt-2 pt-2 border-t border-[#e2d9cb] flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-primary">Quầy Bánh Bơ Pháp (Bảo Châu)</span>
              <button
                onClick={() => setShowBakeryPanel(false)}
                className="text-[11px] text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Thu gọn
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {bakeryBiz.products.map((prod) => (
                <div
                  key={prod.itemId}
                  className="bg-white border border-[#e2d9cb] rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-on-surface truncate">{prod.name}</div>
                    <div className="text-on-surface-variant tabular-nums">
                      Tồn: {prod.stock} · Sỉ {(prod.wholesalePriceVND ?? prod.retailPriceVND).toLocaleString('vi-VN')} đ
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      props.onBuyPastryFromBakery(prod.itemId, Boolean(prod.wholesalePriceVND))
                    }
                    className="px-2.5 py-1 rounded bg-[#39693b] hover:bg-[#2d542f] text-white font-bold whitespace-nowrap cursor-pointer"
                  >
                    {prod.wholesalePriceVND ? 'Nhập sỉ 5' : 'Mua 1'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mobile Touch Virtual Controls (Exploration Mode or explicitly toggled for testing) */}
      {showMobileControls && cameraMode === 'exploration' && (
        <>
          {/* Left Bottom Virtual Thumbstick */}
          <div
            ref={joystickRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleJoystickMove(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pressure > 0) handleJoystickMove(e.clientX, e.clientY);
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="absolute bottom-24 left-4 z-20 w-28 h-28 rounded-full bg-[#faf6f0]/80 border-2 border-[#6b4226]/45 flex items-center justify-center touch-none select-none shadow-md"
            aria-label="Cần điều khiển di chuyển"
          >
            <div
              className="w-12 h-12 rounded-full bg-[#6b4226] text-white flex items-center justify-center shadow-sm pointer-events-none"
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
            >
              <span className="material-symbols-outlined text-[20px]">open_with</span>
            </div>
          </div>

          {/* Right Bottom Mobile Contextual Action Buttons (>=48px tap targets, zero clutter) */}
          <div className="absolute bottom-24 right-4 z-20 flex flex-col gap-2">
            <button
              onClick={() => {
                const next = !mobileSprint;
                setMobileSprint(next);
                inputRouterRef.current.setVirtualSprint(next);
              }}
              className={`min-w-[48px] min-h-[48px] px-3 rounded-xl text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1 ${
                mobileSprint ? 'bg-[#D9824B] text-white' : 'bg-[#faf6f0] text-primary border border-[#d5c3b9]'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">sprint</span>
              <span>Chạy</span>
            </button>
            <button
              onClick={executeContextualInteract}
              className="min-w-[48px] min-h-[48px] px-3.5 rounded-xl bg-[#8a57ea] text-white text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1"
            >
              <span className="material-symbols-outlined text-[18px]">touch_app</span>
              <span>
                {nearbyCandidates[0]
                  ? nearbyCandidates[0].primaryAction === 'PickUp'
                    ? 'Nhặt'
                    : nearbyCandidates[0].primaryAction === 'Place'
                    ? 'Đặt'
                    : nearbyCandidates[0].primaryAction === 'Handover'
                    ? 'Giao món'
                    : nearbyCandidates[0].primaryAction === 'OpenDoor' || nearbyCandidates[0].primaryAction === 'CloseDoor'
                    ? 'Cửa'
                    : nearbyCandidates[0].primaryAction === 'Sit'
                    ? 'Ngồi'
                    : nearbyCandidates[0].primaryAction === 'Stand'
                    ? 'Đứng dậy'
                    : 'Tương tác'
                  : 'Tương tác'}
              </span>
            </button>
            {(cityState.interactionWorld?.player.heldItemId ||
              cityState.interactionWorld?.player.fsmState === 'Interacting' ||
              cityState.interactionWorld?.player.seatedPropId) && (
              <button
                onClick={executeDropOrCancel}
                className="min-w-[48px] min-h-[48px] px-3.5 rounded-xl bg-[#c84b31] text-white text-xs font-bold shadow-md cursor-pointer flex items-center justify-center gap-1"
              >
                <span className="material-symbols-outlined text-[18px]">cancel</span>
                <span>
                  {cityState.interactionWorld?.player.fsmState === 'Interacting'
                    ? 'Hủy'
                    : cityState.interactionWorld?.player.seatedPropId
                    ? 'Đứng dậy'
                    : 'Thả'}
                </span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(1040px,96%)] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-4 py-1 rounded-t-xl bg-[#faf6f0] border border-b-0 border-[#d5c3b9] text-[11px] font-semibold text-primary hover:bg-[#f1e7d9] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">
              {dockCollapsed ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}
            </span>
            <span>{dockCollapsed ? 'Mở điều khiển Thế Giới Mở (H)' : 'Thu gọn (H)'}</span>
          </button>
        </div>

        <div className="bg-[#faf6f0]/97 border border-[#d5c3b9] rounded-2xl px-4 py-2.5 shadow-[0_12px_30px_rgba(44,24,16,0.2)] flex flex-col gap-2">
          {/* Row 1: Camera Mode A/B/C + Camera Style + Quality + Mobile Touch Preview + District Jumps */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#e2d9cb]">
            <div className="flex items-center gap-1 bg-[#f1e7d9] p-1 rounded-xl flex-wrap">
              <button
                onClick={() => switchCameraMode('exploration')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  cameraMode === 'exploration' ? 'bg-[#8a57ea] text-white' : 'text-[#51443d]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">directions_walk</span>
                <span>Đi dạo (M)</span>
              </button>
              <button
                onClick={() => switchCameraMode('management')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  cameraMode === 'management' ? 'bg-[#6b4226] text-white' : 'text-[#51443d]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">3d_rotation</span>
                <span>Quản lý</span>
              </button>
              <button
                onClick={() =>
                  selectedBuildingId ? focusBuilding(selectedBuildingId) : switchCameraMode('inspection')
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  cameraMode === 'inspection' ? 'bg-[#39693b] text-white' : 'text-[#51443d]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">center_focus_strong</span>
                <span>Cận cảnh</span>
              </button>
              <button
                onClick={() => switchCameraMode('construction')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  cameraMode === 'construction' ? 'bg-[#d9824b] text-white' : 'text-[#51443d]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">construction</span>
                <span>Xây dựng (B)</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {cameraMode === 'exploration' && (
                <button
                  onClick={() =>
                    setCameraStyle((s) => (s === 'spring_arm' ? 'fixed_chase' : 'spring_arm'))
                  }
                  className="px-2.5 py-1 rounded-lg border border-[#d5c3b9] bg-white text-[11px] font-semibold text-primary cursor-pointer whitespace-nowrap"
                >
                  {cameraStyle === 'spring_arm' ? 'Cam: Spring-Arm (V)' : 'Cam: Chase Cố Định (V)'}
                </button>
              )}

              <button
                onClick={() =>
                  setQualityProfile((q) => (q === 'pc_high' ? 'mobile_eco' : 'pc_high'))
                }
                className="px-2.5 py-1 rounded-lg border border-[#d5c3b9] bg-white text-[11px] font-semibold text-on-surface cursor-pointer whitespace-nowrap"
              >
                {qualityProfile === 'pc_high' ? 'Đồ họa: PC Cao' : 'Đồ họa: Mobile Tiết kiệm'}
              </button>

              <button
                onClick={() => setShowMobileControls((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                  showMobileControls
                    ? 'bg-[#8a57ea] text-white'
                    : 'border border-[#d5c3b9] bg-white text-on-surface'
                }`}
              >
                Tay cầm Touch
              </button>
            </div>
          </div>

          {/* Row 2: Construction Catalog OR Management Overlay Layers OR Exploration Camera Sliders */}
          {cameraMode === 'construction' ? (
            <div className="flex flex-col gap-2 pb-2 border-b border-[#e2d9cb]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'land', label: 'Đất đai (Lô)' },
                      { id: 'building', label: 'Công trình' },
                      { id: 'road', label: 'Đường phố' },
                      { id: 'decoration', label: 'Trang trí' },
                      { id: 'inspect', label: 'Nâng cấp / Di dời' },
                      { id: 'demolish', label: 'Tháo dỡ' },
                    ] as const
                  ).map((t) => {
                    const active = buildTool.kind === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => {
                          if (t.id === 'building') {
                            setBuildTool({ kind: 'building', blueprintId: MODULAR_BUILDINGS[0].blueprintId });
                          } else if (t.id === 'road') {
                            setBuildTool({ kind: 'road', blueprintId: MODULAR_ROADS[0].blueprintId });
                          } else if (t.id === 'decoration') {
                            setBuildTool({ kind: 'decoration', blueprintId: MODULAR_DECORATIONS[0].blueprintId });
                          } else {
                            setBuildTool({ kind: t.id });
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                          active
                            ? t.id === 'demolish'
                              ? 'bg-[#c84b31] text-white'
                              : 'bg-[#d9824b] text-white'
                            : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-[11px]">
                  {buildTool.kind === 'decoration' && (
                    <button
                      onClick={() => setFreeDecoPlacement((v) => !v)}
                      className={`px-2 py-1 rounded-lg font-semibold cursor-pointer ${
                        freeDecoPlacement
                          ? 'bg-[#8a57ea] text-white'
                          : 'bg-white text-primary border border-[#d5c3b9]'
                      }`}
                    >
                      {freeDecoPlacement ? 'Đặt tự do' : 'Khớp lưới 0.5m'}
                    </button>
                  )}
                  <button
                    onClick={rotatePlacement}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#d5c3b9] text-primary font-bold cursor-pointer"
                  >
                    Xoay {placementRotation}° (R)
                  </button>
                  <span className="font-bold text-[#39693b] tabular-nums px-1">
                    Quỹ: {playerCashVND.toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              {/* Sub-catalog Strip for Land / Buildings / Roads / Decorations */}
              {buildTool.kind === 'land' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {Object.values(cityState.landPlots).map((p) => {
                    const isSel = selectedPlotId === p.plotId;
                    return (
                      <button
                        key={p.plotId}
                        onClick={() => {
                          setSelectedPlotId(p.plotId);
                          setSelectedBuildingId(null);
                          const cx = (p.bounds.minX + p.bounds.maxX) / 2;
                          const cz = (p.bounds.minZ + p.bounds.maxZ) / 2;
                          cameraGoalRef.current.pos.set(cx + 8, 22, cz + 16);
                          cameraGoalRef.current.target.set(cx, 0.5, cz);
                          cameraGoalRef.current.durationLeft = 0.5;
                          cameraGoalRef.current.active = true;
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                          isSel
                            ? 'bg-[#6b4226] text-white'
                            : p.owned
                            ? 'bg-[#e6efe4] text-[#2d542f] border border-[#39693b]/40'
                            : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                        }`}
                      >
                        {p.code}: {p.owned ? (p.occupyingBuildingId ? 'Đã xây' : 'Đã mua') : `${Math.round(p.purchasePriceVND / 1000)}k`}
                      </button>
                    );
                  })}
                </div>
              )}

              {buildTool.kind === 'building' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center gap-1 flex-wrap text-[11px]">
                    {(
                      [
                        { id: 'All', label: 'Tất cả' },
                        { id: 'Residential', label: 'Nhà ở' },
                        { id: 'Commercial', label: 'Thương mại' },
                        { id: 'PublicService', label: 'Công cộng' },
                        { id: 'Recreation', label: 'Giải trí' },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => setBuildingCategoryFilter(cat.id)}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          buildingCategoryFilter === cat.id
                            ? 'bg-[#6b4226] text-white'
                            : 'bg-[#f1e7d9] text-[#51443d]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {filteredBlueprints.map((bp) => {
                      const active = buildTool.blueprintId === bp.blueprintId;
                      return (
                        <button
                          key={bp.blueprintId}
                          onClick={() => setBuildTool({ kind: 'building', blueprintId: bp.blueprintId })}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                            active
                              ? 'bg-[#39693b] text-white'
                              : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                          }`}
                        >
                          {bp.name} · {Math.round(bp.buildCostVND / 1000)}k
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {buildTool.kind === 'road' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {MODULAR_ROADS.map((rd) => {
                    const active = buildTool.blueprintId === rd.blueprintId;
                    return (
                      <button
                        key={rd.blueprintId}
                        onClick={() => setBuildTool({ kind: 'road', blueprintId: rd.blueprintId })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#39693b] text-white'
                            : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                        }`}
                      >
                        {rd.name} · {Math.round(rd.costVND / 1000)}k
                      </button>
                    );
                  })}
                </div>
              )}

              {buildTool.kind === 'decoration' && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                  {MODULAR_DECORATIONS.map((dc) => {
                    const active = buildTool.blueprintId === dc.blueprintId;
                    return (
                      <button
                        key={dc.blueprintId}
                        onClick={() => setBuildTool({ kind: 'decoration', blueprintId: dc.blueprintId })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#39693b] text-white'
                            : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                        }`}
                      >
                        {dc.name} · {Math.round(dc.costVND / 1000)}k
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : cameraMode !== 'exploration' ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#e2d9cb]">
              <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                <button
                  onClick={() => focusDistrict('overview')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    activeDistrictId === 'overview'
                      ? 'bg-[#6b4226] text-white'
                      : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                  }`}
                >
                  Toàn cảnh
                </button>
                {CITY_DISTRICTS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => focusDistrict(d.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                      activeDistrictId === d.id
                        ? 'bg-[#8a57ea] text-white'
                        : 'bg-white text-[#51443d] border border-[#d5c3b9] hover:bg-[#f7edde]'
                    }`}
                  >
                    {d.code}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-[11px] font-semibold text-on-surface-variant mr-1">Lớp 3D:</span>
                {OVERLAY_LAYER_OPTIONS.map((layer) => {
                  const active = activeLayers.includes(layer.key);
                  return (
                    <button
                      key={layer.key}
                      onClick={() => toggleLayer(layer.key)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#39693b] text-white'
                          : 'bg-white text-[#51443d] border border-[#d5c3b9]'
                      }`}
                    >
                      {layer.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#e2d9cb] text-[11px]">
              <label className="flex items-center gap-1.5 text-on-surface-variant">
                <span>Khoảng cách cam ({camDistance.toFixed(1)}m)</span>
                <input
                  type="range"
                  min={4.2}
                  max={13.5}
                  step={0.3}
                  value={camDistance}
                  onChange={(e) => setCamDistance(Number(e.target.value))}
                  className="w-20 accent-[#8a57ea]"
                />
              </label>
              <label className="flex items-center gap-1.5 text-on-surface-variant">
                <span>Độ cao ({camHeight.toFixed(1)}m)</span>
                <input
                  type="range"
                  min={1.8}
                  max={5.6}
                  step={0.2}
                  value={camHeight}
                  onChange={(e) => setCamHeight(Number(e.target.value))}
                  className="w-20 accent-[#8a57ea]"
                />
              </label>
              <label className="flex items-center gap-1.5 text-on-surface-variant">
                <span>Độ nhạy xoay ({lookSensitivity.toFixed(1)}x)</span>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={lookSensitivity}
                  onChange={(e) => setLookSensitivity(Number(e.target.value))}
                  className="w-20 accent-[#6b4226]"
                />
              </label>
            </div>
          )}

          {/* Row 3: Selected Land Plot / Constructed Building / Core Building / Road / Deco / Resident Inspector */}
          {inspectedPlot ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-quicksand text-base font-bold text-primary">
                    {inspectedPlot.code} · {inspectedPlot.name}
                  </span>
                  <span className="text-on-surface-variant">
                    {Math.round(inspectedPlot.bounds.maxX - inspectedPlot.bounds.minX)}m ×{' '}
                    {Math.round(inspectedPlot.bounds.maxZ - inspectedPlot.bounds.minZ)}m
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-bold ${
                      inspectedPlot.hasAdjacentRoad ? 'text-secondary' : 'text-[#c84b31]'
                    }`}
                  >
                    {inspectedPlot.hasAdjacentRoad ? 'Đã nối đường' : 'Cần nối đường để xây'}
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant truncate">
                  Cho phép: {inspectedPlot.allowedCategories.join(', ')} · Giá đất:{' '}
                  {inspectedPlot.purchasePriceVND.toLocaleString('vi-VN')} đ
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!inspectedPlot.owned ? (
                  <button
                    onClick={() => {
                      const res = purchaseLandPlot(cityState, inspectedPlot.plotId, playerCashVND);
                      if (!res.ok) {
                        props.onNotify?.(res.message);
                        return;
                      }
                      props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-[#39693b] hover:bg-[#2d542f] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Mua lô đất ({inspectedPlot.purchasePriceVND.toLocaleString('vi-VN')} đ)
                  </button>
                ) : (
                  <>
                    {!inspectedPlot.occupyingBuildingId && (
                      <button
                        onClick={() =>
                          setBuildTool({
                            kind: 'building',
                            blueprintId:
                              MODULAR_BUILDINGS.find((bp) =>
                                inspectedPlot.allowedCategories.includes(bp.category)
                              )?.blueprintId ?? MODULAR_BUILDINGS[0].blueprintId,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-[#d9824b] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Xây trên lô này
                      </button>
                    )}
                    <button
                      onClick={() => {
                        const res = sellLandPlot(cityState, inspectedPlot.plotId);
                        if (!res.ok) {
                          props.onNotify?.(res.message);
                          return;
                        }
                        props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#d5c3b9] bg-white text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
                    >
                      Bán đất (Hoàn 75%)
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : inspectedConstructed ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-quicksand text-base font-bold text-primary">
                    {inspectedConstructed.name}
                  </span>
                  <span className="font-bold text-[#8a57ea]">Cấp {inspectedConstructed.level}/3</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-bold ${
                      inspectedConstructed.status === 'constructing'
                        ? 'text-[#d9824b]'
                        : inspectedBuildingRt?.isOpen
                        ? 'text-secondary'
                        : 'text-danger-red'
                    }`}
                  >
                    {inspectedConstructed.status === 'constructing'
                      ? `Đang thi công (${Math.ceil(inspectedConstructed.buildRemainingSeconds)}s)`
                      : inspectedBuildingRt?.isOpen
                      ? 'Đang hoạt động'
                      : 'Đóng cửa'}
                  </span>
                  {inspectedBiz && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-primary tabular-nums">
                        Doanh thu: {inspectedBiz.dailyRevenueVND.toLocaleString('vi-VN')} đ
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant truncate">
                  {inspectedConstructed.category} · ID ổn định: {inspectedConstructed.buildingId} · Đã đầu tư:{' '}
                  {inspectedConstructed.totalInvestedVND.toLocaleString('vi-VN')} đ
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {inspectedConstructed.level < 3 && inspectedConstructed.status === 'operational' && (
                  <button
                    onClick={() => {
                      const res = upgradeBuilding(
                        cityState,
                        inspectedConstructed.buildingId,
                        playerCashVND
                      );
                      if (!res.ok) {
                        props.onNotify?.(res.message);
                        return;
                      }
                      props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#39693b] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    Nâng cấp Cấp {inspectedConstructed.level + 1}
                  </button>
                )}
                <button
                  onClick={() => {
                    setCameraMode('construction');
                    setBuildTool({ kind: 'relocate', buildingId: inspectedConstructed.buildingId });
                    props.onNotify?.('Nhấp lên lô đất trống hợp lệ để di dời công trình (giữ nguyên ID & cấp).');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#8a57ea] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Di dời
                </button>
                <button
                  onClick={() => setDemolitionConfirmId(inspectedConstructed.buildingId)}
                  className="px-3 py-1.5 rounded-lg bg-[#c84b31] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Tháo dỡ
                </button>
              </div>
            </div>
          ) : inspectedRoad ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <span>
                Đoạn đường <strong>{MODULAR_ROAD_BY_ID[inspectedRoad.blueprintId]?.name ?? inspectedRoad.kind}</strong> tại ({inspectedRoad.center[0]}m, {inspectedRoad.center[1]}m)
              </span>
              <button
                onClick={() => {
                  const res = removeConstructedRoad(cityState, inspectedRoad.roadId);
                  setSelectedRoadId(null);
                  props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#c84b31] text-white font-bold cursor-pointer"
              >
                Tháo dỡ đường (Hoàn 50%)
              </button>
            </div>
          ) : inspectedDeco ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <span>
                Vật trang trí <strong>{MODULAR_DECO_BY_ID[inspectedDeco.blueprintId]?.name ?? inspectedDeco.kind}</strong> tại ({inspectedDeco.center[0]}m, {inspectedDeco.center[1]}m)
              </span>
              <button
                onClick={() => {
                  const res = removeDecoration(cityState, inspectedDeco.decorationId);
                  setSelectedDecoId(null);
                  props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#c84b31] text-white font-bold cursor-pointer"
              >
                Thu hồi trang trí (Hoàn 50%)
              </button>
            </div>
          ) : inspectedBuilding ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-quicksand text-base font-bold text-primary">
                    {inspectedBuilding.name}
                  </span>
                  {inspectedBuilding.buildingId === 'bld_brew_dream' && (
                    <span className="font-bold text-[#8a57ea]">Cấp {brewLevel}/3</span>
                  )}
                  <span className="text-on-surface-variant">{inspectedBuilding.type}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-bold ${
                      inspectedBuildingRt?.isOpen ? 'text-secondary' : 'text-danger-red'
                    }`}
                  >
                    {inspectedBuildingRt?.isOpen ? 'Đang mở cửa' : 'Đang đóng cửa'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-on-surface-variant">
                    {inspectedBuilding.openHour}:00 - {inspectedBuilding.closeHour}:00
                  </span>
                  {inspectedBiz && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-primary tabular-nums">
                        Doanh thu ngày: {inspectedBiz.dailyRevenueVND.toLocaleString('vi-VN')} đ
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant truncate">{inspectedBuilding.description}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {inspectedBuilding.buildingId === 'bld_bakery' && (
                  <button
                    onClick={() =>
                      activeInteriorId === 'bld_bakery'
                        ? exitBakeryInterior()
                        : enterBakeryInterior(
                            cityState.playerPosition[0],
                            cityState.playerPosition[1]
                          )
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#D9824B] hover:bg-[#c5703a] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {activeInteriorId === 'bld_bakery' ? 'Ra khỏi Tiệm Bánh' : 'Vào Tiệm Bánh 3D'}
                  </button>
                )}
                {inspectedBuilding.buildingId === 'bld_brew_dream' ? (
                  <>
                    <button
                      onClick={props.onEnterBrewAndDream}
                      className="px-3 py-1.5 rounded-lg bg-[#6b4226] hover:bg-[#57341d] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Chế độ Quán 3D
                    </button>
                    <button
                      onClick={props.onOpenPosQueue}
                      className="px-3 py-1.5 rounded-lg bg-[#8a57ea] hover:bg-[#7543d6] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                    >
                      Mở Quầy POS
                    </button>
                    {brewLevel < 3 && (
                      <button
                        onClick={() => {
                          const res = upgradeBuilding(cityState, 'bld_brew_dream', playerCashVND);
                          if (!res.ok) {
                            props.onNotify?.(res.message);
                            return;
                          }
                          props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#39693b] hover:bg-[#2d542f] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Nâng cấp Quán (Cấp {brewLevel + 1})
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => props.onInteractBuildingAction(inspectedBuilding.buildingId, 'primary')}
                    className="px-3.5 py-1.5 rounded-lg bg-[#39693b] hover:bg-[#2d542f] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {inspectedBuilding.serviceLabel ?? 'Sử dụng dịch vụ'}
                  </button>
                )}
                <button
                  onClick={() => props.onOpenCityTab('buildings')}
                  className="px-3 py-1.5 rounded-lg border border-[#d5c3b9] bg-white hover:bg-[#f7edde] text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
                >
                  Chi tiết
                </button>
              </div>
            </div>
          ) : inspectedCitizen ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className="font-quicksand text-base font-bold text-primary">
                    {inspectedCitizen.name}
                  </span>
                  <span className="text-on-surface-variant">
                    {inspectedCitizen.roleLabel} · {inspectedCitizen.occupationKey}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-secondary">
                    {inspectedCitizen.fsmState} ({inspectedCitizen.animationState})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums font-bold text-primary">
                    Ví: {inspectedCitizen.walletVND.toLocaleString('vi-VN')} đ
                  </span>
                  {cityState.regularCustomers[inspectedCitizen.npcId] && (
                    <span className="px-2 py-0.5 rounded-md bg-[#6b4226] text-white text-[10px] font-bold">
                      Khách {cityState.regularCustomers[inspectedCitizen.npcId].loyaltyTier} ({cityState.regularCustomers[inspectedCitizen.npcId].visitCount} lần)
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap text-[11px] text-on-surface-variant tabular-nums">
                  <span>Đói: {Math.round(inspectedCitizen.needs.hunger)}%</span>
                  <span>·</span>
                  <span>Năng lượng: {Math.round(inspectedCitizen.needs.energy)}%</span>
                  <span>·</span>
                  <span>Xã hội: {Math.round(inspectedCitizen.needs.social)}%</span>
                  <span>·</span>
                  <span>Vệ sinh: {Math.round(inspectedCitizen.needs.hygiene)}%</span>
                  <span>·</span>
                  <span>Giải trí: {Math.round(inspectedCitizen.needs.entertainment)}%</span>
                  <span>·</span>
                  <span>Nhà: {BUILDING_BY_ID[inspectedCitizen.homeBuildingId]?.name ?? inspectedCitizen.homeBuildingId}</span>
                </div>
                <p className="text-xs text-on-surface-variant truncate">“{inspectedCitizen.lastThought}”</p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                <button
                  onClick={() =>
                    toggleFollowNpc(
                      followedNpcId === inspectedCitizen.npcId ? null : inspectedCitizen.npcId
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                    followedNpcId === inspectedCitizen.npcId
                      ? 'bg-[#c84b31] text-white'
                      : 'bg-[#6b4226] text-white'
                  }`}
                >
                  {followedNpcId === inspectedCitizen.npcId ? 'Dừng theo dõi' : 'Theo dõi NPC'}
                </button>
                <button
                  onClick={() => focusBuilding(inspectedCitizen.homeBuildingId)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#d5c3b9] bg-white hover:bg-[#f7edde] text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
                >
                  Xem Nhà
                </button>
                <button
                  onClick={() => focusBuilding(inspectedCitizen.jobBuildingId)}
                  className="px-2.5 py-1.5 rounded-lg border border-[#d5c3b9] bg-white hover:bg-[#f7edde] text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
                >
                  Xem Nơi làm
                </button>
                <button
                  onClick={() => props.onTalkCitizen(inspectedCitizen.npcId)}
                  className="px-3 py-1.5 rounded-lg bg-[#8a57ea] hover:bg-[#7543d6] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Trò chuyện
                </button>
                <button
                  onClick={() => props.onTriggerSpawnAtCafe(inspectedCitizen.npcId)}
                  className="px-3 py-1.5 rounded-lg bg-[#39693b] hover:bg-[#2d542f] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Mời ghé Quán
                </button>
                <button
                  onClick={() => props.onOpenCityTab('citizens')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#d5c3b9] bg-white hover:bg-[#f7edde] text-xs font-semibold text-on-surface cursor-pointer whitespace-nowrap"
                >
                  Hồ sơ
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-on-surface-variant">
              <span>Chọn lô đất, công trình hoặc cư dân để tương tác trực tiếp trong thế giới mở.</span>
              <button
                onClick={() => props.onOpenCityTab('map')}
                className="px-3 py-1 rounded-lg bg-[#6b4226] text-white font-semibold cursor-pointer"
              >
                Mở Bản Đồ
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Safe Demolition Pre-flight Confirmation Modal */}
      {demolitionConfirmId && demolitionImpact && demolitionTargetRec && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
          <div className="bg-[#faf6f0] border border-[#d5c3b9] rounded-2xl p-5 max-w-md w-full shadow-2xl flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-quicksand text-lg font-bold text-[#c84b31]">
                Xác nhận tháo dỡ {demolitionTargetRec.name}
              </h3>
              <button
                onClick={() => setDemolitionConfirmId(null)}
                className="text-xs font-bold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Đóng
              </button>
            </div>
            <div className="bg-white border border-[#e2d9cb] rounded-xl p-3 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Hoàn trả xây dựng (70%):</span>
                <strong className="text-[#39693b] tabular-nums">
                  +{demolitionImpact.refundVND.toLocaleString('vi-VN')} đ
                </strong>
              </div>
              {demolitionImpact.warnings.map((w, idx) => (
                <p key={idx} className="text-[#c84b31] font-medium">
                  • {w}
                </p>
              ))}
              {demolitionImpact.warnings.length === 0 && (
                <p className="text-on-surface-variant">Công trình hiện trống, có thể tháo dỡ an toàn.</p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDemolitionConfirmId(null)}
                className="px-3.5 py-2 rounded-xl border border-[#d5c3b9] bg-white text-xs font-bold text-on-surface cursor-pointer"
              >
                Giữ lại
              </button>
              <button
                onClick={() => {
                  const res = demolishConstructedBuilding(cityState, demolitionConfirmId);
                  setDemolitionConfirmId(null);
                  setSelectedBuildingId(null);
                  props.onBuilderCashDelta?.(res.cashDeltaVND, res.message);
                }}
                className="px-4 py-2 rounded-xl bg-[#c84b31] text-white text-xs font-bold cursor-pointer"
              >
                Tháo dỡ &amp; Nhận {demolitionImpact.refundVND.toLocaleString('vi-VN')} đ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
