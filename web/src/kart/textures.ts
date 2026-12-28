import * as T from "three";
import type { MapId } from "../../../shared/kart";

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  {
    repeatX = 1,
    repeatY = 1,
    srgb = true,
    anisotropy = 8,
  }: {
    repeatX?: number;
    repeatY?: number;
    srgb?: boolean;
    anisotropy?: number;
  } = {},
) {
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createAsphaltTextures(mapId: MapId = "tideline") {
  const rand = seededRandom(4207 + mapId.charCodeAt(0) * 19);
  const S = 1024;
  const { canvas, ctx } = makeCanvas(S, S);
  const baseColor =
    mapId === "metro"
      ? "#151c2c"
      : mapId === "desert"
        ? "#524334"
        : mapId === "glacier"
          ? "#4b7192"
          : "#434f60";
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, S, S);

  // Sculpted racing surface bands (QQ Speed crisp specular center + rubber grooves)
  const centerGlow = ctx.createLinearGradient(0, 0, S, 0);
  if (mapId === "glacier") {
    centerGlow.addColorStop(0, "rgba(186, 230, 253, 0.25)");
    centerGlow.addColorStop(0.5, "rgba(224, 242, 254, 0.42)");
    centerGlow.addColorStop(1, "rgba(186, 230, 253, 0.25)");
  } else if (mapId === "metro") {
    centerGlow.addColorStop(0, "rgba(14, 165, 233, 0.16)");
    centerGlow.addColorStop(0.5, "rgba(56, 189, 248, 0.08)");
    centerGlow.addColorStop(1, "rgba(236, 72, 153, 0.16)");
  } else if (mapId === "desert") {
    centerGlow.addColorStop(0, "rgba(251, 191, 36, 0.14)");
    centerGlow.addColorStop(0.5, "rgba(30, 20, 10, 0.12)");
    centerGlow.addColorStop(1, "rgba(251, 191, 36, 0.14)");
  } else {
    centerGlow.addColorStop(0, "rgba(255, 255, 255, 0.06)");
    centerGlow.addColorStop(0.5, "rgba(15, 23, 42, 0.18)");
    centerGlow.addColorStop(1, "rgba(255, 255, 255, 0.06)");
  }
  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, S, S);

  // Twin racing tire wear grooves
  const grooveAlpha = mapId === "glacier" ? 0.18 : 0.36;
  const grooveRgb = mapId === "glacier" ? "220,245,255" : "10,12,18";
  for (const gx of [170, 604]) {
    const gr = ctx.createLinearGradient(gx, 0, gx + 250, 0);
    gr.addColorStop(0, `rgba(${grooveRgb},0)`);
    gr.addColorStop(0.5, `rgba(${grooveRgb},${grooveAlpha})`);
    gr.addColorStop(1, `rgba(${grooveRgb},0)`);
    ctx.fillStyle = gr;
    ctx.fillRect(gx, 0, 250, S);
  }

  // Fine asphalt grain / ice fractures / desert sandstone streaks
  if (mapId === "glacier") {
    ctx.strokeStyle = "rgba(224, 242, 254, 0.34)";
    for (let i = 0; i < 42; i++) {
      ctx.lineWidth = 1.5 + rand() * 2.5;
      const x = rand() * S;
      const y = rand() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 180, y + 60 + rand() * 140);
      ctx.stroke();
    }
  } else {
    // Crisp high-frequency micro-aggregate streaks (super fast without 4MB getImageData loop!)
    for (let i = 0; i < 6200; i++) {
      const x = rand() * S;
      const y = rand() * S;
      const light = rand() > 0.5;
      ctx.fillStyle = light ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.12)";
      ctx.fillRect(x, y, 2 + rand() * 5, 1 + rand() * 6);
    }
  }

  // Expansion tar seams & road panel lines
  ctx.strokeStyle =
    mapId === "glacier"
      ? "rgba(255,255,255,0.22)"
      : mapId === "metro"
        ? "rgba(56,189,248,0.18)"
        : "rgba(12,15,22,0.34)";
  ctx.lineWidth = 3;
  for (const sy of [256, 512, 768]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(S, sy);
    ctx.stroke();
  }

  // Subtle QQ Speed forward motion chevrons painted down the centerline
  ctx.fillStyle =
    mapId === "metro"
      ? "rgba(0, 229, 255, 0.16)"
      : mapId === "glacier"
        ? "rgba(224, 242, 254, 0.22)"
        : mapId === "desert"
          ? "rgba(251, 191, 36, 0.18)"
          : "rgba(255, 255, 255, 0.12)";
  for (const cy of [170, 682]) {
    ctx.beginPath();
    ctx.moveTo(512, cy);
    ctx.lineTo(620, cy + 72);
    ctx.lineTo(620, cy + 106);
    ctx.lineTo(512, cy + 38);
    ctx.lineTo(404, cy + 106);
    ctx.lineTo(404, cy + 72);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp double-stripe glowing edge racing boundary lines
  const edgeCol =
    mapId === "metro"
      ? "#00e8ff"
      : mapId === "desert"
        ? "#fde047"
        : mapId === "glacier"
          ? "#e0f2fe"
          : "#f8fafc";
  ctx.fillStyle = edgeCol;
  ctx.fillRect(28, 0, 20, S);
  ctx.fillRect(S - 48, 0, 20, S);
  ctx.fillStyle =
    mapId === "metro" ? "#ec4899" : mapId === "desert" ? "#f97316" : "#0ea5e9";
  ctx.fillRect(58, 0, 8, S);
  ctx.fillRect(S - 66, 0, 8, S);

  // Center dashed line (ultra-crisp double dash)
  ctx.fillStyle =
    mapId === "metro"
      ? "rgba(244, 114, 182, 0.94)"
      : mapId === "glacier"
        ? "rgba(125, 211, 252, 0.95)"
        : "rgba(255, 224, 130, 0.92)";
  ctx.fillRect(503, 44, 18, 300);
  ctx.fillRect(503, 556, 18, 300);

  if (mapId === "tideline") {
    for (const x of [5, S - 25]) {
      ctx.fillStyle = "#14baca";
      ctx.fillRect(x, 0, 20, S);
      ctx.fillStyle = "#e8ffff";
      for (let y = 0; y < S; y += 128) ctx.fillRect(x, y, 20, 38);
    }
    const shade = ctx.createLinearGradient(0, 0, S, 0);
    shade.addColorStop(0, "#06142c77");
    shade.addColorStop(0.16, "#06142c00");
    shade.addColorStop(0.89, "#06142c00");
    shade.addColorStop(1, "#06142c88");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, S, S);
  }
  const { canvas: rCanvas, ctx: rCtx } = makeCanvas(64, 64);
  rCtx.fillStyle = "#c0c0c0";
  rCtx.fillRect(0, 0, 64, 64);

  return {
    map: finalizeTexture(canvas, { repeatX: 1, repeatY: 1, srgb: true }),
    roughnessMap: finalizeTexture(rCanvas, {
      repeatX: 1,
      repeatY: 1,
      srgb: false,
    }),
  };
}

export function createCurbTexture(mapId: MapId = "tideline") {
  const { canvas, ctx } = makeCanvas(128, 256);
  const c1 =
    mapId === "metro"
      ? "#00c8ff"
      : mapId === "desert"
        ? "#d97706"
        : mapId === "glacier"
          ? "#0284c7"
          : "#dc2626";
  const c2 = mapId === "metro" ? "#1e1b4b" : "#f4f6f9";
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = c2;
  ctx.fillRect(0, 128, 128, 128);

  ctx.fillStyle = "rgba(18, 22, 30, 0.25)";
  ctx.fillRect(0, 124, 128, 6);
  ctx.fillRect(0, 250, 128, 6);
  ctx.fillStyle = "rgba(18, 22, 30, 0.16)";
  ctx.fillRect(0, 0, 16, 256);
  ctx.fillRect(112, 0, 16, 256);

  const rand = seededRandom(889);
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(25,28,35,${0.05 + rand() * 0.1})`;
    ctx.fillRect(rand() * 110, rand() * 250, 14 + rand() * 35, 3 + rand() * 6);
  }
  return finalizeTexture(canvas, { srgb: true });
}

export function createBarrierTexture(mapId: MapId = "tideline") {
  const { canvas, ctx } = makeCanvas(512, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  if (mapId === "desert") {
    grad.addColorStop(0, "#78350f");
    grad.addColorStop(1, "#451a03");
  } else if (mapId === "glacier") {
    grad.addColorStop(0, "#0c4a6e");
    grad.addColorStop(1, "#082f49");
  } else if (mapId === "metro") {
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(1, "#090d1f");
  } else {
    grad.addColorStop(0, "#1c2a42");
    grad.addColorStop(1, "#0b1220");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  const stripeColor =
    mapId === "metro"
      ? "#ec4899"
      : mapId === "desert"
        ? "#f59e0b"
        : mapId === "glacier"
          ? "#38bdf8"
          : "#e11d48";
  ctx.fillStyle = "#f1f5f9";
  ctx.fillRect(0, 0, 512, 14);
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = stripeColor;
    ctx.fillRect(x, 0, 32, 14);
  }

  ctx.fillStyle = "#64748b";
  ctx.fillRect(0, 108, 512, 20);

  ctx.fillStyle =
    mapId === "metro"
      ? "#06b6d4"
      : mapId === "desert"
        ? "#ea580c"
        : mapId === "glacier"
          ? "#38bdf8"
          : "#0ea5e9";
  ctx.beginPath();
  ctx.moveTo(16, 28);
  ctx.lineTo(156, 28);
  ctx.lineTo(138, 94);
  ctx.lineTo(16, 94);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "italic 900 34px system-ui, sans-serif";
  ctx.fillText("N2O", 34, 73);

  const label =
    mapId === "metro"
      ? "METRO HWY"
      : mapId === "desert"
        ? "PYRAMID GP"
        : mapId === "glacier"
          ? "GLACIER GP"
          : "TIDELINE GP";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "italic 900 30px system-ui, sans-serif";
  ctx.fillText(label, 174, 72);

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#f8fafc" : "#1e293b";
      ctx.fillRect(418 + c * 20, 28 + r * 22, 20, 22);
    }
  }
  return finalizeTexture(canvas, { srgb: true });
}

export function createBoostPadTexture() {
  const { canvas, ctx } = makeCanvas(256, 512);
  ctx.fillStyle = "#0b1529";
  ctx.fillRect(0, 0, 256, 512);

  // Side glowing neon rails
  const railGrad = ctx.createLinearGradient(0, 0, 24, 0);
  railGrad.addColorStop(0, "#00e5ff");
  railGrad.addColorStop(1, "rgba(0,229,255,0)");
  ctx.fillStyle = railGrad;
  ctx.fillRect(0, 0, 28, 512);
  ctx.save();
  ctx.translate(256, 0);
  ctx.scale(-1, 1);
  ctx.fillRect(0, 0, 28, 512);
  ctx.restore();

  // Animated-looking chevron arrows
  for (let i = 0; i < 4; i++) {
    const y = i * 128 + 18;
    const arrowGrad = ctx.createLinearGradient(0, y, 0, y + 96);
    arrowGrad.addColorStop(0, "#ffffff");
    arrowGrad.addColorStop(0.35, "#00e5ff");
    arrowGrad.addColorStop(1, "#2563eb");
    ctx.fillStyle = arrowGrad;
    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.lineTo(222, y + 66);
    ctx.lineTo(222, y + 102);
    ctx.lineTo(128, y + 40);
    ctx.lineTo(34, y + 102);
    ctx.lineTo(34, y + 66);
    ctx.closePath();
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, { srgb: true });
  return tex;
}

export function createCarbonTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = "#141820";
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? "#232a36" : "#181d27";
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = alt ? "#313b4b" : "#1e2531";
      ctx.fillRect(x, y, 3, 3);
    }
  }
  return finalizeTexture(canvas, { repeatX: 4, repeatY: 4, srgb: true });
}

export function createKartLiveryTexture(slot: number, hexColor: number) {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S, S);
  const { canvas: eCanvas, ctx: eCtx } = makeCanvas(S, S);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, S, S);

  const c = new T.Color(hexColor);
  const bright = "#" + c.clone().offsetHSL(0, 0.06, 0.16).getHexString();
  const base = "#" + c.getHexString();
  const deep = "#" + c.clone().offsetHSL(0, 0.04, -0.22).getHexString();
  const neon =
    slot % 3 === 0 ? "#00f0ff" : slot % 3 === 1 ? "#facc15" : "#e879f9";

  // 1. QQ Speed Pearlescent Metallic Paint Base Coat
  const grad = ctx.createLinearGradient(0, 0, S, S);
  grad.addColorStop(0.0, bright);
  grad.addColorStop(0.35, base);
  grad.addColorStop(0.75, deep);
  grad.addColorStop(1.0, "#0b1020");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Specular metallic highlight band across hood
  const sheen = ctx.createLinearGradient(0, 60, S, 240);
  sheen.addColorStop(0, "rgba(255,255,255,0)");
  sheen.addColorStop(0.45, "rgba(255,255,255,0.34)");
  sheen.addColorStop(0.55, "rgba(255,255,255,0.06)");
  sheen.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, S, S);

  // 2. Dark Carbon-Fiber Center Aero Spine & Side Intakes
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(212, 0);
  ctx.lineTo(300, 0);
  ctx.lineTo(282, S);
  ctx.lineTo(230, S);
  ctx.closePath();
  ctx.fill();

  // Micro carbon weave inside spine
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let y = 0; y < S; y += 12) {
    for (let x = 216; x < 296; x += 12) {
      if (((x + y) / 12) % 2 === 0) ctx.fillRect(x, y, 6, 6);
    }
  }

  // 3. Sharp QQ Speed Cyber Arrow / Wing Decals (left & right symmetric!)
  const drawSlashes = (
    target: CanvasRenderingContext2D,
    color: string,
    width = 1,
  ) => {
    target.fillStyle = color;
    for (const dir of [-1, 1]) {
      target.save();
      target.translate(256, 0);
      target.scale(dir, 1);
      // Primary lightning blade
      target.beginPath();
      target.moveTo(42, 0);
      target.lineTo(54 + width * 6, 0);
      target.lineTo(138, 185);
      target.lineTo(116, 200);
      target.closePath();
      target.fill();
      // Secondary cyber chevron
      target.beginPath();
      target.moveTo(154, 150);
      target.lineTo(246, 70);
      target.lineTo(246, 108);
      target.lineTo(148, 198);
      target.closePath();
      target.fill();
      // Rear vent speed stripe
      target.beginPath();
      target.moveTo(64, 300);
      target.lineTo(220, 250);
      target.lineTo(220, 274);
      target.lineTo(74, 326);
      target.closePath();
      target.fill();
      target.restore();
    }
  };
  drawSlashes(ctx, "rgba(255,255,255,0.92)", 1.4);

  // Glowing neon cyber trim lines (written to BOTH diffuse and emissiveMap!)
  const drawNeonTrim = (target: CanvasRenderingContext2D) => {
    target.strokeStyle = neon;
    target.lineWidth = 8;
    target.beginPath();
    target.moveTo(212, 0);
    target.lineTo(230, S);
    target.moveTo(300, 0);
    target.lineTo(282, S);
    target.stroke();

    // Side cyber edge energy bars
    target.fillStyle = neon;
    target.fillRect(14, 140, 14, 240);
    target.fillRect(S - 28, 140, 14, 240);
  };
  drawNeonTrim(ctx);
  drawNeonTrim(eCtx);

  // 4. S-Class Racing Emblem & Number Shield
  ctx.fillStyle = "#0b1326";
  ctx.beginPath();
  ctx.moveTo(256, 178);
  ctx.lineTo(318, 212);
  ctx.lineTo(306, 290);
  ctx.lineTo(256, 316);
  ctx.lineTo(206, 290);
  ctx.lineTo(194, 212);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#f8fafc";
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "italic 900 72px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(slot + 1).padStart(2, "0"), 254, 248);

  return {
    map: finalizeTexture(canvas, { srgb: true }),
    emissiveMap: finalizeTexture(eCanvas, { srgb: true }),
  };
}

export function createTurnSignTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  ctx.fillStyle = "#0b1326";
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  for (let i = 0; i < 4; i++) {
    const x = 32 + i * 118;
    const g = ctx.createLinearGradient(x, 0, x + 90, 0);
    g.addColorStop(0, "#f59e0b");
    g.addColorStop(0.55, "#fde047");
    g.addColorStop(1, "#ffffff");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.lineTo(x + 42, 22);
    ctx.lineTo(x + 88, 64);
    ctx.lineTo(x + 42, 106);
    ctx.lineTo(x, 106);
    ctx.lineTo(x + 46, 64);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeTexture(canvas, { srgb: true });
}

export function createSlowZoneTexture(kind: "sand" | "ice") {
  const rand = seededRandom(kind === "ice" ? 3109 : 7411);
  const { canvas, ctx } = makeCanvas(256, 256);
  if (kind === "ice") {
    const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    g.addColorStop(0, "rgba(186, 244, 255, 0.92)");
    g.addColorStop(0.7, "rgba(56, 189, 248, 0.78)");
    g.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo(128, 128);
      const a = (i / 14) * Math.PI * 2 + rand() * 0.25;
      ctx.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 128);
    g.addColorStop(0, "rgba(180, 110, 32, 0.95)");
    g.addColorStop(0.72, "rgba(217, 148, 56, 0.82)");
    g.addColorStop(1, "rgba(217, 148, 56, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(120, 53, 15, 0.45)";
    ctx.lineWidth = 5;
    for (let r = 24; r <= 104; r += 22) {
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, Math.PI * 1.65);
      ctx.stroke();
    }
  }
  return finalizeTexture(canvas, { srgb: true });
}

export function createAuroraTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, "rgba(34, 211, 238, 0)");
  g.addColorStop(0.22, "rgba(52, 211, 153, 0.65)");
  g.addColorStop(0.5, "rgba(56, 189, 248, 0.82)");
  g.addColorStop(0.78, "rgba(168, 85, 247, 0.62)");
  g.addColorStop(1, "rgba(34, 211, 238, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);

  // Soft vertical fade
  ctx.globalCompositeOperation = "destination-in";
  const vf = ctx.createLinearGradient(0, 0, 0, 128);
  vf.addColorStop(0, "rgba(0,0,0,0)");
  vf.addColorStop(0.35, "rgba(0,0,0,1)");
  vf.addColorStop(0.75, "rgba(0,0,0,0.85)");
  vf.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = vf;
  ctx.fillRect(0, 0, 512, 128);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRimTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = "#161920";
  ctx.fillRect(0, 0, 256, 256);

  // Tire sidewall
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fillStyle = "#1d222b";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#333c4b";
  ctx.stroke();

  // Racing tire ring stripe
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#ef4444";
  ctx.stroke();

  // Metallic alloy wheel rim
  const rimGrad = ctx.createRadialGradient(128, 128, 12, 128, 128, 76);
  rimGrad.addColorStop(0, "#e2e8f0");
  rimGrad.addColorStop(0.7, "#94a3b8");
  rimGrad.addColorStop(1, "#334155");
  ctx.beginPath();
  ctx.arc(128, 128, 76, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Dark inner brake void
  ctx.beginPath();
  ctx.arc(128, 128, 60, 0, Math.PI * 2);
  ctx.fillStyle = "#1e293b";
  ctx.fill();

  // 5 racing spokes
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-8, -68, 16, 68);
  }
  ctx.restore();

  // Center lug cap
  ctx.beginPath();
  ctx.arc(128, 128, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#ef4444";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();

  return finalizeTexture(canvas, { srgb: true });
}

export function createTerrainTexture(mapId: MapId = "tideline") {
  const rand = seededRandom(7731);
  const { canvas, ctx } = makeCanvas(512, 512);
  if (mapId === "metro") {
    ctx.fillStyle = "#172033";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    return finalizeTexture(canvas, { repeatX: 28, repeatY: 20, srgb: true });
  }
  if (mapId === "desert") {
    ctx.fillStyle = "#d9a760";
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 32) {
      ctx.fillStyle = "rgba(180, 115, 48, 0.16)";
      ctx.fillRect(0, y, 512, 14);
    }
    const img = ctx.getImageData(0, 0, 512, 512);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (rand() - 0.5) * 24;
      d[i] = Math.max(0, Math.min(255, d[i] + n));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n * 0.85));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.6));
    }
    ctx.putImageData(img, 0, 0);
    return finalizeTexture(canvas, { repeatX: 24, repeatY: 18, srgb: true });
  }
  if (mapId === "glacier") {
    ctx.fillStyle = "#dbeafe";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(147, 197, 253, ${0.12 + rand() * 0.15})`;
      ctx.fillRect(
        rand() * 480,
        rand() * 480,
        30 + rand() * 70,
        6 + rand() * 14,
      );
    }
    return finalizeTexture(canvas, { repeatX: 24, repeatY: 18, srgb: true });
  }

  ctx.fillStyle = "#3f7d4d";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(110, 178, 92, 0.16)";
      ctx.fillRect(0, i * 64, 512, 64);
    }
  }
  const img = ctx.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 28;
    d[i] = Math.max(0, Math.min(255, d[i] + n * 0.7));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.5));
  }
  ctx.putImageData(img, 0, 0);
  return finalizeTexture(canvas, { repeatX: 28, repeatY: 20, srgb: true });
}

export function createBuildingTexture() {
  const rand = seededRandom(9931);
  const { canvas, ctx } = makeCanvas(256, 512);
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, 256, 512);
  for (let y = 12; y < 500; y += 22) {
    for (let x = 12; x < 244; x += 28) {
      const lit = rand() > 0.38;
      if (lit) {
        const cyan = rand() > 0.55;
        ctx.fillStyle = cyan ? "#38bdf8" : "#fde047";
      } else {
        ctx.fillStyle = "#1e293b";
      }
      ctx.fillRect(x, y, 16, 12);
    }
  }
  return finalizeTexture(canvas, { repeatX: 1, repeatY: 2, srgb: true });
}

export function createItemBoxTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, "#fbbf24");
  grad.addColorStop(0.5, "#f472b6");
  grad.addColorStop(1, "#38bdf8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 18;
  ctx.strokeRect(12, 12, 232, 232);

  ctx.fillStyle = "rgba(15, 23, 42, 0.25)";
  ctx.fillRect(28, 28, 200, 200);

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 154px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("?", 128, 138);
  return finalizeTexture(canvas, { srgb: true });
}

export function createOceanTexture() {
  const rand = seededRandom(5512);
  const { canvas, ctx } = makeCanvas(512, 512);
  // Periodic colour and wraparound highlights avoid a visible grid at sea.
  ctx.fillStyle = "#099fb5";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 34; i++) {
    const x = rand() * 512,
      y = rand() * 512,
      r = 45 + rand() * 105;
    for (const dx of [0, -512, 512])
      for (const dy of [0, -512, 512]) {
        const u = x + dx,
          v = y + dy;
        if (u + r < 0 || u - r > 512 || v + r < 0 || v - r > 512) continue;
        const grad = ctx.createRadialGradient(u, v, 0, u, v, r);
        grad.addColorStop(0, i % 2 ? "#51f8cf44" : "#07588e55");
        grad.addColorStop(1, "#0eb0be00");
        ctx.fillStyle = grad;
        ctx.fillRect(u - r, v - r, 2 * r, 2 * r);
      }
  }
  for (let i = 0; i < 650; i++) {
    const x = rand() * 512,
      y = rand() * 512,
      w = 5 + rand() * 24,
      h = 0.55 + rand() * 1.2;
    ctx.fillStyle = `rgba(204,255,255,${0.08 + rand() * 0.36})`;
    for (const dx of [0, x < 256 ? 512 : -512])
      for (const dy of [0, y < 256 ? 512 : -512]) {
        ctx.beginPath();
        ctx.ellipse(
          x + dx,
          y + dy,
          w,
          h,
          Math.sin((y * Math.PI) / 64) * 0.09,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
  }
  return finalizeTexture(canvas, { repeatX: 34, repeatY: 34, srgb: true });
}

export function createCheckeredTexture() {
  const { canvas, ctx } = makeCanvas(512, 128);
  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const ch = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#111827";
      ctx.fillRect(c * cw, r * ch, cw, ch);
    }
  }
  return finalizeTexture(canvas, { srgb: true });
}

export function createGantrySignTexture(title: string, subtitle: string) {
  const { canvas, ctx } = makeCanvas(1024, 256);
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, "#0b1326");
  grad.addColorStop(0.5, "#152544");
  grad.addColorStop(1, "#0b1326");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Neon cyan top bar + racing orange bottom bar
  ctx.fillStyle = "#00e5ff";
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillStyle = "#ff7b00";
  ctx.fillRect(0, 224, 1024, 32);

  // Side checkered accents
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#f8fafc" : "#1e293b";
      ctx.fillRect(16 + c * 22, 26 + r * 30, 22, 30);
      ctx.fillRect(942 + c * 22, 26 + r * 30, 22, 30);
    }
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "italic 900 94px system-ui, sans-serif";
  ctx.fillText(title, 512, 126);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.fillText(subtitle, 512, 186);

  return finalizeTexture(canvas, { srgb: true });
}

export function createSkyDome(mapId: MapId = "tideline") {
  const { canvas, ctx } = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (mapId === "metro") {
    grad.addColorStop(0.0, "#0b1026");
    grad.addColorStop(0.35, "#1e1b4b");
    grad.addColorStop(0.56, "#4c1d95");
    grad.addColorStop(0.65, "#ec4899");
    grad.addColorStop(1.0, "#0f172a");
  } else if (mapId === "desert") {
    grad.addColorStop(0.0, "#1d4ed8");
    grad.addColorStop(0.34, "#60a5fa");
    grad.addColorStop(0.54, "#fdba74");
    grad.addColorStop(0.66, "#fef08a");
    grad.addColorStop(1.0, "#b45309");
  } else if (mapId === "glacier") {
    grad.addColorStop(0.0, "#0c4a6e");
    grad.addColorStop(0.32, "#0284c7");
    grad.addColorStop(0.54, "#67e8f9");
    grad.addColorStop(0.66, "#e0f2fe");
    grad.addColorStop(1.0, "#38bdf8");
  } else {
    grad.addColorStop(0.0, "#1c64b0");
    grad.addColorStop(0.36, "#4da0dc");
    grad.addColorStop(0.56, "#9fd7f4");
    grad.addColorStop(0.64, "#e6f5fc");
    grad.addColorStop(1.0, "#4ea5c5");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  if (mapId === "tideline") {
    const random = seededRandom(319);
    for (let i = 0; i < 22; i++) {
      const x = random() * 512,
        y = 150 + random() * 95;
      for (let j = 0; j < 9; j++) {
        const r = 2 + random() * 12,
          xx = x + random() * 43;
        for (const dx of [-512, 0]) {
          ctx.beginPath();
          ctx.ellipse(
            xx + dx,
            y - r * 0.55,
            1.7 * r,
            0.76 * r,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "rgba(255,252,242,0.53)";
          ctx.fill();
        }
      }
    }
  }
  const sun = ctx.createRadialGradient(130, 195, 8, 130, 195, 115);
  sun.addColorStop(
    0,
    mapId === "metro"
      ? "rgba(244, 114, 182, 0.85)"
      : "rgba(255, 250, 232, 0.95)",
  );
  sun.addColorStop(
    0.38,
    mapId === "metro"
      ? "rgba(56, 189, 248, 0.35)"
      : "rgba(255, 235, 190, 0.42)",
  );
  sun.addColorStop(1, "rgba(255, 235, 190, 0)");
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
