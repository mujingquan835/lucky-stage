import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import {
  ITEM_META,
  KART_ARCHETYPES,
  KART_COLORS,
  KART_LIMIT,
  NEUTRAL,
  RACE_SECONDS,
  TRACK_MAPS,
  advanceRace,
  computePartyAwards,
  getMapConfig,
  newDriver,
  newRace,
  ranking,
  startRace,
  type KartArchetype,
  type KartInput,
  type MapId,
  type Race,
} from "../../../shared/kart";
import { api } from "../api";
import { KartAudioEngine } from "./audio";
import CourseView, { type CameraMode, type HudFrameStats } from "./CourseView";
import { useRoom } from "./socket";
import "./kart.css";
import CourseMap from "./CourseMap";
import { RaceDirector } from "./director";
import type { StageKartCamera } from "../../../shared/stage";

type Host = { code: string; hostSecret: string };

const number = (slot: number) => String(slot + 1).padStart(2, "0");
const hue = (slot: number) =>
  "#" + KART_COLORS[slot % KART_COLORS.length].toString(16).padStart(6, "0");

const CAMERA_MODES: { id: Exclude<StageKartCamera, "auto">; label: string }[] =
  [
    { id: "chase", label: "追尾视角" },
    { id: "god-follow", label: "上帝跟随" },
    { id: "god-overview", label: "上帝全景" },
  ];

export default function KartStage() {
  const [selectedMap, setSelectedMap] = useState<MapId>("tideline");
  const [selectedArch, setSelectedArch] = useState<KartArchetype>("balanced");
  const [itemsEnabled, setItemsEnabled] = useState(true);
  const [race, setRace] = useState(() => newRace("tideline", true));
  const model = useRef(newRace("tideline", true));
  const following = useRef("");
  const cameraModeRef = useRef<CameraMode>("chase");
  const [cameraMode, setCameraModeState] = useState<StageKartCamera>("chase");
  const director = useRef(new RaceDirector());
  const selection = useRef<StageKartCamera>("chase");
  const audioRef = useRef<KartAudioEngine | null>(null);
  const [muted, setMuted] = useState(false);

  const input = useRef<KartInput>({ ...NEUTRAL });
  const pendingAttack = useRef<-1 | 0 | 1 | 2>(0);
  const pendingUseItem = useRef(false);
  const pressed = useRef(new Set<string>());
  const hudSyncAccum = useRef(0);
  const lastPhaseRef = useRef<Race["phase"]>("lobby");
  const lastEventIdRef = useRef(0);
  const lastItemSigRef = useRef("");
  const packetAtRef = useRef(performance.now());
  const practiceInputsRef = useRef(new Map<string, KartInput>());
  const speedTextRef = useRef<HTMLElement>(null);
  const nitroBarRef = useRef<HTMLSpanElement>(null);
  const fpsBadgeRef = useRef<HTMLSpanElement>(null);

  const [host, setHost] = useState<Host | null>(null);
  const [view, setView] = useState<"home" | "practice" | "room">("home");
  const [error, setError] = useState("");
  const [sceneError, setSceneError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [full, setFull] = useState(false);
  const [adminUser, setAdminUser] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [autoCreateAfterLogin, setAutoCreateAfterLogin] = useState(false);
  const roomSession = useRef<{ code: string; secret: string } | null>(null);

  useEffect(() => {
    api<{ username: string }>("/auth/me")
      .then((res) => setAdminUser(res.username))
      .catch(() => setAdminUser(null));
  }, []);

  useEffect(() => {
    const engine = new KartAudioEngine();
    audioRef.current = engine;
    return () => {
      engine.dispose();
      audioRef.current = null;
    };
  }, []);

  const setCamera = useCallback((next: StageKartCamera) => {
    audioRef.current?.unlock();
    selection.current = next;
    const shot = director.current.update(model.current, next);
    cameraModeRef.current = shot.mode;
    if (following.current !== "local")
      following.current = next === "auto" ? shot.id : "";
    setCameraModeState(next);
  }, []);

  const cycleCamera = useCallback(() => {
    const idx = CAMERA_MODES.findIndex((m) => m.id === cameraModeRef.current);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length].id;
    setCamera(next);
  }, [setCamera]);

  const toggleMute = useCallback(() => {
    audioRef.current?.unlock();
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const publish = useCallback((next: Race) => {
    model.current = next;
    lastPhaseRef.current = next.phase;
    setRace({ ...next, drivers: next.drivers.map((d) => ({ ...d })) });
  }, []);

  const room = useRoom(host ? roomSession.current : null, (event) => {
    if (event.type === "state") {
      model.current = event.race;
      const shot = director.current.update(event.race, selection.current);
      if (selection.current === "auto") {
        following.current = shot.id;
        cameraModeRef.current = shot.mode;
      }
      const now = performance.now();
      packetAtRef.current = now;
      const topEventId = event.race.events[0]?.id ?? 0;
      if (
        event.race.phase !== lastPhaseRef.current ||
        topEventId !== lastEventIdRef.current ||
        now - hudSyncAccum.current > 240
      ) {
        hudSyncAccum.current = now;
        lastPhaseRef.current = event.race.phase;
        lastEventIdRef.current = topEventId;
        setSelectedMap(event.race.mapId);
        setItemsEnabled(event.race.itemsEnabled);
        setRace({
          ...event.race,
          drivers: event.race.drivers.map((d) => ({ ...d })),
        });
      }
    }
    if (event.type === "error") setError(event.error);
  });

  const handleHudFrame = useCallback((stats: HudFrameStats) => {
    if (speedTextRef.current) {
      speedTextRef.current.textContent = String(stats.speedKmh);
    }
    if (nitroBarRef.current) {
      nitroBarRef.current.style.width = `${stats.energyPct}%`;
    }
    if (fpsBadgeRef.current) {
      fpsBadgeRef.current.textContent = `${stats.fps} FPS`;
    }
  }, []);

  const activeMapId: MapId = view === "home" ? selectedMap : race.mapId;
  const activeMapCfg = getMapConfig(activeMapId);
  const practice = view === "practice";
  const ranked = ranking(race.drivers);
  const featured = practice
    ? ranked.find((driver) => driver.id === "local")
    : (ranked.find((d) => d.id === following.current) ?? ranked[0]);
  const lap = Math.min(
    activeMapCfg.laps,
    Math.max(
      1,
      Math.floor((featured?.distance ?? 0) / activeMapCfg.length) + 1,
    ),
  );
  const live = race.phase !== "lobby";
  const joinLink = host
    ? new URL("/kart/join/" + host.code, location.href).href
    : "";

  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // Global shortcuts: C / V camera cycle, M mute
  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      )
        return;
      if (event.code === "KeyC" || event.code === "KeyV") {
        event.preventDefault();
        cycleCamera();
      } else if (event.code === "KeyM") {
        event.preventDefault();
        toggleMute();
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [cycleCamera, toggleMute]);

  // Practice keyboard bindings: Steer, Drift, Nitro, Road-Rash Kick/Punch (Q/E/F), Item (X/Enter)
  useEffect(() => {
    if (!practice) return;
    const allowed = [
      "ArrowLeft",
      "ArrowRight",
      "KeyA",
      "KeyD",
      "ShiftLeft",
      "ShiftRight",
      "Space",
      "ControlLeft",
      "ControlRight",
      "KeyQ",
      "KeyE",
      "KeyF",
      "KeyX",
      "Enter",
    ];
    const update = (event: KeyboardEvent, down: boolean) => {
      if (
        !allowed.includes(event.code) ||
        (event.code === "Space" && event.target instanceof HTMLButtonElement)
      )
        return;
      event.preventDefault();
      if (down) {
        audioRef.current?.unlock();
        if (!event.repeat) {
          if (event.code === "KeyQ") pendingAttack.current = -1;
          else if (event.code === "KeyE") pendingAttack.current = 1;
          else if (event.code === "KeyF") pendingAttack.current = 2;
          else if (event.code === "KeyX" || event.code === "Enter") {
            pendingUseItem.current = true;
          }
        }
        pressed.current.add(event.code);
      } else {
        pressed.current.delete(event.code);
      }
      const has = (...keys: string[]) =>
        keys.some((key) => pressed.current.has(key));
      input.current = {
        steer: (Number(has("ArrowRight", "KeyD")) -
          Number(has("ArrowLeft", "KeyA"))) as KartInput["steer"],
        boost: has("Space", "ControlLeft", "ControlRight"),
        drift: has("ShiftLeft", "ShiftRight"),
      };
    };
    const down = (event: KeyboardEvent) => update(event, true);
    const up = (event: KeyboardEvent) => update(event, false);
    const reset = () => {
      pressed.current.clear();
      pendingAttack.current = 0;
      pendingUseItem.current = false;
      input.current = { ...NEUTRAL };
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", reset);
      reset();
    };
  }, [practice]);

  const practiceStep = useCallback((dt: number) => {
    const current = model.current;
    if (current.phase !== "countdown" && current.phase !== "running") return;
    const prevPhase = current.phase;
    const stepInput: KartInput = {
      ...input.current,
      attack: pendingAttack.current,
      useItem: pendingUseItem.current,
    };
    pendingAttack.current = 0;
    pendingUseItem.current = false;

    const map = practiceInputsRef.current;
    map.set("local", stepInput);
    const subSteps = dt > 0.022 ? 2 : 1;
    const stepDt = dt / subSteps;
    for (let i = 0; i < subSteps; i++) {
      if (i === 1) map.set("local", input.current);
      advanceRace(current, map, stepDt);
    }

    hudSyncAccum.current += dt;
    const topEventId = current.events[0]?.id ?? 0;
    const localDriver = current.drivers[0];
    const itemSig = localDriver
      ? `${localDriver.items.join(",")}|${localDriver.boosting ? 1 : 0}|${localDriver.drifting ? 1 : 0}|${localDriver.stunTimer > 0 ? 1 : 0}|${localDriver.waterTimer > 0 ? 1 : 0}|${localDriver.shieldTimer > 0 ? 1 : 0}`
      : "";
    if (
      current.phase !== prevPhase ||
      topEventId !== lastEventIdRef.current ||
      itemSig !== lastItemSigRef.current ||
      hudSyncAccum.current >= 0.25
    ) {
      hudSyncAccum.current = 0;
      lastEventIdRef.current = topEventId;
      lastItemSigRef.current = itemSig;
      setRace({
        ...current,
        drivers: current.drivers.map((d) => ({ ...d, items: [...d.items] })),
        events: [...current.events],
      });
    }
  }, []);

  function chooseMap(mapId: MapId) {
    setSelectedMap(mapId);
    if (view === "room" && race.phase === "lobby") {
      room.send({ type: "config", mapId });
    } else if (view === "home") {
      publish(newRace(mapId, itemsEnabled));
    }
  }

  function chooseItemsMode(enabled: boolean) {
    setItemsEnabled(enabled);
    if (view === "room" && race.phase === "lobby") {
      room.send({ type: "config", itemsEnabled: enabled });
    } else if (view === "home") {
      publish(newRace(selectedMap, enabled));
    }
  }

  function startPractice() {
    audioRef.current?.unlock();
    document.activeElement instanceof HTMLElement &&
      document.activeElement.blur();
    setHost(null);
    setError("");
    setView("practice");
    following.current = "local";
    setCamera("chase");
    hudSyncAccum.current = 0;
    const next = newRace(selectedMap, itemsEnabled);
    const botSpecs: { name: string; arch: KartArchetype }[] = [
      { name: "皮蛋", arch: "balanced" },
      { name: "黑妞", arch: "drift" },
      { name: "宝宝", arch: "brawler" },
      { name: "葱头", arch: "drift" },
      { name: "小乖", arch: "brawler" },
    ];
    next.drivers = [
      newDriver("local", 0, "你", false, { archetype: selectedArch }),
      ...botSpecs.map((b, i) =>
        newDriver("bot-" + i, i + 1, b.name, true, { archetype: b.arch }),
      ),
    ];
    startRace(next);
    publish(next);
  }

  async function createRoom() {
    audioRef.current?.unlock();
    setError("");
    setBusy(true);
    try {
      const created = await api<Host>("/kart/rooms", "POST", {});
      roomSession.current = { code: created.code, secret: created.hostSecret };
      following.current = "";
      setCopied(false);
      publish(newRace(selectedMap, itemsEnabled));
      setHost(created);
      setView("room");
      setCamera("auto");
    } catch (reason) {
      if ((reason as { status?: number }).status === 401) {
        setAdminUser(null);
        setLoginError("");
        setAutoCreateAfterLogin(true);
        setShowLogin(true);
      } else {
        setError((reason as Error).message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function submitAdminLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    const fd = new FormData(event.currentTarget);
    const username = String(fd.get("username") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    try {
      const res = await api<{ username: string }>("/auth/login", "POST", {
        username,
        password,
      });
      setAdminUser(res.username);
      setShowLogin(false);
      setError("");
      if (autoCreateAfterLogin) {
        setAutoCreateAfterLogin(false);
        void createRoom();
      }
    } catch (reason) {
      setLoginError((reason as Error).message || "账号或密码错误");
    } finally {
      setLoginBusy(false);
    }
  }

  // Sync host selected map/mode right after room socket connects
  useEffect(() => {
    if (view === "room" && room.connected && race.phase === "lobby") {
      room.send({ type: "config", mapId: selectedMap, itemsEnabled });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, room.connected]);

  function home() {
    if (host) room.send({ type: "close" });
    setView("home");
    setHost(null);
    setError("");
    following.current = "";
    publish(newRace(selectedMap, itemsEnabled));
  }

  function fullscreen() {
    const action = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    void action.catch(() =>
      setError("当前浏览器无法全屏，可以使用浏览器菜单全屏。"),
    );
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(joinLink);
      setCopied(true);
    } catch {
      const field = document.getElementById(
        "kart-join-url",
      ) as HTMLInputElement | null;
      field?.focus();
      field?.select();
    }
  }

  const displaySpeed = Math.round((featured?.speed ?? 0) * 4.25);

  return (
    <main className="kart-shell kart-stage">
      <header className="kart-top">
        <a className="kart-wordmark" href="/kart">
          <i />
          <span>
            潮线卡丁车 <small>TIDELINE GP · COMBAT PRO</small>
          </span>
        </a>
        <nav>
          <a href="/">抽奖工作台</a>
          {adminUser ? (
            <span className="kart-admin-badge">已登录：{adminUser}</span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLoginError("");
                setAutoCreateAfterLogin(false);
                setShowLogin(true);
              }}
            >
              管理员登录
            </button>
          )}
          <button type="button" onClick={toggleMute} title="快捷键 M">
            {muted ? "🔇 音效关" : "🔊 音效开"}
          </button>
          <button type="button" onClick={fullscreen}>
            {full ? "退出全屏" : "全屏"}
          </button>
        </nav>
      </header>
      <div
        className={`kart-layout ${view !== "home" && live ? "kart-layout-racing" : ""}`}
      >
        <section className="kart-viewport">
          <CourseView
            model={model}
            following={following}
            cameraMode={cameraModeRef}
            packetAt={packetAtRef}
            mapId={activeMapId}
            onStep={practice ? practiceStep : undefined}
            onHudFrame={handleHudFrame}
            audio={audioRef}
            extrapolate={view === "room"}
            onError={setSceneError}
          />
          <span className="kart-fps-pill" ref={fpsBadgeRef} aria-hidden="true">
            60 FPS
          </span>
          {sceneError && <p className="kart-scene-error">{sceneError}</p>}

          <div className="kart-track-label">
            <span>{activeMapCfg.badge}</span>
            <div>
              <b>
                {activeMapCfg.name}{" "}
                <em className="kart-diff-tag">{activeMapCfg.difficulty}</em>
              </b>
              <small>
                {activeMapCfg.laps} 圈 ·{" "}
                {race.itemsEnabled ? "道具+暴力踢打" : "纯竞速模式"}
              </small>
            </div>
          </div>

          {/* Live Combat & Item Feed Toasts */}
          {live && race.events.length > 0 && (
            <div className="kart-feed" aria-live="polite">
              {race.events.slice(0, 3).map((ev) => (
                <div key={ev.id} className={`kart-feed-item is-${ev.kind}`}>
                  {ev.text}
                </div>
              ))}
            </div>
          )}

          {/* Classic KartRider 2-Slot Item Inventory HUD (Practice Mode) */}
          {practice && live && featured && race.itemsEnabled && (
            <div className="kart-item-slots" aria-label="道具栏">
              {[0, 1].map((slotIdx) => {
                const it = featured.items?.[slotIdx];
                const meta = it ? ITEM_META[it] : null;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    className={`kart-item-slot ${slotIdx === 0 ? "is-primary" : ""} ${meta ? "has-item" : ""}`}
                    style={
                      meta
                        ? ({ "--item-color": meta.color } as CSSProperties)
                        : undefined
                    }
                    onClick={() => {
                      if (slotIdx === 0 && meta) pendingUseItem.current = true;
                    }}
                    title={meta ? `${meta.name}：${meta.desc}` : "空道具槽"}
                  >
                    {meta ? (
                      <>
                        <span className="kart-item-icon">{meta.icon}</span>
                        <small>{meta.name}</small>
                      </>
                    ) : (
                      <span className="kart-item-empty">
                        {slotIdx === 0 ? "道具 [X]" : "备用槽"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="kart-camera-bar" role="group" aria-label="视角切换">
            {view === "room" && (
              <button
                className={cameraMode === "auto" ? "is-active" : ""}
                onClick={() => setCamera("auto")}
              >
                自动导播
              </button>
            )}
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                className={cameraMode === m.id ? "is-active" : ""}
                onClick={() => setCamera(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {featured && (
            <div className="kart-race-clock">
              <b>
                {String(
                  Math.max(
                    0,
                    Math.ceil(
                      RACE_SECONDS -
                        (race.phase === "running" || race.phase === "results"
                          ? race.clock
                          : 0),
                    ),
                  ),
                ).padStart(2, "0")}
              </b>
              <span>剩余秒数</span>
            </div>
          )}

          {race.phase === "countdown" && (
            <div className="kart-count">
              <b>{Math.max(1, Math.ceil(race.clock))}</b>
              <span>
                {practice
                  ? "快变绿时按住 Space 触发「完美起步」！"
                  : "准备发车"}
              </span>
            </div>
          )}
          {race.phase === "running" && race.clock < 0.9 && (
            <div className="kart-count kart-go">
              <b>GO!</b>
            </div>
          )}
          {race.phase === "results" && (
            <div className="kart-count kart-finish">
              <b>冲线！</b>
              <span>比赛结束</span>
            </div>
          )}

          {featured && live && (
            <div
              className={`kart-hud ${featured.stunTimer > 0 || featured.waterTimer > 0 ? "kart-hud-stun" : featured.boosting ? "kart-hud-nitro" : featured.drifting ? "kart-hud-drift" : ""}`}
            >
              <div className="kart-speed">
                <b ref={speedTextRef}>{displaySpeed}</b>
                <small>km/h</small>
              </div>
              <div className="kart-hud-data">
                <div className="kart-hud-row">
                  <span>
                    <b>{lap}</b> / {activeMapCfg.laps} 圈
                  </span>
                  {featured.waterTimer > 0 ? (
                    <em className="kart-badge kart-badge-water">水泡困住</em>
                  ) : featured.stunTimer > 0 ? (
                    <em className="kart-badge kart-badge-stun">被击停顿</em>
                  ) : featured.shieldTimer > 0 ? (
                    <em className="kart-badge kart-badge-shield">护盾中</em>
                  ) : featured.cwwTimer > 0 ? (
                    <em className="kart-badge kart-badge-cww">CWW 叠喷</em>
                  ) : featured.boosting ? (
                    <em className="kart-badge kart-badge-n2o">N2O 喷射</em>
                  ) : featured.slipstreaming ? (
                    <em className="kart-badge kart-badge-slip">尾流吸力</em>
                  ) : featured.drifting ? (
                    <em className="kart-badge kart-badge-drift">
                      {featured.driftTier >= 3
                        ? "紫火三段"
                        : featured.driftTier === 2
                          ? "蓝火二段"
                          : "漂移集气"}
                    </em>
                  ) : featured.miniBoost > 0 ? (
                    <em className="kart-badge kart-badge-mini">小喷加速</em>
                  ) : featured.energy >= 0.98 ? (
                    <em className="kart-badge kart-badge-ready">氮气已满</em>
                  ) : null}
                </div>
                <div className="kart-nitro">
                  <span
                    ref={nitroBarRef}
                    style={{ width: `${featured.energy * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        <aside className="kart-panel">
          {view === "home" ? (
            <div className="kart-intro">
              <div className="kart-accent" />
              <h1>
                潮线
                <br />
                卡丁车
              </h1>
              <p>3D 立体飞跃跳台 · 三段漂移 CWW · 尾流超车 · 撞墙 K.O.！</p>

              {/* Vehicle Archetype Picker */}
              <div
                className="kart-arch-picker"
                role="group"
                aria-label="选择赛车特性"
              >
                {(Object.keys(KART_ARCHETYPES) as KartArchetype[]).map(
                  (key) => {
                    const arch = KART_ARCHETYPES[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        className={selectedArch === key ? "is-active" : ""}
                        onClick={() => setSelectedArch(key)}
                        title={arch.desc}
                      >
                        <span>{arch.icon}</span>
                        <b>{arch.short}</b>
                      </button>
                    );
                  },
                )}
              </div>

              {/* Map Picker */}
              <div
                className="kart-map-picker"
                role="group"
                aria-label="选择地图"
              >
                {TRACK_MAPS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`kart-map-card ${selectedMap === m.id ? "is-selected" : ""}`}
                    onClick={() => chooseMap(m.id)}
                  >
                    <span>{m.badge}</span>
                    <div>
                      <b>
                        {m.name}{" "}
                        <em className="kart-diff-tag">{m.difficulty}</em>
                      </b>
                      <small>{m.subtitle}</small>
                    </div>
                  </button>
                ))}
              </div>

              {/* Mode Toggle */}
              <div className="kart-mode-toggle">
                <button
                  type="button"
                  className={itemsEnabled ? "is-active" : ""}
                  onClick={() => chooseItemsMode(true)}
                >
                  🎁 道具大乱斗
                </button>
                <button
                  type="button"
                  className={!itemsEnabled ? "is-active" : ""}
                  onClick={() => chooseItemsMode(false)}
                >
                  🏁 经典竞速
                </button>
              </div>

              <div className="kart-actions">
                <button
                  type="button"
                  className="kart-primary"
                  onClick={startPractice}
                >
                  单人试玩 <span>↗</span>
                </button>
                <button
                  type="button"
                  className="kart-secondary"
                  onClick={createRoom}
                  disabled={busy}
                >
                  {busy ? "正在创建…" : "开多人房"} <span>最多 10 人</span>
                </button>
              </div>
              <div className="kart-keys">
                <kbd>←</kbd>
                <kbd>→</kbd> 转向 <kbd>Shift</kbd> 漂移 <kbd>Space</kbd> 氮气
                <br />
                <kbd>Q</kbd>
                <kbd>E</kbd>
                <kbd>F</kbd> 飞踢挥拳 <kbd>X</kbd> 放道具 <kbd>C</kbd> 视角
              </div>
            </div>
          ) : (
            <>
              <div className="kart-panel-heading">
                <h2>
                  {race.phase === "results"
                    ? "最终排名"
                    : view === "room" && !live
                      ? "发车大厅"
                      : "实时排名"}
                </h2>
                <button
                  className="kart-text-button"
                  type="button"
                  onClick={home}
                >
                  返回
                </button>
              </div>
              {view === "room" && !live && host && (
                <>
                  <div className="kart-qr">
                    <img
                      src={`/api/kart/rooms/${host.code}/qr`}
                      alt="扫码加入卡丁车房间"
                    />
                    <div>
                      <b>手机扫码参赛</b>
                      <p>
                        {race.drivers.filter((d) => d.connected).length} /{" "}
                        {KART_LIMIT} 已就位
                      </p>
                      <button
                        type="button"
                        className="kart-text-button"
                        onClick={copy}
                      >
                        {copied ? "链接已复制" : "复制邀请链接"}
                      </button>
                    </div>
                  </div>
                  <input
                    id="kart-join-url"
                    aria-label="参赛链接"
                    className="kart-join-url"
                    value={joinLink}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  {/* Lobby Map & Mode Selector */}
                  <div className="kart-lobby-maps">
                    {TRACK_MAPS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={selectedMap === m.id ? "is-active" : ""}
                        onClick={() => chooseMap(m.id)}
                      >
                        {m.badge} {m.name.slice(0, 4)}
                      </button>
                    ))}
                  </div>
                  <div className="kart-mode-toggle">
                    <button
                      type="button"
                      className={itemsEnabled ? "is-active" : ""}
                      onClick={() => chooseItemsMode(true)}
                    >
                      🎁 道具乱斗
                    </button>
                    <button
                      type="button"
                      className={!itemsEnabled ? "is-active" : ""}
                      onClick={() => chooseItemsMode(false)}
                    >
                      🏁 经典竞速
                    </button>
                  </div>
                  {!room.connected && !error && (
                    <p className="kart-connection">正在连接游戏房间…</p>
                  )}
                </>
              )}
              {!!ranked.length && (
                <ol className="kart-standing">
                  {ranked.map((driver, i) => (
                    <li
                      key={driver.id}
                      className={
                        driver.id === following.current ? "is-self" : ""
                      }
                      style={
                        { "--driver-color": hue(driver.slot) } as CSSProperties
                      }
                    >
                      <span className="kart-position">{i + 1}</span>
                      <b className="kart-plate">{number(driver.slot)}</b>
                      <strong>{driver.name}</strong>
                      <small>
                        {!driver.connected
                          ? "离线"
                          : driver.finish !== null
                            ? `${driver.finish.toFixed(2)} 秒`
                            : race.phase === "results"
                              ? "未完赛"
                              : live
                                ? `${Math.round(driver.speed * 4.25)} km/h`
                                : "就位"}
                      </small>
                    </li>
                  ))}
                </ol>
              )}
              {race.phase === "results" &&
                (() => {
                  const awards = computePartyAwards(race.drivers);
                  if (!awards.length) return null;
                  return (
                    <div className="kart-awards">
                      {awards.slice(0, 3).map((aw) => (
                        <div key={aw.title} className="kart-award-row">
                          <span>{aw.icon}</span>
                          <div>
                            <b>
                              {aw.title} · {aw.driverName}
                            </b>
                            <small>{aw.detail}</small>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              {live && (
                <CourseMap
                  race={race}
                  focusId={following.current || (featured?.id ?? "")}
                />
              )}
              <div className="kart-actions">
                {view === "room" && race.phase === "lobby" && (
                  <button
                    className="kart-primary"
                    disabled={
                      !room.connected || !ranked.some((d) => d.connected)
                    }
                    onClick={() => {
                      audioRef.current?.unlock();
                      room.send({ type: "start" });
                    }}
                  >
                    开始比赛 <span>↗</span>
                  </button>
                )}
                {race.phase === "results" && (
                  <button
                    className="kart-primary"
                    disabled={!practice && !room.connected}
                    onClick={() =>
                      practice ? startPractice() : room.send({ type: "reset" })
                    }
                  >
                    再来一局 <span>↗</span>
                  </button>
                )}
              </div>
              {practice && (
                <div className="kart-keys">
                  <kbd>←</kbd>
                  <kbd>→</kbd> 转向 <kbd>Shift</kbd> 漂移 <kbd>Space</kbd> 氮气
                  <br />
                  <kbd>Q</kbd>
                  <kbd>E</kbd>
                  <kbd>F</kbd> 踢打 <kbd>X</kbd> 道具 <kbd>C</kbd> 视角
                </div>
              )}
            </>
          )}
          {error && (
            <p className="kart-error" role="alert">
              {error}
            </p>
          )}
        </aside>
      </div>

      {showLogin && (
        <div
          className="kart-login-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kart-login-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !loginBusy) setShowLogin(false);
          }}
        >
          <form className="kart-login-modal" onSubmit={submitAdminLogin}>
            <div className="kart-login-head">
              <h3 id="kart-login-title">管理员登录</h3>
              <button
                type="button"
                className="kart-text-button"
                onClick={() => setShowLogin(false)}
                disabled={loginBusy}
              >
                关闭
              </button>
            </div>
            <p className="kart-login-tip">
              开多人房需要抽奖平台管理员权限，登录成功后将自动为你创建房间并生成手机扫码二维码。
            </p>
            <label>
              管理员账号
              <input
                name="username"
                defaultValue="admin"
                autoComplete="username"
                required
              />
            </label>
            <label>
              管理员密码
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="请输入管理员密码"
                autoFocus
                required
              />
            </label>
            {loginError && (
              <p className="kart-error" role="alert">
                {loginError}
              </p>
            )}
            <button type="submit" className="kart-primary" disabled={loginBusy}>
              {loginBusy ? "正在登录…" : "登录并开房 ↗"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
