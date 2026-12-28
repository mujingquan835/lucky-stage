import { randomBytes } from "node:crypto";
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { AppError } from "./domain.ts";
import {
  advanceRace,
  encodeRaceTick,
  KART_ARCHETYPES,
  KART_LIMIT,
  NEUTRAL,
  newDriver,
  newRace,
  ranking,
  startRace,
  totalItemBoxCount,
  TRACK_MAPS,
  type KartArchetype,
  type KartInput,
  type MapId,
  type Race,
} from "../shared/kart.ts";
import type { StageKartCamera } from "../shared/stage.ts";

const ROOM_TTL = 2 * 60 * 60_000;
const RELEASE_SEAT_AFTER = 30_000;
const VALID_MAPS = new Set<string>(TRACK_MAPS.map((m) => m.id));
const VALID_CAMERAS = new Set<string>(["auto", "chase", "god-follow", "god-overview"]);
const VALID_ARCHETYPES = new Set<string>(Object.keys(KART_ARCHETYPES));
const token = () => randomBytes(18).toString("base64url");

export type RosterVerifyResult =
  | { ok: true; personId: string; name: string; department: string }
  | { ok: false; error: string };

export type KartRoomOptions = {
  activityId?: string;
  activityName?: string;
  requireRoster?: boolean;
  giftId?: string;
  giftName?: string;
  winnerCount?: number;
};

export type KartRoomsConfig = {
  verifyRoster?: (
    activityId: string,
    name: string,
    identifier?: string,
  ) => Promise<RosterVerifyResult>;
};

type Peer = {
  socket: WebSocket;
  host: boolean;
  id: string;
  inputAt: number;
  count: number;
};
type Seat = {
  id: string;
  secret: string;
  awaySince: number;
  personId?: string;
  department?: string;
};
type Room = {
  code: string;
  hostSecret: string;
  expires: number;
  activityId?: string;
  activityName?: string;
  requireRoster: boolean;
  giftId?: string;
  giftName?: string;
  winnerCount: number;
  cameraMode: StageKartCamera;
  raceSeq: number;
  awardedRaceSeq?: number;
  awardedRoundId?: string;
  race: Race;
  seats: Seat[];
  peers: Set<Peer>;
  inputs: Map<string, KartInput>;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

// Compact JSON serializer: rounds high-precision floats to save ~45% bandwidth for 10+ players
function serializeState(room: Room) {
  const { race } = room;
  return JSON.stringify({
    type: "state",
    meta: {
      activityName: room.activityName ?? "",
      requireRoster: room.requireRoster,
      giftId: room.giftId ?? "",
      giftName: room.giftName ?? "",
      winnerCount: room.winnerCount,
      cameraMode: room.cameraMode,
      raceSeq: room.raceSeq,
      awardedRaceSeq: room.awardedRaceSeq ?? null,
      awardedRoundId: room.awardedRoundId ?? null,
    },
    race: {
      phase: race.phase,
      mapId: race.mapId,
      itemsEnabled: race.itemsEnabled,
      clock: r2(race.clock),
      nextSeq: race.nextSeq,
      boxCooldowns: race.boxCooldowns.map(r1),
      events: race.events,
      hazards: race.hazards.map((h) => ({
        id: h.id,
        kind: h.kind,
        ownerId: h.ownerId,
        distance: r1(h.distance),
        lane: r2(h.lane),
        ttl: r1(h.ttl),
      })),
      projectiles: race.projectiles.map((p) => ({
        id: p.id,
        kind: p.kind,
        ownerId: p.ownerId,
        targetId: p.targetId,
        distance: r1(p.distance),
        lane: r2(p.lane),
        speed: r1(p.speed),
        ttl: r1(p.ttl),
      })),
      drivers: race.drivers.map((d) => ({
        id: d.id,
        slot: d.slot,
        name: d.name,
        archetype: d.archetype,
        ...(d.department ? { department: d.department } : {}),
        connected: d.connected,
        bot: d.bot,
        distance: r2(d.distance),
        lane: r2(d.lane),
        y: r2(d.y),
        vy: r1(d.vy),
        lateralSpeed: r1(d.lateralSpeed),
        steerAngle: r2(d.steerAngle),
        spinAngle: r2(d.spinAngle),
        spinVel: r1(d.spinVel),
        speed: r1(d.speed),
        energy: r2(d.energy),
        boosting: d.boosting,
        drifting: d.drifting,
        driftCharge: r2(d.driftCharge),
        driftTier: d.driftTier,
        miniBoost: r2(d.miniBoost),
        cwwWindow: r2(d.cwwWindow),
        cwwTimer: r2(d.cwwTimer),
        slipstreamTimer: r2(d.slipstreamTimer),
        slipstreaming: d.slipstreaming,
        airTrickReady: d.airTrickReady,
        airTrickDone: d.airTrickDone,
        rocketStartReady: d.rocketStartReady,
        lastStruggleSteer: d.lastStruggleSteer,
        wallHit: r2(d.wallHit),
        items: d.items,
        attackTimer: r2(d.attackTimer),
        attackCooldown: r2(d.attackCooldown),
        attackSide: d.attackSide,
        attackKind: d.attackKind,
        stunTimer: r2(d.stunTimer),
        waterTimer: r2(d.waterTimer),
        shieldTimer: r2(d.shieldTimer),
        magnetTimer: r2(d.magnetTimer),
        magnetTargetId: d.magnetTargetId,
        lightningTimer: r2(d.lightningTimer),
        superNitroTimer: r2(d.superNitroTimer),
        empTimer: r2(d.empTimer),
        hitFlash: r2(d.hitFlash),
        koCount: d.koCount,
        trickCount: d.trickCount,
        driftCount: d.driftCount,
        hitsTaken: d.hitsTaken,
        finish: d.finish === null ? null : r2(d.finish),
      })),
    },
  });
}

const transmit = (socket: WebSocket, message: object) => {
  if (socket.readyState === WebSocket.OPEN && socket.bufferedAmount < 65_536)
    socket.send(JSON.stringify(message));
};

export function createKartRooms(config?: KartRoomsConfig) {
  const rooms = new Map<string, Room>();
  const rosterAttempts = new Map<string, { n: number; until: number }>();

  const closeRoom = (code: string, room: Room) => {
    rooms.delete(code);
    for (const { socket } of room.peers) {
      transmit(socket, {
        type: "error",
        error: "房间已结束，请扫描最新二维码",
      });
      socket.close(1008);
    }
    room.peers.clear();
  };
  const broadcast = (room: Room) => {
    const encoded = serializeState(room);
    for (const { socket } of room.peers) {
      if (
        socket.readyState === WebSocket.OPEN &&
        socket.bufferedAmount < 65_536
      )
        socket.send(encoded);
    }
  };
  const broadcastTick = (room: Room) => {
    const encoded = JSON.stringify({ type: "t", d: encodeRaceTick(room.race) });
    for (const { socket } of room.peers) {
      if (
        socket.readyState === WebSocket.OPEN &&
        socket.bufferedAmount < 65_536
      )
        socket.send(encoded);
    }
  };

  const startRoomRace = (room: Room) => {
    if (
      room.race.phase !== "lobby" ||
      !room.race.drivers.some((d) => d.connected)
    )
      return false;
    const connected = new Set(
      room.race.drivers.filter((d) => d.connected).map((d) => d.id),
    );
    room.race.drivers = room.race.drivers.filter((d) => connected.has(d.id));
    room.seats = room.seats.filter((seat) => connected.has(seat.id));
    room.inputs.clear();
    room.raceSeq++;
    room.awardedRaceSeq = undefined;
    room.awardedRoundId = undefined;
    startRace(room.race);
    broadcast(room);
    return true;
  };

  const resetRoomRace = (room: Room) => {
    if (room.race.phase !== "results") return false;
    room.race.drivers = room.race.drivers
      .filter((d) => d.connected)
      .map((d) =>
        newDriver(d.id, d.slot, d.name, false, {
          personId: d.personId,
          department: d.department,
          archetype: d.archetype,
        }),
      );
    room.seats = room.seats.filter((seat) => !seat.awaySince);
    room.race.hazards = [];
    room.race.projectiles = [];
    room.race.events = [];
    room.race.phase = "lobby";
    room.race.clock = 0;
    broadcast(room);
    return true;
  };

  return {
    hasRoom: (code: string) => {
      const room = rooms.get(code);
      return Boolean(room && room.expires > Date.now());
    },
    getPublicInfo(code: string) {
      const room = rooms.get(code);
      if (!room || room.expires <= Date.now()) return null;
      return {
        code: room.code,
        activityName: room.activityName ?? "",
        requireRoster: room.requireRoster,
        giftName: room.giftName ?? "",
        winnerCount: room.winnerCount,
        phase: room.race.phase,
        mapId: room.race.mapId,
        itemsEnabled: room.race.itemsEnabled,
        driverCount: room.race.drivers.filter((d) => d.connected && !d.bot)
          .length,
        limit: KART_LIMIT,
      };
    },
    getHostSnapshot(code: string) {
      const room = rooms.get(code);
      if (!room || room.expires <= Date.now()) return null;
      const ranked = ranking(room.race.drivers).map((d, idx) => ({
        rank: idx + 1,
        id: d.id,
        slot: d.slot,
        name: d.name,
        personId: d.personId,
        department: d.department ?? "",
        connected: d.connected,
        bot: d.bot,
        finish: d.finish,
      }));
      return {
        code: room.code,
        hostSecret: room.hostSecret,
        activityId: room.activityId ?? "",
        activityName: room.activityName ?? "",
        requireRoster: room.requireRoster,
        giftId: room.giftId ?? "",
        giftName: room.giftName ?? "",
        winnerCount: room.winnerCount,
        cameraMode: room.cameraMode,
        raceSeq: room.raceSeq,
        awardedRaceSeq: room.awardedRaceSeq ?? null,
        awardedRoundId: room.awardedRoundId ?? null,
        phase: room.race.phase,
        mapId: room.race.mapId,
        itemsEnabled: room.race.itemsEnabled,
        drivers: ranked,
      };
    },
    markAwarded(code: string, raceSeq: number, roundId: string) {
      const room = rooms.get(code);
      if (!room) return;
      room.awardedRaceSeq = raceSeq;
      room.awardedRoundId = roundId;
      broadcast(room);
    },
    create(options?: KartRoomOptions) {
      if (rooms.size >= 24) throw new AppError("游戏房间已满，请稍后再试", 429);
      let code: string;
      do {
        code = randomBytes(5).toString("hex").toUpperCase();
      } while (rooms.has(code));
      const hostSecret = token();
      const winnerCount =
        options?.winnerCount && Number.isInteger(options.winnerCount)
          ? Math.max(1, Math.min(10, options.winnerCount))
          : 1;
      rooms.set(code, {
        code,
        hostSecret,
        expires: Date.now() + ROOM_TTL,
        activityId: options?.activityId,
        activityName: options?.activityName,
        requireRoster: Boolean(options?.requireRoster),
        giftId: options?.giftId,
        giftName: options?.giftName,
        winnerCount,
        cameraMode: "auto",
        raceSeq: 0,
        race: newRace("tideline", true),
        seats: [],
        peers: new Set(),
        inputs: new Map(),
      });
      return { code, hostSecret };
    },
    control(
      code: string,
      input: {
        action: "config" | "start" | "reset" | "camera" | "prize" | "close";
        mapId?: string;
        itemsEnabled?: boolean;
        cameraMode?: string;
        giftId?: string;
        giftName?: string;
        winnerCount?: number;
      },
    ) {
      const room = rooms.get(code);
      if (!room || room.expires <= Date.now())
        throw new AppError("卡丁车房间不存在或已过期，请重新创建房间", 404);
      room.expires = Date.now() + ROOM_TTL;
      switch (input.action) {
        case "config":
          if (room.race.phase !== "lobby")
            throw new AppError("比赛进行中不可切换赛道或道具模式");
          if (input.mapId !== undefined) {
            if (!VALID_MAPS.has(input.mapId))
              throw new AppError("赛道类型无效");
            room.race.mapId = input.mapId as MapId;
            room.race.boxCooldowns = Array(
              totalItemBoxCount(room.race.mapId),
            ).fill(0);
          }
          if (input.itemsEnabled !== undefined) {
            room.race.itemsEnabled = Boolean(input.itemsEnabled);
          }
          broadcast(room);
          break;
        case "camera":
          if (!input.cameraMode || !VALID_CAMERAS.has(input.cameraMode))
            throw new AppError("视角模式无效");
          room.cameraMode = input.cameraMode as StageKartCamera;
          broadcast(room);
          break;
        case "prize":
          room.giftId = input.giftId || undefined;
          room.giftName = input.giftId ? (input.giftName ?? "") : undefined;
          if (input.winnerCount !== undefined) {
            if (
              !Number.isInteger(input.winnerCount) ||
              input.winnerCount < 1 ||
              input.winnerCount > 10
            )
              throw new AppError("获奖名额须为 1–10 的整数");
            room.winnerCount = input.winnerCount;
          }
          broadcast(room);
          break;
        case "start":
          if (room.race.phase !== "lobby")
            throw new AppError("当前不在发车大厅，请先点击再来一局");
          if (!room.race.drivers.some((d) => d.connected))
            throw new AppError("请至少等待 1 位选手扫码入座后再发车");
          startRoomRace(room);
          break;
        case "reset":
          if (room.race.phase !== "results")
            throw new AppError("比赛尚未结束");
          resetRoomRace(room);
          break;
        case "close":
          closeRoom(code, room);
          break;
        default:
          throw new AppError("卡丁车操作无效");
      }
      return this.getHostSnapshot(code);
    },
    attach(server: Server, origin: string) {
      const wss = new WebSocketServer({
        noServer: true,
        maxPayload: 1024,
        perMessageDeflate: false,
      });
      server.on("upgrade", (req, socket, head) => {
        if (
          req.url !== "/kart-socket" ||
          req.headers.origin !== origin ||
          wss.clients.size >= 300
        ) {
          socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
          return;
        }
        wss.handleUpgrade(req, socket, head, (connection) =>
          wss.emit("connection", connection, req),
        );
      });
      wss.on("connection", (socket: WebSocket, req?: { socket?: { remoteAddress?: string } }) => {
        let room: Room | undefined;
        let peer: Peer | undefined;
        let code = "";
        let joining = false;
        const remoteKey = req?.socket?.remoteAddress ?? "unknown";
        const handshake = setTimeout(() => socket.close(1008), 5000);
        const reject = (error: string) => {
          transmit(socket, { type: "error", error });
          socket.close(1008);
        };
        socket.on("error", () => socket.terminate());
        socket.on("message", async (raw, binary) => {
          if (binary) return socket.close(1003);
          let msg;
          try {
            msg = JSON.parse(raw.toString());
          } catch {
            return socket.close(1007);
          }
          if (!msg || typeof msg !== "object") return socket.close(1007);
          if (!peer) {
            if (joining) return;
            if (msg.type !== "join" || typeof msg.code !== "string")
              return reject("请重新扫描大屏二维码");
            joining = true;
            try {
              code = msg.code;
              room = rooms.get(code);
              if (!room || room.expires <= Date.now())
                return reject("房间已结束，请扫描最新二维码");
              const host =
                typeof msg.secret === "string" &&
                msg.secret === room.hostSecret;
              let seat = room.seats.find(
                (candidate) => candidate.secret === msg.secret,
              );
              if (!host && !seat) {
                if (msg.secret) return reject("车手席位已释放，请重新加入");
                if (room.race.phase !== "lobby")
                  return reject("比赛已开始，请等下一局");
                const rawName =
                  typeof msg.name === "string" ? msg.name.trim() : "";
                if (
                  !rawName ||
                  [...rawName].length > 16 ||
                  /[\p{Cc}\p{Cf}]/u.test(rawName)
                )
                  return reject("姓名/昵称须为 1 至 16 个可见字符");

                let displayName = rawName;
                let personId: string | undefined;
                let department: string | undefined;

                if (room.requireRoster && room.activityId && config?.verifyRoster) {
                  const nowTs = Date.now();
                  for (const [k, v] of rosterAttempts)
                    if (v.until < nowTs) rosterAttempts.delete(k);
                  const bucket = rosterAttempts.get(remoteKey) ?? {
                    n: 0,
                    until: nowTs + 60_000,
                  };
                  if (bucket.n >= 40)
                    return reject("尝试过于频繁，请 1 分钟后再试");
                  bucket.n++;
                  rosterAttempts.set(remoteKey, bucket);

                  const identifier =
                    typeof msg.identifier === "string"
                      ? msg.identifier.trim()
                      : "";
                  const verified = await config.verifyRoster(
                    room.activityId,
                    rawName,
                    identifier || undefined,
                  );
                  if (socket.readyState !== WebSocket.OPEN) return;
                  if (!verified.ok) return reject(verified.error);
                  if (
                    room.race.drivers.some(
                      (d) => d.personId && d.personId === verified.personId,
                    )
                  )
                    return reject("你已在参赛席位中，请勿重复加入");
                  displayName = verified.name;
                  personId = verified.personId;
                  department = verified.department;
                } else if ([...rawName].length > 12) {
                  return reject("昵称须为 1 至 12 个可见字符");
                }

                if (room.race.phase !== "lobby")
                  return reject("比赛已开始，请等下一局");
                const slot = Array.from({ length: KART_LIMIT }, (_, i) => i).find(
                  (i) => !room?.race.drivers.some((driver) => driver.slot === i),
                );
                if (slot === undefined) return reject("本局 10 个车手位已满");
                seat = {
                  id: token(),
                  secret: token(),
                  awaySince: 0,
                  personId,
                  department,
                };
                const archetype: KartArchetype =
                  typeof msg.archetype === "string" &&
                  VALID_ARCHETYPES.has(msg.archetype)
                    ? (msg.archetype as KartArchetype)
                    : "balanced";
                room.seats.push(seat);
                room.race.drivers.push(
                  newDriver(seat.id, slot, displayName, false, {
                    personId,
                    department,
                    archetype,
                  }),
                );
              }
              const id = host ? `host:${token()}` : (seat?.id ?? "host");
              if (!host) {
                for (const old of room.peers) {
                  if (old.id !== id) continue;
                  room.peers.delete(old);
                  old.socket.close(4001, "replaced");
                }
              }
              const driver = room.race.drivers.find((entry) => entry.id === id);
              if (driver && seat) {
                driver.connected = true;
                seat.awaySince = 0;
                room.inputs.set(id, { ...NEUTRAL });
              }
              peer = { socket, host, id, inputAt: Date.now(), count: 0 };
              room.peers.add(peer);
              clearTimeout(handshake);
              transmit(socket, { type: "joined", id, secret: seat?.secret });
              broadcast(room);
              return;
            } finally {
              joining = false;
            }
          }
          if (!room) return;
          const now = Date.now();
          if (now - peer.inputAt >= 1000) {
            peer.count = 0;
            peer.inputAt = now;
          }
          if (++peer.count > 90) return socket.close(1008);
          if (peer.host && msg.type === "close") {
            closeRoom(code, room);
            return;
          }
          if (
            peer.host &&
            msg.type === "config" &&
            room.race.phase === "lobby"
          ) {
            if (typeof msg.mapId === "string" && VALID_MAPS.has(msg.mapId)) {
              room.race.mapId = msg.mapId as MapId;
              room.race.boxCooldowns = Array(
                totalItemBoxCount(room.race.mapId),
              ).fill(0);
            }
            if (typeof msg.itemsEnabled === "boolean") {
              room.race.itemsEnabled = msg.itemsEnabled;
            }
            broadcast(room);
            return;
          }
          if (peer.host && msg.type === "start") {
            startRoomRace(room);
          }
          if (peer.host && msg.type === "reset") {
            resetRoomRace(room);
          }
          if (
            !peer.host &&
            msg.type === "input" &&
            typeof msg.steer === "number" &&
            Number.isFinite(msg.steer) &&
            typeof msg.boost === "boolean"
          ) {
            const clampedSteer = Math.max(-1, Math.min(1, msg.steer));
            const prev = room.inputs.get(peer.id) ?? NEUTRAL;
            const attack =
              msg.attack === -1 || msg.attack === 1 || msg.attack === 2
                ? (msg.attack as -1 | 1 | 2)
                : (prev.attack ?? 0);
            const useItem = Boolean(msg.useItem) || Boolean(prev.useItem);
            room.inputs.set(peer.id, {
              steer: Math.round(clampedSteer * 100) / 100,
              boost: msg.boost,
              drift: Boolean(msg.drift),
              attack,
              useItem,
            });
          }
        });
        socket.on("close", () => {
          clearTimeout(handshake);
          if (!room || !peer || !room.peers.delete(peer)) return;
          const seat = room.seats.find(
            (candidate) => candidate.id === peer?.id,
          );
          const driver = room.race.drivers.find(
            (entry) => entry.id === peer?.id,
          );
          if (seat && driver) {
            seat.awaySince = Date.now();
            driver.connected = false;
            room.inputs.delete(driver.id);
            broadcast(room);
          }
        });
      });
      let tick = 0;
      let previous = performance.now();
      // 30Hz physics simulation; adaptive broadcast: 30Hz for <=6 peers, 20Hz for 7-11 peers (fits 3Mbps!)
      const timer = setInterval(() => {
        const now = performance.now();
        const dt = Math.min(0.08, (now - previous) / 1000);
        previous = now;
        tick++;
        for (const [code, room] of rooms) {
          if (tick % 90 === 0) {
            if (Date.now() >= room.expires) {
              closeRoom(code, room);
              continue;
            }
            if (room.race.phase === "lobby") {
              const expired = new Set(
                room.seats
                  .filter(
                    (seat) =>
                      seat.awaySince &&
                      Date.now() - seat.awaySince > RELEASE_SEAT_AFTER,
                  )
                  .map((seat) => seat.id),
              );
              if (expired.size) {
                room.seats = room.seats.filter((seat) => !expired.has(seat.id));
                room.race.drivers = room.race.drivers.filter(
                  (d) => !expired.has(d.id),
                );
                broadcast(room);
              }
            }
          }
          if (
            room.race.phase === "countdown" ||
            room.race.phase === "running"
          ) {
            const prevEventId = room.race.events[0]?.id ?? 0;
            const prevPhase = room.race.phase;
            advanceRace(room.race, room.inputs, dt);
            for (const input of room.inputs.values()) {
              if (input.attack) input.attack = 0;
              if (input.useItem) input.useItem = false;
            }
            const hasNewEvent = (room.race.events[0]?.id ?? 0) !== prevEventId;
            const sendThisTick = room.peers.size <= 6 || tick % 3 !== 0;
            if (room.race.phase !== prevPhase) {
              broadcast(room);
            } else if (sendThisTick || hasNewEvent) {
              broadcastTick(room);
            }
          }
        }
      }, 1000 / 30);
      const alive = new WeakSet<WebSocket>();
      wss.on("connection", (socket: WebSocket) => {
        alive.add(socket);
        socket.on("pong", () => alive.add(socket));
      });
      const heartbeat = setInterval(() => {
        for (const socket of wss.clients) {
          if (!alive.delete(socket)) socket.terminate();
          else if (socket.readyState === WebSocket.OPEN) socket.ping();
        }
      }, 12_000);
      timer.unref();
      heartbeat.unref();
      return () => {
        clearInterval(timer);
        clearInterval(heartbeat);
        for (const socket of wss.clients) socket.terminate();
        wss.close();
      };
    },
  };
}
export type KartRooms = ReturnType<typeof createKartRooms>;
