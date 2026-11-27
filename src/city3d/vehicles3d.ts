import * as THREE from 'three';
import { VehicleEntity } from '../city/types';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  headlightsMat: THREE.MeshStandardMaterial;
}

/**
 * Multi-part procedural 3D vehicles (Car, Delivery Van, City Bus, Scooter)
 * Grounded at bottom-center pivot y = 0.
 */
export function buildVehicleRig(veh: VehicleEntity, enableShadows: boolean): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const matBody = new THREE.MeshStandardMaterial({
    color: veh.colorHex,
    roughness: 0.34,
    metalness: 0.25,
  });
  const matRoof = new THREE.MeshStandardMaterial({
    color: 0xfaf6f0,
    roughness: 0.45,
    metalness: 0.1,
  });
  const matGlass = new THREE.MeshStandardMaterial({
    color: 0x3b5870,
    roughness: 0.18,
    metalness: 0.55,
  });
  const matTire = new THREE.MeshStandardMaterial({
    color: 0x222020,
    roughness: 0.85,
    metalness: 0.05,
  });
  const matHub = new THREE.MeshStandardMaterial({
    color: 0xd9d4cc,
    roughness: 0.25,
    metalness: 0.78,
  });
  const headlightsMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd770,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  const addWheel = (x: number, y: number, z: number, radius: number, width: number) => {
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, width, 14),
      matTire
    );
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    tire.castShadow = enableShadows;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 10),
      matHub
    );
    tire.add(hub);
    group.add(tire);
    wheels.push(tire);
  };

  if (veh.kind === 'bus') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.55, 5.4), matBody);
    chassis.position.y = 1.05;
    chassis.castShadow = enableShadows;
    group.add(chassis);

    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.32, 5.44), matRoof);
    roofBand.position.y = 1.88;
    group.add(roofBand);

    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.62, 4.4), matGlass);
    sideWin.position.y = 1.35;
    group.add(sideWin);

    const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 0.12), matGlass);
    frontWin.position.set(0, 1.35, 2.7);
    group.add(frontWin);

    [-0.68, 0.68].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.08), headlightsMat);
      hl.position.set(hx, 0.58, 2.72);
      group.add(hl);
    });

    [1.65, -1.65].forEach((wz) => {
      addWheel(-1.02, 0.38, wz, 0.38, 0.24);
      addWheel(1.02, 0.38, wz, 0.38, 0.24);
    });
  } else if (veh.kind === 'delivery_van') {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.35, 2.55), matRoof);
    cargo.position.set(0, 1.02, -0.55);
    cargo.castShadow = enableShadows;
    group.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.05, 1.25), matBody);
    cab.position.set(0, 0.85, 1.25);
    cab.castShadow = enableShadows;
    group.add(cab);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.12), matGlass);
    ws.position.set(0, 1.08, 1.86);
    ws.rotation.x = -0.18;
    group.add(ws);

    [-0.58, 0.58].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), headlightsMat);
      hl.position.set(hx, 0.52, 1.9);
      group.add(hl);
    });

    [1.2, -1.1].forEach((wz) => {
      addWheel(-0.88, 0.34, wz, 0.34, 0.2);
      addWheel(0.88, 0.34, wz, 0.34, 0.2);
    });
  } else if (veh.kind === 'scooter') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 1.35), matBody);
    body.position.set(0, 0.55, 0);
    body.castShadow = enableShadows;
    group.add(body);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.65), matTire);
    seat.position.set(0, 0.86, -0.15);
    group.add(seat);

    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.48), matRoof);
    cargoBox.position.set(0, 1.02, -0.55);
    cargoBox.castShadow = enableShadows;
    group.add(cargoBox);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.65, 8), matHub);
    stem.position.set(0, 0.92, 0.45);
    stem.rotation.x = -0.25;
    group.add(stem);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), headlightsMat);
    hl.position.set(0, 0.96, 0.56);
    group.add(hl);

    addWheel(0, 0.26, 0.52, 0.26, 0.14);
    addWheel(0, 0.26, -0.52, 0.26, 0.14);
  } else {
    // Compact Stylized Sedan
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.65, 3.35), matBody);
    lower.position.y = 0.62;
    lower.castShadow = enableShadows;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.58, 1.75), matGlass);
    cabin.position.set(0, 1.2, -0.12);
    cabin.castShadow = enableShadows;
    group.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.1, 1.65), matRoof);
    roof.position.set(0, 1.5, -0.12);
    group.add(roof);

    [-0.58, 0.58].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.08), headlightsMat);
      hl.position.set(hx, 0.58, 1.68);
      group.add(hl);
    });

    [1.02, -1.02].forEach((wz) => {
      addWheel(-0.84, 0.3, wz, 0.3, 0.18);
      addWheel(0.84, 0.3, wz, 0.3, 0.18);
    });
  }

  return { group, wheels, headlightsMat };
}
