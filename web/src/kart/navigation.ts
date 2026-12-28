import { sampleTrack, getMapConfig, type MapId } from "../../../shared/kart.ts";

// Integrate the upcoming heading change, ignoring tiny bends and ending at the finish.
export function bendHint(mapId: MapId, distance: number, speed: number) {
  const map = getMapConfig(mapId);
  const horizon = Math.min(
    map.length * map.laps - distance,
    Math.max(32, speed * 1.35),
  );
  let angle = 0;
  for (let m = 4; m <= horizon; m += 4) {
    const k = sampleTrack(distance + m, undefined, mapId).curvature;
    if (k * angle < 0 && Math.abs(k) > 0.006) angle = 0;
    angle += k * 4;
    if (Math.abs(angle) > 0.5) return angle > 0 ? "右弯  ↱" : "↰  左弯";
  }
  return "";
}

export function racingHint(
  mapId: MapId,
  distance: number,
  speed: number,
  lane: number,
) {
  const map = getMapConfig(mapId);
  if (distance >= map.length * map.laps - 35) return "终点冲刺";
  if (Math.abs(lane) > map.roadHalf)
    return lane > 0 ? "◀  左移回赛道" : "右移回赛道  ▶";
  const turn = bendHint(mapId, distance, speed);
  if (turn) return turn;
  const lap = Math.max(0, distance) % map.length;
  for (const pad of map.boostPads) {
    const ahead = pad.distance - lap;
    if (ahead > 3 && ahead < Math.max(34, speed * 1.15)) {
      const diff = pad.lane - lane;
      return Math.abs(diff) < 1.85
        ? "已对准加速带"
        : diff < 0
          ? "◀  左侧加速带"
          : "右侧加速带  ▶";
    }
  }
  return "";
}
