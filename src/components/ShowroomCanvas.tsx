import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import {
  CameraMode,
  CarColorOption,
  CarHotspot,
  CarModel,
  StudioLightingPreset,
} from '../types/car';
import { createTurntableTexture } from '../three/textures';

interface ShowroomCanvasProps {
  car: CarModel;
  selectedColor: CarColorOption;
  ambientHex: string;
  cameraMode: CameraMode;
  doorsOpen: boolean;
  autoRotate: boolean;
  lightingPreset: StudioLightingPreset;
  activeHotspot: CarHotspot | null;
  customGlbUrl: string | null;
  onSelectHotspot: (hotspot: CarHotspot | null) => void;
  onTransitionStateChange?: (isTransitioning: boolean) => void;
}

interface LoadedGlbRig {
  root: THREE.Group;
  paintMaterials: THREE.MeshStandardMaterial[];
  wheels: THREE.Object3D[];
  leftDoor: THREE.Object3D | null;
  rightDoor: THREE.Object3D | null;
  leftDoorRestRot: THREE.Euler | null;
  rightDoorRestRot: THREE.Euler | null;
  roofMeshes: Array<{ obj: THREE.Object3D; origY: number; mats: THREE.Material[] }>;
  cabinLight: THREE.PointLight;
  exteriorPos: THREE.Vector3;
  exteriorTarget: THREE.Vector3;
  interiorPos: THREE.Vector3;
  interiorTarget: THREE.Vector3;
  cutawayPos: THREE.Vector3;
  cutawayTarget: THREE.Vector3;
  halfWidth: number;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const ShowroomCanvas: React.FC<ShowroomCanvasProps> = ({
  car,
  selectedColor,
  ambientHex,
  cameraMode,
  doorsOpen,
  autoRotate,
  lightingPreset,
  activeHotspot,
  customGlbUrl,
  onSelectHotspot,
  onTransitionStateChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const hotspotLayerRef = useRef<HTMLDivElement | null>(null);
  const [loadProgress, setLoadProgress] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const rigRef = useRef<LoadedGlbRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const dracoRef = useRef<DRACOLoader | null>(null);

  const propsRef = useRef({
    car,
    cameraMode,
    doorsOpen,
    autoRotate,
    lightingPreset,
    selectedColor,
    ambientHex,
  });
  propsRef.current = {
    car,
    cameraMode,
    doorsOpen,
    autoRotate,
    lightingPreset,
    selectedColor,
    ambientHex,
  };

  const prevModeRef = useRef<CameraMode>(cameraMode);
  const camAnimRef = useRef({
    active: false,
    progress: 1,
    duration: 1.55,
    startPos: new THREE.Vector3(),
    viaPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    startTarget: new THREE.Vector3(),
    endTarget: new THREE.Vector3(),
    startFov: 42,
    endFov: 42,
    useCurve: false,
    targetMode: 'exterior' as CameraMode,
  });

  const animStateRef = useRef({
    doorVal: 0,
    cutawayVal: 0,
    doorPulseTimer: 0,
  });

  const lightsRef = useRef<{
    ambient: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    bgColor: THREE.Color;
    targetBg: THREE.Color;
  } | null>(null);

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialBg = new THREE.Color('#07090e');
    scene.background = initialBg;
    scene.fog = new THREE.FogExp2('#07090e', 0.038);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;

    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    dracoRef.current = draco;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.04, 80);
    camera.position.set(3.6, 1.5, 3.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = false;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 2.4;
    controls.maxDistance = 9.5;
    controlsRef.current = controls;

    // Studio Lighting Rig
    const hemi = new THREE.HemisphereLight('#e2ebff', '#0b0d13', 1.0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.6);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 1.5);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#fbbf24', 0.65);
    fillLight.position.set(-4, 2.5, 5);
    scene.add(fillLight);

    lightsRef.current = {
      ambient: hemi,
      key: keyLight,
      rim: rimLight,
      fill: fillLight,
      bgColor: initialBg,
      targetBg: initialBg.clone(),
    };

    // Architectural Showroom Floor + Turntable
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 64),
      new THREE.MeshStandardMaterial({
        color: '#07090e',
        roughness: 0.34,
        metalness: 0.48,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const turntableTex = createTurntableTexture();
    const turntable = new THREE.Mesh(
      new THREE.CircleGeometry(4.3, 64),
      new THREE.MeshStandardMaterial({
        map: turntableTex,
        roughness: 0.25,
        metalness: 0.65,
        transparent: true,
      })
    );
    turntable.rotation.x = -Math.PI / 2;
    turntable.position.y = 0.004;
    turntable.receiveShadow = true;
    scene.add(turntable);

    // Overhead Softbox Light Strips for studio clearcoat reflections
    const softboxMat = new THREE.MeshBasicMaterial({ color: '#eef4ff' });
    [-1.25, 1.25].forEach((zPos) => {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.03, 0.36),
        softboxMat
      );
      strip.position.set(0, 4.5, zPos);
      scene.add(strip);
    });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    const projVec = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const {
        car: curCar,
        cameraMode: mode,
        doorsOpen: userDoorsOpen,
        autoRotate: spin,
        lightingPreset: preset,
      } = propsRef.current;

      // Studio lighting interpolation
      if (lightsRef.current) {
        const L = lightsRef.current;
        if (preset === 'showroom') {
          L.targetBg.set('#07090e');
          L.key.color.lerp(new THREE.Color('#ffffff'), 0.08);
          L.key.intensity = THREE.MathUtils.lerp(L.key.intensity, 2.6, 0.08);
          L.rim.color.lerp(new THREE.Color('#60a5fa'), 0.08);
          L.rim.intensity = THREE.MathUtils.lerp(L.rim.intensity, 1.5, 0.08);
          L.ambient.intensity = THREE.MathUtils.lerp(L.ambient.intensity, 1.0, 0.08);
          if (rigRef.current) {
            rigRef.current.cabinLight.intensity = THREE.MathUtils.lerp(
              rigRef.current.cabinLight.intensity,
              1.8,
              0.08
            );
          }
        } else if (preset === 'sunset') {
          L.targetBg.set('#140d12');
          L.key.color.lerp(new THREE.Color('#ff9d5c'), 0.08);
          L.key.intensity = THREE.MathUtils.lerp(L.key.intensity, 2.7, 0.08);
          L.rim.color.lerp(new THREE.Color('#818cf8'), 0.08);
          L.rim.intensity = THREE.MathUtils.lerp(L.rim.intensity, 1.5, 0.08);
          L.ambient.intensity = THREE.MathUtils.lerp(L.ambient.intensity, 0.78, 0.08);
        } else {
          L.targetBg.set('#030407');
          L.key.color.lerp(new THREE.Color('#93c5fd'), 0.08);
          L.key.intensity = THREE.MathUtils.lerp(L.key.intensity, 0.85, 0.08);
          L.rim.color.lerp(new THREE.Color('#38bdf8'), 0.08);
          L.rim.intensity = THREE.MathUtils.lerp(L.rim.intensity, 1.95, 0.08);
          L.ambient.intensity = THREE.MathUtils.lerp(L.ambient.intensity, 0.42, 0.08);
          if (rigRef.current) {
            rigRef.current.cabinLight.intensity = THREE.MathUtils.lerp(
              rigRef.current.cabinLight.intensity,
              3.2,
              0.08
            );
          }
        }
        L.bgColor.lerp(L.targetBg, 0.08);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.copy(L.bgColor);
        }
      }

      // Camera transition curve
      const anim = camAnimRef.current;
      if (anim.active) {
        anim.progress = Math.min(1, anim.progress + dt / anim.duration);
        const e = easeInOutCubic(anim.progress);

        if (anim.useCurve) {
          const oneMinus = 1 - e;
          camera.position
            .set(0, 0, 0)
            .addScaledVector(anim.startPos, oneMinus * oneMinus)
            .addScaledVector(anim.viaPos, 2 * oneMinus * e)
            .addScaledVector(anim.endPos, e * e);
        } else {
          camera.position.lerpVectors(anim.startPos, anim.endPos, e);
        }

        controls.target.lerpVectors(anim.startTarget, anim.endTarget, e);
        camera.fov = THREE.MathUtils.lerp(anim.startFov, anim.endFov, e);
        camera.updateProjectionMatrix();
        camera.lookAt(controls.target);

        if (anim.progress >= 1) {
          anim.active = false;
          if (anim.targetMode === 'interior') {
            controls.minDistance = 0.01;
            controls.maxDistance = 0.05;
            controls.maxPolarAngle = Math.PI * 0.88;
            controls.enableZoom = false;
          } else if (anim.targetMode === 'top-cutaway') {
            controls.minDistance = 2.0;
            controls.maxDistance = 9.5;
            controls.maxPolarAngle = Math.PI * 0.485;
            controls.enableZoom = true;
          } else {
            controls.minDistance = 2.4;
            controls.maxDistance = 9.5;
            controls.maxPolarAngle = Math.PI * 0.485;
            controls.enableZoom = true;
          }
          controls.update();
          onTransitionStateChange?.(false);
        }
      }

      // Real GLB Door & Roof Cutaway Animations
      const rig = rigRef.current;
      if (rig) {
        if (animStateRef.current.doorPulseTimer > 0) {
          animStateRef.current.doorPulseTimer = Math.max(
            0,
            animStateRef.current.doorPulseTimer - dt
          );
        }
        const targetDoor =
          userDoorsOpen || animStateRef.current.doorPulseTimer > 0 ? 1 : 0;
        animStateRef.current.doorVal = THREE.MathUtils.lerp(
          animStateRef.current.doorVal,
          targetDoor,
          0.09
        );
        const dCfg = curCar.glbConfig?.doorNodeNames;
        const axis = dCfg?.axis || 'y';
        if (rig.leftDoor && rig.leftDoorRestRot) {
          const ang = (dCfg?.leftAngle ?? 0.85) * animStateRef.current.doorVal;
          rig.leftDoor.rotation[axis] = rig.leftDoorRestRot[axis] + ang;
        }
        if (rig.rightDoor && rig.rightDoorRestRot) {
          const ang = (dCfg?.rightAngle ?? -0.85) * animStateRef.current.doorVal;
          rig.rightDoor.rotation[axis] = rig.rightDoorRestRot[axis] + ang;
        }

        const targetCutaway = mode === 'top-cutaway' ? 1 : 0;
        animStateRef.current.cutawayVal = THREE.MathUtils.lerp(
          animStateRef.current.cutawayVal,
          targetCutaway,
          0.08
        );
        const cut = animStateRef.current.cutawayVal;
        rig.roofMeshes.forEach((rm) => {
          rm.obj.position.y = rm.origY + cut * 0.55;
          rm.mats.forEach((m) => {
            if ('opacity' in m) {
              m.transparent = true;
              (m as THREE.MeshStandardMaterial).opacity = 1 - cut * 0.88;
            }
          });
        });

        // Turntable spin & wheel rotation
        if (!anim.active) {
          controls.autoRotate = spin && mode !== 'interior';
          controls.autoRotateSpeed = 0.85;
          controls.update();
        }
        if (controls.autoRotate && rig.wheels.length > 0) {
          rig.wheels.forEach((w) => {
            w.rotation.x -= dt * 0.65;
          });
        }
      }

      renderer.render(scene, camera);

      // Project 3D Hotspot Pins
      const layer = hotspotLayerRef.current;
      if (layer) {
        const list =
          mode === 'interior' ? curCar.interiorHotspots : curCar.exteriorHotspots;
        const buttons = layer.querySelectorAll<HTMLButtonElement>('[data-hotspot-idx]');
        const rectW = container.clientWidth;
        const rectH = container.clientHeight;

        buttons.forEach((btn) => {
          const idx = Number(btn.dataset.hotspotIdx);
          const hs = list[idx];
          if (!hs) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            return;
          }
          projVec.set(hs.position[0], hs.position[1], hs.position[2]);
          projVec.project(camera);

          if (projVec.z > 1 || projVec.z < -1) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            return;
          }

          const sx = (projVec.x * 0.5 + 0.5) * rectW;
          const sy = (-projVec.y * 0.5 + 0.5) * rectH;
          btn.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
          btn.style.opacity = anim.active ? '0.2' : '1';
          btn.style.pointerEvents = anim.active ? 'none' : 'auto';
        });
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      draco.dispose();
      turntableTex.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Load Real .GLB Model whenever car.id or customGlbUrl changes
  useEffect(() => {
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const draco = dracoRef.current;
    if (!scene || !camera || !controls || !draco) return;

    const targetUrl = customGlbUrl || car.glbConfig?.url;
    if (!targetUrl) return;

    // Clean up previous model
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current = null;
    }

    setLoadProgress(0);
    setLoadError(null);

    let cancelled = false;
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    loader.load(
      targetUrl,
      (gltf) => {
        if (cancelled) return;
        const model = gltf.scene;

        // Normalize model scale (longest side = 4.4m) & ground on y = 0
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);
        const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z) || 1;
        const scale = 4.4 / maxDim;
        model.scale.setScalar(scale);

        model.updateMatrixWorld(true);
        const scaledBox = new THREE.Box3().setFromObject(model);
        const scaledCenter = new THREE.Vector3();
        const scaledSize = new THREE.Vector3();
        scaledBox.getCenter(scaledCenter);
        scaledBox.getSize(scaledSize);

        model.position.set(-scaledCenter.x, -scaledBox.min.y, -scaledCenter.z);
        model.updateMatrixWorld(true);

        const paintMatches = (car.glbConfig?.paintMaterialMatches || []).map((s) =>
          s.toLowerCase()
        );
        const wheelMatches = (car.glbConfig?.wheelNodeMatches || []).map((s) =>
          s.toLowerCase()
        );
        const roofMatches = (car.glbConfig?.roofNodeMatches || []).map((s) =>
          s.toLowerCase()
        );
        const steerMatches = (car.glbConfig?.steeringNodeMatches || ['steering']).map(
          (s) => s.toLowerCase()
        );

        const paintMaterials: THREE.MeshStandardMaterial[] = [];
        const seenMatUuids = new Set<string>();
        const wheels: THREE.Object3D[] = [];
        const roofMeshes: Array<{
          obj: THREE.Object3D;
          origY: number;
          mats: THREE.Material[];
        }> = [];
        let leftDoor: THREE.Object3D | null = null;
        let rightDoor: THREE.Object3D | null = null;
        let leftDoorRestRot: THREE.Euler | null = null;
        let rightDoorRestRot: THREE.Euler | null = null;
        let steerNode: THREE.Object3D | null = null;

        model.traverse((obj) => {
          const lowName = obj.name.toLowerCase();

          if (wheelMatches.some((w) => lowName === w || lowName.startsWith(w))) {
            wheels.push(obj);
          }
          if (!steerNode && steerMatches.some((s) => lowName.includes(s))) {
            steerNode = obj;
          }
          if (car.glbConfig?.doorNodeNames?.left && obj.name === car.glbConfig.doorNodeNames.left) {
            leftDoor = obj;
            leftDoorRestRot = obj.rotation.clone();
          }
          if (car.glbConfig?.doorNodeNames?.right && obj.name === car.glbConfig.doorNodeNames.right) {
            rightDoor = obj;
            rightDoorRestRot = obj.rotation.clone();
          }

          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            const mats = Array.isArray(mesh.material)
              ? mesh.material
              : [mesh.material];

            if (roofMatches.some((r) => lowName.includes(r))) {
              roofMeshes.push({ obj: mesh, origY: mesh.position.y, mats });
            }

            mats.forEach((m) => {
              if (!m || seenMatUuids.has(m.uuid)) return;
              const mName = (m.name || '').toLowerCase();
              if (paintMatches.some((p) => mName.includes(p))) {
                seenMatUuids.add(m.uuid);
                paintMaterials.push(m as THREE.MeshStandardMaterial);
              }
            });
          }
        });

        // Apply active paint color immediately
        const curCol = propsRef.current.selectedColor;
        paintMaterials.forEach((m) => {
          m.color.set(curCol.hex);
          m.metalness = curCol.metalness;
          m.roughness = curCol.roughness;
          if ('clearcoat' in m) {
            (m as THREE.MeshPhysicalMaterial).clearcoat = curCol.clearcoat;
          }
          m.needsUpdate = true;
        });

        const cabinLight = new THREE.PointLight(
          propsRef.current.ambientHex,
          1.8,
          3.2,
          1.5
        );
        cabinLight.position.set(0, scaledSize.y * 0.72, 0);
        model.add(cabinLight);

        scene.add(model);

        // Compute calibrated camera poses from real model geometry
        const extOffset = car.glbConfig?.exteriorCameraOffset || [3.5, 1.45, 3.7];
        const exteriorPos = new THREE.Vector3(...extOffset);
        const exteriorTarget = new THREE.Vector3(0, scaledSize.y * 0.42, 0);

        let interiorEye = new THREE.Vector3(
          ...(car.glbConfig?.fallbackInteriorEye || [-0.35, 0.9, 0.2])
        );
        let interiorLook = new THREE.Vector3(
          ...(car.glbConfig?.fallbackInteriorLookAt || [-0.35, 0.82, -0.75])
        );

        if (steerNode) {
          const sBox = new THREE.Box3().setFromObject(steerNode);
          const sCenter = new THREE.Vector3();
          sBox.getCenter(sCenter);
          // Determine forward axis (longest axis is length)
          const forwardAlongZ = scaledSize.z >= scaledSize.x;
          if (forwardAlongZ) {
            // Steering wheel sits forward of seat along +Z or -Z; camera steps toward center of car
            const signToSeat = sCenter.z < 0 ? 1 : -1;
            interiorEye.set(sCenter.x, sCenter.y + 0.14, sCenter.z + signToSeat * 0.48);
            interiorLook.set(sCenter.x * 0.65, sCenter.y - 0.02, sCenter.z - signToSeat * 0.55);
          } else {
            const signToSeat = sCenter.x > 0 ? -1 : 1;
            interiorEye.set(sCenter.x + signToSeat * 0.48, sCenter.y + 0.14, sCenter.z);
            interiorLook.set(sCenter.x - signToSeat * 0.55, sCenter.y - 0.02, sCenter.z * 0.65);
          }
        }

        const lookDir = new THREE.Vector3()
          .subVectors(interiorLook, interiorEye)
          .normalize();
        const interiorTarget = interiorEye.clone();
        const interiorPos = interiorEye.clone().addScaledVector(lookDir, -0.02);

        const cutawayPos = new THREE.Vector3(2.4, scaledSize.y * 2.55, 2.4);
        const cutawayTarget = new THREE.Vector3(0, scaledSize.y * 0.35, 0);

        const loadedRig: LoadedGlbRig = {
          root: model,
          paintMaterials,
          wheels,
          leftDoor,
          rightDoor,
          leftDoorRestRot,
          rightDoorRestRot,
          roofMeshes,
          cabinLight,
          exteriorPos,
          exteriorTarget,
          interiorPos,
          interiorTarget,
          cutawayPos,
          cutawayTarget,
          halfWidth: Math.min(scaledSize.x, scaledSize.z) / 2,
        };
        rigRef.current = loadedRig;

        camAnimRef.current.active = false;
        onTransitionStateChange?.(false);

        const mode = propsRef.current.cameraMode;
        if (mode === 'interior') {
          camera.position.copy(loadedRig.interiorPos);
          controls.target.copy(loadedRig.interiorTarget);
          camera.fov = 60;
          controls.minDistance = 0.01;
          controls.maxDistance = 0.05;
          controls.maxPolarAngle = Math.PI * 0.88;
          controls.enableZoom = false;
        } else if (mode === 'top-cutaway') {
          camera.position.copy(loadedRig.cutawayPos);
          controls.target.copy(loadedRig.cutawayTarget);
          camera.fov = 44;
          controls.minDistance = 2.0;
          controls.maxDistance = 9.5;
          controls.maxPolarAngle = Math.PI * 0.485;
          controls.enableZoom = true;
        } else {
          camera.position.copy(loadedRig.exteriorPos);
          controls.target.copy(loadedRig.exteriorTarget);
          camera.fov = 42;
          controls.minDistance = 2.4;
          controls.maxDistance = 9.5;
          controls.maxPolarAngle = Math.PI * 0.485;
          controls.enableZoom = true;
        }
        camera.updateProjectionMatrix();
        controls.update();
        setLoadProgress(null);
      },
      (xhr) => {
        if (cancelled) return;
        if (xhr.total > 0) {
          setLoadProgress(Math.round((xhr.loaded / xhr.total) * 100));
        }
      },
      () => {
        if (cancelled) return;
        setLoadProgress(null);
        setLoadError('Could not load .GLB asset.');
      }
    );

    return () => {
      cancelled = true;
    };
  }, [car.id, customGlbUrl]);

  // Live Paint Recolor on Real .GLB Paint Materials
  useEffect(() => {
    const rig = rigRef.current;
    if (!rig) return;
    rig.paintMaterials.forEach((m) => {
      m.color.set(selectedColor.hex);
      m.metalness = selectedColor.metalness;
      m.roughness = selectedColor.roughness;
      if ('clearcoat' in m) {
        (m as THREE.MeshPhysicalMaterial).clearcoat = selectedColor.clearcoat;
      }
      m.needsUpdate = true;
    });
  }, [selectedColor]);

  // Live Cabin Ambient Light
  useEffect(() => {
    if (rigRef.current) {
      rigRef.current.cabinLight.color.set(ambientHex);
    }
  }, [ambientHex]);

  // Smooth Exterior <-> Interior <-> Cutaway Camera Transitions
  useEffect(() => {
    if (prevModeRef.current === cameraMode) return;
    prevModeRef.current = cameraMode;

    const rig = rigRef.current;
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!rig || !camera || !controls) return;

    const anim = camAnimRef.current;
    anim.startPos.copy(camera.position);
    anim.startTarget.copy(controls.target);
    anim.startFov = camera.fov;
    anim.progress = 0;
    anim.targetMode = cameraMode;

    controls.minDistance = 0.01;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI;

    if (cameraMode === 'interior') {
      const sideSign = rig.interiorPos.x < 0 ? -1 : 1;
      anim.viaPos.set(
        sideSign * (rig.halfWidth + 1.15),
        rig.interiorPos.y + 0.25,
        rig.interiorPos.z
      );
      anim.endPos.copy(rig.interiorPos);
      anim.endTarget.copy(rig.interiorTarget);
      anim.endFov = 60;
      anim.duration = 1.65;
      anim.useCurve = true;
      animStateRef.current.doorPulseTimer = 1.85;
    } else if (cameraMode === 'top-cutaway') {
      anim.endPos.copy(rig.cutawayPos);
      anim.endTarget.copy(rig.cutawayTarget);
      anim.endFov = 44;
      anim.duration = 1.15;
      anim.useCurve = false;
    } else {
      const wasInside = camera.position.distanceTo(rig.interiorPos) < 1.0;
      if (wasInside) {
        const sideSign = rig.interiorPos.x < 0 ? -1 : 1;
        anim.viaPos.set(
          sideSign * (rig.halfWidth + 1.3),
          rig.interiorPos.y + 0.35,
          rig.interiorPos.z
        );
        anim.useCurve = true;
        anim.duration = 1.5;
        animStateRef.current.doorPulseTimer = 1.35;
      } else {
        anim.useCurve = false;
        anim.duration = 1.1;
      }
      anim.endPos.copy(rig.exteriorPos);
      anim.endTarget.copy(rig.exteriorTarget);
      anim.endFov = 42;
    }

    anim.active = true;
    onTransitionStateChange?.(true);
  }, [cameraMode]);

  const activeHotspots =
    cameraMode === 'interior' ? car.interiorHotspots : car.exteriorHotspots;

  return (
    <div className="showroom-canvas-wrap">
      <div ref={mountRef} className="showroom-canvas-mount" />

      {loadProgress !== null && (
        <div className="glb-loader-pill">
          <span className="spinner-ring" />
          <span>Loading Real 3D .GLB Model… {loadProgress}%</span>
        </div>
      )}

      {loadError && <div className="glb-loader-pill error">{loadError}</div>}

      {!customGlbUrl && (
        <div ref={hotspotLayerRef} className="hotspot-overlay">
          {activeHotspots.map((hs, idx) => {
            const isSelected = activeHotspot?.id === hs.id;
            return (
              <button
                key={hs.id}
                type="button"
                data-hotspot-idx={idx}
                onClick={() => onSelectHotspot(isSelected ? null : hs)}
                className={`hotspot-pin ${isSelected ? 'is-active' : ''}`}
                title={hs.title}
              >
                <span className="hotspot-pulse" />
                <span className="hotspot-dot" />
                <span className="hotspot-tag">{hs.title}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
