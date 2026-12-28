export const KART_LIMIT = 10;
export const KART_LAPS = 3;
export const TRACK_LENGTH = 620;
export const ROAD_HALF = 5.6;
export const WALL_HALF = 6.75;
export const RACE_SECONDS = 75;

export const KART_COLORS = [
  0xe52521, // 经典跑跑红 (尖峰/棉花糖红)
  0x00a8ff, // 暴烈极光蓝
  0xffb800, // 合金黄金
  0x7c3aed, // 暗夜电紫
  0x10b981, // 疾风翡翠绿
  0xf43f5e, // 烈焰玫红
  0x2563eb, // 皇家赛车蓝
  0xf97316, // 迈凯伦橘
  0x84cc16, // 荧光竞速绿
  0xf1f5f9, // 极速珍珠白
];

export type MapId = "tideline" | "metro" | "desert" | "glacier";

export type TrackRamp = {
  distance: number;
  lane: number;
  width: number;
  power: number;
};

export type TrackSlowZone = {
  distance: number;
  lane: number;
  width: number;
  length: number;
  kind: "sand" | "ice";
};

export type TrackMapConfig = {
  id: MapId;
  badge: string;
  difficulty: string;
  stars: number;
  name: string;
  subtitle: string;
  length: number;
  laps: number;
  roadHalf: number;
  wallHalf: number;
  grip: number; // 1.0 = dry asphalt, < 0.75 = icy drift surface
  points: readonly (readonly [number, number])[];
  boostPads: readonly { distance: number; lane: number }[];
  ramps: readonly TrackRamp[];
  slowZones: readonly TrackSlowZone[];
  itemBoxDistances: readonly number[];
};

export type KartArchetype = "balanced" | "drift" | "brawler";

export const KART_ARCHETYPES: Record<
  KartArchetype,
  {
    name: string;
    short: string;
    icon: string;
    desc: string;
    topSpeedBonus: number;
    driftChargeMult: number;
    miniBoostBonus: number;
    gripBonus: number;
    meleeRangeBonus: number;
    meleeCooldown: number;
    shieldBonus: number;
  }
> = {
  balanced: {
    name: "尖峰极速",
    short: "极速型",
    icon: "⚡",
    desc: "直道极速更高，冲刺后劲十足",
    topSpeedBonus: 1.8,
    driftChargeMult: 1.0,
    miniBoostBonus: 0,
    gripBonus: 0.04,
    meleeRangeBonus: 0,
    meleeCooldown: 1.18,
    shieldBonus: 0,
  },
  drift: {
    name: "棉花糖漂移",
    short: "漂移型",
    icon: "🌀",
    desc: "漂移集气 +28%，小喷更长，弯道之王",
    topSpeedBonus: 0.2,
    driftChargeMult: 1.28,
    miniBoostBonus: 0.25,
    gripBonus: 0.14,
    meleeRangeBonus: 0,
    meleeCooldown: 1.2,
    shieldBonus: 0,
  },
  brawler: {
    name: "暴烈铁拳",
    short: "踢打型",
    icon: "🥊",
    desc: "踢打距离更远、冷却更短，护盾更持久",
    topSpeedBonus: 0.6,
    driftChargeMult: 1.04,
    miniBoostBonus: 0.05,
    gripBonus: 0.06,
    meleeRangeBonus: 0.85,
    meleeCooldown: 0.86,
    shieldBonus: 1.2,
  },
};

export const TRACK_POINTS = [
  [-64, 46],
  [4, 46],
  [67, 45],
  [92, 23],
  [86, -7],
  [47, -12],
  [28, -34],
  [9, -64],
  [-34, -69],
  [-75, -55],
  [-100, -23],
  [-106, 16],
] as const;

export const BOOST_PADS = [
  { distance: 86, lane: -1.6 },
  { distance: 224, lane: 1.5 },
  { distance: 374, lane: -1.2 },
  { distance: 526, lane: 0.8 },
] as const;

export const TRACK_MAPS: readonly TrackMapConfig[] = [
  {
    id: "tideline",
    badge: "01",
    difficulty: "★★ 极速入门",
    stars: 2,
    name: "潮汐高速环岛",
    subtitle: "海岸斜拉桥 · 2处飞跃跳台",
    length: 620,
    laps: 3,
    roadHalf: 5.6,
    wallHalf: 6.75,
    grip: 1.0,
    points: TRACK_POINTS,
    boostPads: BOOST_PADS,
    ramps: [
      { distance: 176, lane: -0.6, width: 4.4, power: 11.4 },
      { distance: 478, lane: 0.8, width: 4.4, power: 12.0 },
    ],
    slowZones: [],
    itemBoxDistances: [130, 285, 440, 565],
  },
  {
    id: "metro",
    badge: "02",
    difficulty: "★★★ 进阶连弯",
    stars: 3,
    name: "城镇霓虹高速",
    subtitle: "赛博霓虹隧道 · 发卡S弯连漂",
    length: 740,
    laps: 3,
    roadHalf: 5.65,
    wallHalf: 6.85,
    grip: 1.04,
    points: [
      [-92, 54],
      [0, 54],
      [92, 54],
      [118, 28],
      [108, -4],
      [64, -8],
      [52, -32],
      [94, -52],
      [76, -80],
      [18, -76],
      [-10, -48],
      [-56, -78],
      [-106, -54],
      [-116, 12],
    ],
    boostPads: [
      { distance: 80, lane: 0 },
      { distance: 185, lane: -1.9 },
      { distance: 325, lane: 1.8 },
      { distance: 465, lane: -1.5 },
      { distance: 590, lane: 0.5 },
      { distance: 682, lane: 0 },
    ],
    ramps: [
      { distance: 230, lane: 0, width: 4.6, power: 12.4 },
      { distance: 392, lane: -1.2, width: 4.3, power: 11.8 },
      { distance: 625, lane: 0.6, width: 4.6, power: 12.8 },
    ],
    slowZones: [
      { distance: 356, lane: 2.2, width: 3.0, length: 14, kind: "sand" },
    ],
    itemBoxDistances: [120, 265, 420, 555, 655],
  },
  {
    id: "desert",
    badge: "03",
    difficulty: "★★★★ 峡谷险道",
    stars: 4,
    name: "沙漠金字塔峡谷",
    subtitle: "窄道发卡连弯 · 流沙陷阱+大跳台",
    length: 720,
    laps: 3,
    roadHalf: 5.3,
    wallHalf: 6.45,
    grip: 0.84,
    points: [
      [-76, 58],
      [8, 56],
      [84, 50],
      [110, 22],
      [66, 8],
      [104, -22],
      [82, -56],
      [36, -42],
      [22, -78],
      [-34, -76],
      [-54, -44],
      [-96, -68],
      [-114, -26],
      [-78, -2],
      [-108, 30],
    ],
    boostPads: [
      { distance: 92, lane: 1.2 },
      { distance: 235, lane: -1.6 },
      { distance: 385, lane: 1.4 },
      { distance: 520, lane: -1.3 },
      { distance: 645, lane: 0 },
    ],
    ramps: [
      { distance: 186, lane: 0.8, width: 4.4, power: 12.2 },
      { distance: 344, lane: -0.9, width: 4.3, power: 12.8 },
      { distance: 565, lane: 0, width: 4.6, power: 12.6 },
    ],
    slowZones: [
      { distance: 270, lane: 1.9, width: 3.1, length: 16, kind: "sand" },
      { distance: 482, lane: -1.8, width: 3.2, length: 16, kind: "sand" },
    ],
    itemBoxDistances: [145, 305, 455, 605],
  },
  {
    id: "glacier",
    badge: "04",
    difficulty: "★★★★★ 车神试炼",
    stars: 5,
    name: "冰川极光雪山",
    subtitle: "高难16弯冰道 · 暗冰甩尾+极光飞桥",
    length: 700,
    laps: 3,
    roadHalf: 5.15,
    wallHalf: 6.3,
    grip: 0.58,
    points: [
      [-74, 54],
      [16, 54],
      [94, 46],
      [116, 18],
      [74, 6],
      [114, -24],
      [82, -62],
      [34, -44],
      [18, -82],
      [-28, -78],
      [-44, -42],
      [-86, -72],
      [-118, -36],
      [-82, -10],
      [-116, 16],
      [-102, 44],
    ],
    boostPads: [
      { distance: 84, lane: -1.4 },
      { distance: 220, lane: 1.5 },
      { distance: 370, lane: 0 },
      { distance: 515, lane: -1.5 },
      { distance: 625, lane: 1.0 },
    ],
    ramps: [
      { distance: 170, lane: 0, width: 4.4, power: 12.4 },
      { distance: 332, lane: -1.0, width: 4.2, power: 12.9 },
      { distance: 552, lane: 0.7, width: 4.4, power: 12.6 },
    ],
    slowZones: [
      { distance: 255, lane: -1.6, width: 3.0, length: 15, kind: "ice" },
      { distance: 430, lane: 1.7, width: 3.1, length: 16, kind: "ice" },
      { distance: 590, lane: -1.4, width: 2.9, length: 14, kind: "ice" },
    ],
    itemBoxDistances: [135, 295, 455, 578],
  },
] as const;

export function getMapConfig(mapId: MapId = "tideline"): TrackMapConfig {
  return TRACK_MAPS.find((m) => m.id === mapId) ?? TRACK_MAPS[0];
}

export type TrackSample = {
  x: number;
  y: number;
  z: number;
  tx: number;
  tz: number;
  rx: number;
  rz: number;
  curvature: number;
  slope: number;
};

type MapLut = {
  length: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  tx: Float32Array;
  tz: Float32Array;
  curv: Float32Array;
  slope: Float32Array;
};

function trackElevationAt(mapId: MapId, t: number): number {
  // Smooth periodic window: guaranteed y = 0 and slope = 0 at start/finish straight (t = 0, 1)
  const s = Math.sin(Math.PI * t);
  const env = s * s;
  if (mapId === "metro") {
    return env * (4.2 + 3.0 * Math.sin(Math.PI * 3 * t - 0.35));
  }
  if (mapId === "desert") {
    return env * (3.1 + 2.6 * Math.sin(Math.PI * 6 * t));
  }
  if (mapId === "glacier") {
    return env * (4.6 + 3.2 * Math.cos(Math.PI * 4 * t - 0.55));
  }
  // tideline: gentle coastal overpass & rolling waves
  return env * (2.5 + 1.65 * Math.sin(Math.PI * 4 * t));
}

const LUT_SIZE = 1024;
const mapLuts = new Map<MapId, MapLut>();

function buildMapLut(cfg: TrackMapConfig): MapLut {
  const pts = cfg.points;
  const n = pts.length;
  const rawSteps = 2048;
  const rawX = new Float32Array(rawSteps + 1);
  const rawZ = new Float32Array(rawSteps + 1);
  const cumLen = new Float32Array(rawSteps + 1);

  const distPow = (ax: number, az: number, bx: number, bz: number) => {
    const d2 = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
    return Math.max(1e-4, Math.pow(d2, 0.25));
  };

  for (let i = 0; i < rawSteps; i++) {
    const u = (i / rawSteps) * n;
    const seg = Math.floor(u) % n;
    const localT = u - Math.floor(u);
    const p0 = pts[(seg - 1 + n) % n];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % n];
    const p3 = pts[(seg + 2) % n];

    const t0 = 0;
    const t1 = t0 + distPow(p0[0], p0[1], p1[0], p1[1]);
    const t2 = t1 + distPow(p1[0], p1[1], p2[0], p2[1]);
    const t3 = t2 + distPow(p2[0], p2[1], p3[0], p3[1]);
    const t = t1 + (t2 - t1) * localT;

    const lerp2 = (
      ax: number,
      az: number,
      bx: number,
      bz: number,
      ta: number,
      tb: number,
    ): [number, number] => {
      const w = (t - ta) / (tb - ta);
      return [ax + (bx - ax) * w, az + (bz - az) * w];
    };
    const [a1x, a1z] = lerp2(p0[0], p0[1], p1[0], p1[1], t0, t1);
    const [a2x, a2z] = lerp2(p1[0], p1[1], p2[0], p2[1], t1, t2);
    const [a3x, a3z] = lerp2(p2[0], p2[1], p3[0], p3[1], t2, t3);
    const [b1x, b1z] = lerp2(a1x, a1z, a2x, a2z, t0, t2);
    const [b2x, b2z] = lerp2(a2x, a2z, a3x, a3z, t1, t3);
    const [cx, cz] = lerp2(b1x, b1z, b2x, b2z, t1, t2);
    rawX[i] = cx;
    rawZ[i] = cz;
    if (i > 0) {
      cumLen[i] =
        cumLen[i - 1] + Math.hypot(cx - rawX[i - 1], cz - rawZ[i - 1]);
    }
  }
  rawX[rawSteps] = rawX[0];
  rawZ[rawSteps] = rawZ[0];
  cumLen[rawSteps] =
    cumLen[rawSteps - 1] +
    Math.hypot(
      rawX[rawSteps] - rawX[rawSteps - 1],
      rawZ[rawSteps] - rawZ[rawSteps - 1],
    );

  const lutX = new Float32Array(LUT_SIZE);
  const lutY = new Float32Array(LUT_SIZE);
  const lutZ = new Float32Array(LUT_SIZE);
  const lutTx = new Float32Array(LUT_SIZE);
  const lutTz = new Float32Array(LUT_SIZE);
  const lutCurv = new Float32Array(LUT_SIZE);
  const lutSlope = new Float32Array(LUT_SIZE);

  const totalLen = cumLen[rawSteps];
  let cursor = 0;
  for (let i = 0; i < LUT_SIZE; i++) {
    const fracLoop = i / LUT_SIZE;
    const targetLen = fracLoop * totalLen;
    while (cursor < rawSteps - 1 && cumLen[cursor + 1] < targetLen) cursor++;
    const segLen = Math.max(1e-6, cumLen[cursor + 1] - cumLen[cursor]);
    const frac = (targetLen - cumLen[cursor]) / segLen;
    lutX[i] = rawX[cursor] + (rawX[cursor + 1] - rawX[cursor]) * frac;
    lutY[i] = trackElevationAt(cfg.id, fracLoop);
    lutZ[i] = rawZ[cursor] + (rawZ[cursor + 1] - rawZ[cursor]) * frac;
  }

  const ds = cfg.length / LUT_SIZE;
  for (let i = 0; i < LUT_SIZE; i++) {
    const prev = (i - 1 + LUT_SIZE) % LUT_SIZE;
    const next = (i + 1) % LUT_SIZE;
    const dx = lutX[next] - lutX[prev];
    const dz = lutZ[next] - lutZ[prev];
    const len = Math.hypot(dx, dz) || 1;
    lutTx[i] = dx / len;
    lutTz[i] = dz / len;
    lutSlope[i] = (lutY[next] - lutY[prev]) / (2 * ds);
  }
  for (let i = 0; i < LUT_SIZE; i++) {
    const prev = (i - 3 + LUT_SIZE) % LUT_SIZE;
    const next = (i + 3) % LUT_SIZE;
    const dtx = (lutTx[next] - lutTx[prev]) / (6 * ds);
    const dtz = (lutTz[next] - lutTz[prev]) / (6 * ds);
    const rx = -lutTz[i];
    const rz = lutTx[i];
    lutCurv[i] = dtx * rx + dtz * rz;
  }

  return {
    length: cfg.length,
    x: lutX,
    y: lutY,
    z: lutZ,
    tx: lutTx,
    tz: lutTz,
    curv: lutCurv,
    slope: lutSlope,
  };
}

for (const cfg of TRACK_MAPS) {
  mapLuts.set(cfg.id, buildMapLut(cfg));
}

export const trackFraction = (distance: number, mapId: MapId = "tideline") => {
  const len = mapLuts.get(mapId)?.length ?? TRACK_LENGTH;
  return (((distance / len) % 1) + 1) % 1;
};

export function sampleTrack(
  distance: number,
  out?: TrackSample,
  mapId: MapId = "tideline",
): TrackSample {
  const lut = mapLuts.get(mapId) ?? mapLuts.get("tideline")!;
  const f = ((((distance / lut.length) % 1) + 1) % 1) * LUT_SIZE;
  const i0 = Math.floor(f) % LUT_SIZE;
  const i1 = (i0 + 1) % LUT_SIZE;
  const w = f - Math.floor(f);

  const x = lut.x[i0] + (lut.x[i1] - lut.x[i0]) * w;
  const y = lut.y[i0] + (lut.y[i1] - lut.y[i0]) * w;
  const z = lut.z[i0] + (lut.z[i1] - lut.z[i0]) * w;
  const txRaw = lut.tx[i0] + (lut.tx[i1] - lut.tx[i0]) * w;
  const tzRaw = lut.tz[i0] + (lut.tz[i1] - lut.tz[i0]) * w;
  const tLen = Math.hypot(txRaw, tzRaw) || 1;
  const tx = txRaw / tLen;
  const tz = tzRaw / tLen;
  // Right-handed Three.js: Forward (tx, 0, tz) x Up (0, 1, 0) = (-tz, 0, tx)
  const rx = -tz;
  const rz = tx;
  const curvature = lut.curv[i0] + (lut.curv[i1] - lut.curv[i0]) * w;
  const slope = lut.slope[i0] + (lut.slope[i1] - lut.slope[i0]) * w;

  if (out) {
    out.x = x;
    out.y = y;
    out.z = z;
    out.tx = tx;
    out.tz = tz;
    out.rx = rx;
    out.rz = rz;
    out.curvature = curvature;
    out.slope = slope;
    return out;
  }
  return { x, y, z, tx, tz, rx, rz, curvature, slope };
}

// =========================================================
// KartRider Items & Road-Rash Melee Combat Types
// =========================================================
export type ItemType =
  | "missile"
  | "waterfly"
  | "shield"
  | "banana"
  | "magnet"
  | "lightning"
  | "super_nitro"
  | "emp";

export const ITEM_META: Record<
  ItemType,
  { name: string; icon: string; color: string; desc: string }
> = {
  missile: {
    name: "追踪导弹",
    icon: "🚀",
    color: "#ef4444",
    desc: "锁定前方车手轰飞停顿",
  },
  waterfly: {
    name: "水苍蝇",
    icon: "💧",
    color: "#06b6d4",
    desc: "将前一名对手困入水泡浮空",
  },
  shield: {
    name: "黄金护盾",
    icon: "🛡️",
    color: "#f59e0b",
    desc: "格挡一切攻击并反获加速",
  },
  banana: {
    name: "香蕉皮",
    icon: "🍌",
    color: "#eab308",
    desc: "放置打滑陷阱，还可拦截导弹",
  },
  magnet: {
    name: "磁铁吸盘",
    icon: "🧲",
    color: "#ec4899",
    desc: "吸附前车获得极速拉近",
  },
  lightning: {
    name: "天降闪电",
    icon: "⚡",
    color: "#a855f7",
    desc: "雷击所有领先车手使其停顿",
  },
  super_nitro: {
    name: "黄金氮气",
    icon: "🔥",
    color: "#f97316",
    desc: "满能量极速超级喷射",
  },
  emp: {
    name: "电磁冲击波",
    icon: "💥",
    color: "#22d3ee",
    desc: "震飞周围15米所有对手并清场",
  },
};

export type Hazard = {
  id: number;
  kind: "banana";
  ownerId: string;
  distance: number;
  lane: number;
  ttl: number;
};

export type Projectile = {
  id: number;
  kind: "missile" | "waterfly";
  ownerId: string;
  targetId: string;
  distance: number;
  lane: number;
  speed: number;
  ttl: number;
};

export type RaceEvent = {
  id: number;
  text: string;
  kind: "kick" | "item" | "shield" | "lightning" | "ko" | "trick";
  at: number;
};

export const ITEM_BOX_LANES = [-3.6, -1.2, 1.2, 3.6] as const;

export type KartInput = {
  /** Continuous steering in [-1, 1]: -1 = full left, +1 = full right */
  steer: number;
  boost: boolean;
  drift?: boolean;
  /** -1 = left kick/punch, 1 = right kick/punch, 2 = auto-target nearest rival */
  attack?: -1 | 0 | 1 | 2;
  useItem?: boolean;
};

export const NEUTRAL: KartInput = {
  steer: 0,
  boost: false,
  drift: false,
  attack: 0,
  useItem: false,
};

export type Driver = {
  id: string;
  slot: number;
  name: string;
  archetype: KartArchetype;
  personId?: string;
  department?: string;
  connected: boolean;
  bot: boolean;
  distance: number;
  lane: number;
  y: number;
  vy: number;
  lateralSpeed: number;
  steerAngle: number;
  spinAngle: number;
  spinVel: number;
  speed: number;
  energy: number;
  boosting: boolean;
  drifting: boolean;
  driftCharge: number;
  driftTier: 0 | 1 | 2 | 3;
  miniBoost: number;
  cwwWindow: number;
  cwwTimer: number;
  slipstreamTimer: number;
  slipstreaming: boolean;
  airTrickReady: boolean;
  airTrickDone: boolean;
  rocketStartReady: boolean;
  lastStruggleSteer: number;
  wallHit: number;
  // Combat & KartRider Item States
  items: ItemType[];
  attackTimer: number;
  attackCooldown: number;
  attackSide: -1 | 1;
  attackKind: "kick" | "punch";
  stunTimer: number;
  waterTimer: number;
  shieldTimer: number;
  magnetTimer: number;
  magnetTargetId: string;
  lightningTimer: number;
  superNitroTimer: number;
  empTimer: number;
  hitFlash: number;
  // Match highlight stats (for Party Awards!)
  koCount: number;
  trickCount: number;
  driftCount: number;
  hitsTaken: number;
  finish: number | null;
};

export type Race = {
  phase: "lobby" | "countdown" | "running" | "results";
  mapId: MapId;
  itemsEnabled: boolean;
  clock: number;
  drivers: Driver[];
  hazards: Hazard[];
  projectiles: Projectile[];
  boxCooldowns: number[];
  events: RaceEvent[];
  nextSeq: number;
};

export function totalItemBoxCount(mapId: MapId = "tideline") {
  return getMapConfig(mapId).itemBoxDistances.length * ITEM_BOX_LANES.length;
}

export const newRace = (
  mapId: MapId = "tideline",
  itemsEnabled = true,
): Race => ({
  phase: "lobby",
  mapId,
  itemsEnabled,
  clock: 0,
  drivers: [],
  hazards: [],
  projectiles: [],
  boxCooldowns: Array(totalItemBoxCount(mapId)).fill(0),
  events: [],
  nextSeq: 1,
});

export function newDriver(
  id: string,
  slot: number,
  name: string,
  bot = false,
  meta?: { personId?: string; department?: string; archetype?: KartArchetype },
): Driver {
  return {
    id,
    slot,
    name,
    archetype: meta?.archetype ?? "balanced",
    ...(meta?.personId ? { personId: meta.personId } : {}),
    ...(meta?.department ? { department: meta.department } : {}),
    bot,
    connected: true,
    speed: 0,
    energy: 1,
    boosting: false,
    drifting: false,
    driftCharge: 0,
    driftTier: 0,
    miniBoost: 0,
    cwwWindow: 0,
    cwwTimer: 0,
    slipstreamTimer: 0,
    slipstreaming: false,
    airTrickReady: false,
    airTrickDone: false,
    rocketStartReady: false,
    lastStruggleSteer: 0,
    wallHit: 0,
    y: 0,
    vy: 0,
    lateralSpeed: 0,
    steerAngle: 0,
    spinAngle: 0,
    spinVel: 0,
    items: [],
    attackTimer: 0,
    attackCooldown: 0,
    attackSide: 1,
    attackKind: "kick",
    stunTimer: 0,
    waterTimer: 0,
    shieldTimer: 0,
    magnetTimer: 0,
    magnetTargetId: "",
    lightningTimer: 0,
    superNitroTimer: 0,
    empTimer: 0,
    hitFlash: 0,
    koCount: 0,
    trickCount: 0,
    driftCount: 0,
    hitsTaken: 0,
    finish: null,
    distance: -Math.floor(slot / 3) * 4.4 - 2.2,
    lane: ((slot % 3) - 1) * 2.8,
  };
}

export function startRace(race: Race) {
  race.drivers = race.drivers.map(
    ({ id, slot, name, bot, connected, personId, department, archetype }) => ({
      ...newDriver(id, slot, name, bot, { personId, department, archetype }),
      connected,
    }),
  );
  race.hazards = [];
  race.projectiles = [];
  race.boxCooldowns = Array(totalItemBoxCount(race.mapId)).fill(0);
  race.events = [];
  race.phase = "countdown";
  race.clock = 3;
}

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

function pushEvent(
  race: Race,
  text: string,
  kind: RaceEvent["kind"],
) {
  race.events.unshift({ id: race.nextSeq++, text, kind, at: race.clock });
  if (race.events.length > 4) race.events.length = 4;
}

// Deterministic pseudo-random roll for KartRider rubber-banding item table
function rollKartItem(rankIndex: number, total: number, seed: number): ItemType {
  const ratio = total <= 1 ? 0.5 : rankIndex / (total - 1); // 0 = 1st place, 1 = last
  const r = Math.abs(Math.sin(seed * 12.9898 + rankIndex * 78.233) * 43758.5453) % 1;
  if (ratio <= 0.25) {
    // Leader pool: defensive, traps & close-range EMP
    if (r < 0.38) return "shield";
    if (r < 0.72) return "banana";
    if (r < 0.88) return "emp";
    return "super_nitro";
  }
  if (ratio <= 0.65) {
    // Mid-pack combat pool
    if (r < 0.21) return "missile";
    if (r < 0.40) return "waterfly";
    if (r < 0.56) return "emp";
    if (r < 0.70) return "magnet";
    if (r < 0.83) return "shield";
    if (r < 0.92) return "banana";
    return "super_nitro";
  }
  // Trailing comeback pool!
  if (r < 0.25) return "super_nitro";
  if (r < 0.46) return "lightning";
  if (r < 0.66) return "magnet";
  if (r < 0.80) return "waterfly";
  if (r < 0.92) return "missile";
  return "emp";
}

export function findIncomingThreat(
  race: Race,
  driverId: string,
): { kind: "missile" | "waterfly"; distanceAway: number } | null {
  const me = race.drivers.find((d) => d.id === driverId);
  if (!me || me.finish !== null) return null;
  let closest: { kind: "missile" | "waterfly"; distanceAway: number } | null = null;
  for (const pr of race.projectiles) {
    if (pr.targetId !== driverId) continue;
    const dist = Math.max(0, me.distance - pr.distance);
    if (!closest || dist < closest.distanceAway) {
      closest = { kind: pr.kind, distanceAway: dist };
    }
  }
  return closest;
}

export function findMeleeTarget(
  race: Race,
  actor: Driver,
  reqSide: -1 | 1 | 2 = 2,
): { target: Driver; side: -1 | 1 } | null {
  const arch = KART_ARCHETYPES[actor.archetype ?? "balanced"];
  const maxDd = 4.15 + arch.meleeRangeBonus;
  const maxDl = 3.8 + arch.meleeRangeBonus * 0.7;
  let nearest: Driver | null = null;
  let bestScore = Infinity;
  let side: -1 | 1 = reqSide === -1 ? -1 : 1;

  for (const rival of race.drivers) {
    if (rival.id === actor.id || rival.finish !== null || !rival.connected)
      continue;
    const dd = Math.abs(rival.distance - actor.distance);
    const dl = rival.lane - actor.lane;
    if (dd < maxDd && Math.abs(dl) < maxDl) {
      if (
        reqSide === 2 ||
        (reqSide === -1 && dl <= 0.45) ||
        (reqSide === 1 && dl >= -0.45)
      ) {
        const score = dd + Math.abs(dl);
        if (score < bestScore) {
          bestScore = score;
          nearest = rival;
          if (reqSide === 2) side = dl >= 0 ? 1 : -1;
        }
      }
    }
  }
  return nearest ? { target: nearest, side } : null;
}

export type PartyAward = {
  driverId: string;
  driverName: string;
  slot: number;
  title: string;
  icon: string;
  detail: string;
};

export function computePartyAwards(drivers: Driver[]): PartyAward[] {
  if (drivers.length === 0) return [];
  const awards: PartyAward[] = [];
  const pickTop = (
    fn: (d: Driver) => number,
    minVal: number,
  ): Driver | null => {
    let best: Driver | null = null;
    let bestVal = minVal - 1;
    for (const d of drivers) {
      const v = fn(d);
      if (v >= minVal && v > bestVal) {
        bestVal = v;
        best = d;
      }
    }
    return best;
  };
  const koKing = pickTop((d) => d.koCount, 1);
  if (koKing) {
    awards.push({
      driverId: koKing.id,
      driverName: koKing.name,
      slot: koKing.slot,
      title: "街头铁拳王",
      icon: "🥊",
      detail: `${koKing.koCount} 次击倒/撞墙 K.O.`,
    });
  }
  const driftKing = pickTop((d) => d.driftCount, 2);
  if (driftKing) {
    awards.push({
      driverId: driftKing.id,
      driverName: driftKing.name,
      slot: driftKing.slot,
      title: "秋名山车神",
      icon: "🌀",
      detail: `${driftKing.driftCount} 次完美漂移喷射`,
    });
  }
  const trickKing = pickTop((d) => d.trickCount, 1);
  if (trickKing) {
    awards.push({
      driverId: trickKing.id,
      driverName: trickKing.name,
      slot: trickKing.slot,
      title: "空中特技飞人",
      icon: "🦅",
      detail: `${trickKing.trickCount} 次飞跃特技落地喷`,
    });
  }
  const magnetVictim = pickTop((d) => d.hitsTaken, 2);
  if (magnetVictim) {
    awards.push({
      driverId: magnetVictim.id,
      driverName: magnetVictim.name,
      slot: magnetVictim.slot,
      title: "全场集火显眼包",
      icon: "🎯",
      detail: `硬扛 ${magnetVictim.hitsTaken} 次轰炸仍坚持完赛`,
    });
  }
  return awards;
}

function applyHitStun(
  race: Race,
  victim: Driver,
  attackerName: string,
  {
    stun,
    water = 0,
    launchVy = 6.5,
    knockLane = 0,
    spin = 12,
    speedKeep = 0.26,
    eventText,
    kind,
  }: {
    stun: number;
    water?: number;
    launchVy?: number;
    knockLane?: number;
    spin?: number;
    speedKeep?: number;
    eventText: string;
    kind: RaceEvent["kind"];
  },
) {
  if (victim.shieldTimer > 0) {
    victim.shieldTimer = 0;
    victim.hitFlash = 0.35;
    // Perfect counter-shield rewards mini-boost & energy!
    victim.miniBoost = Math.max(victim.miniBoost, 0.9);
    victim.energy = Math.min(1, victim.energy + 0.32);
    pushEvent(
      race,
      `${victim.name} 🛡️ 完美格挡 ${attackerName} 并反获加速！`,
      "shield",
    );
    return false;
  }
  victim.stunTimer = Math.max(victim.stunTimer, stun);
  if (water > 0) {
    victim.waterTimer = Math.max(victim.waterTimer, water);
    victim.lastStruggleSteer = 0;
  }
  victim.speed = Math.min(victim.speed * speedKeep, 12);
  victim.vy = Math.max(victim.vy, launchVy);
  victim.lateralSpeed += knockLane;
  victim.spinVel = spin;
  victim.boosting = false;
  victim.superNitroTimer = 0;
  victim.cwwTimer = 0;
  victim.drifting = false;
  victim.driftCharge = 0;
  victim.driftTier = 0;
  victim.airTrickReady = false;
  victim.hitFlash = 0.45;
  victim.hitsTaken++;
  pushEvent(race, eventText, kind);
  return true;
}

function findRivalAhead(race: Race, actor: Driver, maxRange = 220): Driver | null {
  let best: Driver | null = null;
  let bestDelta = maxRange;
  for (const d of race.drivers) {
    if (d.id === actor.id || d.finish !== null || !d.connected) continue;
    const delta = d.distance - actor.distance;
    if (delta > 2 && delta < bestDelta) {
      bestDelta = delta;
      best = d;
    }
  }
  return best;
}

function triggerUseItem(race: Race, actor: Driver) {
  if (!race.itemsEnabled || actor.items.length === 0) return;
  const item = actor.items.shift()!;
  const arch = KART_ARCHETYPES[actor.archetype ?? "balanced"];
  switch (item) {
    case "shield": {
      actor.shieldTimer = 4.6 + arch.shieldBonus;
      pushEvent(race, `${actor.name} 开启了 🛡️ 黄金护盾`, "shield");
      break;
    }
    case "super_nitro": {
      actor.energy = 1;
      actor.superNitroTimer = 2.55;
      actor.boosting = true;
      pushEvent(race, `${actor.name} 爆发 🔥 黄金超级氮气！`, "item");
      break;
    }
    case "banana": {
      if (race.hazards.length >= 16) race.hazards.shift();
      race.hazards.push({
        id: race.nextSeq++,
        kind: "banana",
        ownerId: actor.id,
        distance: Math.max(0, actor.distance - 2.6),
        lane: actor.lane,
        ttl: 24,
      });
      break;
    }
    case "emp": {
      actor.empTimer = 0.68;
      let blasted = 0;
      for (const rival of race.drivers) {
        if (rival.id === actor.id || rival.finish !== null || !rival.connected)
          continue;
        const dd = rival.distance - actor.distance;
        if (Math.abs(dd) < 15.5) {
          const pushSide = rival.lane >= actor.lane ? 1 : -1;
          const hit = applyHitStun(race, rival, actor.name, {
            stun: 1.15,
            launchVy: 7.4,
            knockLane: pushSide * 10,
            spin: pushSide * 15,
            speedKeep: 0.25,
            eventText: `${actor.name} 💥 电磁冲击波震飞了 ${rival.name}！`,
            kind: "item",
          });
          if (hit) {
            blasted++;
            actor.koCount++;
          }
        }
      }
      // Also vaporize nearby bananas & incoming missiles!
      for (let i = race.hazards.length - 1; i >= 0; i--) {
        if (Math.abs(race.hazards[i].distance - actor.distance) < 15.5) {
          race.hazards.splice(i, 1);
        }
      }
      for (let i = race.projectiles.length - 1; i >= 0; i--) {
        const pr = race.projectiles[i];
        if (
          pr.ownerId !== actor.id &&
          Math.abs(pr.distance - actor.distance) < 16
        ) {
          race.projectiles.splice(i, 1);
        }
      }
      actor.miniBoost = Math.max(actor.miniBoost, 0.75);
      if (blasted === 0) {
        pushEvent(race, `${actor.name} 释放 💥 电磁冲击波清场！`, "item");
      }
      break;
    }
    case "missile": {
      const target = findRivalAhead(race, actor, 190);
      if (race.projectiles.length >= 10) race.projectiles.shift();
      race.projectiles.push({
        id: race.nextSeq++,
        kind: "missile",
        ownerId: actor.id,
        targetId: target?.id ?? "",
        distance: actor.distance + 2.2,
        lane: actor.lane,
        speed: Math.max(actor.speed + 44, 88),
        ttl: 3.6,
      });
      pushEvent(
        race,
        target
          ? `${actor.name} 🚀 导弹锁定 ${target.name}！`
          : `${actor.name} 发射了 🚀 追踪导弹！`,
        "item",
      );
      break;
    }
    case "waterfly": {
      const target = findRivalAhead(race, actor, 260);
      if (target) {
        if (race.projectiles.length >= 10) race.projectiles.shift();
        race.projectiles.push({
          id: race.nextSeq++,
          kind: "waterfly",
          ownerId: actor.id,
          targetId: target.id,
          distance: actor.distance + 1.8,
          lane: actor.lane,
          speed: Math.max(actor.speed + 50, 94),
          ttl: 4.0,
        });
        pushEvent(race, `${actor.name} 放出了 💧 水苍蝇追击 ${target.name}！`, "item");
      } else {
        // If 1st place uses waterfly, give defensive shield pulse instead of wasting
        actor.shieldTimer = Math.max(actor.shieldTimer, 2.8);
      }
      break;
    }
    case "magnet": {
      const target = findRivalAhead(race, actor, 150);
      if (target) {
        actor.magnetTimer = 2.5;
        actor.magnetTargetId = target.id;
        pushEvent(race, `${actor.name} 🧲 磁铁吸附 ${target.name} 极速拉近！`, "item");
      } else {
        actor.miniBoost = Math.max(actor.miniBoost, 1.25);
      }
      break;
    }
    case "lightning": {
      let struck = 0;
      for (const rival of race.drivers) {
        if (
          rival.id === actor.id ||
          rival.finish !== null ||
          !rival.connected ||
          rival.distance <= actor.distance - 2
        )
          continue;
        const hit = applyHitStun(race, rival, actor.name, {
          stun: 1.15,
          launchVy: 4.5,
          spin: 10,
          speedKeep: 0.35,
          eventText: `${actor.name} ⚡ 天降闪电击晕了 ${rival.name}！`,
          kind: "lightning",
        });
        if (hit) {
          rival.lightningTimer = 0.75;
          struck++;
        }
      }
      if (struck === 0) {
        actor.miniBoost = Math.max(actor.miniBoost, 1.0);
      }
      break;
    }
  }
}

function triggerMeleeAttack(
  race: Race,
  actor: Driver,
  reqSide: -1 | 1 | 2,
  wallHalf: number,
  rankIndex: number,
) {
  if (
    actor.attackCooldown > 0 ||
    actor.stunTimer > 0 ||
    actor.waterTimer > 0 ||
    actor.finish !== null
  )
    return;

  const arch = KART_ARCHETYPES[actor.archetype ?? "balanced"];
  const match = findMeleeTarget(race, actor, reqSide);
  const side: -1 | 1 = match ? match.side : reqSide === -1 ? -1 : 1;
  const nearestTarget = match?.target ?? null;

  actor.attackSide = side;
  actor.attackKind = actor.attackKind === "kick" ? "punch" : "kick";
  actor.attackTimer = 0.38;
  actor.attackCooldown = arch.meleeCooldown;

  if (nearestTarget) {
    const moveLabel = actor.attackKind === "kick" ? "飞脚侧踢" : "暴力重拳";
    const knockForce = side * (actor.archetype === "brawler" ? 15.0 : 12.8);
    // Check if this kick slams the victim straight into the guardrail -> WALL SLAM K.O.!
    const projectedLane = nearestTarget.lane + knockForce * 0.22;
    const isWallSlam = Math.abs(projectedLane) >= wallHalf - 0.55;
    const hit = applyHitStun(race, nearestTarget, actor.name, {
      stun: isWallSlam ? 1.55 : 1.25,
      launchVy: isWallSlam ? 8.6 : 5.8,
      knockLane: knockForce,
      spin: side * (isWallSlam ? 20 : 14),
      speedKeep: isWallSlam ? 0.14 : 0.24,
      eventText: isWallSlam
        ? `💥 K.O.! ${actor.name} 把 ${nearestTarget.name} 狠狠踹上护栏，怒赚满氮气！`
        : `${actor.name} ${moveLabel}踹停了 ${nearestTarget.name}！`,
      kind: isWallSlam ? "ko" : "kick",
    });
    if (hit) {
      actor.koCount++;
      if (isWallSlam) {
        actor.energy = 1;
        actor.miniBoost = Math.max(actor.miniBoost, 1.35);
        if (race.itemsEnabled && actor.items.length < 2) {
          actor.items.push(
            rollKartItem(rankIndex, race.drivers.length, race.clock * 29 + actor.slot * 13),
          );
        }
      } else {
        actor.miniBoost = Math.max(actor.miniBoost, 0.65);
        actor.energy = Math.min(1, actor.energy + 0.22);
      }
      actor.lateralSpeed -= side * 3.0; // Newton's 3rd law subtle recoil!
    }
  }
}

export function advanceRace(
  race: Race,
  inputs: ReadonlyMap<string, KartInput>,
  dt: number,
) {
  if (race.phase === "countdown") {
    const prevClock = race.clock;
    race.clock -= dt;
    // Rocket Start timing window: holding boost or drift during last 0.65s arms Rocket Start!
    if (prevClock <= 0.85) {
      for (const driver of race.drivers) {
        if (!driver.connected) continue;
        if (driver.bot) {
          // Skilled bots occasionally nail rocket start too
          if ((driver.slot % 3) === 1 && prevClock <= 0.35) {
            driver.rocketStartReady = true;
          }
        } else {
          const inp = inputs.get(driver.id);
          if (inp && (inp.boost || inp.drift)) {
            driver.rocketStartReady = true;
          }
        }
      }
    }
    if (race.clock <= 0) {
      race.phase = "running";
      race.clock = 0;
      for (const driver of race.drivers) {
        if (driver.rocketStartReady && driver.connected) {
          driver.rocketStartReady = false;
          driver.miniBoost = 1.45;
          driver.speed = 24;
          if (!driver.bot) {
            pushEvent(race, `🔥 ${driver.name} 触发「完美起步」弹射发车！`, "trick");
          }
        }
      }
    }
    return;
  }
  if (race.phase !== "running") return;
  race.clock += dt;

  const mapCfg = getMapConfig(race.mapId);
  const trackLen = mapCfg.length;
  const finishDist = trackLen * mapCfg.laps;
  const roadHalf = mapCfg.roadHalf;
  const wallHalf = mapCfg.wallHalf;
  const surfaceGrip = mapCfg.grip;

  // Ensure boxCooldowns array length matches current map
  const expectedBoxes = totalItemBoxCount(race.mapId);
  if (race.boxCooldowns.length !== expectedBoxes) {
    race.boxCooldowns = Array(expectedBoxes).fill(0);
  }
  for (let i = 0; i < race.boxCooldowns.length; i++) {
    if (race.boxCooldowns[i] > 0) {
      race.boxCooldowns[i] = Math.max(0, race.boxCooldowns[i] - dt);
    }
  }

  // Expire old feed events (> 5.5s)
  if (race.events.length > 0) {
    race.events = race.events.filter((e) => race.clock - e.at < 5.5);
  }

  const ordered = ranking(race.drivers);
  const rankById = new Map<string, number>();
  ordered.forEach((d, idx) => rankById.set(d.id, idx));
  const leaderDist = ordered[0]?.distance ?? 0;

  // Find human reference distance for fun rubber-banding AI in single-player practice
  let humanRefDist = leaderDist;
  let hasHuman = false;
  for (const d of race.drivers) {
    if (!d.bot && d.connected && d.finish === null) {
      if (!hasHuman || d.distance > humanRefDist) {
        humanRefDist = d.distance;
        hasHuman = true;
      }
    }
  }

  // 1. Update each driver's inputs, physics, melee, and item triggers
  for (const driver of race.drivers) {
    if (driver.finish !== null) continue;
    const input = inputs.get(driver.id) ?? NEUTRAL;
    const track = sampleTrack(driver.distance, sampleScratch, race.mapId);
    const arch = KART_ARCHETYPES[driver.archetype ?? "balanced"];
    const rankIdx = rankById.get(driver.id) ?? 0;

    // Tick combat & status timers
    driver.attackTimer = Math.max(0, driver.attackTimer - dt);
    driver.attackCooldown = Math.max(0, driver.attackCooldown - dt);
    driver.stunTimer = Math.max(0, driver.stunTimer - dt);
    driver.waterTimer = Math.max(0, driver.waterTimer - dt);
    driver.shieldTimer = Math.max(0, driver.shieldTimer - dt);
    driver.magnetTimer = Math.max(0, driver.magnetTimer - dt);
    driver.lightningTimer = Math.max(0, driver.lightningTimer - dt);
    driver.superNitroTimer = Math.max(0, driver.superNitroTimer - dt);
    driver.empTimer = Math.max(0, driver.empTimer - dt);
    driver.hitFlash = Math.max(0, driver.hitFlash - dt);
    driver.miniBoost = Math.max(0, driver.miniBoost - dt);
    driver.cwwWindow = Math.max(0, driver.cwwWindow - dt);
    driver.cwwTimer = Math.max(0, driver.cwwTimer - dt);
    driver.wallHit = Math.max(0, driver.wallHit - dt);

    // Water Bubble Escape Struggle: rapid left-right wiggling bursts the bubble early!
    if (driver.waterTimer > 0 && driver.connected) {
      const rawSteer = driver.bot
        ? Math.sin(race.clock * 14 + driver.slot)
        : Math.max(-1, Math.min(1, Number(input.steer) || 0));
      if (Math.abs(rawSteer) > 0.45) {
        const dir = Math.sign(rawSteer);
        if (dir !== driver.lastStruggleSteer) {
          driver.lastStruggleSteer = dir;
          driver.waterTimer = Math.max(0, driver.waterTimer - 0.24);
          driver.stunTimer = Math.min(driver.stunTimer, driver.waterTimer);
          driver.spinVel = dir * 7;
          if (driver.waterTimer === 0) {
            driver.miniBoost = Math.max(driver.miniBoost, 0.55);
            driver.vy = 3.2;
          }
        }
      }
    }

    const incapacitated = driver.stunTimer > 0 || driver.waterTimer > 0;

    // Determine controls (Player vs Smart Competitive Combat Bot)
    let steer: number;
    let wantsDrift = false;
    let wantsBoost = false;
    let wantsAttack: -1 | 0 | 1 | 2 = 0;
    let wantsItem = false;

    if (driver.bot) {
      const apexBias = Math.max(-3.8, Math.min(3.8, track.curvature * 165));
      const weave = Math.sin(driver.distance / 58 + driver.slot * 1.9) * 1.45;
      let goal = Math.max(-roadHalf + 1.1, Math.min(roadHalf - 1.1, apexBias + weave));

      // Aim toward upcoming boost pad or jump ramp!
      const modDist = ((driver.distance % trackLen) + trackLen) % trackLen;
      for (const ramp of mapCfg.ramps) {
        const dRamp = (ramp.distance - modDist + trackLen) % trackLen;
        if (dRamp > 2 && dRamp < 28) {
          goal = ramp.lane;
          break;
        }
      }
      for (const pad of mapCfg.boostPads) {
        const dPad = (pad.distance - modDist + trackLen) % trackLen;
        if (dPad > 2 && dPad < 22) {
          goal = pad.lane;
          break;
        }
      }

      // Bots dodge slow zones (quicksand / black ice) & bananas slightly ahead!
      for (const sz of mapCfg.slowZones) {
        const dSz = (sz.distance - modDist + trackLen) % trackLen;
        if (dSz > 0 && dSz < 24 && Math.abs(sz.lane - driver.lane) < sz.width * 0.65) {
          goal = sz.lane > 0 ? -roadHalf + 1.4 : roadHalf - 1.4;
          break;
        }
      }
      for (const hz of race.hazards) {
        const dd = hz.distance - driver.distance;
        if (dd > 1 && dd < 16 && Math.abs(hz.lane - driver.lane) < 1.9) {
          goal = hz.lane > 0 ? hz.lane - 2.8 : hz.lane + 2.8;
          break;
        }
      }

      steer = incapacitated
        ? 0
        : Math.max(-1, Math.min(1, (goal - driver.lane) * 1.05));
      wantsDrift =
        !incapacitated &&
        Math.abs(track.curvature) > 0.011 &&
        Math.abs(steer) > 0.35;
      wantsBoost =
        !incapacitated &&
        ((driver.energy > 0.82 && Math.abs(track.curvature) < 0.009) ||
          (driver.cwwWindow > 0 && driver.energy > 0.35)) &&
        driver.distance < leaderDist + 18;

      // Bots perform mid-air tricks off ramps!
      if (!incapacitated && driver.airTrickReady && !driver.airTrickDone && driver.y > 0.8) {
        wantsDrift = true;
      }

      // Bots throw Road-Rash kicks when side-by-side!
      if (!incapacitated && driver.attackCooldown <= 0) {
        const closeMatch = findMeleeTarget(race, driver, 2);
        if (
          closeMatch &&
          ((Math.floor(race.clock * 4) + driver.slot) % 5 === 0)
        ) {
          wantsAttack = 2;
        }
      }

      // Smart defensive shield / EMP when threatened, otherwise fire items!
      if (!incapacitated && race.itemsEnabled && driver.items.length > 0) {
        const firstItem = driver.items[0];
        const threat = findIncomingThreat(race, driver.id);
        if (
          (firstItem === "shield" || firstItem === "emp") &&
          threat &&
          threat.distanceAway < 26
        ) {
          wantsItem = true;
        } else if (((Math.floor(race.clock * 3) + driver.slot * 2) % 8) === 0) {
          wantsItem = true;
        }
      }
    } else {
      const clampedSteer = Math.max(-1, Math.min(1, Number(input.steer) || 0));
      steer = incapacitated ? 0 : clampedSteer;
      wantsDrift =
        !incapacitated &&
        Boolean(input.drift) &&
        (driver.airTrickReady ||
          driver.y > 0.2 ||
          (Math.abs(steer) > 0.14 && driver.speed > 18));
      wantsBoost = !incapacitated && input.boost;
      wantsAttack = input.attack ?? 0;
      wantsItem = Boolean(input.useItem);
    }

    // Mid-Air Trick Activation (pressing Drift, Boost, or Kick while airborne off a Jump Ramp!)
    if (
      driver.connected &&
      !incapacitated &&
      (driver.y > 0.15 || driver.vy > 4) &&
      driver.airTrickReady &&
      !driver.airTrickDone &&
      (wantsDrift || wantsBoost || wantsAttack !== 0)
    ) {
      driver.airTrickDone = true;
      driver.spinVel = (driver.slot % 2 ? 1 : -1) * 16.5;
      driver.trickCount++;
      pushEvent(race, `🦅 ${driver.name} 空中 360° 炫技翻腾！`, "trick");
    }

    if (driver.connected && !incapacitated) {
      if (wantsAttack !== 0) {
        triggerMeleeAttack(race, driver, wantsAttack, wallHalf, rankIdx);
      }
      if (wantsItem && driver.items.length > 0) {
        triggerUseItem(race, driver);
      }
    }

    // Slipstream (Drafting) Detection behind rivals 3m..16m ahead in same lane!
    let inDraft = false;
    if (driver.connected && !incapacitated && driver.speed > 26 && driver.y < 0.25) {
      for (const rival of race.drivers) {
        if (rival.id === driver.id || rival.finish !== null || !rival.connected)
          continue;
        const dd = rival.distance - driver.distance;
        if (dd > 3.0 && dd < 16.5 && Math.abs(rival.lane - driver.lane) < 1.85) {
          inDraft = true;
          break;
        }
      }
    }
    if (inDraft) {
      driver.slipstreamTimer = Math.min(2.0, driver.slipstreamTimer + dt);
    } else {
      driver.slipstreamTimer = Math.max(0, driver.slipstreamTimer - dt * 2.4);
    }
    driver.slipstreaming = driver.slipstreamTimer >= 0.42;

    // Tiered Drift & CWW Dual-Boost Dynamics
    const wasDrifting = driver.drifting;
    driver.drifting = driver.connected && wantsDrift && driver.y <= 0.15;
    if (driver.drifting) {
      // Cornering drift (steering INTO the turn) charges 1.75x faster than straight-line drift!
      const intoCorner =
        Math.abs(track.curvature) > 0.004 &&
        Math.sign(steer) === Math.sign(track.curvature);
      const cornerBonus = intoCorner ? 1.75 : 0.92;
      driver.driftCharge = Math.min(
        1.35,
        driver.driftCharge + dt * 1.08 * cornerBonus * arch.driftChargeMult,
      );
      driver.driftTier =
        driver.driftCharge >= 1.15
          ? 3
          : driver.driftCharge >= 0.72
            ? 2
            : driver.driftCharge >= 0.32
              ? 1
              : 0;
    } else {
      if (
        wasDrifting &&
        driver.driftCharge >= 0.32 &&
        driver.connected &&
        !incapacitated
      ) {
        const tierDur =
          driver.driftCharge >= 1.15
            ? 1.35
            : driver.driftCharge >= 0.72
              ? 1.05
              : 0.78;
        driver.miniBoost = Math.max(
          driver.miniBoost,
          tierDur + arch.miniBoostBonus,
        );
        driver.cwwWindow = 1.15;
        driver.driftCount++;
        if (driver.driftCharge >= 1.15) {
          driver.energy = Math.min(1, driver.energy + 0.18);
        }
      }
      driver.driftCharge = Math.max(0, driver.driftCharge - dt * 3.8);
      driver.driftTier = 0;
    }

    const superBoosting =
      driver.connected && driver.superNitroTimer > 0 && !incapacitated;
    const boosting =
      superBoosting ||
      (driver.connected && wantsBoost && driver.energy > 0 && !incapacitated);
    // CWW Dual-Boost! Triggering Nitro right after a drift mini-boost bursts ultra speed!
    if (boosting && !driver.boosting && driver.cwwWindow > 0 && driver.energy > 0.12) {
      driver.cwwTimer = Math.max(driver.cwwTimer, 1.45);
      driver.cwwWindow = 0;
    }
    driver.boosting = boosting;

    // Reward active skill (drift / slipstream) much more than passive straight driving!
    const chargeRate = driver.drifting
      ? 0.44 * arch.driftChargeMult
      : driver.slipstreaming
        ? 0.22
        : Math.abs(steer) > 0.1
          ? 0.055
          : 0.032;
    if (!superBoosting) {
      driver.energy = Math.max(
        0,
        Math.min(
          1,
          driver.energy +
            dt * (boosting ? -0.38 : wantsBoost ? 0 : chargeRate),
        ),
      );
    }

    // Visual steering & spinout angular physics
    const targetSteerAngle = driver.drifting ? steer * 1.05 : steer * 0.54;
    driver.steerAngle +=
      (targetSteerAngle - driver.steerAngle) * Math.min(1, dt * 12);

    if (Math.abs(driver.spinVel) > 0.05 || Math.abs(driver.spinAngle) > 0.02) {
      driver.spinAngle += driver.spinVel * dt;
      driver.spinVel *= Math.exp(-dt * 4.5);
      if (Math.abs(driver.spinVel) < 0.45 && !incapacitated) {
        const mod =
          ((driver.spinAngle + Math.PI) % (Math.PI * 2) + Math.PI * 2) %
            (Math.PI * 2) -
          Math.PI;
        driver.spinAngle = mod * Math.exp(-dt * 12);
      }
    }

    // Vertical physics (gravity, bounce, air-trick landing boost & water-bubble float!)
    if (driver.waterTimer > 0) {
      const floatY = 2.35 + Math.sin(race.clock * 7 + driver.slot) * 0.25;
      driver.y += (floatY - driver.y) * Math.min(1, dt * 8);
      driver.vy = 0;
      driver.airTrickReady = false;
      driver.airTrickDone = false;
    } else if (driver.y > 0 || driver.vy !== 0) {
      driver.vy -= 26.5 * dt;
      driver.y += driver.vy * dt;
      if (driver.y <= 0) {
        driver.y = 0;
        if (driver.airTrickDone && driver.connected && !incapacitated) {
          driver.miniBoost = Math.max(driver.miniBoost, 1.45);
          driver.cwwWindow = 1.2;
          driver.energy = Math.min(1, driver.energy + 0.3);
        }
        driver.airTrickReady = false;
        driver.airTrickDone = false;
        if (Math.abs(driver.vy) > 3.2) {
          driver.vy = -driver.vy * 0.26;
        } else {
          driver.vy = 0;
        }
      }
    }

    // Check road surface hazard zones (Quicksand / Black Ice patches on harder tracks!)
    let activeSlowKind: "sand" | "ice" | null = null;
    if (
      driver.connected &&
      !incapacitated &&
      driver.y <= 0.15 &&
      driver.distance > 0 &&
      mapCfg.slowZones.length > 0
    ) {
      const modNow = ((driver.distance % trackLen) + trackLen) % trackLen;
      for (const sz of mapCfg.slowZones) {
        if (
          Math.abs(modNow - sz.distance) <= sz.length * 0.5 &&
          Math.abs(driver.lane - sz.lane) <= sz.width * 0.54
        ) {
          activeSlowKind = sz.kind;
          break;
        }
      }
    }

    // Lateral Vehicle Dynamics (tire grip, stronger cornering centrifugal force, drift inertia!)
    const effectiveGrip =
      Math.max(0.45, surfaceGrip + arch.gripBonus) *
      (activeSlowKind === "ice" ? 0.36 : 1.0);
    const centrifugal =
      -track.curvature *
      driver.speed *
      driver.speed *
      (0.068 / effectiveGrip);
    const steerPower = driver.drifting
      ? 7.6 + driver.speed * 0.195
      : 5.3 + driver.speed * 0.165;
    // Ease out of the shoulder only on release. Preserve the chosen line on the road.
    const edgeDepth = Math.max(0, Math.abs(driver.lane) - roadHalf + 0.85);
    const recovery = driver.connected && !driver.bot && driver.y <= 0.15 &&
      activeSlowKind !== "ice" && Math.abs(steer) < 0.08 && edgeDepth > 0;
    const side = Math.sign(driver.lane);
    const targetLateral = incapacitated ? 0 : recovery
      ? side * Math.min(centrifugal * side, -Math.min(5.4, edgeDepth * 3.6))
      : steer * steerPower + centrifugal;
    const gripResponse = (driver.drifting ? 8.6 : 14.5) * effectiveGrip;
    driver.lateralSpeed +=
      (targetLateral - driver.lateralSpeed) * Math.min(1, dt * gripResponse);
    if (activeSlowKind === "ice" && !boosting && driver.cwwTimer <= 0) {
      driver.lateralSpeed += Math.sin(race.clock * 9 + driver.slot) * 4.5 * dt;
    }
    driver.lane += driver.lateralSpeed * dt;

    // Guardrail rigid-body elastic rebound (punishes sloppiness & resets drift charge)
    let hitWall = false;
    if (driver.lane > wallHalf) {
      driver.lane = wallHalf;
      if (driver.lateralSpeed > 0.6) hitWall = true;
      driver.lateralSpeed = -Math.abs(driver.lateralSpeed) * 0.38;
    } else if (driver.lane < -wallHalf) {
      driver.lane = -wallHalf;
      if (driver.lateralSpeed < -0.6) hitWall = true;
      driver.lateralSpeed = Math.abs(driver.lateralSpeed) * 0.38;
    }
    if (hitWall && driver.wallHit <= 0) {
      driver.wallHit = 0.28;
      driver.speed *= 0.85;
      driver.driftCharge *= 0.4;
    }

    // Longitudinal vehicle force model (with 3D hill slope + CWW + Slipstream + Competitive AI!)
    const onCurb = Math.abs(driver.lane) > roadHalf;
    const hasMiniBoost =
      driver.miniBoost > 0 && driver.connected && !incapacitated;
    const hasCww = driver.cwwTimer > 0 && driver.connected && !incapacitated;
    const hasMagnet =
      driver.magnetTimer > 0 && driver.connected && !incapacitated;

    // Smart rubber-banding AI: creates thrilling neck-and-neck packs without feeling unfair!
    let botTarget = 43.5 + (driver.slot % 5) * 1.15;
    if (driver.bot && hasHuman) {
      const gapToHuman = driver.distance - humanRefDist;
      if (gapToHuman < -14) {
        botTarget += Math.min(9.0, (-gapToHuman - 14) * 0.24);
      } else if (gapToHuman > 22) {
        botTarget -= Math.min(5.5, (gapToHuman - 22) * 0.14);
      }
    } else if (driver.bot && leaderDist - driver.distance > 20) {
      botTarget += 4.2;
    }

    let targetSpeed: number;
    if (!driver.connected) {
      targetSpeed = 0;
    } else if (driver.waterTimer > 0) {
      targetSpeed = 1.5;
    } else if (driver.stunTimer > 0) {
      targetSpeed = 9.5;
    } else if (hasCww) {
      targetSpeed = 71.5 + arch.topSpeedBonus;
    } else if (superBoosting) {
      targetSpeed = 69.0 + arch.topSpeedBonus;
    } else if (boosting) {
      targetSpeed = 63.0 + arch.topSpeedBonus;
    } else if (hasMagnet) {
      targetSpeed = 61.5;
    } else if (hasMiniBoost) {
      targetSpeed = 56.0 + arch.topSpeedBonus * 0.6;
    } else if (driver.bot) {
      targetSpeed = botTarget;
    } else if (driver.drifting) {
      targetSpeed = 43.0 + arch.topSpeedBonus * 0.5;
    } else {
      targetSpeed = 46.8 + arch.topSpeedBonus;
    }

    if (driver.slipstreaming && !incapacitated && driver.connected) {
      targetSpeed += 6.5;
    }

    // 3D Elevation Slope Physics: downhill = exhilarating speed burst, uphill = slight drag!
    if (driver.connected && !incapacitated && driver.y <= 0.15) {
      targetSpeed += Math.max(-3.6, Math.min(5.4, -track.slope * 26));
    }

    if (onCurb && driver.connected && !incapacitated) {
      targetSpeed *= boosting || hasCww ? 0.89 : 0.76;
    }
    if (activeSlowKind === "sand") {
      targetSpeed *= boosting || hasCww ? 0.88 : 0.68;
    } else if (activeSlowKind === "ice") {
      targetSpeed *= boosting || hasCww ? 0.94 : 0.84;
    }

    // Following an inside line covers less ground per metre of centreline.
    if (!onCurb && driver.connected && !incapacitated && driver.y < 0.15) {
      targetSpeed *= 1 + Math.max(-0.08,Math.min(0.08,track.curvature*driver.lane*0.75));
    }

    // Magnet gently slows the locked target
    if (hasMagnet && driver.magnetTargetId) {
      const mTarget = race.drivers.find((d) => d.id === driver.magnetTargetId);
      if (mTarget && mTarget.finish === null && mTarget.distance > driver.distance) {
        mTarget.speed = Math.max(18, mTarget.speed - dt * 6);
      } else {
        driver.magnetTimer = 0;
        driver.magnetTargetId = "";
      }
    }

    const accelRate = !driver.connected
      ? 4.0
      : incapacitated
        ? 7.5
        : hasCww || boosting || hasMagnet
          ? 5.4
          : hasMiniBoost
            ? 4.6
            : onCurb
              ? 3.2
              : 2.3;

    const previous = driver.distance;
    driver.speed += (targetSpeed - driver.speed) * Math.min(1, dt * accelRate);
    driver.distance += driver.speed * dt;

    // Boost pad & Jump Ramp triggers
    if (driver.connected && !incapacitated && driver.distance > 0) {
      const modPrev = ((previous % trackLen) + trackLen) % trackLen;
      const modCurr = ((driver.distance % trackLen) + trackLen) % trackLen;
      for (const pad of mapCfg.boostPads) {
        const crossed =
          modPrev <= modCurr
            ? modPrev <= pad.distance && modCurr >= pad.distance
            : modPrev <= pad.distance || modCurr >= pad.distance;
        if (crossed && Math.abs(driver.lane - pad.lane) < 2.25) {
          driver.miniBoost = Math.max(driver.miniBoost, 1.2);
          driver.cwwWindow = Math.max(driver.cwwWindow, 0.9);
          driver.energy = Math.min(1, driver.energy + 0.18);
          if (driver.y === 0) driver.vy = 2.2;
        }
      }
      for (const ramp of mapCfg.ramps) {
        const crossed =
          modPrev <= modCurr
            ? modPrev <= ramp.distance && modCurr >= ramp.distance
            : modPrev <= ramp.distance || modCurr >= ramp.distance;
        if (
          crossed &&
          driver.y <= 0.45 &&
          Math.abs(driver.lane - ramp.lane) < ramp.width * 0.56
        ) {
          driver.vy = Math.max(driver.vy, ramp.power);
          driver.y = Math.max(driver.y, 0.25);
          driver.airTrickReady = true;
          driver.airTrickDone = false;
          driver.miniBoost = Math.max(driver.miniBoost, 0.7);
          driver.energy = Math.min(1, driver.energy + 0.12);
        }
      }
    }

    // Item Box pickup check
    if (race.itemsEnabled && driver.connected && driver.distance > 10) {
      const modPrev = ((previous % trackLen) + trackLen) % trackLen;
      const modCurr = ((driver.distance % trackLen) + trackLen) % trackLen;
      let boxIdx = 0;
      for (const rowDist of mapCfg.itemBoxDistances) {
        const crossed =
          modPrev <= modCurr
            ? modPrev <= rowDist && modCurr >= rowDist
            : modPrev <= rowDist || modCurr >= rowDist;
        for (const boxLane of ITEM_BOX_LANES) {
          if (
            crossed &&
            race.boxCooldowns[boxIdx] <= 0 &&
            Math.abs(driver.lane - boxLane) < 1.38
          ) {
            race.boxCooldowns[boxIdx] = 4.5;
            if (driver.items.length < 2) {
              driver.items.push(
                rollKartItem(
                  rankIdx,
                  race.drivers.length,
                  race.clock * 17 + driver.slot * 31 + boxIdx,
                ),
              );
            }
          }
          boxIdx++;
        }
      }
    }

    // Finish line check
    if (driver.distance >= finishDist && driver.distance > previous) {
      driver.finish =
        race.clock -
        (dt * (driver.distance - finishDist)) / (driver.distance - previous);
      driver.distance = finishDist;
      driver.speed = 0;
      driver.boosting = false;
      driver.drifting = false;
      driver.driftTier = 0;
      driver.slipstreaming = false;
      driver.miniBoost = 0;
      driver.cwwTimer = 0;
      driver.stunTimer = 0;
      driver.waterTimer = 0;
      driver.y = 0;
    }
  }

  // 2. Rigid-Body Elastic Kart-to-Kart Collision Solver
  const count = race.drivers.length;
  for (let i = 0; i < count; i++) {
    const a = race.drivers[i];
    if (a.finish !== null || !a.connected || a.waterTimer > 0) continue;
    for (let j = i + 1; j < count; j++) {
      const b = race.drivers[j];
      if (b.finish !== null || !b.connected || b.waterTimer > 0) continue;
      if (Math.abs(a.y - b.y) > 1.8) continue; // Airborne karts can leap OVER rivals!
      const dd = b.distance - a.distance;
      const dl = b.lane - a.lane;
      const overlapD = 2.45 - Math.abs(dd);
      const overlapL = 1.68 - Math.abs(dl);
      if (overlapD > 0 && overlapL > 0) {
        if (overlapL <= overlapD) {
          const nx = dl >= 0 ? 1 : -1;
          const sep = overlapL * 0.52;
          a.lane = Math.max(-wallHalf, Math.min(wallHalf, a.lane - nx * sep));
          b.lane = Math.max(-wallHalf, Math.min(wallHalf, b.lane + nx * sep));
          const relLat = (b.lateralSpeed - a.lateralSpeed) * nx;
          if (relLat < 0) {
            const impulse = -relLat * 0.8;
            a.lateralSpeed -= nx * impulse;
            b.lateralSpeed += nx * impulse;
            if (Math.abs(relLat) > 4.5) {
              a.wallHit = Math.max(a.wallHit, 0.2);
              b.wallHit = Math.max(b.wallHit, 0.2);
            }
          }
        } else {
          const nd = dd >= 0 ? 1 : -1;
          const sep = overlapD * 0.5;
          a.distance -= nd * sep;
          b.distance += nd * sep;
          const relSpd = (b.speed - a.speed) * nd;
          if (relSpd < 0) {
            const impulse = -relSpd * 0.65;
            a.speed = Math.max(4, a.speed - nd * impulse);
            b.speed = Math.min(76, b.speed + nd * impulse);
          }
        }
      }
    }
  }

  // 3. Update Bananas (Hazards)
  for (let i = race.hazards.length - 1; i >= 0; i--) {
    const hz = race.hazards[i];
    hz.ttl -= dt;
    if (hz.ttl <= 0) {
      race.hazards.splice(i, 1);
      continue;
    }
    let consumed = false;
    for (const d of race.drivers) {
      if (d.finish !== null || !d.connected || d.waterTimer > 0 || d.y > 0.9)
        continue;
      if (d.id === hz.ownerId && hz.ttl > 23.1) continue;
      if (
        Math.abs(d.distance - hz.distance) < 1.9 &&
        Math.abs(d.lane - hz.lane) < 1.45
      ) {
        const owner = race.drivers.find((x) => x.id === hz.ownerId);
        applyHitStun(race, d, owner?.name ?? "对手", {
          stun: 1.1,
          launchVy: 4.8,
          spin: (d.slot % 2 ? 1 : -1) * 16,
          speedKeep: 0.3,
          eventText: `${d.name} 踩中了 🍌 香蕉皮原地打转！`,
          kind: "item",
        });
        consumed = true;
        break;
      }
    }
    if (consumed) race.hazards.splice(i, 1);
  }

  // 4. Update Homing Projectiles (Missiles & Water-Flies) + Banana Interception!
  for (let i = race.projectiles.length - 1; i >= 0; i--) {
    const pr = race.projectiles[i];
    pr.ttl -= dt;
    if (pr.ttl <= 0) {
      race.projectiles.splice(i, 1);
      continue;
    }
    const target = race.drivers.find(
      (d) => d.id === pr.targetId && d.finish === null && d.connected,
    );
    if (target) {
      const prevProjDist = pr.distance;
      const targetSpeed = Math.max(pr.speed, target.speed + 36);
      pr.distance += targetSpeed * dt;
      pr.lane += (target.lane - pr.lane) * Math.min(1, dt * 10);

      // Tactical counterplay: A banana behind you intercepts an incoming missile (swept check, zero tunneling!)
      if (pr.kind === "missile") {
        const hitHzIdx = race.hazards.findIndex(
          (hz) =>
            hz.distance >= prevProjDist - 1.6 &&
            hz.distance <= pr.distance + 1.6 &&
            Math.abs(hz.lane - pr.lane) < 1.9,
        );
        if (hitHzIdx >= 0) {
          race.hazards.splice(hitHzIdx, 1);
          race.projectiles.splice(i, 1);
          pushEvent(race, `🍌 香蕉皮凌空引爆了追踪导弹！神级防御！`, "shield");
          continue;
        }
      }

      if (
        Math.abs(pr.distance - target.distance) < 2.8 &&
        Math.abs(pr.lane - target.lane) < 2.2
      ) {
        const owner = race.drivers.find((x) => x.id === pr.ownerId);
        if (pr.kind === "waterfly") {
          applyHitStun(race, target, owner?.name ?? "对手", {
            stun: 1.85,
            water: 1.85,
            launchVy: 2.0,
            spin: 6,
            speedKeep: 0.08,
            eventText: `${owner?.name ?? "对手"} 💧 水苍蝇将 ${target.name} 困入水泡！`,
            kind: "item",
          });
        } else {
          const hit = applyHitStun(race, target, owner?.name ?? "对手", {
            stun: 1.45,
            launchVy: 9.8,
            knockLane: (target.slot % 2 ? 1 : -1) * 6,
            spin: 18,
            speedKeep: 0.16,
            eventText: `${owner?.name ?? "对手"} 🚀 追踪导弹将 ${target.name} 轰飞！`,
            kind: "item",
          });
          if (hit && owner) owner.koCount++;
        }
        race.projectiles.splice(i, 1);
        continue;
      }
    } else {
      pr.distance += pr.speed * dt;
      let hitAny = false;
      for (const d of race.drivers) {
        if (d.id === pr.ownerId || d.finish !== null || !d.connected) continue;
        if (
          Math.abs(pr.distance - d.distance) < 2.4 &&
          Math.abs(pr.lane - d.lane) < 1.9
        ) {
          const owner = race.drivers.find((x) => x.id === pr.ownerId);
          const hit = applyHitStun(race, d, owner?.name ?? "对手", {
            stun: 1.4,
            launchVy: 9.2,
            spin: 16,
            speedKeep: 0.18,
            eventText: `${owner?.name ?? "对手"} 🚀 导弹命中了 ${d.name}！`,
            kind: "item",
          });
          if (hit && owner) owner.koCount++;
          hitAny = true;
          break;
        }
      }
      if (hitAny) race.projectiles.splice(i, 1);
    }
  }

  if (
    race.clock >= RACE_SECONDS ||
    race.drivers.every((driver) => driver.finish !== null)
  ) {
    race.phase = "results";
  }
}

export function ranking(drivers: Driver[]) {
  return [...drivers].sort((a, b) =>
    a.finish !== null && b.finish !== null
      ? a.finish - b.finish
      : a.finish !== null
        ? -1
        : b.finish !== null
          ? 1
          : b.distance - a.distance,
  );
}

// =========================================================
// Ultra-Compact Wire Codec (10x smaller payload for 10+ players over 3Mbps public pipes)
// =========================================================
const ITEM_CODE_LIST: readonly ItemType[] = [
  "missile",
  "waterfly",
  "shield",
  "banana",
  "magnet",
  "lightning",
  "super_nitro",
  "emp",
];
const PHASE_LIST: readonly Race["phase"][] = [
  "lobby",
  "countdown",
  "running",
  "results",
];
const EVENT_KINDS: readonly RaceEvent["kind"][] = [
  "kick",
  "item",
  "shield",
  "lightning",
  "ko",
  "trick",
];

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

export type CompactTick = [
  number, // phase index
  number, // clock
  number, // boxReadyMask (bit i = 1 means box i is visible/ready)
  (number | string)[][], // drivers
  number[][], // hazards: [id, dist, lane]
  number[][], // projectiles: [id, kindIdx, dist, lane, targetSlot]
  [number, number, string][], // events: [id, kindIdx, text]
];

export function encodeRaceTick(race: Race): CompactTick {
  let boxMask = 0;
  for (let i = 0; i < race.boxCooldowns.length && i < 30; i++) {
    if (race.boxCooldowns[i] <= 0) boxMask |= 1 << i;
  }

  const slotById = new Map<string, number>();
  for (const d of race.drivers) slotById.set(d.id, d.slot);

  const drivers = race.drivers.map((d) => {
    let flags = 0;
    if (d.connected) flags |= 1;
    if (d.boosting) flags |= 2;
    if (d.drifting) flags |= 4;
    if (d.attackSide > 0) flags |= 8;
    if (d.attackKind === "punch") flags |= 16;
    if (d.lightningTimer > 0) flags |= 32;
    if (d.superNitroTimer > 0) flags |= 64;
    if (d.wallHit > 0.1) flags |= 128;
    if (d.slipstreaming) flags |= 256;
    if (d.airTrickDone) flags |= 512;
    if (d.empTimer > 0) flags |= 1024;
    if (d.cwwTimer > 0) flags |= 2048;
    flags |= (d.driftTier & 3) << 12;

    const base: (number | string)[] = [
      d.slot,
      r2(d.distance),
      r2(d.lane),
      r1(d.y),
      r1(d.speed),
      r2(d.energy),
      flags,
      r2(d.steerAngle),
      r1(d.spinAngle),
    ];

    const hasExtras =
      d.stunTimer > 0 ||
      d.waterTimer > 0 ||
      d.shieldTimer > 0 ||
      d.magnetTimer > 0 ||
      d.attackTimer > 0 ||
      d.hitFlash > 0 ||
      d.miniBoost > 0 ||
      d.driftCharge > 0 ||
      d.items.length > 0 ||
      d.finish !== null;

    if (hasExtras) {
      const itemsMask = d.items
        .map((it) => ITEM_CODE_LIST.indexOf(it))
        .filter((idx) => idx >= 0)
        .join(",");
      base.push(
        r1(d.stunTimer),
        r1(d.waterTimer),
        r1(d.shieldTimer),
        r1(d.magnetTimer),
        r2(d.attackTimer),
        r1(d.hitFlash),
        r1(d.miniBoost),
        r1(d.driftCharge),
        itemsMask,
        d.finish === null ? -1 : r2(d.finish),
        d.magnetTargetId ? (slotById.get(d.magnetTargetId) ?? -1) : -1,
      );
    }
    return base;
  });

  const hazards = race.hazards.map((h) => [h.id, r1(h.distance), r1(h.lane)]);
  const projectiles = race.projectiles.map((p) => [
    p.id,
    p.kind === "waterfly" ? 1 : 0,
    r1(p.distance),
    r1(p.lane),
    p.targetId ? (slotById.get(p.targetId) ?? -1) : -1,
  ]);
  const events: [number, number, string][] = race.events.map((e) => [
    e.id,
    Math.max(0, EVENT_KINDS.indexOf(e.kind)),
    e.text,
  ]);

  return [
    Math.max(0, PHASE_LIST.indexOf(race.phase)),
    r2(race.clock),
    boxMask,
    drivers,
    hazards,
    projectiles,
    events,
  ];
}

export function applyRaceTick(base: Race, tick: CompactTick): Race {
  const [phaseIdx, clock, boxMask, driversRaw, hazardsRaw, projsRaw, eventsRaw] =
    tick;
  base.phase = PHASE_LIST[phaseIdx] ?? base.phase;
  base.clock = clock;

  const boxCount = totalItemBoxCount(base.mapId);
  if (base.boxCooldowns.length !== boxCount) {
    base.boxCooldowns = Array(boxCount).fill(0);
  }
  for (let i = 0; i < boxCount; i++) {
    base.boxCooldowns[i] = (boxMask & (1 << i)) !== 0 ? 0 : 1;
  }

  const bySlot = new Map<number, Driver>();
  for (const d of base.drivers) bySlot.set(d.slot, d);

  for (const row of driversRaw) {
    const slot = row[0] as number;
    const d = bySlot.get(slot);
    if (!d) continue;
    d.distance = row[1] as number;
    d.lane = row[2] as number;
    d.y = row[3] as number;
    d.speed = row[4] as number;
    d.energy = row[5] as number;
    const flags = row[6] as number;
    d.connected = (flags & 1) !== 0;
    d.boosting = (flags & 2) !== 0;
    d.drifting = (flags & 4) !== 0;
    d.attackSide = (flags & 8) !== 0 ? 1 : -1;
    d.attackKind = (flags & 16) !== 0 ? "punch" : "kick";
    d.lightningTimer = (flags & 32) !== 0 ? 0.4 : 0;
    d.superNitroTimer = (flags & 64) !== 0 ? 0.5 : 0;
    d.wallHit = (flags & 128) !== 0 ? 0.2 : 0;
    d.slipstreaming = (flags & 256) !== 0;
    d.airTrickDone = (flags & 512) !== 0;
    d.empTimer = (flags & 1024) !== 0 ? 0.4 : 0;
    d.cwwTimer = (flags & 2048) !== 0 ? 0.5 : 0;
    d.driftTier = ((flags >> 12) & 3) as 0 | 1 | 2 | 3;
    d.steerAngle = row[7] as number;
    d.spinAngle = row[8] as number;

    if (row.length > 9) {
      d.stunTimer = row[9] as number;
      d.waterTimer = row[10] as number;
      d.shieldTimer = row[11] as number;
      d.magnetTimer = row[12] as number;
      d.attackTimer = row[13] as number;
      d.hitFlash = row[14] as number;
      d.miniBoost = row[15] as number;
      d.driftCharge = row[16] as number;
      const itemsStr = row[17] as string;
      d.items = itemsStr
        ? itemsStr
            .split(",")
            .map((c) => ITEM_CODE_LIST[Number(c)])
            .filter(Boolean)
        : [];
      const fin = row[18] as number;
      d.finish = fin < 0 ? null : fin;
      const magSlot = row[19] as number;
      d.magnetTargetId =
        magSlot >= 0 ? (bySlot.get(magSlot)?.id ?? "") : "";
    } else {
      d.stunTimer = 0;
      d.waterTimer = 0;
      d.shieldTimer = 0;
      d.magnetTimer = 0;
      d.attackTimer = 0;
      d.hitFlash = 0;
      d.miniBoost = 0;
      d.driftCharge = 0;
      d.items = [];
      d.finish = null;
      d.magnetTargetId = "";
    }
  }

  base.hazards = hazardsRaw.map(([id, distance, lane]) => ({
    id,
    kind: "banana",
    ownerId: "",
    distance,
    lane,
    ttl: 10,
  }));
  base.projectiles = projsRaw.map(([id, kindIdx, distance, lane, targetSlot]) => ({
    id,
    kind: kindIdx === 1 ? "waterfly" : "missile",
    ownerId: "",
    targetId:
      typeof targetSlot === "number" && targetSlot >= 0
        ? (bySlot.get(targetSlot)?.id ?? "")
        : "",
    distance,
    lane,
    speed: 80,
    ttl: 2,
  }));
  base.events = eventsRaw.map(([id, kindIdx, text]) => ({
    id,
    kind: EVENT_KINDS[kindIdx] ?? "item",
    text,
    at: clock,
  }));

  return base;
}
