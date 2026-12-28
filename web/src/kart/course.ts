import { buildHarbor, onIsland } from "./harbor";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  ITEM_BOX_LANES,
  KART_COLORS,
  getMapConfig,
  sampleTrack,
  type Driver,
  type MapId,
  type TrackSample,
} from "../../../shared/kart";
import {
  createAsphaltTextures,
  createAuroraTexture,
  createBarrierTexture,
  createBoostPadTexture,
  createBuildingTexture,
  createCarbonTexture,
  createCheckeredTexture,
  createCurbTexture,
  createGantrySignTexture,
  createItemBoxTexture,
  createKartLiveryTexture,
  createOceanTexture,
  createRimTexture,
  createSkyDome,
  createSlowZoneTexture,
  createTerrainTexture,
  createTurnSignTexture,
} from "./textures";

const scratchSample: TrackSample = {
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

export function trackPosition(
  distance: number,
  lane: number,
  point: T.Vector3,
  mapId: MapId = "tideline",
) {
  const s = sampleTrack(distance, scratchSample, mapId);
  point.set(s.x + s.rx * lane, s.y, s.z + s.rz * lane);
  return point;
}

export type CourseAssets = {
  boostPadTex: T.CanvasTexture;
  turnSignTex: T.CanvasTexture;
  oceanTex: T.CanvasTexture | null;
  skyTex: T.CanvasTexture;
  gantries: T.Group[];
  startLights: T.MeshStandardMaterial[];
  itemBoxes: T.Mesh[];
  dispose: () => void;
};

function buildRibbonGeometry(
  mapId: MapId,
  trackLength: number,
  lowLane: number,
  highLane: number,
  yLow: number,
  yHigh: number,
  segments: number,
  uvTileLength: number,
) {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const normals = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const a = new T.Vector3();
  const b = new T.Vector3();
  const edge1 = new T.Vector3();
  const edge2 = new T.Vector3();
  const normal = new T.Vector3();

  for (let i = 0; i <= segments; i++) {
    const dist = (i / segments) * trackLength;
    const s = sampleTrack(dist, scratchSample, mapId);
    a.set(s.x + s.rx * lowLane, s.y + yLow, s.z + s.rz * lowLane);
    b.set(s.x + s.rx * highLane, s.y + yHigh, s.z + s.rz * highLane);

    edge1.subVectors(b, a);
    edge2.set(s.tx, s.slope, s.tz);
    normal.crossVectors(edge2, edge1).normalize();
    if (normal.y < 0) normal.negate();

    const idx3 = i * 6;
    positions[idx3] = a.x;
    positions[idx3 + 1] = a.y;
    positions[idx3 + 2] = a.z;
    positions[idx3 + 3] = b.x;
    positions[idx3 + 4] = b.y;
    positions[idx3 + 5] = b.z;

    normals[idx3] = normal.x;
    normals[idx3 + 1] = normal.y;
    normals[idx3 + 2] = normal.z;
    normals[idx3 + 3] = normal.x;
    normals[idx3 + 4] = normal.y;
    normals[idx3 + 5] = normal.z;

    const v = dist / uvTileLength;
    const idx2 = i * 4;
    uvs[idx2] = 0;
    uvs[idx2 + 1] = v;
    uvs[idx2 + 2] = 1;
    uvs[idx2 + 3] = v;

    if (i < segments) {
      const base = i * 2;
      if (highLane > lowLane)
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      else indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new T.BufferAttribute(normals, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildWallRibbonGeometry(
  mapId: MapId,
  trackLength: number,
  lane: number,
  yBottom: number,
  yTop: number,
  segments: number,
  uvTileLength: number,
  flipNormal: boolean,
) {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const dist = (i / segments) * trackLength;
    const s = sampleTrack(dist, scratchSample, mapId);
    const x = s.x + s.rx * lane;
    const z = s.z + s.rz * lane;

    const idx3 = i * 6;
    positions[idx3] = x;
    positions[idx3 + 1] = s.y + yBottom;
    positions[idx3 + 2] = z;
    positions[idx3 + 3] = x;
    positions[idx3 + 4] = s.y + yTop;
    positions[idx3 + 5] = z;

    const u = (lane > 0 ? -dist : dist) / uvTileLength;
    const idx2 = i * 4;
    uvs[idx2] = u;
    uvs[idx2 + 1] = 0;
    uvs[idx2 + 2] = u;
    uvs[idx2 + 3] = 1;

    if (i < segments) {
      const base = i * 2;
      if (flipNormal) {
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      } else {
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildCourse(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  mapId: MapId = "tideline",
): CourseAssets {
  const cfg = getMapConfig(mapId);
  const trackLen = cfg.length;
  const roadHalf = cfg.roadHalf;
  const wallHalf = cfg.wallHalf;
  const maxAniso = Math.min(
    16,
    Math.max(4, renderer.capabilities.getMaxAnisotropy() || 4),
  );

  const disposableTex: T.Texture[] = [];
  const trackTex = <T extends T.Texture>(tex: T): T => {
    tex.anisotropy = maxAniso;
    disposableTex.push(tex);
    return tex;
  };

  // Fast Sky Dome (no heavy PMREM IBL pass!)
  const skyTex = trackTex(createSkyDome(mapId));
  scene.background = skyTex;
  const fogColor =
    mapId === "metro"
      ? 0x1a1742
      : mapId === "desert"
        ? 0xf3c98b
        : mapId === "glacier"
          ? 0xcbeeff
          : 0xa6d8f2;
  scene.fog = new T.FogExp2(fogColor, 0.0011);

  // Crisp fast 2-light setup (Hemisphere + Sun Directional)
  const hemi = new T.HemisphereLight(
    mapId === "metro" ? 0xa5d8ff : 0xeaf6ff,
    mapId === "desert" ? 0x92400e : mapId === "glacier" ? 0x7dd3fc : 0x3b5a42,
    mapId === "metro" ? 1.25 : 1.5,
  );
  const sun = new T.DirectionalLight(
    mapId === "metro" ? 0xf5d0fe : mapId === "desert" ? 0xffe4b5 : 0xfff6e5,
    mapId === "metro" ? 1.65 : 1.95,
  );
  sun.position.set(-58, 92, 42);
  scene.add(hemi, sun);

  // 1. Terrain & Surroundings (MeshLambertMaterial = ultra-fast fragment shader!)
  let oceanTex: T.CanvasTexture | null = null;
  if (mapId === "tideline" || mapId === "glacier") {
    oceanTex = trackTex(createOceanTexture());
    const oceanMat = new T.MeshLambertMaterial({
      map: oceanTex,
      color: mapId === "glacier" ? 0x7dd3fc : 0xffffff,
    });
    const ocean = new T.Mesh(new T.PlaneGeometry(1800, 1800), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(-8, -1.25, -8);
    scene.add(ocean);

    const rimMat = new T.MeshLambertMaterial({
      color: mapId === "glacier" ? 0xbae6fd : 0xe6d2a2,
    });
    const rimMesh = new T.Mesh(
      new T.CylinderGeometry(1, 1.04, 1.2, 36),
      rimMat,
    );
    rimMesh.position.set(-6, -0.78, -10);
    if (mapId === "tideline") {
      rimMesh.position.set(-9, -0.78, 5);
      rimMesh.scale.set(94, 1, 53);
    } else rimMesh.scale.set(162, 1, 118);
    scene.add(rimMesh);
  } else {
    const outerFloor = new T.Mesh(
      new T.PlaneGeometry(1800, 1800),
      new T.MeshLambertMaterial({
        color: mapId === "metro" ? 0x0b1120 : 0xc28a46,
      }),
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.set(0, -1.2, 0);
    scene.add(outerFloor);
  }

  const terrainTex = trackTex(createTerrainTexture(mapId));
  const terrainMat = new T.MeshLambertMaterial({
    map: terrainTex,
  });
  const terrain = new T.Mesh(
    new T.CylinderGeometry(1, 1.02, 0.8, 36),
    terrainMat,
  );
  terrain.position.set(-6, -0.44, -10);
  if (mapId === "tideline") {
    terrain.position.set(-9, -0.44, 5);
    terrain.scale.set(87, 1, 47);
    buildHarbor(scene);
  } else terrain.scale.set(150, 1, 108);
  scene.add(terrain);

  // 2. Road Asphalt Ribbon (MeshPhongMaterial for crisp specular track sheen without heavy PBR!)
  const { map: asphaltMap, roughnessMap: asphaltRough } =
    createAsphaltTextures(mapId);
  trackTex(asphaltMap);
  asphaltRough.dispose();
  const asphaltMat = new T.MeshPhongMaterial({
    map: asphaltMap,
    shininess: mapId === "glacier" ? 75 : mapId === "metro" ? 45 : 22,
    specular: mapId === "glacier" ? 0x88ccff : 0x334155,
    side: T.DoubleSide,
  });
  scene.add(
    new T.Mesh(
      buildRibbonGeometry(
        mapId,
        trackLen,
        -roadHalf,
        roadHalf,
        0.04,
        0.04,
        240,
        13.5,
      ),
      asphaltMat,
    ),
  );

  // 3. Racing Curbs
  const curbTex = trackTex(createCurbTexture(mapId));
  const curbMat = new T.MeshLambertMaterial({
    map: curbTex,
    side: T.DoubleSide,
  });
  const curbOuter = roadHalf + 0.85;
  scene.add(
    new T.Mesh(
      buildRibbonGeometry(
        mapId,
        trackLen,
        -curbOuter,
        -roadHalf,
        0.075,
        0.048,
        240,
        4.4,
      ),
      curbMat,
    ),
    new T.Mesh(
      buildRibbonGeometry(
        mapId,
        trackLen,
        roadHalf,
        curbOuter,
        0.048,
        0.075,
        240,
        4.4,
      ),
      curbMat,
    ),
  );

  // 4. Trackside Guardrail Sponsor Barriers
  const barrierTex = trackTex(createBarrierTexture(mapId));
  const barrierMat = new T.MeshLambertMaterial({
    map: barrierTex,
    emissive: mapId === "metro" ? new T.Color(0x0ea5e9) : new T.Color(0x000000),
    emissiveIntensity: mapId === "metro" ? 0.25 : 0,
    side: T.DoubleSide,
  });
  const wallLane = wallHalf + 1.22;
  // Continuous safety apron closes the former gap between kerb and rail.
  const apron = new T.MeshBasicMaterial({
    color: mapId === "tideline" ? 0x156578 : 0x465369,
    side: T.DoubleSide,
  });
  for (const side of [-1, 1]) {
    scene.add(
      new T.Mesh(
        buildRibbonGeometry(
          mapId,
          trackLen,
          side * curbOuter,
          side * wallLane,
          0.075,
          0.075,
          240,
          6,
        ),
        apron,
      ),
    );
  }
  scene.add(
    new T.Mesh(
      buildWallRibbonGeometry(
        mapId,
        trackLen,
        -wallLane,
        -0.45,
        1.08,
        200,
        9.5,
        false,
      ),
      barrierMat,
    ),
    new T.Mesh(
      buildWallRibbonGeometry(
        mapId,
        trackLen,
        wallLane,
        -0.45,
        1.08,
        200,
        9.5,
        true,
      ),
      barrierMat,
    ),
  );

  // 4b. Elevated Skyway Under-Deck & Viaduct Pillars (1 single InstancedMesh draw call!)
  const bridgePillars: { x: number; y: number; z: number; yaw: number }[] = [];
  for (let d = 22; d < trackLen - 16; d += 26) {
    const s = sampleTrack(d, scratchSample, mapId);
    if (s.y > 0.55 || mapId === "tideline") {
      const yaw = Math.atan2(s.tx, s.tz);
      for (const side of [-1, 1]) {
        bridgePillars.push({
          x: s.x + s.rx * side * (roadHalf + 0.4),
          y: s.y,
          z: s.z + s.rz * side * (roadHalf + 0.4),
          yaw,
        });
      }
    }
  }
  if (bridgePillars.length > 0) {
    const pGeo = new T.BoxGeometry(1.05, 1, 1.05);
    const pMat = new T.MeshLambertMaterial({
      color:
        mapId === "metro"
          ? 0x1e293b
          : mapId === "desert"
            ? 0x9a6b39
            : mapId === "glacier"
              ? 0x94c5e8
              : 0x94a3b8,
    });
    const pInst = new T.InstancedMesh(pGeo, pMat, bridgePillars.length);
    const pDummy = new T.Object3D();
    bridgePillars.forEach((bp, idx) => {
      const h = bp.y + 1.2;
      pDummy.position.set(bp.x, bp.y - h / 2 - 0.1, bp.z);
      pDummy.rotation.set(0, bp.yaw, 0);
      pDummy.scale.set(1, h, 1);
      pDummy.updateMatrix();
      pInst.setMatrixAt(idx, pDummy.matrix);
    });
    pInst.instanceMatrix.needsUpdate = true;
    scene.add(pInst);
  }

  // 5. Glowing Animated Boost Pads & 3D Jump Ramps!
  const boostPadTex = trackTex(createBoostPadTexture());
  const boostPadMat = new T.MeshBasicMaterial({
    map: boostPadTex,
  });
  const padGeo = new T.PlaneGeometry(3.4, 7.6);
  padGeo.rotateX(-Math.PI / 2);
  for (const pad of cfg.boostPads) {
    const s = sampleTrack(pad.distance, scratchSample, mapId);
    const mesh = new T.Mesh(padGeo, boostPadMat);
    mesh.position.set(s.x + s.rx * pad.lane, s.y + 0.08, s.z + s.rz * pad.lane);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = Math.atan2(s.tx, s.tz);
    mesh.rotation.x = -Math.atan(s.slope);
    scene.add(mesh);
  }

  // 5b. 3D Neon Launch Jump Ramps (air-trick playgrounds!)
  const rampDeckMat = new T.MeshLambertMaterial({
    color: mapId === "metro" ? 0x0ea5e9 : 0xf59e0b,
    emissive: mapId === "metro" ? 0x0284c7 : 0xd97706,
    emissiveIntensity: 0.45,
  });
  const rampSideMat = new T.MeshLambertMaterial({ color: 0x0f172a });
  for (const ramp of cfg.ramps) {
    const s = sampleTrack(ramp.distance, scratchSample, mapId);
    const rg = new T.Group();
    rg.position.set(s.x + s.rx * ramp.lane, s.y, s.z + s.rz * ramp.lane);
    rg.rotation.order = "YXZ";
    rg.rotation.y = Math.atan2(s.tx, s.tz);
    rg.rotation.x = -Math.atan(s.slope);

    const deckLen = 7.4;
    const deck = new T.Mesh(
      new T.BoxGeometry(ramp.width, 0.24, deckLen),
      rampDeckMat,
    );
    deck.position.set(0, 0.72, -0.4);
    deck.rotation.x = -0.22; // Sloped upward along +Z forward direction!
    rg.add(deck);

    const stripe = new T.Mesh(
      new T.PlaneGeometry(ramp.width * 0.86, deckLen * 0.94),
      boostPadMat,
    );
    stripe.rotation.x = -Math.PI / 2 - 0.22;
    stripe.position.set(0, 0.86, -0.4);
    rg.add(stripe);

    for (const side of [-1, 1]) {
      const rail = new T.Mesh(
        new T.BoxGeometry(0.28, 0.95, deckLen * 0.92),
        rampSideMat,
      );
      rail.position.set(side * (ramp.width * 0.5 + 0.1), 0.58, -0.2);
      rail.rotation.x = -0.14;
      rg.add(rail);
      // Glowing launch pylon flanking the jump ramp lip!
      const pylon = new T.Mesh(
        new T.BoxGeometry(0.26, 2.8, 0.26),
        new T.MeshBasicMaterial({
          color: mapId === "metro" ? 0x00f0ff : 0xfbbf24,
        }),
      );
      pylon.position.set(side * (ramp.width * 0.5 + 0.24), 1.65, 2.8);
      rg.add(pylon);
    }
    scene.add(rg);
  }

  // 5c. Road Surface Hazard Zones (Quicksand / Black Ice patches on harder maps!)
  if (cfg.slowZones.length > 0) {
    const sandTex = cfg.slowZones.some((z) => z.kind === "sand")
      ? trackTex(createSlowZoneTexture("sand"))
      : null;
    const iceTex = cfg.slowZones.some((z) => z.kind === "ice")
      ? trackTex(createSlowZoneTexture("ice"))
      : null;
    const sandMat = sandTex
      ? new T.MeshBasicMaterial({
          map: sandTex,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        })
      : null;
    const iceMat = iceTex
      ? new T.MeshBasicMaterial({
          map: iceTex,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        })
      : null;
    for (const sz of cfg.slowZones) {
      const mat = sz.kind === "ice" ? iceMat : sandMat;
      if (!mat) continue;
      const s = sampleTrack(sz.distance, scratchSample, mapId);
      const geo = new T.PlaneGeometry(sz.width, sz.length);
      geo.rotateX(-Math.PI / 2);
      const mesh = new T.Mesh(geo, mat);
      mesh.position.set(
        s.x + s.rx * sz.lane,
        s.y + 0.088,
        s.z + s.rz * sz.lane,
      );
      mesh.rotation.order = "YXZ";
      mesh.rotation.y = Math.atan2(s.tx, s.tz);
      mesh.rotation.x = -Math.atan(s.slope);
      scene.add(mesh);
    }
  }

  // 5d. QQ Speed Glowing Sharp-Turn Chevron Signboards (automatically placed outside sharp turns!)
  const turnSignTex = trackTex(createTurnSignTexture());
  const turnSignMat = new T.MeshBasicMaterial({
    map: turnSignTex,
    side: T.DoubleSide,
  });
  const turnSignGeo = new T.PlaneGeometry(8.2, 2.1);
  let lastTurnDist = -40;
  for (let d = 32; d < trackLen - 20; d += 14) {
    const s = sampleTrack(d, scratchSample, mapId);
    if (Math.abs(s.curvature) > 0.0115 && d - lastTurnDist >= 26) {
      lastTurnDist = d;
      // Outside of the corner is opposite the turn direction!
      const outside = s.curvature > 0 ? -1 : 1;
      const board = new T.Mesh(turnSignGeo, turnSignMat);
      board.position.set(
        s.x + s.rx * outside * (wallHalf + 2.65),
        s.y + 2.35,
        s.z + s.rz * outside * (wallHalf + 2.65),
      );
      board.rotation.y =
        Math.atan2(s.tx, s.tz) +
        (outside > 0 ? Math.PI * 0.59 : -Math.PI * 0.59);
      if (s.curvature < 0) board.scale.x = -1; // Flip arrow direction for left turns!
      scene.add(board);
    }
  }

  // 5e. Signature Overhead Neon / Bridge / Pharaoh / Ice Archways!
  const archSpan = (wallHalf + 1.45) * 2;
  const archColor =
    mapId === "metro"
      ? 0x00f0ff
      : mapId === "desert"
        ? 0xf59e0b
        : mapId === "glacier"
          ? 0x7dd3fc
          : 0x38bdf8;
  const archAccent =
    mapId === "metro"
      ? 0xec4899
      : mapId === "desert"
        ? 0xfef08a
        : mapId === "glacier"
          ? 0xa855f7
          : 0xffffff;
  const archFrameMat = new T.MeshLambertMaterial({
    color:
      mapId === "desert" ? 0x92400e : mapId === "glacier" ? 0xe0f2fe : 0x1e293b,
  });
  const archGlowMat = new T.MeshBasicMaterial({ color: archColor });
  const archGlow2Mat = new T.MeshBasicMaterial({ color: archAccent });
  const archCount = mapId === "metro" ? 6 : 4;
  for (let i = 0; i < archCount; i++) {
    const dist = trackLen * (0.14 + (i / archCount) * 0.78);
    const s = sampleTrack(dist, scratchSample, mapId);
    const arch = new T.Group();
    arch.position.set(s.x, s.y, s.z);
    arch.rotation.y = Math.atan2(s.tx, s.tz);

    const pGeo = new T.BoxGeometry(0.65, 8.4, 0.9);
    for (const side of [-1, 1]) {
      const p = new T.Mesh(pGeo, archFrameMat);
      p.position.set(side * (archSpan * 0.5), 4.2, 0);
      arch.add(p);
      const neonStrip = new T.Mesh(
        new T.BoxGeometry(0.24, 7.8, 0.24),
        i % 2 === 0 ? archGlowMat : archGlow2Mat,
      );
      neonStrip.position.set(side * (archSpan * 0.5 - 0.35), 4.2, 0);
      arch.add(neonStrip);
    }
    const topBar = new T.Mesh(
      new T.BoxGeometry(archSpan + 1.2, 0.85, 0.95),
      archFrameMat,
    );
    topBar.position.set(0, 8.2, 0);
    arch.add(topBar);
    const topGlow = new T.Mesh(
      new T.BoxGeometry(archSpan - 0.6, 0.28, 0.32),
      i % 2 === 0 ? archGlow2Mat : archGlowMat,
    );
    topGlow.position.set(0, 7.72, 0);
    arch.add(topGlow);
    scene.add(arch);
  }

  // 5f. Shimmering Sky Aurora Ribbons for Glacier Map!
  if (mapId === "glacier") {
    const auroraTex = trackTex(createAuroraTexture());
    const auroraMat = new T.MeshBasicMaterial({
      map: auroraTex,
      transparent: true,
      opacity: 0.72,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    for (let i = 0; i < 3; i++) {
      const ribbon = new T.Mesh(new T.PlaneGeometry(340, 56), auroraMat);
      ribbon.position.set(-40 + i * 90, 92 + i * 16, -155 + i * 48);
      ribbon.rotation.set(0.18, -0.35 + i * 0.32, 0.08 * (i - 1));
      scene.add(ribbon);
    }
  }

  // 6. Spinning Glowing 3D KartRider Item Boxes!
  const itemBoxTex = trackTex(createItemBoxTexture());
  const itemBoxMat = new T.MeshLambertMaterial({
    map: itemBoxTex,
    emissive: new T.Color(0xfbbf24),
    emissiveMap: itemBoxTex,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
  });
  const boxGeo = new T.BoxGeometry(1.18, 1.18, 1.18);
  const itemBoxes: T.Mesh[] = [];
  for (const rowDist of cfg.itemBoxDistances) {
    const s = sampleTrack(rowDist, scratchSample, mapId);
    for (const lane of ITEM_BOX_LANES) {
      const box = new T.Mesh(boxGeo, itemBoxMat);
      box.position.set(s.x + s.rx * lane, s.y + 1.15, s.z + s.rz * lane);
      box.userData.baseY = s.y + 1.15;
      scene.add(box);
      itemBoxes.push(box);
    }
  }

  // 7. Start / Finish Checkered Strip & Gantries
  const checkTex = trackTex(createCheckeredTexture());
  const checkMesh = new T.Mesh(
    new T.PlaneGeometry(roadHalf * 2, 2.8),
    new T.MeshBasicMaterial({ map: checkTex }),
  );
  checkMesh.rotation.x = -Math.PI / 2;
  const s0 = sampleTrack(0, scratchSample, mapId);
  const checkGroup = new T.Group();
  checkGroup.position.set(s0.x, 0.062, s0.z);
  checkGroup.rotation.y = Math.atan2(s0.tx, s0.tz);
  checkGroup.add(checkMesh);
  scene.add(checkGroup);

  const startLights: T.MeshStandardMaterial[] = [];
  const steelMat = new T.MeshLambertMaterial({ color: 0xcbd5e1 });
  const darkMetal = new T.MeshLambertMaterial({ color: 0x1e293b });
  const gantries: T.Group[] = [];
  const addGantry = (
    meters: number,
    title: string,
    subtitle: string,
    withLights: boolean,
  ) => {
    const g = new T.Group();
    const s = sampleTrack(meters, scratchSample, mapId);
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = Math.atan2(s.tx, s.tz);

    const pillarGeo = new T.BoxGeometry(0.95, 7.2, 1.3);
    const baseGeo = new T.BoxGeometry(1.7, 0.7, 2.0);
    for (const side of [-1, 1]) {
      const px = side * (wallHalf + 1.35);
      const pillar = new T.Mesh(pillarGeo, steelMat);
      pillar.position.set(px, 3.6, 0);
      g.add(pillar);
      const base = new T.Mesh(baseGeo, darkMetal);
      base.position.set(px, 0.35, 0);
      g.add(base);
    }

    const beam = new T.Mesh(
      new T.BoxGeometry((wallHalf + 1.9) * 2, 2.35, 1.15),
      darkMetal,
    );
    beam.position.set(0, 6.9, 0);
    g.add(beam);

    const signTex = trackTex(createGantrySignTexture(title, subtitle));
    const signMat = new T.MeshBasicMaterial({ map: signTex });
    const signGeo = new T.PlaneGeometry((wallHalf + 1.45) * 2, 2.1);
    const frontFace = new T.Mesh(signGeo, signMat);
    frontFace.position.set(0, 6.9, -0.59);
    frontFace.rotation.y = Math.PI;
    const backFace = new T.Mesh(signGeo, signMat);
    backFace.position.set(0, 6.9, 0.59);
    g.add(frontFace, backFace);

    if (withLights) {
      const housing = new T.Mesh(new T.BoxGeometry(4.8, 0.9, 0.65), darkMetal);
      housing.position.set(0, 5.25, -0.55);
      g.add(housing);
      const bulbGeo = new T.CylinderGeometry(0.28, 0.28, 0.2, 16);
      bulbGeo.rotateX(Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const lMat = new T.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x000000,
          emissiveIntensity: 1.8,
          roughness: 0.2,
        });
        startLights.push(lMat);
        const bulb = new T.Mesh(bulbGeo, lMat);
        bulb.position.set((i - 1) * 1.45, 5.25, -0.82);
        g.add(bulb);
      }
    }
    gantries.push(g);
    scene.add(g);
  };
  addGantry(0, cfg.name, "START  /  FINISH  ·  3 LAPS", true);
  addGantry(trackLen * 0.48, "NITRO & COMBAT", cfg.subtitle, false);

  // 8. Grandstand near start straight
  const stand = new T.Group();
  const gs = sampleTrack(18, scratchSample, mapId);
  stand.position.set(gs.x + gs.rx * 14.5, 0, gs.z + gs.rz * 14.5);
  // Local X follows the straight, while the rear of the seats faces away from it.
  stand.rotation.y = Math.atan2(gs.tx, gs.tz) + Math.PI / 2;
  if (mapId === "tideline") {
    const base = new T.Mesh(new T.BoxGeometry(32, 2, 9), darkMetal);
    base.position.set(0, -1, -2.8);
    stand.add(base);
  }
  const standConcrete = new T.MeshLambertMaterial({ color: 0xe2e8f0 });
  const standAccent = new T.MeshLambertMaterial({
    color:
      mapId === "metro"
        ? 0x7c3aed
        : mapId === "desert"
          ? 0xd97706
          : mapId === "glacier"
            ? 0x0284c7
            : 0x1d4ed8,
  });
  const standCanopy = new T.MeshLambertMaterial({
    color: mapId === "metro" ? 0x06b6d4 : 0xdc2626,
  });
  for (let row = 0; row < 5; row++) {
    const tier = new T.Mesh(
      new T.BoxGeometry(28, 0.85 + row * 0.7, 1.5),
      row % 2 === 0 ? standConcrete : standAccent,
    );
    tier.position.set(0, (0.85 + row * 0.7) / 2, -row * 1.35);
    stand.add(tier);
  }
  const canopy = new T.Mesh(new T.BoxGeometry(30, 0.35, 7.6), standCanopy);
  canopy.position.set(0, 6.2, -2.8);
  canopy.rotation.x = -0.14;
  stand.add(canopy);
  scene.add(stand);

  // 9. Instanced Map-Specific Landmarks & Scenery (Ultra Low Draw Calls!)
  let seed = 202612 + mapId.charCodeAt(0) * 97;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const dummy = new T.Object3D();

  if (mapId === "metro") {
    const bTex = trackTex(createBuildingTexture());
    const bMat = new T.MeshLambertMaterial({
      map: bTex,
      emissive: new T.Color(0x38bdf8),
      emissiveMap: bTex,
      emissiveIntensity: 0.45,
    });
    const bGeo = new T.BoxGeometry(1, 1, 1);
    const bCount = 58;
    const buildings = new T.InstancedMesh(bGeo, bMat, bCount);
    for (let i = 0; i < bCount; i++) {
      const ring = i < 24 ? 155 + rand() * 85 : 22 + rand() * 35;
      const angle = (i / (i < 24 ? 24 : 34)) * Math.PI * 2 + rand() * 0.25;
      let bx = -10 + Math.cos(angle) * ring;
      let bz = -10 + Math.sin(angle) * ring * 0.72;
      if (i >= 24) {
        // Place inner skyline near safe center plaza
        bx = -22 + (rand() - 0.5) * 48;
        bz = -14 + (rand() - 0.5) * 42;
      }
      const w = 10 + rand() * 14;
      const d = 10 + rand() * 14;
      const h = i < 24 ? 26 + rand() * 54 : 18 + rand() * 36;
      dummy.position.set(bx, h / 2 - 1, bz);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buildings.setMatrixAt(i, dummy.matrix);
    }
    buildings.instanceMatrix.needsUpdate = true;
    scene.add(buildings);
  } else if (mapId === "desert") {
    const pyrGeo = new T.ConeGeometry(1, 1, 4);
    const pyrMat = new T.MeshLambertMaterial({
      color: 0xd99b43,
      flatShading: true,
    });
    const pyrSpecs = [
      { x: -18, z: -6, w: 34, h: 28 },
      { x: 24, z: 14, w: 22, h: 18 },
      { x: -155, z: -95, w: 72, h: 58 },
      { x: 165, z: -75, w: 64, h: 52 },
      { x: 140, z: 115, w: 56, h: 46 },
    ];
    for (const p of pyrSpecs) {
      const m = new T.Mesh(pyrGeo, pyrMat);
      m.position.set(p.x, p.h / 2 - 0.5, p.z);
      m.rotation.y = Math.PI / 4;
      m.scale.set(p.w, p.h, p.w);
      scene.add(m);
    }
    // Instanced sandstone rocks & cacti
    const rockGeo = new T.DodecahedronGeometry(1, 0);
    const rockMat = new T.MeshLambertMaterial({
      color: 0xb45309,
      flatShading: true,
    });
    const rocks = new T.InstancedMesh(rockGeo, rockMat, 48);
    for (let i = 0; i < 48; i++) {
      const dist = (i / 48) * trackLen;
      const s = sampleTrack(dist, scratchSample, mapId);
      const side = i % 2 === 0 ? -1 : 1;
      const off = side * (13 + rand() * 14);
      const sc = 1.4 + rand() * 3.4;
      dummy.position.set(s.x + s.rx * off, sc * 0.45, s.z + s.rz * off);
      dummy.rotation.set(rand(), rand() * 6, rand());
      dummy.scale.set(sc * 1.2, sc * 0.8, sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    scene.add(rocks);
  } else {
    // Coastal palms share one instanced crown geometry. Keep the alpine silhouette on ice.
    const treeCoords: { x: number; z: number; h: number; rot: number }[] = [];
    for (let i = 0; i < 60; i++) {
      const dist = (i / 60) * trackLen;
      const s = sampleTrack(dist, scratchSample, mapId);
      const inStandZone = dist < 44 || dist > trackLen - 18;
      const innerOff = -(12 + rand() * 9);
      treeCoords.push({
        x: s.x + s.rx * innerOff,
        z: s.z + s.rz * innerOff,
        h: 3.8 + rand() * 4.2,
        rot: rand() * Math.PI * 2,
      });
      if (!inStandZone && i % 2 === 0) {
        const outerOff = 12 + rand() * 7;
        treeCoords.push({
          x: s.x + s.rx * outerOff,
          z: s.z + s.rz * outerOff,
          h: 3.6 + rand() * 4.4,
          rot: rand() * Math.PI * 2,
        });
      }
    }
    if (mapId === "tideline") {
      for (let i = treeCoords.length - 1; i >= 0; i--) {
        const { x, z } = treeCoords[i];
        if (!onIsland(x, z, 1)) treeCoords.splice(i, 1);
      }
    }
    const trunkGeo = new T.CylinderGeometry(0.18, 0.34, 1, 7);
    const trunkMat = new T.MeshLambertMaterial({ color: 0x6b4c35 });
    const coast = mapId === "tideline";
    const foliageGeo = coast ? palmCrown() : new T.ConeGeometry(1.0, 2.2, 8);
    const foliageMat = new T.MeshLambertMaterial({
      color: mapId === "glacier" ? 0xbae6fd : 0xffffff,
      side: coast ? T.DoubleSide : T.FrontSide,
    });
    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const crowns1 = new T.InstancedMesh(
      foliageGeo,
      foliageMat,
      treeCoords.length,
    );
    const crowns2 = new T.InstancedMesh(
      foliageGeo,
      foliageMat,
      treeCoords.length,
    );
    const treeTint = new T.Color();
    treeCoords.forEach((tr, i) => {
      dummy.position.set(tr.x, tr.h * (coast ? 0.4 : 0.25), tr.z);
      dummy.rotation.set(0, tr.rot, 0);
      dummy.scale.set(1, tr.h * (coast ? 0.8 : 0.5), 1);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tr.x, tr.h * (coast ? 0.8 : 0.65), tr.z);
      dummy.scale.set(tr.h * 0.36, tr.h * 0.36, tr.h * 0.36);
      dummy.updateMatrix();
      crowns1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tr.x, tr.h * (coast ? 0.8 : 0.92), tr.z);
      if (coast) dummy.rotation.y += 0.49;
      dummy.scale.set(tr.h * 0.27, tr.h * 0.3, tr.h * 0.27);
      dummy.updateMatrix();
      crowns2.setMatrixAt(i, dummy.matrix);

      if (mapId === "glacier") {
        treeTint.setHSL(0.55, 0.35, 0.72 + rand() * 0.2);
      } else {
        treeTint.setHSL(
          0.36 + (rand() - 0.5) * 0.12,
          0.45,
          0.26 + rand() * 0.12,
        );
      }
      crowns1.setColorAt(i, treeTint);
      crowns2.setColorAt(i, treeTint.offsetHSL(0, 0.03, 0.08));
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns1.instanceMatrix.needsUpdate = true;
    crowns2.instanceMatrix.needsUpdate = true;
    if (crowns1.instanceColor) crowns1.instanceColor.needsUpdate = true;
    if (crowns2.instanceColor) crowns2.instanceColor.needsUpdate = true;
    scene.add(trunks, crowns1, crowns2);
  }

  // Trackside Floodlight Poles (all maps)
  const lampCount = 28;
  const poleGeo = new T.CylinderGeometry(0.1, 0.16, 7.6, 6);
  const lampHeadGeo = new T.BoxGeometry(1.5, 0.22, 0.48);
  const lampGlowMat = new T.MeshBasicMaterial({
    color: mapId === "metro" ? 0x38bdf8 : 0xfff3c4,
  });
  const poles = new T.InstancedMesh(poleGeo, steelMat, lampCount);
  const heads = new T.InstancedMesh(lampHeadGeo, lampGlowMat, lampCount);
  for (let i = 0; i < lampCount; i++) {
    const dist = (i / lampCount) * trackLen + 10;
    const side = i % 2 === 0 ? -1 : 1;
    const s = sampleTrack(dist, scratchSample, mapId);
    const lx = s.x + s.rx * side * (wallHalf + 1.65);
    const lz = s.z + s.rz * side * (wallHalf + 1.65);
    const yaw = Math.atan2(s.tx, s.tz);

    dummy.position.set(lx, s.y + 3.8, lz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);

    dummy.position.set(
      lx - s.rx * side * 0.65,
      s.y + 7.55,
      lz - s.rz * side * 0.65,
    );
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    heads.setMatrixAt(i, dummy.matrix);
  }
  poles.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  scene.add(poles, heads);

  // Distant Mountains / Peaks
  const mountainCount = 24;
  const mountainGeo = new T.CylinderGeometry(0.13, 1, 1, 10, 4);
  const ridge = mountainGeo.attributes.position;
  for (let i = 0; i < ridge.count; i++) {
    const x = ridge.getX(i),
      y = ridge.getY(i),
      z = ridge.getZ(i);
    const offset = 0.09 * Math.sin(x * 11 + z * 7 + y * 6);
    ridge.setXYZ(i, x + 0.24 * y, y + offset, z + 0.09 * Math.sin(7 * y));
  }
  mountainGeo.computeVertexNormals();
  const mountainMat = new T.MeshLambertMaterial({
    color:
      mapId === "glacier"
        ? 0xe0f2fe
        : mapId === "desert"
          ? 0xb45309
          : mapId === "metro"
            ? 0x1e293b
            : 0x5d8aa8,
    flatShading: true,
  });
  const mountains = new T.InstancedMesh(
    mountainGeo,
    mountainMat,
    mountainCount,
  );
  for (let i = 0; i < mountainCount; i++) {
    const angle = (i / mountainCount) * Math.PI * 2;
    const radius = 235 + rand() * 85;
    const h = 28 + rand() * 48;
    const w = 34 + rand() * 44;
    dummy.position.set(
      Math.cos(angle) * radius,
      h * 0.4 - 4,
      Math.sin(angle) * radius,
    );
    dummy.rotation.set(0, rand() * 6, 0);
    dummy.scale.set(w, h, w * (0.7 + rand() * 0.5));
    dummy.updateMatrix();
    mountains.setMatrixAt(i, dummy.matrix);
  }
  mountains.instanceMatrix.needsUpdate = true;
  scene.add(mountains);

  return {
    boostPadTex,
    turnSignTex,
    oceanTex,
    skyTex,
    gantries,
    startLights,
    itemBoxes,
    dispose() {
      for (const tex of disposableTex) tex.dispose();
    },
  };
}

// Shared Kart, Combat & Item 3D Meshes (Glossy Phong / Fast Lambert — 4x faster GPU!)
let sharedKartAssets: {
  carbonMat: T.MeshPhongMaterial;
  chromeMat: T.MeshPhongMaterial;
  darkChassisMat: T.MeshLambertMaterial;
  tireRubberMat: T.MeshLambertMaterial;
  rimMat: T.MeshPhongMaterial;
  visorMat: T.MeshPhongMaterial;
  suitMat: T.MeshLambertMaterial;
  tailLightMat: T.MeshBasicMaterial;
  headLightMat: T.MeshBasicMaterial;
  windshieldMat: T.MeshPhongMaterial;
  neonAccentMat: T.MeshBasicMaterial;
  shadowMat: T.MeshBasicMaterial;
  flameOuterMat: T.MeshBasicMaterial;
  flameMidMat: T.MeshBasicMaterial;
  flameCoreMat: T.MeshBasicMaterial;
  miniFlameMat: T.MeshBasicMaterial;
  superFlameMat: T.MeshBasicMaterial;
  purpleFlameMat: T.MeshBasicMaterial;
  sonicRingMat: T.MeshBasicMaterial;
  wingTrailMat: T.MeshBasicMaterial;
  shieldMat: T.MeshPhongMaterial;
  waterBubbleMat: T.MeshPhongMaterial;
  strikeArcMat: T.MeshBasicMaterial;
  starMat: T.MeshBasicMaterial;
  lightningMat: T.MeshBasicMaterial;
  empRingMat: T.MeshBasicMaterial;
  slipstreamMat: T.MeshBasicMaterial;
  targetRingMat: T.MeshBasicMaterial;
  bananaMat: T.MeshLambertMaterial;
  missileBodyMat: T.MeshPhongMaterial;
  waterflyMat: T.MeshPhongMaterial;
  liveryMats: T.MeshPhongMaterial[];
  helmetMats: T.MeshPhongMaterial[];
} | null = null;

function getKartAssets() {
  if (sharedKartAssets) return sharedKartAssets;
  const carbonTex = createCarbonTexture();
  const rimTex = createRimTexture();
  const liveryTexes = KART_COLORS.map((hex, i) =>
    createKartLiveryTexture(i, hex),
  );

  const soft = document.createElement("canvas");
  soft.width = soft.height = 64;
  const ctx = soft.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "white");
  grad.addColorStop(0.58, "#ffffffde");
  grad.addColorStop(1, "#ffffff00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const contact = new T.CanvasTexture(soft);
  sharedKartAssets = {
    carbonMat: new T.MeshPhongMaterial({
      map: carbonTex,
      shininess: 35,
      specular: 0x475569,
    }),
    chromeMat: new T.MeshPhongMaterial({
      color: 0xe2e8f0,
      shininess: 120,
      specular: 0xffffff,
    }),
    darkChassisMat: new T.MeshLambertMaterial({ color: 0x111827 }),
    tireRubberMat: new T.MeshLambertMaterial({ color: 0x181b20 }),
    rimMat: new T.MeshPhongMaterial({
      map: rimTex,
      shininess: 85,
      specular: 0xcbd5e1,
    }),
    visorMat: new T.MeshPhongMaterial({
      color: 0x0b1628,
      shininess: 140,
      specular: 0x93c5fd,
    }),
    suitMat: new T.MeshLambertMaterial({ color: 0xf1f5f9 }),
    tailLightMat: new T.MeshBasicMaterial({ color: 0xff2a36 }),
    headLightMat: new T.MeshBasicMaterial({ color: 0xe0f7ff }),
    windshieldMat: new T.MeshPhongMaterial({
      color: 0x0b1f3a,
      emissive: 0x072644,
      shininess: 160,
      specular: 0x93c5fd,
      transparent: true,
      opacity: 0.86,
    }),
    neonAccentMat: new T.MeshBasicMaterial({ color: 0x00f0ff }),
    shadowMat: new T.MeshBasicMaterial({
      map: contact,
      color: 0x090d16,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    }),
    flameOuterMat: new T.MeshBasicMaterial({
      color: 0x0088ff,
      transparent: true,
      opacity: 0.78,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    flameMidMat: new T.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    flameCoreMat: new T.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    miniFlameMat: new T.MeshBasicMaterial({
      color: 0xff7a18,
      transparent: true,
      opacity: 0.9,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    superFlameMat: new T.MeshBasicMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0.94,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    purpleFlameMat: new T.MeshBasicMaterial({
      color: 0xc026d3,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    sonicRingMat: new T.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    wingTrailMat: new T.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    shieldMat: new T.MeshPhongMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      shininess: 100,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
    waterBubbleMat: new T.MeshPhongMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      shininess: 120,
      specular: 0xffffff,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
    }),
    strikeArcMat: new T.MeshBasicMaterial({
      color: 0xff6b2b,
      transparent: true,
      opacity: 0.88,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    starMat: new T.MeshBasicMaterial({ color: 0xfde047 }),
    lightningMat: new T.MeshBasicMaterial({
      color: 0xd8b4fe,
      transparent: true,
      opacity: 0.92,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    empRingMat: new T.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    slipstreamMat: new T.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    targetRingMat: new T.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.85,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    bananaMat: new T.MeshLambertMaterial({
      color: 0xfacc15,
      emissive: 0x854d0e,
    }),
    missileBodyMat: new T.MeshPhongMaterial({
      color: 0xef4444,
      emissive: 0x7f1d1d,
      shininess: 90,
    }),
    waterflyMat: new T.MeshPhongMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      shininess: 100,
    }),
    liveryMats: liveryTexes.map(
      ({ map, emissiveMap }) =>
        new T.MeshPhongMaterial({
          map,
          emissive: 0xffffff,
          emissiveMap,
          emissiveIntensity: 0.95,
          shininess: 145,
          specular: 0xffffff,
        }),
    ),
    helmetMats: KART_COLORS.map(
      (hex) =>
        new T.MeshPhongMaterial({
          color: hex,
          shininess: 120,
          specular: 0xffffff,
        }),
    ),
  };
  return sharedKartAssets;
}

const wheelGeo = new T.CylinderGeometry(0.37, 0.37, 0.34, 16);
wheelGeo.rotateZ(Math.PI / 2);
const rimCapGeo = new T.CircleGeometry(0.36, 16);
const coneFlameGeo = new T.ConeGeometry(0.22, 1.5, 10, 1, true);
coneFlameGeo.rotateX(-Math.PI / 2);
coneFlameGeo.translate(0, 0, -0.75);

const bananaTorusGeo = new T.TorusGeometry(0.45, 0.14, 7, 12, Math.PI * 1.1);
bananaTorusGeo.rotateX(Math.PI / 2);
const bananaTipGeo = new T.CylinderGeometry(0.08, 0.12, 0.28, 6);
const missileBodyGeo = new T.CylinderGeometry(0.16, 0.2, 1.45, 10);
missileBodyGeo.rotateX(Math.PI / 2);
const missileTipGeo = new T.ConeGeometry(0.18, 0.45, 10);
missileTipGeo.rotateX(Math.PI / 2);
const waterflyOrbGeo = new T.SphereGeometry(0.46, 12, 10);
const waterflyHaloGeo = new T.TorusGeometry(0.68, 0.08, 8, 16);
waterflyHaloGeo.rotateX(Math.PI / 2);

export function createBananaMesh() {
  const assets = getKartAssets();
  const g = new T.Group();
  const body = new T.Mesh(bananaTorusGeo, assets.bananaMat);
  body.position.y = 0.22;
  g.add(body);
  const tip = new T.Mesh(bananaTipGeo, assets.darkChassisMat);
  tip.position.set(0, 0.42, 0);
  g.add(tip);
  return g;
}

export function createProjectileMesh(kind: "missile" | "waterfly") {
  const assets = getKartAssets();
  const g = new T.Group();
  if (kind === "missile") {
    g.add(new T.Mesh(missileBodyGeo, assets.missileBodyMat));
    const tip = new T.Mesh(missileTipGeo, assets.chromeMat);
    tip.position.z = 0.92;
    g.add(tip);
    const jet = new T.Mesh(coneFlameGeo, assets.miniFlameMat);
    jet.position.z = -0.72;
    jet.scale.set(0.85, 0.85, 0.85);
    g.add(jet);
  } else {
    g.add(new T.Mesh(waterflyOrbGeo, assets.waterflyMat));
    g.add(new T.Mesh(waterflyHaloGeo, assets.flameMidMat));
  }
  return g;
}

export type KartModel = ReturnType<typeof createKart>;

export function createKart(slot: number) {
  const assets = getKartAssets();
  const livery = assets.liveryMats[slot % assets.liveryMats.length];
  const helmetMat = assets.helmetMats[slot % assets.helmetMats.length];

  const root = new T.Group();
  const chassis = new T.Group();
  root.add(chassis);

  const shadow = new T.Mesh(new T.CircleGeometry(1, 20), assets.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.24, 1.92, 1);
  shadow.position.y = 0.068;
  root.add(shadow);

  // QQ Speed Underglow Neon Chassis Light (shifts color with drift tier / N2O / CWW!)
  const underglowMat = new T.MeshBasicMaterial({
    map: assets.shadowMat.map,
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.38,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const underglow = new T.Mesh(new T.PlaneGeometry(2.1, 3.1), underglowMat);
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.set(0, 0.082, -0.05);
  chassis.add(underglow);

  // 1. Carbon-fiber supercar diffuser & front aero splitter
  const floorPan = new T.Mesh(
    new T.BoxGeometry(1.56, 0.14, 2.48),
    assets.carbonMat,
  );
  floorPan.position.set(0, 0.24, 0);
  chassis.add(floorPan);

  const frontWing = new T.Mesh(
    new T.BoxGeometry(1.88, 0.07, 0.46),
    assets.carbonMat,
  );
  frontWing.position.set(0, 0.25, 1.3);
  frontWing.rotation.x = 0.1;
  chassis.add(frontWing);

  for (const side of [-1, 1]) {
    const plate = new T.Mesh(new T.BoxGeometry(0.08, 0.28, 0.56), livery);
    plate.position.set(side * 0.94, 0.34, 1.24);
    chassis.add(plate);
    // Hawk-Eye LED Headlights
    const headlight = new T.Mesh(
      new T.BoxGeometry(0.32, 0.09, 0.18),
      assets.headLightMat,
    );
    headlight.position.set(side * 0.44, 0.47, 1.18);
    headlight.rotation.y = side * 0.28;
    chassis.add(headlight);
    // Glowing cyber side-skirt light strip
    const skirtLed = new T.Mesh(
      new T.BoxGeometry(0.05, 0.06, 1.38),
      assets.neonAccentMat,
    );
    skirtLed.position.set(side * 0.91, 0.26, -0.04);
    chassis.add(skirtLed);
  }

  // 2. Sculpted QQ Speed A-Car Wedge Nose, Cyber Windshield & Widebody Sidepods
  const nose = new T.Mesh(
    new RoundedBoxGeometry(1.18, 0.36, 1.32, 1, 0.085),
    livery,
  );
  nose.position.set(0, 0.5, 0.58);
  nose.rotation.x = 0.18;
  chassis.add(nose);

  const noseTip = new T.Mesh(
    new RoundedBoxGeometry(0.82, 0.2, 0.62, 1, 0.085),
    livery,
  );
  noseTip.position.set(0, 0.37, 1.22);
  noseTip.rotation.x = 0.26;
  chassis.add(noseTip);

  // Sleek tinted cyber windshield visor
  const windshield = new T.Mesh(
    new T.BoxGeometry(0.96, 0.28, 0.56),
    assets.windshieldMat,
  );
  windshield.position.set(0, 0.72, 0.34);
  windshield.rotation.x = -0.52;
  chassis.add(windshield);

  for (const side of [-1, 1]) {
    const pod = new T.Mesh(
      new RoundedBoxGeometry(0.46, 0.38, 1.44, 1, 0.085),
      livery,
    );
    pod.position.set(side * 0.72, 0.46, -0.06);
    chassis.add(pod);
    const fender = new T.Mesh(
      new RoundedBoxGeometry(0.34, 0.18, 0.72, 1, 0.085),
      livery,
    );
    fender.position.set(side * 0.86, 0.62, -0.68);
    fender.rotation.z = -side * 0.18;
    chassis.add(fender);
    const intake = new T.Mesh(
      new T.BoxGeometry(0.34, 0.24, 0.08),
      assets.darkChassisMat,
    );
    intake.position.set(side * 0.72, 0.47, 0.66);
    chassis.add(intake);
  }

  const rearDeck = new T.Mesh(
    new RoundedBoxGeometry(1.36, 0.48, 0.88, 1, 0.085),
    livery,
  );
  rearDeck.position.set(0, 0.56, -0.8);
  chassis.add(rearDeck);

  // 3. Active Aero Double-Deck Spoiler Wing (lifts dynamically on N2O / CWW!)
  const spoilerPivot = new T.Group();
  spoilerPivot.position.set(0, 0.76, -1.04);
  chassis.add(spoilerPivot);
  for (const side of [-1, 1]) {
    const strut = new T.Mesh(
      new T.BoxGeometry(0.08, 0.56, 0.26),
      assets.carbonMat,
    );
    strut.position.set(side * 0.54, 0.14, 0);
    strut.rotation.x = -0.22;
    spoilerPivot.add(strut);
    const wingEnd = new T.Mesh(new T.BoxGeometry(0.09, 0.42, 0.58), livery);
    wingEnd.position.set(side * 1.0, 0.4, -0.14);
    spoilerPivot.add(wingEnd);
    const wingLed = new T.Mesh(
      new T.BoxGeometry(0.04, 0.06, 0.56),
      assets.neonAccentMat,
    );
    wingLed.position.set(side * 1.04, 0.52, -0.14);
    spoilerPivot.add(wingLed);
  }
  const spoilerMain = new T.Mesh(
    new T.BoxGeometry(2.04, 0.1, 0.44),
    assets.carbonMat,
  );
  spoilerMain.position.set(0, 0.39, -0.13);
  spoilerMain.rotation.x = -0.18;
  spoilerPivot.add(spoilerMain);

  const spoilerTop = new T.Mesh(new T.BoxGeometry(1.96, 0.06, 0.22), livery);
  spoilerTop.position.set(0, 0.52, -0.23);
  spoilerTop.rotation.x = -0.28;
  spoilerPivot.add(spoilerTop);

  // Dual Wingtip Energy Ribbon Trails (visible on Boost / CWW!)
  const wingTrails: T.Mesh[] = [];
  const trailGeo = new T.PlaneGeometry(0.16, 3.8);
  trailGeo.rotateX(-Math.PI / 2);
  trailGeo.translate(0, 0, -1.9);
  for (const side of [-1, 1]) {
    const wt = new T.Mesh(trailGeo, assets.wingTrailMat);
    wt.position.set(side * 1.02, 0.48, -0.35);
    wt.visible = false;
    spoilerPivot.add(wt);
    wingTrails.push(wt);
  }

  for (const side of [-1, 1]) {
    const tl = new T.Mesh(
      new T.BoxGeometry(0.34, 0.1, 0.06),
      assets.tailLightMat,
    );
    tl.position.set(side * 0.52, 0.72, -1.24);
    chassis.add(tl);
  }

  for (let i = -3; i <= 3; i++) {
    const fin = new T.Mesh(
      new T.BoxGeometry(0.045, 0.19, 0.49),
      assets.carbonMat,
    );
    fin.position.set(i * 0.21, 0.19, -1.19);
    fin.rotation.x = 0.2;
    chassis.add(fin);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const vent = new T.Mesh(
        new T.BoxGeometry(0.045, 0.2, 0.084),
        assets.carbonMat,
      );
      vent.position.set(0.955 * side, 0.49, 0.09 - i * 0.16);
      vent.rotation.x = 0.32;
      chassis.add(vent);
    }
  }
  batchBody(chassis);
  batchBody(spoilerPivot);
  // 4. QQ Speed Iconic 5-Jet Transforming Exhaust System!
  //    - 2 Main Rear Boosters (always active on mini/N2O/CWW)
  //    - 2 Side Transforming Wing-Pod Jets (mechanically unfold outward on N2O/CWW!)
  //    - 1 Center Hidden Overdrive Turbine (pops out for 5-Jet Super/CWW!)
  //    - 1 Sonic Boom Shockwave Ring on Ignition!
  const boosters: T.Group[] = [];
  const wingBoosters: T.Group[] = [];
  const flames: T.Group[] = [];
  const miniFlames: T.Mesh[] = [];
  const superFlames: T.Group[] = [];
  const exhaustRingMat = new T.MeshBasicMaterial({ color: 0x00e5ff });

  const buildJetPod = (scalePipe = 1, isCenter = false) => {
    const booster = new T.Group();
    const pipe = new T.Mesh(
      new T.CylinderGeometry(0.14 * scalePipe, 0.18 * scalePipe, 0.56, 12),
      assets.chromeMat,
    );
    pipe.rotation.x = Math.PI / 2;
    booster.add(pipe);

    const nozzleRing = new T.Mesh(
      new T.TorusGeometry(0.125 * scalePipe, 0.025, 6, 14),
      exhaustRingMat,
    );
    nozzleRing.position.z = -0.28;
    booster.add(nozzleRing);

    const flameGroup = new T.Group();
    flameGroup.position.z = -0.27;
    const outer = new T.Mesh(coneFlameGeo, assets.flameOuterMat);
    outer.scale.set(1.22 * scalePipe, 1.22 * scalePipe, 1.55);
    const mid = new T.Mesh(coneFlameGeo, assets.flameMidMat);
    mid.scale.set(0.86 * scalePipe, 0.86 * scalePipe, 1.18);
    const core = new T.Mesh(coneFlameGeo, assets.flameCoreMat);
    core.scale.set(0.46 * scalePipe, 0.46 * scalePipe, 0.82);
    flameGroup.add(outer, mid, core);
    flameGroup.visible = false;
    booster.add(flameGroup);

    const mini = new T.Mesh(coneFlameGeo, assets.miniFlameMat);
    mini.position.z = -0.27;
    mini.scale.set(0.76 * scalePipe, 0.76 * scalePipe, 0.82);
    mini.visible = false;
    booster.add(mini);

    // QQ Speed Royal Violet-Gold Super / CWW Overdrive Plume!
    const superGroup = new T.Group();
    superGroup.position.z = -0.27;
    const sOuter = new T.Mesh(coneFlameGeo, assets.purpleFlameMat);
    sOuter.scale.set(1.45 * scalePipe, 1.45 * scalePipe, isCenter ? 2.6 : 2.1);
    const sMid = new T.Mesh(coneFlameGeo, assets.superFlameMat);
    sMid.scale.set(0.98 * scalePipe, 0.98 * scalePipe, isCenter ? 2.1 : 1.65);
    const sCore = new T.Mesh(coneFlameGeo, assets.flameCoreMat);
    sCore.scale.set(0.5 * scalePipe, 0.5 * scalePipe, isCenter ? 1.5 : 1.15);
    superGroup.add(sOuter, sMid, sCore);
    superGroup.visible = false;
    booster.add(superGroup);

    flames.push(flameGroup);
    miniFlames.push(mini);
    superFlames.push(superGroup);
    return booster;
  };

  for (const side of [-1, 1]) {
    const mainJet = buildJetPod(1.0);
    mainJet.position.set(side * 0.36, 0.54, -1.16);
    boosters.push(mainJet);
    chassis.add(mainJet);
  }
  for (const side of [-1, 1]) {
    const wingJet = buildJetPod(0.82);
    wingJet.position.set(side * 0.66, 0.64, -1.04);
    wingBoosters.push(wingJet);
    chassis.add(wingJet);
  }
  const centerBooster = buildJetPod(1.12, true);
  centerBooster.position.set(0, 0.46, -1.08);
  chassis.add(centerBooster);

  // Sonic Boom Ignition Shockwave Ring behind exhausts!
  const sonicRingMat = assets.sonicRingMat.clone();
  const sonicRing = new T.Mesh(
    new T.RingGeometry(0.55, 0.96, 24),
    sonicRingMat,
  );
  sonicRing.position.set(0, 0.56, -1.65);
  sonicRing.visible = false;
  chassis.add(sonicRing);

  // 5. Four Independent Wheels
  const frontPivots: T.Group[] = [];
  const wheelMeshes: T.Group[] = [];
  const wheelSpecs = [
    { x: -0.86, z: 0.78, front: true },
    { x: 0.86, z: 0.78, front: true },
    { x: -0.9, z: -0.74, front: false },
    { x: 0.9, z: -0.74, front: false },
  ];
  for (const w of wheelSpecs) {
    const pivot = new T.Group();
    pivot.position.set(w.x, 0.37, w.z);
    const wheelSpin = new T.Group();
    const tire = new T.Mesh(wheelGeo, assets.tireRubberMat);
    if (!w.front) tire.scale.set(1.16, 1.04, 1.04);
    wheelSpin.add(tire);
    const rimOuter = new T.Mesh(rimCapGeo, assets.rimMat);
    const rimSide = w.x < 0 ? -1 : 1;
    rimOuter.position.x = rimSide * (w.front ? 0.175 : 0.2);
    rimOuter.rotation.y = rimSide > 0 ? Math.PI / 2 : -Math.PI / 2;
    wheelSpin.add(rimOuter);
    pivot.add(wheelSpin);
    chassis.add(pivot);
    wheelMeshes.push(wheelSpin);
    if (w.front) frontPivots.push(pivot);
  }

  // 6. Racing Driver + Articulated Road-Rash Kick Leg & Power Punch Arm!
  const driverGroup = new T.Group();
  driverGroup.position.set(0, 0.62, -0.18);

  const seat = new T.Mesh(
    new T.BoxGeometry(0.68, 0.44, 0.56),
    assets.darkChassisMat,
  );
  seat.position.set(0, 0.14, -0.06);
  driverGroup.add(seat);

  const torso = new T.Mesh(
    new T.CylinderGeometry(0.24, 0.28, 0.52, 12),
    assets.suitMat,
  );
  torso.position.set(0, 0.38, -0.02);
  torso.rotation.x = 0.14;
  // Batch sleeves, shoulder pads and helmet stripe with the suit in one draw.
  const suitParts: T.BufferGeometry[] = [
    torso.geometry.rotateX(0.14).translate(0, 0.38, -0.02),
  ];
  for (const side of [-1, 1]) {
    suitParts.push(
      new T.SphereGeometry(0.125, 10, 7).translate(side * 0.25, 0.51, 0.02),
    );
    suitParts.push(
      new T.CylinderGeometry(0.077, 0.098, 0.4, 10)
        .rotateX(1.8)
        .rotateY(-side * 0.24)
        .translate(side * 0.21, 0.46, 0.19),
    );
  }
  suitParts.push(
    new T.TorusGeometry(0.358, 0.021, 6, 32)
      .rotateY(Math.PI / 2)
      .scale(1, 0.94, 1.08)
      .translate(0, 0.85, -0.02),
  );
  driverGroup.add(new T.Mesh(mergeGeometries(suitParts), assets.suitMat));

  const steeringWheel = new T.Mesh(
    new T.TorusGeometry(0.18, 0.032, 8, 14),
    assets.darkChassisMat,
  );
  steeringWheel.position.set(0, 0.42, 0.36);
  steeringWheel.rotation.x = -0.45;
  const trim = mergeGeometries([
    steeringWheel.geometry.rotateX(-0.45).translate(0, 0.42, 0.36),
    new T.TorusGeometry(0.325, 0.027, 6, 24)
      .rotateX(Math.PI / 2)
      .translate(0, 0.736, -0.02),
    ...[-1, 1].map((side) =>
      new T.SphereGeometry(0.093, 10, 8).translate(side * 0.17, 0.43, 0.36),
    ),
  ]);
  driverGroup.add(new T.Mesh(trim, assets.darkChassisMat));

  const helmet = new T.Mesh(new T.SphereGeometry(0.36, 16, 12), helmetMat);
  helmet.scale.set(0.96, 0.94, 1.08);
  helmet.position.set(0, 0.85, -0.02);
  driverGroup.add(helmet);

  const visor = new T.Mesh(
    new T.SphereGeometry(
      0.32,
      14,
      10,
      -Math.PI * 0.36,
      Math.PI * 0.72,
      Math.PI * 0.32,
      Math.PI * 0.32,
    ),
    assets.visorMat,
  );
  visor.position.set(0, 0.85, 0.08);
  driverGroup.add(visor);

  // Road-Rash Kick/Punch Limb + Impact Shockwave Arc
  const meleeGroup = new T.Group();
  meleeGroup.position.set(0, 0.42, 0.1);
  meleeGroup.visible = false;
  const limb = new T.Mesh(new T.BoxGeometry(1.45, 0.24, 0.28), helmetMat);
  limb.position.x = 0.78;
  const bootGlove = new T.Mesh(
    new T.SphereGeometry(0.24, 10, 8),
    assets.tailLightMat,
  );
  bootGlove.position.x = 1.52;
  const strikeArc = new T.Mesh(
    new T.RingGeometry(0.55, 1.35, 14, 1, -Math.PI * 0.38, Math.PI * 0.76),
    assets.strikeArcMat,
  );
  strikeArc.rotation.x = -Math.PI / 2;
  strikeArc.position.set(1.05, 0.1, 0);
  meleeGroup.add(limb, bootGlove, strikeArc);
  driverGroup.add(meleeGroup);

  chassis.add(driverGroup);

  // 7. Item Status Overlays on Kart: Golden Shield, Water Bubble, Dizzy Stars, Lightning Bolt!
  const shieldMesh = new T.Mesh(
    new T.SphereGeometry(1.78, 18, 14),
    assets.shieldMat,
  );
  shieldMesh.position.set(0, 0.85, 0);
  shieldMesh.visible = false;
  chassis.add(shieldMesh);

  const waterBubbleMesh = new T.Mesh(
    new T.SphereGeometry(1.95, 18, 14),
    assets.waterBubbleMat,
  );
  waterBubbleMesh.position.set(0, 0.85, 0);
  waterBubbleMesh.visible = false;
  chassis.add(waterBubbleMesh);

  const stunGroup = new T.Group();
  stunGroup.position.set(0, 1.95, -0.15);
  stunGroup.visible = false;
  const starGeo = new T.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new T.Mesh(starGeo, assets.starMat);
    star.position.set(Math.cos(angle) * 0.65, 0, Math.sin(angle) * 0.65);
    stunGroup.add(star);
  }
  chassis.add(stunGroup);

  const lightningBolt = new T.Mesh(
    new T.CylinderGeometry(0.28, 0.65, 22, 6),
    assets.lightningMat,
  );
  lightningBolt.position.set(0, 11.5, 0);
  lightningBolt.visible = false;
  root.add(lightningBolt);

  // EMP expanding shockwave ring
  const empRing = new T.Mesh(
    new T.RingGeometry(1.1, 1.85, 24),
    assets.empRingMat,
  );
  empRing.rotation.x = -Math.PI / 2;
  empRing.position.set(0, 0.55, 0);
  empRing.visible = false;
  root.add(empRing);

  // Slipstream aerodynamic draft cone around front wing
  const slipstreamMesh = new T.Mesh(
    new T.ConeGeometry(1.45, 3.6, 14, 1, true),
    assets.slipstreamMat,
  );
  slipstreamMesh.rotation.x = Math.PI / 2;
  slipstreamMesh.position.set(0, 0.72, 0.35);
  slipstreamMesh.visible = false;
  chassis.add(slipstreamMesh);

  // Melee lock-on target indicator ring under rival karts
  const targetRing = new T.Mesh(
    new T.RingGeometry(1.55, 2.02, 22),
    assets.targetRingMat,
  );
  targetRing.rotation.x = -Math.PI / 2;
  targetRing.position.set(0, 0.14, 0);
  targetRing.visible = false;
  root.add(targetRing);

  root.rotation.order = "YXZ";

  return {
    root,
    chassis,
    shadow,
    underglow,
    underglowMat,
    spoilerPivot,
    wingTrails,
    driverGroup,
    frontPivots,
    wheelMeshes,
    boosters,
    wingBoosters,
    centerBooster,
    sonicRing,
    sonicRingMat,
    flames,
    miniFlames,
    superFlames,
    meleeGroup,
    shieldMesh,
    waterBubbleMesh,
    stunGroup,
    lightningBolt,
    empRing,
    slipstreamMesh,
    targetRing,
    distance: Number.NaN,
    lane: 0,
    y: 0,
    visualSteer: 0,
    wheelSpinAngle: 0,
    boosterExtend: 0,
    wingDeploy: 0,
    sonicAge: 1,
    wasNitro: false,
    speed: 0,
    boosting: false,
    drifting: false,
    miniBoost: 0,
  };
}

export function moveKart(
  model: KartModel,
  driver: Driver,
  dt: number,
  _blendAlpha: number,
  nowSec: number,
  mapId: MapId = "tideline",
  extrapolate = false,
  elapsedSincePacket = 0,
  localSteerOverride?: number,
) {
  if (!extrapolate) {
    // Single-player: 1:1 zero-lag direct bind (physics already ran in this exact frame!)
    model.distance = driver.distance;
    model.lane = driver.lane;
    model.y = driver.y;
  } else if (
    !Number.isFinite(model.distance) ||
    Math.abs(driver.distance - model.distance) > 18
  ) {
    model.distance = driver.distance;
    model.lane = driver.lane;
    model.y = driver.y;
  } else {
    // Multiplayer: continuous velocity integration + gentle anti-jitter spring!
    // Never stutters or pulls backward when a mobile 4G/Wi-Fi packet arrives late!
    const active = driver.finish === null && driver.connected;
    if (active) {
      model.distance += driver.speed * dt;
    }
    const clampedElapsed = active
      ? Math.min(0.12, Math.max(0, elapsedSincePacket))
      : 0;
    const expectedDist = driver.distance + driver.speed * clampedElapsed;
    const distErr = expectedDist - model.distance;
    model.distance += distErr * Math.min(1, dt * 7.5);
    model.lane += (driver.lane - model.lane) * Math.min(1, dt * 15);
    model.y += (driver.y - model.y) * Math.min(1, dt * 16);
  }

  model.speed = driver.speed;
  model.boosting = driver.boosting;
  model.drifting = driver.drifting;
  model.miniBoost = driver.miniBoost;

  const s = sampleTrack(model.distance, scratchSample, mapId);
  model.root.position.set(
    s.x + s.rx * model.lane,
    s.y,
    s.z + s.rz * model.lane,
  );
  model.root.rotation.y = Math.atan2(s.tx, s.tz);
  model.root.rotation.x =
    model.y > 0.35 ? -Math.min(0.24, model.y * 0.05) : -Math.atan(s.slope);

  // Elevation (jump / missile launch / water bubble float) + shadow shrink when airborne
  model.chassis.position.y = model.y;
  const shadowScale = Math.max(0.45, 1 - model.y * 0.14);
  model.shadow.scale.set(1.72 * shadowScale, 2.24 * shadowScale, 1);

  const desiredSteer =
    localSteerOverride !== undefined
      ? driver.drifting
        ? localSteerOverride
        : localSteerOverride * 0.55
      : driver.steerAngle;
  model.visualSteer = T.MathUtils.lerp(
    model.visualSteer,
    desiredSteer,
    Math.min(1, dt * 18),
  );

  // Combine steering/drift yaw + physics spinout angle!
  const yawAngle =
    (driver.drifting ? -model.visualSteer * 0.48 : -model.visualSteer * 0.18) +
    driver.spinAngle;
  model.chassis.rotation.y = yawAngle;
  model.chassis.rotation.z =
    model.visualSteer * (driver.drifting ? 0.14 : 0.065) +
    (driver.stunTimer > 0 ? Math.sin(nowSec * 32) * 0.16 : 0);

  const targetPitch =
    driver.airTrickDone && model.y > 0.3
      ? -0.34
      : driver.cwwTimer > 0 || driver.superNitroTimer > 0
        ? -0.09
        : driver.boosting
          ? -0.065
          : driver.miniBoost > 0
            ? -0.036
            : 0;
  model.chassis.rotation.x = T.MathUtils.lerp(
    model.chassis.rotation.x,
    targetPitch,
    Math.min(1, dt * 10),
  );

  model.driverGroup.rotation.z = model.visualSteer * 0.14;
  model.driverGroup.rotation.y = -model.visualSteer * 0.22;

  for (const pivot of model.frontPivots) {
    pivot.rotation.y = -model.visualSteer * 0.42;
  }
  model.wheelSpinAngle += (driver.speed / 0.37) * dt;
  for (const wheel of model.wheelMeshes) {
    wheel.rotation.x = model.wheelSpinAngle;
  }

  // Road-Rash Kick/Punch visual animation (Note: in chassis local +X is LEFT of car, -X is RIGHT!)
  if (driver.attackTimer > 0) {
    model.meleeGroup.visible = true;
    const progress = 1 - driver.attackTimer / 0.38;
    const swing = Math.sin(progress * Math.PI);
    // Right side of car is -X in kart local coordinates (facing +Z, Up +Y => Right = +Z x +Y = -X)
    const localDir = -driver.attackSide;
    model.meleeGroup.scale.set(localDir * (0.5 + swing * 0.75), 1, 1);
    model.meleeGroup.position.y = driver.attackKind === "kick" ? 0.22 : 0.56;
    model.meleeGroup.rotation.y = localDir * (swing - 0.5) * 0.45;
  } else {
    model.meleeGroup.visible = false;
  }

  // Shield, Water Bubble, Dizzy Stars, Lightning Bolt overlays
  model.shieldMesh.visible = driver.shieldTimer > 0;
  if (model.shieldMesh.visible) {
    const pulse = 1 + Math.sin(nowSec * 12) * 0.04;
    model.shieldMesh.scale.set(pulse, pulse, pulse);
    model.shieldMesh.rotation.y = nowSec * 1.8;
  }
  model.waterBubbleMesh.visible = driver.waterTimer > 0;
  if (model.waterBubbleMesh.visible) {
    const wob = 1 + Math.sin(nowSec * 15) * 0.07;
    model.waterBubbleMesh.scale.set(wob, 2 - wob, wob);
  }
  model.stunGroup.visible = driver.stunTimer > 0 && driver.waterTimer <= 0;
  if (model.stunGroup.visible) {
    model.stunGroup.rotation.y = nowSec * 9.5;
  }
  model.lightningBolt.visible = driver.lightningTimer > 0;
  if (model.lightningBolt.visible) {
    model.lightningBolt.rotation.y = nowSec * 45;
  }
  model.empRing.visible = driver.empTimer > 0;
  if (model.empRing.visible) {
    const expand = 1 + (1 - Math.min(1, driver.empTimer / 0.68)) * 7.8;
    model.empRing.scale.set(expand, expand, 1);
  }
  model.slipstreamMesh.visible =
    Boolean(driver.slipstreaming) && driver.finish === null;
  if (model.slipstreamMesh.visible) {
    const wPulse = 0.94 + Math.sin(nowSec * 38) * 0.08;
    model.slipstreamMesh.scale.set(wPulse, 1, wPulse);
  }

  // QQ Speed 5-Jet Mechanical Transformation, Active Spoiler, Underglow & Sonic Boom Ring!
  const isSuper = driver.superNitroTimer > 0 || driver.cwwTimer > 0;
  const isNitro = driver.boosting || isSuper;
  const activeBoost = isNitro || driver.miniBoost > 0;

  // Detect fresh nitro ignition -> fire expanding Sonic Boom Ring!
  if (isNitro && !model.wasNitro) {
    model.sonicAge = 0;
    model.sonicRingMat.color.setHex(isSuper ? 0xe879f9 : 0x7dd3fc);
  }
  model.wasNitro = isNitro;
  if (model.sonicAge < 0.36) {
    model.sonicAge += dt;
    const p = Math.min(1, model.sonicAge / 0.36);
    model.sonicRing.visible = p < 1;
    const sc = 0.65 + p * 3.1;
    model.sonicRing.scale.set(sc, sc, 1);
    model.sonicRing.position.z = -1.55 - p * 2.1;
    model.sonicRingMat.opacity = (1 - p) * 0.92;
  } else {
    model.sonicRing.visible = false;
  }

  model.boosterExtend = T.MathUtils.lerp(
    model.boosterExtend,
    activeBoost ? 1 : 0,
    Math.min(1, dt * 15),
  );
  // Wing-pod side jets mechanically swing OUTWARD on N2O / CWW (QQ Speed A-Car transform!)
  model.wingDeploy = T.MathUtils.lerp(
    model.wingDeploy,
    isNitro ? 1 : 0,
    Math.min(1, dt * 13),
  );

  // Active Aero Rear Spoiler tilts aggressively during high-speed nitro!
  model.spoilerPivot.rotation.x = T.MathUtils.lerp(
    model.spoilerPivot.rotation.x,
    isSuper ? 0.24 : driver.boosting ? 0.15 : driver.drifting ? 0.08 : 0,
    Math.min(1, dt * 12),
  );

  // Dynamic Underglow Neon Color (Normal -> Drift Tier 1/2/3 -> N2O Cyan -> CWW Royal Violet-Gold!)
  if (isSuper) {
    model.underglowMat.color.setHex(0xd946ef);
    model.underglowMat.opacity = 0.68;
  } else if (driver.boosting) {
    model.underglowMat.color.setHex(0x00f0ff);
    model.underglowMat.opacity = 0.58;
  } else if (driver.drifting) {
    model.underglowMat.color.setHex(
      driver.driftTier >= 3
        ? 0xc026d3
        : driver.driftTier === 2
          ? 0x38bdf8
          : 0xf59e0b,
    );
    model.underglowMat.opacity = 0.52;
  } else if (driver.miniBoost > 0) {
    model.underglowMat.color.setHex(0xf97316);
    model.underglowMat.opacity = 0.48;
  } else {
    model.underglowMat.color.setHex(0x0ea5e9);
    model.underglowMat.opacity = 0.22;
  }

  // Wingtip aerodynamic ribbon trails on N2O / CWW!
  for (let i = 0; i < model.wingTrails.length; i++) {
    const wt = model.wingTrails[i];
    wt.visible = isNitro && driver.finish === null;
    if (wt.visible) {
      const lenScale =
        (isSuper ? 1.45 : 1.0) + Math.sin(nowSec * 40 + i) * 0.14;
      wt.scale.set(1, 1, lenScale);
    }
  }

  // Animate 5 Exhaust Pods (2 Main + 2 Transforming Side Wing Pods + 1 Hidden Center Turbine!)
  const pulse = 0.85 + Math.sin(nowSec * 56 + driver.slot) * 0.25;
  model.boosters[0].position.z = -1.16 - model.boosterExtend * 0.26;
  model.boosters[1].position.z = -1.16 - model.boosterExtend * 0.26;

  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const wb = model.wingBoosters[i];
    wb.position.set(
      side * (0.64 + model.wingDeploy * 0.44),
      0.62 + model.wingDeploy * 0.16,
      -1.02 - model.wingDeploy * 0.34,
    );
    wb.rotation.y = side * model.wingDeploy * 0.22;
    wb.rotation.z = -side * model.wingDeploy * 0.18;
  }
  model.centerBooster.position.set(
    0,
    0.46 + model.wingDeploy * 0.08,
    -1.02 - (isSuper ? 0.42 : model.wingDeploy * 0.28),
  );

  // Flame visibility per jet index: 0,1 = main, 2,3 = wing pods (N2O/CWW), 4 = center turbine (N2O/CWW)
  for (let i = 0; i < model.flames.length; i++) {
    const f = model.flames[i];
    const m = model.miniFlames[i];
    const sf = model.superFlames[i];
    const isExtraJet = i >= 2;
    if (isSuper) {
      f.visible = false;
      m.visible = false;
      sf.visible = true;
      const sx = (i === 4 ? 1.35 : 1.1) + pulse * 0.22;
      sf.scale.set(sx * 0.52, sx * 0.52, (i === 4 ? 1.5 : 0.95) + pulse * 0.4);
    } else if (driver.boosting) {
      f.visible = true;
      m.visible = false;
      sf.visible = false;
      const sx = (isExtraJet ? 0.88 : 1.0) + pulse * 0.18;
      f.scale.set(
        sx * 0.57,
        sx * 0.57,
        (isExtraJet ? 0.7 : 1.05) + pulse * 0.45,
      );
    } else if (driver.miniBoost > 0 && !isExtraJet) {
      f.visible = false;
      m.visible = true;
      sf.visible = false;
      m.scale.set(0.88, 0.88, 0.72 + pulse * 0.5);
    } else {
      f.visible = false;
      m.visible = false;
      sf.visible = false;
    }
  }
}

function palmCrown() {
  const points: number[] = [];
  const indices: number[] = [];
  for (let leaf = 0; leaf < 7; leaf++) {
    const angle = (leaf * 2 * Math.PI) / 7;
    const x = Math.cos(angle),
      z = Math.sin(angle);
    const first = points.length / 3;
    for (let segment = 0; segment <= 5; segment++) {
      const t = segment / 5;
      const r = t * (1.22 + 0.12 * Math.cos(leaf * 3));
      const y = 1.25 * t - (1.6 + 0.28 * Math.sin(leaf * 4)) * t * t;
      const width = 0.19 * Math.sin(Math.PI * t);
      for (const side of [-1, 0, 1])
        points.push(
          r * x - side * z * width,
          y - Math.abs(side) * width * 0.45,
          r * z + side * x * width,
        );
      if (segment > 0)
        for (let j = 0; j < 2; j++) {
          const k = first + (segment - 1) * 3 + j;
          indices.push(k, k + 1, k + 3, k + 3, k + 1, k + 4);
        }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Only rigid opaque panels are combined. Wheels, jets and active aero remain independent.
function batchBody(group: T.Group) {
  const sets = new Map<T.Material, T.Mesh[]>();
  for (const part of group.children) {
    if (
      !(part instanceof T.Mesh) ||
      Array.isArray(part.material) ||
      part.material.transparent ||
      !part.visible
    )
      continue;
    const list = sets.get(part.material) ?? [];
    list.push(part);
    sets.set(part.material, list);
  }
  for (const [material, list] of sets) {
    if (list.length < 2) continue;
    const pieces = list.map((part) => {
      part.updateMatrix();
      return (
        part.geometry.index ? part.geometry.toNonIndexed() : part.geometry
      ).applyMatrix4(part.matrix);
    });
    group.remove(...list);
    group.add(new T.Mesh(mergeGeometries(pieces), material));
  }
}
