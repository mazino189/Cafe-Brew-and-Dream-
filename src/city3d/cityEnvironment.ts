import * as THREE from 'three';
import { buildCafeEnvironment, CafeEnvironmentHandle } from '../cafe3d/cafeEnvironment';
import { CafeTextureSet } from '../cafe3d/textures';
import { CITY_BUILDINGS, CITY_DISTRICTS, CROSSWALK_ZONES } from '../city/cityWorldData';
import { BuildingDef, DayPhase, DistrictId, WeatherType } from '../city/types';
import { ShiftType } from '../core/engines';
import { BakeryInteriorHandle, buildBakeryInterior } from './bakeryInterior';
import { CityTextureSet } from './cityTextures';

export interface CityEnvironmentHandle {
  root: THREE.Group;
  cafeEnv: CafeEnvironmentHandle;
  bakeryInterior: BakeryInteriorHandle;
  districtChunks: Map<DistrictId, THREE.Group>;
  loadedDistrictIds: Set<DistrictId>;
  buildingSelectionRings: Map<string, THREE.Mesh>;
  fountainWater: THREE.Mesh;
  eventPropsGroup: THREE.Group;
  rainMesh: THREE.InstancedMesh;
  setActiveInterior: (interiorId: string | null) => void;
  updateStreaming: (
    focusX: number,
    focusZ: number,
    playerX: number,
    playerZ: number,
    cameraHeight: number
  ) => DistrictId[];
  applyAtmosphere: (
    dayPhase: DayPhase,
    weather: WeatherType,
    rainIntensity01: number,
    scene: THREE.Scene
  ) => void;
  updateDynamicProps: (
    elapsed: number,
    dt: number,
    rainIntensity01: number,
    activeEventId: string | null,
    camTarget: THREE.Vector3
  ) => void;
}

export function buildCityEnvironment(
  scene: THREE.Scene,
  cafeTextures: CafeTextureSet,
  cityTextures: CityTextureSet,
  enableShadows: boolean
): CityEnvironmentHandle {
  const root = new THREE.Group();
  root.name = 'BrewAndDreamTown';

  // District Chunk Groups for Proximity Streaming (D01 always resident)
  const districtChunks = new Map<DistrictId, THREE.Group>();
  const loadedDistrictIds = new Set<DistrictId>([
    'dist_01_coffee',
    'dist_02_residential',
    'dist_03_commercial',
    'dist_04_park',
    'dist_05_service',
    'dist_06_expansion',
  ]);
  for (const dist of CITY_DISTRICTS) {
    const cg = new THREE.Group();
    cg.name = `DistrictChunk_${dist.id}`;
    districtChunks.set(dist.id, cg);
    root.add(cg);
  }
  const chunkOf = (id: DistrictId): THREE.Group => districtChunks.get(id) ?? root;

  // 1. Preserve Brew & Dream Coffee Shop at origin (0,0,0) inside D01 (always resident)
  const cafeEnv = buildCafeEnvironment(scene, cafeTextures, enableShadows);
  // Hide only the legacy circular alley ground if we render full city ground beneath
  const legacyCircle = cafeEnv.root.children.find(
    (c) => (c as THREE.Mesh).geometry?.type === 'CircleGeometry'
  );
  if (legacyCircle) legacyCircle.visible = false;
  chunkOf('dist_01_coffee').add(cafeEnv.root);

  // Indoor Layer-1 proxies for Brew & Dream Counter & Espresso Machine
  const brewPosProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.4, 1.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  brewPosProxy.position.set(0.5, 0.7, -1.9);
  brewPosProxy.layers.set(1);
  brewPosProxy.userData = { pickType: 'interactable', interactableId: 'int_brew_pos' };
  chunkOf('dist_01_coffee').add(brewPosProxy);

  const brewEspProxy = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.4, 1.2),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  brewEspProxy.position.set(-1.6, 0.7, -1.9);
  brewEspProxy.layers.set(1);
  brewEspProxy.userData = { pickType: 'interactable', interactableId: 'int_brew_espresso' };
  chunkOf('dist_01_coffee').add(brewEspProxy);

  // Walkable Bakery Interior Chunk (bld_bakery at [-10.0, 0, -1.2])
  const bakeryInterior = buildBakeryInterior(cafeTextures, enableShadows);
  chunkOf('dist_01_coffee').add(bakeryInterior.interiorGroup);
  let bakeryExteriorGroup: THREE.Group | null = null;

  // ---- Shared Materials ----
  const matTerrain = new THREE.MeshStandardMaterial({
    color: 0xc8d2b0,
    roughness: 0.94,
    metalness: 0.0,
  });
  const matAsphalt = new THREE.MeshStandardMaterial({
    map: cityTextures.asphaltRoad,
    roughness: 0.88,
    metalness: 0.03,
  });
  const matSidewalk = new THREE.MeshStandardMaterial({
    map: cafeTextures.sidewalkBrick,
    roughness: 0.85,
    metalness: 0.02,
  });
  const matLaneWhite = new THREE.MeshStandardMaterial({
    color: 0xf6f0e4,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const matParkGrass = new THREE.MeshStandardMaterial({
    map: cityTextures.parkGrass,
    roughness: 0.86,
    metalness: 0.0,
  });
  const matWindowNight = new THREE.MeshStandardMaterial({
    map: cityTextures.windowFacadeLit,
    emissive: 0xffc66d,
    emissiveIntensity: 0.0,
    roughness: 0.3,
    metalness: 0.2,
  });
  const matLampBulb = new THREE.MeshStandardMaterial({
    color: 0xffe49d,
    emissive: 0xffae42,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });
  const matDarkMetal = new THREE.MeshStandardMaterial({
    color: 0x2f2d2c,
    roughness: 0.45,
    metalness: 0.72,
  });
  const matWood = new THREE.MeshStandardMaterial({
    map: cafeTextures.woodGrain,
    roughness: 0.65,
    metalness: 0.05,
  });
  const matWater = new THREE.MeshStandardMaterial({
    color: 0x5ca4b8,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  // 2. Vast Base Ground & District Terrain Blocks (prevents floating island void)
  const baseGround = new THREE.Mesh(new THREE.PlaneGeometry(240, 220), matTerrain);
  baseGround.rotation.x = -Math.PI / 2;
  baseGround.position.set(0, -0.09, 4);
  baseGround.receiveShadow = enableShadows;
  root.add(baseGround);

  // Sidewalk Plazas for Districts
  const makeSlab = (x: number, z: number, w: number, d: number, y = -0.025, mat = matSidewalk) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), mat);
    m.position.set(x, y, z);
    m.receiveShadow = enableShadows;
    root.add(m);
    return m;
  };

  // North blocks (Res + Coffee) & South blocks (Services + Commercial)
  makeSlab(6.5, -1.5, 42, 18.2); // D01 Coffee block
  makeSlab(-41.0, -7.5, 30, 31.5); // D02 Residential block
  makeSlab(11.5, 25.0, 52, 18.4); // D03 Commercial block
  makeSlab(-41.0, 27.5, 30, 23.4); // D05 Service block
  makeSlab(43.0, -5.0, 28, 25.2, -0.02, matParkGrass); // D04 Park Lawn

  // 3. Road Network (East-West Central Ave, North-South Main Blvd, Secondary Lanes)
  const addRoad = (x: number, z: number, w: number, d: number) => {
    const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), matAsphalt);
    road.position.set(x, -0.045, z);
    road.receiveShadow = enableShadows;
    root.add(road);
  };
  addRoad(0, 11.6, 116, 8.0); // Central East-West Avenue (Z: 7.6..15.6)
  addRoad(-20.0, 8, 8.0, 72); // Main North-South Boulevard (X: -24..-16)
  addRoad(-12.0, -11.8, 16, 4.4); // North Residential connector
  addRoad(-39.0, 29.2, 29, 3.6); // Service rear lane

  // Center Dashed Lane Markings
  for (let x = -54; x <= 52; x += 4.5) {
    if (x > -25 && x < -15) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.18), matLaneWhite);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, -0.02, 11.6);
    root.add(dash);
  }
  for (let z = -24; z <= 39; z += 4.5) {
    if (z > 7 && z < 16.2) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.2), matLaneWhite);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(-20.0, -0.02, z);
    root.add(dash);
  }

  // Zebra Crosswalks at Pedestrian Intersections
  for (const cw of CROSSWALK_ZONES) {
    const isHorizontalRoad = cw.halfW < cw.halfD;
    if (isHorizontalRoad) {
      for (let s = -2.8; s <= 2.8; s += 0.85) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.42), matLaneWhite);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(cw.x, -0.018, cw.z + s);
        root.add(stripe);
      }
    } else {
      for (let s = -2.2; s <= 2.2; s += 0.85) {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.4), matLaneWhite);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(cw.x + s, -0.018, cw.z);
        root.add(stripe);
      }
    }
  }

  // Parking Bays + Static Scooter Props
  const addParkedScooter = (x: number, z: number, rotY: number, colorHex: number) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.5, 1.2),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35 })
    );
    body.position.y = 0.48;
    g.add(body);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.55), matDarkMetal);
    seat.position.set(0, 0.78, -0.1);
    g.add(seat);
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    root.add(g);
  };
  addParkedScooter(6.8, 5.2, 0.2, 0xc84b31);
  addParkedScooter(7.9, 5.2, -0.1, 0x3b6ea5);
  addParkedScooter(-35.5, 4.4, 0, 0x6f8564);
  addParkedScooter(-45.5, 4.4, 0.15, 0xd9824b);

  // 4. Build All Interactive District Buildings (excluding Brew & Dream which is already detailed)
  const buildingSelectionRings = new Map<string, THREE.Mesh>();
  const registerProxyAndRing = (def: BuildingDef, group: THREE.Group) => {
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(def.size[0], Math.max(2.5, def.size[1]), def.size[2]),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    proxy.position.set(def.center[0], Math.max(1.25, def.size[1] / 2), def.center[1]);
    proxy.layers.set(1);
    proxy.userData = { pickType: 'building', buildingId: def.buildingId };
    root.add(proxy);

    // Subtle ground highlight ring near entrance
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.12, 24),
      new THREE.MeshBasicMaterial({
        color: 0x8a57ea,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(def.entrancePos[0], 0.03, def.entrancePos[1]);
    root.add(ring);
    buildingSelectionRings.set(def.buildingId, ring);
    void group;
  };

  for (const b of CITY_BUILDINGS) {
    if (b.buildingId === 'bld_brew_dream') {
      registerProxyAndRing(b, cafeEnv.root);
      continue;
    }

    if (b.subCategory === 'park' || b.subCategory === 'expansion_lot') {
      registerProxyAndRing(b, chunkOf(b.districtId));
      continue;
    }

    const bg = new THREE.Group();
    if (b.buildingId === 'bld_bakery') {
      bakeryExteriorGroup = bg;
    }
    const [w, h, d] = b.size;
    bg.position.set(b.center[0], 0, b.center[1]);
    // Orient Commercial Street South buildings toward the avenue (-Z)
    if (b.districtId === 'dist_03_commercial' || b.buildingId === 'bld_city_hall' || b.buildingId === 'bld_clinic') {
      bg.rotation.y = Math.PI;
    }

    // Plinth
    const plinth = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.24, d + 0.3),
      new THREE.MeshStandardMaterial({ color: 0xb9aa96, roughness: 0.85 })
    );
    plinth.position.y = 0.12;
    plinth.receiveShadow = enableShadows;
    bg.add(plinth);

    // Main Facade Body
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h - 0.6, d),
      new THREE.MeshStandardMaterial({ color: b.facadeHex, roughness: 0.78 })
    );
    body.position.y = (h - 0.6) / 2 + 0.24;
    body.castShadow = enableShadows;
    body.receiveShadow = enableShadows;
    bg.add(body);

    // Roof (pitched or parapet crown)
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.45, 0.55, d + 0.45),
      new THREE.MeshStandardMaterial({ color: b.roofHex, roughness: 0.65 })
    );
    roof.position.y = h - 0.1;
    roof.castShadow = enableShadows;
    bg.add(roof);

    // Upper cap for civic / house pitch
    if (b.subCategory === 'house' || b.subCategory === 'city_hall' || b.subCategory === 'bakery') {
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(Math.min(w, d) * 0.52, 1.35, 4),
        new THREE.MeshStandardMaterial({ color: b.roofHex, roughness: 0.68 })
      );
      cap.position.y = h + 0.8;
      cap.rotation.y = Math.PI / 4;
      bg.add(cap);
    }

    // Front Door
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 2.2, 0.16),
      matWood
    );
    door.position.set(0, 1.28, d / 2 + 0.04);
    bg.add(door);

    // Windows (front facade + sides)
    const floors = h > 6.2 ? 2 : 1;
    for (let fl = 0; fl < floors; fl++) {
      const wy = 2.0 + fl * 2.6;
      [-w * 0.28, w * 0.28].forEach((wx) => {
        if (fl === 0 && Math.abs(wx) < 1.0) return;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), matWindowNight);
        win.position.set(wx, wy, d / 2 + 0.05);
        bg.add(win);
      });
    }
    if (floors === 2) {
      const centerTopWin = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), matWindowNight);
      centerTopWin.position.set(0, 4.6, d / 2 + 0.05);
      bg.add(centerTopWin);
    }

    // Awning
    if (b.awningHex !== undefined) {
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.78, 0.18, 1.35),
        new THREE.MeshStandardMaterial({ color: b.awningHex, roughness: 0.55 })
      );
      awning.position.set(0, 2.65, d / 2 + 0.65);
      awning.rotation.x = 0.25;
      awning.castShadow = enableShadows;
      bg.add(awning);
    }

    // Signboard with Vietnamese Name
    const signBg = `#${new THREE.Color(b.awningHex ?? b.roofHex).getHexString()}`;
    const signTex = cityTextures.makeSignTexture(
      b.name.toUpperCase(),
      b.type === 'Commercial' ? 'Mở cửa phục vụ' : b.type === 'PublicService' ? 'Dịch vụ công' : 'Khu dân cư',
      signBg
    );
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w * 0.84, 4.6), 0.95, 0.14),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
    );
    sign.position.set(0, 3.35, d / 2 + 0.08);
    bg.add(sign);

    // Residential Mailboxes & Gardens
    if (b.type === 'Residential') {
      const mailboxPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), matDarkMetal);
      mailboxPost.position.set(w * 0.42, 0.48, d / 2 + 1.1);
      bg.add(mailboxPost);
      const mailbox = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.24, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xc84b31, roughness: 0.45 })
      );
      mailbox.position.set(w * 0.42, 0.96, d / 2 + 1.1);
      bg.add(mailbox);
    }

    // Florist outdoor flower crates
    if (b.subCategory === 'florist') {
      [-1.4, 1.4].forEach((fx) => {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.7), matWood);
        stand.position.set(fx, 0.28, d / 2 + 0.7);
        bg.add(stand);
        const blooms = new THREE.Mesh(
          new THREE.SphereGeometry(0.35, 10, 8),
          new THREE.MeshStandardMaterial({ color: fx < 0 ? 0xf3a6b8 : 0xf4c44e, roughness: 0.7 })
        );
        blooms.position.set(fx, 0.72, d / 2 + 0.7);
        bg.add(blooms);
      });
    }

    // Clinic Red Cross emblem
    if (b.subCategory === 'clinic') {
      const crossMat = new THREE.MeshStandardMaterial({ color: 0xc84b31, roughness: 0.4 });
      const hBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.32, 0.12), crossMat);
      hBar.position.set(0, 4.45, d / 2 + 0.08);
      const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.1, 0.12), crossMat);
      vBar.position.set(0, 4.45, d / 2 + 0.08);
      bg.add(hBar, vBar);
    }

    chunkOf(b.districtId).add(bg);
    registerProxyAndRing(b, bg);
  }

  // 5. District 04 Public Park Detailed Features (Fountain, Pond, Playground, Flower Beds, Benches)
  const parkGroup = new THREE.Group();
  // Fountain at (42, 0, -1.5)
  const fountainBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.8, 0.55, 24),
    new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.6 })
  );
  fountainBasin.position.set(42, 0.28, -1.5);
  parkGroup.add(fountainBasin);

  const fountainWater = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.45, 20), matWater);
  fountainWater.position.set(42, 0.42, -1.5);
  parkGroup.add(fountainWater);

  const fountainSpire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.5, 1.65, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9cbb6, roughness: 0.55 })
  );
  fountainSpire.position.set(42, 1.0, -1.5);
  parkGroup.add(fountainSpire);

  // Small Pond at (47.5, 0, -11.5)
  const pond = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.08, 28), matWater);
  pond.position.set(47.5, 0.02, -11.5);
  parkGroup.add(pond);

  // Playground Slide & Swings at (36.5, 0, -9.8)
  const swingFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.14, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xd9824b, roughness: 0.45 })
  );
  swingFrame.position.set(36.5, 2.2, -9.8);
  parkGroup.add(swingFrame);
  [-1.3, 1.3].forEach((sx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), matDarkMetal);
    leg.position.set(36.5 + sx, 1.1, -9.8);
    parkGroup.add(leg);
  });

  // Flower Beds & Park Benches
  const addParkBench = (x: number, z: number, rotY: number) => {
    const b = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.55), matWood);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.1), matWood);
    back.position.set(0, 0.72, -0.22);
    b.add(seat, back);
    b.position.set(x, 0, z);
    b.rotation.y = rotY;
    parkGroup.add(b);
  };
  addParkBench(38.0, -1.5, Math.PI / 2);
  addParkBench(46.0, -1.5, -Math.PI / 2);
  addParkBench(42.0, 2.5, Math.PI);
  addParkBench(42.5, -10.5, 0.3);

  const flowerPalette = [0xe86f86, 0xf2b84b, 0x8a57ea, 0xef8354];
  for (let i = 0; i < 8; i++) {
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.25, 1.1),
      new THREE.MeshStandardMaterial({ color: flowerPalette[i % flowerPalette.length], roughness: 0.7 })
    );
    bed.position.set(33.5 + (i % 4) * 5.2, 0.12, i < 4 ? 4.2 : -15.5);
    parkGroup.add(bed);
  }
  chunkOf('dist_04_park').add(parkGroup);

  // 6. District 06 City Expansion Zone (Landscaped Parcel + Wooden Barrier + Future Sign)
  const expGroup = new THREE.Group();
  const expGround = new THREE.Mesh(
    new THREE.BoxGeometry(66, 0.08, 16),
    new THREE.MeshStandardMaterial({ color: 0xd4c9b2, roughness: 0.92 })
  );
  expGround.position.set(12, -0.02, -34);
  expGroup.add(expGround);

  const expSignTex = cityTextures.makeSignTexture(
    'KHU DỰ TRỮ MỞ RỘNG',
    'Trường học · Siêu thị · Bến nước · Giải trí',
    '#6b4226'
  );
  const expSign = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 2.2, 0.22),
    new THREE.MeshStandardMaterial({ map: expSignTex, roughness: 0.5 })
  );
  expSign.position.set(0, 1.8, -26.5);
  expGroup.add(expSign);
  [-3.0, 3.0].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8), matWood);
    post.position.set(px, 1.1, -26.5);
    expGroup.add(post);
  });
  for (let fx = -20; fx <= 44; fx += 4) {
    const fenceRail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 0.14), matWood);
    fenceRail.position.set(fx, 0.65, -25.8);
    expGroup.add(fenceRail);
  }
  chunkOf('dist_06_expansion').add(expGroup);

  // 7. Instanced Street & Park Trees (Zero individual draw-call bloat!)
  const treePositions: [number, number, number][] = [
    [-14.2, 4.8, 1.0],
    [13.4, 4.8, 0.92],
    [27.2, 4.8, 1.05],
    [-28.0, 4.8, 1.08],
    [-38.0, 4.8, 0.95],
    [-48.0, 4.8, 1.02],
    [-28.0, -10.5, 1.0],
    [-40.0, -10.5, 1.12],
    [32.5, 2.0, 1.15],
    [34.0, -4.5, 1.22],
    [51.0, -3.5, 1.18],
    [52.5, -14.0, 1.25],
    [33.5, -15.0, 1.1],
    [40.5, -16.5, 1.05],
    [-5.8, 17.5, 0.92],
    [11.4, 17.5, 0.95],
    [27.2, 17.5, 1.0],
    [-29.5, 17.5, 1.05],
    [-40.5, 17.5, 0.98],
  ];

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.24, 1.8, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b442b, roughness: 0.85 }),
    treePositions.length
  );
  const canopyInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.25, 1),
    new THREE.MeshStandardMaterial({ color: 0x4c8249, roughness: 0.72 }),
    treePositions.length
  );
  trunkInst.castShadow = enableShadows;
  canopyInst.castShadow = enableShadows;

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  treePositions.forEach(([tx, tz, sc], idx) => {
    dummy.position.set(tx, 0.9 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tx, 2.4 * sc, tz);
    dummy.scale.set(sc * 1.08, sc * 0.96, sc * 1.08);
    dummy.updateMatrix();
    canopyInst.setMatrixAt(idx, dummy.matrix);

    tintColor.setHSL(0.28 + (idx % 3) * 0.02, 0.36, 0.38 + (idx % 4) * 0.04);
    canopyInst.setColorAt(idx, tintColor);
  });
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  root.add(trunkInst, canopyInst);

  // 8. Streetlamps along Central Avenue & Main Blvd
  const lampPositions: [number, number][] = [
    [-36, 6.8],
    [-25.5, 6.8],
    [-14.5, 6.8],
    [-4.5, 6.8],
    [6.5, 6.8],
    [19.5, 6.8],
    [32.0, 6.8],
    [-36, 16.5],
    [-25.5, 16.5],
    [-14.5, 16.5],
    [2.5, 16.5],
    [19.5, 16.5],
    [34.0, 16.5],
  ];
  lampPositions.forEach(([lx, lz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.6, 8), matDarkMetal);
    pole.position.set(lx, 1.8, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), matLampBulb);
    bulb.position.set(lx, 3.65, lz);
    root.add(pole, bulb);
  });

  // 9. Dynamic City Event Props (Market Stalls, Festive Pennants)
  const eventPropsGroup = new THREE.Group();
  eventPropsGroup.visible = false;
  [-6.5, 6.5, 13.5].forEach((mx, i) => {
    const stall = new THREE.Group();
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.85, 1.0), matWood);
    table.position.y = 0.42;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.14, 1.3),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xd9824b : 0x8a57ea,
        roughness: 0.55,
      })
    );
    canopy.position.y = 2.05;
    stall.add(table, canopy);
    stall.position.set(mx, 0, 5.1);
    eventPropsGroup.add(stall);
  });
  root.add(eventPropsGroup);

  // 10. Instanced Rain Particle System
  const RAIN_COUNT = 320;
  const rainGeo = new THREE.BoxGeometry(0.03, 0.72, 0.03);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xcadff5,
    transparent: true,
    opacity: 0.55,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
  rainMesh.frustumCulled = false;
  rainMesh.visible = false;
  const rainOffsets = new Float32Array(RAIN_COUNT * 3);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainOffsets[i * 3] = ((i * 37) % 100) / 100 * 52 - 26;
    rainOffsets[i * 3 + 1] = ((i * 71) % 100) / 100 * 18;
    rainOffsets[i * 3 + 2] = ((i * 53) % 100) / 100 * 52 - 26;
  }
  root.add(rainMesh);

  scene.add(root);

  // ---- Shift + Weather Atmosphere Controller ----
  const applyAtmosphere = (
    dayPhase: DayPhase,
    weather: WeatherType,
    rainIntensity01: number,
    targetScene: THREE.Scene
  ) => {
    const shiftMap: Record<DayPhase, ShiftType> = {
      Morning: ShiftType.Morning,
      NoonRush: ShiftType.NoonRush,
      Afternoon: ShiftType.Afternoon,
      Evening: ShiftType.AfternoonEvening,
      Night: ShiftType.AfternoonEvening,
    };
    cafeEnv.applyShiftLighting(shiftMap[dayPhase], targetScene);

    let bgHex = 0xf5e5cb;
    let windowGlow = 0.05;
    let lampGlow = 0.15;

    if (dayPhase === 'Morning') {
      bgHex = 0xf6ead6;
      windowGlow = 0.05;
      lampGlow = 0.15;
    } else if (dayPhase === 'NoonRush') {
      bgHex = 0xe8eff5;
      windowGlow = 0.05;
      lampGlow = 0.1;
    } else if (dayPhase === 'Afternoon') {
      bgHex = 0xf2d3a8;
      windowGlow = 0.25;
      lampGlow = 0.45;
    } else if (dayPhase === 'Evening') {
      bgHex = 0x5c4f6b;
      windowGlow = 0.95;
      lampGlow = 1.45;
    } else {
      bgHex = 0x262942;
      windowGlow = 1.25;
      lampGlow = 1.8;
    }

    if (weather === 'Cloudy') {
      const c = new THREE.Color(bgHex).lerp(new THREE.Color(0xcbd3da), 0.32);
      bgHex = c.getHex();
    } else if (weather === 'Rainy') {
      const c = new THREE.Color(bgHex).lerp(new THREE.Color(0x7c8e9e), 0.52);
      bgHex = c.getHex();
      lampGlow = Math.max(lampGlow, 1.1);
      windowGlow = Math.max(windowGlow, 0.7);
    }

    targetScene.background = new THREE.Color(bgHex);
    targetScene.fog = new THREE.FogExp2(bgHex, weather === 'Rainy' ? 0.012 : 0.0068);
    matWindowNight.emissiveIntensity = windowGlow;
    matLampBulb.emissiveIntensity = lampGlow;
    rainMesh.visible = rainIntensity01 > 0.05;
    rainMat.opacity = 0.5 * rainIntensity01;
  };

  const setActiveInterior = (interiorId: string | null) => {
    const inBakery = interiorId === 'bld_bakery';
    if (bakeryExteriorGroup) {
      bakeryExteriorGroup.visible = !inBakery;
    }
    bakeryInterior.interiorGroup.visible = inBakery;
  };

  const updateStreaming = (
    focusX: number,
    focusZ: number,
    playerX: number,
    playerZ: number,
    cameraHeight: number
  ): DistrictId[] => {
    const isHighOverview = cameraHeight > 22;
    const loadR = isHighOverview ? 120 : 54;
    const unloadR = isHighOverview ? 140 : 68;

    for (const dist of CITY_DISTRICTS) {
      const chunk = districtChunks.get(dist.id);
      if (!chunk) continue;

      if (dist.id === 'dist_01_coffee') {
        chunk.visible = true;
        loadedDistrictIds.add(dist.id);
        continue;
      }

      const cx = (dist.bounds.minX + dist.bounds.maxX) / 2;
      const cz = (dist.bounds.minZ + dist.bounds.maxZ) / 2;
      const playerInside =
        playerX >= dist.bounds.minX - 6 &&
        playerX <= dist.bounds.maxX + 6 &&
        playerZ >= dist.bounds.minZ - 6 &&
        playerZ <= dist.bounds.maxZ + 6;

      const dFocus = Math.hypot(cx - focusX, cz - focusZ);
      const isLoaded = loadedDistrictIds.has(dist.id);

      if (playerInside || dFocus <= loadR) {
        chunk.visible = true;
        loadedDistrictIds.add(dist.id);
      } else if (isLoaded && dFocus > unloadR) {
        chunk.visible = false;
        loadedDistrictIds.delete(dist.id);
      }
    }
    return Array.from(loadedDistrictIds);
  };

  const _rainDummy = new THREE.Object3D();
  const updateDynamicProps = (
    elapsed: number,
    dt: number,
    rainIntensity01: number,
    activeEventId: string | null,
    camTarget: THREE.Vector3
  ) => {
    cafeEnv.updateAmbient(elapsed);
    if (bakeryInterior.interiorGroup.visible) {
      bakeryInterior.update(elapsed, dt);
    }
    fountainWater.position.y = 0.42 + Math.sin(elapsed * 3.5) * 0.04;
    eventPropsGroup.visible = activeEventId !== null;

    if (rainIntensity01 > 0.05) {
      rainMesh.visible = true;
      for (let i = 0; i < RAIN_COUNT; i++) {
        rainOffsets[i * 3 + 1] -= dt * 19.0;
        if (rainOffsets[i * 3 + 1] < 0) {
          rainOffsets[i * 3 + 1] = 18.0;
        }
        _rainDummy.position.set(
          camTarget.x + rainOffsets[i * 3],
          rainOffsets[i * 3 + 1],
          camTarget.z + rainOffsets[i * 3 + 2]
        );
        _rainDummy.rotation.set(0, 0, 0.12);
        _rainDummy.updateMatrix();
        rainMesh.setMatrixAt(i, _rainDummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    } else {
      rainMesh.visible = false;
    }
  };

  return {
    root,
    cafeEnv,
    bakeryInterior,
    districtChunks,
    loadedDistrictIds,
    buildingSelectionRings,
    fountainWater,
    eventPropsGroup,
    rainMesh,
    setActiveInterior,
    updateStreaming,
    applyAtmosphere,
    updateDynamicProps,
  };
}
