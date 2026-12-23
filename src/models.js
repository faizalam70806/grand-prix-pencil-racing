// ============================================================================
//  MODELS — procedural geometry: racing cars, circuit, scenery
// ============================================================================
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
let _id = 0; const nid = () => { _id = (_id + 37) % 251; return (_id + 2) / 255; };
// Geometry builder: accumulates coloured, id-tagged triangles in any local frame.
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.d = []; this.u = []; this.m = null; }
  frame(ox, oy, oz, yaw = 0) { const s = Math.sin(yaw), c = Math.cos(yaw); this.m = { ox, oy, oz, s, c }; return this; }
  v(x, y, z, nx, ny, nz, c, id, u = 0, w = 0) { const m = this.m; if (m) { const X = m.c * x + m.s * z, Z = -m.s * x + m.c * z; x = X + m.ox; y += m.oy; z = Z + m.oz; const NX = m.c * nx + m.s * nz; nz = -m.s * nx + m.c * nz; nx = NX; } this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.d.push(id); this.u.push(u, w); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(A, B, C, D, col, id = nid(), uv) { // counter-clockwise from the outside
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const t = uv || [0, 0, 1, 1];
    const a = this.v(...A, nx, ny, nz, col, id, t[0], t[1]), b = this.v(...B, nx, ny, nz, col, id, t[2], t[1]), c = this.v(...C, nx, ny, nz, col, id, t[2], t[3]), d = this.v(...D, nx, ny, nz, col, id, t[0], t[3]); this.tri(a, b, c); this.tri(a, c, d);
  }
  box(cx, cy, cz, sx, sy, sz, col, id = nid(), o = {}) { const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2; const top = o.top || col;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, id); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, id); this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, id); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, id); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, id); if (!o.nob) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, id); }
  // Tube between two points; f flattens it into an aerofoil-like strut.
  tube(a, b, r0, r1, seg, col, id = nid(), f = 1, cap = true) {
    let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; let ux = Math.abs(dy) > .9 ? 1 : 0, uy = Math.abs(dy) > .9 ? 0 : 1, uz = 0; let ex = uy * dz - uz * dy, ey = uz * dx - ux * dz, ez = ux * dy - uy * dx; const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el; const wx = dy * ez - dz * ey, wy = dz * ex - dx * ez, wz = dx * ey - dy * ex;
    const st = this.p.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, c = Math.cos(t), s = Math.sin(t) * f, nx = ex * c + wx * s, ny = ey * c + wy * s, nz = ez * c + wz * s; this.v(a[0] + nx * r0, a[1] + ny * r0, a[2] + nz * r0, nx, ny, nz, col, id); this.v(b[0] + nx * r1, b[1] + ny * r1, b[2] + nz * r1, nx, ny, nz, col, id); }
    for (let i = 0; i < seg; i++) { const q = st + i * 2; this.tri(q, q + 1, q + 2); this.tri(q + 1, q + 3, q + 2); }
    if (cap) for (const [P, r, s] of [[a, r0, -1], [b, r1, 1]]) { if (r < .001) continue; const c0 = this.v(P[0], P[1], P[2], dx * s, dy * s, dz * s, col, id); const q = this.p.length / 3; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, c = Math.cos(t), k = Math.sin(t) * f; this.v(P[0] + (ex * c + wx * k) * r, P[1] + (ey * c + wy * k) * r, P[2] + (ez * c + wz * k) * r, dx * s, dy * s, dz * s, col, id); } for (let i = 0; i < seg; i++) s > 0 ? this.tri(c0, q + i + 1, q + i) : this.tri(c0, q + i, q + i + 1); }
  }
  path(pts, r, seg, col, id = nid()) { // continuous sweep with shared rings
    const st = this.p.length / 3, n = pts.length; for (let k = 0; k < n; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], p = pts[k]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; let ex = -tz, ez = tx; const el = Math.hypot(ex, ez) || 1; ex /= el; ez /= el; const wx = -ez * ty, wy = ez * tx - ex * tz, wz = ex * ty; for (let i = 0; i <= seg; i++) { const t = i / seg * TAU, c = Math.cos(t), s = Math.sin(t), nx = ex * c + wx * s, ny = wy * s, nz = ez * c + wz * s; this.v(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, col, id); } }
    for (let k = 0; k + 1 < n; k++) for (let i = 0; i < seg; i++) { const q = st + k * (seg + 1) + i, w = q + seg + 1; this.tri(q, q + 1, w); this.tri(q + 1, w + 1, w); this.tri(q, w, q + 1); this.tri(q + 1, w, w + 1); } }
  // Skin a series of superellipse cross-sections [z, y, halfW, halfH, power, x]. paint(t, angle) → [colour, id]
  loft(S, seg, paint, caps = true) {
    const R = S.map(s => { const o = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, e = 2 / (s[4] || 2.4), c = Math.cos(a), k = Math.sin(a); o.push([(s[5] || 0) + Math.sign(c) * Math.pow(Math.abs(c), e) * s[2], s[1] + Math.sign(k) * Math.pow(Math.abs(k), e) * s[3], s[0]]); } return o; });
    const m = S.length; for (let j = 0; j + 1 < m; j++) for (let i = 0; i < seg; i++) { const pc = paint((j + .5) / (m - 1), (i + .5) / seg * TAU, j, i); if (!pc) continue; const [col, id] = pc, q = []; for (const [b, a] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]]) { const P = R[b][a], l = R[b][(a + seg - 1) % seg === seg - 1 && a === 0 ? seg - 1 : Math.max(0, a - 1)], r = R[b][a === seg ? 1 : a + 1], u = R[Math.max(0, b - 1)][a], w = R[Math.min(m - 1, b + 1)][a]; const ax = r[0] - l[0], ay = r[1] - l[1], az = r[2] - l[2], bx = w[0] - u[0], by = w[1] - u[1], bz = w[2] - u[2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const L = Math.hypot(nx, ny, nz) || 1, sg = S[0][0] > S[m - 1][0] ? -1 : 1; q.push(this.v(...P, sg * nx / L, sg * ny / L, sg * nz / L, col, id)); } if (S[0][0] > S[m - 1][0]) { this.tri(q[0], q[1], q[2]); this.tri(q[0], q[2], q[3]); } else { this.tri(q[0], q[2], q[1]); this.tri(q[0], q[3], q[2]); } }
    if (caps) for (const [j, s] of [[0, S[0][0] > S[m - 1][0] ? 1 : -1], [m - 1, S[0][0] > S[m - 1][0] ? -1 : 1]]) { const [col, id] = paint(j ? 1 : 0, -1, j, -1), c = this.v(S[j][5] || 0, S[j][1], S[j][0], 0, 0, s, col, id); const q = this.p.length / 3; for (let i = 0; i <= seg; i++) this.v(...R[j][i], 0, 0, s, col, id); for (let i = 0; i < seg; i++) s > 0 ? this.tri(c, q + i, q + i + 1) : this.tri(c, q + i + 1, q + i); }
  }
  ball(cx, cy, cz, rx, ry, rz, seg, rings, paint) { for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const [col, id] = typeof paint === 'function' ? paint((j + .5) / rings, (i + .5) / seg * TAU) : paint; const q = []; for (const [b, a] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]]) { const e = -Math.PI / 2 + b / rings * Math.PI, t = a / seg * TAU, x = Math.cos(e) * Math.sin(t), y = Math.sin(e), z = Math.cos(e) * Math.cos(t); q.push(this.v(cx + x * rx, cy + y * ry, cz + z * rz, x, y, z, col, id)); } this.tri(q[0], q[2], q[1]); this.tri(q[0], q[3], q[2]); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(this.d), 1)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setIndex(new THREE.BufferAttribute(this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g; }
  mesh(defs, opt, layer = 0) { const m = new THREE.Mesh(this.geo(), Gfx.mat(defs, opt)); if (layer) m.layers.enable(layer); return m; }
}

// ------------------------------------------------------------------- cars ----
const LIVERY = [
  { a: hex(0xe0241c), b: hex(0xffcf1c), c: hex(0xfff3d0), h: hex(0xffcf1c), hs: hex(0xd8221b), t: hex(0xffd21c), css: '#d9251d' },
  { a: hex(0x2360d6), b: hex(0xfbfbf8), c: hex(0xfbfbf8), h: hex(0xfbfbf8), hs: hex(0x2360d6), t: hex(0xf6f3ea), css: '#2360d6' },
  { a: hex(0xffd21a), b: hex(0x2a2a31), c: hex(0x2a2a31), h: hex(0x2a2a31), hs: hex(0xffd21a), t: hex(0xf04a3a), css: '#e8b400' }
];
const CARBON = hex(0x3b3c44), DARK = hex(0x222228), METAL = hex(0xa9adb8), RUB = hex(0x34343b);

function buildCar(n) {
  const L = LIVERY[n], A = L.a, B = L.b, g = new GB(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const idA = nid(), idB = nid(), idC = nid(), idK = nid(), dk = nid();
  // monocoque and nose
  const nose = [[2.86, .285, .075, .04, 2.2], [2.72, .30, .13, .065, 2.4], [2.35, .355, .165, .10, 2.6], [1.95, .42, .20, .14, 2.8], [1.5, .475, .25, .185, 3], [1.05, .515, .31, .225, 3.2], [.62, .535, .355, .25, 3.4], [.45, .54, .37, .255, 3.6], [.1, .52, .39, .22, 3.8], [-.3, .52, .40, .22, 3.8], [-.62, .52, .40, .26, 3.4]];
  g.loft(nose, 22, (t, a, j) => { if (j >= 7 && Math.sin(a) > .5) return null; const up = Math.sin(a), s = Math.abs(Math.cos(a)); if (a < 0) return [B, idB]; if (n === 0) return t < .16 ? [B, idB] : up > .55 && t < .72 ? [A, idA] : up < -.25 ? [B, idB] : [A, idA]; if (n === 1) return t < .2 || (s > .75 && t > .35) ? [A, idA] : up > .8 ? [A, idA] : [B, idB]; return up > .72 && t > .12 && t < .7 ? [B, idB] : t < .12 ? [B, idB] : [A, idA]; });
  // cockpit well, padded surround
  g.quad([-.31, .42, .45], [.31, .42, .45], [.33, .42, -.50], [-.33, .42, -.50], DARK, dk); g.quad([.31, .42, .449], [-.31, .42, .449], [-.31, .79, .449], [.31, .79, .449], CARBON, dk); for (const s of [-1, 1]) { const x = .335 * s, a = [x, .42, .45], b = [x, .42, -.50], c = [x, .76, -.50], e = [x, .76, .45]; s > 0 ? g.quad(a, b, c, e, CARBON, dk) : g.quad(b, a, e, c, CARBON, dk); g.box(.345 * s, .745, -.02, .07, .03, .96, CARBON, dk); }
  for (const s of [-1, 1]) { g.loft([[.46, .755, .035, .03, 2, .26 * s], [.2, .775, .06, .055, 2.4, .315 * s], [-.1, .80, .07, .08, 2.6, .325 * s], [-.42, .84, .07, .12, 2.6, .30 * s]], 10, () => [s && n === 1 ? A : B, idC]); }
  // engine cover with airbox
  const cover = [[-.36, .80, .20, .29, 2.6], [-.5, .79, .27, .30, 2.8], [-.85, .735, .33, .33, 2.6], [-1.25, .63, .28, .32, 2.4], [-1.65, .53, .20, .25, 2.3], [-2.0, .46, .13, .16, 2.2], [-2.18, .44, .10, .11, 2]];
  g.loft(cover, 20, (t, a) => { if (a < 0) return [DARK, dk]; const up = Math.sin(a); if (n === 0) return up > .35 + t * .35 ? [A, idA] : up > -.1 + t * .35 ? [B, idB] : [A, idA]; if (n === 1) return up > .5 ? [A, idA] : [B, idB]; return ((t * 4 + up * .8) % 1 + 1) % 1 > .5 && t > .15 ? [B, idB] : [A, idA]; });
  g.ball(0, .955, -.345, .135, .10, .05, 12, 6, [DARK, dk]);
  // shark fin
  const fin = [[-.75, 1.05], [-1.95, 1.0], [-2.05, .92], [-2.05, .60], [-1.6, .70], [-1.0, .95]]; for (const s of [-1, 1]) { const id = idK, x = .012 * s, q = fin.map(p => g.v(x, p[1], p[0], s, 0, 0, n === 2 ? B : A, id)); for (let i = 1; i + 1 < q.length; i++) s < 0 ? g.tri(q[0], q[i + 1], q[i]) : g.tri(q[0], q[i], q[i + 1]); }
  for (const s of [-1, 1]) { // sidepods
    const pod = [[.42, .455, .20, .20, 3.4, .56 * s], [.25, .45, .26, .225, 3.4, .585 * s], [-.25, .435, .285, .235, 3.2, .59 * s], [-.8, .40, .25, .20, 2.8, .53 * s], [-1.35, .33, .17, .145, 2.4, .40 * s], [-1.85, .28, .09, .09, 2.2, .26 * s]];
    g.loft(pod, 18, (t, a) => { if (a < 0) return [DARK, dk]; const up = Math.sin(a); if (n === 0) return up > .1 - t * .4 ? [A, idA] : [B, idB]; if (n === 1) return up > .55 || (t > .55 && up > 0) ? [B, idB] : [A, idA]; return up > .5 ? [A, idA] : t > .42 ? [B, idB] : [A, idA]; });
    g.box(.565 * s, .455, .425, .30, .27, .02, DARK, dk);
    // turning vanes
    for (let k = 0; k < 3; k++) g.box((.50 + k * .10) * s, .27, .78 - k * .10, .014, .30 - k * .04, .30, k ? CARBON : B, nid());
    // mirrors
    g.tube([.36 * s, .76, .52], [.60 * s, .83, .50], .012, .012, 6, CARBON, idK); g.loft([[.56, .845, .085, .045, 2.6, .66 * s], [.50, .845, .10, .055, 3, .66 * s], [.46, .845, .10, .055, 3, .66 * s]], 12, (t, a, j, i) => i === -1 && j === 2 ? [hex(0xcfe3f2), nid()] : [A, idA]);
    // suspension: wishbones, pushrod, track rod, driveshaft
    const hubF = .66 * s, fz = 1.86, rz = -1.56, id = nid();
    for (const [y0, y1] of [[.50, .47], [.30, .22]]) { g.tube([.20 * s, y0, fz + .34], [hubF, y1, fz], .020, .016, 6, CARBON, id, .5); g.tube([.24 * s, y0, fz - .42], [hubF, y1, fz], .020, .016, 6, CARBON, id, .5); g.tube([.14 * s, y0, rz + .45], [.64 * s, y1, rz], .022, .018, 6, CARBON, id, .5); g.tube([.10 * s, y0, rz - .30], [.64 * s, y1, rz], .022, .018, 6, CARBON, id, .5); }
    g.tube([.20 * s, .55, fz - .1], [hubF, .25, fz], .016, .016, 6, METAL, id); g.tube([.20 * s, .40, fz + .22], [hubF, .36, fz + .16], .012, .012, 6, METAL, id); g.tube([.12 * s, .56, rz + .1], [.64 * s, .24, rz], .016, .016, 6, METAL, id); g.tube([.08 * s, .34, rz], [.66 * s, .34, rz], .030, .030, 8, METAL, id);
    // front wing elements, rising outboard
    for (let k = 0; k < 4; k++) { const z = 2.86 - k * .135, y = .115 + k * .045, xi = k ? .20 : .0, c = k === 0 ? (n === 1 ? A : B) : k === 3 ? (n === 1 ? B : A) : CARBON, wid = nid(), up = k * .035; const X0 = xi * s, X1 = .94 * s, P = (x, zz, yy) => [x, yy, zz]; const y1 = y + up; const f = (a, b, c2, d) => s > 0 ? g.quad(a, b, c2, d, c, wid) : g.quad(b, a, d, c2, c, wid);
      f(P(X0, z, y), P(X1, z, y1), P(X1, z - .17, y1 + .065), P(X0, z - .17, y + .055)); f(P(X1, z, y1 - .02), P(X0, z, y - .02), P(X0, z - .17, y + .035), P(X1, z - .17, y1 + .045)); f(P(X0, z, y - .02), P(X1, z, y1 - .02), P(X1, z, y1), P(X0, z, y)); f(P(X1, z - .17, y1 + .045), P(X0, z - .17, y + .035), P(X0, z - .17, y + .055), P(X1, z - .17, y1 + .065)); }
    g.box(.955 * s, .20, 2.60, .022, .25, .62, n === 1 ? A : n === 0 ? B : B, nid()); g.box(.97 * s, .09, 2.58, .10, .015, .58, CARBON, idK);
    g.tube([.09 * s, .28, 2.72], [.11 * s, .13, 2.76], .02, .02, 6, CARBON, idK, 1);
    // rear wing endplates
    const ep = [[-1.98, .50], [-2.52, .50], [-2.58, .75], [-2.58, 1.08], [-2.02, 1.08], [-1.92, .85]], eid = nid(); for (const q of [-1, 1]) { const v = ep.map(p => g.v(.535 * s + .012 * q, p[1], p[0], q, 0, 0, n === 1 ? B : n === 0 ? A : B, eid)); for (let i = 1; i + 1 < v.length; i++) q < 0 ? g.tri(v[0], v[i + 1], v[i]) : g.tri(v[0], v[i], v[i + 1]); }
    // brake ducts, floor edge, exhaust wastegates
    g.box(.63 * s, .34, 1.86, .06, .34, .30, CARBON, idK); g.box(.60 * s, .34, -1.56, .06, .36, .32, CARBON, idK); g.tube([.075 * s, .50, -2.1], [.075 * s, .51, -2.32], .03, .03, 8, METAL, nid());
  }
  // floor and diffuser
  { const f = [[.95, .30], [.70, .62], [.35, .80], [-1.0, .80], [-1.25, .52], [-2.05, .50]]; const id = nid(); for (let i = 0; i + 1 < f.length; i++) { const [z0, w0] = f[i], [z1, w1] = f[i + 1], y0 = .085, y1 = .085; g.quad([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1], CARBON, id); g.quad([w0, y0 - .035, z0], [w0 * 1, y0, z0], [w1, y1, z1], [w1, y1 - .035, z1], CARBON, id); g.quad([-w1, y1 - .035, z1], [-w1, y1, z1], [-w0, y0, z0], [-w0, y0 - .035, z0], CARBON, id); g.quad([-w1, y1 - .035, z1], [w1, y1 - .035, z1], [w0, y0 - .035, z0], [-w0, y0 - .035, z0], DARK, id); }
    g.quad([-.5, .30, -2.38], [.5, .30, -2.38], [.5, .05, -1.85], [-.5, .05, -1.85], DARK, id); for (let k = -3; k <= 3; k++) g.box(k * .15, .17, -2.2, .012, .20, .34, CARBON, id); }
  // rear wing: two elements, beam wing, pylon
  const rw = (z, y, ch, dy, c) => { const id = nid(), w = .53; g.quad([-w, y, z], [w, y, z], [w, y + dy, z - ch], [-w, y + dy, z - ch], c, id); g.quad([w, y - .03, z], [-w, y - .03, z], [-w, y + dy - .015, z - ch], [w, y + dy - .015, z - ch], c, id); g.quad([-w, y - .03, z], [w, y - .03, z], [w, y, z], [-w, y, z], c, id); g.quad([w, y + dy - .015, z - ch], [-w, y + dy - .015, z - ch], [-w, y + dy, z - ch], [w, y + dy, z - ch], c, id); };
  rw(-2.0, .86, .32, .07, n === 1 ? A : B); rw(-2.30, .95, .24, .13, n === 1 ? A : A); rw(-2.12, .52, .22, .06, CARBON); for (const s of [-1, 1]) g.box(.10 * s, .66, -2.2, .02, .44, .16, CARBON, idK);
  // exhaust and rain light
  g.tube([0, .43, -2.05], [0, .445, -2.42], .075, .07, 12, METAL, nid(), 1, false); g.tube([0, .445, -2.421], [0, .445, -2.36], .058, .05, 12, DARK, nid()); g.box(0, .30, -2.44, .09, .14, .05, [1.95, .25, .2], nid());
  // halo
  const halo = []; for (let i = 0; i <= 20; i++) { const a = (i / 20 - .5) * Math.PI * 1.06; halo.push([Math.sin(a) * .335, 1.03 - .145 * Math.pow(Math.abs(Math.sin(a)), 3), -.18 + Math.cos(a) * .60]); } const hc = n === 1 ? A : n === 0 ? DARK : DARK, hid = nid(); g.path(halo, .021, 8, hc, hid); g.tube([0, 1.02, .42], [0, .77, .60], .011, .020, 8, hc, hid, 1); for (const s of [-1, 1]) g.tube([.335 * s, .885, -.18], [.33 * s, .82, -.42], .027, .03, 8, hc, hid);
  // onboard camera pod and aerials
  const pg = new GB(); pg.box(0, 1.125, -.52, .20, .05, .10, n === 1 ? hex(0xffd21a) : DARK, nid()); const pod = pg.mesh({}, {}, 2); body.add(pod); g.tube([0, 1.06, -.52], [0, 1.12, -.52], .018, .018, 6, CARBON, idK); g.tube([0, .70, 1.0], [0, .86, .97], .006, .004, 5, DARK, idK);
  const M = g.mesh({}, {}, 2); body.add(M);
  // driver
  const dg = new GB(), hv = nid(), hh = nid(), hs = nid(); dg.ball(0, .885, -.06, .145, .155, .175, 18, 12, (v, a) => { const f = Math.cos(a); if (v > .46 && v < .64 && f > .05) return [hex(0x2b2d3a), hv]; if (v > .72 && v < .80) return [L.hs, hs]; if (Math.abs(Math.sin(a)) < .22 && v > .64) return [L.hs, hs]; return [L.h, hh]; }); dg.loft([[.10, .70, .22, .09, 2.4], [-.1, .73, .27, .10, 2.4], [-.28, .72, .22, .09, 2.4]], 12, () => [L.a, idA]); const driver = dg.mesh({}, {}, 2); body.add(driver);
  // steering wheel, gloves and forearms (own frame so they can turn)
  const sg = new GB(), wid = nid(); sg.loft([[.018, 0, .135, .075, 3.4], [-.018, 0, .135, .075, 3.4]], 16, () => [CARBON, wid]); for (const s of [-1, 1]) { sg.tube([.135 * s, -.075, 0], [.142 * s, .07, 0], .022, .022, 8, DARK, nid()); sg.ball(.142 * s, .0, -.01, .038, .055, .045, 8, 6, [L.b === LIVERY[2].b ? L.a : L.b, nid()]); }
  sg.box(0, .022, -.022, .11, .062, .008, hex(0x9fd0a8), nid()); [[-.085, .035, 0xe2231b], [-.085, -.03, 0x2360d6], [.085, .035, 0xffd21a], [.085, -.03, 0x2c8a4b], [-.03, -.045, 0xfbfbf8], [.03, -.045, 0xe2231b]].forEach(b => sg.box(b[0], b[1], -.024, .02, .02, .012, hex(b[2]), nid()));
  const wheel = new THREE.Group(); wheel.add(sg.mesh({}, {})); wheel.position.set(0, .755, .40); wheel.rotation.x = .28; body.add(wheel);
  const ag = new GB(); for (const s of [-1, 1]) ag.tube([.24 * s, .60, .02], [.15 * s, .745, .36], .055, .038, 8, L.a, nid()); const arms = ag.mesh({}, {}); body.add(arms);
  // decals
  const d = new GB(), W = [1, 1, 1], at = Atlas.map, S0 = '' + n, topY = z => { for (let i = 0; i + 1 < nose.length; i++) if (z <= nose[i][0] && z >= nose[i + 1][0]) { const f = (nose[i][0] - z) / (nose[i][0] - nose[i + 1][0]); return lerp(nose[i][1] + nose[i][3], nose[i + 1][1] + nose[i + 1][3], f) + .008; } return .5; };
  d.quad([-.13, topY(1.42), 1.42], [.13, topY(1.42), 1.42], [.13, topY(1.72), 1.72], [-.13, topY(1.72), 1.72].slice(), W, .5, [at['n' + (n === 1 ? '1b' : n === 2 ? '2b' : '0')][2], at['n' + (n === 1 ? '1b' : n === 2 ? '2b' : '0')][1], at['n' + (n === 1 ? '1b' : n === 2 ? '2b' : '0')][0], at['n' + (n === 1 ? '1b' : n === 2 ? '2b' : '0')][3]].map((v, i, a) => a[i]));
  const w = at['w' + S0], wb = at['w' + S0 + 'b'], nm = at['n' + S0];
  for (const s of [-1, 1]) { const x = .553 * s, q = (y0, y1, za, zb, uv, X) => s > 0 ? d.quad([X, y0, za], [X, y0, zb], [X, y1, zb], [X, y1, za], W, .5, uv) : d.quad([X, y0, zb], [X, y0, za], [X, y1, za], [X, y1, zb], W, .5, uv); q(.80, 1.04, -2.12, -2.48, n === 1 ? at.n1 : n === 0 ? at.n0 : at.n2b, x); q(.33, .54, .12, -.78, n === 0 ? wb : n === 1 ? wb : wb, .892 * s * .985); }
  d.quad([.44, .965, -2.555], [-.44, .965, -2.555], [-.44, 1.085, -2.556], [.44, 1.085, -2.556], W, .5, n === 1 ? wb : n === 0 ? w : wb);
  body.add(d.mesh({ USE_MAP2: 1 }, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // wheels
  const mkWheel = (w, rear) => { const t = new GB(), R = CAR.wr + (rear ? .012 : 0), h = w / 2, prof = [[.20, h * .86], [.225, h * .97], [.27, h], [R - .035, h * .95], [R - .008, h * .80], [R, h * .55], [R, -h * .55], [R - .008, -h * .80], [R - .035, -h * .95], [.27, -h], [.225, -h * .97], [.20, -h * .86]], tid = nid(), sid = nid(), rid = nid(), seg = 28;
    for (let j = 0; j + 1 < prof.length; j++) for (let i = 0; i < seg; i++) { const side = j < 2 || j > prof.length - 4; const col = (j === 1 || j === prof.length - 3) && (i % 14) < 10 ? L.t : RUB, id = (j === 1 || j === prof.length - 3) && (i % 14) < 10 ? sid : tid; const q = []; for (const [b, a] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]]) { const [r, x] = prof[b], an = a / seg * TAU, p0 = prof[Math.max(0, b - 1)], p1 = prof[Math.min(prof.length - 1, b + 1)]; let nr = -(p1[1] - p0[1]), nx = p1[0] - p0[0]; const l = Math.hypot(nr, nx) || 1; nr /= l; nx /= l; q.push(t.v(x, Math.cos(an) * r, Math.sin(an) * r, nx, Math.cos(an) * nr, Math.sin(an) * nr, col, id)); } t.tri(q[0], q[1], q[2]); t.tri(q[0], q[2], q[3]); }
    for (const s of [-1, 1]) { const x = h * .62 * s, cs = nid(); t.tube([h * .3 * s, 0, 0], [x * .9, 0, 0], .205, .205, 24, DARK, cs); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, c = Math.cos(a), z = Math.sin(a); t.tube([x, c * .03, z * .03], [x * 1.1, c * .20, z * .20], .030, .020, 6, k ? METAL : L.b, rid); } t.tube([x * .8, 0, 0], [x * 1.35, 0, 0], .045, .035, 10, L.a, nid()); }
    return t.mesh({}, {}, 2); };
  const wh = [], piv = []; for (const [x, z, w0, r] of [[.80, 1.86, .33, 0], [-.80, 1.86, .33, 0], [.78, -1.56, .41, 1], [-.78, -1.56, .41, 1]]) { const p = new THREE.Group(), m = mkWheel(w0, r); p.add(m); p.position.set(x, CAR.wr + (r ? .012 : 0), z); root.add(p); piv.push(p); wh.push(m); }
  root.traverse(o => { o.matrixAutoUpdate = true; if (o.isMesh) o.frustumCulled = true; });
  Gfx.scene.add(root); return { root, body, driver, pod, wheel, arms, wh, piv };
}

// ----------------------------------------------------------------- terrain ---
function makeTerrain(T) {
  const C = []; for (let i = 0; i < T.N; i += 9) C.push(i);
  const q = {};
  T.height = (x, z, raw) => {
    let sw = 0, sh = 0, bd = 1e12, bi = 0; for (const i of C) { const dx = x - T.x[i], dz = z - T.z[i], d = dx * dx + dz * dz; const w = 1 / ((d + 60) * (d + 60)); sw += w; sh += w * T.y[i]; if (d < bd) { bd = d; bi = i; } }
    for (let j = -5; j <= 5; j++) { const i = (bi + j + T.N) % T.N, dx = x - T.x[i], dz = z - T.z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; q.b = i; } else if (j === -5) q.b = bi; } const i = q.b; bd = 1e12; let bj = i; for (let j = -5; j <= 5; j++) { const k = (i + j + T.N) % T.N, dx = x - T.x[k], dz = z - T.z[k], d = dx * dx + dz * dz; if (d < bd) { bd = d; bj = k; } }
    const d = Math.sqrt(bd), lat = (x - T.x[bj]) * T.tz[bj] - (z - T.z[bj]) * T.tx[bj], B = lat > 0 ? T.bl[bj] : T.br[bj];
    let h = lerp(T.y[bj], sh / sw, sstep(14, 60, d)); h += (fbm(x / 230 + 40, z / 230 + 9) - .46) * 40 * sstep(80, 330, d); h += (fbm(x / 900 + 3, z / 900 + 7, 3) - .30) * 230 * sstep(420, 1500, d);
    q.d = d; q.lat = lat; q.B = B; T._d = d; T._B = B; return raw ? h : h - 3.4 * (1 - sstep(B + 3.5, B + 12.5, d));
  };
}
function buildTerrain(T, layerOut) {
  const x0 = -900, x1 = 800, z0 = -900, z1 = 170, st = 8.5; const ax = (a, b) => { const o = []; for (let k = 30; k > 0; k--) o.push(a - st * k - Math.pow(k, 2.35) * .85); for (let v = a; v <= b; v += st) o.push(v); const e = o[o.length - 1]; for (let k = 1; k <= 30; k++) o.push(e + st * k + Math.pow(k, 2.35) * .85); return o; };
  const X = ax(x0, x1), Z = ax(z0, z1), nx = X.length, nz = Z.length, H = new Float32Array(nx * nz), D = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { H[j * nx + i] = T.height(X[i], Z[j]); D[j * nx + i] = T._d; }
  const CH = 6, out = []; for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) { // chunks, for culling
    const i0 = Math.floor((nx - 1) * ci / CH), i1 = Math.floor((nx - 1) * (ci + 1) / CH), j0 = Math.floor((nz - 1) * cj / CH), j1 = Math.floor((nz - 1) * (cj + 1) / CH), g = new GB(); g.u = null;
    const P = [], N = [], C = [], I = []; const w = i1 - i0 + 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * nx + i, il = Math.max(0, i - 1), ir = Math.min(nx - 1, i + 1), jl = Math.max(0, j - 1), jr = Math.min(nz - 1, j + 1); const gx = (H[j * nx + ir] - H[j * nx + il]) / (X[ir] - X[il]), gz = (H[jr * nx + i] - H[jl * nx + i]) / (Z[jr] - Z[jl]), l = Math.hypot(gx, 1, gz); P.push(X[i], H[k], Z[j]); N.push(-gx / l, 1 / l, -gz / l); const f = fbm(X[i] / 170 + 90, Z[j] / 170 + 33, 3), m = sstep(.50, .60, f), y = sstep(.42, .34, f); let c = [lerp(.58, .74, m), lerp(.76, .80, m), lerp(.38, .40, m)]; c = [lerp(c[0], .47, y), lerp(c[1], .68, y), lerp(c[2], .36, y)]; C.push(...c); }
    for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < w - 1; i++) { const q = j * w + i; I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); ge.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); ge.setAttribute('aId', new THREE.BufferAttribute(new Float32Array(P.length / 3).fill(.45), 1)); ge.setIndex(I); ge.computeBoundingSphere(); const m = new THREE.Mesh(ge, Gfx.mat({ TERRAIN: 1 })); m.layers.enable(1); m.renderOrder = 50; Gfx.scene.add(m); }
}
function buildRoad(T) {
  const N = T.N, SEG = 14, per = Math.ceil(N / SEG), mat = Gfx.mat({ ROAD: 1 }), o = {};
  for (let q = 0; q < SEG; q++) {
    const a = q * per, b = Math.min(N, a + per), P = [], NR = [], C = [], D = [], UV = [], RD = [], LN = [], I = []; let w = 0;
    for (let i = a; i <= b; i++) {
      const k = i % N, s = i === N ? T.L : i * T.ds; trackAt(T, k * T.ds, o); const R = 1 / Math.max(1e-5, Math.abs(o.k)); const cols = [];
      for (const sd of [1, -1]) { const B = sd > 0 ? T.bl[k] : T.br[k], cl = (sd > 0 ? T.clrL[k] : T.clrR[k]) * .5; const inner = (o.k > 0) === (sd > 0); let mx = Math.min(inner ? R * .90 : 1e9, Math.max(cl, B + 2)); const L = [HW, HW + KERB_W * .5, HW + KERB_W, lerp(HW + KERB_W, B + 1, .5), B + 1, B + 7, B + 14].map(v => Math.min(v, mx)); L.forEach((v, j) => cols.push([sd * v, j])); }
      const L = cols.slice(0, 7).reverse(), Rr = cols.slice(7), all = [...L, [HW * .5, -1], [0, -1], [-HW * .5, -1], ...Rr]; w = all.length;
      for (const [d, j] of all) { const x = o.x + o.nx * d, z = o.z + o.nz * d; let y = crossY(o, d); if (j === 1) y = o.y - o.bank * bankLat(d) + ((d > 0 ? o.kl : o.kr) ? .07 : 0); if (j >= 5) { const h = T.height(x, z, true) - (j === 6 ? .55 : -.05); y = j === 6 ? h : lerp(y, h, .5); }
        P.push(x, y, z); const nn = Math.hypot(1, o.bank, o.grade), bk = j < 3 ? o.bank : 0; let nx = -o.tx * o.grade + o.nx * bk, nz = -o.tz * o.grade + o.nz * bk; const l = Math.hypot(nx, 1, nz); NR.push(nx / l, 1 / l, nz / l); C.push(1, 1, 1); D.push(.1); UV.push(d, s); RD.push(o.kl, o.kr, o.gl, o.gr); LN.push(o.line); }
    }
    for (let i = 0; i < b - a; i++) for (let j = 0; j < w - 1; j++) { const p = i * w + j; I.push(p, p + 1, p + w, p + 1, p + w + 1, p + w); }
    const g = new THREE.BufferGeometry(), S = (n, v, c) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(v), c)); S('position', P, 3); S('normal', NR, 3); S('color', C, 3); S('aId', D, 1); S('uv', UV, 2); S('aRd', RD, 4); S('aLn', LN, 1); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.renderOrder = 40; Gfx.scene.add(m);
  }
}

// ----------------------------------------------------------------- scenery ---
const Env = { lod: [], spin: null, cabins: null, lamps: [], blocks: [] };
function buildScenery(T) {
  const R = RNG(1234), S = Gfx.scene, add = m => { S.add(m); return m; }, o = {}, N = T.N; const people = [], flags = [], tyres = [], trees = [[], [], []];
  const at = (s, d) => { trackAt(T, s, o); return { x: o.x + o.nx * d, z: o.z + o.nz * d, y: o.y, yaw: Math.atan2(o.tx, o.tz), o }; };
  const block = (x, z, r) => Env.blocks.push([x, z, r]);
  const RED = hex(0xe2382c), WHT = hex(0xfbf8ee), GRY = hex(0xc3c6cc), BLU = hex(0x4d83d6), YEL = hex(0xf9cc2e), GRN = hex(0x58a35c), WOOD = hex(0xc79a63);
  const shirt = [[.88, .22, .18], [.98, .80, .18], [.22, .45, .85], [.97, .97, .95], [.35, .65, .38], [.95, .55, .2], [.6, .35, .7], [.3, .32, .38], [.95, .6, .7], [.45, .75, .85]];
  const person = (x, y, z, yaw, sc = 1) => people.push([x, y, z, yaw, sc, shirt[Math.floor(R() * shirt.length)]]);
  const flag = (x, y, z, h, c, yaw = 0) => flags.push([x, y, z, h, c, yaw]);

  // --- barriers with advertising, in culling segments
  const SEG = 14; for (let q = 0; q < SEG; q++) {
    const g = new GB(), a = Math.floor(q * N / SEG / 4) * 4, b = Math.floor((q + 1) * N / SEG / 4) * 4, ad = new GB();
    for (const sd of [1, -1]) for (let i = a; i < b; i += 4) {
      const p = [], hgt = 1.02; for (const k of [i, i + 4]) { const m = k % N; trackAt(T, m * T.ds, o); const B = sd > 0 ? T.bl[m] : T.br[m]; const mk = r => [o.x + o.nx * sd * r, crossY(o, sd * Math.min(r, 99)), o.z + o.nz * sd * r]; p.push(mk(B + .05), mk(B + .40)); }
      const tight = Math.abs(T.k[i % N]) > .0055, blk = (i / 4) & 1, col = tight ? (blk ? RED : WHT) : GRY, id = tight ? nid() : .7; const [A, A2, C, C2] = p, up = (v, h) => [v[0], v[1] + h, v[2]], dn = v => [v[0], v[1] - .5, v[2]];
      const F = (a, b, c, d) => sd > 0 ? g.quad(a, b, c, d, col, id) : g.quad(b, a, d, c, col, id); F(dn(A), dn(C), up(C, hgt), up(A, hgt)); F(up(A, hgt), up(C, hgt), up(C2, hgt), up(A2, hgt)); F(dn(C2), dn(A2), up(A2, hgt), up(C2, hgt));
      if (!tight && (i / 4) % 3 === 0) { const u = Atlas.map['ad' + (Math.floor(i / 12) * 3 + (sd > 0 ? 1 : 0)) % 8]; const e = v => [v[0] - o.nx * sd * .03, v[1], v[2] - o.nz * sd * .03]; const a0 = e(A), c0 = e(C); const uv = sd > 0 ? u : u; sd > 0 ? ad.quad([a0[0], a0[1] + .10, a0[2]], [c0[0], c0[1] + .10, c0[2]], [c0[0], c0[1] + .96, c0[2]], [a0[0], a0[1] + .96, a0[2]], [1, 1, 1], .6, uv) : ad.quad([c0[0], c0[1] + .10, c0[2]], [a0[0], a0[1] + .10, a0[2]], [a0[0], a0[1] + .96, a0[2]], [c0[0], c0[1] + .96, c0[2]], [1, 1, 1], .6, uv); }
      if (tight && (sd > 0) !== (T.k[i % N] > 0)) for (let u = 0; u < 1; u += .25) { const m = Math.min(N - 1, Math.round(i + u * 4)) % N; trackAt(T, m * T.ds, o); const B = (sd > 0 ? T.bl[m] : T.br[m]) - .42; tyres.push([o.x + o.nx * sd * B, crossY(o, sd * B), o.z + o.nz * sd * B, blk ? RED : WHT]); }
      // catch-fence posts
      if (i % 8 === 0) { const h = 3.1; g.box(A2[0], A2[1] + h / 2, A2[2], .09, h, .09, hex(0x8d929c), .72, { nob: 1 }); }
    }
    add(g.mesh({}, { side: THREE.DoubleSide }, 1)); add(ad.mesh({ USE_MAP2: 1 }, { side: THREE.DoubleSide }));
  }

  // --- grandstands
  const stand = (s, side, len, rows, colr, roof = true) => {
    const B = side > 0 ? T.bl[Math.round(s / T.ds) % N] : T.br[Math.round(s / T.ds) % N], p = at(s, side * (B + 5)), g = new GB(), yaw = Math.atan2(-o.nx * side, -o.nz * side), y0 = p.y + .4; g.frame(p.x, y0, p.z, yaw); // local +z faces the track
    const dp = .95, rise = .55, id = nid(), fc = nid(); g.box(0, -.1, .3, len, 1.9, .25, colr, fc);
    for (let r = 0; r < rows; r++) { const y = .3 + r * rise, z = -r * dp; g.box(0, (y - 8) / 2, z - dp / 2, len, y + 8, dp, r & 1 ? hex(0xd9d6cc) : hex(0xcfd3da), r & 1 ? id : fc, { nob: 1 }); }
    const c = Math.cos(yaw), sn = Math.sin(yaw); for (let r = 0; r < rows; r++) for (let x = -len / 2 + .6; x < len / 2 - .4; x += .78) if (R() < .84) { const lx = x + (R() - .5) * .2, lz = -r * dp - .5; person(p.x + c * lx + sn * lz, y0 + .3 + r * rise, p.z - sn * lx + c * lz, yaw + (R() - .5) * .5, .92 + R() * .2); }
    const topY = .3 + rows * rise, back = -rows * dp; for (const e of [-1, 1]) g.box(e * (len / 2 + .12), topY / 2 - 3.6, back / 2, .24, topY + 8.4, -back + .3, GRY, nid()); g.box(0, topY / 2 - 2.4, back - .15, len, topY + 6.8, .3, colr, nid());
    if (roof) { const n = Math.max(2, Math.round(len / 12)); for (let i = 0; i <= n; i++) { const x = -len / 2 + len * i / n; g.tube([x, topY - 1, back], [x, topY + 4.6, back], .16, .14, 6, hex(0x7d828e), nid()); g.tube([x, topY + 1.4, back], [x, topY + 4.4, back * .35], .09, .09, 6, hex(0x7d828e), nid()); } const ry = topY + 4.6, Q = nid(); for (let i = 0; i < Math.round(len / 4); i++) { const w = len / Math.round(len / 4), x = -len / 2 + w * (i + .5); g.box(x, ry + .1, back * .46, w, .22, -back * 1.12, i & 1 ? WHT : colr, Q + (i & 1) * .02); } for (let x = -len / 2; x <= len / 2; x += 10) { const X = p.x + c * x + sn * (back * -.08), Z = p.z - sn * x + c * (back * -.08); flag(X, y0 + ry + .2, Z, 2.6, [colr, YEL, WHT, BLU][Math.floor(R() * 4)], .5); } }
    add(g.mesh({}, {}, 1)); for (let x = -len / 2; x <= len / 2; x += 10) block(p.x + c * x + sn * back / 2, p.z - sn * x + c * back / 2, 13);
  };
  stand(60, -1, 90, 13, RED); stand(165, -1, 76, 11, BLU); stand(3785, -1, 70, 12, YEL); stand(3690, -1, 60, 9, GRN);
  stand(520, -1, 52, 10, BLU); stand(1255, -1, 48, 9, RED); stand(1910, -1, 60, 11, YEL); stand(2495, 1, 1, 1, RED, false); stand(2490, -1, 46, 9, RED); stand(3150, -1, 50, 9, BLU); stand(1400, 1, 40, 8, GRN); stand(2700, 1, 36, 8, YEL);

  // --- pit complex on the inside of the main straight
  { const g = new GB(), p = at(15, 0), yaw = p.yaw; g.frame(p.x, p.y, p.z, yaw); const B = T.bl[Math.round(15 / T.ds)], L = 250, tm = [RED, BLU, YEL, GRN, hex(0xe88a34), hex(0x8b62b8)]; // local: +z along the track, +x to the left
    g.box(B + 22, -1.96, 0, 43, 4.1, L, hex(0xb2b4bb), .10); g.box(B + 6.2, .10, 0, .22, .03, L - 4, WHT, nid()); g.box(B + 12.5, .10, 0, .22, .03, L - 4, YEL, nid());
    const bx = B + 24, bl = 190; g.box(bx, 3.0, -8, 15, 6, bl, WHT, nid()); g.box(bx - .3, 5.0, -8, 15.8, .5, bl + 1, RED, nid()); g.box(bx + .8, 8.0, -8, 12, 4.2, bl - 6, hex(0xe9e6dc), nid()); g.box(bx, 10.4, -8, 15.4, .5, bl, hex(0x5b6170), nid());
    for (let i = 0; i < 19; i++) { const z = -8 - bl / 2 + (i + .5) * 10; g.box(bx - 7.54, 2.1, z, .12, 3.9, 8.2, hex(0x4a4c56), nid()); g.box(bx - 7.62, 4.35, z, .14, .9, 8.4, tm[i % 6], nid()); g.box(bx - 5.25, 8.2, z, .12, 2.2, 8.6, hex(0x9cc4e0), nid()); if (i % 2) { g.box(bx - 9.5, .8, z + 2.8, .9, 1.2, 1.4, tm[i % 6], nid()); for (let k = 0; k < 3; k++) { const lx = bx - 9 - R() * 3, lz = z - 3 + R() * 5; person(p.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, p.y + .09, p.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, yaw - Math.PI / 2, 1.02); } } g.tube([bx - 7.4, 10.6, z + 5], [bx - 7.4, 11.6, z + 5], .05, .05, 5, METAL, .33); }
    g.box(bx - 7.4, 11.55, -8, .08, .08, bl, METAL, .33); for (let i = 0; i < 70; i++) { const lx = bx - 6.6 + R() * 3, lz = -8 + (R() - .5) * (bl - 8); person(p.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, p.y + 10.6, p.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, yaw - Math.PI / 2); }
    for (let i = 0; i < 12; i++) { const lx = bx + 6, lz = -8 - bl / 2 + 8 + i * 16; flag(p.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, p.y + 10.6, p.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, 5, tm[i % 6], .4); }
    // race control tower
    const tz = 100; g.box(bx + 1, 9, tz, 11, 18, 11, WHT, nid()); g.box(bx + 1, 19.4, tz, 14, 3.4, 14, hex(0x9cc4e0), nid()); g.box(bx + 1, 21.5, tz, 15.5, .8, 15.5, RED, nid()); g.tube([bx + 1, 21.5, tz], [bx + 1, 30, tz], .15, .05, 6, METAL, nid());
    // pit-wall gantries
    for (let i = 0; i < 6; i++) { const z = -70 + i * 26; g.box(B + 2.4, 1.2, z, 1.4, 2.2, 5, tm[i], nid()); g.box(B + 2.4, 3.1, z, 3, .16, 6, WHT, nid()); g.tube([B + 2.4, 2, z - 2.2], [B + 2.4, 3.1, z - 2.2], .05, .05, 5, METAL, .33); g.tube([B + 2.4, 2, z + 2.2], [B + 2.4, 3.1, z + 2.2], .05, .05, 5, METAL, .33); }
    add(g.mesh({}, {}, 1)); const d = new GB(); d.frame(p.x, p.y, p.z, yaw); const sgn = (u, x, y0, y1, z0, z1) => d.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [1, 1, 1], .6, u); sgn([Atlas.map.pit[0], Atlas.map.pit[1], Atlas.map.pit[2], Atlas.map.pit[3]], bx - 8.3, 5.5, 7.6, -20, -4); sgn(Atlas.map.pit, bx - 8.3, 5.5, 7.6, 40, 56); sgn(Atlas.map.tower, bx - 4.6, 8.5, 16.5, tz - 4, tz + 4); add(d.mesh({ USE_MAP2: 1 }, { side: THREE.DoubleSide })); for (let z = -130; z <= 130; z += 16) for (const x of [B + 12, B + 26, B + 40]) block(p.x + Math.cos(yaw) * x + Math.sin(yaw) * z, p.z - Math.sin(yaw) * x + Math.cos(yaw) * z, 14); }

  // --- bridges and the start gantry
  const bridge = (s, tex, col, foot, hgt = 6.6) => { const i = Math.round(s / T.ds) % N; trackAt(T, s, o); const wl = T.bl[i] + 2.6, wr = T.br[i] + 2.6, g = new GB(), d = new GB(), yaw = Math.atan2(o.tx, o.tz); g.frame(o.x, o.y, o.z, yaw); d.frame(o.x, o.y, o.z, yaw); const dep = foot ? 3.2 : 1.3, W = wl + wr, cx = (wl - wr) / 2, id = nid();
    for (const [x] of [[wl], [-wr]]) { for (const z of [-dep / 2 + .3, dep / 2 - .3]) g.box(x, hgt / 2 - 2, z, .55, hgt + 4, .55, hex(0x8b909b), id); for (let k = 0; k < 3; k++) { g.tube([x, k * 2.1, -dep / 2 + .3], [x, k * 2.1 + 2.1, dep / 2 - .3], .07, .07, 5, METAL, id); } }
    g.box(cx, hgt + .3, 0, W + .8, .6, dep, col, nid()); if (foot) { for (const z of [-dep / 2, dep / 2]) { g.box(cx, hgt + 1.15, z, W + .8, 1.1, .1, WHT, nid()); } g.box(cx, hgt + 3.6, 0, W + 1.6, .25, dep + .8, col, nid()); for (let x = -wr; x <= wl; x += 4.4) for (const z of [-dep / 2, dep / 2]) g.tube([x, hgt + .6, z], [x, hgt + 3.6, z], .06, .06, 5, METAL, .33); for (let k = 0; k < 16; k++) { const lx = cx + (R() - .5) * (W - 2), lz = (R() - .5) * 1.8; person(o.x + Math.cos(yaw) * lx + Math.sin(yaw) * lz, o.y + hgt + .6, o.z - Math.sin(yaw) * lx + Math.cos(yaw) * lz, yaw + (R() < .5 ? 0 : Math.PI)); }
      for (const e of [1, -1]) { const x = e > 0 ? wl + .3 : -wr - .3; for (let k = 0; k < 11; k++) g.box(x + e * (.35 + k * .55), hgt * (1 - (k + 1) / 11) / 2 - .6, 0, .55, hgt * (1 - (k + 1) / 11) + 2.4, 2.2, k & 1 ? GRY : hex(0xd8dade), id, {}); } }
    const by = foot ? hgt - .75 : hgt - 1.05, bh = foot ? 1.9 : 2.0, u = Atlas.map[tex], bw = Math.min(W * .94, bh * (tex === 'gantry' ? 12.5 : tex === 'bridge' ? 10 : 8.2)); if (!foot) g.box(cx, by + bh / 2 - .1, 0, W * .97, bh + .25, .8, CARBON, nid()); const zf = foot ? dep / 2 + .09 : .45;
    d.quad([cx + bw / 2, by, -zf], [cx - bw / 2, by, -zf], [cx - bw / 2, by + bh, -zf], [cx + bw / 2, by + bh, -zf], [1, 1, 1], .6, u); d.quad([cx - bw / 2, by, zf], [cx + bw / 2, by, zf], [cx + bw / 2, by + bh, zf], [cx - bw / 2, by + bh, zf], [1, 1, 1], .6, u);
    for (const x of [wl, -wr]) { const X = o.x + Math.cos(yaw) * x, Z = o.z - Math.sin(yaw) * x; flag(X, o.y + hgt + (foot ? 3.7 : 1.2), Z, 3.4, [RED, YEL, BLU][Math.floor(R() * 3)], 0); block(X, Z, 6); } add(g.mesh({}, {}, 1)); add(d.mesh({ USE_MAP2: 1 }, { side: THREE.DoubleSide })); return { yaw, cx, hgt, x: o.x, y: o.y, z: o.z }; };
  const ga = bridge(17, 'gantry', DARK, false, 7.4); bridge(330, 'bridge', YEL, true); bridge(800, 'ad3', BLU, true); bridge(1640, 'bridge2', RED, true); bridge(2290, 'ad5', GRN, true); bridge(2930, 'bridge', YEL, true); bridge(3520, 'ad1', RED, true);
  { // five red starting lights under the gantry
    const g = new GB(); g.frame(ga.x, ga.y, ga.z, ga.yaw); g.box(0, 5.55, -.3, 6.6, 1.15, .4, DARK, nid()); add(g.mesh({}, {}, 1)); for (let i = 0; i < 5; i++) { const b = new GB(); b.ball(0, 0, 0, .40, .40, .16, 14, 8, [[1, 1, 1], nid()]); const m = new THREE.Mesh(b.geo(), Gfx.mat({ LAMP: i })); const lx = (2 - i) * 1.22, lz = -.56; m.position.set(ga.x + Math.cos(ga.yaw) * lx + Math.sin(ga.yaw) * lz, ga.y + 5.55, ga.z - Math.sin(ga.yaw) * lx + Math.cos(ga.yaw) * lz); m.rotation.y = ga.yaw; add(m); Env.lamps.push(m); } }

  // --- braking boards, marshal posts
  { const g = new GB(), d = new GB(); for (const [s, sd] of [[470, -1], [955, -1], [1185, -1], [2425, 1], [2665, 1], [3060, -1], [1760, -1]]) [150, 100, 50].forEach(n => { const q = at(s - n, 0), i = o.i, x = (sd > 0 ? T.bl[i] : -T.br[i]) + sd * .9; g.frame(q.x, crossY(o, x), q.z, q.yaw); d.frame(q.x, crossY(o, x), q.z, q.yaw); g.box(x, 1.4, 0, .1, 3, .1, METAL, nid()); d.quad([x + .75, 1.6, -.08], [x - .75, 1.6, -.08], [x - .75, 3.1, -.08], [x + .75, 3.1, -.08], [1, 1, 1], .6, Atlas.map['b' + n]); });
    for (let s = 240; s < T.L; s += 330) { const sd = R() < .5 ? 1 : -1, q = at(s, 0), i = o.i, x = (sd > 0 ? T.bl[i] : -T.br[i]) + sd * 3; g.frame(q.x, q.y, q.z, q.yaw); g.box(x, .4, 0, 2.4, 3.8, 2.4, hex(0xf0913a), nid()); g.box(x, 2.9, 0, 3, .2, 3, WHT, nid()); const X = q.x + Math.cos(q.yaw) * x, Z = q.z - Math.sin(q.yaw) * x; person(X - o.nx * sd * 1.7, q.y + .2, Z - o.nz * sd * 1.7, q.yaw + (sd > 0 ? -1.57 : 1.57)); flag(X, q.y + 3, Z, 2.6, YEL, 0); block(X, Z, 6); }
    add(g.mesh({}, {}, 1)); add(d.mesh({ USE_MAP2: 1 }, { side: THREE.DoubleSide })); }

  // --- giant Ferris wheel
  { const X = 60, Z = -255, r = 34, y = T.height(X, Z), H = y + r + 7, g = new GB(), cols = [RED, YEL, BLU, GRN, hex(0xe88a34), hex(0x8b62b8)]; block(X, Z, 42); g.frame(X, 0, Z, .55); for (const e of [-1, 1]) for (const f of [-1, 1]) g.tube([f * 17, y - 3, e * 6.5], [0, H, e * 2.8], .75, .5, 8, WHT, nid()); g.tube([0, H, -4], [0, H, 4], 1.5, 1.5, 12, RED, nid()); g.box(0, y + .6, 0, 40, 2.6, 18, hex(0xd9d6cc), nid()); g.box(-8, y + 3.4, 8, 7, 4, 4, YEL, nid()); g.box(9, y + 3.4, 8, 6, 4, 4, RED, nid()); add(g.mesh({}, {}, 1));
    const w = new GB(), n = 36, iR = nid(); for (const e of [-1.9, 1.9]) for (const [q, th] of [[r, .34], [r * .72, .20], [r * .2, .3]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU; w.tube([Math.cos(a) * q, Math.sin(a) * q, e], [Math.cos(b) * q, Math.sin(b) * q, e], th, th, 5, q === r ? RED : WHT, iR + (q === r ? .02 : 0), 1, false); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, c = Math.cos(a), s = Math.sin(a); for (const e of [-1.9, 1.9]) w.tube([c * 1.2, s * 1.2, e * .8], [c * r, s * r, e], .13, .13, 4, WHT, iR, 1, false); w.tube([c * r, s * r, -2.2], [c * r, s * r, 2.2], .18, .18, 5, METAL, iR + .04); }
    const wm = new THREE.Group(); wm.position.set(X, H, Z); wm.rotation.y = .55; const rot = new THREE.Group(); wm.add(rot); rot.add(w.mesh({}, {}, 0)); Env.spin = rot; add(wm); const cb = new GB(); cb.box(0, -2.0, 0, 2.9, 1.5, 2.6, [-1, 1, 1], nid()); cb.box(0, -.75, 0, 2.6, 1.1, 2.3, hex(0xbfdcee), nid()); cb.box(0, 0, 0, 3.2, .4, 2.9, [-1, 1, 1], nid()); const im = new THREE.InstancedMesh(cb.geo(), Gfx.mat({}), 18); for (let i = 0; i < 18; i++) im.setColorAt(i, new THREE.Color(...cols[i % 6])); im.frustumCulled = false; wm.add(im); Env.cabins = im; Env.wr = r; }

  // --- fairground, tents, houses, parked cars, hay, balloons
  { const g = new GB(); const tent = (x, z, s, c) => { const y = T.height(x, z) - .4; block(x, z, s + 3); g.frame(x, y, z, R() * 3); const n = 8, id = nid(), i2 = nid(); for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, col = i & 1 ? WHT : c, ii = i & 1 ? id : i2; const P = (t, r, h) => [Math.sin(t) * r, h, Math.cos(t) * r]; g.quad(P(a, s, 0), P(b, s, 0), P(b, s, s * .55), P(a, s, s * .55), col, ii); g.quad(P(a, s * 1.12, s * .52), P(b, s * 1.12, s * .52), P(b, .02, s * 1.35), P(a, .02, s * 1.35), col, ii); } const m = g.m; flag(x, y + s * 1.3, z, 2.5, c, 0); };
    tent(118, -215, 9, RED); tent(140, -240, 7, BLU); tent(5, -215, 8, YEL); tent(-20, -245, 6.5, GRN); tent(100, -300, 8, YEL); tent(-240, -640, 8, RED); tent(-215, -665, 7, BLU); tent(620, -250, 7, YEL); tent(300, -620, 7, RED);
    const house = (x, z, w, d, h, c, rc) => { const y = T.height(x, z), yaw = R() * 3; block(x, z, w); g.frame(x, y, z, yaw); g.box(0, h / 2 - 1.5, 0, w, h + 3, d, c, nid()); const id = nid(), e = .7, t = h + w * .42; g.quad([-w / 2 - e, h - .3, d / 2 + e], [0, t, d / 2 + e], [0, t, -d / 2 - e], [-w / 2 - e, h - .3, -d / 2 - e], rc, id); g.quad([w / 2 + e, h - .3, -d / 2 - e], [0, t, -d / 2 - e], [0, t, d / 2 + e], [w / 2 + e, h - .3, d / 2 + e], rc, id); for (const s of [-1, 1]) { const a = g.v(-w / 2, h, s * d / 2, 0, 0, s, c, id + .01), b = g.v(w / 2, h, s * d / 2, 0, 0, s, c, id + .01), k = g.v(0, t - .3, s * d / 2, 0, 0, s, c, id + .01); s > 0 ? g.tri(a, b, k) : g.tri(b, a, k); for (const q of [-.28, .28]) g.box(q * w, h * .55, s * (d / 2 + .03), 1.3, 1.5, .1, hex(0x6f86a6), nid()); } g.box(0, 1, d / 2 + .04, 1.4, 2.4, .1, WOOD, nid()); g.box(w * .25, t - .5, 0, 1, 2.6, 1, hex(0xb5674c), nid()); };
    for (const [x, z] of [[-420, -140], [-395, -165], [-445, -175], [-410, -205], [420, -500 + 60], [250, -260], [275, -235], [-560, -560], [-590, -530], [700, -420], [-300, -80], [-270, -100], [460, -760], [-820, -140]]) { T.height(x, z); if (T._d > 60) house(x, z, 9 + R() * 4, 10 + R() * 5, 4.5 + R() * 3, [WHT, hex(0xf1dfb8), hex(0xe8cfc0), hex(0xd8e2e6)][Math.floor(R() * 4)], [hex(0xc9553f), hex(0xa8473c), hex(0x7c6a5c)][Math.floor(R() * 3)]); }
    // car park
    for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { if (R() < .15) continue; const x = 180 + i * 3.4, z = -95 - r * 7.5, y = T.height(x, z); g.frame(x, y, z, (R() - .5) * .08); const c = shirt[Math.floor(R() * 10)]; g.box(0, .65, 0, 1.8, .8, 4.2, c, nid()); g.box(0, 1.25, -.2, 1.55, .6, 2.1, hex(0x9db8cc), nid()); } for (let x = 180; x < 240; x += 12) for (let z = -130; z < -85; z += 12) block(x, z, 9);
    for (let i = 0; i < 40; i++) { const x = -330 + (i % 8) * 9 + R() * 5, z = -250 - Math.floor(i / 8) * 11, y = T.height(x, z); if (T._d < 40) continue; g.frame(x, y + .6, z, R() * 3); g.tube([-.9, 0, 0], [.9, 0, 0], .85, .85, 10, hex(0xe9c867), nid()); }
    add(g.mesh({}, { side: THREE.DoubleSide }, 1));
    Env.balloons = []; [[-160, 150, -420, RED, WHT], [330, 120, -330, YEL, BLU], [-520, 170, -520, BLU, YEL], [140, 185, -800, GRN, WHT]].forEach(([x, y, z, a, c]) => { const b = new GB(), i1 = nid(), i2 = nid(); b.ball(0, 12, 0, 10, 12, 10, 16, 14, (v, t) => Math.floor(t / TAU * 8) & 1 ? [a, i1] : [c, i2]); b.loft([[0, 0, 0, 0, 2]], 3, () => [a, i1], false); for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.tube([q * 1.1, -5, w * 1.1], [q * 3.2, 2.2, w * 3.2], .07, .07, 4, DARK, .3); b.box(0, -6, 0, 2.6, 2.2, 2.6, WOOD, nid()); const m = b.mesh({}, {}); m.position.set(x, y, z); m.userData.y = y; add(m); Env.balloons.push(m); }); }

  // --- trees
  const far = (x, z, r) => { for (const b of Env.blocks) { const dx = x - b[0], dz = z - b[1]; if (dx * dx + dz * dz < (b[2] + r) * (b[2] + r)) return false; } return true; };
  const tr = RNG(8); for (let i = 0, c = 0; i < 16000 && c < 1500; i++) { const wide = c > 1000, x = wide ? lerp(-1500, 1450, tr()) : lerp(-880, 780, tr()), z = wide ? lerp(-1500, 700, tr()) : lerp(-880, 150, tr()); const f = fbm(x / 120 + 7, z / 120 + 70, 3); if (f < .50 && tr() > .05) continue; const h = T.height(x, z); if (T._d < T._B + 8 || !far(x, z, 4)) continue; const kd = f > .60 ? 1 : tr() < .72 ? 0 : tr() < .5 ? 2 : 1; trees[kd].push([x, h - .4, z, (.75 + tr() * .65) * (wide ? 1.35 : 1), tr() * TAU, tr()]); c++; }
  const lump = (g, x, y, z, r, seed, c, id, n = 9, m = 6) => { for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = []; for (const [b, a] of [[j, i], [j + 1, i], [j + 1, i + 1], [j, i + 1]]) { const e = -Math.PI / 2 + b / m * Math.PI, t = (a % n) / n * TAU, dx = Math.cos(e) * Math.sin(t), dy = Math.sin(e), dz = Math.cos(e) * Math.cos(t), k = r * (.84 + .34 * vnoise(dx * 2.1 + seed, dy * 2.1 + dz * 1.7 + seed)); q.push(g.v(x + dx * k, y + dy * k * .9, z + dz * k, dx, dy, dz, c, id)); } g.tri(q[0], q[2], q[1]); g.tri(q[0], q[3], q[2]); } };
  const TR = [new GB(), new GB(), new GB()], bark = [.62, .44, .30]; { const g = TR[0]; g.tube([0, -1, 0], [0, 3.2, 0], .34, .22, 6, bark, .1); lump(g, 0, 5.4, 0, 2.7, 1, [.50, .72, .34], .2); lump(g, 1.6, 4.4, .5, 1.8, 5, [.46, .68, .32], .24); lump(g, -1.4, 4.6, -.7, 1.9, 9, [.54, .75, .36], .28); }
  { const g = TR[1]; g.tube([0, -1, 0], [0, 2, 0], .28, .2, 6, bark, .1); for (let k = 0; k < 4; k++) { const y = 1.5 + k * 1.9, r = 2.5 - k * .52; g.tube([0, y, 0], [0, y + 3.0, 0], r, .05, 9, [.32 + k * .03, .56 + k * .03, .36], .2 + k * .04); } } { const g = TR[2]; g.tube([0, -1, 0], [0, 2, 0], .25, .2, 6, bark, .1); lump(g, 0, 4, 0, 1.5, 3, [.62, .74, .30], .2); lump(g, 0, 6.2, 0, 1.35, 7, [.66, .77, .33], .2); lump(g, 0, 8.2, 0, 1.0, 4, [.68, .78, .34], .2); }
  // distant versions with far fewer triangles
  const TL = [new GB(), new GB(), new GB()]; TL[0].tube([0, -1, 0], [0, 3.2, 0], .34, .22, 4, bark, .1, 1, false); lump(TL[0], 0, 5.4, 0, 2.7, 1, [.50, .72, .34], .2, 6, 4); lump(TL[0], 1.6, 4.4, .5, 1.8, 5, [.46, .68, .32], .24, 5, 3); lump(TL[0], -1.4, 4.6, -.7, 1.9, 9, [.54, .75, .36], .28, 5, 3);
  TL[1].tube([0, -1, 0], [0, 2, 0], .28, .2, 4, bark, .1, 1, false); for (let k = 0; k < 4; k++) { const y = 1.5 + k * 1.9; TL[1].tube([0, y, 0], [0, y + 3.0, 0], 2.5 - k * .52, .05, 6, [.32 + k * .03, .56 + k * .03, .36], .2 + k * .04, 1, false); }
  TL[2].tube([0, -1, 0], [0, 2, 0], .25, .2, 4, bark, .1, 1, false); lump(TL[2], 0, 4, 0, 1.5, 3, [.62, .74, .30], .2, 6, 4); lump(TL[2], 0, 6.2, 0, 1.35, 7, [.66, .77, .33], .2, 6, 4); lump(TL[2], 0, 8.2, 0, 1.0, 4, [.68, .78, .34], .2, 5, 3);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new V3(), S3 = new V3(), Cc = new THREE.Color();
  const instanced = (geo, mat, list, cell, set, layer, low, dist) => { const cells = {}; list.forEach(t => { const k = Math.floor(t[0] / cell) + ',' + Math.floor(t[2] / cell); (cells[k] = cells[k] || []).push(t); }); for (const k in cells) { const L = cells[k], im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((t, i) => set(im, t, i)); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.boundingSphere.radius += 3; if (layer) im.layers.enable(layer); add(im); if (low) { const lo = new THREE.InstancedMesh(low, mat, L.length); lo.instanceMatrix = im.instanceMatrix; lo.instanceColor = im.instanceColor; lo.boundingSphere = im.boundingSphere; lo.visible = false; add(lo); Env.lod.push({ im, lo, d: dist + im.boundingSphere.radius }); } } };
  const tints = [[1, 1, 1], [1.05, 1, .85], [.88, .98, .9], [1.12, 1.02, .8], [1.25, .95, .62]]; trees.forEach((L, k) => instanced(TR[k].geo(), Gfx.mat({ FOLIAGE: 1, TINT: 1 }), L, 330, (im, t, i) => { M4.compose(P3.set(t[0], t[1], t[2]), Q.setFromEuler(E.set(0, t[4], 0)), S3.set(t[3], t[3] * (.9 + t[5] * .3), t[3])); im.setMatrixAt(i, M4); const c = tints[Math.floor(t[5] * (k === 1 ? 3 : 4.35))]; im.setColorAt(i, Cc.setRGB(...c)); }, 1, TL[k].geo(), 130));
  // --- spectators
  { const g = new GB(), sk = hex(0xf0c49c), T1 = [-1, 1, 1]; g.tube([0, 0, 0], [0, .72, 0], .15, .17, 5, hex(0x5a6684), .1, .7, false); g.tube([0, .62, 0], [0, 1.28, 0], .17, .23, 6, T1, .3, .65); g.ball(0, 1.50, 0, .135, .165, .14, 6, 5, (v, a) => v > .62 || Math.cos(a) < -.2 ? [hex(0x6b4a34), .55] : [sk, .5]); for (const s of [-1, 1]) g.tube([.23 * s, 1.2, 0], [.36 * s, 1.72, .06], .055, .045, 4, sk, .5, 1, false); const lg = new GB(); lg.tube([0, 0, 0], [0, .72, 0], .15, .17, 3, hex(0x5a6684), .1, .7, false); lg.tube([0, .62, 0], [0, 1.28, 0], .17, .23, 4, T1, .3, .65, false); lg.ball(0, 1.50, 0, .135, .165, .14, 4, 2, [sk, .5]); for (const s of [-1, 1]) lg.quad([.20 * s, 1.2, 0], [.27 * s, 1.2, 0], [.40 * s, 1.72, .06], [.32 * s, 1.72, .06], sk, .5);
    instanced(g.geo(), Gfx.mat({ CROWD: 1 }, { side: THREE.DoubleSide }), people, 60, (im, t, i) => { M4.compose(P3.set(t[0], t[1], t[2]), Q.setFromEuler(E.set(0, t[3], 0)), S3.setScalar(t[4])); im.setMatrixAt(i, M4); im.setColorAt(i, Cc.setRGB(...t[5])); }, 0, lg.geo(), 38); Env.people = people.length; }
  // --- tyre walls
  { const g = new GB(); for (let k = 0; k < 4; k++) g.tube([0, k * .27, 0], [0, k * .27 + .25, 0], .36, .36, 9, [-1, 1, 1], .1 + k * .03); g.tube([0, 1.0, 0], [0, 1.09, 0], .2, .2, 8, DARK, .4); instanced(g.geo(), Gfx.mat({}), tyres, 160, (im, t, i) => { M4.makeTranslation(t[0], t[1], t[2]); im.setMatrixAt(i, M4); im.setColorAt(i, Cc.setRGB(...t[3])); }, 1); }
  // --- flags
  { const pg = new GB(); pg.tube([0, 0, 0], [0, 1, 0], .045, .035, 5, METAL, .2); instanced(pg.geo(), Gfx.mat({}), flags, 400, (im, t, i) => { M4.compose(P3.set(t[0], t[1], t[2]), Q.identity(), S3.set(1, t[3], 1)); im.setMatrixAt(i, M4); im.setColorAt(i, Cc.setRGB(1, 1, 1)); }, 1);
    const g = new GB(), n = 8; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; g.quad([a * 1.9, -.6, 0], [b * 1.9, -.6, 0], [b * 1.9, .6, 0], [a * 1.9, .6, 0], [-1, 1, 1], .4, [a, 0, b, 1]); } instanced(g.geo(), Gfx.mat({ FLAG: '1.' }, { side: THREE.DoubleSide }), flags, 400, (im, t, i) => { M4.compose(P3.set(t[0], t[1] + t[3] - .65, t[2]), Q.setFromEuler(E.set(0, t[5] || .5, 0)), S3.setScalar(.75 + t[3] * .08)); im.setMatrixAt(i, M4); im.setColorAt(i, Cc.setRGB(...t[4])); }, 0); }
}
function updateLOD(p) { for (const l of Env.lod) { const c = l.im.boundingSphere.center, near = (c.x - p.x) ** 2 + (c.y - p.y) ** 2 + (c.z - p.z) ** 2 < l.d * l.d * (Gfx.lite ? .4 : 1); l.im.visible = near; l.lo.visible = !near; } }
function animateEnv(t) {
  if (Env.spin) { Env.spin.rotation.z = t * .07; const m = new THREE.Matrix4(); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + t * .07; m.makeTranslation(Math.cos(a) * Env.wr, Math.sin(a) * Env.wr, 0); Env.cabins.setMatrixAt(i, m); } Env.cabins.instanceMatrix.needsUpdate = true; }
  if (Env.balloons) Env.balloons.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * .22 + i * 2) * 5; b.rotation.y = t * .05 + i; });
}
function setLamps(n) { Env.lamps.forEach((m, i) => { const on = i < n, a = m.geometry.attributes.color; if (m.userData.on === on) return; m.userData.on = on; for (let k = 0; k < a.count; k++) on ? a.setXYZ(k, 1.98, 1.10, 1.08) : a.setXYZ(k, .38, .20, .20); a.needsUpdate = true; }); }
