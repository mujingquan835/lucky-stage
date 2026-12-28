import test from "node:test";
import assert from "node:assert/strict";
import {
  newRace,
  newDriver,
  TRACK_MAPS,
  sampleTrack,
  advanceRace,
} from "../shared/kart.ts";
import { RaceDirector } from "../web/src/kart/director.ts";
import { bendHint } from "../web/src/kart/navigation.ts";

function field(n = 10) {
  const race = newRace("tideline", false);
  race.phase = "running";
  race.drivers = Array.from({ length: n }, (_, i) => ({
    ...newDriver(String(i), i, "车手" + i),
    distance: 400 - i * 20,
    speed: 40,
  }));
  return race;
}

test("导播轮转十位分散车手，超车切镜有最短停留，手动视角不被接管", () => {
  const d = new RaceDirector(),
    race = field();
  const shots = new Set<string>();
  for (let i = 0; i < 110; i++) {
    race.clock = i / 2;
    const shot = d.update(race, "auto");
    shots.add(shot.id);
    if (i === 0) assert.equal(shot.mode, "pack");
  }
  assert.equal(shots.size, 10);
  assert.equal(d.update(race, "god-overview").mode, "god-overview");
  const first = d.update(race, "auto");
  race.clock += 2.9;
  race.drivers[1].distance = 405;
  assert.equal(d.update(race, "auto"), first);
  race.clock += 0.4;
  assert.equal(d.update(race, "auto").title, "超车直击");
  race.drivers[1].connected = false;
  assert.notEqual(d.update(race, "auto").id, "1");
});

test("冲线优先，已完赛车手让镜给下一位，重新发车清空历史", () => {
  const d = new RaceDirector(),
    race = field(2);
  race.clock = 38;
  race.drivers[0].distance = 1810;
  race.drivers[1].distance = 1790;
  assert.equal(d.update(race, "auto").title, "冲线直击");
  race.drivers[0].finish = 39;
  assert.equal(d.update(race, "auto").id, "1");
  assert.equal(d.update(field(), "auto").mode, "pack");
});

test("四图可预告左右弯，终点后不提示下一圈", () => {
  for (const map of TRACK_MAPS) {
    const hints = Array.from({ length: map.length }, (_, m) =>
      bendHint(map.id, m, 45),
    );
    assert.ok(hints.some((s) => s.includes("左弯")));
    assert.ok(hints.some((s) => s.includes("右弯")));
    assert.equal(bendHint(map.id, map.length * map.laps - 1, 45), "");
  }
});

test("同一弯道走内线更快，连续贴墙不会每帧重复扣速", () => {
  const at = Array.from({ length: 160 }, (_, i) => i).find(
    (m) => Math.abs(sampleTrack(m).curvature) > 0.025,
  )!;
  const run = (lane: number, wallHit = 0) => {
    const r = field(1),
      a = r.drivers[0];
    Object.assign(a, {
      distance: at,
      lane,
      wallHit,
      lateralSpeed: lane > 6 ? 8 : 0,
    });
    advanceRace(r, new Map(), 1 / 60);
    return a.speed;
  };
  const side = Math.sign(sampleTrack(at).curvature);
  assert.ok(run(side * 3) > run(-side * 3));
  assert.ok(run(6.75, 0.2) > run(6.75));
});

import { racingHint } from "../web/src/kart/navigation.ts";
test("海岛加速带给出相对方向，终点不重复报下一圈", () => {
  assert.match(racingHint("tideline", 50, 42, 3), /左侧加速带/);
  assert.match(racingHint("tideline", 50, 42, -1), /已对准/);
  assert.match(racingHint("tideline", 50, 42, 6.4), /左移/);
  assert.match(racingHint("tideline", 1850, 42, 0), /终点/);
});

test("四图松手可退出两侧护栏，持续打方向仍由车手控制", () => {
  for (const map of TRACK_MAPS)
    for (const side of [-1, 1]) {
      const run = (steer: number) => {
        const r = newRace(map.id, false);
        r.phase = "running";
        const d = newDriver("p", 0, "试驾");
        Object.assign(d, { distance: 5, lane: map.wallHalf * side, speed: 35 });
        r.drivers = [d];
        const input = new Map([["p", { steer, boost: false, drift: false }]]);
        for (let i = 0; i < 35; i++) advanceRace(r, input, 1 / 60);
        return d.lane * side;
      };
      assert.ok(run(0) < map.roadHalf, map.id);
      assert.ok(run(side) > map.roadHalf, map.id);
    }
});
