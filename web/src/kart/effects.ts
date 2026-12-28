import * as T from "three";

const MAX_PARTICLES = 420;
const MAX_SKIDS = 360;

type Particle = {
  alive: boolean;
  age: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  r: number;
  g: number;
  b: number;
};

export function createEffectsSystem(scene: T.Scene) {
  // 1. Pooled glowing particle system (N2O plasma, drift sparks, tire smoke)
  const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false,
    age: 0,
    life: 1,
    x: 0,
    y: -100,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 0.2,
    grow: 0,
    r: 1,
    g: 1,
    b: 1,
  }));
  let pCursor = 0;

  const pGeo = new T.PlaneGeometry(1, 1);
  // Soft radial glow sprite texture
  const spriteCanvas = document.createElement("canvas");
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sCtx = spriteCanvas.getContext("2d")!;
  const grad = sCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.75)");
  grad.addColorStop(0.75, "rgba(255,255,255,0.18)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 64);
  const spriteTex = new T.CanvasTexture(spriteCanvas);
  spriteTex.colorSpace = T.SRGBColorSpace;

  const pMat = new T.MeshBasicMaterial({
    map: spriteTex,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });

  const pMesh = new T.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
  pMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pMesh.frustumCulled = false;

  const zeroMat = new T.Matrix4().makeScale(0, 0, 0);
  const dummyObj = new T.Object3D();
  const colorScratch = new T.Color();
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pMesh.setMatrixAt(i, zeroMat);
    pMesh.setColorAt(i, colorScratch.setRGB(1, 1, 1));
  }
  pMesh.instanceMatrix.needsUpdate = true;
  if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
  scene.add(pMesh);

  // 2. Pooled ground tire skid marks (InstancedMesh ring buffer, 1 draw call)
  const skidGeo = new T.PlaneGeometry(0.34, 1.35);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new T.MeshBasicMaterial({
    color: 0x0b0e14,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const skidMesh = new T.InstancedMesh(skidGeo, skidMat, MAX_SKIDS);
  skidMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  skidMesh.frustumCulled = false;
  for (let i = 0; i < MAX_SKIDS; i++) {
    skidMesh.setMatrixAt(i, zeroMat);
  }
  skidMesh.instanceMatrix.needsUpdate = true;
  scene.add(skidMesh);
  let skidCursor = 0;

  function spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    grow: number,
    r: number,
    g: number,
    b: number,
  ) {
    const p = particles[pCursor];
    pCursor = (pCursor + 1) % MAX_PARTICLES;
    p.alive = true;
    p.age = 0;
    p.life = life;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.size = size;
    p.grow = grow;
    p.r = r;
    p.g = g;
    p.b = b;
  }

  function emitNitro(
    x: number,
    y: number,
    z: number,
    bx: number,
    bz: number,
    isMini = false,
  ) {
    const spread = 0.7;
    const vx = bx * (10 + Math.random() * 6) + (Math.random() - 0.5) * spread;
    const vy = 0.25 + Math.random() * 0.75;
    const vz = bz * (10 + Math.random() * 6) + (Math.random() - 0.5) * spread;
    if (isMini) {
      // Warm fiery orange-cyan mini-boost sparks
      spawnParticle(x, y, z, vx, vy, vz, 0.22 + Math.random() * 0.12, 0.45, 0.8, 1.0, 0.65, 0.18);
    } else {
      // Iconic KartRider cyan-white-blue N2O plasma jet!
      const core = Math.random() > 0.45;
      spawnParticle(
        x,
        y,
        z,
        vx,
        vy,
        vz,
        0.24 + Math.random() * 0.18,
        core ? 0.56 : 0.78,
        1.1,
        core ? 0.75 : 0.08,
        core ? 0.96 : 0.68,
        1.0,
      );
    }
  }

  function emitDriftSparks(
    x: number,
    y: number,
    z: number,
    bx: number,
    bz: number,
    charge: number,
  ) {
    const vx = bx * (4 + Math.random() * 5) + (Math.random() - 0.5) * 3.2;
    const vy = 1.1 + Math.random() * 2.2;
    const vz = bz * (4 + Math.random() * 5) + (Math.random() - 0.5) * 3.2;
    // Escalates: Tier 1 Golden-Orange -> Tier 2 Electric Cyan -> Tier 3 Blazing Violet!
    const tier3 = charge >= 1.12;
    const tier2 = charge >= 0.7;
    spawnParticle(
      x,
      y,
      z,
      vx,
      vy,
      vz,
      0.18 + Math.random() * 0.16,
      tier3 ? 0.46 : tier2 ? 0.38 : 0.28,
      -0.35,
      tier3 ? 0.92 : tier2 ? 0.25 : 1.0,
      tier3 ? 0.25 : tier2 ? 0.88 : 0.58,
      tier3 ? 1.0 : tier2 ? 1.0 : 0.12,
    );
  }

  function emitTrickBurst(x: number, y: number, z: number) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      spawnParticle(
        x,
        y,
        z,
        Math.cos(a) * (5 + Math.random() * 4),
        1.8 + Math.random() * 3.2,
        Math.sin(a) * (5 + Math.random() * 4),
        0.32 + Math.random() * 0.18,
        0.48,
        0.4,
        1.0,
        0.84,
        0.18,
      );
    }
  }

  function emitEmpBurst(x: number, y: number, z: number) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      spawnParticle(
        x,
        y + 0.5,
        z,
        Math.cos(a) * 18,
        0.8 + Math.random() * 2,
        Math.sin(a) * 18,
        0.38 + Math.random() * 0.14,
        0.72,
        1.2,
        0.2,
        0.88,
        1.0,
      );
    }
  }

  function emitWallSpark(x: number, y: number, z: number) {
    for (let i = 0; i < 3; i++) {
      spawnParticle(
        x,
        y,
        z,
        (Math.random() - 0.5) * 6,
        1.5 + Math.random() * 3,
        (Math.random() - 0.5) * 6,
        0.22 + Math.random() * 0.15,
        0.34,
        -0.5,
        1.0,
        0.82,
        0.25,
      );
    }
  }

  function addSkidMark(x: number, y: number, z: number, yaw: number) {
    dummyObj.position.set(x, y + 0.068, z);
    dummyObj.rotation.set(0, yaw, 0);
    dummyObj.scale.set(1, 1, 1);
    dummyObj.updateMatrix();
    skidMesh.setMatrixAt(skidCursor, dummyObj.matrix);
    skidCursor = (skidCursor + 1) % MAX_SKIDS;
    skidMesh.instanceMatrix.needsUpdate = true;
  }

  function update(dt: number, cameraQuat: T.Quaternion) {
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        pMesh.setMatrixAt(i, zeroMat);
        anyActive = true;
        continue;
      }
      anyActive = true;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 2.4 * dt;
      if (p.y < 0.1) p.y = 0.1;

      const t = p.age / p.life;
      const fade = 1 - t;
      const s = Math.max(0.01, (p.size + p.grow * t) * (0.4 + fade * 0.6));
      dummyObj.position.set(p.x, p.y, p.z);
      dummyObj.quaternion.copy(cameraQuat);
      dummyObj.scale.set(s, s, s);
      dummyObj.updateMatrix();
      pMesh.setMatrixAt(i, dummyObj.matrix);
      pMesh.setColorAt(
        i,
        colorScratch.setRGB(p.r * fade, p.g * fade, p.b * fade),
      );
    }
    if (anyActive) {
      pMesh.instanceMatrix.needsUpdate = true;
      if (pMesh.instanceColor) pMesh.instanceColor.needsUpdate = true;
    }
  }

  function clearSkids() {
    for (let i = 0; i < MAX_SKIDS; i++) {
      skidMesh.setMatrixAt(i, zeroMat);
    }
    skidMesh.instanceMatrix.needsUpdate = true;
    skidCursor = 0;
  }

  function dispose() {
    pGeo.dispose();
    pMat.dispose();
    spriteTex.dispose();
    skidGeo.dispose();
    skidMat.dispose();
  }

  return {
    emitNitro,
    emitDriftSparks,
    emitWallSpark,
    emitTrickBurst,
    emitEmpBurst,
    addSkidMark,
    clearSkids,
    update,
    dispose,
  };
}
