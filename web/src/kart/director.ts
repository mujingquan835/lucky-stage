import { getMapConfig, ranking, type Race } from "../../../shared/kart.ts";
import type { StageKartCamera } from "../../../shared/stage.ts";

export type Shot = {
  id: string;
  mode: Exclude<StageKartCamera, "auto"> | "pack" | "flank";
  title: string;
};

// Race time keeps the shot cadence independent of frame rate and packet frequency.
export class RaceDirector {
  shot: Shot = { id: "", mode: "pack", title: "发车区" };
  private since = -1;
  private lastSeen = new Map<string, number>();
  private previous = new Map<string, number>();
  private passedAt = new Map<string, number>();
  private lastTime = -1;
  private auto = false;

  update(race: Race, selection: StageKartCamera): Shot {
    const order = ranking(race.drivers);
    const leader = order[0]?.id ?? "";
    const t = race.clock;
    if (race.phase !== "running" || selection !== "auto" || t < this.lastTime) {
      this.lastSeen.clear();
      this.previous.clear();
      this.passedAt.clear();
      this.auto = false;
    }
    this.lastTime = t;
    if (selection !== "auto" || race.phase !== "running") {
      return (this.shot = {
        id: leader,
        mode: selection === "auto" ? "pack" : selection,
        title: "发车区",
      });
    }
    const active = order.filter((d) => d.connected && d.finish === null);
    const cut = (id: string, mode: Shot["mode"], title: string) => {
      this.since = t;
      this.lastSeen.set(id, t);
      this.auto = true;
      return (this.shot = { id, mode, title });
    };
    if (!active.length) return cut(leader, "chase", "全场战况");
    active.forEach((d, i) => {
      const ahead = this.previous.get(d.id);
      if (
        ahead !== undefined &&
        ahead > i &&
        active
          .slice(i + 1)
          .some((other) => (this.previous.get(other.id) ?? Infinity) < ahead)
      )
        this.passedAt.set(d.id, t);
      this.previous.set(d.id, i);
    });
    const front = active[0];
    const cfg = getMapConfig(race.mapId);
    const left = cfg.length * cfg.laps - front.distance;
    const current = active.find((d) => d.id === this.shot.id);
    const held = t - this.since;
    if (left <= Math.max(42, front.speed * 2.35)) {
      if (
        this.auto &&
        this.shot.title === "冲线直击" &&
        current &&
        (current === front || held < 0.85)
      )
        return this.shot;
      return cut(front.id, "flank", "冲线直击");
    }
    if (t < 3.2) {
      if (this.auto && current) return this.shot;
      return cut(active[Math.floor(active.length / 2)].id, "pack", "集体发车");
    }
    if (this.auto && current && held < 3.2) return this.shot;
    let best = -Infinity;
    let target = front;
    let title = "车手特写";
    for (const [i, d] of active.entries()) {
      const gap = i ? active[i - 1].distance - d.distance : Infinity;
      const pass = t - (this.passedAt.get(d.id) ?? -99) < 1.3;
      const sprint = d.boosting || d.cwwTimer > 0 || d.superNitroTimer > 0;
      const fresh = this.lastSeen.get(d.id);
      const score =
        (fresh === undefined ? 16 : Math.min(15, (t - fresh) * 0.38)) +
        (pass ? 7 : 0) +
        (gap < 13 ? 5 : 0) +
        (sprint ? 3 : 0) +
        (d === front ? 2 : 0) -
        (this.auto && current === d ? 12 : 0);
      if (score > best) {
        best = score;
        target = d;
        title = pass
          ? "超车直击"
          : gap < 13
            ? i === 1
              ? "头名争夺"
              : "贴身追逐"
            : sprint
              ? "加速突围"
              : i === 0
                ? "领跑车手"
                : "车手特写";
      }
    }
    if (
      this.auto &&
      current &&
      this.shot.mode !== "pack" &&
      held < 4.8 &&
      title !== "超车直击"
    )
      return this.shot;
    return cut(
      target.id,
      (title === "超车直击" && this.shot.mode !== "flank") ||
        (target === current && this.shot.mode === "chase")
        ? "flank"
        : "chase",
      title,
    );
  }
}
