import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { HINDSIGHT_CASES } from '../data/syntheticData';
import {
  HindsightNodeId,
  buildHindsightAssembly,
} from '../three/hindsightBuilder';
import {
  _euler,
  _mat4,
  _quat,
  _scaleVec,
  _vec3A,
  _vec3B,
  createContactShadowTexture,
  createGridFloorTexture,
  createStudioEnvironment,
  detectSoftwareWebGL,
  disposeObject3D,
  scheduleAfterDraw,
} from '../three/hindsightSceneUtils';
import {
  Commitment,
  HindsightMemoryEntry,
  TopologyNodeDetail,
} from '../types/promisekeeper';

interface MemoryGraphViewProps {
  commitments: Commitment[];
  memories: HindsightMemoryEntry[];
  onInspectCommitment: (commitmentId: string) => void;
  onRunReflectSynthesis: () => Promise<void>;
  reflectLoading: boolean;
}

type CameraPresetId = 'isometric' | 'retain' | 'recall' | 'reflect';

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; pos: [number, number, number]; target: [number, number, number] }
> = {
  isometric: {
    label: 'Isometric',
    pos: [0.5, 5.2, 10.2],
    target: [0, 1.5, 0],
  },
  retain: {
    label: 'Retain Intake',
    pos: [-6.4, 3.8, 5.6],
    target: [-2.8, 1.55, 0.2],
  },
  recall: {
    label: 'Recall Core',
    pos: [0.4, 2.9, 5.4],
    target: [0.35, 1.65, 0],
  },
  reflect: {
    label: 'Reflect Output',
    pos: [6.8, 3.9, 5.4],
    target: [2.8, 1.65, 0.1],
  },
};

export const MemoryGraphView: React.FC<MemoryGraphViewProps> = ({
  commitments,
  memories,
  onInspectCommitment,
  onRunReflectSynthesis,
  reflectLoading,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedCaseId, setSelectedCaseId] = useState(HINDSIGHT_CASES[0].id);
  const [selectedNodeId, setSelectedNodeId] =
    useState<TopologyNodeDetail['id']>('recall');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('isometric');
  const [explodeFactor, setExplodeFactor] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  });
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [memoryQuery, setMemoryQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<
    'all' | 'Retain' | 'Recall' | 'Reflect'
  >('all');
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const selectedNodeRef = useRef<HindsightNodeId>(selectedNodeId);
  const explodeRef = useRef(explodeFactor);
  const isPlayingRef = useRef(isPlaying);
  const cameraTransitionRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.isometric.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.isometric.target),
  });

  useEffect(() => {
    selectedNodeRef.current = selectedNodeId;
  }, [selectedNodeId]);

  useEffect(() => {
    explodeRef.current = explodeFactor;
  }, [explodeFactor]);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelectPreset = (presetId: CameraPresetId) => {
    setCameraPreset(presetId);
    const p = CAMERA_PRESETS[presetId];
    cameraTransitionRef.current = {
      active: true,
      pos: new THREE.Vector3(...p.pos),
      target: new THREE.Vector3(...p.target),
    };
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050706);
    scene.fog = new THREE.FogExp2(0x050706, 0.036);

    const envTexture = createStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(...CAMERA_PRESETS.isometric.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 20;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(...CAMERA_PRESETS.isometric.target);
    controls.update();

    const onControlStart = () => {
      cameraTransitionRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    const hemiLight = new THREE.HemisphereLight(0x8de6b5, 0x09110d, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(6, 10, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e676, 1.4);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    if (!isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softboxA = new THREE.RectAreaLight(0x8de6b5, 2.4, 5, 2.5);
      softboxA.position.set(0, 6.5, 4);
      softboxA.lookAt(0, 1.5, 0);
      scene.add(softboxA);
    }

    const floorTex = createGridFloorTexture(renderer);
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 48),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.76,
        metalness: 0.25,
      })
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.68,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.005;
    scene.add(shadowPlane);

    const assembly = buildHindsightAssembly(isSoftwareGl, true);
    scene.add(assembly.root);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updateNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(assembly.hitProxies, false);
      if (hits.length > 0) {
        const nodeId = hits[0].object.userData.nodeId as HindsightNodeId;
        setSelectedNodeId(nodeId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 60) return;
      lastHoverCheck = now;
      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(assembly.hitProxies, false);
      renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 260);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    let currentExplode = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const motionActive = isPlayingRef.current && !prefersReducedMotion;

      if (cameraTransitionRef.current.active) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraTransitionRef.current.pos.x,
          5.5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraTransitionRef.current.pos.y,
          5.5,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraTransitionRef.current.pos.z,
          5.5,
          dt
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraTransitionRef.current.target.x,
          5.5,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraTransitionRef.current.target.y,
          5.5,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraTransitionRef.current.target.z,
          5.5,
          dt
        );

        if (
          camera.position.distanceTo(cameraTransitionRef.current.pos) < 0.05 &&
          controls.target.distanceTo(cameraTransitionRef.current.target) < 0.05
        ) {
          cameraTransitionRef.current.active = false;
        }
      }

      controls.update();

      currentExplode = THREE.MathUtils.damp(
        currentExplode,
        explodeRef.current / 100,
        6.5,
        dt
      );

      assembly.nodes.forEach((rig) => {
        const isSelected = selectedNodeRef.current === rig.id;
        const bob = motionActive
          ? Math.sin(elapsed * 1.5 + rig.basePosition.x) * 0.06
          : 0;

        _vec3B
          .copy(rig.basePosition)
          .addScaledVector(rig.explodeOffset, currentExplode);
        rig.group.position.set(_vec3B.x, _vec3B.y + bob, _vec3B.z);

        if (motionActive) {
          rig.coreMesh.rotation.y += dt * 0.8;
          rig.coreMesh.rotation.x += dt * 0.35;
          rig.outerRing.rotation.z += dt * (isSelected ? 1.25 : 0.45);
          rig.innerRing.rotation.y -= dt * (isSelected ? 1.55 : 0.65);
        }

        const targetScale = isSelected ? 1.22 : 1.0;
        const nextScale = THREE.MathUtils.damp(
          rig.group.scale.x,
          targetScale,
          9,
          dt
        );
        rig.group.scale.setScalar(nextScale);
      });

      for (let i = 0; i < assembly.packets.length; i++) {
        const pkt = assembly.packets[i];
        if (motionActive) {
          pkt.t = (pkt.t + dt * pkt.speed) % 1;
        }
        const curve = assembly.curves[pkt.curveIndex];
        curve.getPointAt(pkt.t, _vec3A);
        const angleScale = motionActive ? 1 : 0;
        _euler.set(elapsed * 2 * angleScale + i, elapsed * 1.5 * angleScale, 0);
        _quat.setFromEuler(_euler);
        _mat4.compose(_vec3A, _quat, _scaleVec);
        assembly.packetMesh.setMatrixAt(i, _mat4);
      }
      assembly.packetMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      assembly.dispose();
      disposeObject3D(scene);
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeCase = useMemo(
    () =>
      HINDSIGHT_CASES.find((c) => c.id === selectedCaseId) ||
      HINDSIGHT_CASES[0],
    [selectedCaseId]
  );

  const activeNode = useMemo(
    () =>
      activeCase.nodes.find((n) => n.id === selectedNodeId) ||
      activeCase.nodes[0],
    [activeCase, selectedNodeId]
  );

  const matchingMemories = useMemo(() => {
    const q = memoryQuery.trim().toLowerCase();
    return memories.filter((m) => {
      if (phaseFilter !== 'all' && m.phase !== phaseFilter) return false;
      if (!q) return true;
      const hay =
        `${m.customerName} ${m.orderId} ${m.summary} ${m.detail} ${m.sourceCitation}`.toLowerCase();
      return hay.includes(q);
    });
  }, [memories, memoryQuery, phaseFilter]);

  const phaseCounts = useMemo(
    () => ({
      retain: memories.filter((m) => m.phase === 'Retain').length,
      recall: memories.filter((m) => m.phase === 'Recall').length,
      reflect: memories.filter((m) => m.phase === 'Reflect').length,
    }),
    [memories]
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Unobstructed 3D Spatial Viewport with Collapsible Bottom Dock */}
      <section className="relative bg-surface-base border border-border-subtle rounded-lg overflow-hidden h-[500px] sm:h-[540px]">
        <div ref={mountRef} className="w-full h-full" />

        {(contextLost || webglError) && (
          <div className="absolute inset-0 bg-surface-base/95 flex flex-col items-center justify-center gap-2 z-20 p-6 text-center">
            <span className="material-symbols-outlined text-primary text-[32px]">
              neurology
            </span>
            <span className="font-mono text-[13px] text-soft-green">
              {contextLost
                ? 'Restoring WebGL 3D context...'
                : '3D Hindsight topology unavailable on this browser context. Use the node tabs & inspector below.'}
            </span>
          </div>
        )}

        <div className="absolute top-4 left-4 z-10 pointer-events-auto bg-[#0C110E]/92 border border-border-strong rounded-md px-3.5 py-2.5 flex flex-col gap-0.5 max-w-[85vw]">
          <div className="flex items-center gap-2 font-mono text-[11px] text-soft-green tabular-nums">
            <span>{activeCase.customerName}</span>
            <span className="text-on-surface-dim">·</span>
            <span>{activeCase.orderId}</span>
            <span className="text-on-surface-dim">·</span>
            <span
              className={
                activeCase.outcomeStatus === 'verified'
                  ? 'text-primary'
                  : 'text-warning'
              }
            >
              {activeNode.label}
            </span>
          </div>
          <span className="font-headline text-[14px] font-semibold text-on-surface truncate">
            {activeNode.title}
          </span>
        </div>

        <div className="hidden md:flex absolute top-4 right-4 z-10 items-center gap-1 bg-[#0C110E]/92 border border-border-subtle rounded-md p-1">
          {activeCase.nodes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedNodeId(n.id)}
              className={`px-2.5 py-1 rounded-sm font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap ${
                n.id === selectedNodeId
                  ? 'bg-primary-container text-primary'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {n.label}
            </button>
          ))}
        </div>

        <div
          className={`absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(920px,94%)] flex flex-col items-center transition-transform duration-200 ease-out ${
            dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="px-3.5 py-1 rounded-t-md bg-[#111A14]/95 border border-b-0 border-border-strong font-mono text-[11px] text-soft-green hover:text-primary cursor-pointer flex items-center gap-1.5"
          >
            <span>
              {dockCollapsed ? '▴ Show 3D Controls (H)' : '▾ Hide Controls (H)'}
            </span>
          </button>

          <div className="w-full bg-[#111A14]/95 border border-border-strong rounded-lg p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[0_16px_40px_rgba(0,0,0,0.6)]">
            <div className="flex items-center gap-1 bg-surface-secondary border border-border-subtle rounded p-1">
              {HINDSIGHT_CASES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCaseId(c.id)}
                  className={`px-2.5 py-1 rounded-sm font-label text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    c.id === activeCase.id
                      ? 'bg-primary-container text-primary'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {c.customerName.split(' ')[0]} · {c.orderId}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-surface-secondary border border-border-subtle rounded p-1">
              {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((pid) => (
                <button
                  key={pid}
                  type="button"
                  onClick={() => handleSelectPreset(pid)}
                  className={`px-2.5 py-1 rounded-sm font-label text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                    cameraPreset === pid
                      ? 'bg-surface-glass text-primary border border-border-strong'
                      : 'text-on-surface-muted hover:text-on-surface border border-transparent'
                  }`}
                >
                  {CAMERA_PRESETS[pid].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-[11px] font-mono text-on-surface-muted whitespace-nowrap">
                <span>Explode</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={explodeFactor}
                  onChange={(e) => setExplodeFactor(Number(e.target.value))}
                  className="w-20 accent-[#00E676] cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-surface-secondary border border-border-strong text-on-surface hover:text-primary font-label text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]">
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
                <span>{isPlaying ? 'Pause' : 'Animate'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Mobile 3D Node Selector Strip */}
      <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
        {activeCase.nodes.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setSelectedNodeId(n.id)}
            className={`px-2.5 py-1.5 rounded-sm font-mono text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              n.id === selectedNodeId
                ? 'bg-primary-container text-primary border border-border-strong'
                : 'bg-surface-card text-on-surface-muted border border-border-subtle'
            }`}
          >
            {n.label}
          </button>
        ))}
      </div>

      {/* Selected 3D Node Inspector */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-mono text-[12px] text-primary">
            <span>{activeNode.phase} Phase</span>
            <span className="text-on-surface-dim">·</span>
            <span className="text-soft-green">{activeNode.sourceSystem}</span>
            <span className="text-on-surface-dim">·</span>
            <span className="text-on-surface-dim tabular-nums">
              {activeNode.timestamp}
            </span>
          </div>
          <h2 className="font-headline text-[18px] font-semibold text-on-surface">
            {activeNode.title}
          </h2>
          <p className="font-body text-[14px] leading-[21px] text-on-surface-muted">
            {activeNode.summary}
          </p>
        </div>

        <div className="lg:col-span-5 bg-surface-secondary border border-border-subtle rounded p-4 flex flex-col gap-2">
          <span className="font-label text-[12px] font-semibold text-on-surface-muted">
            Retained Memory Attributes
          </span>
          <div className="divide-y divide-border-subtle/70">
            {Object.entries(activeNode.payload).map(([k, v]) => (
              <div
                key={k}
                className="py-1.5 flex items-center justify-between gap-3 text-[12px]"
              >
                <span className="text-on-surface-dim">
                  {k.replace(/_/g, ' ')}
                </span>
                <span className="font-mono text-on-surface text-right tabular-nums">
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 1. RETAIN · 2. RECALL · 3. REFLECT Architecture Pillars */}
      <section
        aria-label="Hindsight architecture stages"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[12px] font-semibold text-primary">
              1. RETAIN
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              {phaseCounts.retain} stored
            </span>
          </div>
          <h3 className="font-headline text-[14px] font-semibold text-on-surface">
            Capture Complaints &amp; SLAs
          </h3>
          <p className="font-body text-[12px] text-on-surface-muted leading-[18px]">
            Automatically extracts refund amounts, promised timelines, and
            owning departments from support conversations into structured
            memory.
          </p>
        </div>

        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[12px] font-semibold text-primary">
              2. RECALL
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              Cited &amp; Scored
            </span>
          </div>
          <h3 className="font-headline text-[14px] font-semibold text-on-surface">
            Retrieve Grounded Context
          </h3>
          <p className="font-body text-[12px] text-on-surface-muted leading-[18px]">
            Ranks prior commitments like CMT-4092 and active rules before
            drafting responses, cross-checked against live gateway truth.
          </p>
        </div>

        <div className="bg-surface-card border border-border-subtle rounded-lg p-4 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[12px] font-semibold text-primary">
              3. REFLECT
            </span>
            <span className="font-mono text-[11px] text-soft-green tabular-nums">
              {phaseCounts.reflect} lessons
            </span>
          </div>
          <h3 className="font-headline text-[14px] font-semibold text-on-surface">
            Synthesize Guardrail Rules
          </h3>
          <p className="font-body text-[12px] text-on-surface-muted leading-[18px]">
            Compares overdue/failed cases against verified settlements to
            enforce rules like Rule #RL-108 across the team.
          </p>
        </div>
      </section>

      {/* Without Memory vs. With Hindsight Memory Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface-card border border-danger/35 rounded-lg p-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-headline text-[15px] font-semibold text-danger flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                memory_alt
              </span>
              Without Memory (Stateless Support)
            </span>
            <span className="font-mono text-[11px] text-danger">
              Fails on Repeat Contact
            </span>
          </div>
          <p className="font-body text-[13px] text-on-surface-muted leading-[20px]">
            Agent has no recall of yesterday&apos;s promise (<span className="font-mono text-on-surface">CMT-4092</span>)
            or Finance gateway status (<span className="font-mono text-on-surface">gatewayVerified: false</span>).
            Replies with another generic 48-hour wait or mistakenly claims the ₹1,499 UPI refund is completed, causing churn and escalation.
          </p>
        </div>

        <div className="bg-surface-card border border-primary/40 rounded-lg p-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="font-headline text-[15px] font-semibold text-primary flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">
                neurology
              </span>
              With Hindsight Memory (PromiseKeeper AI)
            </span>
            <span className="font-mono text-[11px] text-primary">
              Rule #RL-108 Active
            </span>
          </div>
          <p className="font-body text-[13px] text-on-surface-muted leading-[20px]">
            <strong className="text-on-surface">Retain</strong> stores CMT-4092,{' '}
            <strong className="text-on-surface">Recall</strong> retrieves it with 98% match + citation before drafting,
            and <strong className="text-on-surface">Reflect</strong> enforces checking Finance gateway settlement first—never marking an unverified refund completed.
          </p>
        </div>
      </section>

      {/* Hindsight Learning Operations Summary & Searchable Memory Store */}
      <section className="bg-surface-card border border-border-subtle rounded-lg p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-on-surface">
              AI Memory &amp; Learning Center ({memories.length} Memories)
            </h2>
            <p className="font-body text-[12px] text-on-surface-muted">
              Retain ({phaseCounts.retain}) · Recall ({phaseCounts.recall}) ·
              Reflect ({phaseCounts.reflect}) — Live episodic records extracted
              from Support Workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRunReflectSynthesis}
              disabled={reflectLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary hover:bg-secondary disabled:opacity-60 font-label text-[12px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]">
                auto_awesome
              </span>
              <span>
                {reflectLoading
                  ? 'Synthesizing Rule...'
                  : 'Run Reflect (Gemini 2.5)'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded bg-surface-secondary border border-border-subtle">
            {(['all', 'Retain', 'Recall', 'Reflect'] as const).map((ph) => (
              <button
                key={ph}
                type="button"
                onClick={() => setPhaseFilter(ph)}
                className={`px-3 py-1 rounded-sm font-label text-[12px] font-semibold cursor-pointer ${
                  phaseFilter === ph
                    ? 'bg-primary-container text-primary'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                {ph === 'all' ? 'All Phases' : ph}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={memoryQuery}
            onChange={(e) => setMemoryQuery(e.target.value)}
            placeholder="Recall query (e.g. Rahul, 48h, ORD-88421, Razorpay)..."
            className="w-full sm:w-80 px-3.5 py-2 rounded bg-surface-secondary border border-border-subtle text-on-surface placeholder:text-on-surface-dim font-body text-[13px] focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {matchingMemories.map((m) => {
            const linkedCommitment =
              m.commitmentId ||
              commitments.find((c) => c.orderId === m.orderId)?.id;
            return (
              <div
                key={m.id}
                className="bg-surface-secondary border border-border-subtle rounded p-4 flex flex-col justify-between gap-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-primary">
                      {m.phase} · {m.category} · {m.channel}
                    </span>
                    <span className="text-on-surface-dim tabular-nums">
                      {m.timestamp}
                    </span>
                  </div>
                  <div className="font-headline text-[14px] font-semibold text-on-surface mt-1">
                    {m.summary}
                  </div>
                  <p className="font-body text-[12px] text-on-surface-muted mt-1">
                    {m.detail}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-border-subtle/70 text-[12px]">
                  <span className="font-mono text-soft-green tabular-nums truncate">
                    {m.sourceCitation}
                  </span>
                  {linkedCommitment && (
                    <button
                      type="button"
                      onClick={() => onInspectCommitment(linkedCommitment)}
                      className="font-label text-[12px] font-semibold text-primary hover:underline cursor-pointer shrink-0 ml-2"
                    >
                      Open {linkedCommitment} →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {matchingMemories.length === 0 && (
            <div className="md:col-span-2 p-6 rounded bg-surface-secondary border border-border-subtle text-center text-[13px] text-on-surface-muted">
              No Hindsight memories match the current phase filter or query.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
