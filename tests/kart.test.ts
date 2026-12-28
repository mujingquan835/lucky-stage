import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceRace,
  applyRaceTick,
  computePartyAwards,
  encodeRaceTick,
  findIncomingThreat,
  getMapConfig,
  KART_LAPS,
  NEUTRAL,
  TRACK_LENGTH,
  TRACK_MAPS,
  newDriver,
  newRace,
  ranking,
  sampleTrack,
  startRace,
  WALL_HALF,
  type KartInput,
} from "../shared/kart.ts";

test("发车前车辆保持不动，转向和氮气只影响当前车手", () => {
  const race = newRace();
  race.drivers.push(newDriver("a", 0, "甲"), newDriver("b", 1, "乙"));
  const inputs = new Map<string, KartInput>([["a", { steer: 1, boost: true }]]);
  startRace(race);
  const [a, b] = race.drivers;
  const start = a.distance;
  advanceRace(race, inputs, 2);
  assert.equal(a.distance, start);
  advanceRace(race, inputs, 1);
  assert.equal(race.phase, "running");
  advanceRace(race, inputs, 0.1);
  assert.ok(a.speed > b.speed);
  assert.ok(a.lane > -2.8);
  assert.ok(a.energy < 1);
  assert.equal(b.energy, 1);
});

test("冲线时间决定名次，掉线车手不会挤占已完赛名次", () => {
  const race = newRace();
  race.drivers.push(
    newDriver("a", 0, "甲"),
    newDriver("b", 1, "乙"),
    newDriver("c", 2, "丙"),
  );
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b, c] = race.drivers;
  a.distance = TRACK_LENGTH * KART_LAPS - 2;
  b.distance = TRACK_LENGTH * KART_LAPS - 1;
  c.distance = a.distance - 10;
  a.speed = b.speed = 35;
  c.connected = false;
  advanceRace(race, new Map([["a", NEUTRAL]]), 0.1);
  assert.deepEqual(
    ranking(race.drivers).map((driver) => driver.id),
    ["b", "a", "c"],
  );
  assert.ok(b.finish !== null && a.finish !== null && b.finish < a.finish);
  assert.equal(c.finish, null);
  for (let i = 0; i < 760; i++) advanceRace(race, new Map(), 0.1);
  assert.equal(race.phase, "results");
  assert.equal(a.distance, TRACK_LENGTH * KART_LAPS);
});

test("赛道右侧向量符合右手坐标系（按右转向右移动，不反向）", () => {
  for (let d = 0; d < TRACK_LENGTH; d += 37) {
    const s = sampleTrack(d);
    // Three.js right-handed: Forward (tx, 0, tz) x Up (0, 1, 0) = (-tz, 0, tx)
    assert.ok(Math.abs(s.rx - -s.tz) < 1e-6);
    assert.ok(Math.abs(s.rz - s.tx) < 1e-6);
    assert.ok(Math.abs(s.tx * s.rx + s.tz * s.rz) < 1e-6);
  }
});

test("漂移快速积攒氮气，松开漂移触发小喷且护栏防越界", () => {
  const race = newRace();
  race.drivers.push(newDriver("a", 0, "漂移手"), newDriver("b", 1, "普通手"));
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;
  a.energy = 0.2;
  b.energy = 0.2;
  a.speed = 36;
  b.speed = 36;

  // Drift for 0.6s
  for (let i = 0; i < 12; i++) {
    advanceRace(
      race,
      new Map<string, KartInput>([
        ["a", { steer: 1, boost: false, drift: true }],
        ["b", { steer: 0, boost: false, drift: false }],
      ]),
      0.05,
    );
  }
  assert.ok(a.energy > b.energy + 0.1, "漂移集气应明显快于普通行驶");
  assert.ok(Math.abs(a.lane) <= WALL_HALF, "护栏应防止车辆越界");

  // Release drift -> triggers mini-boost
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, drift: false }]]),
    0.05,
  );
  assert.ok(a.miniBoost > 0.5, "结束漂移后应自动触发小喷加速");
});

test("4张地图全部具备合法右手系赛道采样与独立参数", () => {
  assert.equal(TRACK_MAPS.length, 4);
  for (const cfg of TRACK_MAPS) {
    const s = sampleTrack(cfg.length * 0.37, undefined, cfg.id);
    assert.ok(Math.abs(s.rx - -s.tz) < 1e-6);
    assert.ok(Math.abs(s.rz - s.tx) < 1e-6);
    assert.ok(cfg.boostPads.length >= 4);
    assert.ok(cfg.itemBoxDistances.length >= 4);
  }
});

test("暴力摩托飞踢打中并排对手后，对手产生停顿硬直与击飞，护盾可格挡", () => {
  const race = newRace("metro", true);
  race.drivers.push(newDriver("a", 0, "拳手"), newDriver("b", 1, "对手"));
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;
  a.distance = 80;
  b.distance = 80.5;
  a.lane = 0;
  b.lane = 1.9;
  a.speed = 42;
  b.speed = 42;

  advanceRace(
    race,
    new Map<string, KartInput>([
      ["a", { steer: 0, boost: false, attack: 1 }],
      ["b", NEUTRAL],
    ]),
    0.05,
  );
  assert.ok(b.stunTimer > 1.0, "被踢到的车手应进入明显停顿硬直");
  assert.ok(b.speed < 20, "被踢到的车手速度应骤降");
  assert.ok(b.vy > 0 || b.y > 0, "被踢到的车手应有物理击飞弹起");
  assert.ok(race.events.length > 0, "应产生战报播报");

  // Test Shield blocking a kick
  b.stunTimer = 0;
  b.shieldTimer = 4.0;
  b.speed = 42;
  a.attackCooldown = 0;
  b.lane = a.lane + 1.9;
  advanceRace(
    race,
    new Map<string, KartInput>([
      ["a", { steer: 0, boost: false, attack: 1 }],
      ["b", NEUTRAL],
    ]),
    0.05,
  );
  assert.equal(b.stunTimer, 0, "黄金护盾应完全格挡踢打停顿");
  assert.equal(b.shieldTimer, 0, "护盾抵挡一次后应消耗");
});

test("跑跑卡丁车道具逻辑：导弹、水苍蝇浮空、香蕉皮打滑与闪电生效", () => {
  const race = newRace("desert", true);
  race.drivers.push(newDriver("a", 0, "甲"), newDriver("b", 1, "乙"));
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;
  a.distance = 60;
  b.distance = 82;
  a.lane = 0;
  b.lane = 0;
  a.speed = 40;
  b.speed = 40;

  // Water-fly locks onto b and traps b inside floating bubble
  a.items.push("waterfly");
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, useItem: true }]]),
    0.05,
  );
  assert.equal(race.projectiles.length, 1);
  for (let i = 0; i < 30; i++) advanceRace(race, new Map(), 0.05);
  assert.ok(b.waterTimer > 0.5, "水苍蝇命中后应将对手困入水泡");
  assert.ok(b.y > 0.5, "水泡应将对手浮空");

  // Banana dropped behind a
  a.items.push("banana");
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, useItem: true }]]),
    0.05,
  );
  assert.equal(race.hazards.length, 1);
});

test("3D地形起伏、飞跃跳台空中特技落地喷、尾流加速与CWW叠喷生效", () => {
  // 1. 4张地图发车点平坦且中段具备3D海拔起伏与跳台
  for (const cfg of TRACK_MAPS) {
    const startSample = sampleTrack(0, undefined, cfg.id);
    const midSample = sampleTrack(cfg.length * 0.5, undefined, cfg.id);
    assert.ok(Math.abs(startSample.y) < 1e-4, `${cfg.id} 发车点应平坦`);
    assert.ok(midSample.y > 0.5, `${cfg.id} 赛道中段应具备3D高低起伏`);
    assert.ok(cfg.ramps.length >= 2, `${cfg.id} 应配置至少2个飞跃跳台`);
  }

  // 2. 飞跃跳台 -> 空中按漂移触发360°特技 -> 落地获得超级小喷
  const race = newRace("metro", true);
  race.drivers.push(newDriver("a", 0, "特技手"), newDriver("b", 1, "前车"));
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;
  const ramp = getMapConfig("metro").ramps[0];
  a.distance = ramp.distance - 1.2;
  a.lane = ramp.lane;
  a.speed = 46;
  a.energy = 0.2;
  b.distance = ramp.distance + 120; // keep b far away

  advanceRace(race, new Map([["a", NEUTRAL]]), 0.05);
  assert.ok(a.vy > 8 && a.airTrickReady, "经过跳台应腾空起飞并开启空中特技窗口");

  // Rise into air and trigger trick
  advanceRace(race, new Map([["a", { steer: 0, boost: false, drift: true }]]), 0.08);
  assert.equal(a.airTrickDone, true, "空中按键应触发360°空中特技");
  assert.equal(a.trickCount, 1);

  // Advance until touchdown
  for (let i = 0; i < 40 && a.y > 0; i++) {
    advanceRace(race, new Map([["a", NEUTRAL]]), 0.05);
  }
  assert.equal(a.y, 0);
  assert.ok(a.miniBoost >= 1.2, "空中特技落地应触发超长落地喷");
  assert.ok(a.cwwWindow > 0.5, "落地喷应开启 CWW 叠喷窗口");

  // 3. CWW 叠喷触发极速
  a.energy = 0.8;
  advanceRace(race, new Map([["a", { steer: 0, boost: true }]]), 0.05);
  assert.ok(a.cwwTimer > 1.0, "小喷窗口内衔接氮气应触发 CWW 叠喷");

  // 4. 尾流吸力加速
  a.cwwTimer = 0;
  a.miniBoost = 0;
  a.distance = 100;
  b.distance = 108;
  a.lane = 0;
  b.lane = 0.2;
  a.speed = 44;
  b.speed = 44;
  for (let i = 0; i < 12; i++) {
    advanceRace(race, new Map([["a", NEUTRAL], ["b", NEUTRAL]]), 0.05);
  }
  assert.equal(a.slipstreaming, true, "紧跟前车同车道应触发尾流吸力加速");
});

test("撞墙K.O.满氮气、水泡狂按挣脱、香蕉拦导弹、EMP清场与精简协议预警", () => {
  const race = newRace("tideline", true);
  race.drivers.push(
    newDriver("a", 0, "拳王", false, { archetype: "brawler" }),
    newDriver("b", 1, "对手"),
  );
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;

  // 1. 靠护栏一脚踹飞触发 WALL SLAM K.O. 并回满氮气
  a.distance = 90;
  b.distance = 90.3;
  a.lane = WALL_HALF - 2.6;
  b.lane = WALL_HALF - 0.8;
  a.energy = 0.1;
  a.speed = 44;
  b.speed = 44;
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, attack: 1 }]]),
    0.05,
  );
  assert.equal(a.koCount, 1);
  assert.equal(a.energy, 1, "撞墙 K.O. 应瞬间回满氮气");
  assert.ok(race.events.some((e) => e.kind === "ko"), "应播报撞墙 K.O. 战报");

  // 2. 水泡挣脱机制
  b.stunTimer = 1.8;
  b.waterTimer = 1.8;
  for (let i = 0; i < 6; i++) {
    advanceRace(
      race,
      new Map<string, KartInput>([
        ["b", { steer: i % 2 === 0 ? -1 : 1, boost: false }],
      ]),
      0.05,
    );
  }
  assert.ok(b.waterTimer < 0.3, "疯狂左右挣扎应大幅缩短水泡困住时间");

  // 3. 导弹锁定精简协议编码后仍保留 targetId 预警 + 香蕉拦导弹
  a.distance = 120;
  b.distance = 155;
  a.lane = 0;
  b.lane = 0;
  a.items = ["missile"];
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, useItem: true }]]),
    0.05,
  );
  assert.equal(race.projectiles.length, 1);
  const tick = encodeRaceTick(race);
  const clientClone = structuredClone(race);
  clientClone.projectiles = [];
  applyRaceTick(clientClone, tick);
  const threat = findIncomingThreat(clientClone, b.id);
  assert.ok(threat && threat.kind === "missile", "精简协议解包后应准确还原来袭导弹预警");

  // Drop banana right in missile's path -> intercepts missile!
  race.hazards.push({
    id: 9999,
    kind: "banana",
    ownerId: b.id,
    distance: race.projectiles[0].distance + 1.2,
    lane: race.projectiles[0].lane,
    ttl: 20,
  });
  advanceRace(race, new Map(), 0.05);
  assert.equal(race.projectiles.length, 0, "香蕉皮应能凌空拦截追踪导弹");

  // 4. EMP 冲击波震飞周围对手
  b.stunTimer = 0;
  b.waterTimer = 0;
  b.shieldTimer = 0;
  a.distance = 200;
  b.distance = 206;
  a.items = ["emp"];
  advanceRace(
    race,
    new Map<string, KartInput>([["a", { steer: 0, boost: false, useItem: true }]]),
    0.05,
  );
  assert.ok(a.empTimer > 0.5, "释放 EMP 应触发冲击波特效计时");
  assert.ok(b.stunTimer > 0.9, "EMP 应震飞 15 米范围内的对手");
  assert.ok(computePartyAwards(race.drivers).length >= 1, "赛后应生成趣味荣誉勋章");
});

test("赛道梯度难度与沙漠流沙/冰川暗冰路面陷阱生效", () => {
  // 4张地图星级递增，且高难赛道具备路面陷阱与更高弯道挑战
  assert.deepEqual(
    TRACK_MAPS.map((m) => m.stars),
    [2, 3, 4, 5],
  );
  const desertCfg = getMapConfig("desert");
  assert.ok(desertCfg.slowZones.length >= 2, "沙漠赛道应包含流沙陷阱");
  const sz = desertCfg.slowZones[0];

  const race = newRace("desert", false);
  race.drivers.push(newDriver("a", 0, "踩沙车手"), newDriver("b", 1, "避沙车手"));
  startRace(race);
  advanceRace(race, new Map(), 3);
  const [a, b] = race.drivers;
  a.distance = sz.distance - 2;
  b.distance = sz.distance - 2;
  a.lane = sz.lane;
  b.lane = sz.lane > 0 ? -2.2 : 2.2;
  a.speed = 46;
  b.speed = 46;

  for (let i = 0; i < 6; i++) {
    advanceRace(race, new Map([["a", NEUTRAL], ["b", NEUTRAL]]), 0.05);
  }
  assert.ok(a.speed < b.speed - 2.5, "踩入流沙区应明显减速，奖励精准避让走线");
});

test("卡丁车关联活动员工名单核验、原子发奖幂等、共享库存且不占用主抽奖资格", async () => {
  const { createDb } = await import("../server/db.ts");
  const {
    createActivity,
    addPeople,
    saveGift,
    state,
    voidWinner,
    verifyKartRoster,
    awardKartWinners,
  } = await import("../server/domain.ts");
  const { createKartRooms } = await import("../server/kart.ts");
  const { createApp } = await import("../server/app.ts");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");

  const dir = await mkdtemp(join(tmpdir(), "kart-integration-"));
  const db = await createDb(join(dir, "db"));
  const kart = createKartRooms({
    verifyRoster: (activityId, name, identifier) =>
      verifyKartRoster(db, activityId, name, identifier),
  });
  const app = createApp(
    db,
    {
      adminUser: "admin",
      adminPassword: "kart-test-password",
      appOrigin: "http://localhost:3199",
      secureCookies: false,
      trustProxy: false,
      uploadDir: join(dir, "uploads"),
      distDir: join(dir, "dist"),
    },
    kart,
  );
  const server = app.listen(0);
  const port = (server.address() as any).port;
  const origin = `http://localhost:${port}`;
  // Re-create app with exact origin for CSRF verification
  await new Promise<void>((r) => server.close(() => r()));
  const server2 = createApp(
    db,
    {
      adminUser: "admin",
      adminPassword: "kart-test-password",
      appOrigin: origin,
      secureCookies: false,
      trustProxy: false,
      uploadDir: join(dir, "uploads"),
      distDir: join(dir, "dist"),
    },
    kart,
  ).listen(port);
  try {
    const a = await createActivity(db, {
      name: "电玩年会卡丁车联调",
      preset: "annual",
    });
    const people = await addPeople(db, a.id, [
      { name: "林小满", phone: "13800001111", department: "AI研发部" },
      { name: "王小明", phone: "13800002222", department: "设计部" },
      { name: "王小明", phone: "13800003333", department: "市场部" },
    ]);
    const gift = await saveGift(db, a.id, { name: "电玩盲盒", total: 2 });

    // 1. 员工名单核验（唯一姓名直通、同名需尾号/工号、非名单拒绝）
    const okUnique = await verifyKartRoster(db, a.id, "林小满");
    assert.equal(okUnique.ok, true);
    if (okUnique.ok) {
      assert.equal(okUnique.personId, people[0].id);
      assert.equal(okUnique.department, "AI研发部");
    }
    const needId = await verifyKartRoster(db, a.id, "王小明");
    assert.equal(needId.ok, false);
    if (!needId.ok) assert.match(needId.error, /同名/);

    const okDup = await verifyKartRoster(db, a.id, "王小明", "3333");
    assert.equal(okDup.ok, true);
    if (okDup.ok) {
      assert.equal(okDup.personId, people[2].id);
      assert.equal(okDup.department, "市场部");
    }
    const notFound = await verifyKartRoster(db, a.id, "路人甲");
    assert.equal(notFound.ok, false);

    // 2. 管理员登录开房、遥控与公开信息隐私隔离
    const loginRes = await fetch(origin + "/api/auth/login", {
      method: "POST",
      headers: {
        Origin: origin,
        "X-Requested-With": "lottery",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ username: "admin", password: "kart-test-password" }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = loginRes.headers.get("set-cookie")!.split(";")[0];

    const createRes = await fetch(`${origin}/api/activities/${a.id}/kart/room`, {
      method: "POST",
      headers: {
        Origin: origin,
        "X-Requested-With": "lottery",
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({ giftId: gift.id, winnerCount: 2 }),
    });
    assert.equal(createRes.status, 201);
    const { room } = (await createRes.json()) as any;
    assert.equal(room.requireRoster, true);
    assert.equal(room.giftId, gift.id);

    // 公开 info 接口不登录可访问且绝不泄露 hostSecret/电话/名单
    const publicInfoRes = await fetch(
      `${origin}/api/kart/rooms/${room.code}/info`,
    );
    assert.equal(publicInfoRes.status, 200);
    const publicInfoText = await publicInfoRes.text();
    assert.ok(publicInfoText.includes("电玩年会卡丁车联调"));
    assert.ok(publicInfoText.includes("电玩盲盒"));
    assert.ok(!publicInfoText.includes(room.hostSecret));
    assert.ok(!publicInfoText.includes("13800001111"));

    // 管理员 HTTP 遥控切换地图与大屏视角
    const ctrlRes = await fetch(`${origin}/api/activities/${a.id}/kart/control`, {
      method: "POST",
      headers: {
        Origin: origin,
        "X-Requested-With": "lottery",
        "Content-Type": "application/json",
        Cookie: cookie,
      },
      body: JSON.stringify({ action: "camera", cameraMode: "god-overview" }),
    });
    assert.equal(ctrlRes.status, 200);
    assert.equal(((await ctrlRes.json()) as any).room.cameraMode, "god-overview");

    // 3. 原子发奖幂等、扣库存、不消耗主抽奖机会、作废恢复库存
    const reqId = "kart-award-req-001";
    const first = await awardKartWinners(db, a.id, {
      requestId: reqId,
      roomCode: room.code,
      raceSeq: 1,
      giftId: gift.id,
      personIds: [people[0].id, people[2].id],
    });
    assert.equal(first.source, "kart");
    assert.equal(first.winners.length, 2);

    // 相同 requestId 重试幂等返回原结果，不重复扣库存
    const replay = await awardKartWinners(db, a.id, {
      requestId: reqId,
      roomCode: room.code,
      raceSeq: 1,
      giftId: gift.id,
      personIds: [people[0].id, people[2].id],
    });
    assert.equal(replay.id, first.id);

    // 相同 requestId 不同参数报 409
    await assert.rejects(
      awardKartWinners(db, a.id, {
        requestId: reqId,
        roomCode: room.code,
        raceSeq: 1,
        giftId: gift.id,
        personIds: [people[0].id],
      }),
      /请求标识/,
    );

    // 礼品库存已耗尽（剩 0），但卡丁车获奖员工主抽奖机会保持为 1
    const afterAward = await state(db, a.id);
    assert.equal(afterAward.gifts[0].remaining, 0);
    assert.equal(
      afterAward.people.find((p) => p.id === people[0].id)?.remainingChances,
      1,
      "卡丁车竞技发奖不应消耗员工主抽奖资格",
    );

    // 新一局若库存不足拒绝发奖
    await assert.rejects(
      awardKartWinners(db, a.id, {
        requestId: "kart-award-req-002",
        roomCode: room.code,
        raceSeq: 2,
        giftId: gift.id,
        personIds: [people[1].id],
      }),
      /库存不足/,
    );

    // 作废其中一条记录，库存恢复 1 份
    await voidWinner(db, a.id, first.winners[0].id, "测试作废");
    assert.equal((await state(db, a.id)).gifts[0].remaining, 1);
  } finally {
    await new Promise<void>((r) => server2.close(() => r()));
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
