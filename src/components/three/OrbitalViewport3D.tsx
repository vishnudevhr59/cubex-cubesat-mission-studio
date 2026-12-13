import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play } from 'lucide-react';
import {
  EARTH_RADIUS_KM,
  IDRSS_GEO_LON_DEG,
  computeElevationAngleDeg,
  computeIdrssRelayStatus,
  computeInstantDopplerKhz,
  computeLinkBudgetDb,
  computeOrbitMetrics,
  propagateSubSatellitePoint,
} from '../../engine/orbitalPhysics';
import type { MissionConfig } from '../../types/mission';

export type OrbitalCameraMode = 'overview' | 'bus-closeup' | 'istrac-horizon';
export type SimSpeedPreset = 0 | 1 | 10 | 60;

export interface OrbitalLiveTelemetry {
  elapsedMinutes: number;
  lat: number;
  lon: number;
  isSunlit: boolean;
  activeStation: string | null;
  activeStationCode: string | null;
  elevationDeg: number | null;
  azimuthDeg: number | null;
  dopplerKhz: number | null;
  ebN0Db: number | null;
  linkMarginDb: number | null;
  instantSolarW: number;
  instantLoadW: number;
  solarWingAngleDeg: number;
  spadexRangeM: number | null;
  idrssLinked: boolean;
  idrssThroughputMbps: number;
  busTempC: number;
  heaterActive: boolean;
  batterySoCPct: number;
  batteryDoDPct: number;
}

interface OrbitalViewport3DProps {
  mission: MissionConfig;
  externalElapsedMinutes?: number;
  jumpToMinute?: { minute: number; nonce: number } | null;
  speedPreset?: SimSpeedPreset;
  onSpeedPresetChange?: (speed: SimSpeedPreset) => void;
  onTelemetryTick?: (data: OrbitalLiveTelemetry) => void;
  minHeightClass?: string;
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

function latLonToVec3(latDeg: number, lonDeg: number, radius: number, out: THREE.Vector3): THREE.Vector3 {
  const phi = ((90 - latDeg) * Math.PI) / 180;
  const theta = ((lonDeg + 180) * Math.PI) / 180;
  out.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

/**
 * Generates high-contrast procedural Day Earth surface texture (zero external image URLs).
 */
function createProceduralEarthTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0f3057');
  ocean.addColorStop(0.5, '#092347');
  ocean.addColorStop(1, '#0f3057');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle lat/lon engineering graticule
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * 1024;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  const continents: Array<Array<[number, number]>> = [
    [
      [-168, 66], [-140, 70], [-95, 68], [-65, 60], [-56, 48], [-76, 36],
      [-82, 25], [-98, 22], [-90, 14], [-80, 9], [-105, 19], [-118, 32],
      [-125, 48], [-152, 60],
    ],
    [[-52, 60], [-42, 60], [-20, 72], [-28, 82], [-58, 78]],
    [
      [-78, 9], [-62, 11], [-35, -6], [-38, -22], [-55, -36],
      [-68, -54], [-75, -45], [-72, -18], [-81, -4],
    ],
    [
      [-10, 36], [5, 43], [16, 40], [28, 41], [42, 48], [60, 68],
      [28, 71], [6, 62], [-8, 52],
    ],
    [[11, 77], [24, 77], [26, 80], [13, 80]],
    [
      [-16, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [51, 10],
      [40, -12], [32, -26], [19, -35], [12, -16], [8, 4], [-10, 5],
    ],
    // Asia + defined Indian Subcontinent
    [
      [40, 42], [60, 68], [105, 74], [145, 70], [170, 64], [156, 52],
      [135, 38], [122, 30], [108, 12], [100, 2], [96, 16], [89, 22],
      [85, 20], [80, 13], [77.5, 8], [74, 15], [72, 21], [68, 23],
      [66, 25], [52, 26], [36, 32],
    ],
    [[79.7, 9.5], [81.8, 7.5], [80.5, 6.0], [79.8, 7.2]],
    [[109, 1], [115, 5], [119, 5], [118, -3], [111, -3]],
    [[114, -22], [130, -12], [143, -12], [153, -28], [148, -38], [132, -33], [115, -34]],
    [[-180, -72], [-120, -74], [-60, -68], [0, -71], [70, -68], [140, -70], [180, -72], [180, -90], [-180, -90]],
  ];

  const drawPoly = (pts: Array<[number, number]>, fill: string, stroke: string) => {
    ctx.beginPath();
    pts.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  };

  continents.forEach((poly, i) => {
    if (i === continents.length - 1) {
      drawPoly(poly, '#cbd5e1', '#94a3b8');
    } else {
      drawPoly(poly, '#1d4d63', '#38bdf877');
    }
  });

  const polarGrad = ctx.createLinearGradient(0, 0, 0, 44);
  polarGrad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
  polarGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = polarGrad;
  ctx.fillRect(0, 0, 1024, 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Generates procedural Night-Side City Lights texture for Day/Night Terminator Shading.
 */
function createProceduralNightLightsTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#030816';
  ctx.fillRect(0, 0, 1024, 512);

  // Major metropolitan & orbital-track night light hubs [lon, lat, radius]
  const hubs: Array<[number, number, number]> = [
    [77.5, 13.0, 11], // Bengaluru
    [72.8, 19.0, 12], // Mumbai
    [77.2, 28.6, 13], // Delhi NCR
    [80.2, 13.0, 10], // Chennai
    [88.3, 22.5, 11], // Kolkata
    [78.4, 17.4, 10], // Hyderabad
    [80.9, 26.8, 9],  // Lucknow
    [55.3, 25.2, 9],  // Dubai
    [103.8, 1.3, 10], // Singapore
    [114.9, 4.9, 7],  // Brunei
    [57.5, -20.2, 6], // Mauritius
    [121.4, 31.2, 13], // Shanghai
    [116.4, 39.9, 12], // Beijing
    [139.7, 35.7, 13], // Tokyo
    [2.3, 48.8, 13],  // Paris
    [-0.1, 51.5, 12], // London
    [13.4, 52.5, 11], // Berlin
    [37.6, 55.7, 11], // Moscow
    [31.2, 30.0, 10], // Cairo
    [-74.0, 40.7, 14], // New York
    [-87.6, 41.8, 11], // Chicago
    [-118.2, 34.0, 12], // Los Angeles
    [-46.6, -23.5, 11], // Sao Paulo
    [151.2, -33.8, 9],  // Sydney
  ];

  hubs.forEach(([lon, lat, r]) => {
    const cx = ((lon + 180) / 360) * 1024;
    const cy = ((90 - lat) / 180) * 512;
    const grad = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, r * 1.4);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    grad.addColorStop(0.35, 'rgba(245, 158, 11, 0.65)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createStationSprite(code: string, isPrimary: boolean): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.9)' : 'rgba(11, 18, 34, 0.88)';
  ctx.strokeStyle = isPrimary ? '#34d399' : '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(6, 6, 116, 36, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = isPrimary ? '#ecfdf5' : '#fef3c7';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 64, 25);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.46, 0.175, 1);
  return { sprite, texture, material };
}

/**
 * Helper to construct a sleek composite 3D vector arrow (shaft + cone) pointing along +Y.
 */
function createVectorArrow(colorHex: number, length: number): {
  group: THREE.Group;
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
} {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: colorHex });
  const shaftLen = length * 0.78;
  const headLen = length * 0.22;
  const shaftGeo = new THREE.CylinderGeometry(0.014, 0.014, shaftLen, 10);
  shaftGeo.translate(0, shaftLen / 2, 0);
  const headGeo = new THREE.ConeGeometry(0.042, headLen, 12);
  headGeo.translate(0, shaftLen + headLen / 2, 0);
  group.add(new THREE.Mesh(shaftGeo, mat), new THREE.Mesh(headGeo, mat));
  return { group, disposables: [mat, shaftGeo, headGeo] };
}

interface StationVisualEntry {
  id: string;
  code: string;
  name: string;
  coneMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  markerMat: THREE.MeshBasicMaterial;
  coneMesh: THREE.Mesh;
}

const SPEED_PRESETS: Array<SimSpeedPreset> = [1, 10, 60];
const CAMERA_MODES: Array<{ id: OrbitalCameraMode; label: string }> = [
  { id: 'overview', label: 'Orbital Overview' },
  { id: 'bus-closeup', label: 'Bus Close-Up' },
  { id: 'istrac-horizon', label: 'ISTRAC Horizon' },
];

export const OrbitalViewport3D: React.FC<OrbitalViewport3DProps> = ({
  mission,
  externalElapsedMinutes,
  jumpToMinute,
  speedPreset,
  onSpeedPresetChange,
  onTelemetryTick,
  minHeightClass = 'min-h-[500px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [internalSpeed, setInternalSpeed] = useState<SimSpeedPreset>(10);
  const [cameraMode, setCameraMode] = useState<OrbitalCameraMode>('overview');
  const [showSwathRibbon, setShowSwathRibbon] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showCones, setShowCones] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const activeSpeed = speedPreset ?? (playing ? internalSpeed : 0);
  const isEffectivePlaying = activeSpeed > 0;
  const handleSpeedSelect = (spd: SimSpeedPreset) => {
    setInternalSpeed(spd);
    setPlaying(spd > 0);
    onSpeedPresetChange?.(spd);
  };

  const stateRef = useRef({
    mission,
    playing,
    activeSpeed,
    cameraMode,
    showSwathRibbon,
    showVectors,
    showCones,
    externalElapsedMinutes,
    onTelemetryTick,
  });
  stateRef.current = {
    mission,
    playing,
    activeSpeed,
    cameraMode,
    showSwathRibbon,
    showVectors,
    showCones,
    externalElapsedMinutes,
    onTelemetryTick,
  };

  const apiRef = useRef<{
    rebuildOrbitDecorations?: () => void;
    updateSatScale?: () => void;
    applyCameraMode?: (mode: OrbitalCameraMode) => void;
    setSimMinute?: (min: number) => void;
  }>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040710');

    const width = container.clientWidth || 820;
    const height = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.05, 160);

    const defaultCamPos = latLonToVec3(18, 76, 8.6, new THREE.Vector3());
    camera.position.copy(defaultCamPos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x050914, 0.45);
    scene.add(hemi);

    // Sun Direction (illuminating ~10:30 AM local time over India so terminator cuts across Indian Ocean / Asia)
    const sunDirection = new THREE.Vector3(10.5, 4.2, -8.2).normalize();
    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.5);
    sunLight.position.copy(sunDirection).multiplyScalar(18);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x0ea5e9, 0.55);
    rimLight.position.copy(sunDirection).multiplyScalar(-14);
    scene.add(rimLight);

    // Starfield
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 36 + Math.random() * 48;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.11, transparent: true, opacity: 0.65 });
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    scene.add(stars);

    const EARTH_R = 2.6;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const earthTex = createProceduralEarthTexture(maxAniso);
    const nightTex = createProceduralNightLightsTexture(maxAniso);

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    // PBR Earth Material extended via onBeforeCompile for Day/Night Terminator & Night City Lights
    const earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.72,
      metalness: 0.08,
    });
    earthMat.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = { value: sunDirection.clone() };
      shader.uniforms.uNightMap = { value: nightTex };
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec3 vWorldNormalTerm;
           varying vec2 vTermUv;`
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           vWorldNormalTerm = normalize(mat3(modelMatrix) * objectNormal);
           vTermUv = uv;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec3 uSunDir;
           uniform sampler2D uNightMap;
           varying vec3 vWorldNormalTerm;
           varying vec2 vTermUv;`
        )
        .replace(
          '#include <dithering_fragment>',
          `float ndl = dot(normalize(vWorldNormalTerm), normalize(uSunDir));
           float dayFactor = smoothstep(-0.14, 0.18, ndl);
           float twilight = exp(-pow(ndl * 7.5, 2.0));
           vec3 nightCol = texture2D(uNightMap, vTermUv).rgb;
           vec3 nightLit = nightCol * 1.65 + vec3(0.015, 0.03, 0.065);
           gl_FragColor.rgb = mix(nightLit, gl_FragColor.rgb, dayFactor);
           gl_FragColor.rgb += vec3(0.22, 0.42, 0.65) * twilight * 0.24;
           #include <dithering_fragment>`
        );
    };

    const earthMesh = new THREE.Mesh(new THREE.SphereGeometry(EARTH_R, 64, 48), earthMat);
    earthGroup.add(earthMesh);

    // Atmospheric rim shell
    const atmosMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.032, 48, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.15,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    earthGroup.add(atmosMesh);

    const decorGroup = new THREE.Group();
    earthGroup.add(decorGroup);

    // =========================================================================
    // COMPOSITE 3D CUBESAT WITH ARTICULATING GOLD SOLAR WINGS + SPADEX TARGET
    // =========================================================================
    const satGroup = new THREE.Group();
    const satModelGroup = new THREE.Group();
    const satBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.22 });
    const satRailMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.18 });
    const satWingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.65,
      roughness: 0.16,
      emissive: 0xb45309,
      emissiveIntensity: 0.3,
    });
    const satLensMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.75, roughness: 0.18 });

    const satBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.21, 0.13), satBodyMat);
    const satCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.035, 16), satRailMat);
    satCollar.position.set(0, 0.115, 0);
    const satLens = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.042, 16), satLensMat);
    satLens.position.set(0, -0.115, 0);

    // Articulating Solar Wing Pivots (Left & Right)
    const wingPivotL = new THREE.Group();
    wingPivotL.position.set(-0.07, 0, 0);
    const satWingL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.135, 0.016), satWingMat);
    satWingL.position.set(-0.17, 0, 0);
    const wingHingeL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), satRailMat);
    wingPivotL.add(satWingL, wingHingeL);

    const wingPivotR = new THREE.Group();
    wingPivotR.position.set(0.07, 0, 0);
    const satWingR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.135, 0.016), satWingMat);
    satWingR.position.set(0.17, 0, 0);
    const wingHingeR = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), satRailMat);
    wingPivotR.add(satWingR, wingHingeR);

    satModelGroup.add(satBody, satCollar, satLens, wingPivotL, wingPivotR);
    satGroup.add(satModelGroup);

    // Nadir optical swath cone
    const swathGeo = new THREE.ConeGeometry(0.22, 0.6, 20, 1, true);
    swathGeo.translate(0, -0.3, 0);
    const swathMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.19,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nadirCone = new THREE.Mesh(swathGeo, swathMat);
    satGroup.add(nadirCone);
    earthGroup.add(satGroup);

    // BAS-1 / SpaDeX Bharatiya Docking System Target Co-Orbiting Module
    const spadexGroup = new THREE.Group();
    const basCore = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.24, 18), satBodyMat);
    basCore.rotation.z = Math.PI / 2;
    const bdsRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.012, 10, 20),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.18 })
    );
    bdsRing.position.set(-0.125, 0, 0);
    bdsRing.rotation.y = Math.PI / 2;
    const basPanelTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.014), satWingMat);
    basPanelTop.position.set(0.02, 0.17, 0);
    const basPanelBot = basPanelTop.clone();
    basPanelBot.position.set(0.02, -0.17, 0);
    spadexGroup.add(basCore, bdsRing, basPanelTop, basPanelBot);
    spadexGroup.visible = false;
    earthGroup.add(spadexGroup);

    // Lidar Alignment Beam between Chaser CubeSat and BAS-1 / SpaDeX Target
    const lidarGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const lidarMat = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.95 });
    const lidarBeam = new THREE.Line(lidarGeo, lidarMat);
    lidarBeam.visible = false;
    earthGroup.add(lidarBeam);

    // TDS-01 Hall-Effect Electric Propulsion Ion Plume Cone (attached to satModelGroup)
    const epPlumeGeo = new THREE.ConeGeometry(0.055, 0.34, 14, 1, true);
    epPlumeGeo.rotateX(Math.PI / 2);
    epPlumeGeo.translate(0, 0, -0.24);
    const epPlumeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const epPlumeMesh = new THREE.Mesh(epPlumeGeo, epPlumeMat);
    epPlumeMesh.visible = false;
    satModelGroup.add(epPlumeMesh);

    // IDRSS-1 GEO Data Relay Satellite Node (visualized at elevated relay shell over 0°N, 83°E)
    const idrssPos = latLonToVec3(0, IDRSS_GEO_LON_DEG, EARTH_R * 2.25, new THREE.Vector3());
    const idrssNode = new THREE.Group();
    const idrssCoreGeo = new THREE.OctahedronGeometry(0.11, 0);
    const idrssCoreMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x7e22ce,
      emissiveIntensity: 0.65,
      metalness: 0.6,
      roughness: 0.25,
    });
    const idrssRingGeo = new THREE.TorusGeometry(0.18, 0.012, 8, 24);
    const idrssRingMat = new THREE.MeshBasicMaterial({ color: 0xd8b4fe, transparent: true, opacity: 0.7 });
    idrssNode.add(new THREE.Mesh(idrssCoreGeo, idrssCoreMat), new THREE.Mesh(idrssRingGeo, idrssRingMat));
    idrssNode.position.copy(idrssPos);
    const idrssLabel = createStationSprite('IDRSS-1', false);
    idrssLabel.sprite.position.set(0, 0.28, 0);
    idrssNode.add(idrssLabel.sprite);
    earthGroup.add(idrssNode);

    const idrssLinkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), idrssPos.clone()]);
    const idrssLinkMat = new THREE.LineBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.72 });
    const idrssLinkLine = new THREE.Line(idrssLinkGeo, idrssLinkMat);
    idrssLinkLine.visible = false;
    earthGroup.add(idrssLinkLine);

    // Sun-Vector (Gold) & Nadir-Pointing (Cyan) Gimbal Arrows anchored to Sat position
    const vectorsGroup = new THREE.Group();
    const sunArrow = createVectorArrow(0xfbbf24, 0.65);
    const nadirArrow = createVectorArrow(0x22d3ee, 0.56);
    vectorsGroup.add(sunArrow.group, nadirArrow.group);
    earthGroup.add(vectorsGroup);

    // Live RF Lock Beam + Animated Uplink / Downlink Data Burst Pulses
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const linkMat = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.95 });
    const linkLine = new THREE.Line(linkGeo, linkMat);
    linkLine.visible = false;
    earthGroup.add(linkLine);

    const pulseGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const downlinkPulseMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const uplinkPulseMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const rfPulses: Array<{ mesh: THREE.Mesh; direction: 'down' | 'up'; phaseOffset: number }> = [];
    for (let i = 0; i < 6; i++) {
      const dir = i < 3 ? 'down' : 'up';
      const mesh = new THREE.Mesh(pulseGeo, dir === 'down' ? downlinkPulseMat : uplinkPulseMat);
      mesh.visible = false;
      earthGroup.add(mesh);
      rfPulses.push({ mesh, direction: dir, phaseOffset: (i % 3) / 3 });
    }

    let swathRibbonMesh: THREE.Mesh | null = null;
    const stationVisuals: StationVisualEntry[] = [];
    const disposableDecor: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

    function getSatOrbitRadius(m: MissionConfig): number {
      const realRatio = (EARTH_RADIUS_KM + m.orbit.altitudeKm) / EARTH_RADIUS_KM;
      return EARTH_R * (1 + (realRatio - 1) * 2.55);
    }

    function updateSatScale() {
      const ff = stateRef.current.mission.formFactor;
      const scale = ff === '12U' ? 1.3 : ff === '6U' ? 1.12 : ff === '3U' ? 0.96 : 0.82;
      satModelGroup.scale.setScalar(scale);
    }

    function rebuildOrbitDecorations() {
      while (decorGroup.children.length > 0) {
        decorGroup.remove(decorGroup.children[0]);
      }
      disposableDecor.forEach((d) => d.dispose());
      disposableDecor.length = 0;
      stationVisuals.length = 0;
      swathRibbonMesh = null;

      const m = stateRef.current.mission;
      const metrics = computeOrbitMetrics(m);
      const orbitR = getSatOrbitRadius(m);

      // 1. Orbital Trajectory Ring
      const orbitPts: THREE.Vector3[] = [];
      const steps = 180;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * metrics.periodMinutes;
        const sub = propagateSubSatellitePoint(m, t);
        orbitPts.push(latLonToVec3(sub.lat, sub.lon, orbitR, new THREE.Vector3()));
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
      const orbitMat = new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.9 });
      disposableDecor.push(orbitGeo, orbitMat);
      decorGroup.add(new THREE.Line(orbitGeo, orbitMat));

      // 2. Ground Track Centerline + Live Ground-Track Swath Ribbon
      const gtSteps = 260;
      const gtDuration = metrics.periodMinutes * 1.85;
      const trackPts: THREE.Vector3[] = [];
      const ribbonPositions: number[] = [];
      const ribbonIndices: number[] = [];
      const halfSwathAngle = Math.min(0.065, Math.max(0.028, (metrics.swathFootprintKm / EARTH_RADIUS_KM) * 1.35));

      const pCur = new THREE.Vector3();
      const pNext = new THREE.Vector3();
      const tang = new THREE.Vector3();
      const norm = new THREE.Vector3();
      const side = new THREE.Vector3();
      const leftPt = new THREE.Vector3();
      const rightPt = new THREE.Vector3();

      for (let i = 0; i <= gtSteps; i++) {
        const t = (i / gtSteps) * gtDuration;
        const sub = propagateSubSatellitePoint(m, t);
        const subNext = propagateSubSatellitePoint(m, t + 0.35);
        latLonToVec3(sub.lat, sub.lon, EARTH_R * 1.008, pCur);
        latLonToVec3(subNext.lat, subNext.lon, EARTH_R * 1.008, pNext);
        trackPts.push(pCur.clone());

        norm.copy(pCur).normalize();
        tang.subVectors(pNext, pCur).normalize();
        side.crossVectors(tang, norm).normalize();

        leftPt
          .copy(norm)
          .addScaledVector(side, halfSwathAngle)
          .normalize()
          .multiplyScalar(EARTH_R * 1.007);
        rightPt
          .copy(norm)
          .addScaledVector(side, -halfSwathAngle)
          .normalize()
          .multiplyScalar(EARTH_R * 1.007);

        ribbonPositions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
        if (i < gtSteps) {
          const base = i * 2;
          ribbonIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }

      const gtGeo = new THREE.BufferGeometry().setFromPoints(trackPts);
      const gtMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72 });
      disposableDecor.push(gtGeo, gtMat);
      decorGroup.add(new THREE.Line(gtGeo, gtMat));

      const ribbonGeo = new THREE.BufferGeometry();
      ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonPositions, 3));
      ribbonGeo.setIndex(ribbonIndices);
      ribbonGeo.computeVertexNormals();
      const ribbonMat = new THREE.MeshBasicMaterial({
        color: 0x06b6d4,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      disposableDecor.push(ribbonGeo, ribbonMat);
      swathRibbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
      swathRibbonMesh.visible = stateRef.current.showSwathRibbon;
      decorGroup.add(swathRibbonMesh);

      // 3. Observation Target Regions
      const ringGeo = new THREE.RingGeometry(0.1, 0.135, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.88,
      });
      disposableDecor.push(ringGeo, ringMat);
      m.targets
        .filter((t) => t.enabled)
        .forEach((target) => {
          const pos = latLonToVec3(target.lat, target.lon, EARTH_R * 1.012, new THREE.Vector3());
          const ring = new THREE.Mesh(ringGeo, ringMat);
          ring.position.copy(pos);
          ring.lookAt(pos.clone().multiplyScalar(2));
          decorGroup.add(ring);
        });

      // 4. ISTRAC Ground Stations with Live Communication Beam Cones & Callsign Sprites
      const gsSphereGeo = new THREE.SphereGeometry(0.052, 14, 14);
      const gsHaloGeo = new THREE.RingGeometry(0.08, 0.12, 24);
      const coneHeight = Math.max(0.55, orbitR - EARTH_R + 0.14);
      const gsConeGeo = new THREE.ConeGeometry(0.46, coneHeight, 24, 1, true);
      gsConeGeo.rotateX(Math.PI);
      gsConeGeo.translate(0, coneHeight / 2, 0);
      disposableDecor.push(gsSphereGeo, gsHaloGeo, gsConeGeo);

      const upY = new THREE.Vector3(0, 1, 0);

      m.groundStations
        .filter((gs) => gs.enabled)
        .forEach((gs) => {
          const pos = latLonToVec3(gs.lat, gs.lon, EARTH_R * 1.01, new THREE.Vector3());
          const normal = pos.clone().normalize();
          const isBlr = gs.code === 'BLR';

          const markerMat = new THREE.MeshBasicMaterial({ color: isBlr ? 0x22d3ee : 0xf59e0b });
          const haloMat = new THREE.MeshBasicMaterial({
            color: isBlr ? 0x22d3ee : 0xf59e0b,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          });
          const coneMat = new THREE.MeshBasicMaterial({
            color: isBlr ? 0x06b6d4 : 0xf59e0b,
            transparent: true,
            opacity: 0.09,
            side: THREE.DoubleSide,
            depthWrite: false,
          });
          disposableDecor.push(markerMat, haloMat, coneMat);

          const marker = new THREE.Mesh(gsSphereGeo, markerMat);
          marker.position.copy(pos);

          const halo = new THREE.Mesh(gsHaloGeo, haloMat);
          halo.position.copy(pos);
          halo.lookAt(pos.clone().multiplyScalar(2));

          const coneMesh = new THREE.Mesh(gsConeGeo, coneMat);
          coneMesh.position.copy(pos);
          coneMesh.quaternion.setFromUnitVectors(upY, normal);
          coneMesh.visible = stateRef.current.showCones;

          const { sprite, texture, material } = createStationSprite(gs.code, isBlr);
          disposableDecor.push(texture, material);
          sprite.position.copy(pos).addScaledVector(normal, 0.24);

          decorGroup.add(marker, halo, coneMesh, sprite);

          stationVisuals.push({
            id: gs.id,
            code: gs.code,
            name: gs.name,
            coneMat,
            haloMat,
            markerMat,
            coneMesh,
          });
        });
    }

    updateSatScale();
    rebuildOrbitDecorations();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.75;
    controls.maxDistance = 17;

    // Camera transition state (yields immediately when user manually drags in Overview/Horizon)
    let transitionActive = false;
    const desiredCamPos = defaultCamPos.clone();
    const desiredTarget = new THREE.Vector3(0, 0, 0);

    controls.addEventListener('start', () => {
      if (stateRef.current.cameraMode !== 'bus-closeup') {
        transitionActive = false;
      }
    });

    function applyCameraMode(mode: OrbitalCameraMode) {
      if (mode === 'overview') {
        desiredCamPos.copy(defaultCamPos);
        desiredTarget.set(0, 0, 0);
        transitionActive = true;
      } else if (mode === 'istrac-horizon') {
        // Position camera just above Bengaluru Peenya (13.03°N, 77.51°E) gazing up along orbital horizon
        const blrSurface = latLonToVec3(13.034, 77.512, EARTH_R * 1.12, new THREE.Vector3());
        const blrUp = blrSurface.clone().normalize();
        const horizonLook = latLonToVec3(26.0, 82.0, EARTH_R * 1.48, new THREE.Vector3());
        desiredCamPos.copy(blrSurface).addScaledVector(blrUp, 0.35);
        desiredTarget.copy(horizonLook);
        transitionActive = true;
      } else {
        transitionActive = true;
      }
    }

    // Pre-allocated vectors for zero-GC render loop
    const _satVec = new THREE.Vector3();
    const _satNextVec = new THREE.Vector3();
    const _satForward = new THREE.Vector3();
    const _gsVec = new THREE.Vector3();
    const _nadirDir = new THREE.Vector3();
    const _downAxis = new THREE.Vector3(0, -1, 0);
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _closeOffset = new THREE.Vector3();
    const _pulsePos = new THREE.Vector3();
    const _spadexPos = new THREE.Vector3();

    let simMinutes = 0;
    let lastTime = performance.now();
    let lastTelemetryPush = 0;
    let frameId = 0;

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
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      const now = performance.now();
      const dt = Math.min(0.15, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      if (typeof s.externalElapsedMinutes === 'number') {
        simMinutes = s.externalElapsedMinutes;
      } else if (s.activeSpeed > 0) {
        simMinutes = (simMinutes + dt * (s.activeSpeed * 0.16)) % 1440;
      }

      if (swathRibbonMesh) {
        swathRibbonMesh.visible = s.showSwathRibbon;
      }

      const sub = propagateSubSatellitePoint(s.mission, simMinutes);
      const subAhead = propagateSubSatellitePoint(s.mission, simMinutes + 0.15);
      const orbitR = getSatOrbitRadius(s.mission);
      latLonToVec3(sub.lat, sub.lon, orbitR, _satVec);
      latLonToVec3(subAhead.lat, subAhead.lon, orbitR, _satNextVec);
      satGroup.position.copy(_satVec);

      // Orient spacecraft nadir sensor toward Earth center
      _nadirDir.copy(_satVec).negate().normalize();
      satGroup.quaternion.setFromUnitVectors(_downAxis, _nadirDir);

      // Articulate Gold GaAs Solar Wings smoothly to track the Sun vector
      const sunAngleRad = Math.atan2(sunDirection.y, sunDirection.x) + (sub.phaseDeg * Math.PI) / 180;
      const wingTilt = Math.sin(sunAngleRad) * 0.72;
      wingPivotL.rotation.x = THREE.MathUtils.damp(wingPivotL.rotation.x, wingTilt, 5, dt);
      wingPivotR.rotation.x = THREE.MathUtils.damp(wingPivotR.rotation.x, wingTilt, 5, dt);

      // Update Sun-Vector (Gold) & Nadir-Pointing (Cyan) Gimbal Arrows
      vectorsGroup.visible = s.showVectors;
      vectorsGroup.position.copy(_satVec);
      sunArrow.group.quaternion.setFromUnitVectors(_upAxis, sunDirection);
      nadirArrow.group.quaternion.setFromUnitVectors(_upAxis, _nadirDir);

      // TDS-01 Hall-Effect Electric Propulsion Ion Plume visibility
      const isTdsEp = s.mission.orbit.launchProfile === 'tds01-ep' && (s.mission.specialOps?.tdsEpActive ?? true);
      epPlumeMesh.visible = isTdsEp;
      if (isTdsEp) {
        epPlumeMat.opacity = 0.48 + 0.2 * Math.sin(now * 0.012);
      }

      // IDRSS-1 GEO Data Relay visibility & link beam
      const idrssStatus = computeIdrssRelayStatus(sub.lat, sub.lon, s.mission.orbit.altitudeKm);
      const idrssEnabled = s.mission.specialOps?.idrssRelayEnabled ?? true;
      idrssNode.rotation.y += dt * 0.45;
      if (idrssEnabled && idrssStatus.linked) {
        const idAttr = idrssLinkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        idAttr.setXYZ(0, _satVec.x, _satVec.y, _satVec.z);
        idAttr.setXYZ(1, idrssPos.x, idrssPos.y, idrssPos.z);
        idAttr.needsUpdate = true;
        idrssLinkLine.visible = true;
      } else {
        idrssLinkLine.visible = false;
      }

      // PSLV-C60 SpaDeX / BAS-1 Bharatiya Docking System Proximity Rendezvous Visual
      const isSpadex =
        s.mission.orbit.launchProfile === 'spadex-c60' ||
        s.mission.orbit.launchProfile === 'bas-spadex';
      let spadexRangeM: number | null = null;
      if (isSpadex) {
        _satForward.subVectors(_satNextVec, _satVec).normalize();
        const closingScale = Math.max(0.4, (s.mission.specialOps?.spadexClosingRateMs ?? 0.15) * 6);
        const proxOsc = 0.5 + 0.5 * Math.sin(now * 0.00055 * closingScale);
        spadexRangeM = Number((3.0 + proxOsc * 12.0).toFixed(1));
        const visualSep = 0.3 + proxOsc * 0.22;
        _spadexPos.copy(_satVec).addScaledVector(_satForward, visualSep);
        spadexGroup.position.copy(_spadexPos);
        spadexGroup.lookAt(_satVec);
        spadexGroup.visible = true;

        const lidarAttr = lidarBeam.geometry.getAttribute('position') as THREE.BufferAttribute;
        lidarAttr.setXYZ(0, _satVec.x, _satVec.y, _satVec.z);
        lidarAttr.setXYZ(1, _spadexPos.x, _spadexPos.y, _spadexPos.z);
        lidarAttr.needsUpdate = true;
        lidarMat.color.setHex(s.mission.specialOps?.spadexPowerTransferOn ? 0xfbbf24 : 0x34d399);
        lidarBeam.visible = true;
      } else {
        spadexGroup.visible = false;
        lidarBeam.visible = false;
      }

      // Evaluate ISTRAC station Line-of-Sight & illuminate active communication cone
      let activeStationId: string | null = null;
      let activeStationName: string | null = null;
      let activeStationCode: string | null = null;
      let activeGsObj: MissionConfig['groundStations'][number] | null = null;
      let bestEl = -90;
      let bestAz = 0;
      let bestSlantKm = 0;

      for (const gs of s.mission.groundStations) {
        if (!gs.enabled) continue;
        const { elevationDeg, azimuthDeg, slantRangeKm } = computeElevationAngleDeg(
          sub.lat,
          sub.lon,
          s.mission.orbit.altitudeKm,
          gs.lat,
          gs.lon
        );
        if (elevationDeg >= gs.minElevationDeg && elevationDeg > bestEl) {
          bestEl = elevationDeg;
          bestAz = azimuthDeg;
          bestSlantKm = slantRangeKm;
          activeStationId = gs.id;
          activeStationName = gs.name;
          activeStationCode = gs.code;
          activeGsObj = gs;
          latLonToVec3(gs.lat, gs.lon, EARTH_R * 1.01, _gsVec);
        }
      }

      for (const sv of stationVisuals) {
        sv.coneMesh.visible = s.showCones;
        const isActive = sv.id === activeStationId;
        if (isActive) {
          sv.coneMat.color.setHex(0x10b981);
          sv.coneMat.opacity = 0.36;
          sv.haloMat.color.setHex(0x34d399);
          sv.haloMat.opacity = 1.0;
          sv.markerMat.color.setHex(0x34d399);
        } else {
          const isBlr = sv.code === 'BLR';
          sv.coneMat.color.setHex(isBlr ? 0x06b6d4 : 0xf59e0b);
          sv.coneMat.opacity = 0.085;
          sv.haloMat.color.setHex(isBlr ? 0x22d3ee : 0xf59e0b);
          sv.haloMat.opacity = 0.65;
          sv.markerMat.color.setHex(isBlr ? 0x22d3ee : 0xf59e0b);
        }
      }

      if (activeGsObj) {
        const posAttr = linkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, _satVec.x, _satVec.y, _satVec.z);
        posAttr.setXYZ(1, _gsVec.x, _gsVec.y, _gsVec.z);
        posAttr.needsUpdate = true;
        linkLine.visible = true;

        // Animate bidirectional RF Uplink (amber) & Downlink (emerald) data bursts
        const burstCycle = (now * 0.00095) % 1;
        for (const p of rfPulses) {
          const t = (burstCycle + p.phaseOffset) % 1;
          if (p.direction === 'down') {
            _pulsePos.lerpVectors(_satVec, _gsVec, t);
          } else {
            _pulsePos.lerpVectors(_gsVec, _satVec, t);
          }
          p.mesh.position.copy(_pulsePos);
          p.mesh.visible = true;
        }
      } else {
        linkLine.visible = false;
        for (const p of rfPulses) {
          p.mesh.visible = false;
        }
      }

      // Smooth Camera Mode Tracking & Transitions
      if (s.cameraMode === 'bus-closeup') {
        _closeOffset.copy(_satVec).normalize().multiplyScalar(0.95);
        _closeOffset.y += 0.35;
        desiredCamPos.copy(_satVec).add(_closeOffset);
        desiredTarget.copy(_satVec);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 7, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 7, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 7, dt);
      } else if (transitionActive) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 5.5, dt);
        if (
          camera.position.distanceTo(desiredCamPos) < 0.04 &&
          controls.target.distanceTo(desiredTarget) < 0.04
        ) {
          transitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (now - lastTelemetryPush > 160 && s.onTelemetryTick) {
        lastTelemetryPush = now;
        let dopplerKhz: number | null = null;
        let ebN0Db: number | null = null;
        let linkMarginDb: number | null = null;

        if (activeGsObj) {
          dopplerKhz = computeInstantDopplerKhz(
            s.mission,
            simMinutes,
            activeGsObj.lat,
            activeGsObj.lon
          );
          const lb = computeLinkBudgetDb({
            slantRangeKm: bestSlantKm,
            elevationDeg: bestEl,
            frequencyMhz: s.mission.comms.frequencyMhz,
            transmitPowerW: s.mission.comms.transmitPowerW,
            satAntennaGainDbi: s.mission.comms.satAntennaGainDbi,
            gsGOverTDbK: activeGsObj.gOverTDbK,
            downlinkRateKbps: s.mission.comms.downlinkRateKbps,
            requiredEbN0Db: s.mission.comms.requiredEbN0Db,
          });
          ebN0Db = lb.ebN0Db;
          linkMarginDb = lb.linkMarginDb;
        }

        const p = s.mission.power;
        const rawGaAsW = 1361 * p.solarCellAreaM2 * (p.solarCellEfficiencyPct / 100) * p.solarEfficiencyFactor;
        const instantSolarW = sub.isSunlit
          ? Number(Math.max(p.solarPeakGenerationW * p.solarEfficiencyFactor, rawGaAsW).toFixed(1))
          : 0;
        const modePayloadScale =
          p.busPowerMode === 'Payload Imaging'
            ? 1.0
            : p.busPowerMode === 'Eclipse Safe Mode'
            ? 0.0
            : p.payloadDutyCyclePct / 100;
        const instantLoadW = Number(
          (
            p.obcPowerW +
            p.adcsPowerW +
            (activeGsObj ? p.commsTxPowerW : p.commsRxPowerW) +
            (p.busPowerMode === 'Eclipse Safe Mode'
              ? 0
              : sub.isSunlit
              ? p.payloadActiveW * modePayloadScale + p.payloadStandbyW * (1 - modePayloadScale)
              : p.payloadStandbyW) +
            p.epsThermalPowerW
          ).toFixed(1)
        );

        // Coupled orbital thermal & Li-Ion SoC/DoD instantaneous phase estimation
        const orbitFrac = (sub.phaseDeg % 360) / 360;
        const mMetrics = computeOrbitMetrics(s.mission);
        const eclipseHalf = mMetrics.eclipseFraction / 2;
        const eclipseProgress = sub.isSunlit
          ? 0
          : Math.max(0, Math.min(1, (orbitFrac - (0.5 - eclipseHalf)) / Math.max(0.05, mMetrics.eclipseFraction)));

        const baseBusTempC = sub.isSunlit
          ? 16.5 + 14.5 * Math.sin(Math.PI * ((orbitFrac + 0.5) % 1))
          : 15.0 - eclipseProgress * 13.8;
        const heaterActive = baseBusTempC < 5.0;
        const busTempC = Number((heaterActive ? Math.max(4.6, baseBusTempC + 2.6) : baseBusTempC).toFixed(1));
        const heaterDrawW = heaterActive ? 1.8 : 0;
        const epExtraLoadW = isTdsEp ? 4.2 : 0;
        const totalInstantLoadW = Number((instantLoadW + heaterDrawW + epExtraLoadW).toFixed(1));

        const eclipseDrainWh = totalInstantLoadW * ((mMetrics.eclipseMinutes * eclipseProgress) / 60);
        const rawDoDPct = (eclipseDrainWh / Math.max(10, p.batteryCapacityWh)) * 100;
        const batterySoCPct = Number(
          Math.max(20, Math.min(99, p.initialBatterySoC - rawDoDPct + (sub.isSunlit ? 2.4 : 0))).toFixed(1)
        );
        const batteryDoDPct = Number(Math.max(0, 100 - batterySoCPct).toFixed(1));

        s.onTelemetryTick({
          elapsedMinutes: simMinutes,
          lat: sub.lat,
          lon: sub.lon,
          isSunlit: sub.isSunlit,
          activeStation: activeStationName,
          activeStationCode,
          elevationDeg: activeGsObj ? Number(bestEl.toFixed(1)) : null,
          azimuthDeg: activeGsObj ? Number(bestAz.toFixed(0)) : null,
          dopplerKhz,
          ebN0Db,
          linkMarginDb,
          instantSolarW,
          instantLoadW: totalInstantLoadW,
          solarWingAngleDeg: Number(((wingPivotL.rotation.x * 180) / Math.PI).toFixed(1)),
          spadexRangeM,
          idrssLinked: idrssEnabled && idrssStatus.linked,
          idrssThroughputMbps: idrssEnabled ? idrssStatus.throughputMbps : 0,
          busTempC,
          heaterActive,
          batterySoCPct,
          batteryDoDPct,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    apiRef.current = {
      rebuildOrbitDecorations,
      updateSatScale,
      applyCameraMode,
      setSimMinute: (min: number) => {
        simMinutes = Math.max(0, Math.min(1440, min));
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      disposableDecor.forEach((d) => d.dispose());
      sunArrow.disposables.forEach((d) => d.dispose());
      nadirArrow.disposables.forEach((d) => d.dispose());
      earthTex.dispose();
      nightTex.dispose();
      earthMat.dispose();
      envTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      linkGeo.dispose();
      linkMat.dispose();
      lidarGeo.dispose();
      lidarMat.dispose();
      pulseGeo.dispose();
      downlinkPulseMat.dispose();
      uplinkPulseMat.dispose();
      satBodyMat.dispose();
      satRailMat.dispose();
      satWingMat.dispose();
      satLensMat.dispose();
      swathGeo.dispose();
      swathMat.dispose();
      epPlumeGeo.dispose();
      epPlumeMat.dispose();
      idrssCoreGeo.dispose();
      idrssCoreMat.dispose();
      idrssRingGeo.dispose();
      idrssRingMat.dispose();
      idrssLabel.texture.dispose();
      idrssLabel.material.dispose();
      idrssLinkGeo.dispose();
      idrssLinkMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    apiRef.current.rebuildOrbitDecorations?.();
  }, [
    mission.orbit.altitudeKm,
    mission.orbit.inclinationDeg,
    mission.orbit.raanDeg,
    mission.orbit.initialAnomalyDeg,
    mission.targets,
    mission.groundStations,
  ]);

  useEffect(() => {
    apiRef.current.updateSatScale?.();
  }, [mission.formFactor]);

  useEffect(() => {
    if (jumpToMinute) {
      apiRef.current.setSimMinute?.(jumpToMinute.minute);
    }
  }, [jumpToMinute]);

  const handleCameraModeChange = (mode: OrbitalCameraMode) => {
    setCameraMode(mode);
    apiRef.current.applyCameraMode?.(mode);
  };

  const controlledExternally = typeof externalElapsedMinutes === 'number';

  return (
    <div
      className={`relative w-full h-full ${minHeightClass} bg-[#040710] rounded-xl border border-slate-800/90 overflow-hidden select-none`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Orbital Legend (Solid translucent surface, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3.5 left-4 z-10 space-y-1 bg-[#050914]/86 border border-slate-800/90 rounded-lg px-3 py-2">
        <div className="text-xs font-mono text-cyan-300">
          {mission.formFactor} · {mission.orbit.altitudeKm} km · {mission.orbit.inclinationDeg.toFixed(1)}°
          {mission.orbit.launchProfile === 'bas-spadex' ? ' · BAS-1 / SpaDeX BDS' : ' · Terminator Shading'}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="text-amber-300">→ Sun Vector</span>
          <span className="text-cyan-300">→ Nadir / Swath</span>
          <span className="text-emerald-400">▲ RF Pass Bursts</span>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-slate-300 bg-[#0b1222] border border-slate-700/80 border-b-0 rounded-t-lg hover:text-cyan-300 transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Orbit & Camera Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 bg-[#0b1222]/96 border border-slate-700/85 rounded-xl shadow-xl">
            {/* 3-Mode Camera Switcher */}
            <div className="flex items-center gap-1 p-0.5 bg-[#060a14] border border-slate-800 rounded-lg">
              {CAMERA_MODES.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => handleCameraModeChange(cam.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    cameraMode === cam.id
                      ? 'bg-blue-500/25 text-blue-100 border border-blue-400/55 font-semibold'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {!controlledExternally && (
              <>
                <button
                  type="button"
                  onClick={() => handleSpeedSelect(isEffectivePlaying ? 0 : internalSpeed || 10)}
                  className={`flex items-center gap-1 px-2.5 py-1 text-xs font-mono font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isEffectivePlaying
                      ? 'bg-cyan-500/20 border-cyan-500/45 text-cyan-200 hover:bg-cyan-500/30'
                      : 'bg-amber-500/20 border-amber-400/55 text-amber-200 hover:bg-amber-500/30'
                  }`}
                >
                  {isEffectivePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isEffectivePlaying ? 'PAUSE' : 'RESUME'}
                </button>

                <div className="flex items-center gap-1 p-0.5 bg-[#060a14] border border-slate-800 rounded-lg">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSpeedSelect(spd)}
                      className={`px-2 py-1 text-[11px] font-mono rounded-md transition-colors whitespace-nowrap ${
                        activeSpeed === spd
                          ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 font-semibold'
                          : 'text-slate-400 hover:text-white border border-transparent'
                      }`}
                    >
                      {spd}×
                    </button>
                  ))}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowVectors((v) => !v)}
              className={`px-2 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showVectors
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Vectors
            </button>

            <button
              type="button"
              onClick={() => setShowSwathRibbon((v) => !v)}
              className={`px-2 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showSwathRibbon
                  ? 'bg-cyan-500/15 border-cyan-500/45 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Swath
            </button>

            <button
              type="button"
              onClick={() => setShowCones((v) => !v)}
              className={`px-2 py-1 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showCones
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Cones
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
