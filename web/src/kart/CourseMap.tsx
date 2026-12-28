import { useEffect, useRef } from "react";
import {
  sampleTrack,
  TRACK_MAPS,
  KART_COLORS,
  type Race,
  type MapId,
  type TrackSample,
} from "../../../shared/kart";
const hue = (slot: number) =>
  "#" + KART_COLORS[slot % KART_COLORS.length].toString(16).padStart(6, "0");
// Precompute static minimap projection per map at module load (0 cost per frame!)
const MAP_W = 240;
const MAP_H = 158;
const MAP_CACHE = new Map<
  MapId,
  {
    path: { x: number; y: number }[];
    pads: { x: number; y: number }[];
    ramps: { x: number; y: number }[];
    toX: (x: number) => number;
    toY: (z: number) => number;
  }
>();

for (const cfg of TRACK_MAPS) {
  const pts = Array.from({ length: 120 }, (_, i) =>
    sampleTrack((i / 120) * cfg.length, undefined, cfg.id),
  );
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 16;
  const scale = Math.min(
    (MAP_W - pad * 2) / Math.max(1, maxX - minX),
    (MAP_H - pad * 2) / Math.max(1, maxZ - minZ),
  );
  const offsetX = (MAP_W - (maxX - minX) * scale) / 2;
  const offsetY = (MAP_H - (maxZ - minZ) * scale) / 2;
  const toX = (x: number) => offsetX + (x - minX) * scale;
  const toY = (z: number) => offsetY + (z - minZ) * scale;
  MAP_CACHE.set(cfg.id, {
    path: pts.map((p) => ({ x: toX(p.x), y: toY(p.z) })),
    pads: cfg.boostPads.map((bp) => {
      const s = sampleTrack(bp.distance, undefined, cfg.id);
      return { x: toX(s.x), y: toY(s.z) };
    }),
    ramps: cfg.ramps.map((rm) => {
      const s = sampleTrack(rm.distance, undefined, cfg.id);
      return { x: toX(s.x), y: toY(s.z) };
    }),
    toX,
    toY,
  });
}

const mapScratch: TrackSample = {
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

export default function CourseMap({
  race,
  focusId,
}: {
  race: Race;
  focusId: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    const cached = MAP_CACHE.get(race.mapId) ?? MAP_CACHE.get("tideline")!;
    if (!ctx) return;
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    ctx.beginPath();
    cached.path.forEach((p, idx) =>
      idx ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y),
    );
    ctx.closePath();
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 9;
    ctx.lineJoin = "round";
    ctx.stroke();

    ctx.strokeStyle = "#cde4f0";
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.fillStyle = "#00e5ff";
    for (const p of cached.pads) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#f59e0b";
    for (const r of cached.ramps) {
      ctx.fillRect(r.x - 2.5, r.y - 2.5, 5, 5);
    }

    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(cached.path[0].x - 2.5, cached.path[0].y - 6, 5, 12);

    for (const driver of [...race.drivers].sort(
      (a, b) => Number(a.id === focusId) - Number(b.id === focusId),
    )) {
      const s = sampleTrack(driver.distance, mapScratch, race.mapId);
      const px = cached.toX(s.x);
      const py = cached.toY(s.z);
      const isSelf = driver.id === focusId;
      ctx.beginPath();
      ctx.arc(px, py, isSelf ? 5.2 : driver.bot ? 3.2 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = hue(driver.slot);
      ctx.fill();
      if (isSelf) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.stroke();
      }
    }
  }, [race, focusId]);

  return (
    <canvas
      className="kart-map"
      width={MAP_W}
      height={MAP_H}
      ref={ref}
      aria-label="赛道小地图"
    />
  );
}
