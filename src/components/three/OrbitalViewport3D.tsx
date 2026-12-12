import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import {
  EARTH_RADIUS_KM,
  computeElevationAngleDeg,
  computeInstantDopplerKhz,
  computeLinkBudgetDb,
  computeOrbitMetrics,
  propagateSubSatellitePoint,
} from '../../engine/orbitalPhysics';
import type { MissionConfig } from '../../types/mission';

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
}

interface OrbitalViewport3DProps {
  mission: MissionConfig;
  externalElapsedMinutes?: number;
  jumpToMinute?: { minute: number; nonce: number } | null;
  speedPreset?: 1 | 10 | 60;
  onSpeedPresetChange?: (speed: 1 | 10 | 60) => void;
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
 * Generates a high-contrast procedural Earth surface texture with crisp Indian peninsula,
 * global continents, oceanic bathymetry, polar ice, and subtle engineering graticule.
 */
function createProceduralEarthTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0c2646');
  ocean.addColorStop(0.5, '#071c39');
  ocean.addColorStop(1, '#0c2646');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  // Engineering lat/lon graticule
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
    // North America
    [
      [-168, 66], [-140, 70], [-95, 68], [-65, 60], [-56, 48], [-76, 36],
      [-82, 25], [-98, 22], [-90, 14], [-80, 9], [-105, 19], [-118, 32],
      [-125, 48], [-152, 60],
    ],
    // Greenland
    [[-52, 60], [-42, 60], [-20, 72], [-28, 82], [-58, 78]],
    // South America
    [
      [-78, 9], [-62, 11], [-35, -6], [-38, -22], [-55, -36],
      [-68, -54], [-75, -45], [-72, -18], [-81, -4],
    ],
    // Europe
    [
      [-10, 36], [5, 43], [16, 40], [28, 41], [42, 48], [60, 68],
      [28, 71], [6, 62], [-8, 52],
    ],
    // Svalbard
    [[11, 77], [24, 77], [26, 80], [13, 80]],
    // Africa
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
    // Sri Lanka
    [[79.7, 9.5], [81.8, 7.5], [80.5, 6.0], [79.8, 7.2]],
    // Borneo / Brunei region
    [[109, 1], [115, 5], [119, 5], [118, -3], [111, -3]],
    // Australia
    [[114, -22], [130, -12], [143, -12], [153, -28], [148, -38], [132, -33], [115, -34]],
    // Antarctica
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
      drawPoly(poly, '#1a4259', '#38bdf866');
    }
  });

  // Polar ice tint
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
 * Generates a crisp high-contrast procedural callsign sprite texture for ISTRAC stations.
 */
function createStationSprite(code: string, isPrimary: boolean): {
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 48;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isPrimary ? 'rgba(6, 78, 59, 0.88)' : 'rgba(11, 18, 34, 0.86)';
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

interface StationVisualEntry {
  id: string;
  code: string;
  name: string;
  coneMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  markerMat: THREE.MeshBasicMaterial;
  coneMesh: THREE.Mesh;
}

const SPEED_PRESETS: Array<1 | 10 | 60> = [1, 10, 60];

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
  const [internalSpeed, setInternalSpeed] = useState<1 | 10 | 60>(10);
  const [showGroundTrack, setShowGroundTrack] = useState(true);
  const [showCones, setShowCones] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const activeSpeed = speedPreset ?? internalSpeed;
  const handleSpeedSelect = (spd: 1 | 10 | 60) => {
    setInternalSpeed(spd);
    onSpeedPresetChange?.(spd);
  };

  const stateRef = useRef({
    mission,
    playing,
    activeSpeed,
    showGroundTrack,
    showCones,
    externalElapsedMinutes,
    onTelemetryTick,
  });
  stateRef.current = {
    mission,
    playing,
    activeSpeed,
    showGroundTrack,
    showCones,
    externalElapsedMinutes,
    onTelemetryTick,
  };

  const apiRef = useRef<{
    rebuildOrbitDecorations?: () => void;
    updateSatScale?: () => void;
    resetCamera?: () => void;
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
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 160);

    // Position camera facing Indian Subcontinent / Bengaluru / Indian Ocean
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

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.72);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.4);
    sunLight.position.set(11, 5, -9);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 0.85);
    rimLight.position.set(-10, -4, 10);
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

    const earthGroup = new THREE.Group();
    scene.add(earthGroup);

    const earthMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R, 64, 48),
      new THREE.MeshStandardMaterial({
        map: earthTex,
        roughness: 0.7,
        metalness: 0.08,
      })
    );
    earthGroup.add(earthMesh);

    // Luminous blue Earth atmospheric rim halo
    const atmosMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.032, 48, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    earthGroup.add(atmosMesh);

    const decorGroup = new THREE.Group();
    earthGroup.add(decorGroup);

    // Composite 3D CubeSat marker with gold-cell GaAs wings + nadir sensor swath
    const satGroup = new THREE.Group();
    const satModelGroup = new THREE.Group();
    const satBodyMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.86, roughness: 0.22 });
    const satWingMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.62,
      roughness: 0.18,
      emissive: 0xb45309,
      emissiveIntensity: 0.32,
    });
    const satDishMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.7, roughness: 0.25 });

    const satBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.12), satBodyMat);
    const satWingL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.018), satWingMat);
    satWingL.position.set(-0.23, 0, 0);
    const satWingR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.018), satWingMat);
    satWingR.position.set(0.23, 0, 0);
    const satAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12), satDishMat);
    satAntenna.position.set(0, -0.11, 0);
    satModelGroup.add(satBody, satWingL, satWingR, satAntenna);
    satGroup.add(satModelGroup);

    // Nadir optical swath cone
    const swathGeo = new THREE.ConeGeometry(0.22, 0.62, 20, 1, true);
    swathGeo.translate(0, -0.31, 0);
    const swathMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nadirCone = new THREE.Mesh(swathGeo, swathMat);
    satGroup.add(nadirCone);
    earthGroup.add(satGroup);

    // Live RF lock beam line between Satellite and active ISTRAC station
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const linkMat = new THREE.LineBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.98 });
    const linkLine = new THREE.Line(linkGeo, linkMat);
    linkLine.visible = false;
    earthGroup.add(linkLine);

    let groundTrackLine: THREE.Line | null = null;
    const stationVisuals: StationVisualEntry[] = [];
    const disposableDecor: Array<THREE.BufferGeometry | THREE.Material | THREE.Texture> = [];

    function getSatOrbitRadius(m: MissionConfig): number {
      const realRatio = (EARTH_RADIUS_KM + m.orbit.altitudeKm) / EARTH_RADIUS_KM;
      return EARTH_R * (1 + (realRatio - 1) * 2.55);
    }

    function updateSatScale() {
      const ff = stateRef.current.mission.formFactor;
      const scale = ff === '12U' ? 1.32 : ff === '6U' ? 1.12 : ff === '3U' ? 0.96 : 0.82;
      satModelGroup.scale.setScalar(scale);
    }

    function rebuildOrbitDecorations() {
      while (decorGroup.children.length > 0) {
        decorGroup.remove(decorGroup.children[0]);
      }
      disposableDecor.forEach((d) => d.dispose());
      disposableDecor.length = 0;
      stationVisuals.length = 0;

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

      // 2. Ground Track Curve (2.5 orbits)
      const trackPts: THREE.Vector3[] = [];
      const gtDuration = metrics.periodMinutes * 2.5;
      const gtSteps = 320;
      for (let i = 0; i <= gtSteps; i++) {
        const t = (i / gtSteps) * gtDuration;
        const sub = propagateSubSatellitePoint(m, t);
        trackPts.push(latLonToVec3(sub.lat, sub.lon, EARTH_R * 1.008, new THREE.Vector3()));
      }
      const gtGeo = new THREE.BufferGeometry().setFromPoints(trackPts);
      const gtMat = new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65 });
      disposableDecor.push(gtGeo, gtMat);
      groundTrackLine = new THREE.Line(gtGeo, gtMat);
      groundTrackLine.visible = stateRef.current.showGroundTrack;
      decorGroup.add(groundTrackLine);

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
      // Inverted RF cone: apex at ground station (y = 0), wide reception aperture at orbit altitude
      const coneHeight = Math.max(0.55, orbitR - EARTH_R + 0.14);
      const gsConeGeo = new THREE.ConeGeometry(0.46, coneHeight, 24, 1, true);
      // Flip so tip is at origin and mouth opens along +Y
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
            opacity: 0.1,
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
    controls.minDistance = 4.2;
    controls.maxDistance = 17;

    // Pre-allocated vectors for zero-GC render loop
    const _satVec = new THREE.Vector3();
    const _gsVec = new THREE.Vector3();
    const _nadirDir = new THREE.Vector3();
    const _downAxis = new THREE.Vector3(0, -1, 0);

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
      } else if (s.playing) {
        // 1x = 0.16 sim min/s (smooth real-time view), 10x = 1.6 sim min/s, 60x = 9.6 sim min/s
        simMinutes = (simMinutes + dt * (s.activeSpeed * 0.16)) % 1440;
      }

      if (groundTrackLine) {
        groundTrackLine.visible = s.showGroundTrack;
      }

      const sub = propagateSubSatellitePoint(s.mission, simMinutes);
      const orbitR = getSatOrbitRadius(s.mission);
      latLonToVec3(sub.lat, sub.lon, orbitR, _satVec);
      satGroup.position.copy(_satVec);

      // Orient nadir sensor toward Earth center
      _nadirDir.copy(_satVec).negate().normalize();
      satGroup.quaternion.setFromUnitVectors(_downAxis, _nadirDir);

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

      // Light up active ISTRAC cone in vibrant emerald, standby others subtly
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
      } else {
        linkLine.visible = false;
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
          instantLoadW,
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
      resetCamera: () => {
        camera.position.copy(defaultCamPos);
        controls.target.set(0, 0, 0);
        controls.update();
      },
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
      earthTex.dispose();
      envTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      linkGeo.dispose();
      linkMat.dispose();
      satBodyMat.dispose();
      satWingMat.dispose();
      satDishMat.dispose();
      swathGeo.dispose();
      swathMat.dispose();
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

  const controlledExternally = typeof externalElapsedMinutes === 'number';

  return (
    <div
      className={`relative w-full h-full ${minHeightClass} bg-[#040710] rounded-xl border border-slate-800/90 overflow-hidden select-none`}
    >
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Orbital Legend (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-3.5 left-4 z-10 space-y-1 bg-[#050914]/82 border border-slate-800/80 rounded-lg px-3 py-2">
        <div className="text-xs font-mono text-cyan-300">
          {mission.formFactor} · {mission.orbit.altitudeKm} km · {mission.orbit.inclinationDeg.toFixed(1)}° Inclination
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
          <span className="text-blue-400">— Orbit</span>
          <span className="text-cyan-300">— Ground Track</span>
          <span className="text-amber-400">▲ ISTRAC Cone</span>
          <span className="text-emerald-400">▲ Active Pass Beam</span>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[95%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-slate-300 bg-[#0b1222] border border-slate-700/80 border-b-0 rounded-t-lg hover:text-cyan-300 transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Orbit Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 bg-[#0b1222]/96 border border-slate-700/85 rounded-xl shadow-xl">
            {!controlledExternally && (
              <>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-cyan-500/20 border border-cyan-500/45 text-cyan-200 hover:bg-cyan-500/30 transition-colors whitespace-nowrap"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>

                {/* Crisp 1x / 10x / 60x Speed Segmented Control */}
                <div className="flex items-center gap-1 p-0.5 bg-[#060a14] border border-slate-800 rounded-lg">
                  {SPEED_PRESETS.map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => handleSpeedSelect(spd)}
                      className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap ${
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
              onClick={() => setShowCones((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showCones
                  ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              ISTRAC Cones
            </button>

            <button
              type="button"
              onClick={() => setShowGroundTrack((v) => !v)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showGroundTrack
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Ground Track
            </button>

            <button
              type="button"
              onClick={() => apiRef.current.resetCamera?.()}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-300 hover:text-cyan-300 rounded-lg hover:bg-slate-800/80 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              India View
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
