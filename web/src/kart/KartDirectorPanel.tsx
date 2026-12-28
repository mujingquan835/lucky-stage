import { useCallback, useEffect, useRef, useState } from "react";
import { TRACK_MAPS, KART_LIMIT, type MapId } from "../../../shared/kart";
import type { StageKartCamera } from "../../../shared/stage";
import { api, ApiError } from "../api";

type DriverRow = {
  rank: number;
  id: string;
  slot: number;
  name: string;
  personId?: string;
  department: string;
  connected: boolean;
  bot: boolean;
  finish: number | null;
};

type KartRoomSnapshot = {
  code: string;
  hostSecret: string;
  activityId: string;
  activityName: string;
  requireRoster: boolean;
  giftId: string;
  giftName: string;
  winnerCount: number;
  cameraMode: StageKartCamera;
  raceSeq: number;
  awardedRaceSeq: number | null;
  awardedRoundId: string | null;
  phase: "lobby" | "countdown" | "running" | "results";
  mapId: MapId;
  itemsEnabled: boolean;
  drivers: DriverRow[];
};

type PendingAward = {
  requestId: string;
  giftId: string;
  winnerCount: number;
  roomCode: string;
  raceSeq: number;
};

export default function KartDirectorPanel({
  activity,
  disabled,
  onSync,
  onSwitchToWinners,
}: {
  activity: any;
  disabled: boolean;
  onSync: () => Promise<unknown>;
  onSwitchToWinners: () => void;
}) {
  const base = `/activities/${activity.id}/kart`;
  const awardKey = `kart-award-pending-${activity.id}`;
  const [room, setRoom] = useState<KartRoomSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [giftId, setGiftId] = useState("");
  const [winnerCount, setWinnerCount] = useState(1);
  const [requireRoster, setRequireRoster] = useState(
    () => (activity.people ?? []).some((p: any) => p.enabled),
  );
  const [pendingAward, setPendingAward] = useState<PendingAward | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(awardKey) || "null");
    } catch {
      return null;
    }
  });
  const alive = useRef(true);

  const loadRoom = useCallback(async () => {
    const res = await api<{ room: KartRoomSnapshot | null }>(`${base}/room`);
    if (!alive.current) return;
    setRoom(res.room);
    if (res.room) {
      setGiftId(res.room.giftId || "");
      setWinnerCount(res.room.winnerCount || 1);
      setRequireRoster(res.room.requireRoster);
    }
  }, [base]);

  useEffect(() => {
    alive.current = true;
    void loadRoom().catch((e) => {
      if (alive.current) setError((e as Error).message);
    });
    const timer = setInterval(() => {
      void loadRoom().catch(() => {});
    }, 1200);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [loadRoom]);

  const enabledGifts = (activity.gifts ?? []).filter((g: any) => g.enabled);

  async function openRoom(forceNew = false) {
    if (busy || disabled) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api<{ room: KartRoomSnapshot }>(`${base}/room`, "POST", {
        forceNew,
        switchScene: true,
        requireRoster,
        giftId: giftId || undefined,
        winnerCount,
      });
      setRoom(res.room);
      setNotice(
        forceNew
          ? `已开启新房间 ${res.room.code}，大屏已同步显示扫码二维码`
          : `已同步房间 ${res.room.code} 到现场大屏`,
      );
      await onSync();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function control(payload: Record<string, unknown>, msg?: string) {
    if (busy || disabled) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await api<{ room: KartRoomSnapshot | null }>(
        `${base}/control`,
        "POST",
        payload,
      );
      setRoom(res.room);
      if (msg) setNotice(msg);
      await onSync();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function awardWinners(retry = false) {
    if (busy || disabled || !room) return;
    const payload: PendingAward =
      retry && pendingAward
        ? pendingAward
        : {
            requestId: crypto.randomUUID(),
            giftId: giftId || room.giftId,
            winnerCount,
            roomCode: room.code,
            raceSeq: room.raceSeq,
          };
    if (!payload.giftId) {
      setError("请先在上方选择要发放的互动奖品");
      return;
    }
    if (
      !retry &&
      !window.confirm(
        `确认为本局排名前 ${payload.winnerCount} 名已核验员工发放所选奖品？发放后将扣减礼品库存并记入中奖记录（不占用主抽奖资格）。`,
      )
    )
      return;
    setBusy(true);
    setError("");
    setNotice("");
    setPendingAward(payload);
    sessionStorage.setItem(awardKey, JSON.stringify(payload));
    try {
      const res = await api<{ round: any; room: KartRoomSnapshot }>(
        `${base}/award`,
        "POST",
        payload,
      );
      sessionStorage.removeItem(awardKey);
      setPendingAward(null);
      setRoom(res.room);
      setNotice(
        `已成功发放本局奖品（共 ${res.round.winners.length} 人）并录入中奖记录！`,
      );
      await onSync();
    } catch (e) {
      setError((e as Error).message);
      if (
        e instanceof ApiError &&
        e.status >= 400 &&
        e.status < 500 &&
        e.status !== 401
      ) {
        sessionStorage.removeItem(awardKey);
        setPendingAward(null);
      }
    } finally {
      setBusy(false);
    }
  }

  const connectedPlayers = (room?.drivers ?? []).filter(
    (d) => d.connected && !d.bot,
  );
  const eligibleRosterDrivers = (room?.drivers ?? []).filter(
    (d) => !d.bot && d.personId,
  );
  const alreadyAwarded =
    room !== null &&
    room.awardedRaceSeq !== null &&
    room.awardedRaceSeq === room.raceSeq &&
    Boolean(room.awardedRoundId);

  return (
    <section
      className="panel kart-director-panel"
      data-testid="kart-director-panel"
      aria-label="互动卡丁车导演台"
    >
      <div className="kart-director-head">
        <div>
          <h2>🏎️ 互动卡丁车导演台</h2>
          <p className="muted">
            投影大屏无缝切入 3D 赛道，电脑或手机端直接选图、发车、切视角并原子发奖。
          </p>
        </div>
        <div className="kart-director-top-actions">
          <button
            type="button"
            className="button primary"
            disabled={busy || disabled}
            data-testid="kart-open-room"
            onClick={() => void openRoom(!room)}
          >
            {room ? "同步大屏赛车场" : "开启赛车房间"}
          </button>
          {room && (
            <button
              type="button"
              className="button small"
              disabled={busy || disabled || room.phase === "running"}
              onClick={() => void openRoom(true)}
            >
              重建新房间
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="host-notice">
          {notice}
        </div>
      )}
      {pendingAward && (
        <div className="host-recovery">
          <b>有一笔卡丁车发奖请求待确认</b>
          <p>保留原请求标识，恢复不会重复扣减库存。</p>
          <button
            type="button"
            className="button primary small"
            disabled={busy}
            onClick={() => void awardWinners(true)}
          >
            恢复并查询发奖结果
          </button>
        </div>
      )}

      <div className="kart-director-grid">
        <div className="kart-director-card">
          <h3>1. 参赛与奖品联动设置</h3>
          <label className="settings-switch">
            <b>扫码核验活动员工名单（推荐 · 精准绑定发奖）</b>
            <input
              type="checkbox"
              checked={requireRoster}
              disabled={Boolean(room) || disabled}
              onChange={(e) => setRequireRoster(e.target.checked)}
            />
          </label>
          <div className="form-grid">
            <label>
              本局互动奖品
              <select
                aria-label="卡丁车本局奖品"
                value={giftId}
                disabled={busy || disabled}
                onChange={(e) => {
                  const nextGift = e.target.value;
                  setGiftId(nextGift);
                  if (room) {
                    void control(
                      { action: "prize", giftId: nextGift, winnerCount },
                      nextGift ? "已绑定本局互动奖品" : "已切为纯热场不发奖",
                    );
                  }
                }}
              >
                <option value="">纯热场狂欢（不绑定奖品）</option>
                {enabledGifts.map((g: any) => (
                  <option key={g.id} value={g.id} disabled={!g.remaining}>
                    {g.name} · 剩 {g.remaining} 份
                  </option>
                ))}
              </select>
            </label>
            <label>
              获奖名额（前 N 名）
              <input
                aria-label="卡丁车获奖名额"
                type="number"
                min={1}
                max={10}
                value={winnerCount}
                disabled={busy || disabled}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(10, Number(e.target.value) || 1));
                  setWinnerCount(n);
                  if (room) {
                    void control({ action: "prize", giftId, winnerCount: n });
                  }
                }}
              />
            </label>
          </div>
          <small className="muted">
            互动发奖在活动锁下原子扣减所选礼品库存并录入中奖记录，<b>不消耗员工主抽奖机会</b>。
          </small>
        </div>

        <div className="kart-director-card">
          <h3>2. 赛场遥控与发车</h3>
          {room ? (
            <>
              <div className="kart-room-meta">
                <span>
                  房间号：<b>{room.code}</b>
                </span>
                <span>
                  状态：
                  <b>
                    {room.phase === "lobby"
                      ? "发车大厅"
                      : room.phase === "countdown"
                        ? "发车倒数"
                        : room.phase === "running"
                          ? "激战中"
                          : "已冲线"}
                  </b>
                </span>
                <span>
                  入座：<b>{connectedPlayers.length} / {KART_LIMIT}</b>
                </span>
              </div>

              <div className="kart-director-chips">
                {TRACK_MAPS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`button small ${room.mapId === m.id ? "primary" : ""}`}
                    disabled={busy || disabled || room.phase !== "lobby"}
                    onClick={() =>
                      void control(
                        { action: "config", mapId: m.id },
                        `已切换赛道：${m.name}`,
                      )
                    }
                  >
                    {m.badge} {m.name}
                  </button>
                ))}
              </div>

              <div className="kart-director-chips">
                <button
                  type="button"
                  className={`button small ${room.itemsEnabled ? "primary" : ""}`}
                  disabled={busy || disabled || room.phase !== "lobby"}
                  onClick={() =>
                    void control(
                      { action: "config", itemsEnabled: true },
                      "已切换为道具大乱斗",
                    )
                  }
                >
                  🎁 道具大乱斗
                </button>
                <button
                  type="button"
                  className={`button small ${!room.itemsEnabled ? "primary" : ""}`}
                  disabled={busy || disabled || room.phase !== "lobby"}
                  onClick={() =>
                    void control(
                      { action: "config", itemsEnabled: false },
                      "已切换为经典竞速",
                    )
                  }
                >
                  🏁 经典竞速
                </button>
                {(
                  [
                    ["auto", "自动导播"], ["chase", "追尾视角"],
                    ["god-follow", "上帝跟随"],
                    ["god-overview", "上帝全景"],
                  ] as const
                ).map(([cam, label]) => (
                  <button
                    key={cam}
                    type="button"
                    className={`button small ${room.cameraMode === cam ? "primary" : ""}`}
                    disabled={busy || disabled}
                    onClick={() =>
                      void control(
                        { action: "camera", cameraMode: cam },
                        `大屏视角已切换：${label}`,
                      )
                    }
                  >
                    🎥 {label}
                  </button>
                ))}
              </div>

              <div className="kart-director-cta">
                {room.phase === "lobby" && (
                  <button
                    type="button"
                    className="button primary full"
                    data-testid="kart-start-race"
                    disabled={busy || disabled || connectedPlayers.length === 0}
                    onClick={() =>
                      void control({ action: "start" }, "比赛已发车！")
                    }
                  >
                    🚀 发车开飙（{connectedPlayers.length} 人已就位）
                  </button>
                )}
                {room.phase === "results" && (
                  <>
                    {(giftId || room.giftId) && !alreadyAwarded && (
                      <button
                        type="button"
                        className="button primary full"
                        data-testid="kart-award-winners"
                        disabled={
                          busy || disabled || eligibleRosterDrivers.length === 0
                        }
                        onClick={() => void awardWinners(false)}
                      >
                        🏆 确认发放本局奖品（前{" "}
                        {Math.min(winnerCount, eligibleRosterDrivers.length)} 名）
                      </button>
                    )}
                    {alreadyAwarded && (
                      <div className="kart-awarded-done">
                        <span>★ 本局奖品已原子发放并录入中奖记录</span>
                        <button
                          type="button"
                          className="button small"
                          onClick={onSwitchToWinners}
                        >
                          切大屏看荣誉墙
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="button full"
                      data-testid="kart-reset-race"
                      disabled={busy || disabled}
                      onClick={() =>
                        void control(
                          { action: "reset" },
                          "已重置到发车大厅，可开启下一局",
                        )
                      }
                    >
                      🔁 再来一局（返回发车大厅）
                    </button>
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="muted">
              点击右上角「开启赛车房间」后，投影大屏会立刻亮出扫码二维码并进入 3D 发车大厅。
            </p>
          )}
        </div>
      </div>

      {room && room.drivers.length > 0 && (
        <div className="kart-director-roster">
          <h4>
            {room.phase === "results" ? "本局最终排名" : "当前参赛席位"}
          </h4>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>名次</th>
                  <th>员工姓名</th>
                  <th>部门</th>
                  <th>名单绑定</th>
                  <th>状态 / 成绩</th>
                </tr>
              </thead>
              <tbody>
                {room.drivers.map((d) => (
                  <tr key={d.id}>
                    <td>#{d.rank}</td>
                    <td>{d.name}</td>
                    <td>{d.department || "—"}</td>
                    <td>
                      <span
                        className={`badge ${d.personId ? "green" : "neutral"}`}
                      >
                        {d.personId ? "已关联名单" : "自由昵称"}
                      </span>
                    </td>
                    <td>
                      {d.finish !== null
                        ? `${d.finish.toFixed(2)} 秒`
                        : d.connected
                          ? "在线"
                          : "离线"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
