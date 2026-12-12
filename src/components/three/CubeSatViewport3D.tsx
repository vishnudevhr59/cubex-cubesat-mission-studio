import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw, Layers } from 'lucide-react';
import { FORM_FACTOR_SPECS } from '../../engine/orbitalPhysics';
import type { CubeSatFormFactor } from '../../types/mission';

interface CubeSatViewport3DProps {
  formFactor: CubeSatFormFactor;
  selectedComponentId: string | null;
  onSelectComponent: (id: string | null) => void;
  explodeFactor: number;
  onExplodeChange: (v: number) => void;
  onFormFactorChange: (ff: CubeSatFormFactor) => void;
}

interface ExplodablePart {
  id: string;
  group: THREE.Group;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  meshes: THREE.Mesh[];
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createSolarCellTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#09152f';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 4;
  const rows = 8;
  const cellW = 512 / cols;
  const cellH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellW + 4;
      const y = r * cellH + 4;
      const w = cellW - 8;
      const h = cellH - 8;

      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#0f2557');
      grad.addColorStop(0.5, '#133172');
      grad.addColorStop(1, '#0b1d45');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Fine photovoltaic silver grid fingers
      ctx.strokeStyle = 'rgba(148, 210, 255, 0.28)';
      ctx.lineWidth = 1;
      for (let gx = x + 12; gx < x + w; gx += 12) {
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }

      // Main silver busbar
      ctx.fillStyle = 'rgba(210, 232, 255, 0.65)';
      ctx.fillRect(x, y + h * 0.48, w, 2);

      // Chamfered GaAs cell corners
      ctx.fillStyle = '#d4af37';
      ctx.fillRect(x, y, 5, 5);
      ctx.fillRect(x + w - 5, y + h - 5, 5, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPcbTexture(baseHex: string, traceHex: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = traceHex;
  ctx.lineWidth = 2;
  for (let i = 16; i < 240; i += 18) {
    ctx.beginPath();
    ctx.moveTo(12, i);
    ctx.lineTo(90 + (i % 40), i);
    ctx.lineTo(110 + (i % 40), i + 12);
    ctx.lineTo(244, i + 12);
    ctx.stroke();
  }

  // Gold PC/104 header pins
  ctx.fillStyle = '#eab308';
  for (let p = 24; p < 232; p += 10) {
    ctx.fillRect(p, 12, 4, 8);
    ctx.fillRect(p, 236, 4, 8);
  }

  // IC package
  ctx.fillStyle = '#111827';
  ctx.fillRect(88, 88, 80, 80);
  ctx.strokeStyle = '#94a3b8';
  ctx.strokeRect(88, 88, 80, 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStarfield(): THREE.Points {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 22 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.08,
    transparent: true,
    opacity: 0.55,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

export const CubeSatViewport3D: React.FC<CubeSatViewport3DProps> = ({
  formFactor,
  selectedComponentId,
  onSelectComponent,
  explodeFactor,
  onExplodeChange,
  onFormFactorChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [deployWings, setDeployWings] = useState(true);

  const stateRef = useRef({
    formFactor,
    selectedComponentId,
    explodeFactor,
    deployWings,
    onSelectComponent,
  });
  stateRef.current = {
    formFactor,
    selectedComponentId,
    explodeFactor,
    deployWings,
    onSelectComponent,
  };

  const apiRef = useRef<{
    rebuildModel?: () => void;
    requestRender?: () => void;
    setCameraPreset?: (preset: 'iso' | 'front' | 'top' | 'payload') => void;
  }>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060912');
    scene.fog = new THREE.FogExp2('#060912', 0.025);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.6, 3.3, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // 3-point aerospace studio lighting
    const hemiLight = new THREE.HemisphereLight(0x88b4ff, 0x0b1120, 0.75);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(6, 8, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-7, 3, -6);
    scene.add(rimLight);

    const starfield = createStarfield();
    scene.add(starfield);

    // Subtle engineering reference pedestal grid beneath CubeSat
    const gridHelper = new THREE.GridHelper(10, 20, 0x1e3a5f, 0x0f172a);
    gridHelper.position.y = -2.4;
    scene.add(gridHelper);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.2;
    controls.maxDistance = 14;
    controls.target.set(0, 0, 0);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const solarTex = createSolarCellTexture(maxAniso);
    const obcPcbTex = createPcbTexture('#0f3d2e', '#34d399', maxAniso);
    const commsPcbTex = createPcbTexture('#1e293b', '#f59e0b', maxAniso);

    // Materials library
    const aluminumMat = new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      metalness: 0.88,
      roughness: 0.24,
    });
    const darkAnodizedMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.72,
      roughness: 0.34,
    });
    const kaptonGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.82,
      roughness: 0.28,
    });
    const solarCellMat = new THREE.MeshStandardMaterial({
      map: solarTex,
      metalness: 0.35,
      roughness: 0.18,
    });
    const obcMat = new THREE.MeshStandardMaterial({
      map: obcPcbTex,
      metalness: 0.2,
      roughness: 0.55,
    });
    const commsMat = new THREE.MeshStandardMaterial({
      map: commsPcbTex,
      metalness: 0.3,
      roughness: 0.48,
    });
    const batteryCellMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      metalness: 0.45,
      roughness: 0.35,
    });
    const adcsMat = new THREE.MeshStandardMaterial({
      color: 0x6d28d9,
      metalness: 0.65,
      roughness: 0.28,
    });
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      metalness: 0.15,
      roughness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.85,
    });
    const antennaMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.92,
      roughness: 0.18,
    });

    const satRoot = new THREE.Group();
    scene.add(satRoot);

    let explodableParts: ExplodablePart[] = [];
    let currentExplode = stateRef.current.explodeFactor;
    let wingDeployAngle = stateRef.current.deployWings ? 1 : 0;
    let leftWingPivot: THREE.Group | null = null;
    let rightWingPivot: THREE.Group | null = null;

    let cameraTargetPos: THREE.Vector3 | null = null;
    let cameraTargetLook: THREE.Vector3 | null = null;

    const disposableGeos: THREE.BufferGeometry[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      disposableGeos.push(g);
      return g;
    };

    function registerMesh(mesh: THREE.Mesh, partId: string, bucket: THREE.Mesh[]) {
      mesh.userData.componentId = partId;
      mesh.layers.enable(1);
      if (!isSoftwareGl) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      bucket.push(mesh);
      return mesh;
    }

    function clearModel() {
      while (satRoot.children.length > 0) {
        satRoot.remove(satRoot.children[0]);
      }
      disposableGeos.forEach((g) => g.dispose());
      disposableGeos.length = 0;
      explodableParts = [];
      leftWingPivot = null;
      rightWingPivot = null;
    }

    function buildCubeSat(ff: CubeSatFormFactor) {
      clearModel();
      const spec = FORM_FACTOR_SPECS[ff];
      const W = spec.units.x * 1.15;
      const H = spec.units.y * 1.15;
      const D = spec.units.z * 1.15;

      // 1. Structural Frame (6061-T6 Rails + Corner Standoffs + End Frames)
      const frameGroup = new THREE.Group();
      const frameMeshes: THREE.Mesh[] = [];
      const railT = 0.085;
      const cornerCoords = [
        [-W / 2 + railT / 2, -D / 2 + railT / 2],
        [W / 2 - railT / 2, -D / 2 + railT / 2],
        [-W / 2 + railT / 2, D / 2 - railT / 2],
        [W / 2 - railT / 2, D / 2 - railT / 2],
      ];
      cornerCoords.forEach(([cx, cz]) => {
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(railT, H + 0.12, railT)),
          aluminumMat.clone()
        );
        rail.position.set(cx, 0, cz);
        frameGroup.add(registerMesh(rail, 'frame', frameMeshes));
      });
      // Horizontal perimeter ribs at each 1U boundary
      for (let u = 0; u <= spec.units.y; u++) {
        const y = -H / 2 + u * 1.15;
        const barFront = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(W, 0.05, 0.05)),
          aluminumMat.clone()
        );
        barFront.position.set(0, y, D / 2 - 0.03);
        const barBack = barFront.clone();
        barBack.position.set(0, y, -D / 2 + 0.03);
        const barLeft = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.05, 0.05, D)),
          aluminumMat.clone()
        );
        barLeft.position.set(-W / 2 + 0.03, y, 0);
        const barRight = barLeft.clone();
        barRight.position.set(W / 2 - 0.03, y, 0);
        [barFront, barBack, barLeft, barRight].forEach((m) =>
          frameGroup.add(registerMesh(m, 'frame', frameMeshes))
        );
      }
      satRoot.add(frameGroup);
      explodableParts.push({
        id: 'frame',
        group: frameGroup,
        basePos: new THREE.Vector3(0, 0, 0),
        explodeOffset: new THREE.Vector3(0, 0, 0),
        meshes: frameMeshes,
      });

      // 2. Solar Panels (Body-mounted + Deployable Wings)
      const solarGroup = new THREE.Group();
      const solarMeshes: THREE.Mesh[] = [];

      // Front & Back body-mounted panels
      const bodyPanelGeo = trackGeo(new THREE.BoxGeometry(W - 0.14, H - 0.12, 0.035));
      const backPanel = new THREE.Mesh(bodyPanelGeo, solarCellMat.clone());
      backPanel.position.set(0, 0, -D / 2 - 0.02);
      solarGroup.add(registerMesh(backPanel, 'solar', solarMeshes));

      // Hinged Left & Right deployable wings
      const wingWidth = ff === '12U' ? 2.15 : ff === '6U' ? 1.55 : ff === '3U' ? 1.25 : 0.95;
      const wingHeight = H - 0.08;
      const wingGeo = trackGeo(new THREE.BoxGeometry(wingWidth, wingHeight, 0.035));
      const wingBackGeo = trackGeo(new THREE.BoxGeometry(wingWidth + 0.04, wingHeight + 0.04, 0.02));

      leftWingPivot = new THREE.Group();
      leftWingPivot.position.set(-W / 2 - 0.02, 0, 0);
      const leftPanel = new THREE.Mesh(wingGeo, solarCellMat.clone());
      leftPanel.position.set(-wingWidth / 2 - 0.04, 0, 0.015);
      const leftBacking = new THREE.Mesh(wingBackGeo, darkAnodizedMat.clone());
      leftBacking.position.set(-wingWidth / 2 - 0.04, 0, -0.01);
      leftWingPivot.add(registerMesh(leftPanel, 'solar', solarMeshes));
      leftWingPivot.add(registerMesh(leftBacking, 'solar', solarMeshes));
      solarGroup.add(leftWingPivot);

      rightWingPivot = new THREE.Group();
      rightWingPivot.position.set(W / 2 + 0.02, 0, 0);
      const rightPanel = new THREE.Mesh(wingGeo, solarCellMat.clone());
      rightPanel.position.set(wingWidth / 2 + 0.04, 0, 0.015);
      const rightBacking = new THREE.Mesh(wingBackGeo, darkAnodizedMat.clone());
      rightBacking.position.set(wingWidth / 2 + 0.04, 0, -0.01);
      rightWingPivot.add(registerMesh(rightPanel, 'solar', solarMeshes));
      rightWingPivot.add(registerMesh(rightBacking, 'solar', solarMeshes));
      solarGroup.add(rightWingPivot);

      satRoot.add(solarGroup);
      explodableParts.push({
        id: 'solar',
        group: solarGroup,
        basePos: new THREE.Vector3(0, 0, 0),
        explodeOffset: new THREE.Vector3(0, 0, -1.1),
        meshes: solarMeshes,
      });

      // 3. Payload (Nadir Optical/Multispectral Aperture Assembly)
      const payloadGroup = new THREE.Group();
      const payloadMeshes: THREE.Mesh[] = [];
      const payloadY = H / 2 - 0.42;
      const housing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W * 0.78, 0.62, D * 0.78)),
        darkAnodizedMat.clone()
      );
      payloadGroup.add(registerMesh(housing, 'payload', payloadMeshes));

      const barrel = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.34, 28)),
        aluminumMat.clone()
      );
      barrel.position.set(0, 0.36, 0);
      payloadGroup.add(registerMesh(barrel, 'payload', payloadMeshes));

      const lens = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.06, 28)),
        lensMat.clone()
      );
      lens.position.set(0, 0.52, 0);
      payloadGroup.add(registerMesh(lens, 'payload', payloadMeshes));

      const baffle = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.27, 0.03, 12, 28)),
        kaptonGoldMat.clone()
      );
      baffle.rotation.x = Math.PI / 2;
      baffle.position.set(0, 0.52, 0);
      payloadGroup.add(registerMesh(baffle, 'payload', payloadMeshes));

      payloadGroup.position.set(0, payloadY, 0);
      satRoot.add(payloadGroup);
      explodableParts.push({
        id: 'payload',
        group: payloadGroup,
        basePos: new THREE.Vector3(0, payloadY, 0),
        explodeOffset: new THREE.Vector3(0, 1.35, 0),
        meshes: payloadMeshes,
      });

      // 4. Onboard Computer (OBC PC/104 Stack)
      const obcGroup = new THREE.Group();
      const obcMeshes: THREE.Mesh[] = [];
      const obcY = ff === '1U' ? 0.05 : H * 0.14;
      const pcbBoard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W * 0.76, 0.07, D * 0.76)),
        obcMat.clone()
      );
      obcGroup.add(registerMesh(pcbBoard, 'obc', obcMeshes));

      const cpuChip = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.06, 0.28)),
        darkAnodizedMat.clone()
      );
      cpuChip.position.set(0, 0.055, 0);
      obcGroup.add(registerMesh(cpuChip, 'obc', obcMeshes));

      obcGroup.position.set(0, obcY, 0);
      satRoot.add(obcGroup);
      explodableParts.push({
        id: 'obc',
        group: obcGroup,
        basePos: new THREE.Vector3(0, obcY, 0),
        explodeOffset: new THREE.Vector3(1.15, 0.35, 0.85),
        meshes: obcMeshes,
      });

      // 5. Battery Pack (18650 Li-Ion Cell Array)
      const battGroup = new THREE.Group();
      const battMeshes: THREE.Mesh[] = [];
      const battY = ff === '1U' ? -0.18 : -H * 0.06;
      const cellCount = ff === '12U' ? 8 : ff === '6U' ? 6 : ff === '3U' ? 4 : 2;
      const spacing = 0.22;
      for (let i = 0; i < cellCount; i++) {
        const cell = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.62, 18)),
          batteryCellMat.clone()
        );
        cell.rotation.z = Math.PI / 2;
        const row = Math.floor(i / 2);
        const col = i % 2;
        cell.position.set(0, (col - 0.5) * 0.18, (row - (Math.ceil(cellCount / 2) - 1) / 2) * spacing);
        battGroup.add(registerMesh(cell, 'battery', battMeshes));
      }
      const battBracket = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.68, 0.36, 0.1)),
        kaptonGoldMat.clone()
      );
      battBracket.position.set(0, 0, 0);
      battGroup.add(registerMesh(battBracket, 'battery', battMeshes));

      battGroup.position.set(0, battY, 0);
      satRoot.add(battGroup);
      explodableParts.push({
        id: 'battery',
        group: battGroup,
        basePos: new THREE.Vector3(0, battY, 0),
        explodeOffset: new THREE.Vector3(-1.25, -0.15, 0.9),
        meshes: battMeshes,
      });

      // 6. ADCS Module (3-Axis Reaction Wheels + Star Tracker)
      const adcsGroup = new THREE.Group();
      const adcsMeshes: THREE.Mesh[] = [];
      const adcsY = ff === '1U' ? -0.36 : -H * 0.26;
      const adcsChassis = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W * 0.72, 0.24, D * 0.72)),
        adcsMat.clone()
      );
      adcsGroup.add(registerMesh(adcsChassis, 'adcs', adcsMeshes));

      // Three orthogonal reaction wheels
      const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 20));
      const wheelX = new THREE.Mesh(wheelGeo, aluminumMat.clone());
      wheelX.rotation.z = Math.PI / 2;
      wheelX.position.set(0.24, 0.02, 0);
      const wheelY = new THREE.Mesh(wheelGeo, aluminumMat.clone());
      wheelY.position.set(0, 0.14, 0);
      const wheelZ = new THREE.Mesh(wheelGeo, aluminumMat.clone());
      wheelZ.rotation.x = Math.PI / 2;
      wheelZ.position.set(0, 0.02, 0.24);
      [wheelX, wheelY, wheelZ].forEach((w) => adcsGroup.add(registerMesh(w, 'adcs', adcsMeshes)));

      adcsGroup.position.set(0, adcsY, 0);
      satRoot.add(adcsGroup);
      explodableParts.push({
        id: 'adcs',
        group: adcsGroup,
        basePos: new THREE.Vector3(0, adcsY, 0),
        explodeOffset: new THREE.Vector3(1.15, -0.55, -0.75),
        meshes: adcsMeshes,
      });

      // 7. Communications Module (RF Transceiver + Shield Can)
      const commsGroup = new THREE.Group();
      const commsMeshes: THREE.Mesh[] = [];
      const commsY = -H / 2 + 0.26;
      const commsPcb = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W * 0.74, 0.08, D * 0.74)),
        commsMat.clone()
      );
      commsGroup.add(registerMesh(commsPcb, 'comms', commsMeshes));

      const rfShield = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.42, 0.11, 0.36)),
        aluminumMat.clone()
      );
      rfShield.position.set(0.06, 0.09, 0);
      commsGroup.add(registerMesh(rfShield, 'comms', commsMeshes));

      commsGroup.position.set(0, commsY, 0);
      satRoot.add(commsGroup);
      explodableParts.push({
        id: 'comms',
        group: commsGroup,
        basePos: new THREE.Vector3(0, commsY, 0),
        explodeOffset: new THREE.Vector3(-0.95, -0.95, -0.75),
        meshes: commsMeshes,
      });

      // 8. Antenna Assembly (Deployable UHF Dipoles + S-Band Patch Plate)
      const antGroup = new THREE.Group();
      const antMeshes: THREE.Mesh[] = [];
      const antY = -H / 2 - 0.06;

      const patchBase = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(W * 0.68, 0.06, D * 0.68)),
        darkAnodizedMat.clone()
      );
      antGroup.add(registerMesh(patchBase, 'antenna', antMeshes));

      const sBandPatch = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.36, 0.03, 0.36)),
        kaptonGoldMat.clone()
      );
      sBandPatch.position.set(0, -0.04, 0);
      antGroup.add(registerMesh(sBandPatch, 'antenna', antMeshes));

      // 4 angled nitinol tape-spring UHF dipole elements
      const rodGeo = trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 1.35, 10));
      const angles = [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
      angles.forEach((ang) => {
        const rod = new THREE.Mesh(rodGeo, antennaMat.clone());
        rod.position.set(Math.cos(ang) * 0.52, -0.42, Math.sin(ang) * 0.52);
        rod.rotation.z = -Math.cos(ang) * 0.92;
        rod.rotation.x = Math.sin(ang) * 0.92;
        antGroup.add(registerMesh(rod, 'antenna', antMeshes));
      });

      antGroup.position.set(0, antY, 0);
      satRoot.add(antGroup);
      explodableParts.push({
        id: 'antenna',
        group: antGroup,
        basePos: new THREE.Vector3(0, antY, 0),
        explodeOffset: new THREE.Vector3(0, -1.35, 0),
        meshes: antMeshes,
      });

      applySelectionHighlights(stateRef.current.selectedComponentId);
    }

    function applySelectionHighlights(selId: string | null) {
      for (const part of explodableParts) {
        const isSelected = selId === part.id;
        for (const m of part.meshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && mat.emissive) {
            if (isSelected) {
              mat.emissive.set('#06b6d4');
              mat.emissiveIntensity = 0.42;
            } else {
              mat.emissive.set('#000000');
              mat.emissiveIntensity = 0;
            }
          }
        }
      }
    }

    buildCubeSat(stateRef.current.formFactor);

    // Coalesced on-demand renderer with software WebGL fence pacing
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 75);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        renderDirty = false;
        const dt = Math.min(0.1, (now - lastTime) / 1000);
        lastTime = now;

        let needsMoreFrames = false;

        // Smoothly damp exploded view factor
        const targetExplode = stateRef.current.explodeFactor;
        if (Math.abs(currentExplode - targetExplode) > 0.002) {
          currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 7, dt);
          needsMoreFrames = true;
        } else {
          currentExplode = targetExplode;
        }

        // Smoothly damp solar wing deployment
        const targetWing = stateRef.current.deployWings ? 1 : 0;
        if (Math.abs(wingDeployAngle - targetWing) > 0.002) {
          wingDeployAngle = THREE.MathUtils.damp(wingDeployAngle, targetWing, 6, dt);
          needsMoreFrames = true;
        } else {
          wingDeployAngle = targetWing;
        }

        if (leftWingPivot && rightWingPivot) {
          // Folded = rotated 90 deg back against side wall; deployed = 0 rad extended out
          const foldRad = (1 - wingDeployAngle) * (Math.PI * 0.48);
          leftWingPivot.rotation.y = foldRad;
          rightWingPivot.rotation.y = -foldRad;
        }

        // Apply exploded positions
        for (const part of explodableParts) {
          part.group.position.set(
            part.basePos.x + part.explodeOffset.x * currentExplode,
            part.basePos.y + part.explodeOffset.y * currentExplode,
            part.basePos.z + part.explodeOffset.z * currentExplode
          );
        }

        // Smooth camera preset transitions
        if (cameraTargetPos && cameraTargetLook) {
          camera.position.lerp(cameraTargetPos, 1 - Math.exp(-7 * dt));
          controls.target.lerp(cameraTargetLook, 1 - Math.exp(-7 * dt));
          if (
            camera.position.distanceTo(cameraTargetPos) < 0.02 &&
            controls.target.distanceTo(cameraTargetLook) < 0.02
          ) {
            camera.position.copy(cameraTargetPos);
            controls.target.copy(cameraTargetLook);
            cameraTargetPos = null;
            cameraTargetLook = null;
          } else {
            needsMoreFrames = true;
          }
        }

        controls.update();
        applySelectionHighlights(stateRef.current.selectedComponentId);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMoreFrames) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', () => requestRender());
    controls.addEventListener('start', () => {
      cameraTargetPos = null;
      cameraTargetLook = null;
    });

    // Raycasting for component picking
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return; // Ignore orbit drag
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(satRoot.children, true);
      if (hits.length > 0) {
        const compId = hits[0].object.userData.componentId as string | undefined;
        if (compId) {
          stateRef.current.onSelectComponent(compId);
          requestRender();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp layout adaptation
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    apiRef.current = {
      rebuildModel: () => {
        buildCubeSat(stateRef.current.formFactor);
        requestRender();
      },
      requestRender,
      setCameraPreset: (preset) => {
        cameraTargetLook = new THREE.Vector3(0, 0, 0);
        if (preset === 'iso') cameraTargetPos = new THREE.Vector3(4.6, 3.3, 5.2);
        else if (preset === 'front') cameraTargetPos = new THREE.Vector3(0, 0.2, 6.2);
        else if (preset === 'top') cameraTargetPos = new THREE.Vector3(0.2, 6.4, 1.4);
        else if (preset === 'payload') cameraTargetPos = new THREE.Vector3(2.4, 3.8, 2.8);
        requestRender();
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      clearModel();
      envTex.dispose();
      solarTex.dispose();
      obcPcbTex.dispose();
      commsPcbTex.dispose();
      starfield.geometry.dispose();
      (starfield.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    apiRef.current.rebuildModel?.();
  }, [formFactor]);

  useEffect(() => {
    apiRef.current.requestRender?.();
  }, [selectedComponentId, explodeFactor, deployWings]);

  return (
    <div className="relative w-full h-full min-h-[540px] bg-[#060912] rounded-xl border border-slate-800 overflow-hidden select-none">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Spec Overlay */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 flex flex-col gap-1">
        <div className="text-xs font-mono text-cyan-400">
          Interactive 3D Spacecraft CAD · {formFactor} Bus ({FORM_FACTOR_SPECS[formFactor].dimensionsCm})
        </div>
        <div className="text-xs text-slate-400">
          Drag to orbit · Scroll to zoom · Click any subsystem to inspect
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock (Zero Viewport Occlusion, no backdrop-filter over WebGL) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-300 bg-[#0b1222] border border-slate-700/80 border-b-0 rounded-t-lg hover:text-cyan-300 transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show 3D Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-4 px-4 py-2.5 bg-[#0b1222]/95 border border-slate-700/80 rounded-xl shadow-xl">
            {/* Form Factor Switcher */}
            <div className="flex items-center gap-1 bg-[#060912] p-1 rounded-lg border border-slate-800">
              {(['1U', '2U', '3U', '6U', '12U'] as CubeSatFormFactor[]).map((ff) => (
                <button
                  key={ff}
                  type="button"
                  onClick={() => onFormFactorChange(ff)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap ${
                    formFactor === ff
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {ff}
                </button>
              ))}
            </div>

            {/* Exploded View Slider */}
            <div className="flex items-center gap-2.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-xs text-slate-300 whitespace-nowrap">Exploded View</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(explodeFactor * 100)}
                onChange={(e) => onExplodeChange(Number(e.target.value) / 100)}
                aria-label="Exploded View Separation"
                className="w-28 h-1.5 cursor-pointer"
              />
              <span className="text-xs font-mono tabular-nums text-cyan-300 w-9 text-right">
                {Math.round(explodeFactor * 100)}%
              </span>
            </div>

            {/* Solar Wing Toggle */}
            <button
              type="button"
              onClick={() => setDeployWings((w) => !w)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                deployWings
                  ? 'bg-blue-500/15 border-blue-500/40 text-blue-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {deployWings ? 'Arrays Deployed' : 'Arrays Stowed'}
            </button>

            {/* Camera View Presets */}
            <div className="flex items-center gap-1 border-l border-slate-800 pl-3">
              {(
                [
                  ['iso', 'Iso'],
                  ['front', 'Front'],
                  ['top', 'Top'],
                  ['payload', 'Payload'],
                ] as const
              ).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => apiRef.current.setCameraPreset?.(preset)}
                  className="px-2.5 py-1 text-xs text-slate-300 hover:text-cyan-300 hover:bg-slate-800/80 rounded-md transition-colors whitespace-nowrap"
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  onExplodeChange(0);
                  onSelectComponent(null);
                  apiRef.current.setCameraPreset?.('iso');
                }}
                title="Reset View"
                className="p-1.5 text-slate-400 hover:text-cyan-300 rounded-md transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
