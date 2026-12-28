import { useEffect, useRef, type MutableRefObject } from "react";
import * as T from "three";
import {
  KART_COLORS,
  findIncomingThreat,
  findMeleeTarget,
  getMapConfig,
  newDriver,
  sampleTrack,
  type Driver,
  type MapId,
  type Race,
  type TrackSample,
} from "../../../shared/kart";
import type { KartAudioEngine } from "./audio";
import {
  buildCourse,
  createBananaMesh,
  createKart,
  createProjectileMesh,
  moveKart,
  trackPosition,
  type KartModel,
} from "./course";
import { createEffectsSystem } from "./effects";

export type CameraMode = import("./director").Shot["mode"];

type ViewKart = KartModel & {
  label: HTMLSpanElement | null;
  labelWidth: number;
  labelVisible: boolean;
  lastSkidDist: number;
  distSq: number;
};

export type HudFrameStats = {
  speedKmh: number;
  energyPct: number;
  fps: number;
  dpr: number;
  meleeReady: boolean;
  airTrickPrompt: boolean;
  slipstreaming: boolean;
  driftTier: 0 | 1 | 2 | 3;
};

export default function CourseView({
  model,
  following,
  cameraMode,
  packetAt,
  localSteer,
  mapId = "tideline",
  onStep,
  onHudFrame,
  audio,
  onError,
  mobile = false,
  extrapolate = false,
}: {
  model: MutableRefObject<Race>;
  following: MutableRefObject<string>;
  cameraMode: MutableRefObject<CameraMode>;
  packetAt?: MutableRefObject<number>;
  localSteer?: MutableRefObject<number>;
  mapId?: MapId;
  onStep?: (dt: number) => void;
  onHudFrame?: (stats: HudFrameStats) => void;
  audio?: MutableRefObject<KartAudioEngine | null>;
  onError: (message: string) => void;
  mobile?: boolean;
  extrapolate?: boolean;
}) {
  const element = useRef<HTMLDivElement>(null);
  const speedLinesRef = useRef<HTMLDivElement>(null);
  const calloutRef = useRef<HTMLDivElement>(null);
  const threatRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  const hudRef = useRef(onHudFrame);
  hudRef.current = onHudFrame;
  const extrapolateRef = useRef(extrapolate);
  extrapolateRef.current = extrapolate;

  useEffect(() => {
    const host = element.current!;
    const activeMapCfg = getMapConfig(mapId);
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        stencil: false,
      });
    } catch {
      onError("当前浏览器无法显示 3D 赛道，请尝试用 Chrome 或 Safari 打开。");
      return;
    }
    const labels = document.createElement("div");
    labels.className = "kart-racer-labels";
    // Cap fragment load on high-density screens. Restore detail only after sustained headroom.
    let activeDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
    let lowFpsStreak = 0,
      highFpsStreak = 0;
    renderer.setPixelRatio(activeDpr);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.append(renderer.domElement, labels);

    const lostContext = () => onError("3D 画面暂时中断，正在恢复…");
    const restoredContext = () => onError("");
    renderer.domElement.addEventListener("webglcontextlost", lostContext);
    renderer.domElement.addEventListener(
      "webglcontextrestored",
      restoredContext,
    );

    const scene = new T.Scene();
    const courseAssets = buildCourse(scene, renderer, mapId);
    const effects = createEffectsSystem(scene);

    const camera = new T.PerspectiveCamera(56, 1, 0.2, 980);
    const karts = new Map<string, ViewKart>();
    const kartList: ViewKart[] = [];
    const placed: { x: number; y: number; halfWidth: number }[] = [];
    const hazardMeshes = new Map<number, T.Group>();
    const projMeshes = new Map<
      number,
      { mesh: T.Group; kind: "missile" | "waterfly" }
    >();

    const magnetPositions = new Float32Array(6);
    const magnetGeo = new T.BufferGeometry();
    magnetGeo.setAttribute(
      "position",
      new T.BufferAttribute(magnetPositions, 3),
    );
    const magnetLine = new T.Line(
      magnetGeo,
      new T.LineBasicMaterial({ color: 0xf472b6 }),
    );
    magnetLine.visible = false;
    magnetLine.frustumCulled = false;
    scene.add(magnetLine);

    const preview = newDriver("preview", 0, "");
    preview.distance = -10;
    preview.lane = 0;
    const previewList = [preview];

    const target = new T.Vector3();
    const look = new T.Vector3();
    const lookSmooth = new T.Vector3();
    const projected = new T.Vector3();
    const sampleScratch: TrackSample = {
      x: 0,
      y: 0,
      z: 0,
      tx: 1,
      tz: 0,
      rx: 0,
      rz: 1,
      curvature: 0,
      slope: 0,
    };

    let width = 1;
    let height = 1;
    let baseFov = 56;
    const resize = () => {
      width = Math.max(Math.round(host.clientWidth), 1);
      height = Math.max(Math.round(host.clientHeight), 1);
      const maxDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);
      if (activeDpr > maxDpr) activeDpr = maxDpr;
      renderer.setPixelRatio(activeDpr);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = width / height;
      baseFov = mobile && camera.aspect < 1.35 ? 64 : 56;
      camera.fov = baseFov;
      camera.updateProjectionMatrix();
    };
    const onOrientationResize = () => {
      resize();
      // iOS Safari updates dvh/dvw asynchronously after orientationchange
      setTimeout(resize, 120);
      setTimeout(resize, 320);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", onOrientationResize);
    window.visualViewport?.addEventListener("resize", resize);
    resize();
    const mountTimer1 = setTimeout(resize, 120);
    const mountTimer2 = setTimeout(resize, 350);

    // Pre-compile ALL WebGL shaders (kart, flames, shield, water bubble, lightning, items)
    // once at scene load to eliminate mid-race 100ms shader-compilation hitches!
    {
      const warmupGroup = new T.Group();
      const warmKart = createKart(0);
      warmKart.flames.forEach((f) => (f.visible = true));
      warmKart.miniFlames.forEach((m) => (m.visible = true));
      warmKart.superFlames.forEach((s) => (s.visible = true));
      warmKart.meleeGroup.visible = true;
      warmKart.shieldMesh.visible = true;
      warmKart.waterBubbleMesh.visible = true;
      warmKart.stunGroup.visible = true;
      warmKart.lightningBolt.visible = true;
      warmKart.empRing.visible = true;
      warmKart.slipstreamMesh.visible = true;
      warmKart.targetRing.visible = true;
      warmKart.sonicRing.visible = true;
      warmKart.wingTrails.forEach((w) => (w.visible = true));
      warmupGroup.add(
        warmKart.root,
        createBananaMesh(),
        createProjectileMesh("missile"),
        createProjectileMesh("waterfly"),
      );
      magnetLine.visible = true;
      scene.add(warmupGroup);
      renderer.compile(scene, camera);
      scene.remove(warmupGroup);
      magnetLine.visible = false;
    }

    function addKart(driver: Driver) {
      const kart = createKart(driver.slot);
      scene.add(kart.root);
      const label = driver.name ? document.createElement("span") : null;
      if (label) {
        label.className = "kart-racer-label";
        label.textContent = driver.name;
        label.style.setProperty(
          "--driver-color",
          "#" +
            KART_COLORS[driver.slot % KART_COLORS.length]
              .toString(16)
              .padStart(6, "0"),
        );
        if (driver.id === following.current) {
          label.classList.add("kart-racer-label-self");
        }
        labels.append(label);
      }
      const viewKart: ViewKart = {
        ...kart,
        label,
        labelWidth: label?.offsetWidth ?? 56,
        labelVisible: true,
        lastSkidDist: Number.NaN,
        distSq: 0,
      };
      karts.set(driver.id, viewKart);
      return viewKart;
    }

    let prevPhase: Race["phase"] = "lobby";
    let prevCountdownStep = 4;
    let prevBoosting = false;
    let prevMiniBoost = 0;
    let prevEnergy = 1;
    let prevWallHit = 0;
    let prevAttackTimer = 0;
    let prevHitFlash = 0;
    let prevItemCount = 0;
    let prevShield = 0;
    let prevWater = 0;
    let prevLightning = 0;
    let prevEmp = 0;
    let prevCww = 0;
    let prevAirTrick = false;
    let prevSlipstream = false;
    let prevDriftTier = 0;
    let prevLap = 1;
    let calloutUntil = 0;
    let calloutVisible = false;
    let prevThreatText = "";
    let camRoll = 0;
    let prevCameraMode: CameraMode = cameraMode.current;

    const showCallout = (
      text: string,
      tone: "gold" | "purple" | "cyan" | "red",
      durationMs = 1250,
    ) => {
      const el = calloutRef.current;
      if (!el) return;
      el.textContent = text;
      el.dataset.tone = tone;
      el.dataset.show = "1";
      calloutVisible = true;
      calloutUntil = performance.now() + durationMs;
    };
    let prevFocusId = "";
    let lookInitialized = false;
    let particleAccum = 0;
    let last = performance.now();
    let fpsFrames = 0;
    let fpsWindowStart = last;
    let currentFps = 60;
    let prevBoostAttr = "off";

    renderer.setAnimationLoop((now) => {
      const rawDt = (now - last) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      last = now;
      const nowSec = now * 0.001;

      fpsFrames++;
      if (now - fpsWindowStart >= 500) {
        currentFps = Math.round((fpsFrames * 1000) / (now - fpsWindowStart));
        fpsFrames = 0;
        fpsWindowStart = now;
        const ceiling = Math.min(
          window.devicePixelRatio || 1,
          mobile ? 1.75 : 2,
        );
        lowFpsStreak = currentFps < 43 ? lowFpsStreak + 1 : 0;
        highFpsStreak = currentFps >= 57 ? highFpsStreak + 1 : 0;
        if (lowFpsStreak >= 3 && activeDpr > 1) {
          activeDpr = Math.max(1, activeDpr - 0.25);
          lowFpsStreak = 0;
          resize();
        } else if (highFpsStreak >= 16 && activeDpr < ceiling) {
          activeDpr = Math.min(ceiling, activeDpr + 0.25);
          highFpsStreak = 0;
          resize();
        }
      }

      if (stepRef.current) {
        stepRef.current(dt);
      }

      courseAssets.boostPadTex.offset.y -= dt * 2.6;
      courseAssets.turnSignTex.offset.x -= dt * 1.4;
      if (courseAssets.oceanTex) {
        courseAssets.oceanTex.offset.x += dt * 0.014;
        courseAssets.oceanTex.offset.y += dt * 0.009;
      }

      const race = model.current;
      const drivers = race.drivers.length ? race.drivers : previewList;

      // Animate spinning 3D Item Boxes
      const boxes = courseAssets.itemBoxes;
      for (let i = 0; i < boxes.length; i++) {
        const box = boxes[i];
        const cd = race.boxCooldowns?.[i] ?? 0;
        const visible = Boolean(race.itemsEnabled) && cd <= 0;
        box.visible = visible;
        if (visible) {
          box.rotation.y = nowSec * 1.9 + i * 0.7;
          box.rotation.x = Math.sin(nowSec * 2.2 + i) * 0.35;
          const baseY =
            typeof box.userData.baseY === "number" ? box.userData.baseY : 1.15;
          box.position.y = baseY + Math.sin(nowSec * 3.4 + i) * 0.2;
        }
      }

      // Sync Banana Hazards
      const liveHazards = race.hazards ?? [];
      if (hazardMeshes.size > 0 || liveHazards.length > 0) {
        for (const [hid, mesh] of hazardMeshes) {
          let found = false;
          for (let i = 0; i < liveHazards.length; i++) {
            if (liveHazards[i].id === hid) {
              found = true;
              break;
            }
          }
          if (!found) {
            scene.remove(mesh);
            hazardMeshes.delete(hid);
          }
        }
        for (let i = 0; i < liveHazards.length; i++) {
          const hz = liveHazards[i];
          let mesh = hazardMeshes.get(hz.id);
          if (!mesh) {
            mesh = createBananaMesh();
            scene.add(mesh);
            hazardMeshes.set(hz.id, mesh);
          }
          const s = sampleTrack(hz.distance, sampleScratch, mapId);
          mesh.position.set(
            s.x + s.rx * hz.lane,
            s.y + 0.06,
            s.z + s.rz * hz.lane,
          );
          mesh.rotation.y = nowSec * 2.2 + hz.id;
        }
      }

      // Sync Homing Missiles & Water-Flies
      const liveProjs = race.projectiles ?? [];
      if (projMeshes.size > 0 || liveProjs.length > 0) {
        for (const [pid, entry] of projMeshes) {
          let found = false;
          for (let i = 0; i < liveProjs.length; i++) {
            if (liveProjs[i].id === pid) {
              found = true;
              break;
            }
          }
          if (!found) {
            scene.remove(entry.mesh);
            projMeshes.delete(pid);
          }
        }
        for (let i = 0; i < liveProjs.length; i++) {
          const pr = liveProjs[i];
          let entry = projMeshes.get(pr.id);
          if (!entry) {
            const mesh = createProjectileMesh(pr.kind);
            scene.add(mesh);
            entry = { mesh, kind: pr.kind };
            projMeshes.set(pr.id, entry);
          }
          const s = sampleTrack(pr.distance, sampleScratch, mapId);
          entry.mesh.position.set(
            s.x + s.rx * pr.lane,
            s.y +
              (pr.kind === "waterfly"
                ? 1.85 + Math.sin(nowSec * 14) * 0.25
                : 0.85),
            s.z + s.rz * pr.lane,
          );
          entry.mesh.rotation.y = Math.atan2(s.tx, s.tz);
        }
      }

      // Start gantry lights & countdown/finish SFX
      if (race.phase === "countdown") {
        const step = Math.max(1, Math.ceil(race.clock));
        if (step !== prevCountdownStep) {
          prevCountdownStep = step;
          courseAssets.startLights.forEach((mat, i) => {
            const lit = 3 - i >= step;
            mat.emissive.setHex(lit ? 0xff1e2a : 0x000000);
            mat.color.setHex(lit ? 0xff3b30 : 0x334155);
          });
          audio?.current?.playCountdown(false);
        }
        if (prevPhase !== "countdown") effects.clearSkids();
      } else if (race.phase === "running") {
        if (prevPhase === "countdown") {
          courseAssets.startLights.forEach((mat) => {
            mat.emissive.setHex(0x10e870);
            mat.color.setHex(0x22c55e);
          });
          audio?.current?.playCountdown(true);
        } else if (race.clock >= 2.5 && prevCountdownStep !== 99) {
          prevCountdownStep = 99;
          courseAssets.startLights.forEach((mat) => {
            mat.emissive.setHex(0x000000);
            mat.color.setHex(0x334155);
          });
        }
      } else if (prevPhase !== race.phase) {
        courseAssets.startLights.forEach((mat) => {
          mat.emissive.setHex(0x000000);
          mat.color.setHex(0x334155);
        });
        prevCountdownStep = 4;
      }

      if (race.phase === "results" && prevPhase === "running") {
        audio?.current?.playLapOrFinish(true);
      }
      prevPhase = race.phase;

      // Remove departed karts
      for (const [id, kart] of karts) {
        let stillHere = false;
        for (let i = 0; i < drivers.length; i++) {
          if (drivers[i].id === id) {
            stillHere = true;
            break;
          }
        }
        if (!stillHere) {
          scene.remove(kart.root);
          kart.label?.remove();
          karts.delete(id);
        }
      }

      const isMulti = extrapolateRef.current;
      const blend = 1 - Math.exp(-dt * 18);
      const elapsedSincePacket = isMulti
        ? (now - (packetAt?.current ?? now)) / 1000
        : 0;
      particleAccum += dt;
      const emitStep = particleAccum >= 0.028;
      if (emitStep) particleAccum = 0;

      // Find focus driver without allocating/sorting!
      let focus: Driver = drivers[0];
      let bestDist = -Infinity;
      const targetFollow = following.current;
      let magnetSource: Driver | null = null;

      for (let i = 0; i < drivers.length; i++) {
        const driver = drivers[i];
        if (targetFollow && driver.id === targetFollow) {
          focus = driver;
        } else if (!targetFollow && driver.distance > bestDist) {
          bestDist = driver.distance;
          focus = driver;
        }
        if (!magnetSource && driver.magnetTimer > 0 && driver.magnetTargetId) {
          magnetSource = driver;
        }

        const kart = karts.get(driver.id) ?? addKart(driver);
        const steerHint =
          localSteer && targetFollow && driver.id === targetFollow
            ? localSteer.current
            : undefined;
        moveKart(
          kart,
          driver,
          dt,
          blend,
          nowSec,
          mapId,
          isMulti,
          elapsedSincePacket,
          steerHint,
        );

        // Particle & skid emission using pure scalar coordinates (ZERO getWorldPosition!)
        if (race.phase === "running" && driver.finish === null) {
          const s = sampleTrack(kart.distance, sampleScratch, mapId);
          const kx = kart.root.position.x;
          const kGroundY = kart.root.position.y;
          const kz = kart.root.position.z;
          const ky = kGroundY + kart.y;
          if (
            emitStep &&
            (driver.boosting ||
              driver.miniBoost > 0 ||
              driver.superNitroTimer > 0 ||
              driver.cwwTimer > 0)
          ) {
            const isMini =
              !driver.boosting &&
              driver.superNitroTimer <= 0 &&
              driver.cwwTimer <= 0;
            for (const side of [-0.35, 0.35]) {
              effects.emitNitro(
                kx + s.rx * side - s.tx * 1.65,
                0.54 + ky,
                kz + s.rz * side - s.tz * 1.65,
                -s.tx,
                -s.tz,
                isMini,
              );
            }
          }
          if (driver.drifting && kart.y < 0.2) {
            const yaw = kart.root.rotation.y + kart.chassis.rotation.y;
            if (emitStep) {
              for (const side of [-0.88, 0.88]) {
                effects.emitDriftSparks(
                  kx + s.rx * side - s.tx * 0.78,
                  kGroundY + 0.16,
                  kz + s.rz * side - s.tz * 0.78,
                  -s.tx,
                  -s.tz,
                  driver.driftCharge,
                );
              }
            }
            if (
              !Number.isFinite(kart.lastSkidDist) ||
              Math.abs(kart.distance - kart.lastSkidDist) > 1.15
            ) {
              kart.lastSkidDist = kart.distance;
              for (const side of [-0.85, 0.85]) {
                effects.addSkidMark(
                  kx + s.rx * side - s.tx * 0.75,
                  kGroundY,
                  kz + s.rz * side - s.tz * 0.75,
                  yaw,
                );
              }
            }
          }
          if (emitStep && (driver.wallHit > 0.14 || driver.hitFlash > 0.2)) {
            effects.emitWallSpark(kx, 0.85 + ky, kz);
          }
        }
      }

      const cameraKart = karts.get(focus.id)!;

      // Melee target lock-on indicator on nearby rivals!
      const meleeLock =
        race.phase === "running" &&
        focus.finish === null &&
        focus.id !== "preview" &&
        focus.attackCooldown <= 0
          ? findMeleeTarget(race, focus, 2)
          : null;
      for (const [kid, vk] of karts) {
        const isLocked = Boolean(meleeLock && meleeLock.target.id === kid);
        vk.targetRing.visible = isLocked;
        if (isLocked) {
          const p = 1 + Math.sin(nowSec * 22) * 0.12;
          vk.targetRing.scale.set(p, p, 1);
          vk.targetRing.rotation.z = nowSec * 5;
        }
      }

      // Incoming Missile / Waterfly Radar Alert!
      const incoming =
        race.phase === "running" &&
        focus.id !== "preview" &&
        Boolean(targetFollow)
          ? findIncomingThreat(race, focus.id)
          : null;
      if (threatRef.current) {
        const nextThreat = incoming
          ? incoming.kind === "waterfly"
            ? `🚨 水苍蝇锁定！距你 ${Math.max(1, Math.round(incoming.distanceAway))}m · 快开护盾！`
            : `🚨 导弹来袭！距你 ${Math.max(1, Math.round(incoming.distanceAway))}m · 开护盾/扔香蕉拦截！`
          : focus.waterTimer > 0
            ? "💧 水泡困住！狂按左右转向快速挣脱！"
            : focus.airTrickReady && !focus.airTrickDone && focus.y > 0.35
              ? "🦅 空中飞跃！快按 漂移 / 氮气 / 踢打 炫技落地喷！"
              : "";
        if (nextThreat !== prevThreatText) {
          prevThreatText = nextThreat;
          threatRef.current.textContent = nextThreat;
          threatRef.current.dataset.mode = incoming
            ? "danger"
            : focus.waterTimer > 0
              ? "water"
              : nextThreat
                ? "trick"
                : "off";
        }
      }
      if (incoming && audio?.current) {
        audio.current.playIncomingBeep(incoming.distanceAway);
      }

      // Hide expired callout toast
      if (calloutVisible && now > calloutUntil && calloutRef.current) {
        calloutRef.current.dataset.show = "0";
        calloutVisible = false;
      }

      // Direct 60fps HUD ref callback (zero React re-renders!)
      if (hudRef.current) {
        hudRef.current({
          speedKmh: Math.round(focus.speed * 4.25),
          energyPct: Math.round(focus.energy * 100),
          fps: currentFps,
          dpr: activeDpr,
          meleeReady: Boolean(meleeLock),
          airTrickPrompt: Boolean(
            focus.airTrickReady && !focus.airTrickDone && focus.y > 0.35,
          ),
          slipstreaming: Boolean(focus.slipstreaming),
          driftTier: focus.driftTier ?? 0,
        });
      }

      // Magnet beam
      if (magnetSource) {
        const srcKart = karts.get(magnetSource.id);
        const dstKart = karts.get(magnetSource.magnetTargetId);
        if (srcKart && dstKart) {
          magnetPositions[0] = srcKart.root.position.x;
          magnetPositions[1] = srcKart.root.position.y + 1.05 + srcKart.y;
          magnetPositions[2] = srcKart.root.position.z;
          magnetPositions[3] = dstKart.root.position.x;
          magnetPositions[4] = dstKart.root.position.y + 1.05 + dstKart.y;
          magnetPositions[5] = dstKart.root.position.z;
          magnetGeo.attributes.position.needsUpdate = true;
          magnetLine.visible = true;
        } else {
          magnetLine.visible = false;
        }
      } else {
        magnetLine.visible = false;
      }

      // Audio + Action Callouts sync
      const isRacingFocus =
        race.phase === "running" &&
        focus.finish === null &&
        focus.id !== "preview";
      const currLap = isRacingFocus
        ? Math.min(
            activeMapCfg.laps,
            Math.max(1, Math.floor(focus.distance / activeMapCfg.length) + 1),
          )
        : 1;
      const isFinalLap = isRacingFocus && currLap >= activeMapCfg.laps;

      if (isRacingFocus) {
        if (focus.cwwTimer > prevCww + 0.25) {
          audio?.current?.playCwwBoost();
          showCallout("⚡ CWW 超级叠喷！", "purple", 1200);
        } else if (focus.boosting && !prevBoosting) {
          audio?.current?.playNitroIgnition();
        }
        if (focus.airTrickDone && !prevAirTrick) {
          audio?.current?.playAirTrick();
          effects.emitTrickBurst(
            cameraKart.root.position.x,
            cameraKart.root.position.y + cameraKart.y + 0.8,
            cameraKart.root.position.z,
          );
          showCallout("🦅 空中 360° 炫技！落地爆发！", "gold", 1300);
        }
        if (focus.empTimer > prevEmp + 0.15) {
          audio?.current?.playEmpBlast();
          effects.emitEmpBurst(
            cameraKart.root.position.x,
            cameraKart.root.position.y + cameraKart.y,
            cameraKart.root.position.z,
          );
          showCallout("💥 电磁冲击波清场！", "cyan", 1200);
        }
        if ((focus.driftTier ?? 0) === 3 && prevDriftTier < 3) {
          showCallout("🟣 紫火三段蓄满！松漂爆发！", "purple", 1000);
        }
        if (focus.slipstreaming && !prevSlipstream) {
          showCallout("💨 尾流吸力加速！", "cyan", 950);
        }
        if (focus.miniBoost > prevMiniBoost + 0.35 && !focus.boosting) {
          audio?.current?.playMiniBoost();
          if (race.clock < 0.35) {
            showCallout("🔥 完美起步弹射！", "gold", 1400);
          }
        }
        if (focus.energy >= 0.99 && prevEnergy < 0.99 && !focus.boosting) {
          audio?.current?.playNitroFull();
        }
        if (focus.wallHit > prevWallHit + 0.1) audio?.current?.playWallBump();
        if (focus.attackTimer > prevAttackTimer + 0.15) {
          audio?.current?.playKickWhoosh();
        }
        if (focus.hitFlash > prevHitFlash + 0.15)
          audio?.current?.playHitSmack();
        if ((focus.items?.length ?? 0) > prevItemCount) {
          audio?.current?.playItemPickup();
        }
        if (focus.shieldTimer > prevShield + 1.0)
          audio?.current?.playShieldOn();
        if (focus.waterTimer > prevWater + 0.5)
          audio?.current?.playWaterBubble();
        if (focus.lightningTimer > prevLightning + 0.2) {
          audio?.current?.playLightning();
        }
        if (currLap > prevLap) {
          if (currLap === activeMapCfg.laps) {
            audio?.current?.playFinalLap();
            showCallout("🏁 FINAL LAP · 最后一圈冲刺！", "red", 2000);
          } else {
            audio?.current?.playLapOrFinish(false);
            showCallout(
              `🏁 第 ${currLap} / ${activeMapCfg.laps} 圈`,
              "gold",
              1200,
            );
          }
        }
        prevLap = currLap;
      } else {
        prevLap = 1;
      }

      if (audio?.current) {
        audio.current.updateTelemetry({
          active: isRacingFocus,
          speed: focus.speed,
          boosting:
            focus.boosting || focus.superNitroTimer > 0 || focus.cwwTimer > 0,
          miniBoost:
            focus.miniBoost > 0 || focus.magnetTimer > 0 || focus.slipstreaming,
          drifting: focus.drifting,
          driftCharge: focus.driftCharge,
          finalLap: isFinalLap,
        });
      }

      prevBoosting = focus.boosting;
      prevMiniBoost = focus.miniBoost;
      prevEnergy = focus.energy;
      prevWallHit = focus.wallHit;
      prevAttackTimer = focus.attackTimer;
      prevHitFlash = focus.hitFlash;
      prevItemCount = focus.items?.length ?? 0;
      prevShield = focus.shieldTimer;
      prevWater = focus.waterTimer;
      prevLightning = focus.lightningTimer;
      prevEmp = focus.empTimer;
      prevCww = focus.cwwTimer;
      prevAirTrick = Boolean(focus.airTrickDone);
      prevSlipstream = Boolean(focus.slipstreaming);
      prevDriftTier = focus.driftTier ?? 0;

      // Speedlines attribute (only mutate DOM when state changes!)
      if (speedLinesRef.current) {
        const nextAttr =
          race.phase === "running" && cameraMode.current !== "god-overview"
            ? focus.boosting || focus.superNitroTimer > 0 || focus.cwwTimer > 0
              ? "nitro"
              : focus.miniBoost > 0 ||
                  focus.magnetTimer > 0 ||
                  focus.slipstreaming
                ? "mini"
                : "off"
            : "off";
        if (nextAttr !== prevBoostAttr) {
          prevBoostAttr = nextAttr;
          speedLinesRef.current.dataset.boost = nextAttr;
        }
      }

      // Camera positioning (3D elevation-aware + dynamic banking roll!)
      const mode = cameraMode.current;
      let targetFov = baseFov;
      let desiredRoll = 0;

      if (mode === "god-overview") {
        targetFov = 46;
        const tanHalfV = Math.tan((targetFov * Math.PI) / 360);
        const distV = 98 / tanHalfV;
        const distH = 138 / (tanHalfV * Math.max(0.72, camera.aspect));
        const dist = Math.max(distV, distH) * 1.08;
        target.set(-4, dist * 0.93, -10 + dist * 0.36);
        look.set(-4, 0, -10);
        if (scene.fog instanceof T.FogExp2) scene.fog.density = 0.00045;
      } else if (mode === "flank" || mode === "pack") {
        const pack = mode === "pack";
        if (scene.fog instanceof T.FogExp2)
          scene.fog.density = mapId === "tideline" ? 0.0062 : 0.0011;
        trackPosition(
          cameraKart.distance - (pack ? 15 : 6.8),
          pack ? 0 : focus.slot % 2 === 0 ? -3.5 : 3.5,
          target,
          mapId,
        );
        trackPosition(
          cameraKart.distance + (pack ? 6 : 2.8),
          pack ? 0 : cameraKart.lane * 0.85,
          look,
          mapId,
        );
        target.y += pack ? 8.5 : 2.6 + cameraKart.y * 0.45;
        look.y += 1 + cameraKart.y * 0.6;
        targetFov = pack ? 62 : 60;
      } else if (mode === "god-follow") {
        if (scene.fog instanceof T.FogExp2) scene.fog.density = 0.00095;
        const backDist = focus.boosting ? 17.5 : 15.5;
        trackPosition(
          cameraKart.distance - backDist,
          cameraKart.lane * 0.42,
          target,
          mapId,
        );
        trackPosition(
          cameraKart.distance + 8.5,
          cameraKart.lane * 0.32,
          look,
          mapId,
        );
        target.y += mobile ? 28.5 : 24.5;
        look.y += 0.6;
        targetFov =
          focus.boosting || focus.cwwTimer > 0 ? baseFov + 5 : baseFov - 2;
      } else {
        if (scene.fog instanceof T.FogExp2)
          scene.fog.density = mapId === "tideline" ? 0.0062 : 0.0011;
        const wide = !following.current && drivers.length > 1;
        const backDist = wide
          ? 14.5
          : focus.cwwTimer > 0 || focus.superNitroTimer > 0
            ? 9.9
            : focus.boosting
              ? 9.3
              : 8.1;
        const lateral = mobile ? 0.96 : wide ? 0.18 : 0.64;
        trackPosition(
          cameraKart.distance - backDist,
          cameraKart.lane * lateral,
          target,
          mapId,
        );
        trackPosition(
          cameraKart.distance + (mobile ? 7.8 : 10.5),
          cameraKart.lane * (mobile ? 0.79 : 0.3),
          look,
          mapId,
        );
        target.y += (wide ? 7.2 : mobile ? 4.85 : 4.15) + cameraKart.y * 0.48;
        look.y += (mobile ? 0.84 : 1.35) + cameraKart.y * 0.55;
        targetFov =
          focus.cwwTimer > 0 || focus.superNitroTimer > 0
            ? baseFov + 18
            : focus.boosting
              ? baseFov + 14
              : focus.miniBoost > 0 ||
                  focus.magnetTimer > 0 ||
                  focus.slipstreaming
                ? baseFov + 8
                : baseFov;
        desiredRoll =
          race.phase === "running" && !wide
            ? -cameraKart.visualSteer * (focus.drifting ? 0.065 : 0.025)
            : 0;
        if (
          (focus.boosting ||
            focus.cwwTimer > 0 ||
            focus.hitFlash > 0.1 ||
            focus.empTimer > 0.25) &&
          race.phase === "running"
        ) {
          const amp =
            focus.hitFlash > 0.1 || focus.empTimer > 0.25
              ? 0.2
              : focus.cwwTimer > 0
                ? 0.07
                : 0.045;
          target.x += Math.sin(nowSec * 54) * amp;
          target.y += Math.cos(nowSec * 61) * amp * 0.7;
        }
      }

      const modeChanged = mode !== prevCameraMode;
      const focusChanged = focus.id !== prevFocusId;
      if (focusChanged) {
        for (const [id, k] of karts)
          k.label?.classList.toggle(
            "kart-racer-label-self",
            id === targetFollow,
          );
      }
      if (
        !lookInitialized ||
        focusChanged ||
        (modeChanged && (mode === "flank" || prevCameraMode === "flank")) ||
        (!modeChanged && camera.position.distanceTo(target) > 45)
      ) {
        camera.position.copy(target);
        lookSmooth.copy(look);
        lookInitialized = true;
      } else if (!modeChanged && !isMulti && mode !== "god-overview") {
        // Ultra-crisp lock in single player (eliminates rubber-band micro-stutter!)
        camera.position.lerp(target, 1 - Math.exp(-dt * 26));
        lookSmooth.lerp(look, 1 - Math.exp(-dt * 30));
      } else {
        const camLerp = 1 - Math.exp(-dt * (modeChanged ? 7.5 : 16));
        camera.position.lerp(target, camLerp);
        lookSmooth.lerp(look, 1 - Math.exp(-dt * 20));
      }
      prevCameraMode = mode;
      prevFocusId = focus.id;

      if (Math.abs(camera.fov - targetFov) > 0.08) {
        camera.fov = T.MathUtils.lerp(
          camera.fov,
          targetFov,
          1 - Math.exp(-dt * 9),
        );
        camera.updateProjectionMatrix();
      }
      camera.lookAt(lookSmooth);
      camRoll = T.MathUtils.lerp(camRoll, desiredRoll, 1 - Math.exp(-dt * 10));
      if (Math.abs(camRoll) > 0.0005) {
        camera.rotateZ(camRoll);
      }

      effects.update(dt, camera.quaternion);
      // A high camera can pass through a start gantry just after the car crosses.
      for (const gate of courseAssets.gantries) {
        const offset = projected.copy(camera.position).sub(gate.position);
        const depth =
          offset.x * Math.sin(gate.rotation.y) +
          offset.z * Math.cos(gate.rotation.y);
        gate.visible = !(
          offset.y > 4.2 &&
          offset.lengthSq() < 38 ** 2 &&
          depth > (mode === "god-follow" ? -19 : -10) &&
          depth < 1.5
        );
      }
      renderer.render(scene, camera);

      // Zero-allocation label placement
      placed.length = 0;
      kartList.length = 0;
      for (const kart of karts.values()) {
        if (!kart.label) continue;
        kart.distSq = kart.root.position.distanceToSquared(camera.position);
        kartList.push(kart);
      }
      kartList.sort((a, b) => a.distSq - b.distSq);

      const maxDistSq =
        mode === "god-overview"
          ? 640 ** 2
          : mode === "god-follow"
            ? 150 ** 2
            : mobile
              ? 64 ** 2
              : 108 ** 2;

      for (let i = 0; i < kartList.length; i++) {
        const kart = kartList[i];
        const label = kart.label!;
        if (kart.distSq >= maxDistSq) {
          if (kart.labelVisible) {
            label.hidden = true;
            kart.labelVisible = false;
          }
          continue;
        }
        projected.copy(kart.root.position);
        projected.y += (mode === "god-overview" ? 3.2 : 2.45) + kart.y;
        projected.project(camera);
        const x = (projected.x / 2 + 0.5) * width;
        let y = (0.5 - projected.y / 2) * height;
        const show =
          projected.z >= -1 &&
          projected.z <= 1 &&
          x >= 0 &&
          x <= width &&
          y >= 0 &&
          y <= height;

        if (!show) {
          if (kart.labelVisible) {
            label.hidden = true;
            kart.labelVisible = false;
          }
          continue;
        }
        const halfWidth = kart.labelWidth / 2 + 4;
        const cx = Math.max(halfWidth, Math.min(width - halfWidth, x));
        let overlaps = true;
        while (overlaps) {
          overlaps = false;
          for (let j = 0; j < placed.length; j++) {
            const p = placed[j];
            if (
              Math.abs(p.x - cx) < p.halfWidth + halfWidth &&
              Math.abs(p.y - y) < 22
            ) {
              y -= 22;
              overlaps = true;
              break;
            }
          }
        }
        if (y < 22) {
          if (kart.labelVisible) {
            label.hidden = true;
            kart.labelVisible = false;
          }
          continue;
        }
        placed.push({ x: cx, y, halfWidth });
        if (!kart.labelVisible) {
          label.hidden = false;
          kart.labelVisible = true;
        }
        label.style.transform = `translate3d(${Math.round(cx)}px,${Math.round(y)}px,0) translate(-50%,-100%)`;
      }
    });

    return () => {
      clearTimeout(mountTimer1);
      clearTimeout(mountTimer2);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("orientationchange", onOrientationResize);
      window.visualViewport?.removeEventListener("resize", resize);
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener("webglcontextlost", lostContext);
      renderer.domElement.removeEventListener(
        "webglcontextrestored",
        restoredContext,
      );
      magnetGeo.dispose();
      effects.dispose();
      courseAssets.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      labels.remove();
    };
  }, [
    model,
    following,
    cameraMode,
    packetAt,
    localSteer,
    mapId,
    audio,
    onError,
    mobile,
  ]);

  return (
    <div
      className="kart-canvas"
      ref={element}
      aria-label={mobile ? "我的 3D 赛车视角" : "潮线卡丁车 3D 赛道"}
    >
      <div
        className="kart-speedlines"
        ref={speedLinesRef}
        data-boost="off"
        aria-hidden="true"
      />
      <div
        className="kart-callout"
        ref={calloutRef}
        data-show="0"
        data-tone="gold"
        aria-live="polite"
      />
      <div
        className="kart-threat-banner"
        ref={threatRef}
        data-mode="off"
        aria-live="assertive"
      />
    </div>
  );
}
