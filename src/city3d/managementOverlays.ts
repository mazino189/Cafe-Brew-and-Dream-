import * as THREE from 'three';
import { CITY_BUILDINGS, CITY_DISTRICTS, CITY_VEHICLE_ROUTES, PEDESTRIAN_NODES } from '../city/cityWorldData';
import { CitySimulationState, OverlayLayerKey } from '../city/types';

export interface ManagementOverlaysHandle {
  root: THREE.Group;
  update: (
    cityState: CitySimulationState,
    activeLayers: OverlayLayerKey[],
    managementMode: boolean,
    elapsed: number
  ) => void;
}

/**
 * 3D City Management Visualization Layers:
 * - boundaries: District borders (D01..D06)
 * - business: Revenue pillars + Grocery -> Bakery -> Brew & Dream supply chain arcs
 * - residential: Home occupancy rings + Residence-to-Job commute lines
 * - traffic: Active vehicle route splines + crosswalk yield markers
 * - population: Floating activity beacons above outdoor & indoor active citizens
 * - navigation: Sidewalk PEDESTRIAN_NODES waypoint network + active citizen destination lines
 */
export function buildManagementOverlays(): ManagementOverlaysHandle {
  const root = new THREE.Group();
  root.name = 'ManagementOverlays';

  const layerGroups: Record<OverlayLayerKey, THREE.Group> = {
    boundaries: new THREE.Group(),
    business: new THREE.Group(),
    residential: new THREE.Group(),
    traffic: new THREE.Group(),
    population: new THREE.Group(),
    navigation: new THREE.Group(),
  };

  (Object.keys(layerGroups) as OverlayLayerKey[]).forEach((k) => {
    layerGroups[k].visible = false;
    root.add(layerGroups[k]);
  });

  // 1. District Boundaries Layer
  for (const dist of CITY_DISTRICTS) {
    const { minX, maxX, minZ, maxZ } = dist.bounds;
    const pts = [
      new THREE.Vector3(minX, 0.14, minZ),
      new THREE.Vector3(maxX, 0.14, minZ),
      new THREE.Vector3(maxX, 0.14, maxZ),
      new THREE.Vector3(minX, 0.14, maxZ),
      new THREE.Vector3(minX, 0.14, minZ),
    ];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: dist.accentHex, transparent: true, opacity: 0.85 })
    );
    layerGroups.boundaries.add(line);
  }

  // 2. Business Layer (Revenue Bars + Supply Chain Arcs)
  const bizBars = new Map<string, THREE.Mesh>();
  for (const b of CITY_BUILDINGS) {
    if (!b.businessId) continue;
    const bar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.0, 12),
      new THREE.MeshBasicMaterial({
        color: b.buildingId === 'bld_brew_dream' ? 0xd9824b : 0x8a57ea,
        transparent: true,
        opacity: 0.72,
      })
    );
    bar.position.set(b.center[0], b.size[1] + 0.8, b.center[1]);
    layerGroups.business.add(bar);
    bizBars.set(b.businessId, bar);
  }

  const addSupplyArc = (ax: number, az: number, bx: number, bz: number, colorHex: number) => {
    const midX = (ax + bx) / 2;
    const midZ = (az + bz) / 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(ax, 3.2, az),
      new THREE.Vector3(midX, 8.8, midZ),
      new THREE.Vector3(bx, 3.2, bz)
    );
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(20));
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 })
    );
    layerGroups.business.add(line);
  };
  // Grocery -> Bakery -> Brew & Dream + Minimarket -> Brew & Dream
  addSupplyArc(9.8, -1.2, -10.0, -1.2, 0x39693b);
  addSupplyArc(-10.0, -1.2, 0, -0.5, 0xd9824b);
  addSupplyArc(15.4, 23.2, 0, -0.5, 0x8a57ea);

  // 3. Residential Layer (Home beacons + Commute Lines)
  for (const b of CITY_BUILDINGS) {
    if (b.type !== 'Residential') continue;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.8, 2.3, 24),
      new THREE.MeshBasicMaterial({
        color: 0xd9824b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(b.center[0], b.size[1] + 0.3, b.center[1]);
    layerGroups.residential.add(ring);
  }

  // Commute links between residential hubs and key workplaces
  const commutePairs: [[number, number], [number, number]][] = [
    [[-42.5, -1.5], [31.5, 23.5]], // House 2 -> Office
    [[-33.5, -17.0], [7.2, 23.0]], // Apt Alpha -> Bookstore
    [[-46.5, -17.0], [0, -0.5]], // Apt Beta -> Brew & Dream
    [[-32.5, -1.5], [43.0, -5.0]], // House 1 -> Park
  ];
  for (const [[x1, z1], [x2, z2]] of commutePairs) {
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(x1, 3.0, z1),
      new THREE.Vector3((x1 + x2) / 2, 10.5, (z1 + z2) / 2),
      new THREE.Vector3(x2, 3.0, z2)
    );
    layerGroups.residential.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(curve.getPoints(20)),
        new THREE.LineBasicMaterial({ color: 0x3b6ea5, transparent: true, opacity: 0.78 })
      )
    );
  }

  // 4. Traffic Layer (Vehicle Route Splines + Live Vehicle Halo Markers)
  for (const route of CITY_VEHICLE_ROUTES) {
    const pts = route.points.map(([x, z]) => new THREE.Vector3(x, 0.22, z));
    pts.push(pts[0].clone());
    layerGroups.traffic.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xf4b942, transparent: true, opacity: 0.9 })
      )
    );
  }
  const vehMarkers = new Map<string, THREE.Mesh>();

  // 5. Population Layer (Floating Citizen Activity Beacons)
  const popMarkers = new Map<string, THREE.Mesh>();

  // 6. Navigation Debug Layer (Sidewalk Graph Nodes & Edges)
  const edgePositions: number[] = [];
  const seenEdges = new Set<string>();
  const nodeEntries = Object.values(PEDESTRIAN_NODES);
  for (const node of nodeEntries) {
    for (const nbId of node.neighbors) {
      const key = node.id < nbId ? `${node.id}_${nbId}` : `${nbId}_${node.id}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      const nb = PEDESTRIAN_NODES[nbId];
      if (!nb) continue;
      edgePositions.push(node.x, 0.16, node.z, nb.x, 0.16, nb.z);
    }
  }
  const navEdgesGeo = new THREE.BufferGeometry();
  navEdgesGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3));
  layerGroups.navigation.add(
    new THREE.LineSegments(
      navEdgesGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
    )
  );
  const navNodeInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x0284c7 }),
    nodeEntries.length
  );
  const dummy = new THREE.Object3D();
  nodeEntries.forEach((n, idx) => {
    dummy.position.set(n.x, 0.18, n.z);
    dummy.updateMatrix();
    navNodeInst.setMatrixAt(idx, dummy.matrix);
  });
  navNodeInst.computeBoundingSphere();
  layerGroups.navigation.add(navNodeInst);

  const update = (
    cityState: CitySimulationState,
    activeLayers: OverlayLayerKey[],
    managementMode: boolean,
    elapsed: number
  ) => {
    root.visible = managementMode;
    if (!managementMode) return;

    (Object.keys(layerGroups) as OverlayLayerKey[]).forEach((k) => {
      layerGroups[k].visible = activeLayers.includes(k);
    });

    if (layerGroups.business.visible) {
      for (const [bizId, bar] of bizBars.entries()) {
        const biz = cityState.businesses[bizId];
        if (!biz) continue;
        const h = Math.max(0.6, Math.min(6.0, biz.dailyRevenueVND / 140000));
        bar.scale.set(1, h, 1);
      }
    }

    if (layerGroups.traffic.visible) {
      for (const veh of cityState.vehicles) {
        let marker = vehMarkers.get(veh.vehicleId);
        if (!marker) {
          marker = new THREE.Mesh(
            new THREE.RingGeometry(1.2, 1.55, 18),
            new THREE.MeshBasicMaterial({ color: 0x39693b, side: THREE.DoubleSide })
          );
          marker.rotation.x = -Math.PI / 2;
          layerGroups.traffic.add(marker);
          vehMarkers.set(veh.vehicleId, marker);
        }
        marker.position.set(veh.x, 0.16, veh.z);
        (marker.material as THREE.MeshBasicMaterial).color.setHex(
          veh.stoppedReason === 'crosswalk'
            ? 0xd93829
            : veh.stoppedReason === 'traffic'
            ? 0xf4b942
            : 0x39693b
        );
      }
    }

    if (layerGroups.population.visible) {
      for (const cit of Object.values(cityState.citizens)) {
        let beacon = popMarkers.get(cit.npcId);
        if (!beacon) {
          beacon = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.28, 0),
            new THREE.MeshBasicMaterial({ color: 0x8a57ea })
          );
          layerGroups.population.add(beacon);
          popMarkers.set(cit.npcId, beacon);
        }
        beacon.position.set(cit.x, 2.55 + Math.sin(elapsed * 3 + cit.x) * 0.15, cit.z);
        beacon.rotation.y = elapsed * 2;
        const mat = beacon.material as THREE.MeshBasicMaterial;
        mat.color.setHex(
          cit.currentActivity === 'VisitingCafe'
            ? 0xd9824b
            : cit.currentActivity === 'Working'
            ? 0x3b6ea5
            : cit.currentActivity === 'RelaxingInPark'
            ? 0x39693b
            : 0x8a57ea
        );
      }
    }
  };

  return { root, update };
}
