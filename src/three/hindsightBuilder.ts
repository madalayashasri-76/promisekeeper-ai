import * as THREE from 'three';
import { TopologyNodeDetail } from '../types/promisekeeper';

export type HindsightNodeId = TopologyNodeDetail['id'];

export interface NodeRig {
  id: HindsightNodeId;
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  outerRing: THREE.Mesh;
  innerRing: THREE.Mesh;
  beaconCollar: THREE.Mesh;
  basePosition: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  hitProxy: THREE.Mesh;
}

export interface ConduitPacket {
  curveIndex: number;
  t: number;
  speed: number;
  color: THREE.Color;
}

export interface HindsightAssembly {
  root: THREE.Group;
  nodes: Map<HindsightNodeId, NodeRig>;
  hitProxies: THREE.Mesh[];
  curves: THREE.CatmullRomCurve3[];
  packetMesh: THREE.InstancedMesh;
  packets: ConduitPacket[];
  centralGimbals: THREE.Mesh[];
  dispose: () => void;
}

export interface NodeBlueprint {
  id: HindsightNodeId;
  position: [number, number, number];
  explodeOffset: [number, number, number];
  scale: number;
  accentHex: number;
}

export const HINDSIGHT_NODE_BLUEPRINTS: NodeBlueprint[] = [
  {
    id: 'complaint',
    position: [-4.4, 1.35, 0.4],
    explodeOffset: [-1.4, 0.5, 0.4],
    scale: 0.92,
    accentHex: 0x00e676,
  },
  {
    id: 'promise',
    position: [-1.9, 2.25, -1.35],
    explodeOffset: [-0.5, 1.1, -0.7],
    scale: 0.88,
    accentHex: 0x20c878,
  },
  {
    id: 'order',
    position: [-1.9, 1.05, 1.65],
    explodeOffset: [-0.5, 0.2, 0.9],
    scale: 0.88,
    accentHex: 0x20c878,
  },
  {
    id: 'recall',
    position: [0.35, 1.65, 0],
    explodeOffset: [0, 0.95, 0],
    scale: 1.32,
    accentHex: 0x00e676,
  },
  {
    id: 'verified',
    position: [3.6, 2.25, -1.2],
    explodeOffset: [1.2, 1.0, -0.6],
    scale: 0.92,
    accentHex: 0x8de6b5,
  },
  {
    id: 'learned',
    position: [3.6, 1.1, 1.45],
    explodeOffset: [1.2, 0.25, 0.75],
    scale: 0.92,
    accentHex: 0x8de6b5,
  },
];

const CONDUIT_PAIRS: Array<[HindsightNodeId, HindsightNodeId]> = [
  ['complaint', 'promise'],
  ['complaint', 'order'],
  ['promise', 'recall'],
  ['order', 'recall'],
  ['recall', 'verified'],
  ['recall', 'learned'],
];

function createOctagonalPlinthGeometry(
  radius: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function buildHindsightAssembly(
  isSoftwareGl: boolean,
  includeFloorPlinth = true
): HindsightAssembly {
  const root = new THREE.Group();
  const nodes = new Map<HindsightNodeId, NodeRig>();
  const hitProxies: THREE.Mesh[] = [];
  const centralGimbals: THREE.Mesh[] = [];

  // Shared PBR Materials with >= 0.25 roughness contrast between adjacent surfaces
  const darkAnodizedMetal = new THREE.MeshStandardMaterial({
    color: 0x0d1511,
    metalness: 0.85,
    roughness: 0.28,
  });

  const matteChassisMat = new THREE.MeshStandardMaterial({
    color: 0x111a14,
    metalness: 0.25,
    roughness: 0.72,
  });

  const titaniumTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x264b35,
    metalness: 0.92,
    roughness: 0.18,
    anisotropy: 0.8,
  });

  const translucentShroudMat = new THREE.MeshPhysicalMaterial({
    color: 0x8de6b5,
    metalness: 0.05,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.35 : 0.88,
    ior: 1.52,
    thickness: 0.6,
    clearcoat: 1.0,
    depthWrite: false,
  });

  // Grounded Architectural Plinth under the graph
  if (includeFloorPlinth) {
    const plinthGroup = new THREE.Group();
    const basePlinth = new THREE.Mesh(
      createOctagonalPlinthGeometry(5.6, 0.18),
      matteChassisMat
    );
    basePlinth.position.y = 0;
    basePlinth.receiveShadow = true;
    plinthGroup.add(basePlinth);

    const trimRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.85, 0.035, 12, 64),
      titaniumTrimMat
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.25;
    plinthGroup.add(trimRing);

    // Central core pedestal column
    const lathePoints = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.05, 0),
      new THREE.Vector2(0.95, 0.18),
      new THREE.Vector2(0.62, 0.35),
      new THREE.Vector2(0.62, 0.58),
      new THREE.Vector2(0.82, 0.65),
      new THREE.Vector2(0, 0.65),
    ];
    const pedestal = new THREE.Mesh(
      new THREE.LatheGeometry(lathePoints, 24),
      darkAnodizedMetal
    );
    pedestal.position.set(0.35, 0.22, 0);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    plinthGroup.add(pedestal);

    root.add(plinthGroup);
  }

  // Build 6 composite multi-part procedural nodes
  for (const bp of HINDSIGHT_NODE_BLUEPRINTS) {
    const nodeGroup = new THREE.Group();
    nodeGroup.position.set(...bp.position);

    const s = bp.scale;

    // 1. Primary Core Crystal (Octahedron / Icosahedron)
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: bp.accentHex,
      emissive: bp.accentHex,
      emissiveIntensity: bp.id === 'recall' ? 0.55 : 0.3,
      metalness: 0.15,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const coreMesh = new THREE.Mesh(
      bp.id === 'recall'
        ? new THREE.OctahedronGeometry(0.46 * s, 1)
        : new THREE.IcosahedronGeometry(0.38 * s, 0),
      crystalMat
    );
    coreMesh.castShadow = true;
    nodeGroup.add(coreMesh);

    // 2. Outer Brushed Metal Stator Ring
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.64 * s, 0.042 * s, 14, 48),
      darkAnodizedMetal
    );
    outerRing.castShadow = true;
    nodeGroup.add(outerRing);

    // 3. Inner Accent Gimbal Ring
    const innerRingMat = new THREE.MeshStandardMaterial({
      color: bp.accentHex,
      emissive: bp.accentHex,
      emissiveIntensity: 0.35,
      metalness: 0.88,
      roughness: 0.2,
    });
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.51 * s, 0.024 * s, 12, 40),
      innerRingMat
    );
    innerRing.rotation.x = Math.PI / 3;
    nodeGroup.add(innerRing);

    if (bp.id === 'recall') {
      centralGimbals.push(outerRing, innerRing);
      // 4. Translucent Glass Containment Dome around Hindsight Recall Core
      const glassSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.78 * s, 28, 28),
        translucentShroudMat
      );
      glassSphere.renderOrder = 2;
      nodeGroup.add(glassSphere);

      // 5. Equatorial Mounting Collar
      const collarRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.84 * s, 0.03, 12, 48),
        titaniumTrimMat
      );
      collarRing.rotation.x = Math.PI / 2;
      nodeGroup.add(collarRing);
    }

    // 6. Ground Anchor Pylon & Beacon Collar
    const pylonHeight = Math.max(0.4, bp.position[1] - 0.22);
    const pylon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035 * s, 0.06 * s, pylonHeight, 12),
      matteChassisMat
    );
    pylon.position.y = -pylonHeight / 2 - 0.35 * s;
    nodeGroup.add(pylon);

    const beaconCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * s, 0.2 * s, 0.09, 16),
      innerRingMat
    );
    beaconCollar.position.y = -pylonHeight - 0.3 * s;
    nodeGroup.add(beaconCollar);

    // 7. Invisible simplified raycast hit proxy (layer 1 + direct list)
    const hitProxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.85 * s, 12, 12),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.userData.nodeId = bp.id;
    nodeGroup.add(hitProxy);
    hitProxies.push(hitProxy);

    root.add(nodeGroup);

    nodes.set(bp.id, {
      id: bp.id,
      group: nodeGroup,
      coreMesh,
      outerRing,
      innerRing,
      beaconCollar,
      basePosition: new THREE.Vector3(...bp.position),
      explodeOffset: new THREE.Vector3(...bp.explodeOffset),
      hitProxy,
    });
  }

  // Build curved synaptic conduits between nodes
  const curves: THREE.CatmullRomCurve3[] = [];
  const conduitMat = new THREE.MeshStandardMaterial({
    color: 0x1a3324,
    emissive: 0x00e676,
    emissiveIntensity: 0.28,
    metalness: 0.65,
    roughness: 0.32,
  });

  for (const [fromId, toId] of CONDUIT_PAIRS) {
    const fromPos = nodes.get(fromId)!.basePosition;
    const toPos = nodes.get(toId)!.basePosition;
    const mid = new THREE.Vector3()
      .addVectors(fromPos, toPos)
      .multiplyScalar(0.5);
    mid.y += 0.28;

    const curve = new THREE.CatmullRomCurve3([
      fromPos.clone(),
      mid,
      toPos.clone(),
    ]);
    curves.push(curve);

    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.032, 8, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, conduitMat);
    root.add(tubeMesh);
  }

  // InstancedMesh data packets flowing along conduits
  const packetsPerCurve = 6;
  const packetCount = curves.length * packetsPerCurve;
  const packetGeo = new THREE.OctahedronGeometry(0.065, 0);
  const packetMat = new THREE.MeshStandardMaterial({
    color: 0x00e676,
    emissive: 0x00e676,
    emissiveIntensity: 1.4,
    roughness: 0.15,
    metalness: 0.2,
  });
  const packetMesh = new THREE.InstancedMesh(packetGeo, packetMat, packetCount);
  packetMesh.frustumCulled = false;

  const packets: ConduitPacket[] = [];
  const palette = [
    new THREE.Color(0x00e676),
    new THREE.Color(0x20c878),
    new THREE.Color(0x8de6b5),
  ];

  let idx = 0;
  for (let cIdx = 0; cIdx < curves.length; cIdx++) {
    for (let p = 0; p < packetsPerCurve; p++) {
      const color = palette[(cIdx + p) % palette.length];
      packetMesh.setColorAt(idx, color);
      packets.push({
        curveIndex: cIdx,
        t: p / packetsPerCurve,
        speed: 0.22 + ((cIdx + p) % 3) * 0.05,
        color,
      });
      idx++;
    }
  }
  if (packetMesh.instanceColor) {
    packetMesh.instanceColor.needsUpdate = true;
  }
  root.add(packetMesh);

  return {
    root,
    nodes,
    hitProxies,
    curves,
    packetMesh,
    packets,
    centralGimbals,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry?.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
          else m?.dispose();
        }
      });
    },
  };
}
