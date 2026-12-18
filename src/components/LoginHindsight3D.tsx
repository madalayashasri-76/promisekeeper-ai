import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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
  createContactShadowTexture,
  createGridFloorTexture,
  createStudioEnvironment,
  detectSoftwareWebGL,
  disposeObject3D,
  scheduleAfterDraw,
} from '../three/hindsightSceneUtils';

const NODE_LABELS: Record<HindsightNodeId, string> = {
  complaint: 'Complaint',
  promise: 'Promise Made',
  order: 'Order Record',
  recall: 'Hindsight Recall',
  verified: 'Verified',
  learned: 'Learned',
};

const TOPOLOGY_HINTS: Record<HindsightNodeId, string> = {
  complaint:
    'Retain: Inbound chat/email damage or delay report captured with full context.',
  promise:
    'Retain: Refund, replacement, or SLA deadline extracted verbatim from agent reply.',
  order:
    'Recall: Live cross-check against Stripe Ledger, Carrier API, and WMS Fulfillment.',
  recall:
    'Recall: Correlates prior customer history, VIP LTV, and active operational holds.',
  verified:
    'Verify: Confirms live settlement or flags silent holds before SLA expiration.',
  learned:
    'Reflect: Surfaces recurring bottlenecks and updates autonomous agent guardrails.',
};

export const LoginHindsight3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeNodeRef = useRef<HindsightNodeId | null>(null);
  const [activeNode, setActiveNode] = useState<HindsightNodeId | null>('recall');
  const [contextLost, setContextLost] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    activeNodeRef.current = activeNode;
  }, [activeNode]);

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
        alpha: false,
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
    const height = Math.max(container.clientHeight, 180);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b09);
    scene.fog = new THREE.FogExp2(0x070b09, 0.042);

    const envTexture = createStudioEnvironment(renderer, scene);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    camera.position.set(0, 4.1, 9.6);
    camera.lookAt(0, 1.45, 0);

    // 3-Point Studio Lighting (Warm Key + Cool Hemi + Emerald Rim)
    const hemiLight = new THREE.HemisphereLight(0x8de6b5, 0x09110d, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(5.5, 9.0, 6.0);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e676, 1.35);
    rimLight.position.set(-6.0, 4.5, -5.5);
    scene.add(rimLight);

    // Grounded Floor Grid & Contact Shadow
    const floorTex = createGridFloorTexture(renderer);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.78,
      metalness: 0.25,
    });
    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      floorMat
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = -0.02;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(13.5, 13.5),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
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

    // Interactive pointer parallax + raycasting
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    let targetTiltX = 0;
    let targetTiltY = 0;
    let lastRaycastMs = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      targetTiltX = pointerNdc.x * 1.15;
      targetTiltY = pointerNdc.y * 0.45;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      const now = performance.now();
      if (now - lastRaycastMs < 55) return;
      lastRaycastMs = now;

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(assembly.hitProxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as HindsightNodeId;
        renderer.domElement.style.cursor = 'pointer';
        if (activeNodeRef.current !== hitId) {
          setActiveNode(hitId);
        }
      } else {
        renderer.domElement.style.cursor = 'default';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(assembly.hitProxies, false);
      if (hits.length > 0) {
        const hitId = hits[0].object.userData.nodeId as HindsightNodeId;
        setActiveNode(hitId);
      }
    };

    const handlePointerLeave = () => {
      targetTiltX = 0;
      targetTiltY = 0;
      renderer.domElement.style.cursor = 'default';
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 140);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let disposed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const motionScale = prefersReducedMotion ? 0 : 1;

      // Smooth parallax camera motion
      camera.position.x = THREE.MathUtils.damp(
        camera.position.x,
        targetTiltX,
        4.5,
        dt
      );
      camera.position.y = THREE.MathUtils.damp(
        camera.position.y,
        4.1 + targetTiltY,
        4.5,
        dt
      );
      camera.lookAt(0, 1.45, 0);

      // Gentle gimbal & node animations
      assembly.root.rotation.y =
        Math.sin(elapsed * 0.25) * 0.08 * motionScale;

      assembly.nodes.forEach((rig) => {
        const isSelected = activeNodeRef.current === rig.id;
        const bob =
          Math.sin(elapsed * 1.4 + rig.basePosition.x) * 0.06 * motionScale;
        rig.group.position.y = rig.basePosition.y + bob;

        rig.coreMesh.rotation.y += dt * 0.75 * motionScale;
        rig.coreMesh.rotation.x += dt * 0.35 * motionScale;
        rig.outerRing.rotation.z += dt * (isSelected ? 1.1 : 0.45) * motionScale;
        rig.innerRing.rotation.y -= dt * (isSelected ? 1.4 : 0.65) * motionScale;

        const targetScale = isSelected ? 1.16 : 1.0;
        const nextScale = THREE.MathUtils.damp(
          rig.group.scale.x,
          targetScale,
          8,
          dt
        );
        rig.group.scale.setScalar(nextScale);
      });

      // Flowing instanced packets along synaptic curves
      for (let i = 0; i < assembly.packets.length; i++) {
        const pkt = assembly.packets[i];
        if (motionScale > 0) {
          pkt.t = (pkt.t + dt * pkt.speed * motionScale) % 1;
        }
        const curve = assembly.curves[pkt.curveIndex];
        curve.getPointAt(pkt.t, _vec3A);
        _euler.set(elapsed * 2 * motionScale + i, elapsed * 1.5 * motionScale, 0);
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
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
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

  return (
    <div className="mt-2 bg-surface-card border border-border-subtle rounded-lg overflow-hidden">
      <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between gap-2 bg-surface-secondary/70">
        <span className="font-label text-[12px] leading-[16px] tracking-[0.25px] font-medium text-on-surface-muted uppercase">
          Hindsight Memory Core — 3D Live Topology
        </span>
        <span className="font-mono text-[12px] leading-[16px] font-medium text-soft-green tabular-nums whitespace-nowrap">
          Retain · Recall · Reflect
        </span>
      </div>

      {/* Isolated 3D WebGL Viewport (no backdrop-blur on sibling overlays) */}
      <div className="relative h-48 sm:h-52 w-full bg-[#070B09]">
        <div ref={mountRef} className="w-full h-full" />

        {(webglError || contextLost) && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-surface-secondary text-center gap-2">
            <span className="material-symbols-outlined text-primary text-[28px]">
              neurology
            </span>
            <span className="font-body text-[12px] text-on-surface-muted">
              {contextLost
                ? 'Restoring 3D Hindsight topology...'
                : '3D preview unavailable on this device.'}
            </span>
          </div>
        )}
      </div>

      {/* Node Selector & Context Strip */}
      <div className="px-4 py-3 border-t border-border-subtle bg-surface-secondary/80 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(NODE_LABELS) as HindsightNodeId[]).map((id) => {
            const isSelected = activeNode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveNode(id)}
                className={`px-2 py-1 rounded-sm font-mono text-[11px] transition-colors duration-state-change cursor-pointer ${
                  isSelected
                    ? 'bg-primary-container text-primary border border-border-strong'
                    : 'bg-surface-card text-on-surface-muted border border-border-subtle hover:text-on-surface'
                }`}
              >
                {NODE_LABELS[id]}
              </button>
            );
          })}
        </div>
        <p className="font-body text-[12px] leading-[17px] text-on-surface-muted">
          {activeNode
            ? TOPOLOGY_HINTS[activeNode]
            : 'Click or hover any 3D memory node to inspect the Hindsight pipeline.'}
        </p>
      </div>
    </div>
  );
};
