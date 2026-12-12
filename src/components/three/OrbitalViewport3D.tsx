import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import {
  EARTH_RADIUS_KM,
  computeElevationAngleDeg,
  computeOrbitMetrics,
  propagateSubSatellitePoint,
} from '../../engine/orbitalPhysics';
import type { MissionConfig } from '../../types/mission';

interface OrbitalViewport3DProps {
  mission: MissionConfig;
  externalElapsedMinutes?: number;
  onTelemetryTick?: (data: {
    elapsedMinutes: number;
    lat: number;
    lon: number;
    isSunlit: boolean;
    activeStation: string | null;
  }) => void;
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
 * Generates a high-contrast procedural Earth surface texture (continents, bathymetry, graticule, polar ice)
 * with zero external image URL dependencies.
 */
function createProceduralEarthTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean gradient
  const ocean = ctx.createLinearGradient(0, 0, 0, 512);
  ocean.addColorStop(0, '#0c2340');
  ocean.addColorStop(0.5, '#071b36');
  ocean.addColorStop(1, '#0c2340');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle lat/lon engineering graticule
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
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

  // Stylized continent polygons in [lon, lat]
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
    // Africa
    [
      [-16, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [51, 10],
      [40, -12], [32, -26], [19, -35], [12, -16], [8, 4], [-10, 5],
    ],
    // Asia
    [
      [40, 42], [60, 68], [105, 74], [145, 70], [170, 64], [156, 52],
      [135, 38], [122, 30], [108, 12], [100, 2], [94, 18], [78, 8],
      [67, 25], [52, 26], [36, 32],
    ],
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
      drawPoly(poly, '#17384d', '#22d3ee55');
    }
  });

  // Polar ice tint
  const polarGrad = ctx.createLinearGradient(0, 0, 0, 42);
  polarGrad.addColorStop(0, 'rgba(226, 232, 240, 0.72)');
  polarGrad.addColorStop(1, 'rgba(226, 232, 240, 0)');
  ctx.fillStyle = polarGrad;
  ctx.fillRect(0, 0, 1024, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export const OrbitalViewport3D: React.FC<OrbitalViewport3DProps> = ({
  mission,
  externalElapsedMinutes,
  onTelemetryTick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState(30); // sim minutes per real second? Actually 30x => 0.5 sim min/sec
  const [showGroundTrack, setShowGroundTrack] = useState(true);
  const [showSatellite, setShowSatellite] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const stateRef = useRef({
    mission,
    playing,
    speedMultiplier,
    showGroundTrack,
    showSatellite,
    externalElapsedMinutes,
    onTelemetryTick,
  });
  stateRef.current = {
    mission,
    playing,
    speedMultiplier,
    showGroundTrack,
    showSatellite,
    externalElapsedMinutes,
    onTelemetryTick,
  };

  const apiRef = useRef<{
    rebuildOrbitDecorations?: () => void;
    resetCamera?: () => void;
    resetTime?: () => void;
  }>({});

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040710');

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    camera.position.set(0, 3.6, 8.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x090d16, 0.65);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 2.3);
    sunLight.position.set(12, 4, 10);
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 0.7);
    rimLight.position.set(-10, -4, -10);
    scene.add(rimLight);

    // Starfield
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 35 + Math.random() * 45;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      starPos[i * 3 + 1] = r * Math.cos(ph);
      starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.11, transparent: true, opacity: 0.6 });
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
        roughness: 0.72,
        metalness: 0.08,
      })
    );
    earthGroup.add(earthMesh);

    // Atmospheric rim shell
    const atmosMesh = new THREE.Mesh(
      new THREE.SphereGeometry(EARTH_R * 1.028, 48, 36),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.12,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    earthGroup.add(atmosMesh);

    // Dynamic decorations container (orbit path, ground track, targets, stations)
    const decorGroup = new THREE.Group();
    earthGroup.add(decorGroup);

    // Mini 3D CubeSat marker + nadir cone
    const satGroup = new THREE.Group();
    const satBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.18, 0.11),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 })
    );
    const satWingL = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.12, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.5, roughness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.35 })
    );
    satWingL.position.set(-0.19, 0, 0);
    const satWingR = satWingL.clone();
    satWingR.position.set(0.19, 0, 0);
    satGroup.add(satBody, satWingL, satWingR);

    // Observation swath cone pointing toward Earth center
    const coneGeo = new THREE.ConeGeometry(0.24, 0.65, 20, 1, true);
    coneGeo.translate(0, -0.325, 0);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nadirCone = new THREE.Mesh(coneGeo, coneMat);
    satGroup.add(nadirCone);
    earthGroup.add(satGroup);

    // RF Visibility Link Line between Satellite and active Ground Station
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const linkMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 });
    const linkLine = new THREE.Line(linkGeo, linkMat);
    linkLine.visible = false;
    earthGroup.add(linkLine);

    let groundTrackLine: THREE.Line | null = null;
    const disposableDecor: Array<THREE.BufferGeometry | THREE.Material> = [];

    function getSatOrbitRadius(m: MissionConfig): number {
      // Visual scale: slightly exaggerate LEO altitude so orbit ring is unmistakably separated from Earth surface
      const realRatio = (EARTH_RADIUS_KM + m.orbit.altitudeKm) / EARTH_RADIUS_KM;
      return EARTH_R * (1 + (realRatio - 1) * 2.55);
    }

    function rebuildOrbitDecorations() {
      while (decorGroup.children.length > 0) {
        decorGroup.remove(decorGroup.children[0]);
      }
      disposableDecor.forEach((d) => d.dispose());
      disposableDecor.length = 0;

      const m = stateRef.current.mission;
      const metrics = computeOrbitMetrics(m);
      const orbitR = getSatOrbitRadius(m);

      // 1. Orbital Trajectory Ring (1 full orbit in Earth-fixed approx + inertial preview)
      const orbitPts: THREE.Vector3[] = [];
      const steps = 180;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * metrics.periodMinutes;
        const sub = propagateSubSatellitePoint(m, t);
        orbitPts.push(latLonToVec3(sub.lat, sub.lon, orbitR, new THREE.Vector3()));
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPts);
      const orbitMat = new THREE.LineBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.85 });
      disposableDecor.push(orbitGeo, orbitMat);
      decorGroup.add(new THREE.Line(orbitGeo, orbitMat));

      // 2. Ground Track Curve (3 orbits projected just above Earth surface)
      const trackPts: THREE.Vector3[] = [];
      const gtDuration = metrics.periodMinutes * 2.5;
      const gtSteps = 320;
      for (let i = 0; i <= gtSteps; i++) {
        const t = (i / gtSteps) * gtDuration;
        const sub = propagateSubSatellitePoint(m, t);
        trackPts.push(latLonToVec3(sub.lat, sub.lon, EARTH_R * 1.008, new THREE.Vector3()));
      }
      const gtGeo = new THREE.BufferGeometry().setFromPoints(trackPts);
      const gtMat = new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.65 });
      disposableDecor.push(gtGeo, gtMat);
      groundTrackLine = new THREE.Line(gtGeo, gtMat);
      groundTrackLine.visible = stateRef.current.showGroundTrack;
      decorGroup.add(groundTrackLine);

      // 3. Observation Target Regions (violet rings on Earth surface)
      const ringGeo = new THREE.RingGeometry(0.11, 0.145, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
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

      // 4. Ground Stations (amber/emerald beacons on Earth surface)
      const gsGeo = new THREE.SphereGeometry(0.055, 14, 14);
      const gsMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
      const gsHaloGeo = new THREE.RingGeometry(0.075, 0.1, 20);
      const gsHaloMat = new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.7,
      });
      disposableDecor.push(gsGeo, gsMat, gsHaloGeo, gsHaloMat);
      m.groundStations
        .filter((gs) => gs.enabled)
        .forEach((gs) => {
          const pos = latLonToVec3(gs.lat, gs.lon, EARTH_R * 1.012, new THREE.Vector3());
          const marker = new THREE.Mesh(gsGeo, gsMat);
          marker.position.copy(pos);
          const halo = new THREE.Mesh(gsHaloGeo, gsHaloMat);
          halo.position.copy(pos);
          halo.lookAt(pos.clone().multiplyScalar(2));
          decorGroup.add(marker, halo);
        });
    }

    rebuildOrbitDecorations();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 4.2;
    controls.maxDistance = 18;

    const _satVec = new THREE.Vector3();
    const _gsVec = new THREE.Vector3();
    const _up = new THREE.Vector3(0, 1, 0);
    const _nadirDir = new THREE.Vector3();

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
        // speedMultiplier = 30 means 0.5 orbital minutes per real second (1 full ~95m orbit in ~3 min at 30x, or faster at 120x)
        simMinutes += dt * (s.speedMultiplier / 12);
      }

      if (groundTrackLine) {
        groundTrackLine.visible = s.showGroundTrack;
      }
      satGroup.visible = s.showSatellite;

      const sub = propagateSubSatellitePoint(s.mission, simMinutes);
      const orbitR = getSatOrbitRadius(s.mission);
      latLonToVec3(sub.lat, sub.lon, orbitR, _satVec);
      satGroup.position.copy(_satVec);

      // Orient nadir cone toward Earth center
      _nadirDir.copy(_satVec).negate().normalize();
      satGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), _nadirDir);

      // Check ground station line-of-sight
      let activeStationName: string | null = null;
      let bestEl = -90;
      let activeGsPos: THREE.Vector3 | null = null;

      for (const gs of s.mission.groundStations) {
        if (!gs.enabled) continue;
        const { elevationDeg } = computeElevationAngleDeg(
          sub.lat,
          sub.lon,
          s.mission.orbit.altitudeKm,
          gs.lat,
          gs.lon
        );
        if (elevationDeg >= gs.minElevationDeg && elevationDeg > bestEl) {
          bestEl = elevationDeg;
          activeStationName = gs.name;
          latLonToVec3(gs.lat, gs.lon, EARTH_R * 1.012, _gsVec);
          activeGsPos = _gsVec;
        }
      }

      if (activeGsPos && s.showSatellite) {
        const posAttr = linkLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, _satVec.x, _satVec.y, _satVec.z);
        posAttr.setXYZ(1, activeGsPos.x, activeGsPos.y, activeGsPos.z);
        posAttr.needsUpdate = true;
        linkLine.visible = true;
      } else {
        linkLine.visible = false;
      }

      // Subtle slow ambient Earth group alignment not spinning away from ground track; keep user orbit smooth
      controls.update();
      renderer.render(scene, camera);

      if (now - lastTelemetryPush > 180 && s.onTelemetryTick) {
        lastTelemetryPush = now;
        s.onTelemetryTick({
          elapsedMinutes: simMinutes,
          lat: sub.lat,
          lon: sub.lon,
          isSunlit: sub.isSunlit,
          activeStation: activeStationName,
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
      resetCamera: () => {
        camera.position.set(0, 3.6, 8.8);
        controls.target.set(0, 0, 0);
        controls.update();
      },
      resetTime: () => {
        simMinutes = 0;
      },
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    // avoid unused lint warning
    void _up;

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

  const controlledExternally = typeof externalElapsedMinutes === 'number';

  return (
    <div className="relative w-full h-full min-h-[500px] bg-[#040710] rounded-xl border border-slate-800 overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Orbital Legend */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 space-y-1">
        <div className="text-xs font-mono text-cyan-400">
          3D Circular LEO Propagation · {mission.orbit.altitudeKm} km · {mission.orbit.inclinationDeg}° Inclination
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <span className="text-blue-400">— Orbital Path</span>
          <span className="text-cyan-400">— Ground Track</span>
          <span className="text-purple-400">○ Observation Targets</span>
          <span className="text-amber-400">● Ground Stations</span>
          <span className="text-emerald-400">— Active RF Link</span>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockCollapsed((c) => !c)}
          className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-300 bg-[#0b1222] border border-slate-700/80 border-b-0 rounded-t-lg hover:text-cyan-300 transition-colors whitespace-nowrap"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          {dockCollapsed ? 'Show Orbit Controls' : 'Hide Controls'}
        </button>

        {!dockCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-3 px-4 py-2.5 bg-[#0b1222]/95 border border-slate-700/80 rounded-xl shadow-xl">
            {!controlledExternally && (
              <>
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 hover:bg-cyan-500/30 transition-colors whitespace-nowrap"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause' : 'Play'}
                </button>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400 whitespace-nowrap">Speed</span>
                  <input
                    type="range"
                    min={5}
                    max={120}
                    step={5}
                    value={speedMultiplier}
                    onChange={(e) => setSpeedMultiplier(Number(e.target.value))}
                    className="w-24 h-1.5 cursor-pointer"
                  />
                  <span className="text-xs font-mono tabular-nums text-cyan-300 w-10">
                    {speedMultiplier}×
                  </span>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowGroundTrack((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showGroundTrack
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Ground Track
            </button>

            <button
              type="button"
              onClick={() => setShowSatellite((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                showSatellite
                  ? 'bg-blue-500/15 border-blue-500/40 text-blue-300'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              Satellite Marker
            </button>

            <button
              type="button"
              onClick={() => {
                apiRef.current.resetCamera?.();
                if (!controlledExternally) apiRef.current.resetTime?.();
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-slate-300 hover:text-cyan-300 rounded-lg hover:bg-slate-800/80 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset View
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
