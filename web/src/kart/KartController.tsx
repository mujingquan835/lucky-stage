import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent,
} from "react";
import {
  ITEM_META,
  KART_ARCHETYPES,
  KART_COLORS,
  NEUTRAL,
  getMapConfig,
  newRace,
  ranking,
  type KartArchetype,
  type KartInput,
  type Race,
} from "../../../shared/kart";
import { KartAudioEngine } from "./audio";
import type { CameraMode, HudFrameStats } from "./CourseView";
import { useRoom } from "./socket";
import { racingHint } from "./navigation";
import "./kart.css";

const CourseView = lazy(() => import("./CourseView"));

type ControlMode = "tilt" | "buttons";

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore on unsupported iOS browsers
  }
}

export default function KartController({ code }: { code: string }) {
  const storageKey = "tideline-driver-" + code;
  const [roomInfo, setRoomInfo] = useState<{
    activityName: string;
    requireRoster: boolean;
    giftName: string;
    winnerCount: number;
    driverCount: number;
    limit: number;
  } | null>(null);
  const [session, setSession] = useState<{
    code: string;
    name?: string;
    identifier?: string;
    archetype?: KartArchetype;
    secret?: string;
  } | null>(() => {
    const secret = sessionStorage.getItem(storageKey);
    return secret ? { code, secret } : null;
  });
  const [archetype, setArchetype] = useState<KartArchetype>("balanced");
  const [race, setRace] = useState<Race>();
  const model = useRef(newRace());
  const following = useRef("");
  const cameraModeRef = useRef<CameraMode>("chase");
  const [cameraMode, setCameraMode] = useState<CameraMode>("chase");
  const audioRef = useRef<KartAudioEngine | null>(null);
  const [muted, setMuted] = useState(false);

  // Mobile landscape & gravity tilt states
  const [isPortrait, setIsPortrait] = useState(
    () => window.innerHeight > window.innerWidth,
  );
  const [forceLandscape, setForceLandscape] = useState(true);
  const [controlMode, setControlMode] = useState<ControlMode>("buttons");
  const [tiltReady, setTiltReady] = useState(false);
  const [tiltHint, setTiltHint] = useState("");

  const [sceneError, setSceneError] = useState("");
  const [id, setId] = useState("");
  const [error, setError] = useState("");
  const [keys, setKeys] = useState<KartInput>(NEUTRAL);

  const pointers = useRef(
    new Map<number, "left" | "right" | "drift" | "boost">(),
  );
  const lastUiSync = useRef(0);
  const lastPhase = useRef<Race["phase"]>("lobby");
  const lastEventId = useRef(0);
  const lastItemSig = useRef("");
  const packetAtRef = useRef(performance.now());
  const localSteerRef = useRef(0);
  const tiltSteerRef = useRef(0);
  const tiltRawRef = useRef(0);
  const tiltZeroRef = useRef(0);
  const lastSentSteerRef = useRef(0);
  const lastSentAtRef = useRef(0);

  // Direct 60fps DOM refs (zero React re-renders for speed / nitro / tilt indicator!)
  const speedTextRef = useRef<HTMLElement>(null);
  const nitroFillRef = useRef<HTMLSpanElement>(null);
  const boostRingRef = useRef<HTMLSpanElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  const tiltDotRef = useRef<HTMLSpanElement>(null);
  const kickBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const engine = new KartAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!/^([0-9A-F]{10})$/.test(code)) return;
    fetch(`/api/kart/rooms/${encodeURIComponent(code)}/info`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setRoomInfo(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [code]);

  // Track viewport portrait vs landscape dynamically
  useEffect(() => {
    const onResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
    };
  }, []);

  const room = useRoom(session, (message) => {
    if (message.type === "joined") {
      following.current = message.id;
      setId(message.id);
      if (message.secret) sessionStorage.setItem(storageKey, message.secret);
    }
    if (message.type === "state") {
      model.current = message.race;
      const now = performance.now();
      packetAtRef.current = now;
      const me = message.race.drivers.find((d) => d.id === following.current);
      const itemSig = me
        ? `${me.items.join(",")}|${me.stunTimer > 0 ? 1 : 0}|${me.waterTimer > 0 ? 1 : 0}|${me.shieldTimer > 0 ? 1 : 0}|${me.attackCooldown > 0 ? 1 : 0}`
        : "";
      const topEv = message.race.events[0]?.id ?? 0;
      if (
        message.race.phase !== lastPhase.current ||
        itemSig !== lastItemSig.current ||
        topEv !== lastEventId.current ||
        now - lastUiSync.current > 130
      ) {
        lastUiSync.current = now;
        lastPhase.current = message.race.phase;
        lastItemSig.current = itemSig;
        lastEventId.current = topEv;
        setRace({
          ...message.race,
          drivers: message.race.drivers.map((d) => ({
            ...d,
            items: [...d.items],
          })),
          events: [...message.race.events],
        });
      }
    }
    if (message.type === "error") {
      setError(message.error);
      setSession(null);
      setRace(undefined);
      setId("");
      sessionStorage.removeItem(storageKey);
    }
  });

  const send = useRef(room.send);
  send.current = room.send;
  const driver = race?.drivers.find((entry) => entry.id === id);
  const mapCfg = getMapConfig(race?.mapId ?? "tideline");
  const place =
    driver && race
      ? ranking(race.drivers).findIndex((entry) => entry.id === id) + 1
      : 0;
  const open =
    race?.phase === "running" && driver?.finish === null && room.connected;
  const canDriveInput =
    (race?.phase === "running" || race?.phase === "countdown") &&
    driver?.finish === null &&
    room.connected;
  const usable = /^([0-9A-F]{10})$/.test(code);
  const rotatedLandscape = Boolean(driver) && isPortrait && forceLandscape;

  const computeFlags = useCallback(() => {
    const current = [...pointers.current.values()];
    const btnSteer =
      Number(current.includes("right")) - Number(current.includes("left"));
    const steer =
      btnSteer !== 0
        ? btnSteer
        : controlMode === "tilt" && tiltReady
          ? tiltSteerRef.current
          : 0;
    return {
      steer: Math.round(Math.max(-1, Math.min(1, steer)) * 100) / 100,
      boost: current.includes("boost"),
      drift: current.includes("drift"),
    };
  }, [controlMode, tiltReady]);

  const sendInput = useCallback(
    (extra?: { attack?: -1 | 0 | 1 | 2; useItem?: boolean }) => {
      const base = computeFlags();
      localSteerRef.current = base.steer;
      lastSentSteerRef.current = base.steer;
      lastSentAtRef.current = performance.now();
      setKeys(base);
      send.current({ type: "input", ...base, ...extra });
    },
    [computeFlags],
  );

  // Reset controls cleanly when race opens/closes or app backgrounds
  useEffect(() => {
    const reset = () => {
      pointers.current.clear();
      tiltSteerRef.current = 0;
      localSteerRef.current = 0;
      setKeys(NEUTRAL);
      send.current({ type: "input", ...NEUTRAL });
    };
    reset();
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    return () => {
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", reset);
    };
  }, [canDriveInput, controlMode]);

  // Request iOS 13+ / Android Gravity Tilt Sensor Permission
  const requestTiltPermission = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      !("DeviceOrientationEvent" in window)
    ) {
      setControlMode("buttons");
      setTiltReady(false);
      setTiltHint("当前设备不支持重力感应，已切换按键转向");
      return false;
    }
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof DOE.requestPermission === "function") {
      try {
        const result = await DOE.requestPermission();
        if (result !== "granted") {
          setControlMode("buttons");
          setTiltReady(false);
          setTiltHint("未授权重力感应，已切换为按键转向");
          return false;
        }
      } catch {
        setControlMode("buttons");
        setTiltReady(false);
        setTiltHint("需点击「重力感应」按钮授权，当前使用按键转向");
        return false;
      }
    }
    setTiltReady(true);
    setControlMode("tilt");
    setTiltHint("");
    return true;
  }, []);

  // DeviceOrientation listener for smooth analog Gravity-Tilt Steering!
  useEffect(() => {
    if (controlMode !== "tilt" || !id) return;
    let receivedEvent = false;
    const fallbackTimer = setTimeout(() => {
      if (!receivedEvent) {
        // Desktop or browser without gyro sensor -> smoothly switch to buttons
        setTiltReady(false);
        setControlMode("buttons");
      }
    }, 2200);

    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null && event.gamma === null) return;
      if (!receivedEvent) {
        receivedEvent = true;
        clearTimeout(fallbackTimer);
        setTiltReady(true);
      }
      const screenAngle =
        screen.orientation?.angle ??
        (window as unknown as { orientation?: number }).orientation ??
        0;

      // Orientation-aware roll axis:
      // - Native landscape-left (90°) OR CSS forced-landscape (phone held earpiece-left): beta > 0 = tilt right!
      // - Native landscape-right (-90° / 270°): -beta > 0 = tilt right!
      // - Portrait (0° without forced landscape): gamma > 0 = tilt right!
      let rawDeg = 0;
      if (rotatedLandscape || screenAngle === 90) {
        rawDeg = event.beta ?? 0;
      } else if (screenAngle === 270 || screenAngle === -90) {
        rawDeg = -(event.beta ?? 0);
      } else {
        rawDeg = event.gamma ?? 0;
      }
      tiltRawRef.current = rawDeg;

      const delta = rawDeg - tiltZeroRef.current;
      const deadzone = 3.5;
      const maxAngle = 24;
      let steer = 0;
      if (Math.abs(delta) > deadzone) {
        const sign = delta > 0 ? 1 : -1;
        const norm = Math.min(
          1,
          (Math.abs(delta) - deadzone) / (maxAngle - deadzone),
        );
        // Smooth nonlinear racing curve: gentle near center, decisive at full tilt
        steer = sign * (0.45 * norm + 0.55 * norm * norm);
      }
      const rounded = Math.round(steer * 100) / 100;
      tiltSteerRef.current = rounded;
      localSteerRef.current = rounded;

      // Update live tilt horizon indicator dot at 60fps (zero React re-render!)
      if (tiltDotRef.current) {
        tiltDotRef.current.style.transform = `translate3d(${Math.round(rounded * 42)}px,0,0)`;
      }

      if (!open) return;
      const now = performance.now();
      if (
        now - lastSentAtRef.current >= 48 &&
        Math.abs(rounded - lastSentSteerRef.current) >= 0.035
      ) {
        const base = computeFlags();
        lastSentSteerRef.current = base.steer;
        lastSentAtRef.current = now;
        send.current({ type: "input", ...base });
      }
    };

    window.addEventListener("deviceorientation", onOrientation);
    return () => {
      clearTimeout(fallbackTimer);
      window.removeEventListener("deviceorientation", onOrientation);
    };
  }, [controlMode, id, open, rotatedLandscape, computeFlags]);

  const handleHudFrame = useCallback((stats: HudFrameStats) => {
    if (speedTextRef.current) {
      speedTextRef.current.textContent = String(stats.speedKmh);
    }
    if (nitroFillRef.current) {
      nitroFillRef.current.style.width = `${stats.energyPct}%`;
    }
    if (boostRingRef.current) {
      boostRingRef.current.style.height = `${stats.energyPct}%`;
    }
    if (fpsRef.current) {
      fpsRef.current.textContent = `${stats.dpr.toFixed(1).replace(/\.0$/, "")}x · ${stats.fps} FPS`;
    }
    if (kickBtnRef.current) {
      kickBtnRef.current.dataset.lock = stats.meleeReady ? "1" : "0";
    }
  }, []);

  function calibrateTilt() {
    tiltZeroRef.current = tiltRawRef.current;
    tiltSteerRef.current = 0;
    vibrate(20);
    setTiltHint("已校准水平零点 ✓");
    setTimeout(() => setTiltHint(""), 1600);
  }

  async function toggleControlMode() {
    audioRef.current?.unlock();
    vibrate(15);
    if (controlMode === "buttons") {
      await requestTiltPermission();
    } else {
      setControlMode("buttons");
      tiltSteerRef.current = 0;
      sendInput();
    }
  }

  function toggleCamera() {
    audioRef.current?.unlock();
    const next: CameraMode =
      cameraModeRef.current === "chase" ? "god-follow" : "chase";
    cameraModeRef.current = next;
    setCameraMode(next);
  }

  function toggleMute() {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }

  function toggleLandscape() {
    audioRef.current?.unlock();
    setForceLandscape((prev) => {
      const next = !prev;
      if (next) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
        const ori = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        void ori?.lock?.("landscape").catch(() => {});
      }
      return next;
    });
  }

  function press(
    key: "left" | "right" | "drift" | "boost",
    event: PointerEvent<HTMLButtonElement>,
  ) {
    event.preventDefault();
    audioRef.current?.unlock();
    if (key === "boost") vibrate(28);
    else if (key === "drift") vibrate(12);
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, key);
    sendInput();
  }

  function slide(event: PointerEvent<HTMLButtonElement>) {
    const key = pointers.current.get(event.pointerId);
    if (key !== "left" && key !== "right") return;
    const bounds = event.currentTarget.parentElement!.getBoundingClientRect();
    const offset = rotatedLandscape
      ? event.clientY - bounds.top - bounds.height / 2
      : event.clientX - bounds.left - bounds.width / 2;
    const next = offset < 0 ? "left" : "right";
    if (next !== key && Math.abs(offset) > 5) {
      pointers.current.set(event.pointerId, next);
      sendInput();
    }
  }

  function release(event: PointerEvent<HTMLButtonElement>) {
    if (pointers.current.delete(event.pointerId)) sendInput();
  }

  function triggerKick(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    audioRef.current?.unlock();
    if (!open) return;
    vibrate([25, 30, 35]);
    sendInput({ attack: 2 });
  }

  function triggerItem(event: PointerEvent<HTMLButtonElement>) {
    event.preventDefault();
    audioRef.current?.unlock();
    if (!open) return;
    vibrate(25);
    sendInput({ useItem: true });
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    audioRef.current?.unlock();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const identifier = String(formData.get("identifier") ?? "").trim();
    if (!name) return;
    setError("");
    // Request gyro permission directly inside the tap gesture (required for iOS Safari!)
    if (controlMode === "tilt") {
      await requestTiltPermission();
    }
    // Attempt native fullscreen + landscape lock on supported Android browsers
    void document.documentElement.requestFullscreen?.().catch(() => {});
    const ori = screen.orientation as unknown as {
      lock?: (mode: string) => Promise<void>;
    };
    void ori?.lock?.("landscape").catch(() => {});
    setSession({
      code,
      name,
      archetype,
      ...(identifier ? { identifier } : {}),
    });
  }

  const primaryItem = driver?.items?.[0] ? ITEM_META[driver.items[0]] : null;
  const secondaryItem = driver?.items?.[1] ? ITEM_META[driver.items[1]] : null;

  // Lobby / Join Form Screen (clean portrait card before entering full-screen landscape cockpit)
  if (!driver) {
    return (
      <main className="kart-shell kart-phone kart-arcade-phone">
        <header className="kart-top">
          <div className="kart-wordmark">
            <i /> {roomInfo?.activityName || "电玩盛典 · 极速卡丁车"}
          </div>
          <span className="kart-connection">
            {room.connected ? "已连接" : "手机参赛"}
          </span>
        </header>
        <section className="kart-phone-card">
          <div className="kart-phone-stripe" />
          <h1>
            {roomInfo?.requireRoster ? "员工核验 · 扫码飙车" : "扫码加入赛场"}
          </h1>
          {roomInfo?.giftName && (
            <p className="kart-phone-prize">
              🏆 本局奖励：<b>{roomInfo.giftName}</b>（前 {roomInfo.winnerCount}{" "}
              名）
            </p>
          )}
          <p className="kart-phone-sub">
            进入后将自动切换为 <b>横屏全屏赛车视野</b>，支持 <b>重力感应甩尾</b>
            、<b>漂移氮气</b> 与 <b>道具踢打</b>！
          </p>
          {usable ? (
            <form onSubmit={join}>
              <label htmlFor="kart-name">
                {roomInfo?.requireRoster
                  ? "员工姓名（需与活动名单一致）"
                  : "车手昵称"}
              </label>
              <input
                id="kart-name"
                name="name"
                placeholder={
                  roomInfo?.requireRoster
                    ? "输入你的真实姓名"
                    : "输入你的酷炫车手名"
                }
                maxLength={roomInfo?.requireRoster ? 16 : 12}
                required
              />
              {roomInfo?.requireRoster && (
                <>
                  <label htmlFor="kart-identifier">
                    工号 / 手机号（选填，同名时填完整号或后4位核验）
                  </label>
                  <input
                    id="kart-identifier"
                    name="identifier"
                    placeholder="如：工号或手机尾号 4 位"
                    maxLength={40}
                  />
                </>
              )}
              <div className="kart-join-ctrl-pick">
                <button
                  type="button"
                  className={controlMode === "tilt" ? "is-active" : ""}
                  onClick={() => setControlMode("tilt")}
                >
                  📱 重力感应转向（推荐）
                </button>
                <button
                  type="button"
                  className={controlMode === "buttons" ? "is-active" : ""}
                  onClick={() => setControlMode("buttons")}
                >
                  🎮 经典按键转向
                </button>
              </div>
              <div
                className="kart-arch-picker kart-arch-picker-phone"
                role="group"
                aria-label="选择赛车流派"
              >
                {(Object.keys(KART_ARCHETYPES) as KartArchetype[]).map(
                  (key) => {
                    const arch = KART_ARCHETYPES[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={archetype === key ? "is-active" : ""}
                        onClick={() => setArchetype(key)}
                      >
                        <span>{arch.icon}</span>
                        <b>{arch.short}</b>
                      </button>
                    );
                  },
                )}
              </div>
              <button className="kart-primary" disabled={!!session}>
                {session ? "正在进入赛道…" : "进入横屏赛场 ↗"}
              </button>
            </form>
          ) : (
            <p>请扫描大屏上的游戏二维码。</p>
          )}
          {error && (
            <p className="kart-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </main>
    );
  }

  // Full-Bleed Mobile Landscape Racing Cockpit (KartRider Rush+ / Asphalt 9 Style!)
  return (
    <main
      className={`kart-cockpit ${rotatedLandscape ? "is-rotated-landscape" : ""}`}
      style={
        {
          "--driver-color":
            "#" +
            KART_COLORS[driver.slot % KART_COLORS.length]
              .toString(16)
              .padStart(6, "0"),
        } as CSSProperties
      }
    >
      {/* Full-Screen 3D Track Canvas */}
      <div className="kart-cockpit-stage">
        <Suspense
          fallback={<p className="kart-phone-overlay">正在加载高清赛道…</p>}
        >
          <CourseView
            model={model}
            following={following}
            cameraMode={cameraModeRef}
            packetAt={packetAtRef}
            localSteer={localSteerRef}
            mapId={race?.mapId ?? "tideline"}
            onHudFrame={handleHudFrame}
            audio={audioRef}
            mobile
            extrapolate
            onError={setSceneError}
          />
        </Suspense>
        {sceneError && <p className="kart-scene-error">{sceneError}</p>}
      </div>

      {/* Top Floating Racing Telemetry Bar */}
      <header className="kart-cockpit-top">
        <div className="kart-cockpit-rank">
          <span className="kart-cockpit-num">
            {String(driver.slot + 1).padStart(2, "0")}
          </span>
          <div>
            <strong>
              {driver.name}{" "}
              {race?.phase === "running" && <em>第 {place} 名</em>}
            </strong>
            <small>
              {!room.connected
                ? "正在重连…"
                : race?.phase === "lobby"
                  ? `${mapCfg.name} · 等待主持人发车`
                  : race?.phase === "countdown"
                    ? `倒计时 ${Math.max(1, Math.ceil(race.clock))}`
                    : race?.phase === "results"
                      ? `完赛 · 最终第 ${place} 名`
                      : driver.finish !== null
                        ? "已冲线！"
                        : `${mapCfg.name} · 第 ${Math.min(mapCfg.laps, Math.max(1, Math.floor(driver.distance / mapCfg.length) + 1))}/${mapCfg.laps} 圈`}
            </small>
          </div>
        </div>

        {/* Center Tilt Horizon Bar & Live Combat Feed */}
        <div className="kart-cockpit-center">
          {controlMode === "tilt" && tiltReady && (
            <div className="kart-tilt-meter" aria-label="重力感应方向指示">
              <span>◀</span>
              <div className="kart-tilt-track">
                <i className="kart-tilt-zero" />
                <span className="kart-tilt-dot" ref={tiltDotRef} />
              </div>
              <span>▶</span>
            </div>
          )}
          {tiltHint && <div className="kart-tilt-toast">{tiltHint}</div>}
          {race?.phase === "lobby" && (
            <div className="gp-guide">
              自动油门 ·{" "}
              {controlMode === "buttons" ? "左右滑键转向" : "倾斜手机转向"} ·
              松漂移小喷
            </div>
          )}
          {open && (
            <div className="gp-guide">
              {driver.drifting && driver.driftTier > 0
                ? ["", "松手小喷", "松手强喷", "松手满喷"][driver.driftTier]
                : racingHint(
                    mapCfg.id,
                    driver.distance,
                    driver.speed,
                    driver.lane,
                  ) ||
                  (driver.energy >= 0.98 ? "直道加速 · 氮气就绪" : "保持走线")}
            </div>
          )}
        </div>

        {/* Right Quick Controls */}
        <div className="kart-cockpit-tools">
          <button
            type="button"
            className={controlMode === "tilt" ? "is-on" : ""}
            onClick={toggleControlMode}
          >
            {controlMode === "tilt" ? "📱重力" : "🎮按键"}
          </button>
          {controlMode === "tilt" && tiltReady && (
            <button type="button" onClick={calibrateTilt}>
              🎯校准
            </button>
          )}
          <button type="button" onClick={toggleCamera}>
            {cameraMode === "chase" ? "上帝视角" : "追尾视角"}
          </button>
          {isPortrait && (
            <button type="button" onClick={toggleLandscape}>
              {forceLandscape ? "竖屏" : "横屏"}
            </button>
          )}
          <button type="button" onClick={toggleMute} aria-label="音效">
            {muted ? "🔇" : "🔊"}
          </button>
          <span className="kart-cockpit-fps" ref={fpsRef}>
            60 FPS
          </span>
        </div>
      </header>

      {/* Center Countdown / GO / Finish Banner */}
      {race?.phase === "countdown" && (
        <div className="kart-count">
          <b>{Math.max(1, Math.ceil(race.clock))}</b>
          <span>
            倒计时最后按住 N2O 触发完美起步！·{" "}
            {controlMode === "tilt" ? "左右倾斜转向" : "按键转向"}
          </span>
        </div>
      )}
      {race?.phase === "running" && race.clock < 0.9 && (
        <div className="kart-count kart-go">
          <b>GO!</b>
        </div>
      )}
      {race?.phase === "results" && (
        <div className="kart-count kart-finish">
          <b>第 {place} 名</b>
          <span>等待主持人开启下一局</span>
        </div>
      )}

      {/* Bottom-Center Sleek Digital Speedometer & Nitro Gauge */}
      {race?.phase === "running" && (
        <div
          className={`kart-cockpit-speed ${driver.stunTimer > 0 || driver.waterTimer > 0 ? "is-stun" : driver.boosting ? "is-nitro" : ""}`}
        >
          <div className="kart-cockpit-speed-num">
            <b ref={speedTextRef}>{Math.round(driver.speed * 4.25)}</b>
            <small>km/h</small>
            {driver.waterTimer > 0 ? (
              <em className="kart-badge kart-badge-water">狂点挣脱!</em>
            ) : driver.stunTimer > 0 ? (
              <em className="kart-badge kart-badge-stun">被击停顿</em>
            ) : driver.shieldTimer > 0 ? (
              <em className="kart-badge kart-badge-shield">护盾中</em>
            ) : driver.cwwTimer > 0 ? (
              <em className="kart-badge kart-badge-cww">CWW 叠喷</em>
            ) : driver.boosting ? (
              <em className="kart-badge kart-badge-n2o">N2O</em>
            ) : driver.slipstreaming ? (
              <em className="kart-badge kart-badge-slip">尾流加速</em>
            ) : null}
          </div>
          <div className="kart-cockpit-nitro-bar">
            <span
              ref={nitroFillRef}
              style={{ width: `${driver.energy * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Bottom-Left Ergonomic Thumb Zone */}
      <div className="kart-thumb-left">
        {controlMode === "tilt" && tiltReady ? (
          <div className="kart-thumb-cluster">
            <button
              type="button"
              className="kart-pad-drift-big"
              aria-label="漂移集气"
              aria-pressed={Boolean(keys.drift)}
              disabled={!canDriveInput}
              onPointerDown={(e) => press("drift", e)}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
            >
              <strong>漂移</strong>
              {driver.drifting && (
                <span className="gp-charge">
                  {[1, 2, 3].map((n) => (
                    <i key={n} data-lit={driver.driftTier >= n} />
                  ))}
                </span>
              )}
              <small>甩尾 / 空中炫技</small>
            </button>
            <button
              ref={kickBtnRef}
              type="button"
              className="kart-pad-kick"
              aria-label="暴力踢打"
              disabled={!open || driver.attackCooldown > 0}
              onPointerDown={triggerKick}
            >
              <span>🦶</span>
              <small>踢打</small>
            </button>
          </div>
        ) : (
          <div className="kart-thumb-arrows">
            <button
              type="button"
              className="kart-pad-arrow"
              onPointerMove={slide}
              aria-label="左转"
              aria-pressed={keys.steer < -0.2}
              disabled={!open}
              onPointerDown={(e) => press("left", e)}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
            >
              ◀
            </button>
            <button
              type="button"
              className="kart-pad-arrow"
              onPointerMove={slide}
              aria-label="右转"
              aria-pressed={keys.steer > 0.2}
              disabled={!open}
              onPointerDown={(e) => press("right", e)}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
            >
              ▶
            </button>
          </div>
        )}
      </div>

      {/* Bottom-Right Ergonomic Thumb Zone (KartRider Rush+ / QQ Speed Cluster!) */}
      <div className="kart-thumb-right">
        <div className="kart-thumb-subrow">
          {controlMode === "buttons" && (
            <button
              ref={kickBtnRef}
              type="button"
              className="kart-pad-kick"
              aria-label="暴力踢打"
              disabled={!open || driver.attackCooldown > 0}
              onPointerDown={triggerKick}
            >
              <span>🦶</span>
              <small>踢打</small>
            </button>
          )}
          <button
            type="button"
            className={`kart-pad-item ${primaryItem ? "has-item" : ""}`}
            style={
              primaryItem
                ? ({ "--item-color": primaryItem.color } as CSSProperties)
                : undefined
            }
            disabled={!open || !primaryItem}
            onPointerDown={triggerItem}
          >
            {primaryItem ? (
              <>
                <span className="kart-pad-item-ico">{primaryItem.icon}</span>
                <small>{primaryItem.name}</small>
                {secondaryItem && (
                  <i className="kart-pad-item-next">{secondaryItem.icon}</i>
                )}
              </>
            ) : (
              <small className="kart-pad-empty">无道具</small>
            )}
          </button>
        </div>
        <div className="kart-thumb-mainrow">
          {controlMode === "buttons" && (
            <button
              type="button"
              className="kart-pad-drift-sm"
              aria-label="漂移集气"
              aria-pressed={Boolean(keys.drift)}
              disabled={!canDriveInput}
              onPointerDown={(e) => press("drift", e)}
              onPointerUp={release}
              onPointerCancel={release}
              onLostPointerCapture={release}
            >
              <strong>漂移</strong>
              {driver.drifting && (
                <span className="gp-charge">
                  {[1, 2, 3].map((n) => (
                    <i key={n} data-lit={driver.driftTier >= n} />
                  ))}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            className={`kart-pad-nitro ${driver.energy >= 0.98 ? "is-ready" : ""}`}
            aria-label="氮气加速"
            aria-pressed={keys.boost}
            disabled={!canDriveInput}
            onPointerDown={(e) => press("boost", e)}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          >
            <span
              className="kart-pad-nitro-fill"
              ref={boostRingRef}
              style={{ height: `${driver.energy * 100}%` }}
            />
            <strong>N2O</strong>
            <small>氮气加速</small>
          </button>
        </div>
      </div>
    </main>
  );
}
