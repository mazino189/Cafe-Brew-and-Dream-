import * as THREE from 'three';
import { CafeTextureSet } from '../cafe3d/textures';
import { getRotatedFootprint } from '../city/cityWorldData';
import {
  ConstructedBuildingRecord,
  ConstructedRoadRecord,
  LandPlotState,
  PlacedDecorationRecord,
  PlacementValidationStatus,
} from '../city/types';
import { CityTextureSet } from './cityTextures';

/**
 * Procedural 3D Modular Builders for Buildings, Roads, Decorations, Land Plots & Placement Ghost
 */
export function buildModularBuildingGroup(
  rec: ConstructedBuildingRecord,
  cafeTextures: CafeTextureSet,
  cityTextures: CityTextureSet,
  enableShadows: boolean
): THREE.Group {
  const root = new THREE.Group();
  root.position.set(rec.center[0], 0, rec.center[1]);
  root.rotation.y = (rec.rotationDeg * Math.PI) / 180;

  const [w, baseH, d] = rec.size;
  const effectiveH = baseH + (rec.level - 1) * 1.45;

  // Invisible Layer-1 Picking Proxy (in local unrotated space matching group rotation)
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(w, Math.max(2.6, effectiveH), d),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.set(0, Math.max(1.3, effectiveH / 2), 0);
  proxy.layers.set(1);
  proxy.userData = { pickType: 'constructed_building', buildingId: rec.buildingId };
  root.add(proxy);

  // Foundation Plinth (shared across constructing & operational)
  const matPlinth = new THREE.MeshStandardMaterial({ color: 0xb5a692, roughness: 0.88 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.24, d + 0.35), matPlinth);
  plinth.position.y = 0.12;
  plinth.receiveShadow = enableShadows;
  root.add(plinth);

  // Active Construction Site Mesh (Timber Scaffold + Progress Framing)
  if (rec.status === 'constructing') {
    const progress =
      1 - Math.max(0, Math.min(1, rec.buildRemainingSeconds / Math.max(0.5, rec.buildDurationSeconds)));
    const matWood = new THREE.MeshStandardMaterial({ map: cafeTextures.woodGrain, roughness: 0.72 });
    const matTarp = new THREE.MeshStandardMaterial({ color: 0xd9824b, roughness: 0.75 });

    const coreH = Math.max(0.6, (baseH - 0.5) * Math.max(0.25, progress));
    const coreWall = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, coreH, d * 0.86),
      new THREE.MeshStandardMaterial({ color: rec.facadeHex, roughness: 0.85 })
    );
    coreWall.position.y = 0.24 + coreH / 2;
    coreWall.castShadow = enableShadows;
    root.add(coreWall);

    // Corner Timber Scaffold Poles
    const poleGeo = new THREE.CylinderGeometry(0.07, 0.08, baseH + 0.5, 6);
    [
      [-w / 2 + 0.15, -d / 2 + 0.15],
      [w / 2 - 0.15, -d / 2 + 0.15],
      [-w / 2 + 0.15, d / 2 - 0.15],
      [w / 2 - 0.15, d / 2 - 0.15],
    ].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(poleGeo, matWood);
      pole.position.set(px, (baseH + 0.5) / 2 + 0.2, pz);
      root.add(pole);
    });

    const banner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.75, 0.55, 0.12), matTarp);
    banner.position.set(0, baseH * 0.65, d / 2 - 0.05);
    root.add(banner);
    return root;
  }

  // Recreation Plaza / Park / Playground / Fountain
  if (rec.category === 'Recreation') {
    const lawnMat = new THREE.MeshStandardMaterial({
      map: cityTextures.parkGrass,
      roughness: 0.88,
    });
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.14, d - 0.2), lawnMat);
    lawn.position.y = 0.26;
    lawn.receiveShadow = enableShadows;
    root.add(lawn);

    if (rec.blueprintId === 'bp_fountain_mod') {
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 1.9, 0.45, 20),
        new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.55 })
      );
      basin.position.y = 0.52;
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(1.45, 1.45, 0.38, 18),
        new THREE.MeshStandardMaterial({ color: 0x5ca4b8, roughness: 0.16, metalness: 0.25 })
      );
      water.position.y = 0.6;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.38, 1.25, 12),
        new THREE.MeshStandardMaterial({ color: 0xd9cbb6, roughness: 0.5 })
      );
      spire.position.y = 1.05;
      root.add(basin, water, spire);
    } else if (rec.blueprintId === 'bp_playground_mod') {
      const matFrame = new THREE.MeshStandardMaterial({ color: 0xd9824b, roughness: 0.4 });
      const matMetal = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.4, metalness: 0.65 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), matFrame);
      bar.position.set(0, 2.2, 0);
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.0, 8), matMetal);
      legL.position.set(-1.2, 1.2, 0);
      const legR = legL.clone();
      legR.position.set(1.2, 1.2, 0);
      const slide = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 2.2), matFrame);
      slide.position.set(1.7, 1.0, 0.6);
      slide.rotation.x = 0.48;
      root.add(bar, legL, legR, slide);
    } else {
      // Park / Community Pavilion
      const matWood = new THREE.MeshStandardMaterial({ map: cafeTextures.woodGrain, roughness: 0.65 });
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.6), matWood);
      bench.position.set(-w * 0.24, 0.52, d * 0.2);
      const treeTrunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b442b, roughness: 0.85 })
      );
      treeTrunk.position.set(w * 0.22, 1.0, -d * 0.18);
      const canopy = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.05, 1),
        new THREE.MeshStandardMaterial({ color: 0x4c8249, roughness: 0.72 })
      );
      canopy.position.set(w * 0.22, 2.2, -d * 0.18);
      root.add(bench, treeTrunk, canopy);
    }

    if (rec.level >= 2) {
      const lampPost = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x2f2d2c, roughness: 0.45, metalness: 0.7 })
      );
      lampPost.position.set(-w * 0.34, 1.5, -d * 0.3);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xffe49d, emissive: 0xffae42, emissiveIntensity: 0.7 })
      );
      bulb.position.set(-w * 0.34, 2.85, -d * 0.3);
      root.add(lampPost, bulb);
    }
    return root;
  }

  // Standard Building Architectural Assembly (Primary Massing + Roof + Trim + Level Upgrades)
  const matFacade = new THREE.MeshStandardMaterial({ color: rec.facadeHex, roughness: 0.76 });
  const matRoof = new THREE.MeshStandardMaterial({ color: rec.roofHex, roughness: 0.62 });
  const matWood = new THREE.MeshStandardMaterial({ map: cafeTextures.woodGrain, roughness: 0.62 });
  const matGlass = new THREE.MeshStandardMaterial({
    map: cityTextures.windowFacadeLit,
    emissive: 0xffc66d,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.25,
  });

  const bodyH = effectiveH - 0.65;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, bodyH, d), matFacade);
  body.position.y = bodyH / 2 + 0.24;
  body.castShadow = enableShadows;
  body.receiveShadow = enableShadows;
  root.add(body);

  // Roof Crown + Pitched Peak
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 0.48, 0.42, d + 0.48), matRoof);
  eave.position.y = effectiveH - 0.25;
  eave.castShadow = enableShadows;
  root.add(eave);

  if (rec.category === 'Residential' || rec.subCategory === 'bakery' || rec.subCategory === 'city_hall') {
    const pitch = new THREE.Mesh(
      new THREE.ConeGeometry(Math.min(w, d) * 0.54, 1.35, 4),
      matRoof
    );
    pitch.position.y = effectiveH + 0.62;
    pitch.rotation.y = Math.PI / 4;
    pitch.castShadow = enableShadows;
    root.add(pitch);
  }

  // Front Entrance Door & Steps
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.15, 0.16), matWood);
  door.position.set(0, 1.32, d / 2 + 0.04);
  root.add(door);

  // Recessed Window Bays across Levels
  const numFloors = rec.level >= 2 || effectiveH > 6.0 ? 2 : 1;
  for (let fl = 0; fl < numFloors; fl++) {
    const wy = 1.9 + fl * 2.4;
    [-w * 0.28, w * 0.28].forEach((wx) => {
      if (fl === 0 && Math.abs(wx) < 1.0) return;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), matGlass);
      win.position.set(wx, wy, d / 2 + 0.05);
      root.add(win);
    });
  }

  // Storefront / Civic Awning & Name Sign
  if (rec.awningHex !== undefined) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.78, 0.18, 1.25),
      new THREE.MeshStandardMaterial({ color: rec.awningHex, roughness: 0.5 })
    );
    awning.position.set(0, 2.65, d / 2 + 0.6);
    awning.rotation.x = 0.24;
    awning.castShadow = enableShadows;
    root.add(awning);
  }

  const signBg = `#${new THREE.Color(rec.awningHex ?? rec.roofHex).getHexString()}`;
  const signTex = cityTextures.makeSignTexture(
    rec.name.toUpperCase(),
    `Cấp ${rec.level} · ${rec.category === 'Commercial' ? 'Đang kinh doanh' : rec.category === 'Residential' ? 'Khu nhà ở' : 'Tiện ích'}`,
    signBg
  );
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(w * 0.82, 4.4), 0.9, 0.14),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  sign.position.set(0, 3.3, d / 2 + 0.09);
  root.add(sign);

  // Level 2 Extension: Front Balcony / Planter Box
  if (rec.level >= 2) {
    const balc = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, 0.18, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.7 })
    );
    balc.position.set(0, 3.85, d / 2 + 0.45);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.56, 0.42, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.5 })
    );
    rail.position.set(0, 4.14, d / 2 + 0.9);
    root.add(balc, rail);
  }

  // Level 3 Extension: Rooftop Terrace / Garden Planters
  if (rec.level >= 3) {
    const planter = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.6, 0.35, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x39693b, roughness: 0.72 })
    );
    planter.position.set(0, effectiveH + 0.12, d * 0.24);
    root.add(planter);
  }

  return root;
}

export function buildModularRoadGroup(
  road: ConstructedRoadRecord,
  cafeTextures: CafeTextureSet,
  cityTextures: CityTextureSet,
  enableShadows: boolean
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(road.center[0], 0, road.center[1]);
  g.rotation.y = (road.rotationDeg * Math.PI) / 180;

  const [rw, rd] = road.size;
  const isSidewalk = road.kind === 'sidewalk_path';

  const baseMat = isSidewalk
    ? new THREE.MeshStandardMaterial({ map: cafeTextures.sidewalkBrick, roughness: 0.85 })
    : new THREE.MeshStandardMaterial({ map: cityTextures.asphaltRoad, roughness: 0.88 });

  const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.05, rd), baseMat);
  slab.position.y = -0.02;
  slab.receiveShadow = enableShadows;
  g.add(slab);

  const matWhite = new THREE.MeshStandardMaterial({
    color: 0xf6f0e4,
    roughness: 0.68,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  if (road.kind === 'main_straight' || road.kind === 'secondary_straight' || road.kind === 'residential_road') {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(rw * 0.55, 0.18), matWhite);
    dash.rotation.x = -Math.PI / 2;
    dash.position.y = 0.01;
    g.add(dash);
  } else if (road.kind === 'corner') {
    const seg1 = new THREE.Mesh(new THREE.PlaneGeometry(rw * 0.42, 0.18), matWhite);
    seg1.rotation.x = -Math.PI / 2;
    seg1.position.set(rw * 0.2, 0.01, 0);
    const seg2 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, rd * 0.42), matWhite);
    seg2.rotation.x = -Math.PI / 2;
    seg2.position.set(0, 0.01, -rd * 0.2);
    g.add(seg1, seg2);
  } else if (road.kind === 't_junction' || road.kind === 'cross_intersection') {
    const hLine = new THREE.Mesh(new THREE.PlaneGeometry(rw * 0.72, 0.18), matWhite);
    hLine.rotation.x = -Math.PI / 2;
    hLine.position.y = 0.01;
    const vLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, rd * 0.72), matWhite);
    vLine.rotation.x = -Math.PI / 2;
    vLine.position.y = 0.01;
    g.add(hLine, vLine);
  } else if (road.kind === 'crosswalk') {
    for (let s = -1.6; s <= 1.6; s += 0.8) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.45, rd * 0.7), matWhite);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(s, 0.012, 0);
      g.add(stripe);
    }
  } else if (road.kind === 'parking_area') {
    for (let sx = -rw * 0.32; sx <= rw * 0.32; sx += rw * 0.32) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, rd * 0.72), matWhite);
      line.rotation.x = -Math.PI / 2;
      line.position.set(sx, 0.012, 0);
      g.add(line);
    }
  }

  // Layer-1 hit proxy
  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(rw, 0.35, rd),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.y = 0.15;
  proxy.layers.set(1);
  proxy.userData = { pickType: 'constructed_road', roadId: road.roadId };
  g.add(proxy);

  return g;
}

export function buildDecorationGroup(
  deco: PlacedDecorationRecord,
  cafeTextures: CafeTextureSet
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(deco.center[0], 0, deco.center[1]);
  g.rotation.y = (deco.rotationDeg * Math.PI) / 180;

  const matWood = new THREE.MeshStandardMaterial({ map: cafeTextures.woodGrain, roughness: 0.65 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x2f2d2c, roughness: 0.45, metalness: 0.7 });

  if (deco.kind === 'lamp') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 3.3, 8), matMetal);
    pole.position.y = 1.65;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe49d, emissive: 0xffae42, emissiveIntensity: 0.9 })
    );
    bulb.position.y = 3.38;
    g.add(pole, bulb);
  } else if (deco.kind === 'bench') {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.52), matWood);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 0.1), matWood);
    back.position.set(0, 0.72, -0.2);
    g.add(seat, back);
  } else if (deco.kind === 'tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 1.8, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b442b, roughness: 0.85 })
    );
    trunk.position.y = 0.9;
    const canopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.2, 1),
      new THREE.MeshStandardMaterial({ color: 0x4c8249, roughness: 0.72 })
    );
    canopy.position.y = 2.4;
    g.add(trunk, canopy);
  } else if (deco.kind === 'planter') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.65), matWood);
    box.position.y = 0.21;
    const leaves = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.28, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.75 })
    );
    leaves.position.y = 0.5;
    const blooms = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe86f86, roughness: 0.6 })
    );
    blooms.position.set(0.35, 0.68, 0);
    g.add(box, leaves, blooms);
  } else if (deco.kind === 'umbrella') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 8), matMetal);
    pole.position.y = 1.1;
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.15, 0.42, 10),
      new THREE.MeshStandardMaterial({ color: 0x39693b, roughness: 0.55 })
    );
    canopy.position.y = 2.25;
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), matWood);
    tbl.position.y = 0.76;
    g.add(pole, canopy, tbl);
  } else {
    // signpost
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 8), matWood);
    post.position.y = 0.95;
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.34, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.55 })
    );
    board.position.set(0.15, 1.65, 0);
    g.add(post, board);
  }

  const proxy = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.0, 1.4),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  proxy.position.y = 1.0;
  proxy.layers.set(1);
  proxy.userData = { pickType: 'decoration', decorationId: deco.decorationId };
  g.add(proxy);

  return g;
}

export function buildLandPlotOverlays(
  plots: Record<string, LandPlotState>
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'LandPlotOverlays';

  for (const plot of Object.values(plots)) {
    const w = plot.bounds.maxX - plot.bounds.minX;
    const d = plot.bounds.maxZ - plot.bounds.minZ;
    const cx = (plot.bounds.minX + plot.bounds.maxX) / 2;
    const cz = (plot.bounds.minZ + plot.bounds.maxZ) / 2;

    const color = plot.occupyingBuildingId
      ? 0x8a57ea
      : plot.owned
      ? 0x39693b
      : 0xd9824b;

    const lineMat = new THREE.LineBasicMaterial({ color });
    const pts = [
      new THREE.Vector3(-w / 2, 0.06, -d / 2),
      new THREE.Vector3(w / 2, 0.06, -d / 2),
      new THREE.Vector3(w / 2, 0.06, d / 2),
      new THREE.Vector3(-w / 2, 0.06, d / 2),
      new THREE.Vector3(-w / 2, 0.06, -d / 2),
    ];
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const border = new THREE.Line(lineGeo, lineMat);
    border.position.set(cx, 0, cz);
    group.add(border);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: plot.owned ? 0.14 : 0.1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(cx, 0.035, cz);
    pad.layers.set(1);
    pad.userData = { pickType: 'land_plot', plotId: plot.plotId };
    group.add(pad);
  }

  return group;
}

export interface PlacementGhostHandle {
  group: THREE.Group;
  update: (
    center: [number, number],
    size: [number, number, number],
    rotationDeg: number,
    status: PlacementValidationStatus
  ) => void;
}

export function createPlacementGhostPreview(): PlacementGhostHandle {
  const group = new THREE.Group();
  group.visible = false;

  const boxMat = new THREE.MeshBasicMaterial({
    color: 0x39693b,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), boxMat);
  group.add(boxMesh);

  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), arrowMat);
  arrow.rotation.x = Math.PI / 2;
  group.add(arrow);

  const update = (
    center: [number, number],
    size: [number, number, number],
    rotationDeg: number,
    status: PlacementValidationStatus
  ) => {
    const colorHex =
      status === 'valid' ? 0x39693b : status === 'warning' ? 0xe09f24 : 0xc84b31;
    boxMat.color.setHex(colorHex);
    const rotSize = getRotatedFootprint(size, rotationDeg);
    group.position.set(center[0], 0.05, center[1]);
    boxMesh.scale.set(rotSize[0], Math.max(0.4, size[1]), rotSize[2]);
    boxMesh.position.y = Math.max(0.2, size[1] / 2);

    const rad = (rotationDeg * Math.PI) / 180;
    const frontDist = rotSize[2] / 2 + 0.7;
    arrow.position.set(Math.sin(rad) * frontDist, 0.35, Math.cos(rad) * frontDist);
    arrow.rotation.set(Math.PI / 2, 0, -rad);
  };

  return { group, update };
}
