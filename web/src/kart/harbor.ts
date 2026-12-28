import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sampleTrack } from "../../../shared/kart";

export function onIsland(x: number, z: number, margin = 0) {
  return ((x + 9) / (87 - margin)) ** 2 + ((z - 5) / (47 - margin)) ** 2 < 1;
}

// Bake a single vertex-coloured mesh per district. No per-window draw calls.
export function buildHarbor(scene: T.Scene) {
  const white = 0xfff5dc,
    navy = 0x173b59,
    coral = 0xf04932,
    gold = 0xffac25,
    teal = 0x00adba;
  const parts: T.BufferGeometry[] = [];
  function put(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
  ) {
    const rgb = new T.Color(c),
      values = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    g.setAttribute("color", new T.BufferAttribute(values, 3));
    parts.push(g.translate(x, y, z));
  }
  function batch() {
    const geo = mergeGeometries(parts);
    scene.add(
      new T.Mesh(
        geo,
        new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
      ),
    );
    parts.length = 0;
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
  ) {
    put(new T.BoxGeometry(w, h, l), c, x, y, z);
  }
  const up = new T.Vector3(0, 1, 0);
  function beam(a: T.Vector3, b: T.Vector3, r: number, c: number) {
    const dir = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    const g = new T.CylinderGeometry(r, r, dir.length(), 6);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    );
    put(g, c, mid.x, mid.y, mid.z);
  }
  function at(d: number, lane: number, h: number) {
    const s = sampleTrack(d);
    return new T.Vector3(s.x + s.rx * lane, s.y + h, s.z + s.rz * lane);
  }
  for (const d of [88, 138, 375, 429]) {
    for (const side of [-1, 1]) {
      const a = at(d, side * 9.2, -3),
        b = at(d, side * 8.9, 21);
      beam(a, b, 0.78, white);
      beam(b, at(d, side * 8.9, 23), 0.82, coral);
      for (const sign of [-1, 1])
        for (let i = 1; i <= 5; i++) {
          beam(
            at(d, side * 8.9, 15 + i),
            at(d + sign * i * 5, side * 8.6, 0.5),
            0.085,
            i === 5 ? coral : white,
          );
        }
    }
    beam(at(d, -9, 13), at(d, 9, 13), 0.56, coral);
    beam(at(d, -9, 14), at(d, 9, 14), 0.25, white);
  }
  batch();
  // Seaward headlands and striped navigation towers.
  for (const [x, z, k] of [
    [115, 50, 1],
    [-134, -64, 1.15],
    [8, -117, 0.72],
  ]) {
    function drum(y: number, top: number, base: number, h: number, c: number) {
      put(new T.CylinderGeometry(top * k, base * k, h * k, 20), c, x, y * k, z);
    }
    drum(-0.45, 8, 12, 2.9, 0xb5946c);
    for (let i = 0; i < 5; i++)
      drum(
        3 + i * 4,
        3.5 - i * 0.34,
        3.84 - i * 0.34,
        4,
        i % 2 ? coral : white,
      );
    drum(21.3, 3.35, 3, 0.8, navy);
    drum(23, 1.95, 1.95, 3, gold);
    drum(25.3, 0.25, 3, 2.2, coral);
    for (let i = 0; i < 6; i++)
      box(
        x + 2 * k * Math.cos(i * 1.047),
        23 * k,
        z + 2 * k * Math.sin(i * 1.047),
        0.21,
        3 * k,
        0.21,
        navy,
      );
  }
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4,
      x = Math.cos(a) * (133 + 15 * Math.cos(i)),
      z = Math.sin(a) * (98 + 9 * Math.sin(i)),
      k = 0.65 + (i % 4) * 0.19;
    put(
      new T.CylinderGeometry(1, 0.67, 1.5, 10).scale(5 * k, 1, 1.45 * k),
      navy,
      x,
      -0.7,
      z,
    );
    box(x, 0.1, z, 0.15, 22 * k, 0.15, white);
    for (const sign of [-1, 1]) {
      const sail = new T.Shape();
      sail.moveTo(0, 0);
      sail.lineTo(sign * 4.7 * k, 0);
      sail.quadraticCurveTo(sign * 2 * k, 5 * k, 0, (sign > 0 ? 10 : 7) * k);
      put(
        new T.ShapeGeometry(sail, 5),
        sign > 0 ? white : [coral, gold, teal][i % 3],
        x + sign * 0.2,
        0.45,
        z,
      );
    }
  }
  batch();
  // Low waterfront hotels kept inside the infield.
  for (let i = 0; i < 9; i++) {
    const x = -57 + i * 11,
      z = 12 + Math.sin(i * 1.7) * 5,
      n = 2 + ((i * 7) % 5);
    box(x, 1.5 * n, z, 9, 3 * n, 8, white);
    for (let floor = 0; floor < n; floor++) {
      box(x, 1.6 + floor * 3, z, 9.1, 1.7, 8.1, 0x277488);
      box(x, 0.55 + floor * 3, z, 9.7, 0.35, 8.7, white);
    }
    box(x, n * 3 + 0.4, z, 9.4, 0.85, 8.4, [teal, coral, gold][i % 3]);
    box(x + 1, n * 3 + 1.5, z, 4, 1.5, 4, white);
  }
  batch();
}
