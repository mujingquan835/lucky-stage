import { useEffect, useMemo, useRef, useState } from "react";
import {
  KART_COLORS,
  KART_LIMIT,
  RACE_SECONDS,
  computePartyAwards,
  getMapConfig,
  newRace,
  ranking,
  type Race,
} from "../../../shared/kart";
import type { StageKartCamera, StageTheme } from "../../../shared/stage";
import { api } from "../api";
import { Confetti } from "../LiveEffects";
import CourseView, { type CameraMode } from "./CourseView";
import { useRoom, type KartRoomMeta } from "./socket";
import "./kart.css";
import CourseMap from "./CourseMap";
import { RaceDirector } from "./director";

const hue = (slot: number) =>
  "#" + KART_COLORS[slot % KART_COLORS.length].toString(16).padStart(6, "0");

type HostRoomInfo = {
  code: string;
  hostSecret: string;
  activityName: string;
  requireRoster: boolean;
  giftId: string;
  giftName: string;
  winnerCount: number;
  cameraMode: StageKartCamera;
  raceSeq: number;
  awardedRaceSeq: number | null;
  awardedRoundId: string | null;
};

export default function StageKartArena({
  activityId,
  roomCode,
  activityName,
  theme = "arcade",
}: {
  activityId: string;
  roomCode?: string;
  activityName: string;
  theme?: StageTheme;
}) {
  const [hostInfo, setHostInfo] = useState<HostRoomInfo | null>(null);
  const [meta, setMeta] = useState<KartRoomMeta | null>(null);
  const [race, setRace] = useState<Race>(() => newRace("tideline", true));
  const [error, setError] = useState("");
  const [sceneError, setSceneError] = useState("");
  const model = useRef<Race>(newRace("tideline", true));
  const director = useRef(new RaceDirector());
  const following = useRef("");
  const cameraModeRef = useRef<CameraMode>("chase");
  const packetAtRef = useRef(performance.now());
  const hudSyncAccum = useRef(0);
  const lastPhaseRef = useRef<Race["phase"]>("lobby");
  const lastEventIdRef = useRef(0);
  const eventTime = useRef(-10);

  useEffect(() => {
    let active = true;
    setError("");
    api<{ room: HostRoomInfo | null }>(`/activities/${activityId}/kart/room`)
      .then((res) => {
        if (!active) return;
        setHostInfo(res.room);
        if (res.room) {
          setMeta({
            activityName: res.room.activityName,
            requireRoster: res.room.requireRoster,
            giftId: res.room.giftId,
            giftName: res.room.giftName,
            winnerCount: res.room.winnerCount,
            cameraMode: res.room.cameraMode,
            raceSeq: res.room.raceSeq,
            awardedRaceSeq: res.room.awardedRaceSeq,
            awardedRoundId: res.room.awardedRoundId,
          });
        }
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      });
    return () => {
      active = false;
    };
  }, [activityId, roomCode]);

  const session = useMemo(
    () =>
      hostInfo ? { code: hostInfo.code, secret: hostInfo.hostSecret } : null,
    [hostInfo?.code, hostInfo?.hostSecret],
  );

  const room = useRoom(session, (event) => {
    if (event.type === "state") {
      model.current = event.race;
      if (event.meta) {
        setMeta(event.meta);
      }
      const now = performance.now();
      packetAtRef.current = now;
      const topEventId = event.race.events[0]?.id ?? 0;
      if (topEventId !== lastEventIdRef.current)
        eventTime.current = event.race.clock;
      const shot = director.current.update(
        event.race,
        event.meta?.cameraMode ?? "auto",
      );
      const switched =
        following.current !== shot.id || cameraModeRef.current !== shot.mode;
      following.current = shot.id;
      cameraModeRef.current = shot.mode;
      if (
        switched ||
        event.race.phase !== lastPhaseRef.current ||
        topEventId !== lastEventIdRef.current ||
        now - hudSyncAccum.current > 140
      ) {
        hudSyncAccum.current = now;
        lastPhaseRef.current = event.race.phase;
        lastEventIdRef.current = topEventId;
        setRace({
          ...event.race,
          drivers: event.race.drivers.map((d) => ({ ...d })),
          events: [...event.race.events],
        });
      }
    }
    if (event.type === "error") setError(event.error);
  });

  if (!hostInfo) {
    return (
      <section
        className="v2-scene-panel stage-kart-empty"
        data-testid="stage-kart-empty"
      >
        <span className="stage-kart-badge">ARCADE RACING · 互动赛车场</span>
        <h2>{activityName} · 极速卡丁车争霸赛</h2>
        <p>
          赛道已就位，请在主持台或手机主持台点击「开启赛车房间」展示扫码二维码。
        </p>
        {error && <small className="error">{error}</small>}
      </section>
    );
  }

  const ranked = ranking(race.drivers);
  const mapCfg = getMapConfig(race.mapId);
  const connectedDrivers = race.drivers.filter((d) => d.connected && !d.bot);
  const awarded =
    meta?.awardedRaceSeq !== null &&
    meta?.awardedRaceSeq === meta?.raceSeq &&
    Boolean(meta?.awardedRoundId);
  const prizeCount = meta?.winnerCount ?? 1;
  const topThree = ranked.slice(0, 3);
  const latestEvent = race.events[0];
  const focus = ranked.find((d) => d.id === following.current);
  const live = race.phase === "running" || race.phase === "countdown";

  return (
    <section
      className="stage-kart-arena"
      data-testid="stage-kart-arena"
      data-kart-phase={race.phase}
    >
      {race.phase === "results" && <Confetti trigger theme={theme} />}

      <div className="stage-kart-viewport">
        {sceneError ? (
          <div className="stage-kart-fallback">
            <p>{sceneError}</p>
          </div>
        ) : (
          <CourseView
            model={model}
            following={following}
            cameraMode={cameraModeRef}
            extrapolate
            packetAt={packetAtRef}
            mapId={race.mapId}
            onError={setSceneError}
          />
        )}

        {/* 顶部赛道状态条 */}
        <div className="stage-kart-topbar">
          <div className="stage-kart-pills">
            <span className="stage-kart-pill primary">
              {mapCfg.badge} · {mapCfg.name}
            </span>
            <span className="stage-kart-pill">
              {race.itemsEnabled ? "🎁 道具大乱斗" : "🏁 经典竞速"}
            </span>
            {meta?.giftName && (
              <span className="stage-kart-pill gold">
                🏆 前 {prizeCount} 名赢取：{meta.giftName}
              </span>
            )}
          </div>
          {(race.phase === "running" || race.phase === "countdown") && (
            <div className="stage-kart-timer">
              <b>
                {String(
                  Math.max(
                    0,
                    Math.ceil(
                      RACE_SECONDS -
                        (race.phase === "running" ? race.clock : 0),
                    ),
                  ),
                ).padStart(2, "0")}
              </b>
              <span>SEC</span>
            </div>
          )}
        </div>

        {/* 战况播报 */}
        {race.phase === "running" &&
          latestEvent &&
          race.clock - eventTime.current < 2 && (
            <div className="stage-kart-feed" key={latestEvent.id}>
              ⚡ {latestEvent.text}
            </div>
          )}

        {/* 3-2-1 发车倒计时 */}
        {race.phase === "countdown" && (
          <div className="arcade-countdown-overlay">
            <div className="arcade-countdown-ring" key={Math.ceil(race.clock)}>
              <strong>{Math.max(1, Math.ceil(race.clock))}</strong>
              <small>START</small>
            </div>
          </div>
        )}
        {race.phase === "running" && race.clock < 0.9 && (
          <div className="arcade-countdown-overlay">
            <div className="arcade-countdown-ring">
              <strong>GO!</strong>
              <small>RACING</small>
            </div>
          </div>
        )}

        {live && focus && (
          <>
            <div className="gp-tower">
              <header>
                <strong>{room.connected ? "● LIVE" : "重连中"}</strong> 实时排名{" "}
                <span>KM/H</span>
              </header>
              <ol aria-label="实时车手排名">
                {ranked.map((d, i) => (
                  <li key={d.id} className={d === focus ? "on-air" : ""}>
                    <b>{i + 1}</b>
                    <i style={{ background: hue(d.slot) }} />
                    <span>{d.name}</span>
                    <strong>
                      {d.finish !== null
                        ? d.finish.toFixed(2) + "s"
                        : !d.connected
                          ? "离线"
                          : Math.round(d.speed * 4.25)}
                    </strong>
                  </li>
                ))}
              </ol>
            </div>
            <div className="gp-map">
              <CourseMap race={race} focusId={focus.id} />
            </div>
            {race.phase === "running" && (
              <div className="gp-caption" key={focus.id}>
                <b>
                  {meta?.cameraMode === "auto"
                    ? director.current.shot.title
                    : "现场直击"}
                </b>
                <span>P{ranked.indexOf(focus) + 1}</span>
                <strong>{focus.name}</strong>
                <span>
                  {Math.min(
                    mapCfg.laps,
                    Math.max(1, 1 + Math.floor(focus.distance / mapCfg.length)),
                  )}{" "}
                  / {mapCfg.laps} 圈
                </span>
                <em>
                  {focus.finish !== null
                    ? "已冲线"
                    : Math.round(focus.speed * 4.25) + " km/h"}
                </em>
              </div>
            )}
          </>
        )}

        {/* 冲线 SSR 荣耀领奖台 */}
        {race.phase === "results" && (
          <div
            className="stage-kart-podium-overlay"
            data-testid="stage-kart-podium"
          >
            <div className="stage-kart-podium-head">
              <span>🏁 FINISH · 极速争霸完赛榜</span>
              <h2>恭喜本局极速车王！</h2>
              {meta?.giftName && (
                <p>
                  本局互动奖品：<b>{meta.giftName}</b>（前 {prizeCount} 名）
                  {awarded
                    ? " · ★ 已确认发放并录入荣誉墙 ★"
                    : " · 等待主持台确认发奖"}
                </p>
              )}
            </div>
            <div className="stage-kart-podium-cards">
              {topThree.map((d, idx) => (
                <article
                  key={d.id}
                  className={`podium-card rank-${idx + 1} ${idx < prizeCount && meta?.giftName ? "is-winner" : ""}`}
                >
                  <span className="podium-medal">
                    {idx === 0 ? "👑 1ST" : idx === 1 ? "🥈 2ND" : "🥉 3RD"}
                  </span>
                  <div
                    className="podium-avatar"
                    style={{ borderColor: hue(d.slot) }}
                  >
                    {d.name.slice(0, 1)}
                  </div>
                  <strong>{d.name}</strong>
                  {d.department && <small>{d.department}</small>}
                  <em>
                    {d.finish !== null
                      ? `${d.finish.toFixed(2)} 秒`
                      : "冲线完赛"}
                  </em>
                  {idx < prizeCount && meta?.giftName && (
                    <b className="podium-gift-tag">🎁 {meta.giftName}</b>
                  )}
                </article>
              ))}
            </div>
            {(() => {
              const awards = computePartyAwards(race.drivers);
              if (!awards.length) return null;
              return (
                <div className="stage-kart-awards">
                  {awards.slice(0, 4).map((aw) => (
                    <span key={aw.title} className="stage-kart-award-pill">
                      {aw.icon} <b>{aw.title}</b>：{aw.driverName}（{aw.detail}
                      ）
                    </span>
                  ))}
                </div>
              );
            })()}
            {ranked.length > 3 && (
              <div className="stage-kart-podium-rest">
                {ranked.slice(3, 10).map((d, idx) => (
                  <span key={d.id}>
                    #{idx + 4} {d.name}
                    {d.department ? `（${d.department}）` : ""}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 发车大厅：右侧扫码入座电玩侧栏 */}
      {race.phase === "lobby" && (
        <aside className="stage-kart-lobby" data-testid="stage-kart-lobby">
          <div className="stage-kart-qr-card">
            <span className="stage-kart-badge">
              {meta?.requireRoster ? "员工名单核验参赛" : "扫码即刻加入"}
            </span>
            <img
              src={`/api/kart/rooms/${hostInfo.code}/qr`}
              alt="手机扫码加入卡丁车"
            />
            <h3>微信 / 手机扫码飙车</h3>
            <p>
              房间号 <code>{hostInfo.code}</code> ·{" "}
              {room.connected ? "大屏已实时联机" : "正在连接赛场…"}
            </p>
            {meta?.giftName ? (
              <div className="stage-kart-prize-banner">
                🏆 本局奖励：<b>{meta.giftName}</b>（前 {prizeCount} 名）
              </div>
            ) : (
              <div className="stage-kart-prize-banner neutral">
                🎮 现场热场狂欢赛 · 10 人同屏道具大乱斗
              </div>
            )}
          </div>

          <div className="stage-kart-roster">
            <div className="stage-kart-roster-head">
              <b>已入座车手</b>
              <span>
                <strong>{connectedDrivers.length}</strong> / {KART_LIMIT}
              </span>
            </div>
            {connectedDrivers.length > 0 ? (
              <ul>
                {connectedDrivers.map((d) => (
                  <li key={d.id}>
                    <i style={{ background: hue(d.slot) }} />
                    <b>{d.name}</b>
                    {d.department && <small>{d.department}</small>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="stage-kart-waiting">
                等待员工扫码加入，满 1 人即可由主持台发车！
              </p>
            )}
          </div>
          {error && <p className="error">{error}</p>}
        </aside>
      )}
    </section>
  );
}
