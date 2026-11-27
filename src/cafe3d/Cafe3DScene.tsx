import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { NPC_ARCHETYPES } from '../core/data';
import { NPCPersonalityModel } from '../core/engines';
import { buildCafeEnvironment, CafeEnvironmentHandle, SeatAnchor } from './cafeEnvironment';
import {
  applyInteractionArmPose,
  ArticulatedHumanRig,
  buildCharacterActorRig,
  buildDrinkProp,
  CharacterActorRig,
  updateFaceExpression,
} from './characterRig';
import { createCafeTextures } from './textures';
import {
  ActorBehaviorState,
  Cafe3DSceneProps,
  CameraPresetId,
  EXPRESSION_META,
  EXPRESSION_ORDER,
  ExpressionType,
  InspectedActorInfo,
} from './types';
import {
  createInitialInteractionWorldState,
  GRIP_PROFILES,
} from '../interaction/interactionCatalog';
import {
  dropHeldItem,
  executeCandidateInteraction,
  handoverDrinkToCustomer,
  operateBaristaStation,
  processOrderPayment,
  respondToCustomerDialogue,
  spawnCustomerForService,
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
  ActiveCustomerAgent,
  InteractionEngineCallbacks,
  InteractionWorldState,
  PaymentMethod,
} from '../interaction/types';

// Pre-allocated math helpers at module scope (zero GC inside animation loop)
const _vMove = new THREE.Vector3();
const _vCamTarget = new THREE.Vector3();
const _vLookTarget = new THREE.Vector3();
const _mouseNdc = new THREE.Vector2();

interface RuntimeActor {
  actorId: string;
  ticketId: string | null;
  npc: NPCPersonalityModel;
  recipeId: string;
  rig: CharacterActorRig;
  state: ActorBehaviorState;
  targetPos: THREE.Vector3;
  targetFacingY: number;
  seatAnchor: SeatAnchor | null;
  reactTimer: number;
  sipTimer: number;
  sipDuration: number;
  walkCycle: number;
  lastStars: number | null;
  reactionExpression: ExpressionType | null;
  isAmbient: boolean;
}

const CAMERA_PRESETS: Record<
  Exclude<CameraPresetId, 'closeup'>,
  { pos: [number, number, number]; target: [number, number, number]; label: string; icon: string }
> = {
  overview: {
    pos: [6.8, 6.2, 8.8],
    target: [0.0, 0.9, 0.6],
    label: 'Toàn cảnh',
    icon: 'grid_view',
  },
  counter: {
    pos: [-1.1, 2.5, 2.9],
    target: [-1.2, 1.15, -1.6],
    label: 'Quầy Order',
    icon: 'point_of_sale',
  },
  patio: {
    pos: [0.4, 3.1, 10.6],
    target: [0.0, 0.85, 4.9],
    label: 'Hiên quán',
    icon: 'deck',
  },
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function animateHumanLimbs(
  human: ArticulatedHumanRig,
  state: ActorBehaviorState,
  expression: ExpressionType,
  walkCycle: number,
  sipProgress: number,
  seatHeight: number,
  hasDrink: boolean,
  dt: number,
  elapsed: number,
  isCompanion = false
): void {
  const speed = 10;

  if (state === 'entering' || state === 'walking_to_seat' || state === 'leaving') {
    const swing = Math.sin(walkCycle) * 0.55;
    const bob = Math.abs(Math.cos(walkCycle)) * 0.045;
    human.hipsGroup.position.y = THREE.MathUtils.damp(human.hipsGroup.position.y, 0.62 + bob, speed, dt);
    human.leftLeg.rotation.x = THREE.MathUtils.damp(human.leftLeg.rotation.x, swing, speed, dt);
    human.rightLeg.rotation.x = THREE.MathUtils.damp(human.rightLeg.rotation.x, -swing, speed, dt);
    human.leftArm.rotation.x = THREE.MathUtils.damp(human.leftArm.rotation.x, -swing * 0.7, speed, dt);
    human.rightArm.rotation.x = THREE.MathUtils.damp(
      human.rightArm.rotation.x,
      hasDrink ? -0.75 : swing * 0.7,
      speed,
      dt
    );
    human.torsoGroup.rotation.x = THREE.MathUtils.damp(human.torsoGroup.rotation.x, 0.05, speed, dt);
  } else if (state === 'seated_sipping') {
    const seatedHipsY = Math.max(0.32, seatHeight + 0.03);
    human.hipsGroup.position.y = THREE.MathUtils.damp(human.hipsGroup.position.y, seatedHipsY, speed, dt);
    human.leftLeg.rotation.x = THREE.MathUtils.damp(human.leftLeg.rotation.x, -Math.PI / 2.1, speed, dt);
    human.rightLeg.rotation.x = THREE.MathUtils.damp(human.rightLeg.rotation.x, -Math.PI / 2.1, speed, dt);

    // Periodic sipping arm motion
    const sipLift = sipProgress > 0 ? Math.sin(sipProgress * Math.PI) : 0;
    const targetRightArmX = hasDrink ? -0.75 - sipLift * 0.72 : -0.45;
    const targetLeftArmX = isCompanion ? -0.5 + Math.sin(elapsed * 1.4) * 0.06 : -0.52;
    human.rightArm.rotation.x = THREE.MathUtils.damp(human.rightArm.rotation.x, targetRightArmX, speed, dt);
    human.leftArm.rotation.x = THREE.MathUtils.damp(human.leftArm.rotation.x, targetLeftArmX, speed, dt);
    human.torsoGroup.rotation.x = THREE.MathUtils.damp(
      human.torsoGroup.rotation.x,
      0.04 - sipLift * 0.08,
      speed,
      dt
    );
  } else if (state === 'reacting') {
    const isHappyReact = expression === 'delighted' || expression === 'happy';
    const bounce = isHappyReact ? Math.abs(Math.sin(elapsed * 8)) * 0.09 : 0;
    const shake = !isHappyReact ? Math.sin(elapsed * 14) * 0.24 : 0;
    human.hipsGroup.position.y = THREE.MathUtils.damp(human.hipsGroup.position.y, 0.62 + bounce, 14, dt);
    human.leftLeg.rotation.x = THREE.MathUtils.damp(human.leftLeg.rotation.x, 0, speed, dt);
    human.rightLeg.rotation.x = THREE.MathUtils.damp(human.rightLeg.rotation.x, 0, speed, dt);
    human.rightArm.rotation.x = THREE.MathUtils.damp(
      human.rightArm.rotation.x,
      isHappyReact ? -1.35 : -0.4,
      speed,
      dt
    );
    human.leftArm.rotation.x = THREE.MathUtils.damp(
      human.leftArm.rotation.x,
      isHappyReact ? -0.85 : -0.3,
      speed,
      dt
    );
    human.face.headGroup.rotation.y = THREE.MathUtils.damp(human.face.headGroup.rotation.y, shake, 12, dt);
  } else {
    // Queuing / Ordering idle posture + expression-aware body language
    const breathe = Math.sin(elapsed * 2.3) * 0.014;
    human.hipsGroup.position.y = THREE.MathUtils.damp(human.hipsGroup.position.y, 0.62 + breathe, speed, dt);
    human.leftLeg.rotation.x = THREE.MathUtils.damp(human.leftLeg.rotation.x, 0, speed, dt);
    human.rightLeg.rotation.x = THREE.MathUtils.damp(
      human.rightLeg.rotation.x,
      expression === 'impatient' || expression === 'annoyed' ? Math.sin(elapsed * 9) * 0.08 : 0,
      speed,
      dt
    );

    // Watch-check or crossed-impatient left arm lift
    const leftIdleX =
      expression === 'impatient'
        ? -0.92 + Math.sin(elapsed * 2.5) * 0.08
        : expression === 'annoyed'
        ? -0.45
        : -0.1 + Math.sin(elapsed * 1.6) * 0.04;
    const rightIdleX = hasDrink ? -0.8 : -0.08 - Math.sin(elapsed * 1.6) * 0.04;
    human.leftArm.rotation.x = THREE.MathUtils.damp(human.leftArm.rotation.x, leftIdleX, speed, dt);
    human.rightArm.rotation.x = THREE.MathUtils.damp(human.rightArm.rotation.x, rightIdleX, speed, dt);
    human.torsoGroup.rotation.x = THREE.MathUtils.damp(
      human.torsoGroup.rotation.x,
      expression === 'skeptical' ? 0.08 : 0,
      speed,
      dt
    );
    human.face.headGroup.rotation.y = THREE.MathUtils.damp(
      human.face.headGroup.rotation.y,
      Math.sin(elapsed * 0.8 + (isCompanion ? 1.5 : 0)) * 0.14,
      5,
      dt
    );
  }
}

export const Cafe3DScene: React.FC<Cafe3DSceneProps> = (props) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const [webglError, setWebglError] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  const [expressionOverride, setExpressionOverride] = useState<ExpressionType | null>(null);
  const [inspectedActor, setInspectedActor] = useState<InspectedActorInfo | null>(null);
  const [activeActorSummaries, setActiveActorSummaries] = useState<
    { actorId: string; name: string; isQueuing: boolean; expression: ExpressionType }[]
  >([]);

  // Mutable bridge refs between React controls and Three.js loop
  const selectedActorIdRef = useRef<string | null>(null);
  selectedActorIdRef.current = selectedActorId;

  const expressionOverrideRef = useRef<ExpressionType | null>(null);
  expressionOverrideRef.current = expressionOverride;

  const activePresetRef = useRef<CameraPresetId>('overview');
  activePresetRef.current = activePreset;

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    followSelected: boolean;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
    followSelected: false,
  });

  const lastHandledServedAtRef = useRef<number | undefined>(undefined);
  const audioRef = useRef<ProceduralInteractionAudio | null>(null);
  if (!audioRef.current) {
    audioRef.current = new ProceduralInteractionAudio();
  }
  const fallbackWorldRef = useRef<InteractionWorldState | null>(null);
  const getWorld = useCallback((): InteractionWorldState => {
    if (propsRef.current.interactionWorld) return propsRef.current.interactionWorld;
    if (!fallbackWorldRef.current) {
      fallbackWorldRef.current = createInitialInteractionWorldState();
      spawnCustomerForService(fallbackWorldRef.current, { profileId: 'prof_hanh_office', simMinute: 465 });
    }
    return fallbackWorldRef.current;
  }, []);

  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [selectedServiceCustomerId, setSelectedServiceCustomerId] = useState<string | null>(null);
  const [serviceNotice, setServiceNotice] = useState<string | null>(null);
  const [serviceHudTick, setServiceHudTick] = useState<number>(0);

  const buildCallbacks = useCallback((): InteractionEngineCallbacks => {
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
      getCurrentShift: () => p.currentShift,
      getCurrentSimMinute: () => p.currentSimMinute ?? 465,
      onPlayAudio: (cue) => {
        if (audioRef.current) {
          audioRef.current.muted = getWorld().audioMuted;
          audioRef.current.play(cue);
        }
      },
      onNotify: (msg) => {
        setServiceNotice(msg);
        p.onNotify?.(msg);
      },
    };
  }, [getWorld]);

  // Trigger camera preset glide
  const triggerCameraPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    if (preset === 'closeup') {
      cameraGoalRef.current.active = true;
      cameraGoalRef.current.followSelected = true;
    } else {
      const cfg = CAMERA_PRESETS[preset];
      cameraGoalRef.current.pos.set(...cfg.pos);
      cameraGoalRef.current.target.set(...cfg.target);
      cameraGoalRef.current.followSelected = false;
      cameraGoalRef.current.active = true;
    }
  }, []);

  // Keyboard shortcuts: 'H' dock collapse, 'N' mute audio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'n' || e.key === 'N') {
        const w = getWorld();
        w.audioMuted = !w.audioMuted;
        if (audioRef.current) audioRef.current.muted = w.audioMuted;
        setAudioMuted(w.audioMuted);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [getWorld]);

  // Main Three.js Lifecycle — initialized strictly once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('Trình duyệt hiện chưa hỗ trợ WebGL để hiển thị không gian quán 3D.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, mountEl.clientWidth);
    const initH = Math.max(320, mountEl.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mountEl.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 80);
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    // Mandatory studio environment reflection map via RoomEnvironment on every device
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.1;
    controls.maxDistance = 17;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.25;
    controls.update();

    // Cancel scripted camera transition immediately when user interacts
    const onControlStart = () => {
      cameraGoalRef.current.active = false;
      cameraGoalRef.current.followSelected = false;
    };
    controls.addEventListener('start', onControlStart);

    // WebGL context loss / restoration safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('Kết nối đồ họa WebGL tạm ngưng. Đang chờ khôi phục...');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Build procedural textures & cozy Vietnamese café diorama
    const textures = createCafeTextures(renderer.capabilities.getMaxAnisotropy());
    const envHandle: CafeEnvironmentHandle = buildCafeEnvironment(scene, textures, !isSoftwareGl);
    envHandle.applyShiftLighting(propsRef.current.currentShift, scene);
    let lastShiftApplied = propsRef.current.currentShift;

    // Actor registry
    const actors = new Map<string, RuntimeActor>();
    const occupiedSeatIds = new Set<string>();

    // InteractionWorld 3D Physical Props, Hinged Doors, Spills, Crates & Service Customer Rigs
    const interactionRoot = new THREE.Group();
    interactionRoot.name = 'InteractionWorldRoot';
    scene.add(interactionRoot);

    const itemMeshes = new Map<string, { group: THREE.Group; sig: string }>();
    const doorMeshes = new Map<string, THREE.Group>();
    const spillMeshes = new Map<string, THREE.Group>();
    const crateMeshes = new Map<string, THREE.Group>();
    const serviceCustomerRigs = new Map<string, CharacterActorRig>();

    const disposeObjectTree = (obj: THREE.Object3D) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
    };

    const attachDrinkToActor = (actor: RuntimeActor, recipeId: string) => {
      if (actor.rig.heldDrink) {
        actor.rig.primary.handDrinkMount.remove(actor.rig.heldDrink);
      }
      const prop = buildDrinkProp(recipeId);
      actor.rig.primary.handDrinkMount.add(prop);
      actor.rig.heldDrink = prop;
      actor.recipeId = recipeId;
    };

    const pickFreeSeat = (preferPatio = false): SeatAnchor | null => {
      const free = envHandle.seatAnchors.filter((s) => !occupiedSeatIds.has(s.seatId));
      if (free.length === 0) return null;
      const preferred = free.filter((s) => (preferPatio ? s.zone === 'patio' : s.zone === 'indoor'));
      const pool = preferred.length > 0 ? preferred : free;
      return pool[Math.floor(Math.random() * pool.length)];
    };

    // Helper to compute live expression for any actor
    const computeLiveExpression = (actor: RuntimeActor): ExpressionType => {
      if (actor.state === 'reacting' && actor.reactionExpression) {
        return actor.reactionExpression;
      }
      if (actor.ticketId) {
        const ticket = propsRef.current.orderQueue.find((t) => t.ticketId === actor.ticketId);
        if (ticket) {
          const remaining = Math.max(0, ticket.npc.maxWaitTimeSeconds - ticket.waitSeconds);
          const pct = (remaining / ticket.npc.maxWaitTimeSeconds) * 100;
          if (pct < 25) return 'annoyed';
          if (pct < 55) return 'impatient';
          return actor.rig.spec.baselineExpression;
        }
      }
      if (actor.state === 'leaving') {
        return actor.lastStars !== null && actor.lastStars <= 2 ? 'annoyed' : 'happy';
      }
      if (actor.state === 'seated_sipping') {
        if (actor.lastStars !== null) {
          if (actor.lastStars >= 5) return 'delighted';
          if (actor.lastStars === 4) return 'happy';
          if (actor.lastStars === 3) return 'skeptical';
          return 'annoyed';
        }
        return actor.rig.spec.baselineExpression;
      }
      return actor.rig.spec.baselineExpression;
    };

    // Seed ambient seated patrons from the remaining 8-archetype cast so all distinct expressions are alive immediately
    const seedAmbientPatrons = () => {
      const queuingArchetypes = new Set(propsRef.current.orderQueue.map((t) => t.npc.archetypeId));
      const candidates = NPC_ARCHETYPES.filter((n) => !queuingArchetypes.has(n.archetypeId));
      // Place up to 5 seated patrons across indoor + patio tables so all 8 characters appear in the café
      candidates.slice(0, 5).forEach((npc, idx) => {
        const preferPatio = idx >= 3 || npc.archetypeId === 'npc_anh_tai';
        const seat = pickFreeSeat(preferPatio);
        if (!seat) return;
        occupiedSeatIds.add(seat.seatId);

        const actorId = `ambient_${npc.archetypeId}`;
        const rig = buildCharacterActorRig(actorId, npc.archetypeId, textures.contactShadow, !isSoftwareGl);
        rig.root.position.copy(seat.position);
        rig.root.rotation.y = seat.facingY;

        // If Tuấn & Linh seated at a 2-chair table, position Linh cleanly on opposite chair facing Tuấn
        if (rig.companion && seat.companionSeatPos) {
          const dx = seat.companionSeatPos.x - seat.position.x;
          const dz = seat.companionSeatPos.z - seat.position.z;
          // Local offset relative to primary rotated by facingY
          const cos = Math.cos(-seat.facingY);
          const sin = Math.sin(-seat.facingY);
          rig.companion.bodyGroup.position.set(dx * cos - dz * sin, 0, dx * sin + dz * cos);
          rig.companion.bodyGroup.rotation.y = Math.PI;
        }

        scene.add(rig.root);

        const favRecipe = npc.favoriteRecipeIds[0] ?? 'recipe_cf_suada';
        const actor: RuntimeActor = {
          actorId,
          ticketId: null,
          npc,
          recipeId: favRecipe,
          rig,
          state: 'seated_sipping',
          targetPos: seat.position.clone(),
          targetFacingY: seat.facingY,
          seatAnchor: seat,
          reactTimer: 0,
          sipTimer: 2 + Math.random() * 4,
          sipDuration: 0,
          walkCycle: 0,
          lastStars: null,
          reactionExpression: null,
          isAmbient: true,
        };
        attachDrinkToActor(actor, favRecipe);
        actors.set(actorId, actor);
      });
    };

    // Synchronize POS orderQueue & upgrades & served reactions into 3D actors
    const syncWithReactState = (initialMount = false) => {
      const { orderQueue, upgrades, lastServedResult, currentShift } = propsRef.current;

      // 1. Sync Shift Lighting
      if (currentShift !== lastShiftApplied) {
        envHandle.applyShiftLighting(currentShift, scene);
        lastShiftApplied = currentShift;
      }

      // 2. Sync Upgrade 3D Props
      const isBought = (id: string) => upgrades.some((u) => u.id === id && u.isPurchased);
      envHandle.upgradeProps.espressoPro.visible = isBought('upg_espresso_pro');
      envHandle.upgradeProps.copperPhin.visible = isBought('upg_phin_copper');
      envHandle.upgradeProps.acousticCorner.visible = isBought('upg_acoustic_corner');
      envHandle.upgradeProps.uvSterilizer.visible = isBought('upg_uv_sterilizer');
      envHandle.upgradeProps.wifiMesh.visible = isBought('upg_wifi_mesh');

      // 3. Handle Served Result reaction burst
      if (
        lastServedResult &&
        lastServedResult.servedAt &&
        lastServedResult.servedAt !== lastHandledServedAtRef.current
      ) {
        lastHandledServedAtRef.current = lastServedResult.servedAt;
        // Find matching actor by ticketId or archetypeId
        let matched: RuntimeActor | undefined;
        if (lastServedResult.ticketId) {
          matched = actors.get(`ticket_${lastServedResult.ticketId}`);
        }
        if (!matched && lastServedResult.archetypeId) {
          for (const a of actors.values()) {
            if (a.ticketId && a.npc.archetypeId === lastServedResult.archetypeId) {
              matched = a;
              break;
            }
          }
        }
        if (matched) {
          const stars = lastServedResult.evalOutput.starRating;
          matched.ticketId = null;
          matched.lastStars = stars;
          matched.state = 'reacting';
          matched.reactTimer = 2.6;
          matched.reactionExpression =
            stars >= 5 ? 'delighted' : stars === 4 ? 'happy' : stars === 3 ? 'skeptical' : 'annoyed';
          attachDrinkToActor(matched, lastServedResult.recipeId ?? matched.recipeId);
        }
      }

      // 4. Spawn / reposition queuing actors from orderQueue
      const activeTicketIds = new Set(orderQueue.map((t) => t.ticketId));

      orderQueue.forEach((ticket, qIdx) => {
        const actorId = `ticket_${ticket.ticketId}`;
        const slot = envHandle.queueSlots[Math.min(qIdx, envHandle.queueSlots.length - 1)];
        const existing = actors.get(actorId);

        if (!existing) {
          const rig = buildCharacterActorRig(
            actorId,
            ticket.npc.archetypeId,
            textures.contactShadow,
            !isSoftwareGl
          );
          if (initialMount) {
            rig.root.position.copy(slot.pos);
            rig.root.rotation.y = slot.facingY;
          } else {
            rig.root.position.copy(envHandle.doorEntry);
            rig.root.rotation.y = Math.PI;
          }
          scene.add(rig.root);

          actors.set(actorId, {
            actorId,
            ticketId: ticket.ticketId,
            npc: ticket.npc,
            recipeId: ticket.recipeId,
            rig,
            state: initialMount ? 'queuing' : 'entering',
            targetPos: slot.pos.clone(),
            targetFacingY: slot.facingY,
            seatAnchor: null,
            reactTimer: 0,
            sipTimer: 3,
            sipDuration: 0,
            walkCycle: 0,
            lastStars: null,
            reactionExpression: null,
            isAmbient: false,
          });
        } else {
          existing.recipeId = ticket.recipeId;
          existing.targetPos.copy(slot.pos);
          existing.targetFacingY = slot.facingY;
          if (existing.state === 'queuing' && existing.rig.root.position.distanceTo(slot.pos) > 0.12) {
            existing.state = 'entering';
          }
        }
      });

      // Any queuing actor whose ticket was canceled or timed out -> annoyed & leave
      for (const actor of actors.values()) {
        if (actor.ticketId && !activeTicketIds.has(actor.ticketId)) {
          actor.ticketId = null;
          actor.lastStars = 1;
          actor.state = 'leaving';
          actor.targetPos.copy(envHandle.doorExit);
        }
      }

      // Keep default selection pointed at active POS ticket if nothing selected
      if (!selectedActorIdRef.current) {
        const defaultTicketActor = propsRef.current.selectedTicketId
          ? `ticket_${propsRef.current.selectedTicketId}`
          : null;
        if (defaultTicketActor && actors.has(defaultTicketActor)) {
          setSelectedActorId(defaultTicketActor);
        } else {
          const first = actors.values().next().value as RuntimeActor | undefined;
          if (first) setSelectedActorId(first.actorId);
        }
      }
    };

    syncWithReactState(true);
    seedAmbientPatrons();

    // Pre-warm shaders once on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ---- High-Performance Layer-1 Raycasting (Hover + Click-vs-Drag) ----
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let hoveredActorId: string | null = null;
    let lastMoveRaycast = 0;
    let downX = 0;
    let downY = 0;

    const getHitActorId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      _mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      _mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouseNdc, camera);
      const proxies: THREE.Object3D[] = [];
      for (const a of actors.values()) proxies.push(a.rig.hitProxy);
      for (const sr of serviceCustomerRigs.values()) proxies.push(sr.hitProxy);
      const hits = raycaster.intersectObjects(proxies, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.actorId as string) ?? null;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveRaycast < 45) return;
      lastMoveRaycast = now;
      hoveredActorId = getHitActorId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hoveredActorId ? 'pointer' : 'grab';
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 7) return; // User was orbiting camera
      const hitId = getHitActorId(e.clientX, e.clientY);
      if (hitId && hitId.startsWith('svc_')) {
        const cid = hitId.replace('svc_', '');
        setSelectedServiceCustomerId(cid);
        return;
      }
      if (hitId && actors.has(hitId)) {
        const hitActor = actors.get(hitId)!;
        setSelectedActorId(hitId);
        setExpressionOverride(null);
        if (hitActor.ticketId) {
          propsRef.current.onSelectTicket(hitActor.ticketId);
        }
        if (activePresetRef.current === 'closeup') {
          cameraGoalRef.current.active = true;
          cameraGoalRef.current.followSelected = true;
        }
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp full-container fill
    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(320, mountEl.clientWidth);
      const h = Math.max(320, mountEl.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(mountEl);

    // ---- Animation & Simulation Loop ----
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let uiSyncAccum = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function publishInspectedSnapshot() {
      const summaryList: {
        actorId: string;
        name: string;
        isQueuing: boolean;
        expression: ExpressionType;
      }[] = [];

      for (const a of actors.values()) {
        const liveExpr = computeLiveExpression(a);
        const effExpr =
          selectedActorIdRef.current === a.actorId && expressionOverrideRef.current
            ? expressionOverrideRef.current
            : liveExpr;
        summaryList.push({
          actorId: a.actorId,
          name: a.npc.archetypeName,
          isQueuing: Boolean(a.ticketId),
          expression: effExpr,
        });
      }
      setActiveActorSummaries(summaryList);

      const selId = selectedActorIdRef.current;
      const selActor = selId ? actors.get(selId) : actors.values().next().value;
      if (!selActor) {
        setInspectedActor(null);
        return;
      }

      const liveExpr = computeLiveExpression(selActor);
      const activeExpr = expressionOverrideRef.current ?? liveExpr;
      const ticket = selActor.ticketId
        ? propsRef.current.orderQueue.find((t) => t.ticketId === selActor.ticketId) ?? null
        : null;
      const recipe = propsRef.current.recipes.find((r) => r.recipeId === selActor.recipeId);

      let patiencePct: number | null = null;
      let remainingSeconds: number | null = null;
      if (ticket) {
        remainingSeconds = Math.max(0, ticket.npc.maxWaitTimeSeconds - ticket.waitSeconds);
        patiencePct = Math.round((remainingSeconds / ticket.npc.maxWaitTimeSeconds) * 100);
      }

      const quote =
        activeExpr === 'delighted' || activeExpr === 'happy'
          ? selActor.npc.happyQuote
          : activeExpr === 'annoyed'
          ? selActor.npc.angryQuote
          : selActor.npc.orderQuote;

      setInspectedActor({
        actorId: selActor.actorId,
        ticketId: selActor.ticketId,
        archetypeId: selActor.npc.archetypeId,
        name: selActor.npc.archetypeName,
        roleLabel: selActor.npc.roleLabel,
        badgeText: selActor.npc.badgeText,
        behaviorState: selActor.state,
        liveExpression: liveExpr,
        activeExpression: activeExpr,
        quote,
        drinkName: recipe?.drinkName ?? 'Cà phê sữa đá Sài Gòn',
        patiencePct,
        remainingSeconds,
        orderNumber: ticket?.orderNumber ?? null,
        lastStars: selActor.lastStars,
      });
    }

    function tick() {
      if (disposed) return;

      const rawDt = clock.getDelta();
      const dt = Math.min(0.08, Math.max(0.001, rawDt));
      const elapsed = clock.getElapsedTime();

      syncWithReactState(false);
      envHandle.updateAmbient(elapsed);

      const paused = propsRef.current.isPaused;
      const toRemove: string[] = [];

      // Step authoritative InteractionWorldState (Doors, Customer Queue/Sipping, Items)
      const iWorld = getWorld();
      if (!paused) {
        stepInteractionWorld(iWorld, dt, buildCallbacks());
      }

      // Sync Doors (local Brew & Dream doors only)
      for (const door of Object.values(iWorld.doors)) {
        if (door.buildingId !== 'bld_brew_dream') continue;
        let dMesh = doorMeshes.get(door.doorId);
        if (!dMesh) {
          dMesh = buildHingedDoorMesh(1.18);
          dMesh.position.set(door.x, door.y, door.z);
          interactionRoot.add(dMesh);
          doorMeshes.set(door.doorId, dMesh);
        }
        dMesh.rotation.y = door.currentYaw;
      }

      // Sync Spills
      for (const sp of Object.values(iWorld.spills)) {
        let sMesh = spillMeshes.get(sp.spillId);
        if (!sp.cleaned && !sMesh) {
          sMesh = buildSpillDecalMesh();
          sMesh.position.set(sp.x, 0.01, sp.z);
          interactionRoot.add(sMesh);
          spillMeshes.set(sp.spillId, sMesh);
        } else if (sp.cleaned && sMesh) {
          interactionRoot.remove(sMesh);
          disposeObjectTree(sMesh);
          spillMeshes.delete(sp.spillId);
        }
      }

      // Sync Storage Crates inside Brew & Dream
      for (const crate of Object.values(iWorld.storageCrates)) {
        let cMesh = crateMeshes.get(crate.crateId);
        if (!cMesh && crate.remainingPacks > 0) {
          cMesh = buildStorageCrateMesh(crate.ingredientId === 'ing_robusta' ? 0x6b4226 : 0x4b93c8);
          cMesh.position.set(crate.x, crate.y, crate.z);
          interactionRoot.add(cMesh);
          crateMeshes.set(crate.crateId, cMesh);
        } else if (cMesh) {
          cMesh.visible = crate.remainingPacks > 0;
        }
      }

      // Sync Service Customer Actors (ActiveCustomerAgent) with 2-bone IK poses
      for (const cust of Object.values(iWorld.customers)) {
        let rig = serviceCustomerRigs.get(cust.customerId);
        if (!rig) {
          rig = buildCharacterActorRig(
            `svc_${cust.customerId}`,
            cust.archetypeId,
            textures.contactShadow,
            !isSoftwareGl
          );
          rig.root.position.set(cust.x, 0, cust.z);
          rig.root.rotation.y = cust.facingY;
          scene.add(rig.root);
          serviceCustomerRigs.set(cust.customerId, rig);
        }
        rig.root.position.set(cust.x, 0, cust.z);
        rig.root.rotation.y = dampAngle(rig.root.rotation.y, cust.facingY, 8, dt);

        const mappedState: ActorBehaviorState =
          cust.serviceState === 'SeatedSipping'
            ? 'seated_sipping'
            : cust.serviceState === 'Entering' ||
              cust.serviceState === 'WalkingToQueue' ||
              cust.serviceState === 'WalkingToSeat' ||
              cust.serviceState === 'Leaving' ||
              cust.serviceState === 'QueueTimeout'
            ? 'walking_to_seat'
            : 'queuing';
        const seatH = cust.seatPropId && iWorld.seats[cust.seatPropId] ? iWorld.seats[cust.seatPropId].seatHeight : 0.44;
        animateHumanLimbs(
          rig.primary,
          mappedState,
          cust.expression,
          cust.walkCycle,
          cust.sipDuration,
          seatH,
          Boolean(cust.heldItemId),
          dt,
          elapsed,
          false
        );
        // Apply 2-bone analytical IK for realistic hand gestures / sipping / card pay / receiving
        const ikAction =
          cust.sipDuration > 0
            ? 'SipDrink'
            : cust.animationName === 'ReceiveDrink' ||
              cust.animationName === 'PayTapCard' ||
              cust.animationName === 'PayHandCash' ||
              cust.animationName === 'WaveGoodbye' ||
              cust.animationName === 'GreetNod'
            ? cust.animationName
            : cust.heldItemId
            ? 'CarryOneHand'
            : '';
        if (ikAction) {
          applyInteractionArmPose(
            rig.primary,
            ikAction,
            cust.sipDuration > 0 ? 1 - cust.sipDuration : 0.5,
            false,
            dt,
            elapsed
          );
        }
        updateFaceExpression(rig.primary.face, cust.expression, dt, elapsed);
      }
      for (const [cid, rig] of serviceCustomerRigs.entries()) {
        if (!iWorld.customers[cid]) {
          scene.remove(rig.root);
          disposeObjectTree(rig.root);
          serviceCustomerRigs.delete(cid);
        }
      }

      // Sync Physical World Items (WorldFree / PlacedOnSurface / HeldByNPC)
      for (const item of Object.values(iWorld.items)) {
        if (item.state === 'Consumed' || item.state === 'Destroyed') {
          const existing = itemMeshes.get(item.itemId);
          if (existing) {
            existing.group.parent?.remove(existing.group);
            disposeObjectTree(existing.group);
            itemMeshes.delete(item.itemId);
          }
          continue;
        }
        const sig = `${item.kind}:${item.brewStage ?? ''}:${Math.round(item.contentsMl / 35)}:${item.recipeId ?? ''}`;
        let entry = itemMeshes.get(item.itemId);
        if (!entry || entry.sig !== sig) {
          if (entry) {
            entry.group.parent?.remove(entry.group);
            disposeObjectTree(entry.group);
          }
          const built = buildPhysicalItemMesh(item);
          entry = { group: built, sig };
          itemMeshes.set(item.itemId, entry);
        }

        if (item.state === 'HeldByNPC' && item.ownerActorId && serviceCustomerRigs.has(item.ownerActorId)) {
          const ownerRig = serviceCustomerRigs.get(item.ownerActorId)!;
          if (entry.group.parent !== ownerRig.primary.rightHandSocket) {
            entry.group.parent?.remove(entry.group);
            ownerRig.primary.rightHandSocket.add(entry.group);
          }
          const grip = GRIP_PROFILES[item.gripType];
          entry.group.position.set(...grip.rightSocketOffset);
          entry.group.rotation.set(...grip.rightSocketRotEuler);
        } else if (item.state === 'WorldFree' || item.state === 'PlacedOnSurface' || item.state === 'Targeted') {
          if (entry.group.parent !== interactionRoot) {
            entry.group.parent?.remove(entry.group);
            interactionRoot.add(entry.group);
          }
          entry.group.position.set(item.x, item.y, item.z);
          entry.group.rotation.set(0, item.rotationY, 0);
        } else {
          // Held by player (rendered on counter preview or hidden inside Cafe3DScene since player avatar lives in City3DViewport)
          if (entry.group.parent !== interactionRoot) {
            entry.group.parent?.remove(entry.group);
            interactionRoot.add(entry.group);
          }
          entry.group.position.set(-1.35, 1.15, -1.74);
          entry.group.rotation.set(0, 0, 0);
        }
      }

      for (const actor of actors.values()) {
        const liveExpr = computeLiveExpression(actor);
        const effExpr =
          selectedActorIdRef.current === actor.actorId && expressionOverrideRef.current
            ? expressionOverrideRef.current
            : liveExpr;

        // 1. Behavior & Waypoint State Machine
        if (!paused) {
          if (actor.state === 'entering' || actor.state === 'walking_to_seat' || actor.state === 'leaving') {
            _vMove.subVectors(actor.targetPos, actor.rig.root.position);
            _vMove.y = 0;
            const dist = _vMove.length();
            const walkSpeed = actor.state === 'leaving' ? 1.85 : 1.55;

            if (dist > 0.08) {
              _vMove.normalize();
              actor.rig.root.position.addScaledVector(_vMove, Math.min(dist, walkSpeed * dt));
              const desiredYaw = Math.atan2(_vMove.x, _vMove.z);
              actor.rig.root.rotation.y = dampAngle(actor.rig.root.rotation.y, desiredYaw, 8, dt);
              actor.walkCycle += dt * 7.5;
            } else {
              actor.rig.root.position.copy(actor.targetPos);
              if (actor.state === 'entering') {
                actor.state = 'queuing';
              } else if (actor.state === 'walking_to_seat') {
                actor.state = 'seated_sipping';
                actor.sipTimer = 2.0 + Math.random() * 2.5;
                if (actor.rig.companion && actor.seatAnchor?.companionSeatPos) {
                  const dx = actor.seatAnchor.companionSeatPos.x - actor.seatAnchor.position.x;
                  const dz = actor.seatAnchor.companionSeatPos.z - actor.seatAnchor.position.z;
                  const cos = Math.cos(-actor.seatAnchor.facingY);
                  const sin = Math.sin(-actor.seatAnchor.facingY);
                  actor.rig.companion.bodyGroup.position.set(dx * cos - dz * sin, 0, dx * sin + dz * cos);
                  actor.rig.companion.bodyGroup.rotation.y = Math.PI;
                }
              } else if (actor.state === 'leaving') {
                toRemove.push(actor.actorId);
              }
            }
          } else if (actor.state === 'queuing') {
            actor.rig.root.rotation.y = dampAngle(actor.rig.root.rotation.y, actor.targetFacingY, 6, dt);
          } else if (actor.state === 'reacting') {
            actor.reactTimer -= dt;
            actor.rig.root.rotation.y = dampAngle(actor.rig.root.rotation.y, Math.PI, 6, dt);
            if (actor.reactTimer <= 0) {
              if (actor.lastStars !== null && actor.lastStars >= 3) {
                const freeSeat = pickFreeSeat(actor.npc.archetypeId === 'npc_anh_tai');
                if (freeSeat) {
                  occupiedSeatIds.add(freeSeat.seatId);
                  actor.seatAnchor = freeSeat;
                  actor.targetPos.copy(freeSeat.position);
                  actor.targetFacingY = freeSeat.facingY;
                  actor.state = 'walking_to_seat';
                } else {
                  actor.state = 'leaving';
                  actor.targetPos.copy(envHandle.doorExit);
                }
              } else {
                actor.state = 'leaving';
                actor.targetPos.copy(envHandle.doorExit);
              }
            }
          } else if (actor.state === 'seated_sipping') {
            actor.rig.root.rotation.y = dampAngle(actor.rig.root.rotation.y, actor.targetFacingY, 6, dt);
            if (actor.sipDuration > 0) {
              actor.sipDuration = Math.max(0, actor.sipDuration - dt * 0.7);
            } else {
              actor.sipTimer -= dt;
              if (actor.sipTimer <= 0) {
                actor.sipDuration = 1.0;
                actor.sipTimer = 3.2 + Math.random() * 3.8;
              }
            }
          }
        }

        // 2. Limb & Facial Expression Updates
        const seatH = actor.seatAnchor?.seatHeight ?? 0.44;
        const hasDrink = Boolean(actor.rig.heldDrink);
        animateHumanLimbs(
          actor.rig.primary,
          actor.state,
          effExpr,
          actor.walkCycle,
          actor.sipDuration,
          seatH,
          hasDrink,
          dt,
          elapsed,
          false
        );
        updateFaceExpression(actor.rig.primary.face, effExpr, dt, elapsed);

        if (actor.rig.companion) {
          animateHumanLimbs(
            actor.rig.companion,
            actor.state,
            effExpr,
            actor.walkCycle + 0.8,
            actor.sipDuration,
            seatH,
            false,
            dt,
            elapsed,
            true
          );
          updateFaceExpression(actor.rig.companion.face, effExpr, dt, elapsed);
        }

        // 3. Selection / Hover Ground Ring
        const isSel = selectedActorIdRef.current === actor.actorId;
        const isHov = hoveredActorId === actor.actorId;
        const ringMat = actor.rig.selectionRing.material as THREE.MeshBasicMaterial;
        ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, isSel ? 0.92 : isHov ? 0.48 : 0.0, 12, dt);
        ringMat.color.setHex(isSel ? 0x8a57ea : 0xd9824b);
      }

      // Cleanup actors that walked out the door
      for (const removeId of toRemove) {
        const a = actors.get(removeId);
        if (a) {
          if (a.seatAnchor) occupiedSeatIds.delete(a.seatAnchor.seatId);
          scene.remove(a.rig.root);
          actors.delete(removeId);
          if (selectedActorIdRef.current === removeId) {
            const next = actors.values().next().value as RuntimeActor | undefined;
            setSelectedActorId(next ? next.actorId : null);
          }
        }
      }

      // 4. Smooth Exponential Camera Damping
      if (cameraGoalRef.current.active) {
        if (cameraGoalRef.current.followSelected) {
          const sel = selectedActorIdRef.current ? actors.get(selectedActorIdRef.current) : undefined;
          if (sel) {
            const p = sel.rig.root.position;
            const yaw = sel.rig.root.rotation.y;
            const headY = sel.state === 'seated_sipping' ? 1.18 : 1.42;
            // Position camera slightly in front-right of the character's face so expression fills frame clearly
            _vCamTarget.set(
              p.x + Math.sin(yaw) * 1.95 + Math.cos(yaw) * 0.55,
              headY + 0.25,
              p.z + Math.cos(yaw) * 1.95 - Math.sin(yaw) * 0.55
            );
            _vLookTarget.set(p.x, headY - 0.06, p.z);
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _vCamTarget.x, 5.5, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _vCamTarget.y, 5.5, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _vCamTarget.z, 5.5, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _vLookTarget.x, 6.5, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _vLookTarget.y, 6.5, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _vLookTarget.z, 6.5, dt);
          }
        } else {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, cameraGoalRef.current.pos.x, 6, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, cameraGoalRef.current.pos.y, 6, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, cameraGoalRef.current.pos.z, 6, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, cameraGoalRef.current.target.x, 6, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, cameraGoalRef.current.target.y, 6, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, cameraGoalRef.current.target.z, 6, dt);
          if (
            camera.position.distanceTo(cameraGoalRef.current.pos) < 0.04 &&
            controls.target.distanceTo(cameraGoalRef.current.target) < 0.04
          ) {
            cameraGoalRef.current.active = false;
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Refresh React HUD snapshot ~4 times/sec
      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.22) {
        uiSyncAccum = 0;
        publishInspectedSnapshot();
        setServiceHudTick((t) => (t + 1) % 10000);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    publishInspectedSnapshot();
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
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

      textures.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Re-trigger close-up follow when user clicks a character chip while in close-up
  const handleSelectActorFromDock = (actorId: string) => {
    setSelectedActorId(actorId);
    setExpressionOverride(null);
    if (actorId.startsWith('ticket_')) {
      props.onSelectTicket(actorId.replace('ticket_', ''));
    }
    if (activePreset === 'closeup') {
      cameraGoalRef.current.active = true;
      cameraGoalRef.current.followSelected = true;
    }
  };

  return (
    <div className="relative w-full h-[calc(100vh-104px)] min-h-[560px] rounded-2xl overflow-hidden border border-outline-variant/50 shadow-[0_8px_24px_rgba(44,24,16,0.12)] bg-[#f6ead8]">
      {/* Dedicated Isolated WebGL Mount Container */}
      <div ref={canvasMountRef} className="w-full h-full" />

      {/* Graceful WebGL Fallback State */}
      {webglError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#faf6f0] p-6 text-center gap-3">
          <span className="material-symbols-outlined text-5xl text-primary">view_in_ar</span>
          <h3 className="font-quicksand text-xl font-bold text-primary">Không Gian Quán 3D</h3>
          <p className="text-sm text-on-surface-variant max-w-md">{webglError}</p>
        </div>
      )}

      {/* Minimal Top-Left Viewport Title & Navigation Hint (Solid surface, NO backdrop-filter, NO pulsating dots) */}
      <div className="absolute top-4 left-4 z-10 pointer-events-auto bg-[#faf6f0]/95 border border-[#d5c3b9] rounded-xl px-4 py-2.5 shadow-[0_4px_14px_rgba(44,24,16,0.12)] max-w-[490px]">
        <div className="flex items-center justify-between gap-2 text-xs text-on-surface-variant">
          <div className="flex items-center gap-2">
            <span className="font-quicksand font-bold text-sm text-primary">Không Gian Quán 3D</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{activeActorSummaries.length} khách thường</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{Object.keys(getWorld().customers).length} khách dịch vụ</span>
          </div>
          <button
            onClick={() => {
              const w = getWorld();
              w.audioMuted = !w.audioMuted;
              if (audioRef.current) audioRef.current.muted = w.audioMuted;
              setAudioMuted(w.audioMuted);
            }}
            className="px-2 py-0.5 rounded-md border border-[#d5c3b9] bg-white text-[11px] font-semibold text-primary cursor-pointer whitespace-nowrap"
          >
            {audioMuted ? 'Âm thanh: Tắt (N)' : 'Âm thanh: Bật (N)'}
          </button>
        </div>
        <p className="text-[11px] text-on-surface-variant mt-0.5">
          Kéo chuột xoay góc nhìn · Cuộn thu phóng · Bấm khách để phục vụ, thanh toán POS &amp; pha chế vật lý
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion, NO backdrop-filter over WebGL) */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(960px,95%)] transition-transform duration-300 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
        }`}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-4 py-1 rounded-t-xl bg-[#faf6f0] border border-b-0 border-[#d5c3b9] text-[11px] font-semibold text-primary hover:bg-[#f1e7d9] transition-colors flex items-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[16px]">
              {dockCollapsed ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}
            </span>
            <span>{dockCollapsed ? 'Mở bảng điều khiển 3D (H)' : 'Thu gọn bảng điều khiển (H)'}</span>
          </button>
        </div>

        {/* Main Dock Panel */}
        <div className="bg-[#faf6f0]/97 border border-[#d5c3b9] rounded-2xl px-4 py-3 shadow-[0_12px_30px_rgba(44,24,16,0.2)] flex flex-col gap-2.5">
          {/* Row 1: Camera Presets + Quick Actor Switcher + Spawn */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#e2d9cb]">
            <div className="flex items-center gap-1 bg-[#f1e7d9] p-1 rounded-xl">
              {(['overview', 'counter', 'patio'] as const).map((presetKey) => {
                const p = CAMERA_PRESETS[presetKey];
                const active = activePreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    onClick={() => triggerCameraPreset(presetKey)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#6b4226] text-white shadow-2xs'
                        : 'text-[#51443d] hover:text-[#1f1b13]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">{p.icon}</span>
                    <span>{p.label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => triggerCameraPreset('closeup')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  activePreset === 'closeup'
                    ? 'bg-[#8a57ea] text-white shadow-2xs'
                    : 'text-[#51443d] hover:text-[#1f1b13]'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">face</span>
                <span>Cận cảnh biểu cảm</span>
              </button>
            </div>

            {/* Active Characters Quick Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full">
              {activeActorSummaries.map((item) => {
                const isSel = inspectedActor?.actorId === item.actorId;
                return (
                  <button
                    key={item.actorId}
                    onClick={() => handleSelectActorFromDock(item.actorId)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                      isSel
                        ? 'bg-[#8a57ea] text-white border-[#8a57ea]'
                        : 'bg-white text-[#51443d] border-[#d5c3b9] hover:bg-[#f7edde]'
                    }`}
                  >
                    {item.name}
                    {item.isQueuing ? ' · Đợi món' : ''}
                  </button>
                );
              })}
              <button
                onClick={props.onSpawnCustomer}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#39693b] text-white hover:bg-[#2f5831] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[14px]">person_add</span>
                <span>Thêm khách</span>
              </button>
            </div>
          </div>

          {/* Row 2: Selected Character Mood, Order & Actions */}
          {inspectedActor ? (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap text-xs">
                    <span className="font-quicksand text-base font-bold text-primary">
                      {inspectedActor.name}
                    </span>
                    <span className="text-on-surface-variant">{inspectedActor.roleLabel}</span>
                    <span aria-hidden="true" className="text-outline">
                      ·
                    </span>
                    <span
                      className="font-bold"
                      style={{ color: EXPRESSION_META[inspectedActor.activeExpression].colorHex }}
                    >
                      Biểu cảm: {EXPRESSION_META[inspectedActor.activeExpression].label}
                    </span>
                    {inspectedActor.patiencePct !== null && inspectedActor.remainingSeconds !== null && (
                      <>
                        <span aria-hidden="true" className="text-outline">
                          ·
                        </span>
                        <span
                          className={`font-bold tabular-nums ${
                            inspectedActor.patiencePct >= 50
                              ? 'text-secondary'
                              : inspectedActor.patiencePct >= 25
                              ? 'text-[#d9822b]'
                              : 'text-danger-red'
                          }`}
                        >
                          Kiên nhẫn {inspectedActor.patiencePct}% ({inspectedActor.remainingSeconds}s)
                        </span>
                      </>
                    )}
                    {inspectedActor.lastStars !== null && (
                      <>
                        <span aria-hidden="true" className="text-outline">
                          ·
                        </span>
                        <span className="font-bold text-[#c7871a] tabular-nums">
                          Đánh giá {inspectedActor.lastStars}★
                        </span>
                      </>
                    )}
                  </div>

                  <p className="text-xs text-on-surface-variant truncate">
                    <strong className="text-on-surface">{inspectedActor.drinkName}</strong> —{' '}
                    <span className="italic">{inspectedActor.quote}</span>
                  </p>
                </div>

                {/* Live Gameplay Action Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {inspectedActor.ticketId ? (
                    <>
                      <button
                        onClick={() => props.onServeQuick(inspectedActor.ticketId!)}
                        className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary/90 text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_3px_0_#215025] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[17px]">check_circle</span>
                        <span>Phục vụ ngay</span>
                      </button>
                      <button
                        onClick={() => props.onOpenBarista(inspectedActor.ticketId!)}
                        className="px-3.5 py-2 rounded-xl bg-[#D9824B] hover:bg-[#c5703a] text-white text-xs font-bold flex items-center gap-1.5 shadow-[0_3px_0_#8F4A21] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[17px]">coffee_maker</span>
                        <span>Pha thủ công</span>
                      </button>
                    </>
                  ) : (
                    <span className="text-xs font-medium text-on-surface-variant px-2">
                      {inspectedActor.behaviorState === 'seated_sipping'
                        ? 'Đang thưởng thức tại bàn'
                        : inspectedActor.behaviorState === 'reacting'
                        ? 'Đang phản hồi món vừa giao'
                        : 'Đang di chuyển trong quán'}
                    </span>
                  )}
                </div>
              </div>

              {/* Row 3: Distinct Expression Preview Switcher (Live Auto vs All 8 Distinct Expressions) */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1.5 border-t border-[#ece2d3]">
                <span className="text-[11px] font-semibold text-on-surface-variant whitespace-nowrap mr-1">
                  Xem thử biểu cảm 3D:
                </span>
                <button
                  onClick={() => setExpressionOverride(null)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    expressionOverride === null
                      ? 'bg-[#6b4226] text-white'
                      : 'bg-[#f1e7d9] text-[#51443d] hover:bg-[#e5d8c6]'
                  }`}
                >
                  Tự động ({EXPRESSION_META[inspectedActor.liveExpression].label})
                </button>
                {EXPRESSION_ORDER.map((expr) => {
                  const meta = EXPRESSION_META[expr];
                  const isActive = expressionOverride === expr;
                  return (
                    <button
                      key={expr}
                      onClick={() => setExpressionOverride(expr)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-[#8a57ea] text-white'
                          : 'bg-[#f1e7d9] text-[#51443d] hover:bg-[#e5d8c6]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-xs text-on-surface-variant text-center py-1">
              Bấm vào bất kỳ nhân vật 3D nào trong quán để xem tâm trạng, biểu cảm và đơn hàng.
            </div>
          )}

          {/* Row 4: Unified Physical Barista Stations, Dialogue, POS Payment & Prop Maintenance Strip */}
          {(() => {
            void serviceHudTick;
            const iWorld = getWorld();
            const serviceCustomers = Object.values(iWorld.customers);
            const activeSvcCust: ActiveCustomerAgent | null =
              (selectedServiceCustomerId && iWorld.customers[selectedServiceCustomerId]) ||
              serviceCustomers[0] ||
              null;
            const activeSvcOrder = activeSvcCust?.orderId ? iWorld.orders[activeSvcCust.orderId] : null;
            const heldItem = iWorld.player.heldItemId ? iWorld.items[iWorld.player.heldItemId] : null;
            const dirtySpill = Object.values(iWorld.spills).find((s) => !s.cleaned);
            const brokenStation = Object.values(iWorld.stations).find(
              (st) => st.state === 'Error' || st.state === 'MaintenanceRequired' || st.conditionPct < 25
            );
            const cbs = buildCallbacks();

            const runStation = (stationId: string) => {
              const res = operateBaristaStation(iWorld, stationId, cbs, activeSvcOrder?.orderId);
              setServiceNotice(res.reason);
              setServiceHudTick((t) => t + 1);
            };

            const payOrder = (method: PaymentMethod) => {
              if (!activeSvcOrder) return;
              const res = processOrderPayment(iWorld, activeSvcOrder.orderId, method, cbs);
              setServiceNotice(res.message);
              setServiceHudTick((t) => t + 1);
            };

            return (
              <div className="pt-2 border-t border-[#e2d9cb] flex flex-col gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-bold text-primary">Phục vụ Vật Lý 3D:</span>
                    {serviceCustomers.map((c) => (
                      <button
                        key={c.customerId}
                        onClick={() => setSelectedServiceCustomerId(c.customerId)}
                        className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                          activeSvcCust?.customerId === c.customerId
                            ? 'bg-[#8a57ea] text-white'
                            : 'bg-white border border-[#d5c3b9] text-[#51443d]'
                        }`}
                      >
                        {c.displayName} ({c.serviceState === 'SeatedSipping' ? 'Đang uống' : c.serviceState === 'WaitingDrink' ? 'Chờ món' : 'Quầy'})
                      </button>
                    ))}
                    <button
                      onClick={() => {
                        const created = spawnCustomerForService(iWorld, { simMinute: props.currentSimMinute ?? 465 });
                        if (created) {
                          setSelectedServiceCustomerId(created.customerId);
                          setServiceNotice(`${created.displayName} vừa bước vào quán gọi ${iWorld.orders[created.orderId!]?.drinkName}!`);
                        } else {
                          setServiceNotice('Hàng đợi tại quầy đã đủ 4 khách.');
                        }
                        setServiceHudTick((t) => t + 1);
                      }}
                      className="px-2 py-0.5 rounded bg-[#6b4226] text-white font-semibold cursor-pointer"
                    >
                      + Khách dịch vụ
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-[#51443d]">
                      Trên tay: <strong className="text-primary">{heldItem ? heldItem.label : 'Tay không'}</strong>
                    </span>
                    {heldItem && (
                      <button
                        onClick={() => {
                          const res = dropHeldItem(iWorld, 0, -1.2, 0, cbs);
                          setServiceNotice(res.reason);
                          setServiceHudTick((t) => t + 1);
                        }}
                        className="px-2 py-0.5 rounded border border-[#d5c3b9] bg-white font-semibold text-on-surface cursor-pointer"
                      >
                        Đặt xuống
                      </button>
                    )}
                    {dirtySpill && (
                      <button
                        onClick={() => {
                          const res = executeCandidateInteraction(
                            iWorld,
                            {
                              id: dirtySpill.spillId,
                              category: 'CleaningTool',
                              label: dirtySpill.label,
                              primaryAction: 'Clean',
                              actionLabel: 'Lau sạch sàn',
                              x: dirtySpill.x,
                              y: 0,
                              z: dirtySpill.z,
                              distance: 0.5,
                              priorityScore: 90,
                              canExecute: true,
                              blockedReason: null,
                              keyHint: 'E',
                            },
                            cbs
                          );
                          setServiceNotice(res.message);
                          setServiceHudTick((t) => t + 1);
                        }}
                        className="px-2 py-0.5 rounded bg-[#3b6ea5] text-white font-semibold cursor-pointer"
                      >
                        Lau vết cà phê
                      </button>
                    )}
                    {brokenStation && (
                      <button
                        onClick={() => {
                          brokenStation.conditionPct = 100;
                          brokenStation.state = 'Ready';
                          brokenStation.errorReason = null;
                          cbs.onPlayAudio?.('repair_wrench');
                          setServiceNotice(`Đã sửa chữa ${brokenStation.label} về 100%.`);
                          setServiceHudTick((t) => t + 1);
                        }}
                        className="px-2 py-0.5 rounded bg-[#c84b31] text-white font-semibold cursor-pointer"
                      >
                        Bảo trì {brokenStation.label}
                      </button>
                    )}
                  </div>
                </div>

                {activeSvcCust && activeSvcOrder && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f3eadc] rounded-xl px-2.5 py-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-primary">
                        #{activeSvcOrder.orderNumber} · {activeSvcCust.displayName} ({activeSvcCust.occupationLabel})
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#6b4226]">{activeSvcOrder.drinkName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums font-semibold">
                        {activeSvcOrder.priceVND.toLocaleString('vi-VN')}đ ({activeSvcOrder.paymentState === 'Paid' ? 'Đã trả' : 'Chưa thanh toán'})
                      </span>
                    </div>

                    <div className="flex items-center gap-1 flex-wrap">
                      {activeSvcOrder.dialogueStage === 'none' && (
                        <>
                          <button
                            onClick={() => {
                              const r = respondToCustomerDialogue(iWorld, activeSvcCust.customerId, 'friendly', cbs);
                              setServiceNotice(r.message);
                              setServiceHudTick((t) => t + 1);
                            }}
                            className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer"
                          >
                            Chào thân thiện
                          </button>
                          <button
                            onClick={() => {
                              const r = respondToCustomerDialogue(iWorld, activeSvcCust.customerId, 'upsell', cbs);
                              setServiceNotice(r.message);
                              setServiceHudTick((t) => t + 1);
                            }}
                            className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer"
                          >
                            Gợi ý vị chuẩn
                          </button>
                        </>
                      )}

                      {activeSvcOrder.paymentState !== 'Paid' && (
                        <>
                          <button onClick={() => payOrder('Cash')} className="px-2 py-0.5 rounded bg-[#39693b] text-white font-bold cursor-pointer">Thu Tiền mặt</button>
                          <button onClick={() => payOrder('Card')} className="px-2 py-0.5 rounded bg-[#39693b] text-white font-bold cursor-pointer">Quẹt thẻ</button>
                          <button onClick={() => payOrder('QR')} className="px-2 py-0.5 rounded bg-[#39693b] text-white font-bold cursor-pointer">VietQR</button>
                        </>
                      )}

                      {activeSvcOrder.paymentState === 'Paid' && activeSvcOrder.orderState !== 'Served' && activeSvcOrder.orderState !== 'Completed' && (
                        <>
                          <button onClick={() => runStation('stn_cup_stack')} className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer">1. Lấy ly</button>
                          <button onClick={() => runStation('stn_grinder')} className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer">2. Xay hạt</button>
                          <button onClick={() => runStation('stn_espresso')} className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer">3. Chiết xuất</button>
                          <button onClick={() => runStation('stn_milk_steamer')} className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer">4. Đánh sữa</button>
                          <button onClick={() => runStation('stn_syrup_rack')} className="px-2 py-0.5 rounded bg-white border border-[#d5c3b9] font-semibold cursor-pointer">5. Hoàn tất</button>
                          <button
                            onClick={() => {
                              const res = handoverDrinkToCustomer(iWorld, activeSvcCust.customerId, cbs);
                              setServiceNotice(res.reason);
                              setServiceHudTick((t) => t + 1);
                            }}
                            className="px-2.5 py-0.5 rounded bg-[#8a57ea] text-white font-bold cursor-pointer"
                          >
                            Giao món
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {serviceNotice && (
                  <p className="text-[11px] font-medium text-[#51443d] truncate">
                    {serviceNotice}
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default Cafe3DScene;
