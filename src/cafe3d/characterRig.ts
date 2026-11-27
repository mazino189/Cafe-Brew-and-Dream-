import * as THREE from 'three';
import { ExpressionType } from './types';

export interface NPCVisualSpec {
  archetypeId: string;
  skinHex: number;
  hairHex: number;
  topHex: number;
  topAccentHex: number;
  bottomHex: number;
  shoeHex: number;
  heightScale: number;
  hairStyle: 'bun' | 'fringe' | 'flatcap' | 'chignon' | 'slick' | 'bob' | 'short' | 'couple';
  outfitStyle: 'blazer' | 'hoodie' | 'linen' | 'aobaba' | 'apron' | 'cardigan' | 'driver' | 'couple';
  hasGlasses?: boolean;
  hasMustache?: boolean;
  hasBeard?: boolean;
  hasBackpack?: boolean;
  hasHeadphones?: boolean;
  propType?: 'phone_watch' | 'laptop_pack' | 'newspaper' | 'tote' | 'notebook' | 'gimbal' | 'helmet' | 'none';
  baselineExpression: ExpressionType;
}

export const NPC_VISUAL_SPECS: Record<string, NPCVisualSpec> = {
  npc_chi_hanh: {
    archetypeId: 'npc_chi_hanh',
    skinHex: 0xf4cfa8,
    hairHex: 0x221915,
    topHex: 0x2a3b5c, // Navy office blazer
    topAccentHex: 0xf7efe4, // Ivory blouse
    bottomHex: 0x1d2638,
    shoeHex: 0x2c1b15,
    heightScale: 0.98,
    hairStyle: 'bun',
    outfitStyle: 'blazer',
    propType: 'phone_watch',
    baselineExpression: 'impatient',
  },
  npc_minh_khoa: {
    archetypeId: 'npc_minh_khoa',
    skinHex: 0xf0c79e,
    hairHex: 0x251e1b,
    topHex: 0x5c7c66, // Sage IT hoodie
    topAccentHex: 0x3b4f41,
    bottomHex: 0x364354,
    shoeHex: 0xeae4da,
    heightScale: 1.0,
    hairStyle: 'fringe',
    outfitStyle: 'hoodie',
    hasBackpack: true,
    hasHeadphones: true,
    propType: 'laptop_pack',
    baselineExpression: 'focused',
  },
  npc_chu_sau: {
    archetypeId: 'npc_chu_sau',
    skinHex: 0xe3b88e,
    hairHex: 0xc8c3bc, // Silver-gray hair & mustache
    topHex: 0xe8dec9, // Pale cream linen shirt
    topAccentHex: 0xb79b73,
    bottomHex: 0x4b4640,
    shoeHex: 0x4c3526,
    heightScale: 0.96,
    hairStyle: 'flatcap',
    outfitStyle: 'linen',
    hasMustache: true,
    propType: 'newspaper',
    baselineExpression: 'happy',
  },
  npc_co_tu: {
    archetypeId: 'npc_co_tu',
    skinHex: 0xebc299,
    hairHex: 0x383230,
    topHex: 0x7d354c, // Plum traditional áo bà ba
    topAccentHex: 0xd9a84e,
    bottomHex: 0x221f21,
    shoeHex: 0x362822,
    heightScale: 0.94,
    hairStyle: 'chignon',
    outfitStyle: 'aobaba',
    hasGlasses: true,
    propType: 'tote',
    baselineExpression: 'skeptical',
  },
  npc_anh_duy: {
    archetypeId: 'npc_anh_duy',
    skinHex: 0xe8bd92,
    hairHex: 0x1f1814,
    topHex: 0x3a3734, // Charcoal henley
    topAccentHex: 0x6b3a1f, // Leather barista apron
    bottomHex: 0x2a2623,
    shoeHex: 0x3d2415,
    heightScale: 1.04,
    hairStyle: 'slick',
    outfitStyle: 'apron',
    hasBeard: true,
    propType: 'notebook',
    baselineExpression: 'focused',
  },
  npc_mai_anh: {
    archetypeId: 'npc_mai_anh',
    skinHex: 0xf7d6b5,
    hairHex: 0x4d2c1c, // Warm chestnut bob
    topHex: 0xd97d54, // Terracotta cardigan
    topAccentHex: 0xfaf2e4,
    bottomHex: 0x5c483d,
    shoeHex: 0xf2e8db,
    heightScale: 0.95,
    hairStyle: 'bob',
    outfitStyle: 'cardigan',
    propType: 'gimbal',
    baselineExpression: 'delighted',
  },
  npc_tuan_linh: {
    archetypeId: 'npc_tuan_linh',
    skinHex: 0xf3cba4,
    hairHex: 0x241a15,
    topHex: 0xe5d3b7, // Warm cream overshirt (Tuấn)
    topAccentHex: 0x68835b, // Olive sundress accent (Linh)
    bottomHex: 0x3e3b38,
    shoeHex: 0xede6dc,
    heightScale: 1.01,
    hairStyle: 'couple',
    outfitStyle: 'couple',
    propType: 'none',
    baselineExpression: 'happy',
  },
  npc_anh_tai: {
    archetypeId: 'npc_anh_tai',
    skinHex: 0xe0b284,
    hairHex: 0x1e1a18,
    topHex: 0x317a45, // Leaf-green ride-hailing jacket
    topAccentHex: 0xf2f2ec,
    bottomHex: 0x2c3036,
    shoeHex: 0x232528,
    heightScale: 1.0,
    hairStyle: 'short',
    outfitStyle: 'driver',
    propType: 'helmet',
    baselineExpression: 'neutral',
  },
};

export interface FaceRig {
  headGroup: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  leftLid: THREE.Mesh;
  rightLid: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  blushLeft: THREE.Mesh;
  blushRight: THREE.Mesh;
  mouths: {
    smile: THREE.Mesh;
    grin: THREE.Mesh;
    neutral: THREE.Mesh;
    frown: THREE.Mesh;
    curious: THREE.Mesh;
    pursed: THREE.Mesh;
  };
  cueSparkle: THREE.Group;
  cueSweat: THREE.Mesh;
  cueAnger: THREE.Group;
  blinkTimer: number;
  blinkPhase: number;
}

export interface ArticulatedHumanRig {
  bodyGroup: THREE.Group;
  hipsGroup: THREE.Group;
  torsoGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHandSocket: THREE.Group;
  rightHandSocket: THREE.Group;
  handDrinkMount: THREE.Group;
  face: FaceRig;
}

export interface CharacterActorRig {
  root: THREE.Group;
  primary: ArticulatedHumanRig;
  companion?: ArticulatedHumanRig; // Present for Tuấn & Linh
  hitProxy: THREE.Mesh;
  selectionRing: THREE.Mesh;
  contactShadow: THREE.Mesh;
  heldDrink: THREE.Group | null;
  spec: NPCVisualSpec;
}

interface ExpressionPose {
  leftBrowY: number;
  rightBrowY: number;
  leftBrowRotZ: number;
  rightBrowRotZ: number;
  lidScaleY: number;
  pupilX: number;
  pupilY: number;
  headTiltZ: number;
  headPitchX: number;
  blushOpacity: number;
  mouthKey: keyof FaceRig['mouths'];
  showSparkle: boolean;
  showSweat: boolean;
  showAnger: boolean;
}

const EXPRESSION_POSES: Record<ExpressionType, ExpressionPose> = {
  neutral: {
    leftBrowY: 0.085,
    rightBrowY: 0.085,
    leftBrowRotZ: 0.02,
    rightBrowRotZ: -0.02,
    lidScaleY: 0.12,
    pupilX: 0,
    pupilY: 0,
    headTiltZ: 0,
    headPitchX: 0,
    blushOpacity: 0.14,
    mouthKey: 'neutral',
    showSparkle: false,
    showSweat: false,
    showAnger: false,
  },
  curious: {
    leftBrowY: 0.105,
    rightBrowY: 0.102,
    leftBrowRotZ: 0.12,
    rightBrowRotZ: -0.1,
    lidScaleY: 0.05,
    pupilX: 0.012,
    pupilY: 0.008,
    headTiltZ: 0.1,
    headPitchX: -0.05,
    blushOpacity: 0.22,
    mouthKey: 'curious',
    showSparkle: false,
    showSweat: false,
    showAnger: false,
  },
  happy: {
    leftBrowY: 0.098,
    rightBrowY: 0.098,
    leftBrowRotZ: 0.09,
    rightBrowRotZ: -0.09,
    lidScaleY: 0.18,
    pupilX: 0,
    pupilY: 0.005,
    headTiltZ: 0.05,
    headPitchX: -0.02,
    blushOpacity: 0.36,
    mouthKey: 'smile',
    showSparkle: false,
    showSweat: false,
    showAnger: false,
  },
  delighted: {
    leftBrowY: 0.112,
    rightBrowY: 0.112,
    leftBrowRotZ: 0.14,
    rightBrowRotZ: -0.14,
    lidScaleY: 0.08,
    pupilX: 0,
    pupilY: 0.01,
    headTiltZ: 0.09,
    headPitchX: -0.06,
    blushOpacity: 0.52,
    mouthKey: 'grin',
    showSparkle: true,
    showSweat: false,
    showAnger: false,
  },
  focused: {
    leftBrowY: 0.072,
    rightBrowY: 0.072,
    leftBrowRotZ: -0.08,
    rightBrowRotZ: 0.08,
    lidScaleY: 0.34,
    pupilX: 0,
    pupilY: -0.012,
    headTiltZ: -0.04,
    headPitchX: 0.09,
    blushOpacity: 0.1,
    mouthKey: 'neutral',
    showSparkle: false,
    showSweat: false,
    showAnger: false,
  },
  impatient: {
    leftBrowY: 0.082,
    rightBrowY: 0.074,
    leftBrowRotZ: -0.16,
    rightBrowRotZ: 0.18,
    lidScaleY: 0.28,
    pupilX: -0.015,
    pupilY: 0.004,
    headTiltZ: -0.07,
    headPitchX: 0.04,
    blushOpacity: 0.08,
    mouthKey: 'pursed',
    showSparkle: false,
    showSweat: true,
    showAnger: false,
  },
  annoyed: {
    leftBrowY: 0.066,
    rightBrowY: 0.066,
    leftBrowRotZ: -0.34,
    rightBrowRotZ: 0.34,
    lidScaleY: 0.42,
    pupilX: 0,
    pupilY: 0,
    headTiltZ: 0,
    headPitchX: 0.08,
    blushOpacity: 0.18,
    mouthKey: 'frown',
    showSparkle: false,
    showSweat: false,
    showAnger: true,
  },
  skeptical: {
    leftBrowY: 0.106,
    rightBrowY: 0.068,
    leftBrowRotZ: 0.18,
    rightBrowRotZ: 0.18,
    lidScaleY: 0.32,
    pupilX: 0.018,
    pupilY: 0.002,
    headTiltZ: -0.11,
    headPitchX: 0.03,
    blushOpacity: 0.08,
    mouthKey: 'pursed',
    showSparkle: false,
    showSweat: false,
    showAnger: false,
  },
};

function buildSingleHuman(
  spec: NPCVisualSpec,
  enableShadows: boolean,
  isFemaleCompanion = false
): ArticulatedHumanRig {
  const bodyGroup = new THREE.Group();
  const hipsGroup = new THREE.Group();
  hipsGroup.position.y = 0.62;
  bodyGroup.add(hipsGroup);

  const skinColor = isFemaleCompanion ? 0xf6d5b4 : spec.skinHex;
  const topColor = isFemaleCompanion ? spec.topAccentHex : spec.topHex;
  const bottomColor = isFemaleCompanion ? 0x5d7552 : spec.bottomHex;
  const hairColor = isFemaleCompanion ? 0x3b2418 : spec.hairHex;

  const matSkin = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.02 });
  const matHair = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.72, metalness: 0.04 });
  const matTop = new THREE.MeshStandardMaterial({ color: topColor, roughness: 0.78, metalness: 0.03 });
  const matAccent = new THREE.MeshStandardMaterial({ color: spec.topAccentHex, roughness: 0.65, metalness: 0.06 });
  const matBottom = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.82, metalness: 0.02 });
  const matShoe = new THREE.MeshStandardMaterial({ color: spec.shoeHex, roughness: 0.5, metalness: 0.08 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 0.85 });

  // ---- Legs (pivoted at hip for walking & seated poses) ----
  const makeLeg = (xOffset: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0, 0);
    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.52, 8), matBottom);
    legMesh.position.y = -0.26;
    legMesh.castShadow = enableShadows;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.2), matShoe);
    shoe.position.set(0, -0.56, 0.04);
    shoe.castShadow = enableShadows;
    legPivot.add(legMesh, shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);
  hipsGroup.add(leftLeg, rightLeg);

  // ---- Torso & Outfit Silhouette ----
  const torsoGroup = new THREE.Group();
  hipsGroup.add(torsoGroup);

  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.16, 10), matBottom);
  pelvis.position.y = 0.05;
  torsoGroup.add(pelvis);

  // Main upper torso
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.48, 10), matTop);
  chest.position.y = 0.34;
  chest.castShadow = enableShadows;
  torsoGroup.add(chest);

  // Outfit-specific secondary details
  if (!isFemaleCompanion && spec.outfitStyle === 'blazer') {
    // Ivory blouse V-front + pencil skirt silhouette
    const blouse = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.08), matAccent);
    blouse.position.set(0, 0.38, 0.16);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.32, 10), matBottom);
    skirt.position.y = -0.06;
    torsoGroup.add(blouse, skirt);
  } else if (!isFemaleCompanion && spec.outfitStyle === 'hoodie') {
    const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 8, 12), matAccent);
    hoodCollar.rotation.x = Math.PI / 2;
    hoodCollar.position.set(0, 0.56, -0.02);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), matAccent);
    pocket.position.set(0, 0.22, 0.19);
    torsoGroup.add(hoodCollar, pocket);
  } else if (!isFemaleCompanion && spec.outfitStyle === 'aobaba') {
    const tunicFlare = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.26, 10), matTop);
    tunicFlare.position.y = 0.06;
    const buttonStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.38, 0.04), matAccent);
    buttonStrip.position.set(0.06, 0.35, 0.19);
    torsoGroup.add(tunicFlare, buttonStrip);
  } else if (!isFemaleCompanion && spec.outfitStyle === 'apron') {
    const apronFront = new THREE.Mesh(
      new THREE.BoxGeometry(0.29, 0.54, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x5c3018, roughness: 0.45, metalness: 0.1 })
    );
    apronFront.position.set(0, 0.24, 0.19);
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), matMetal);
    strapL.position.set(-0.1, 0.49, 0.16);
    const strapR = strapL.clone();
    strapR.position.x = 0.1;
    torsoGroup.add(apronFront, strapL, strapR);
  } else if (!isFemaleCompanion && spec.outfitStyle === 'driver') {
    const collarStripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.38), matAccent);
    collarStripe.position.set(0, 0.51, 0);
    const sling = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.46, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.6 })
    );
    sling.rotation.z = 0.58;
    sling.position.set(0, 0.34, 0);
    torsoGroup.add(collarStripe, sling);
  } else if (!isFemaleCompanion && spec.outfitStyle === 'cardigan') {
    const innerTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.4, 0.06), matAccent);
    innerTop.position.set(0, 0.34, 0.17);
    torsoGroup.add(innerTop);
  } else if (isFemaleCompanion) {
    // Sundress flare for Linh
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.27, 0.42, 10), matTop);
    dress.position.y = -0.02;
    torsoGroup.add(dress);
  }

  // Optional Backpack (Minh Khoa)
  if (!isFemaleCompanion && spec.hasBackpack) {
    const pack = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.38, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x3b3532, roughness: 0.85 })
    );
    pack.position.set(0, 0.35, -0.24);
    pack.castShadow = enableShadows;
    const sticker = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.08, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x8a57ea, roughness: 0.5 })
    );
    sticker.position.set(0.06, 0.4, -0.32);
    torsoGroup.add(pack, sticker);
  }

  // Optional Neck Headphones (Minh Khoa)
  if (!isFemaleCompanion && spec.hasHeadphones) {
    const hpMat = new THREE.MeshStandardMaterial({ color: 0x252529, roughness: 0.35, metalness: 0.4 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 14, Math.PI * 1.3), hpMat);
    band.rotation.x = Math.PI / 2;
    band.rotation.z = -Math.PI * 0.15;
    band.position.set(0, 0.58, 0.02);
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), hpMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.14, 0.56, 0.08);
    const cupR = cupL.clone();
    cupR.position.x = 0.14;
    torsoGroup.add(band, cupL, cupR);
  }

  // ---- Two-Bone Articulated Arms (Shoulder -> Elbow -> Hand Socket) ----
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.25, 0.52, 0);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.19, 8), matTop);
    upperArm.position.y = -0.095;
    upperArm.castShadow = enableShadows;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.19, 0);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.044, 0.18, 8), matTop);
    forearm.position.y = -0.09;
    forearm.castShadow = enableShadows;

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), matSkin);
    hand.position.y = -0.195;

    const handSocket = new THREE.Group();
    handSocket.position.set(0, -0.205, 0.045);

    elbowPivot.add(forearm, hand, handSocket);
    armPivot.add(upperArm, elbowPivot);
    return { armPivot, elbowPivot, handSocket };
  };
  const leftArmBuilt = makeArm(-1);
  const rightArmBuilt = makeArm(1);
  const leftArm = leftArmBuilt.armPivot;
  const rightArm = rightArmBuilt.armPivot;
  const leftElbow = leftArmBuilt.elbowPivot;
  const rightElbow = rightArmBuilt.elbowPivot;
  const leftHandSocket = leftArmBuilt.handSocket;
  const rightHandSocket = rightArmBuilt.handSocket;
  torsoGroup.add(leftArm, rightArm);

  // Right-hand drink attachment point (mounted inside rightHandSocket for IK consistency)
  const handDrinkMount = new THREE.Group();
  handDrinkMount.position.set(0, 0, 0.02);
  rightHandSocket.add(handDrinkMount);

  // Signature Left-Hand / Wrist Props
  if (!isFemaleCompanion && spec.propType === 'phone_watch') {
    const watch = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.012, 6, 12), matMetal);
    watch.rotation.x = Math.PI / 2;
    watch.position.set(0, -0.31, 0);
    const phone = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.13, 0.014),
      new THREE.MeshStandardMaterial({ color: 0x20222a, roughness: 0.2, metalness: 0.6 })
    );
    phone.position.set(0, -0.39, 0.07);
    phone.rotation.x = -0.45;
    leftArm.add(watch, phone);
  } else if (!isFemaleCompanion && spec.propType === 'newspaper') {
    const paper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0xe9e1d2, roughness: 0.9 })
    );
    paper.rotation.x = Math.PI / 2;
    paper.position.set(0.04, -0.36, 0.06);
    leftArm.add(paper);
  } else if (!isFemaleCompanion && spec.propType === 'tote') {
    const tote = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.24, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xd9c3a3, roughness: 0.9 })
    );
    tote.position.set(-0.04, -0.44, 0.02);
    leftArm.add(tote);
  } else if (!isFemaleCompanion && spec.propType === 'notebook') {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.025, 0.19),
      new THREE.MeshStandardMaterial({ color: 0x4c2b17, roughness: 0.7 })
    );
    book.position.set(0.02, -0.38, 0.1);
    leftArm.add(book);
  } else if (!isFemaleCompanion && spec.propType === 'gimbal') {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.018, 0.36, 8),
      new THREE.MeshStandardMaterial({ color: 0x252528, roughness: 0.4, metalness: 0.5 })
    );
    stick.position.set(0, -0.26, 0.14);
    stick.rotation.x = 0.55;
    const ringLight = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.013, 8, 16),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff0d4,
        emissiveIntensity: 0.9,
      })
    );
    ringLight.position.set(0, -0.1, 0.26);
    leftArm.add(stick, ringLight);
  } else if (!isFemaleCompanion && spec.propType === 'helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65),
      new THREE.MeshStandardMaterial({ color: 0x317a45, roughness: 0.25, metalness: 0.15 })
    );
    helmet.position.set(-0.05, -0.34, 0.08);
    helmet.rotation.z = -0.7;
    leftArm.add(helmet);
  }

  // ---- Neck & Stylized Expressive Head (GDD 6.1 slightly larger head) ----
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 8), matSkin);
  neck.position.y = 0.62;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.84, 0);
  torsoGroup.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.235, 16, 14), matSkin);
  headMesh.scale.set(0.98, 1.03, 0.96);
  headMesh.castShadow = enableShadows;
  headGroup.add(headMesh);

  // Ears
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), matSkin);
  earL.position.set(-0.225, -0.01, 0);
  const earR = earL.clone();
  earR.position.x = 0.225;
  headGroup.add(earL, earR);

  // Cute stylized nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), matSkin);
  nose.position.set(0, -0.015, 0.225);
  headGroup.add(nose);

  // ---- Hairstyles ----
  const hairStyle = isFemaleCompanion ? 'bob' : spec.hairStyle;
  if (hairStyle === 'bun' || hairStyle === 'chignon') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      matHair
    );
    cap.position.y = 0.02;
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), matHair);
    bun.position.set(0, hairStyle === 'bun' ? 0.22 : -0.02, hairStyle === 'bun' ? -0.14 : -0.24);
    headGroup.add(cap, bun);
    if (hairStyle === 'chignon') {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), matMetal);
      pin.rotation.z = Math.PI / 2.2;
      pin.position.set(0, -0.01, -0.24);
      headGroup.add(pin);
    }
  } else if (hairStyle === 'fringe') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      matHair
    );
    cap.position.y = 0.025;
    headGroup.add(cap);
    for (let i = -2; i <= 2; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 6), matHair);
      tuft.position.set(i * 0.045, 0.14, 0.19 - Math.abs(i) * 0.025);
      tuft.rotation.x = 0.7;
      tuft.rotation.z = -i * 0.12;
      headGroup.add(tuft);
    }
  } else if (hairStyle === 'flatcap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.45),
      new THREE.MeshStandardMaterial({ color: 0x6e5a46, roughness: 0.88 })
    );
    capDome.position.y = 0.07;
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
      new THREE.MeshStandardMaterial({ color: 0x524234, roughness: 0.85 })
    );
    brim.position.set(0, 0.1, 0.1);
    headGroup.add(capDome, brim);
  } else if (hairStyle === 'bob') {
    const bobCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.65),
      matHair
    );
    bobCap.position.y = 0.01;
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 0.22), matHair);
    sideL.position.set(-0.21, -0.05, -0.02);
    const sideR = sideL.clone();
    sideR.position.x = 0.21;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), matMetal);
    clip.position.set(0.17, 0.12, 0.15);
    clip.rotation.z = -0.35;
    headGroup.add(bobCap, sideL, sideR, clip);
  } else {
    // Slick / Short / Couple male
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.248, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      matHair
    );
    cap.position.y = 0.03;
    const quiff = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.14), matHair);
    quiff.position.set(0.02, 0.21, 0.1);
    quiff.rotation.x = -0.25;
    headGroup.add(cap, quiff);
  }

  // Glasses (Cô Tư)
  if (!isFemaleCompanion && spec.hasGlasses) {
    const matFrame = new THREE.MeshStandardMaterial({ color: 0x4b2a14, roughness: 0.3, metalness: 0.3 });
    const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 14), matFrame);
    ringL.position.set(-0.085, 0.02, 0.225);
    const ringR = ringL.clone();
    ringR.position.x = 0.085;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.01, 0.01), matFrame);
    bridge.position.set(0, 0.025, 0.225);
    headGroup.add(ringL, ringR, bridge);
  }

  // Mustache (Chú Sáu) / Beard (Anh Duy)
  if (!isFemaleCompanion && spec.hasMustache) {
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.04), matHair);
    stache.position.set(0, -0.055, 0.22);
    headGroup.add(stache);
  }
  if (!isFemaleCompanion && spec.hasBeard) {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 12, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
      matHair
    );
    beard.position.set(0, -0.02, 0.028);
    headGroup.add(beard);
  }

  // ---- Articulated 3D Facial Expression Rig ----
  const matWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 });
  const matPupil = new THREE.MeshStandardMaterial({ color: 0x1b1410, roughness: 0.15 });
  const matBrow = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.7 });
  const matLid = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const matMouthDark = new THREE.MeshStandardMaterial({ color: 0x6e2b24, roughness: 0.5 });
  const matBlush = new THREE.MeshStandardMaterial({
    color: 0xe88374,
    transparent: true,
    opacity: 0.18,
    roughness: 0.8,
  });

  const makeEye = (x: number) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(x, 0.025, 0.205);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), matWhite);
    sclera.scale.set(1, 1.05, 0.55);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), matPupil);
    pupil.position.set(0, 0, 0.015);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), matWhite);
    glint.position.set(0.009, 0.01, 0.032);
    pupil.add(glint);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.072, 0.036), matLid);
    lid.position.set(0, 0.038, 0.012);

    eyeGroup.add(sclera, pupil, lid);
    headGroup.add(eyeGroup);
    return { pupil, lid };
  };

  const leftEye = makeEye(-0.082);
  const rightEye = makeEye(0.082);

  const browGeo = new THREE.BoxGeometry(0.088, 0.02, 0.024);
  const leftBrow = new THREE.Mesh(browGeo, matBrow);
  leftBrow.position.set(-0.082, 0.085, 0.215);
  const rightBrow = new THREE.Mesh(browGeo, matBrow);
  rightBrow.position.set(0.082, 0.085, 0.215);
  headGroup.add(leftBrow, rightBrow);

  // Blush cheeks
  const blushGeo = new THREE.CircleGeometry(0.036, 10);
  const blushLeft = new THREE.Mesh(blushGeo, matBlush);
  blushLeft.position.set(-0.128, -0.035, 0.195);
  blushLeft.rotation.y = -0.45;
  const blushRight = new THREE.Mesh(blushGeo, matBlush.clone());
  blushRight.position.set(0.128, -0.035, 0.195);
  blushRight.rotation.y = 0.45;
  headGroup.add(blushLeft, blushRight);

  // Articulated 3D Mouth Variants (clearly legible from any angle)
  const mouthAnchor = new THREE.Group();
  mouthAnchor.position.set(0, -0.095, 0.216);
  headGroup.add(mouthAnchor);

  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 6, 12, Math.PI), matMouthDark);
  smile.rotation.z = Math.PI;
  smile.position.y = 0.022;

  const grin = new THREE.Mesh(new THREE.CircleGeometry(0.048, 12, Math.PI, Math.PI), matMouthDark);
  grin.position.y = 0.018;
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.008), matWhite);
  teeth.position.set(0, -0.006, 0.003);
  grin.add(teeth);

  const neutral = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.014), matMouthDark);

  const frown = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.011, 6, 12, Math.PI), matMouthDark);
  frown.position.y = -0.022;

  const curious = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.01, 8, 12), matMouthDark);

  const pursed = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.018), matMouthDark);
  pursed.rotation.z = 0.12;

  mouthAnchor.add(smile, grin, neutral, frown, curious, pursed);

  // Subtle 3D Emotion Accent Props beside Head
  const cueSparkle = new THREE.Group();
  cueSparkle.position.set(0.27, 0.21, 0.08);
  const sparkMat = new THREE.MeshStandardMaterial({
    color: 0xffd54f,
    emissive: 0xffb300,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), sparkMat);
  const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), sparkMat);
  s2.position.set(-0.07, 0.07, 0.02);
  cueSparkle.add(s1, s2);
  cueSparkle.visible = false;
  headGroup.add(cueSparkle);

  const cueSweat = new THREE.Mesh(
    new THREE.ConeGeometry(0.026, 0.075, 8),
    new THREE.MeshStandardMaterial({ color: 0x6ec6ff, emissive: 0x3b82f6, emissiveIntensity: 0.35, roughness: 0.2 })
  );
  cueSweat.position.set(0.24, 0.12, 0.09);
  cueSweat.visible = false;
  headGroup.add(cueSweat);

  const cueAnger = new THREE.Group();
  cueAnger.position.set(0.22, 0.18, 0.12);
  const angerMat = new THREE.MeshStandardMaterial({
    color: 0xd93829,
    emissive: 0xb71c1c,
    emissiveIntensity: 0.6,
  });
  const a1 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.018), angerMat);
  a1.rotation.z = Math.PI / 4;
  const a2 = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.018), angerMat);
  a2.rotation.z = -Math.PI / 4;
  cueAnger.add(a1, a2);
  cueAnger.visible = false;
  headGroup.add(cueAnger);

  const face: FaceRig = {
    headGroup,
    leftBrow,
    rightBrow,
    leftLid: leftEye.lid,
    rightLid: rightEye.lid,
    leftPupil: leftEye.pupil,
    rightPupil: rightEye.pupil,
    blushLeft,
    blushRight,
    mouths: { smile, grin, neutral, frown, curious, pursed },
    cueSparkle,
    cueSweat,
    cueAnger,
    blinkTimer: 1.5 + Math.random() * 2.5,
    blinkPhase: 0,
  };

  bodyGroup.scale.setScalar(isFemaleCompanion ? spec.heightScale * 0.94 : spec.heightScale);

  return {
    bodyGroup,
    hipsGroup,
    torsoGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftHandSocket,
    rightHandSocket,
    handDrinkMount,
    face,
  };
}

export function buildCharacterActorRig(
  actorId: string,
  archetypeId: string,
  contactShadowTex: THREE.CanvasTexture,
  enableShadows: boolean,
  visualOverrides?: Partial<NPCVisualSpec>
): CharacterActorRig {
  const baseSpec = NPC_VISUAL_SPECS[archetypeId] ?? NPC_VISUAL_SPECS.npc_chi_hanh;
  const spec: NPCVisualSpec = visualOverrides ? { ...baseSpec, ...visualOverrides } : baseSpec;
  const root = new THREE.Group();
  root.name = `Actor_${actorId}`;

  const primary = buildSingleHuman(spec, enableShadows, false);
  root.add(primary.bodyGroup);

  let companion: ArticulatedHumanRig | undefined;
  if (spec.outfitStyle === 'couple') {
    companion = buildSingleHuman(spec, enableShadows, true);
    companion.bodyGroup.position.set(0.55, 0, -0.08);
    root.add(companion.bodyGroup);
  }

  // Contact shadow disc grounded at y = 0.012
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.outfitStyle === 'couple' ? 1.35 : 0.85, 0.85),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.6,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(spec.outfitStyle === 'couple' ? 0.25 : 0, 0.014, 0);
  root.add(contactShadow);

  // Subtle selection / hover ring grounded cleanly at y = 0.02
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.5, 24),
    new THREE.MeshBasicMaterial({
      color: 0x8a57ea,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.set(spec.outfitStyle === 'couple' ? 0.25 : 0, 0.022, 0);
  root.add(selectionRing);

  // Invisible simplified proxy cylinder strictly on Layer 1 for fast raycasting
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(spec.outfitStyle === 'couple' ? 0.65 : 0.42, 0.42, 1.8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(spec.outfitStyle === 'couple' ? 0.25 : 0, 0.9, 0);
  hitProxy.layers.set(1);
  hitProxy.userData.actorId = actorId;
  root.add(hitProxy);

  return {
    root,
    primary,
    companion,
    hitProxy,
    selectionRing,
    contactShadow,
    heldDrink: null,
    spec,
  };
}

/**
 * Smoothly blends all facial expression bones/parts & handles organic blinking
 */
export function updateFaceExpression(
  face: FaceRig,
  expression: ExpressionType,
  dt: number,
  elapsed: number
): void {
  const pose = EXPRESSION_POSES[expression];
  const speed = 9;

  // Eyebrows
  face.leftBrow.position.y = THREE.MathUtils.damp(face.leftBrow.position.y, pose.leftBrowY, speed, dt);
  face.rightBrow.position.y = THREE.MathUtils.damp(face.rightBrow.position.y, pose.rightBrowY, speed, dt);
  face.leftBrow.rotation.z = THREE.MathUtils.damp(face.leftBrow.rotation.z, pose.leftBrowRotZ, speed, dt);
  face.rightBrow.rotation.z = THREE.MathUtils.damp(face.rightBrow.rotation.z, pose.rightBrowRotZ, speed, dt);

  // Natural Blinking timer
  face.blinkTimer -= dt;
  if (face.blinkTimer <= 0) {
    face.blinkPhase = 1;
    face.blinkTimer = 2.6 + Math.random() * 2.8;
  }
  let targetLid = pose.lidScaleY;
  if (face.blinkPhase > 0) {
    face.blinkPhase = Math.max(0, face.blinkPhase - dt * 6.5);
    targetLid = Math.max(targetLid, Math.sin(face.blinkPhase * Math.PI));
  }
  face.leftLid.scale.y = THREE.MathUtils.damp(face.leftLid.scale.y, Math.max(0.04, targetLid), 18, dt);
  face.rightLid.scale.y = THREE.MathUtils.damp(face.rightLid.scale.y, Math.max(0.04, targetLid), 18, dt);

  // Pupils
  face.leftPupil.position.x = THREE.MathUtils.damp(face.leftPupil.position.x, pose.pupilX, speed, dt);
  face.rightPupil.position.x = THREE.MathUtils.damp(face.rightPupil.position.x, pose.pupilX, speed, dt);
  face.leftPupil.position.y = THREE.MathUtils.damp(face.leftPupil.position.y, pose.pupilY, speed, dt);
  face.rightPupil.position.y = THREE.MathUtils.damp(face.rightPupil.position.y, pose.pupilY, speed, dt);

  // Head expressive tilt & pitch
  face.headGroup.rotation.z = THREE.MathUtils.damp(face.headGroup.rotation.z, pose.headTiltZ, 6, dt);
  face.headGroup.rotation.x = THREE.MathUtils.damp(face.headGroup.rotation.x, pose.headPitchX, 6, dt);

  // Cheek blush opacity
  (face.blushLeft.material as THREE.MeshStandardMaterial).opacity = THREE.MathUtils.damp(
    (face.blushLeft.material as THREE.MeshStandardMaterial).opacity,
    pose.blushOpacity,
    6,
    dt
  );
  (face.blushRight.material as THREE.MeshStandardMaterial).opacity = (
    face.blushLeft.material as THREE.MeshStandardMaterial
  ).opacity;

  // Mouth variant visibility
  (Object.keys(face.mouths) as (keyof FaceRig['mouths'])[]).forEach((key) => {
    face.mouths[key].visible = key === pose.mouthKey;
  });

  // Emotion cues
  face.cueSparkle.visible = pose.showSparkle;
  if (pose.showSparkle) {
    face.cueSparkle.rotation.y = elapsed * 2.4;
    face.cueSparkle.position.y = 0.21 + Math.sin(elapsed * 4.5) * 0.025;
  }
  face.cueSweat.visible = pose.showSweat;
  if (pose.showSweat) {
    face.cueSweat.position.y = 0.12 - ((elapsed * 0.6) % 0.06);
  }
  face.cueAnger.visible = pose.showAnger;
  if (pose.showAnger) {
    const s = 1 + Math.sin(elapsed * 7) * 0.12;
    face.cueAnger.scale.setScalar(s);
  }
}

/**
 * Procedural 3D Vietnamese drink prop held by served NPCs
 */
export function buildDrinkProp(recipeId: string): THREE.Group {
  const drink = new THREE.Group();
  const matStraw = new THREE.MeshStandardMaterial({ color: 0x39693b, roughness: 0.4 });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.38,
    roughness: 0.15,
  });

  if (recipeId === 'recipe_bac_xiu') {
    const milkBot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.04, 0.045, 10),
      new THREE.MeshStandardMaterial({ color: 0xf4e3be, roughness: 0.4 })
    );
    milkBot.position.y = 0.025;
    const milkMid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.048, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: 0xfbf8f2, roughness: 0.35 })
    );
    milkMid.position.y = 0.075;
    const coffeeTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.052, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x7b4724, roughness: 0.45 })
    );
    coffeeTop.position.y = 0.125;
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.21, 6), matStraw);
    straw.position.set(0.015, 0.12, 0);
    straw.rotation.z = -0.15;
    drink.add(milkBot, milkMid, coffeeTop, straw);
  } else if (recipeId === 'recipe_cf_trung') {
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.045, 0.11, 12),
      new THREE.MeshStandardMaterial({ color: 0xf5ebdd, roughness: 0.25 })
    );
    cup.position.y = 0.055;
    const foam = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf7d070, roughness: 0.5 })
    );
    foam.position.y = 0.1;
    drink.add(cup, foam);
  } else if (recipeId === 'recipe_tra_dao') {
    const tea = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.044, 0.145, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97329, roughness: 0.3 })
    );
    tea.position.y = 0.075;
    const orange = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.01, 10),
      new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.4 })
    );
    orange.rotation.x = Math.PI / 2;
    orange.position.set(0.035, 0.145, 0);
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), matStraw);
    straw.position.set(-0.015, 0.125, 0);
    straw.rotation.z = 0.14;
    drink.add(tea, orange, straw);
  } else if (recipeId === 'recipe_croissant') {
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.016, 12),
      new THREE.MeshStandardMaterial({ color: 0xfaf6f0, roughness: 0.25 })
    );
    const pastry = new THREE.Mesh(
      new THREE.TorusGeometry(0.048, 0.024, 8, 12, Math.PI * 1.3),
      new THREE.MeshStandardMaterial({ color: 0xd48e37, roughness: 0.65 })
    );
    pastry.rotation.x = Math.PI / 2;
    pastry.position.y = 0.028;
    drink.add(plate, pastry);
  } else {
    // Classic Vietnamese Iced Coffee / Phin Coffee
    const liquid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.042, 0.135, 10),
      new THREE.MeshStandardMaterial({
        color: recipeId === 'recipe_cf_den_phin' ? 0x2b170c : 0x7b4a26,
        roughness: 0.35,
      })
    );
    liquid.position.y = 0.07;
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.15, 10), matGlass);
    shell.position.y = 0.075;
    const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.21, 6), matStraw);
    straw.position.set(0.012, 0.12, 0);
    straw.rotation.z = -0.14;
    drink.add(liquid, shell, straw);
  }

  return drink;
}

const _ikShoulderPos = new THREE.Vector3();
const _ikToTarget = new THREE.Vector3();

/**
 * Analytical 2-bone arm IK solver in character torso-local coordinates.
 * Upper arm = 0.19m, Forearm = 0.205m -> total reach ~0.395m.
 */
export function solveAndApplyArmIK(
  rig: ArticulatedHumanRig,
  side: 'left' | 'right',
  bodyLocalTarget: [number, number, number],
  weight: number,
  dt: number
): void {
  const w = Math.max(0, Math.min(1, weight));
  if (w <= 0.001) return;

  const arm = side === 'left' ? rig.leftArm : rig.rightArm;
  const elbow = side === 'left' ? rig.leftElbow : rig.rightElbow;

  const upperLen = 0.19;
  const lowerLen = 0.205;
  const maxReach = upperLen + lowerLen - 0.01;
  const minReach = 0.09;

  // Shoulder position relative to bodyGroup root (hips at 0.62 + shoulder at 0.52)
  _ikShoulderPos.set(arm.position.x, rig.hipsGroup.position.y + arm.position.y, arm.position.z);
  _ikToTarget.set(bodyLocalTarget[0], bodyLocalTarget[1], bodyLocalTarget[2]).sub(_ikShoulderPos);

  const dist = Math.max(minReach, Math.min(maxReach, _ikToTarget.length()));
  const dir = _ikToTarget.normalize();

  // Law of cosines for elbow flexion angle
  const cosShoulderOffset = Math.max(
    -1,
    Math.min(1, (upperLen * upperLen + dist * dist - lowerLen * lowerLen) / (2 * upperLen * dist))
  );
  const shoulderOffset = Math.acos(cosShoulderOffset);

  const cosElbow = Math.max(
    -1,
    Math.min(1, (upperLen * upperLen + lowerLen * lowerLen - dist * dist) / (2 * upperLen * lowerLen))
  );
  // Natural forward elbow bend (negative X rotation bends forearm forward/up)
  const targetElbowX = -(Math.PI - Math.acos(cosElbow));

  // Aim shoulder downward vector (0, -1, 0) toward target direction + upward elbow lift
  const horiz = Math.hypot(dir.x, dir.z);
  const pitchFromDown = Math.atan2(dir.z, -dir.y);
  const rollFromSide = Math.atan2(dir.x, Math.max(0.08, Math.hypot(dir.y, dir.z)));
  const targetShoulderX = -(pitchFromDown - shoulderOffset * 0.48);
  const targetShoulderZ = side === 'left' ? Math.max(-0.6, Math.min(0.4, rollFromSide)) : Math.min(0.6, Math.max(-0.4, rollFromSide));
  const targetShoulderY = side === 'left' ? Math.min(0.5, horiz * 0.22) : -Math.min(0.5, horiz * 0.22);

  const dampSpeed = 16;
  arm.rotation.x = THREE.MathUtils.damp(arm.rotation.x, THREE.MathUtils.lerp(arm.rotation.x, targetShoulderX, w), dampSpeed, dt);
  arm.rotation.z = THREE.MathUtils.damp(arm.rotation.z, THREE.MathUtils.lerp(arm.rotation.z, targetShoulderZ, w), dampSpeed, dt);
  arm.rotation.y = THREE.MathUtils.damp(arm.rotation.y, THREE.MathUtils.lerp(arm.rotation.y, targetShoulderY, w), dampSpeed, dt);
  elbow.rotation.x = THREE.MathUtils.damp(elbow.rotation.x, THREE.MathUtils.lerp(elbow.rotation.x, targetElbowX, w), dampSpeed, dt);
}

/**
 * Applies procedural interaction pose + optional 2-bone IK overlay for Player & NPC actions.
 */
export function applyInteractionArmPose(
  rig: ArticulatedHumanRig,
  actionName: string,
  progress01: number,
  usesTwoHands: boolean,
  dt: number,
  elapsed: number,
  handTargetLocal?: [number, number, number]
): void {
  const pulse = Math.sin(progress01 * Math.PI);
  const spd = 14;

  // Base carry or action IK target
  if (actionName === 'PickupLow') {
    rig.hipsGroup.position.y = THREE.MathUtils.damp(rig.hipsGroup.position.y, 0.62 - 0.16 * pulse, spd, dt);
    rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, 0.34 * pulse, spd, dt);
    solveAndApplyArmIK(rig, 'right', handTargetLocal ?? [0.18, 0.56, 0.36], 0.95, dt);
    return;
  }

  if (actionName === 'PickupMid' || actionName === 'PickupHigh' || actionName === 'ReachForObject') {
    const reachY = actionName === 'PickupHigh' ? 1.32 : 1.02;
    rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, 0.14 * pulse, spd, dt);
    solveAndApplyArmIK(rig, 'right', handTargetLocal ?? [0.22, reachY, 0.42], 0.95, dt);
    if (usesTwoHands) {
      solveAndApplyArmIK(rig, 'left', [-0.22, reachY, 0.42], 0.95, dt);
    }
    return;
  }

  if (actionName === 'PlaceOnSurface' || actionName === 'DropItem' || actionName === 'HandoverDrink' || actionName === 'ReceiveDrink') {
    const ext = Math.sin(Math.min(1, progress01 * 1.15) * Math.PI);
    const ty = actionName === 'DropItem' ? 0.68 : 1.04;
    solveAndApplyArmIK(rig, 'right', [0.2, ty, 0.32 + 0.16 * ext], 0.96, dt);
    if (usesTwoHands) {
      solveAndApplyArmIK(rig, 'left', [-0.2, ty, 0.32 + 0.16 * ext], 0.96, dt);
    }
    return;
  }

  if (actionName === 'OperateGrinder' || actionName === 'OperateEspresso' || actionName === 'SteamMilk' || actionName === 'PourDrink') {
    const jitter = Math.sin(elapsed * 18) * 0.03;
    rig.torsoGroup.rotation.x = THREE.MathUtils.damp(rig.torsoGroup.rotation.x, 0.08, spd, dt);
    solveAndApplyArmIK(rig, 'right', [0.2, 1.06 + jitter, 0.42], 0.95, dt);
    solveAndApplyArmIK(rig, 'left', [-0.2, 1.04 - jitter, 0.38], 0.85, dt);
    return;
  }

  if (actionName === 'OpenDoor' || actionName === 'CloseDoor') {
    const sweep = actionName === 'OpenDoor' ? -0.18 * pulse : 0.18 * pulse;
    solveAndApplyArmIK(rig, 'right', [0.22 + sweep, 1.02, 0.42], 0.95, dt);
    return;
  }

  if (actionName === 'CarryOneHand' || actionName === 'CarryTwoHands') {
    solveAndApplyArmIK(rig, 'right', [0.22, 1.01, 0.34], 0.95, dt);
    if (usesTwoHands || actionName === 'CarryTwoHands') {
      solveAndApplyArmIK(rig, 'left', [-0.22, 1.01, 0.34], 0.95, dt);
    } else {
      rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.12, spd, dt);
    }
    return;
  }

  if (actionName === 'SipDrink' || actionName === 'InspectDrink') {
    const lift = actionName === 'SipDrink' ? Math.sin(progress01 * Math.PI) : 0.6;
    solveAndApplyArmIK(rig, 'right', [0.16, 1.04 + lift * 0.24, 0.34 - lift * 0.06], 0.95, dt);
    return;
  }

  if (actionName === 'PayTapCard' || actionName === 'PayHandCash' || actionName === 'OrderPoint') {
    const reach = Math.sin(progress01 * Math.PI);
    solveAndApplyArmIK(rig, 'right', [0.16, 1.06 + 0.06 * reach, 0.38 + 0.08 * reach], 0.92, dt);
    return;
  }

  if (actionName === 'GreetNod' || actionName === 'WaveGoodbye') {
    const wave = Math.sin(elapsed * 8) * 0.08;
    solveAndApplyArmIK(rig, 'right', [0.26 + wave, 1.28, 0.24], 0.9, dt);
    return;
  }

  // Gentle elbow relaxation when idle/walking without IK
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, -0.14, 10, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, -0.14, 10, dt);
}

