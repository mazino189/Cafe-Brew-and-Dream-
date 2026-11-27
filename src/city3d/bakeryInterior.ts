import * as THREE from 'three';
import { buildCharacterActorRig, CharacterActorRig, updateFaceExpression } from '../cafe3d/characterRig';
import { CafeTextureSet } from '../cafe3d/textures';

export interface BakeryInteriorHandle {
  interiorGroup: THREE.Group;
  bakerRig: CharacterActorRig;
  hearthLight: THREE.PointLight;
  update: (elapsed: number, dt: number) => void;
}

/**
 * Procedural 3D Interior for Tiệm Bánh Bơ Pháp (bld_bakery at [-10.0, 0, -1.2])
 * Matches exact world coordinates so player steps cleanly inside without coordinate warping.
 */
export function buildBakeryInterior(
  cafeTextures: CafeTextureSet,
  enableShadows: boolean
): BakeryInteriorHandle {
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'BakeryInterior_bld_bakery';
  interiorGroup.position.set(-10.0, 0, -1.2);
  interiorGroup.visible = false;

  const matFloor = new THREE.MeshStandardMaterial({
    map: cafeTextures.floorTile,
    color: 0xf7ebd9,
    roughness: 0.55,
  });
  const matWall = new THREE.MeshStandardMaterial({
    color: 0xf6e6ce,
    roughness: 0.85,
  });
  const matWood = new THREE.MeshStandardMaterial({
    map: cafeTextures.woodGrain,
    roughness: 0.6,
  });
  const matDarkWood = new THREE.MeshStandardMaterial({
    map: cafeTextures.darkWood,
    roughness: 0.5,
  });
  const matBrick = new THREE.MeshStandardMaterial({
    color: 0xb85236,
    roughness: 0.82,
  });
  const matCroissant = new THREE.MeshStandardMaterial({
    color: 0xd9943d,
    roughness: 0.62,
  });

  // Interior Floor (6.0m x 6.4m)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.08, 6.4), matFloor);
  floor.position.set(0, -0.02, 0);
  floor.receiveShadow = enableShadows;
  interiorGroup.add(floor);

  // Back + Left + Right Cutaway Walls (Front stays open-cutaway on +Z for clear interior camera framing)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.3, 0.2), matWall);
  backWall.position.set(0, 1.65, -3.1);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.3, 6.4), matWall);
  leftWall.position.set(-2.9, 1.65, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.3, 6.4), matWall);
  rightWall.position.set(2.9, 1.65, 0);
  interiorGroup.add(backWall, leftWall, rightWall);

  // Brick Wood-Fired Baking Oven in Back-Left
  const ovenGroup = new THREE.Group();
  ovenGroup.position.set(-1.7, 0, -2.35);
  const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.0), matBrick);
  ovenBase.position.y = 0.55;
  const ovenDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    matBrick
  );
  ovenDome.position.y = 1.1;
  const hearthGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.44, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0xffa640,
      emissive: 0xff6a1a,
      emissiveIntensity: 1.4,
      roughness: 0.3,
    })
  );
  hearthGlow.position.set(0, 0.85, 0.48);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.5, 10), matDarkWood);
  chimney.position.set(0, 2.15, -0.1);
  ovenGroup.add(ovenBase, ovenDome, hearthGlow, chimney);
  interiorGroup.add(ovenGroup);

  const hearthLight = new THREE.PointLight(0xff9b42, 1.35, 8, 1.5);
  hearthLight.position.set(-1.7, 1.2, -1.6);
  interiorGroup.add(hearthLight);

  // Wooden Bread Racks on Back-Right
  const rack = new THREE.Group();
  rack.position.set(1.3, 0, -2.55);
  const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 0.48), matDarkWood);
  rackFrame.position.y = 1.0;
  rack.add(rackFrame);
  for (let row = 0; row < 3; row++) {
    for (let col = -0.65; col <= 0.65; col += 0.65) {
      const loaf = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 4, 8), matCroissant);
      loaf.rotation.z = Math.PI / 2;
      loaf.position.set(col, 0.6 + row * 0.52, 0.24);
      rack.add(loaf);
    }
  }
  interiorGroup.add(rack);

  // Central Glass Pastry Display Counter (center of Bakery at local z = -0.55 -> world z = -1.75)
  const counterGroup = new THREE.Group();
  counterGroup.position.set(0, 0, -0.55);
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.95, 0.82), matWood);
  counterBody.position.y = 0.475;
  counterBody.castShadow = enableShadows;
  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.7, 0.06, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xfaf6f0, roughness: 0.25 })
  );
  counterTop.position.y = 0.98;
  const glassHood = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.48, 0.62),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.1,
      depthWrite: false,
    })
  );
  glassHood.position.set(-0.35, 1.25, 0.04);
  glassHood.renderOrder = 2;
  counterGroup.add(counterBody, counterTop, glassHood);

  for (let cx = -1.1; cx <= 0.4; cx += 0.5) {
    const cr = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.042, 8, 12, Math.PI * 1.25),
      matCroissant
    );
    cr.rotation.x = Math.PI / 2;
    cr.position.set(cx, 1.07, 0.05);
    counterGroup.add(cr);
  }
  interiorGroup.add(counterGroup);

  // Layer-1 Interactive Hit Proxy for Pastry Display Counter
  const counterProxy = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.5, 1.0),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  counterProxy.position.set(0, 0.75, -0.55);
  counterProxy.layers.set(1);
  counterProxy.userData = { pickType: 'interactable', interactableId: 'int_bakery_counter' };
  interiorGroup.add(counterProxy);

  // Baker Bảo Châu behind counter
  const bakerRig = buildCharacterActorRig(
    'baker_bao_chau',
    'npc_mai_anh',
    cafeTextures.contactShadow,
    enableShadows
  );
  bakerRig.root.position.set(0.3, 0, -1.4);
  bakerRig.root.rotation.y = 0;
  bakerRig.hitProxy.userData = { pickType: 'citizen', citizenId: 'cit_bao_chau_baker' };
  interiorGroup.add(bakerRig.root);

  // Exit Doormat near local z = +2.7 -> world z = +1.5
  const exitMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.04, 0.85),
    new THREE.MeshStandardMaterial({ color: 0x39693b, roughness: 0.85 })
  );
  exitMat.position.set(0, 0.03, 2.7);
  interiorGroup.add(exitMat);

  return {
    interiorGroup,
    bakerRig,
    hearthLight,
    update: (elapsed: number, dt: number) => {
      hearthLight.intensity = 1.25 + Math.sin(elapsed * 7.2) * 0.16;
      bakerRig.primary.torsoGroup.position.y = Math.sin(elapsed * 2.1) * 0.015;
      updateFaceExpression(bakerRig.primary.face, 'delighted', dt, elapsed);
    },
  };
}
