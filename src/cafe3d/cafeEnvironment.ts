import * as THREE from 'three';
import { ShiftType } from '../core/engines';
import { CafeTextureSet } from './textures';

export interface SeatAnchor {
  seatId: string;
  zone: 'indoor' | 'patio';
  position: THREE.Vector3;
  facingY: number;
  tableTopPos: THREE.Vector3;
  seatHeight: number;
  companionSeatPos?: THREE.Vector3;
  companionFacingY?: number;
}

export interface CafeEnvironmentHandle {
  root: THREE.Group;
  doorEntry: THREE.Vector3;
  doorExit: THREE.Vector3;
  queueSlots: { pos: THREE.Vector3; facingY: number }[];
  seatAnchors: SeatAnchor[];
  baristaLookPoint: THREE.Vector3;
  upgradeProps: {
    espressoPro: THREE.Group;
    copperPhin: THREE.Group;
    acousticCorner: THREE.Group;
    uvSterilizer: THREE.Group;
    wifiMesh: THREE.Group;
  };
  applyShiftLighting: (shift: ShiftType, scene: THREE.Scene) => void;
  updateAmbient: (elapsed: number) => void;
}

export function buildCafeEnvironment(
  scene: THREE.Scene,
  textures: CafeTextureSet,
  enableShadows: boolean
): CafeEnvironmentHandle {
  const root = new THREE.Group();
  root.name = 'VietnameseCafeEnvironment';

  // ---- Shared PBR materials with calibrated roughness/metalness ----
  const matFloor = new THREE.MeshStandardMaterial({
    map: textures.floorTile,
    roughness: 0.58,
    metalness: 0.04,
  });
  const matSidewalk = new THREE.MeshStandardMaterial({
    map: textures.sidewalkBrick,
    roughness: 0.88,
    metalness: 0.02,
  });
  const matAlley = new THREE.MeshStandardMaterial({
    color: 0xd8cab6,
    roughness: 0.94,
    metalness: 0.0,
  });
  const matWall = new THREE.MeshStandardMaterial({
    map: textures.plasterWall,
    roughness: 0.86,
    metalness: 0.0,
  });
  const matWood = new THREE.MeshStandardMaterial({
    map: textures.woodGrain,
    roughness: 0.62,
    metalness: 0.05,
  });
  const matDarkWood = new THREE.MeshStandardMaterial({
    map: textures.darkWood,
    roughness: 0.48,
    metalness: 0.08,
  });
  const matBrass = new THREE.MeshStandardMaterial({
    color: 0xd9a84e,
    roughness: 0.22,
    metalness: 0.85,
  });
  const matChrome = new THREE.MeshStandardMaterial({
    color: 0xd8dee4,
    roughness: 0.16,
    metalness: 0.92,
  });
  const matCeramic = new THREE.MeshStandardMaterial({
    color: 0xfaf6f0,
    roughness: 0.25,
    metalness: 0.05,
  });
  const matTerracotta = new THREE.MeshStandardMaterial({
    color: 0xc97343,
    roughness: 0.78,
    metalness: 0.02,
  });
  const matFoliage = new THREE.MeshStandardMaterial({
    color: 0x457b46,
    roughness: 0.65,
    metalness: 0.02,
  });
  const matFoliageDark = new THREE.MeshStandardMaterial({
    color: 0x336034,
    roughness: 0.7,
    metalness: 0.02,
  });
  const matLanternGlow = new THREE.MeshStandardMaterial({
    color: 0xffd57e,
    emissive: 0xffa73b,
    emissiveIntensity: 0.7,
    roughness: 0.4,
    metalness: 0.05,
  });

  // 1. Extended Ground Plane (natural alleyway surround so diorama never floats in void)
  const outerGround = new THREE.Mesh(new THREE.CircleGeometry(28, 36), matAlley);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.04;
  outerGround.receiveShadow = enableShadows;
  root.add(outerGround);

  // Sidewalk Patio Slab (Front zone: z from +3.4 to +7.6)
  const patioSlab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.06, 4.4), matSidewalk);
  patioSlab.position.set(0, -0.01, 5.4);
  patioSlab.receiveShadow = enableShadows;
  root.add(patioSlab);

  // Curb edge separating sidewalk from street alley
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.1, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x9b8c79, roughness: 0.9 })
  );
  curb.position.set(0, 0.02, 7.6);
  curb.receiveShadow = enableShadows;
  root.add(curb);

  // Main Café Interior Tile Floor (x: -5.4..5.4, z: -4.2..3.4)
  const cafeFloor = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 7.6), matFloor);
  cafeFloor.position.set(0, -0.04, -0.4);
  cafeFloor.receiveShadow = enableShadows;
  root.add(cafeFloor);

  // 2. Architectural Walls (Back wall + Left wall open on front/right for unobstructed 3/4 view)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.8, 0.24), matWall);
  backWall.position.set(0, 1.9, -4.2);
  backWall.receiveShadow = enableShadows;
  root.add(backWall);

  // Wooden wainscoting trim along back wall
  const backTrim = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.05, 0.28), matWood);
  backTrim.position.set(0, 0.525, -4.18);
  backTrim.receiveShadow = enableShadows;
  root.add(backTrim);

  // Left Wall with warm arched window frame
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 7.6), matWall);
  leftWall.position.set(-5.4, 1.9, -0.4);
  leftWall.receiveShadow = enableShadows;
  root.add(leftWall);

  const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.05, 7.6), matWood);
  leftTrim.position.set(-5.38, 0.525, -0.4);
  root.add(leftTrim);

  // Decorative wooden lattice window on left wall
  const windowFrame = new THREE.Group();
  windowFrame.position.set(-5.25, 2.2, 0.4);
  const winOuter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 2.6), matDarkWood);
  const winPane = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 1.32, 2.42),
    new THREE.MeshStandardMaterial({
      color: 0xffefd0,
      emissive: 0xffd79a,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    })
  );
  winPane.position.x = 0.04;
  windowFrame.add(winOuter, winPane);
  for (let i = -0.8; i <= 0.8; i += 0.8) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.38, 0.06), matDarkWood);
    mullion.position.set(0.02, 0, i);
    windowFrame.add(mullion);
  }
  root.add(windowFrame);

  // Front Storefront Low Awning Beams & Striped Vietnamese Café Canopy
  const frontPillarsX = [-5.25, -1.6, 5.25];
  frontPillarsX.forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.6, 0.22), matDarkWood);
    pillar.position.set(px, 1.8, 3.35);
    pillar.castShadow = enableShadows;
    pillar.receiveShadow = enableShadows;
    root.add(pillar);
  });

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.24, 0.26), matDarkWood);
  topBeam.position.set(0, 3.65, 3.35);
  root.add(topBeam);

  // Sloped café awning over front sidewalk
  const awningGroup = new THREE.Group();
  awningGroup.position.set(0, 3.35, 4.15);
  const stripeCount = 10;
  const stripeWidth = 10.6 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const matStripe = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0x39693b : 0xfaf2e4,
      roughness: 0.78,
      metalness: 0.02,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(stripeWidth, 0.06, 1.75), matStripe);
    strip.position.set(-5.3 + stripeWidth * (i + 0.5), 0, 0);
    strip.rotation.x = 0.28;
    strip.castShadow = enableShadows;
    awningGroup.add(strip);
  }
  root.add(awningGroup);

  // 3. Barista Counter & Back-Bar (Back-Left to Center: x: -4.4..+1.4, z: -2.0)
  const counterGroup = new THREE.Group();
  counterGroup.position.set(-1.5, 0, -2.0);

  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.02, 0.92), matWood);
  counterBody.position.set(0, 0.51, 0);
  counterBody.castShadow = enableShadows;
  counterBody.receiveShadow = enableShadows;
  counterGroup.add(counterBody);

  // Slatted vertical wood trim panels on counter front
  for (let i = -2.35; i <= 2.35; i += 0.32) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.04), matDarkWood);
    slat.position.set(i, 0.5, 0.47);
    counterGroup.add(slat);
  }

  // Polished Marble/Cream Countertop Slab
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.08, 1.06), matCeramic);
  counterTop.position.set(0, 1.06, 0.02);
  counterTop.castShadow = enableShadows;
  counterTop.receiveShadow = enableShadows;
  counterGroup.add(counterTop);

  // POS Register Screen on Counter
  const posGroup = new THREE.Group();
  posGroup.position.set(1.65, 1.1, 0.05);
  const posBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.28), matDarkWood);
  posBase.position.y = 0.04;
  const posNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 8), matChrome);
  posNeck.position.set(0, 0.16, -0.02);
  const posScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.28, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x2c1810, roughness: 0.35 })
  );
  posScreen.position.set(0, 0.3, 0);
  posScreen.rotation.x = -0.22;
  const posDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.22),
    new THREE.MeshStandardMaterial({ color: 0xf7edde, emissive: 0x8a57ea, emissiveIntensity: 0.2 })
  );
  posDisplay.position.set(0, 0.3, -0.022);
  posDisplay.rotation.y = Math.PI;
  posDisplay.rotation.x = 0.22;
  posGroup.add(posBase, posNeck, posScreen, posDisplay);
  counterGroup.add(posGroup);

  // Glass Pastry Display Case with Croissants
  const pastryCase = new THREE.Group();
  pastryCase.position.set(0.6, 1.1, 0.12);
  const caseBase = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.56), matDarkWood);
  caseBase.position.y = 0.03;
  const caseGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.44, 0.52),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      depthWrite: false,
    })
  );
  caseGlass.position.y = 0.26;
  caseGlass.renderOrder = 2;
  pastryCase.add(caseBase, caseGlass);
  const matCroissant = new THREE.MeshStandardMaterial({ color: 0xd99642, roughness: 0.65 });
  for (let c = -0.26; c <= 0.26; c += 0.26) {
    const croissant = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.035, 8, 12, Math.PI * 1.25), matCroissant);
    croissant.position.set(c, 0.11, 0);
    croissant.rotation.x = Math.PI / 2;
    pastryCase.add(croissant);
  }
  counterGroup.add(pastryCase);

  // Standard Phin Coffee Dripper Station (left side of counter)
  const phinGroup = new THREE.Group();
  phinGroup.position.set(-1.3, 1.1, 0.04);
  for (let i = 0; i < 3; i++) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.14, 10), matCeramic);
    cup.position.set(i * 0.22 - 0.22, 0.07, 0);
    const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.09, 10), matChrome);
    filter.position.set(i * 0.22 - 0.22, 0.18, 0);
    phinGroup.add(cup, filter);
  }
  counterGroup.add(phinGroup);

  root.add(counterGroup);

  // Back-Bar Shelving & Hand-Lettered Chalkboard Menu
  const chalkboard = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.55, 0.08),
    [
      matDarkWood,
      matDarkWood,
      matDarkWood,
      matDarkWood,
      new THREE.MeshStandardMaterial({ map: textures.chalkboardMenu, roughness: 0.8 }),
      matDarkWood,
    ]
  );
  chalkboard.position.set(-1.5, 2.45, -4.02);
  root.add(chalkboard);

  // Back counter wooden cabinet + coffee bean jars
  const backCabinet = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.95, 0.65), matDarkWood);
  backCabinet.position.set(-1.5, 0.475, -3.72);
  backCabinet.receiveShadow = enableShadows;
  root.add(backCabinet);

  const matCoffeeJar = new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.35 });
  for (let j = 0; j < 4; j++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 12), matCoffeeJar);
    jar.position.set(-3.1 + j * 0.34, 1.1, -3.72);
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 12), matWood);
    lid.position.set(-3.1 + j * 0.34, 1.25, -3.72);
    root.add(jar, lid);
  }

  // ---- Dynamic Upgrade Props (toggled on/off by purchased upgrades) ----
  // A. Espresso 2-Group Machine
  const espressoPro = new THREE.Group();
  espressoPro.position.set(-0.65, 1.1, -2.05);
  const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.54), matChrome);
  espBody.position.y = 0.28;
  const espTop = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.56), matBrass);
  espTop.position.y = 0.58;
  const espGroupHead1 = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.12, 10), matBrass);
  espGroupHead1.position.set(-0.22, 0.34, 0.29);
  const espGroupHead2 = espGroupHead1.clone();
  espGroupHead2.position.x = 0.22;
  espressoPro.add(espBody, espTop, espGroupHead1, espGroupHead2);
  root.add(espressoPro);

  // B. Copper Phin Heritage Set
  const copperPhin = new THREE.Group();
  copperPhin.position.set(-2.9, 1.1, -1.96);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.03, 0.36), matDarkWood);
  tray.position.y = 0.015;
  copperPhin.add(tray);
  for (let i = 0; i < 3; i++) {
    const cFilter = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.055, 0.14, 12), matBrass);
    cFilter.position.set((i - 1) * 0.2, 0.1, 0);
    copperPhin.add(cFilter);
  }
  root.add(copperPhin);

  // C. Acoustic Vinyl Corner & Warm Guitar Stand
  const acousticCorner = new THREE.Group();
  acousticCorner.position.set(4.1, 0, -3.1);
  const speakerCab = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.45), matDarkWood);
  speakerCab.position.y = 0.46;
  const speakerCone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x26201b, roughness: 0.5 })
  );
  speakerCone.rotation.x = Math.PI / 2;
  speakerCone.position.set(0, 0.58, 0.23);
  const guitarBody = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.1, 14), matTerracotta);
  guitarBody.rotation.x = Math.PI / 2;
  guitarBody.position.set(-0.62, 0.46, 0.1);
  const guitarNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.65, 0.04), matDarkWood);
  guitarNeck.position.set(-0.62, 0.96, 0.1);
  acousticCorner.add(speakerCab, speakerCone, guitarBody, guitarNeck);
  root.add(acousticCorner);

  // D. UV Sterilizer Cabinet
  const uvSterilizer = new THREE.Group();
  uvSterilizer.position.set(0.2, 0.96, -3.72);
  const uvBox = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.45), matChrome);
  uvBox.position.y = 0.31;
  const uvWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.58, 0.44),
    new THREE.MeshStandardMaterial({
      color: 0x8a57ea,
      emissive: 0x8a57ea,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    })
  );
  uvWindow.position.set(0, 0.31, 0.23);
  uvSterilizer.add(uvBox, uvWindow);
  root.add(uvSterilizer);

  // E. Wifi 6 Mesh Router on Wall Shelf
  const wifiMesh = new THREE.Group();
  wifiMesh.position.set(-4.9, 2.35, -2.6);
  const routerBody = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.24, 12), matCeramic);
  const routerRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.085, 0.014, 8, 18),
    new THREE.MeshStandardMaterial({ color: 0x5b8c5a, emissive: 0x5b8c5a, emissiveIntensity: 0.8 })
  );
  routerRing.rotation.x = Math.PI / 2;
  routerRing.position.y = 0.11;
  wifiMesh.add(routerBody, routerRing);
  root.add(wifiMesh);

  // 4. Hanging Warm Vietnamese Lanterns
  const lanternMeshes: THREE.Group[] = [];
  const lanternCoords: [number, number, number][] = [
    [-3.4, 3.05, -0.5],
    [-0.5, 3.1, 0.9],
    [2.6, 3.05, -0.8],
    [3.1, 3.0, 2.2],
    [-2.8, 3.0, 4.3],
    [2.8, 3.0, 4.3],
  ];
  lanternCoords.forEach(([lx, ly, lz]) => {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, ly, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.65, 6), matDarkWood);
    cord.position.y = 0.32;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), matLanternGlow);
    bulb.scale.set(1, 1.25, 1);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 10), matDarkWood);
    capTop.position.y = 0.26;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.05, 10), matDarkWood);
    capBot.position.y = -0.26;
    lGroup.add(cord, bulb, capTop, capBot);
    root.add(lGroup);
    lanternMeshes.push(lGroup);
  });

  // 5. Potted Monstera / Café Plants
  function addPottedPlant(px: number, pz: number, scale = 1) {
    const plant = new THREE.Group();
    plant.position.set(px, 0, pz);
    plant.scale.setScalar(scale);

    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.19, 0.38, 12), matTerracotta);
    pot.position.y = 0.19;
    pot.castShadow = enableShadows;
    pot.receiveShadow = enableShadows;
    plant.add(pot);

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.95 })
    );
    soil.position.y = 0.37;
    plant.add(soil);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const leafPivot = new THREE.Group();
      leafPivot.position.set(0, 0.38, 0);
      leafPivot.rotation.y = ang;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.45, 6), matFoliageDark);
      stem.position.set(0, 0.2, 0.12);
      stem.rotation.x = 0.45;
      const leaf = new THREE.Mesh(
        new THREE.SphereGeometry(0.17, 8, 6),
        i % 2 === 0 ? matFoliage : matFoliageDark
      );
      leaf.scale.set(1.15, 0.22, 1.5);
      leaf.position.set(0, 0.42, 0.26);
      leaf.rotation.x = 0.35;
      leaf.castShadow = enableShadows;
      leafPivot.add(stem, leaf);
      plant.add(leafPivot);
    }
    root.add(plant);
  }

  addPottedPlant(-4.75, 2.8, 1.15);
  addPottedPlant(4.75, 2.8, 1.1);
  addPottedPlant(4.65, -3.55, 1.25);
  addPottedPlant(-4.85, -3.5, 0.95);
  addPottedPlant(-4.7, 6.6, 1.0);
  addPottedPlant(4.7, 6.6, 1.0);

  // 6. Tables, Chairs & Seat Anchors (4 Indoor Tables + 2 Sidewalk Patio Sets)
  const seatAnchors: SeatAnchor[] = [];

  function addIndoorTableSet(
    seatId: string,
    tx: number,
    tz: number,
    withCompanion = false
  ) {
    const group = new THREE.Group();
    group.position.set(tx, 0, tz);

    // Round wooden café table
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.54, 0.06, 16), matWood);
    top.position.y = 0.74;
    top.castShadow = enableShadows;
    top.receiveShadow = enableShadows;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.72, 10), matDarkWood);
    ped.position.y = 0.36;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 12), matDarkWood);
    foot.position.y = 0.025;
    group.add(top, ped, foot);

    // Small ceramic flower vase on table center
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.14, 10), matCeramic);
    vase.position.set(0.18, 0.84, -0.14);
    const blossom = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.055, 0),
      new THREE.MeshStandardMaterial({ color: 0xe5a93c, roughness: 0.6 })
    );
    blossom.position.set(0.18, 0.94, -0.14);
    group.add(vase, blossom);

    // Chair 1 (left side of table, facing +X toward table)
    const addChair = (cx: number, cz: number, rotY: number) => {
      const chair = new THREE.Group();
      chair.position.set(cx, 0, cz);
      chair.rotation.y = rotY;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), matWood);
      seat.position.y = 0.44;
      seat.castShadow = enableShadows;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.05), matDarkWood);
      back.position.set(0, 0.68, -0.2);
      chair.add(seat, back);
      for (const lx of [-0.18, 0.18]) {
        for (const lz of [-0.18, 0.18]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.44, 6), matDarkWood);
          leg.position.set(lx, 0.22, lz);
          chair.add(leg);
        }
      }
      group.add(chair);
    };

    addChair(-0.76, 0, Math.PI / 2);
    addChair(0.76, 0, -Math.PI / 2);

    root.add(group);

    seatAnchors.push({
      seatId,
      zone: 'indoor',
      position: new THREE.Vector3(tx - 0.76, 0, tz),
      facingY: Math.PI / 2,
      tableTopPos: new THREE.Vector3(tx - 0.16, 0.77, tz + 0.08),
      seatHeight: 0.45,
      ...(withCompanion
        ? {
            companionSeatPos: new THREE.Vector3(tx + 0.76, 0, tz),
            companionFacingY: -Math.PI / 2,
          }
        : {}),
    });
  }

  addIndoorTableSet('indoor_window_1', -3.35, 1.35, false);
  addIndoorTableSet('indoor_center_2', 2.95, -1.25, true);
  addIndoorTableSet('indoor_corner_3', 3.25, 1.45, true);
  addIndoorTableSet('indoor_lounge_4', 0.5, 1.65, false);

  function addPatioTableSet(seatId: string, tx: number, tz: number) {
    const group = new THREE.Group();
    group.position.set(tx, 0, tz);

    // Classic Vietnamese low wooden sidewalk tea/coffee table & plastic/wood stools
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.05, 0.58), matWood);
    top.position.y = 0.56;
    top.castShadow = enableShadows;
    top.receiveShadow = enableShadows;
    group.add(top);
    for (const lx of [-0.32, 0.32]) {
      for (const lz of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.05), matDarkWood);
        leg.position.set(lx, 0.28, lz);
        group.add(leg);
      }
    }

    const matStool = new THREE.MeshStandardMaterial({ color: 0x3b6e4c, roughness: 0.55 });
    for (const sx of [-0.62, 0.62]) {
      const stoolTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.36), matStool);
      stoolTop.position.set(sx, 0.34, 0);
      stoolTop.castShadow = enableShadows;
      const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.33, 8), matStool);
      stoolBase.position.set(sx, 0.165, 0);
      group.add(stoolTop, stoolBase);
    }

    root.add(group);

    seatAnchors.push({
      seatId,
      zone: 'patio',
      position: new THREE.Vector3(tx - 0.62, 0, tz),
      facingY: Math.PI / 2,
      tableTopPos: new THREE.Vector3(tx - 0.12, 0.59, tz),
      seatHeight: 0.35,
      companionSeatPos: new THREE.Vector3(tx + 0.62, 0, tz),
      companionFacingY: -Math.PI / 2,
    });
  }

  addPatioTableSet('patio_left', -2.65, 5.25);
  addPatioTableSet('patio_right', 2.45, 5.25);

  // 7. Three-Point + Shift-Synced Lighting Rig (<= 2 shadow casters for top perf)
  const hemiLight = new THREE.HemisphereLight(0xcfe4ff, 0x8d6342, 0.72);
  hemiLight.position.set(0, 14, 0);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.35);
  keyLight.position.set(7, 12, 8);
  keyLight.castShadow = enableShadows;
  if (enableShadows) {
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xc2d8ff, 0.45);
  rimLight.position.set(-8, 6, -6);
  scene.add(rimLight);

  const lanternPointLight = new THREE.PointLight(0xffb55a, 0.9, 14, 1.6);
  lanternPointLight.position.set(0, 2.8, 0.2);
  scene.add(lanternPointLight);

  const applyShiftLighting = (shift: ShiftType, targetScene: THREE.Scene) => {
    if (shift === ShiftType.Morning) {
      targetScene.background = new THREE.Color(0xf6ead8);
      targetScene.fog = new THREE.FogExp2(0xf6ead8, 0.022);
      keyLight.color.setHex(0xffe8c2);
      keyLight.intensity = 1.38;
      keyLight.position.set(8, 10, 8);
      hemiLight.color.setHex(0xd4e9ff);
      hemiLight.groundColor.setHex(0x8e6343);
      hemiLight.intensity = 0.78;
      lanternPointLight.intensity = 0.65;
      matLanternGlow.emissiveIntensity = 0.55;
    } else if (shift === ShiftType.NoonRush) {
      targetScene.background = new THREE.Color(0xfaf4ea);
      targetScene.fog = new THREE.FogExp2(0xfaf4ea, 0.018);
      keyLight.color.setHex(0xfff9ec);
      keyLight.intensity = 1.55;
      keyLight.position.set(3, 14, 6);
      hemiLight.color.setHex(0xe2f0ff);
      hemiLight.groundColor.setHex(0x9a7352);
      hemiLight.intensity = 0.85;
      lanternPointLight.intensity = 0.4;
      matLanternGlow.emissiveIntensity = 0.3;
    } else if (shift === ShiftType.Afternoon) {
      targetScene.background = new THREE.Color(0xf2dec4);
      targetScene.fog = new THREE.FogExp2(0xf2dec4, 0.024);
      keyLight.color.setHex(0xffcb8c);
      keyLight.intensity = 1.25;
      keyLight.position.set(-6, 8, 9);
      hemiLight.color.setHex(0xdcc8e8);
      hemiLight.groundColor.setHex(0x7c5033);
      hemiLight.intensity = 0.68;
      lanternPointLight.intensity = 1.05;
      matLanternGlow.emissiveIntensity = 0.85;
    } else {
      // AfternoonEvening — Cozy Acoustic Lantern Dusk
      targetScene.background = new THREE.Color(0x2d221c);
      targetScene.fog = new THREE.FogExp2(0x2d221c, 0.028);
      keyLight.color.setHex(0xffb870);
      keyLight.intensity = 0.75;
      keyLight.position.set(4, 9, 7);
      hemiLight.color.setHex(0x6d7aa8);
      hemiLight.groundColor.setHex(0x52311c);
      hemiLight.intensity = 0.52;
      lanternPointLight.intensity = 2.1;
      matLanternGlow.emissiveIntensity = 1.45;
    }
  };

  // Queue slots aligned cleanly in front of the counter (facing -Z toward the barista)
  const queueSlots = [
    { pos: new THREE.Vector3(-0.35, 0, -0.78), facingY: Math.PI },
    { pos: new THREE.Vector3(-1.45, 0, -0.72), facingY: Math.PI },
    { pos: new THREE.Vector3(-2.55, 0, -0.66), facingY: Math.PI },
    { pos: new THREE.Vector3(-0.95, 0, 0.35), facingY: Math.PI },
  ];

  scene.add(root);

  return {
    root,
    doorEntry: new THREE.Vector3(0.0, 0, 6.8),
    doorExit: new THREE.Vector3(4.2, 0, 6.8),
    queueSlots,
    seatAnchors,
    baristaLookPoint: new THREE.Vector3(-1.0, 1.35, -2.2),
    upgradeProps: {
      espressoPro,
      copperPhin,
      acousticCorner,
      uvSterilizer,
      wifiMesh,
    },
    applyShiftLighting,
    updateAmbient: (elapsed: number) => {
      for (let i = 0; i < lanternMeshes.length; i++) {
        lanternMeshes[i].rotation.z = Math.sin(elapsed * 1.1 + i * 1.3) * 0.035;
      }
    },
  };
}
