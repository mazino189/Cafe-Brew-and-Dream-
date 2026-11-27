import * as THREE from 'three';
import { PhysicalWorldItem } from './types';

/**
 * Multi-part procedural 3D physical prop meshes (`3..12` distinct primitives per item)
 * supporting dynamic liquid fill level (`contentsMl / maxMl`), ceramic rims, pastries, crates, and tools.
 */
export function buildPhysicalItemMesh(item: PhysicalWorldItem): THREE.Group {
  const g = new THREE.Group();
  g.name = `Prop_${item.itemId}`;

  const matCeramic = new THREE.MeshStandardMaterial({ color: 0xfaf4ea, roughness: 0.25 });
  const matWood = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.65 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0xc2c7cc, roughness: 0.28, metalness: 0.8 });

  if (item.kind === 'cup_empty' || item.kind === 'cup_ground' || item.kind === 'drink_cup') {
    // 1. Saucer + Cup + Handle + Liquid + Foam/Topping
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.014, 14), matCeramic);
    saucer.position.y = 0.007;

    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.044, 0.115, 14), matCeramic);
    cupBody.position.y = 0.068;

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 10, Math.PI), matCeramic);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.056, 0.072, 0);

    g.add(saucer, cupBody, handle);

    // Dynamic liquid fill level
    const fillRatio =
      item.maxMl > 0
        ? Math.max(0.08, Math.min(1, item.contentsMl / item.maxMl))
        : item.brewStage === 'ground_dosed'
        ? 0.22
        : 0;
    if (fillRatio > 0) {
      let liquidHex = 0x5c3419;
      if (item.recipeId === 'recipe_bac_xiu') liquidHex = 0xe8d0aa;
      else if (item.recipeId === 'recipe_cf_trung') liquidHex = 0xf4c85b;
      else if (item.recipeId === 'recipe_tra_dao') liquidHex = 0xd97329;
      else if (item.recipeId === 'recipe_cf_den_phin') liquidHex = 0x2b170c;

      const h = 0.092 * fillRatio;
      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.051, 0.044, h, 12),
        new THREE.MeshStandardMaterial({ color: liquidHex, roughness: 0.3 })
      );
      liquid.position.y = 0.025 + h / 2;
      liquid.name = 'LiquidFill';
      g.add(liquid);

      if (item.brewStage === 'finished_drink') {
        const straw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.005, 0.005, 0.16, 6),
          new THREE.MeshStandardMaterial({ color: 0x39693b, roughness: 0.4 })
        );
        straw.position.set(0.018, 0.11, 0);
        straw.rotation.z = -0.18;
        g.add(straw);
      }
    }
    return g;
  }

  if (item.kind === 'pastry_plate') {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.016, 14), matCeramic);
    plate.position.y = 0.008;
    const pastry = new THREE.Mesh(
      new THREE.TorusGeometry(0.052, 0.024, 8, 12, Math.PI * 1.35),
      new THREE.MeshStandardMaterial({ color: 0xd48e37, roughness: 0.65 })
    );
    pastry.rotation.x = Math.PI / 2;
    pastry.position.y = 0.032;
    const glaze = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.01, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xf4d26a, roughness: 0.45 })
    );
    glaze.position.set(0, 0.048, 0.02);
    g.add(plate, pastry, glaze);
    return g;
  }

  if (item.kind === 'milk_bottle') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.055, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.25 })
    );
    base.position.y = 0.08;
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.05, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0xfaf7f0, roughness: 0.25 })
    );
    neck.position.y = 0.19;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.031, 0.031, 0.024, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b6ea5, roughness: 0.4 })
    );
    cap.position.y = 0.23;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.054, 0.054, 0.07, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x5c8b5e, roughness: 0.5 })
    );
    label.position.y = 0.085;
    g.add(base, neck, cap, label);
    return g;
  }

  if (item.kind === 'serving_tray') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.022, 0.26), matWood);
    board.position.y = 0.011;
    const rimFront = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.035, 0.018), matWood);
    rimFront.position.set(0, 0.024, 0.125);
    const rimBack = rimFront.clone();
    rimBack.position.z = -0.125;
    const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.14), matMetal);
    handleL.position.set(-0.185, 0.032, 0);
    const handleR = handleL.clone();
    handleR.position.x = 0.185;
    g.add(board, rimFront, rimBack, handleL, handleR);
    return g;
  }

  if (item.kind === 'cleaning_cloth') {
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.028, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x4b93c8, roughness: 0.88 })
    );
    cloth.position.y = 0.014;
    const fold = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.02, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x7bc0ef, roughness: 0.85 })
    );
    fold.position.set(0.01, 0.032, 0);
    const scrub = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.018, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xf0c954, roughness: 0.9 })
    );
    scrub.position.set(-0.02, 0.042, 0.01);
    g.add(cloth, fold, scrub);
    return g;
  }

  // Repair wrench / fallback tool
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.018, 0.26), matMetal);
  shaft.position.y = 0.014;
  const jawA = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.022, 0.045), matMetal);
  jawA.position.set(0, 0.016, 0.12);
  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.044, 0.024, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xc84b31, roughness: 0.6 })
  );
  grip.position.set(0, 0.016, -0.06);
  g.add(shaft, jawA, grip);
  return g;
}

export function buildHingedDoorMesh(labelWidth = 1.25): THREE.Group {
  const pivot = new THREE.Group();
  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(labelWidth, 2.25, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.6 })
  );
  leaf.position.set(labelWidth / 2, 1.125, 0);

  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(labelWidth * 0.64, 1.05, 0.095),
    new THREE.MeshStandardMaterial({ color: 0xfff5e4, transparent: true, opacity: 0.45, roughness: 0.15 })
  );
  glass.position.set(labelWidth / 2, 1.48, 0);

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 0.85 })
  );
  handle.position.set(labelWidth - 0.16, 1.05, 0.06);

  pivot.add(leaf, glass, handle);
  return pivot;
}

export function buildSpillDecalMesh(): THREE.Group {
  const g = new THREE.Group();
  const puddle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.012, 16),
    new THREE.MeshStandardMaterial({
      color: 0x3b2112,
      roughness: 0.18,
      metalness: 0.1,
      transparent: true,
      opacity: 0.82,
    })
  );
  puddle.position.y = 0.01;
  const droplet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.012, 12),
    new THREE.MeshStandardMaterial({ color: 0x4b2a17, roughness: 0.2 })
  );
  droplet.position.set(0.36, 0.01, 0.22);
  g.add(puddle, droplet);
  return g;
}

export function buildStorageCrateMesh(accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.56, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x8d633d, roughness: 0.82 })
  );
  box.position.y = 0.28;
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.06, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.72 })
  );
  lid.position.y = 0.58;
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.18, 0.54),
    new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.45 })
  );
  stripe.position.y = 0.32;
  g.add(box, lid, stripe);
  return g;
}
