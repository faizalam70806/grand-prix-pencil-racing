// ============================================================================
//  CORE — maths, circuit, vehicle physics, AI, race logic (no DOM, no WebGL)
// ============================================================================
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const wrapPi = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
function RNG(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), fx), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), fx), fy); }
function fbm(x, y, o = 4) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; a *= .5; } return s / n; }

// ---------------------------------------------------------------- circuit ----
const TRACK_LEN = 3850, HW = 6.8, KERB_W = 1.3;
// Plan view polygon (metres, y up): each corner is rounded with radius r.
const PLAN = [
  [-560, 0, 62], [330, -8, 58], [392, 190, 48], [500, 300, 46], [452, 500, 21], [330, 400, 60],
  [215, 455, 60], [150, 610, 84], [-32, 602, 84], [-45, 420, 74],
  [-160, 330, 60], [-235, 175, 24], [-330, 330, 40], [-520, 300, 90], [-640, 180, 60]
];
// Elevation keys: [distance fraction, height]
const ELEV = [[0, 5], [.06, 5], [.16, 5], [.215, 8], [.28, 17], [.345, 27], [.40, 31], [.455, 43], [.52, 50], [.582, 50], [.652, 16], [.70, 14], [.745, 21], [.80, 25], [.865, 13], [.92, 5.5], [.96, 5]];

function buildTrack() {
  // 1. rounded polygon
  const P = PLAN, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    let ux = a[0] - b[0], uy = a[1] - b[1], ul = Math.hypot(ux, uy); ux /= ul; uy /= ul;
    let vx = c[0] - b[0], vy = c[1] - b[1], vl = Math.hypot(vx, vy); vx /= vl; vy /= vl;
    const ang = Math.acos(clamp(ux * vx + uy * vy, -1, 1)), t = b[2] / Math.tan(ang / 2);
    let bx = ux + vx, by = uy + vy, bl = Math.hypot(bx, by); bx /= bl; by /= bl;
    const cd = b[2] / Math.sin(ang / 2), cx = b[0] + bx * cd, cy = b[1] + by * cd;
    const a0 = Math.atan2(b[1] + uy * t - cy, b[0] + ux * t - cx), a1 = Math.atan2(b[1] + vy * t - cy, b[0] + vx * t - cx);
    const da = wrapPi(a1 - a0), m = Math.max(4, Math.ceil(Math.abs(da) * b[2] / 2));
    for (let j = 0; j <= m; j++) { const q = a0 + da * j / m; raw.push([cx + Math.cos(q) * b[2], cy + Math.sin(q) * b[2]]); }
  }
  const resample = (pts, count) => {
    const L = [0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = L[pts.length], out = []; let k = 0;
    for (let i = 0; i < count; i++) { const s = total * i / count; while (L[k + 1] < s) k++; const f = (s - L[k]) / Math.max(1e-9, L[k + 1] - L[k]), a = pts[k], b = pts[(k + 1) % pts.length]; out.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); }
    return { out, total };
  };
  const N = 1925;
  let { out: pts } = resample(raw, N);
  // 2. soften line/arc junctions into clothoid-like transitions
  for (let it = 0; it < 26; it++) pts = pts.map((p, i) => { const a = pts[(i + N - 1) % N], b = pts[(i + 1) % N]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; });
  let r = resample(pts, N); const sc = TRACK_LEN / r.total; pts = r.out.map(p => [p[0] * sc, p[1] * sc]);
  pts = resample(pts, N).out;
  // start line sits partway along the main straight
  let startI = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] + 190, p[1] + 4); if (d < bd) { bd = d; startI = i; } });
  pts = pts.slice(startI).concat(pts.slice(0, startI));
  const F = () => new Float32Array(N), T = { N, L: TRACK_LEN, ds: TRACK_LEN / N, x: F(), y: F(), z: F(), tx: F(), tz: F(), k: F(), bank: F(), grade: F(), vk: F(), bl: F(), br: F(), kl: F(), kr: F(), gl: F(), gr: F(), line: F(), v: F(), scale: sc };
  const smooth = (a, it) => { for (let q = 0; q < it; q++) { const b = Float32Array.from(a); for (let i = 0; i < N; i++) a[i] = b[i] * .5 + (b[(i + N - 1) % N] + b[(i + 1) % N]) * .25; } };
  for (let i = 0; i < N; i++) { T.x[i] = pts[i][0]; T.z[i] = -pts[i][1]; }
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; let dx = T.x[b] - T.x[a], dz = T.z[b] - T.z[a], l = Math.hypot(dx, dz); T.tx[i] = dx / l; T.tz[i] = dz / l; }
  for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; const h0 = Math.atan2(T.tx[a], T.tz[a]), h1 = Math.atan2(T.tx[b], T.tz[b]); T.k[i] = wrapPi(h1 - h0) / (2 * T.ds); }
  smooth(T.k, 6);
  // elevation
  const E = ELEV, m = E.length;
  for (let i = 0; i < N; i++) {
    const f = i / N; let j = m - 1; for (let q = 0; q < m; q++) if (E[q][0] <= f) j = q;
    const p1 = E[j], p2 = E[(j + 1) % m], x2 = p2[0] + (j + 1 >= m ? 1 : 0), t = (f - p1[0]) / (x2 - p1[0]);
    T.y[i] = lerp(p1[1], p2[1], t);
  }
  smooth(T.y, 620);
  for (let i = 0; i < N; i++) T.grade[i] = (T.y[(i + 1) % N] - T.y[(i + N - 1) % N]) / (2 * T.ds);
  for (let i = 0; i < N; i++) T.vk[i] = (T.grade[(i + 1) % N] - T.grade[(i + N - 1) % N]) / (2 * T.ds);
  // banking (tan of roll; positive leans into a left turn)
  for (let i = 0; i < N; i++) { const k = T.k[i], f = i / N; const carousel = f > .43 && f < .60 ? 1.6 : 1; T.bank[i] = Math.sign(k) * Math.min(.19, Math.abs(k) * 6.2 * carousel); }
  smooth(T.bank, 160);
  // clearance to other parts of the circuit, on both sides
  const clr = [F(), F()];
  for (let i = 0; i < N; i++) {
    let L = 200, R = 200; const nx = T.tz[i], nz = -T.tx[i];
    for (let j = 0; j < N; j += 3) { let ds = Math.abs(i - j); ds = Math.min(ds, N - ds) * T.ds; if (ds < 45) continue; const dx = T.x[j] - T.x[i], dz = T.z[j] - T.z[i], dl = Math.hypot(dx, dz); if (dl > 200) continue; const d = dx * nx + dz * nz; if (Math.abs(d) < dl * .5) continue; if (d > 0) L = Math.min(L, dl); else R = Math.min(R, dl); }
    clr[0][i] = L; clr[1][i] = R;
  }
  T.clrL = clr[0]; T.clrR = clr[1];
  // barriers, kerbs and gravel traps
  for (let i = 0; i < N; i++) {
    let mk = 0, ik = 0; for (let j = -40; j <= 14; j++) { const k = T.k[(i + j + N) % N]; if (Math.abs(k) > Math.abs(mk)) mk = k; }
    ik = Math.abs(T.k[i]);
    const s = i * T.ds, straight = s < 330 || s > TRACK_LEN - 300;
    const run = sstep(.006, .016, Math.abs(mk)) * 13;
    let L = HW + 6.5 + (mk < 0 ? run : 0), R = HW + 6.5 + (mk > 0 ? run : 0);
    if (straight) { L = HW + 4.2; R = HW + 4.2; }
    const rad = 1 / Math.max(1e-4, ik);
    if (T.k[i] > 0) L = Math.min(L, rad * .62 + 1); else R = Math.min(R, rad * .62 + 1);
    T.bl[i] = Math.min(L, T.clrL[i] * .5 - 3); T.br[i] = Math.min(R, T.clrR[i] * .5 - 3);
    T.gl[i] = mk < 0 ? sstep(.007, .012, -mk) : 0; T.gr[i] = mk > 0 ? sstep(.007, .012, mk) : 0;
    if (straight) T.gl[i] = T.gr[i] = 0;
  }
  smooth(T.bl, 160); smooth(T.br, 160); smooth(T.gl, 10); smooth(T.gr, 10);
  for (let i = 0; i < N; i++) { let kl = 0, kr = 0; for (let j = -9; j <= 9; j++) { const k = T.k[(i + j + N) % N]; if (k > .0045) { kl = 1; } if (k < -.0045) { kr = 1; } }
    // outside kerbs on corner entry and exit
    for (let j = 12; j <= 24; j++) { const a = T.k[(i + j) % N], b = T.k[(i - j + N) % N]; if (b > .009 && T.k[i] < .009) kr = 1; if (b < -.009 && T.k[i] > -.009) kl = 1; if (a > .012 && T.k[i] < .006 && j < 18) kr = 1; if (a < -.012 && T.k[i] > -.006 && j < 18) kl = 1; }
    T.kl[i] = kl; T.kr[i] = kr; }
  racingLine(T); speedProfile(T);
  return T;
}

// Sample interpolated circuit data at distance s.
function trackAt(T, s, o) {
  o = o || {}; const N = T.N; let u = s / T.ds; u = ((u % N) + N) % N; const i = Math.floor(u) % N, j = (i + 1) % N, f = u - Math.floor(u);
  o.i = i; o.x = lerp(T.x[i], T.x[j], f); o.y = lerp(T.y[i], T.y[j], f); o.z = lerp(T.z[i], T.z[j], f);
  let tx = lerp(T.tx[i], T.tx[j], f), tz = lerp(T.tz[i], T.tz[j], f); const l = Math.hypot(tx, tz); o.tx = tx / l; o.tz = tz / l; o.nx = o.tz; o.nz = -o.tx;
  o.k = lerp(T.k[i], T.k[j], f); o.bank = lerp(T.bank[i], T.bank[j], f); o.grade = lerp(T.grade[i], T.grade[j], f); o.vk = lerp(T.vk[i], T.vk[j], f);
  o.bl = lerp(T.bl[i], T.bl[j], f); o.br = lerp(T.br[i], T.br[j], f); o.line = lerp(T.line[i], T.line[j], f); o.v = lerp(T.v[i], T.v[j], f);
  o.kl = T.kl[i]; o.kr = T.kr[i]; o.gl = T.gl[i]; o.gr = T.gr[i];
  return o;
}
const bankLat = d => clamp(d, -HW - KERB_W, HW + KERB_W);
const kerbH = (d, has) => { const e = Math.abs(d) - HW; return has && e > 0 && e < KERB_W ? .07 * Math.sin(Math.PI * Math.min(1, e / KERB_W * 1.15)) : 0; };
const crossY = (o, d) => o.y - o.bank * bankLat(d) + kerbH(d, d > 0 ? o.kl : o.kr);

// Racing line: iterative curvature smoothing inside the track limits (K1999 style).
function racingLine(T) {
  const N0 = T.N, st = 3, N = Math.floor(N0 / st), lane = new Float64Array(N).fill(.5), xl = [], zl = [], xr = [], zr = [], X = new Float64Array(N), Z = new Float64Array(N), W = HW * 2;
  for (let i = 0; i < N; i++) { const q = i * st, nx = T.tz[q], nz = -T.tx[q]; xl.push(T.x[q] + nx * HW); zl.push(T.z[q] + nz * HW); xr.push(T.x[q] - nx * HW); zr.push(T.z[q] - nz * HW); }
  const upd = i => { X[i] = lane[i] * xr[i] + (1 - lane[i]) * xl[i]; Z[i] = lane[i] * zr[i] + (1 - lane[i]) * zl[i]; }; for (let i = 0; i < N; i++) upd(i);
  const rinv = (p, x, y, n) => { const x1 = X[n] - x, y1 = Z[n] - y, x2 = X[p] - x, y2 = Z[p] - y, x3 = X[n] - X[p], y3 = Z[n] - Z[p]; const det = x1 * y2 - x2 * y1, nn = Math.sqrt((x1 * x1 + y1 * y1) * (x2 * x2 + y2 * y2) * (x3 * x3 + y3 * y3)); return 2 * det / (nn + 1e-9); };
  const margin = 1.75 / W;
  const adjust = (p, i, n, target) => {
    const dX = X[n] - X[p], dY = Z[n] - Z[p], den = dY * (xr[i] - xl[i]) - dX * (zr[i] - zl[i]); if (Math.abs(den) < 1e-6) return;
    lane[i] = clamp(-(dY * (xl[i] - X[p]) - dX * (zl[i] - Z[p])) / den, -.2, 1.2); upd(i);
    const dl = 1e-4, d = rinv(p, X[i] + dl * (xr[i] - xl[i]), Z[i] + dl * (zr[i] - zl[i]), n);
    if (Math.abs(d) > 1e-9) lane[i] += dl / d * target;
    lane[i] = clamp(lane[i], margin, 1 - margin); upd(i);
  };
  for (let step = 64; step >= 1; step >>= 1) {
    const idx = []; for (let i = 0; i + step <= N + 0; i += step) idx.push(i); const M = idx.length;
    for (let it = 0; it < 60 * Math.sqrt(step); it++) for (let q = 0; q < M; q++) {
      const pp = idx[(q + M - 2) % M], p = idx[(q + M - 1) % M], i = idx[q], n = idx[(q + 1) % M], nn = idx[(q + 2) % M];
      const r0 = rinv(pp, X[p], Z[p], i), r1 = rinv(i, X[n], Z[n], nn), lp = Math.hypot(X[i] - X[p], Z[i] - Z[p]), ln = Math.hypot(X[i] - X[n], Z[i] - Z[n]);
      adjust(p, i, n, (ln * r0 + lp * r1) / (ln + lp));
    }
    if (step > 1) for (let q = 0; q < M; q++) { const a = idx[q], b = idx[(q + 1) % M]; const span = (b - a + N) % N; for (let j = 1; j < span; j++) { lane[(a + j) % N] = lerp(lane[a], lane[b], j / span); upd((a + j) % N); } }
  }
  for (let i = 0; i < N0; i++) { const u = i / st, a = Math.floor(u) % N, b = (a + 1) % N; T.line[i] = (0.5 - lerp(lane[a], lane[b], u - Math.floor(u))) * W; }
  for (let q = 0; q < 8; q++) { const b = Float32Array.from(T.line); for (let i = 0; i < N0; i++) T.line[i] = b[i] * .5 + (b[(i + N0 - 1) % N0] + b[(i + 1) % N0]) * .25; }
}

// ---------------------------------------------------------------- vehicle ----
const G = 9.81;
const CAR = { m: 798, Iz: 1150, a: 1.86, b: 1.56, mu: 1.62, cl: 2.55, cd: .80, P: 735e3, brakeMax: 5.4, lock: .40, apk: .115, len: 5.4, wid: 1.96, wr: .34 };
const GEAR_V = [0, 27, 40, 52.5, 65, 76.5, 87, 97]; // m/s at 12 000 rpm
const RPM_MAX = 12000, RPM_IDLE = 4000;
const gripAt = v => CAR.mu * (G + CAR.cl * v * v / CAR.m);
const powerAt = rpm => { const r = rpm / RPM_MAX; return r < .35 ? .45 + r * .6 : r < .88 ? lerp(.66, 1, sstep(.35, .88, r)) : 1 - (r - .88) * .55; };

function speedProfile(T) {
  const N = T.N, X = new Float64Array(N), Z = new Float64Array(N);
  for (let i = 0; i < N; i++) { X[i] = T.x[i] + T.tz[i] * T.line[i]; Z[i] = T.z[i] - T.tx[i] * T.line[i]; }
  T.lk = new Float32Array(N); const st = 5;
  for (let i = 0; i < N; i++) { const a = (i + N - st) % N, b = (i + st) % N; const x1 = X[i] - X[a], z1 = Z[i] - Z[a], x2 = X[b] - X[i], z2 = Z[b] - Z[i], x3 = X[b] - X[a], z3 = Z[b] - Z[a]; T.lk[i] = 2 * (z1 * x2 - x1 * z2) / Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)); }
  const v = T.v;
  for (let i = 0; i < N; i++) { const k = Math.abs(T.lk[i]) + 1e-5; const bk = T.bank[i] * Math.sign(T.lk[i]); let u = 95; for (let q = 0; q < 30; q++) { const a = gripAt(u) * .93 * (1 + clamp(T.vk[i] * u * u / G, -.35, .3)) + G * bk; u = lerp(u, Math.min(95, Math.sqrt(a / k)), .5); } v[i] = u; }
  for (let p = 0; p < 2; p++) for (let q = N - 1; q >= 0; q--) { const j = (q + 1) % N, u = v[j]; const lat = u * u * Math.abs(T.lk[j]), g = gripAt(u) * .86; const br = Math.sqrt(Math.max(4, g * g - lat * lat)) + CAR.cd * u * u / CAR.m + G * T.grade[q]; v[q] = Math.min(v[q], Math.sqrt(u * u + 2 * Math.max(3, br) * T.ds)); }
}

class Car {
  constructor(idx, name) { this.idx = idx; this.name = name; this.o = {}; this.f = {}; this.reset(0, 0); this.powerK = 1; this.gripK = 1; }
  reset(s, d) {
    this.x = this.z = this.y = 0; this.vx = this.vy = 0; this.r = 0; this.steer = 0; this.delta = 0; this.s = s; this.d = d;
    this.gear = 1; this.rpm = RPM_IDLE; this.shiftT = 0; this.thr = this.brk = 0; this.ax = this.ay = 0; this.pitch = this.roll = 0; this.pv = this.rv = 0; this.spin = 0; this.slip = 0; this.wspin = 0; this.surf = 0;
    this.shake = 0; this.compress = 0; this.up = [0, 1, 0]; this.hit = 0; this.slipstream = 0; this.lockup = 0; this.shiftEvt = 0; this.wrong = 0; this.susp = 0; this.sv = 0; this.off = 0; this.wheelSpin = 0;
  }
  place(T, s, d, v = 0) {
    this.reset(((s % T.L) + T.L) % T.L, d); const o = trackAt(T, s, this.o); this.x = o.x + o.nx * d; this.z = o.z + o.nz * d; this.psi = Math.atan2(o.tx, o.tz); this.vx = v; this.y = crossY(o, d);
    while (this.gear < 7 && this.vx > GEAR_V[this.gear] * .9) this.gear++;
    this.orient(o, 1);
  }
  // Locate the car in circuit coordinates by a local search around its last position.
  locate(T) {
    const N = T.N; let i = Math.round(this.s / T.ds) % N, best = 1e18, bi = i;
    for (let j = -10; j <= 10; j++) { const q = (i + j + N) % N, dx = this.x - T.x[q], dz = this.z - T.z[q], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
    const dx = this.x - T.x[bi], dz = this.z - T.z[bi]; const along = dx * T.tx[bi] + dz * T.tz[bi]; let s = bi * T.ds + along; const ds = ((s - this.s + T.L * 1.5) % T.L) - T.L / 2;
    this.s = ((s % T.L) + T.L) % T.L; const o = trackAt(T, this.s, this.o); this.d = (this.x - o.x) * o.nx + (this.z - o.z) * o.nz; return ds;
  }
  orient(o, k) { // surface normal → pitch / roll of the chassis relative to heading
    const fx = Math.sin(this.psi), fz = Math.cos(this.psi), ft = fx * o.tx + fz * o.tz, fn = fx * o.nx + fz * o.nz;
    const ds = o.grade, dn = Math.abs(this.d) < HW + KERB_W ? -o.bank : 0; const slopeF = ft * ds + fn * dn, slopeL = -fn * ds + ft * dn;
    this.sPitch = lerp(this.sPitch || 0, Math.atan(slopeF), k); this.sRoll = lerp(this.sRoll || 0, Math.atan(slopeL), k); this.slopeF = slopeF; this.slopeL = slopeL;
  }
  // inp: {steer:-1..1 (left +), thr:0..1, brk:0..1, rev:bool}
  step(T, inp, dt) {
    const C = CAR, v = Math.hypot(this.vx, this.vy), o = this.o;
    // --- surface
    const ad = Math.abs(this.d), side = this.d > 0; let grip = 1, drag = 0; this.surf = 0;
    const hasK = side ? o.kl : o.kr, grav = side ? o.gl : o.gr;
    if (ad > HW + .55) { if (ad < HW + KERB_W + .4 && hasK) { this.surf = 1; grip = .96; } else if (grav > .5 && ad > HW + 3.2) { this.surf = 3; grip = .56; drag = 5.2; } else { this.surf = 2; grip = .60; drag = 1.7; } }
    // --- controls
    const rate = lerp(6.5, 3.4, sstep(15, 80, v)) * (Math.abs(inp.steer) < Math.abs(this.steer) || inp.steer * this.steer < 0 ? 1.7 : 1);
    this.steer += clamp(inp.steer - this.steer, -rate * dt, rate * dt);
    this.thr += clamp(inp.thr - this.thr, -9 * dt, 6 * dt); this.brk += clamp(inp.brk - this.brk, -12 * dt, 9 * dt);
    const reverse = inp.rev && this.vx < 1.5; if (reverse) this.gear = 0; else if (this.gear === 0 && (inp.thr > .1 || this.vx > 1)) this.gear = 1;
    // --- normal loads
    const vkA = clamp(o.vk * v * v, -5, 6), bankA = o.bank * this.ay * .8; const gEff = Math.max(3, G + vkA + clamp(bankA, -3, 8));
    const down = C.cl * v * v * (1 - .12 * this.slipstream), Fz = C.m * gEff + down, wb = C.a + C.b, Fzf = Fz * (C.b / wb) * 1.0, Fzr = Fz * (C.a / wb);
    const muF = C.mu * grip * this.gripK, muR = muF * 1.045;
    // --- drivetrain
    let Fd = 0; const vk = Math.abs(this.vx);
    if (this.shiftT > 0) this.shiftT -= dt;
    if (this.gear > 0) {
      const wv = this.vx * (1 + this.wheelSpin * .35); let rpm = Math.max(0, wv) / GEAR_V[this.gear] * RPM_MAX;
      if (this.gear === 1 || rpm < RPM_IDLE) rpm = Math.max(rpm, RPM_IDLE + this.thr * 4600 * (1 - sstep(0, 17, this.vx)));
      if (this.shiftT <= 0) {
        if (rpm > 11650 && this.gear < 7 && this.thr > .2 && this.wheelSpin < .5) { this.gear++; this.shiftT = .075; this.shiftEvt = 1; }
        else if (this.gear > 1 && this.vx < GEAR_V[this.gear - 1] * (this.brk > .1 ? .80 : .70)) { this.gear--; this.shiftT = .06; this.shiftEvt = -1; }
      }
      this.rpm = damp(this.rpm, Math.min(rpm, 12150), this.shiftT > 0 ? 16 : 34, dt);
      if (this.shiftT <= 0) { const pw = C.P * powerAt(this.rpm) * this.powerK; Fd = this.thr * Math.min(pw / Math.max(vk, 9), 15500); if (this.rpm > 11950) Fd *= .25; if (this.thr < .05) Fd -= 900 + this.rpm * .11; }
    } else { this.rpm = damp(this.rpm, RPM_IDLE + 4200 * inp.brk, 6, dt); Fd = this.vx > -11 ? -5200 * inp.brk : 0; }
    // --- brakes
    let Fbf = 0, Fbr = 0; const capF = muF * Fzf, capR = muR * Fzr;
    if (!reverse && this.brk > 0 && this.vx > .3) { const want = this.brk * C.brakeMax * 1.0 * G * C.m; Fbf = Math.min(want * .56, capF * .97); Fbr = Math.min(want * .44, capR * .86); this.lockup = want * .56 > capF * 1.25 && v > 12 ? 1 : 0; } else this.lockup = 0;
    // --- steering: the driver aims the front tyres at a slip angle, up to the peak
    const sgn = this.vx >= 0 ? 1 : -1, vxs = Math.max(Math.abs(this.vx), 3.2), a = C.a, b = C.b;
    const thF = Math.atan2(this.vy + a * this.r, vxs), slow = 1 - sstep(4, 13, v);
    let dT = thF * (1 - slow * .6) + this.steer * (C.apk * 1.04 + slow * .30); this.delta += clamp(clamp(dT, -C.lock, C.lock) - this.delta, -7 * dt, 7 * dt);
    const af = this.delta - thF, ar = -Math.atan2(this.vy - b * this.r, vxs);
    const B = 1.62 / C.apk, tyre = s => { const q = s * B; return Math.sin(1.42 * Math.atan(q)); }; // normalised, flat past the peak
    let ellF = Math.sqrt(Math.max(.12, 1 - Math.pow(Fbf / (capF + 1), 2) * .8)), ellR = Math.sqrt(Math.max(.2, 1 - Math.pow(Fbr / (capR + 1), 2) * .7));
    // traction control leaves just enough rear grip for a controllable slide
    const capX = capR * Math.sqrt(Math.max(.10, 1 - Math.pow(ar / (C.apk * 1.25), 2))); let spinW = 0; if (Fd > capX) { spinW = clamp((Fd - capX) / capR, 0, 1); Fd = capX; }
    if (Fd > 0) ellR *= 1 - .30 * Math.pow(Fd / (capR + 1), 2) * (this.gear < 4 ? 1 : .6);
    this.wheelSpin = damp(this.wheelSpin, spinW * (v < 25 || this.surf > 1 ? 1 : .3), 8, dt);
    let Fyf = capF * tyre(af) * ellF, Fyr = capR * tyre(ar) * ellR;
    // --- resistances and gravity along the slope
    const dragF = C.cd * v * v * (1 - .32 * this.slipstream) + 160 + (v > 2 ? drag * C.m : 0) ; const dvx = this.vx / Math.max(v, 1.5), dvy = this.vy / Math.max(v, 1.5);
    const bf = this.vx > .3 ? 1 : 0;
    let Fx = Fd - (Fbf + Fbr) * bf - Fyf * Math.sin(this.delta) - dragF * dvx - C.m * G * this.slopeF * .95;
    let Fy = Fyf * Math.cos(this.delta) + Fyr - dragF * dvy - C.m * G * this.slopeL * .95;
    if (this.hold) { Fx = 0; Fy = 0; this.vx = this.vy = this.r = 0; }
    const ax = Fx / C.m, ay = Fy / C.m; this.vx += (ax + this.vy * this.r) * dt; this.vy += (ay - this.vx * this.r) * dt;
    this.r += (Fyf * Math.cos(this.delta) * a - Fyr * b) / C.Iz * dt; this.r *= Math.exp(-(1.1 + (1 - grip) * 2) * dt);
    // stability assist: small slides are free, beyond that the nose is drawn back to the direction of travel
    if (v > 6 && this.vx > 0) { const be = Math.atan2(this.vy, this.vx), ex = Math.sign(be) * Math.max(0, Math.abs(be) - .085), k = sstep(6, 14, v); this.r += clamp(ex * 34, -9, 9) * k * dt; const rm = gripAt(v) * grip * 1.12 / v, over = Math.abs(this.r) - rm; if (over > 0) this.r -= Math.sign(this.r) * over * (1 - Math.exp(-9 * k * dt)); }
    if (v < 6) { const k = 1 - v / 6, rk = this.vx * Math.tan(this.delta) / wb; this.r = damp(this.r, rk, 18 * k, dt); this.vy = damp(this.vy, 0, 14 * k, dt); if (v < .5 && inp.thr < .05 && !reverse) { this.vx = damp(this.vx, 0, 6, dt); } }
    this.r = clamp(this.r, -3.2, 3.2);
    this.psi = wrapPi(this.psi + this.r * dt);
    const sx = Math.sin(this.psi), cx = Math.cos(this.psi); this.x += (sx * this.vx + cx * this.vy) * dt; this.z += (cx * this.vx - sx * this.vy) * dt;
    this.ax = damp(this.ax, clamp(ax, -60, 30), 14, dt); this.ay = damp(this.ay, clamp(ay, -60, 60), 14, dt);
    this.slip = v > 6 ? Math.max(Math.max(0, Math.abs(af) - C.apk * .93) * 5 + Math.max(0, Math.abs(ar) - C.apk * .93) * 9, this.lockup * .55 * this.brk) : 0;
    this.spin += this.vx / C.wr * dt; this.spinR = (this.spinR || 0) + this.vx * (1 + this.wheelSpin) / C.wr * dt;
    const adv = this.locate(T); this.walls(T);
    // --- chassis attitude (visual suspension)
    this.orient(this.o, 1 - Math.exp(-22 * dt)); const rough = this.surf === 1 ? .9 : this.surf >= 2 ? 1.5 : .16, vib = rough * Math.min(1, v / 45);
    this.pv += ((-this.ax * .00062 - this.pitch) * 260 - this.pv * 22) * dt; this.pitch += this.pv * dt; this.rv += ((this.ay * .00075 - this.roll) * 260 - this.rv * 22) * dt; this.roll += this.rv * dt;
    const target = -clamp(vkA * .0016 + down * 7e-7, -.02, .03) + vib * .012 * (vnoise(this.s * .9, this.idx * 9.1 + this.d * .3) - .5) * 2; this.sv += ((target - this.susp) * 900 - this.sv * 34) * dt; this.susp += this.sv * dt; this.compress = Math.max(0, vkA) + down / C.m * .1;
    const yT = crossY(this.o, this.d); this.y = damp(this.y, yT, 45, dt); if (Math.abs(this.y - yT) > .5) this.y = yT;
    this.hit = Math.max(0, this.hit - dt * 3); this.speed = v; return adv;
  }
  walls(T) {
    const o = this.o, c = Math.cos(this.psi - Math.atan2(o.tx, o.tz)), s = Math.sin(this.psi - Math.atan2(o.tx, o.tz)); const ext = Math.abs(s) * 2.7 + Math.abs(c) * .98;
    const over = this.d > 0 ? this.d + ext - o.bl : -this.d + ext - o.br; if (over <= 0) return; const sg = this.d > 0 ? 1 : -1;
    this.x -= o.nx * sg * over; this.z -= o.nz * sg * over; this.d -= sg * over;
    // world velocity
    const sx = Math.sin(this.psi), cx = Math.cos(this.psi); let wx = sx * this.vx + cx * this.vy, wz = cx * this.vx - sx * this.vy; const vn = (wx * o.nx + wz * o.nz) * sg; if (vn <= 0) return;
    let vt = wx * o.tx + wz * o.tz; const J = vn * 1.28; vt -= Math.sign(vt) * Math.min(Math.abs(vt), vn * .42 + .02); const nn = vn * -.28 * sg;
    wx = o.tx * vt + o.nx * nn; wz = o.tz * vt + o.nz * nn; this.vx = sx * wx + cx * wz; this.vy = cx * wx - sx * wz;
    // glance along the barrier instead of sticking to it
    const dir = vt >= 0 ? Math.atan2(o.tx, o.tz) : Math.atan2(-o.tx, -o.tz); if (Math.abs(vt) > 3) this.r = damp(this.r, clamp(wrapPi(dir - this.psi) * 3.5, -2.4, 2.4), 20, .03);
    this.wallHit = { v: vn, x: this.x + o.nx * sg * ext, y: this.y + .4, z: this.z + o.nz * sg * ext, nx: -o.nx * sg, nz: -o.nz * sg, tx: o.tx * Math.sign(vt), tz: o.tz * Math.sign(vt) }; if (vn > 1.5) this.hit = Math.min(1, this.hit + J / 16);
  }
}

// Car against car: three circles along each chassis, impulse with rotation.
function collideCars(cars, onHit) {
  const off = [1.85, .1, -1.7], R = .99;
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const A = cars[i], B = cars[j]; if (A.ghost > 0 || B.ghost > 0) continue; const ddx = B.x - A.x, ddz = B.z - A.z; if (ddx * ddx + ddz * ddz > 36 || Math.abs(A.y - B.y) > 2.5) continue;
    let deep = 0, hx, hz, nx, nz; const as = Math.sin(A.psi), ac = Math.cos(A.psi), bs = Math.sin(B.psi), bc = Math.cos(B.psi);
    for (const p of off) for (const q of off) { const ax = A.x + as * p, az = A.z + ac * p, bx = B.x + bs * q, bz = B.z + bc * q, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || .01, o = 2 * R - l; if (o > deep) { deep = o; nx = dx / l; nz = dz / l; hx = (ax + bx) / 2; hz = (az + bz) / 2; } }
    if (deep <= 0) continue;
    A.x -= nx * deep * .5; A.z -= nz * deep * .5; B.x += nx * deep * .5; B.z += nz * deep * .5;
    const wv = C => { const s = Math.sin(C.psi), c = Math.cos(C.psi); return [s * C.vx + c * C.vy, c * C.vx - s * C.vy]; }; const va = wv(A), vb = wv(B);
    const rax = hx - A.x, raz = hz - A.z, rbx = hx - B.x, rbz = hz - B.z; // ω about +y: v = ω × r = (ω z, -ω x)
    const pvx = (vb[0] + B.r * rbz) - (va[0] + A.r * raz), pvz = (vb[1] - B.r * rbx) - (va[1] - A.r * rax); const vn = pvx * nx + pvz * nz; if (vn >= 0) continue;
    const ca = raz * nx - rax * nz, cb = rbz * nx - rbx * nz, im = 1 / CAR.m, ii = 1 / (CAR.Iz * 2.2); const J = -(1.22) * vn / (2 * im + (ca * ca + cb * cb) * ii); const tx = -nz, tz = nx, vt = pvx * tx + pvz * tz, Jt = clamp(-vt * CAR.m * .25, -.18 * J, .18 * J);
    const ix = nx * J + tx * Jt, iz = nz * J + tz * Jt; va[0] -= ix * im; va[1] -= iz * im; vb[0] += ix * im; vb[1] += iz * im; A.r -= (raz * ix - rax * iz) * ii; B.r += (rbz * ix - rbx * iz) * ii;
    const sv = (C, w) => { const s = Math.sin(C.psi), c = Math.cos(C.psi); C.vx = s * w[0] + c * w[1]; C.vy = c * w[0] - s * w[1]; }; sv(A, va); sv(B, vb); A.hit = Math.min(1, A.hit - vn / 14); B.hit = Math.min(1, B.hit - vn / 14); onHit && onHit(A, B, -vn, hx, hz);
  }
}

// ------------------------------------------------------------- AI drivers ----
const DIFF = {
  1: { name: 'EASY', pace: [.75, .72], power: [.90, .885], agg: .4, err: .30 },
  2: { name: 'MEDIUM', pace: [.87, .85], power: [.955, .945], agg: .7, err: .14 },
  3: { name: 'HARD', pace: [.975, .96], power: [1.0, .995], agg: 1, err: .04 }
};
class Driver {
  constructor(car, seed) { this.car = car; this.rnd = RNG(seed); this.offs = 0; this.offT = 0; this.pace = .95; this.agg = .6; this.err = .1; this.wob = 0; this.t = this.rnd() * 100; this.inp = { steer: 0, thr: 0, brk: 0, rev: false }; this.o = {}; this.stuck = 0; this.mist = 0; this.mistT = 6 + this.rnd() * 20; this.defend = 0; }
  update(T, cars, dt, race) {
    const c = this.car, v = c.speed || 0, inp = this.inp; this.t += dt; const o = c.o;
    // --- decide on a line: follow, slipstream, overtake, defend
    let lim = 0, blockV = 1e9, want = 0; const lineHere = o.line || 0; let near = null, nearG = 1e9;
    for (const q of cars) { if (q === c) continue; let g = q.s - c.s; g = ((g + T.L * 1.5) % T.L) - T.L / 2; const lat = q.d - c.d;
      if (g > -5.2 && g < 5.6) { // alongside: hold a car's width
        const need = 3.1; if (Math.abs(lat) < need + .8) lim += (lat > 0 ? -1 : 1) * (need + .8 - Math.abs(lat)) * 1.5; }
      if (g > 4 && g < 14 + v * .75 && g < nearG) { near = q; nearG = g; } }
    this.offT = 0; if (near) { const dv = v - (near.speed || 0), lat = near.d - c.d;
      if (dv > -4 || nearG < 14) { // pick the freer side, prefer the inside of the next corner
        let kA = 0; for (let j = 10; j < 90; j += 10) kA += trackAt(T, c.s + j + v * .6, this.o).k; const roomL = HW - near.d, roomR = HW + near.d; let side = roomL > roomR ? 1 : -1; if (Math.min(roomL, roomR) > 3.4 && Math.abs(kA) > .01) side = Math.sign(kA); if (this.side && Math.abs(near.d) < 4.2 && this.sideT > 0) side = this.side; else { this.side = side; this.sideT = 1.6; } this.sideT -= dt;
        const aim = clamp(near.d + side * 3.3, -HW + 1.2, HW - 1.2); const close = sstep(15 + v * .6, 9, nearG); if (this.agg > this.rnd() * .2) want = (aim - lineHere) * close;
        if (Math.abs(lat) < 2.1 && nearG < 6 + Math.max(0, dv) * 1.3) blockV = (near.speed || 0) + (nearG - 6) * .9; } }
    // mild defending against the car right behind
    if (this.agg > .5 && !near) for (const q of cars) { if (q === c) continue; let g = c.s - q.s; g = ((g + T.L * 1.5) % T.L) - T.L / 2; if (g > 5 && g < 22 && (q.speed || 0) > v + .5 && Math.abs(o.k) < .003) want += clamp(q.d - c.d, -1.6, 1.6) * .5 * this.agg; }
    want = clamp(want + lim * 1.4, -HW * 1.7, HW * 1.7); this.offs = damp(this.offs, want, Math.abs(want) > Math.abs(this.offs) ? 2.4 : 1.1, dt);
    // --- small human mistakes
    this.mistT -= dt; if (this.mistT < 0) { this.mist = this.rnd() < this.err * 2 ? .6 + this.rnd() * .7 : 0; this.mistT = this.mist > 0 ? .9 : 5 + this.rnd() * 14; }
    // --- steering: pure pursuit to a point on the chosen line
    const look = clamp(5.5 + v * .30, 7, 34), p = trackAt(T, c.s + look, this.o), ld = clamp(p.line + this.offs * .95 + Math.sin(this.t * .5) * .15, -HW + 1.05, HW - 1.05);
    const gx = p.x + p.nx * ld - c.x, gz = p.z + p.nz * ld - c.z, sx = Math.sin(c.psi), cx = Math.cos(c.psi); const lx = sx * gx + cx * gz, ly = cx * gx - sx * gz; const k = 2 * ly / (lx * lx + ly * ly + .01);
    const kMax = Math.min(1 / 7.5, gripAt(v) * .97 / (v * v + 1)); const beta = v > 5 ? Math.atan2(c.vy, c.vx) : 0; let st = clamp(k / kMax * .86 - beta * .4 - (c.r - k * v) * .10, -1, 1); if (lx < 0) st = Math.sign(ly) || 1;
    // --- speed
    let vt = 1e9; const pace = this.pace; for (let j = 0; j <= 4; j++) vt = Math.min(vt, trackAt(T, c.s + v * (.05 + j * .05), this.o).v * (1 + j * .01)); const offLine = Math.abs(c.d - lineHere); vt *= Math.sqrt(pace) * lerp(1, .955, sstep(1.5, 5, offLine) * sstep(.003, .012, Math.abs(o.k)));
    if (vt < 80) vt *= 1 + this.mist * .05; vt = Math.min(vt, blockV); if (c.surf >= 2) vt = Math.min(vt, 34);
    const e = vt - v; inp.thr = e > 0 ? clamp(e * .55 + .25, 0, 1) : 0; inp.brk = e < -.7 ? clamp(-e * .22, 0, 1) : 0; inp.steer = st; inp.rev = false;
    if (Math.abs(st) > .92 && v > 15) inp.thr *= .5;
    // --- recover when stuck
    if (!race || race.live) { this.stuck = v < 2.5 ? this.stuck + dt : 0; if (this.stuck > 2.4) { c.wantReset = true; this.stuck = 0; } }
    return inp;
  }
}

// ------------------------------------------------------------------- race ----
class Race {
  constructor(T) { this.T = T; this.cars = [new Car(0, 'YOU'), new Car(1, 'AZURE'), new Car(2, 'WASP')]; this.drv = this.cars.map((c, i) => new Driver(c, 77 + i * 31)); this.laps = 3; this.events = []; this.diff = 2; this.demo(); }
  common(c) { c.lap = 0; c.prog = 0; c.lapStart = 0; c.lapT = 0; c.best = 0; c.last = 0; c.fin = 0; c.ghost = 0; c.wrongT = 0; c.wantReset = false; c.hold = false; c.laps = []; c.maxV = 0; c.pos = c.idx + 1; }
  setDiff(d) { this.diff = d; const D = DIFF[d]; for (let i = 1; i < 3; i++) { this.drv[i].pace = D.pace[i - 1]; this.drv[i].agg = D.agg; this.drv[i].err = D.err; this.cars[i].powerK = this.mode === 'demo' ? 1 : D.power[i - 1]; } }
  demo() { this.mode = 'demo'; this.live = true; this.t = 0; this.cars.forEach((c, i) => { this.common(c); c.place(this.T, 40 - i * 13, i % 2 ? 2.4 : -2.4, 45); c.prog = c.s; c.powerK = 1; this.drv[i].offs = 0; this.drv[i].pace = [.95, .945, .935][i]; this.drv[i].agg = 1; this.drv[i].err = .05; this.drv[i].stuck = 0; }); }
  grid() { this.mode = 'race'; this.t = 0; this.live = false; this.phase = 'lights'; this.lt = 0; this.lights = 0; this.goAt = 6.1 + Math.random() * 1.3; this.done = false; this.fastest = 0; this.events.length = 0; const slot = [2, 0, 1];
    this.cars.forEach((c, i) => { this.common(c); const p = slot[i]; c.place(this.T, -9 - p * 9, p % 2 ? -2.9 : 2.9); c.prog = -9 - p * 9; c.hold = true; c.powerK = 1; this.drv[i].offs = 0; this.drv[i].stuck = 0; this.drv[i].side = 0; this.drv[i].mist = 0; }); this.drv[0].pace = .95; this.drv[0].agg = .8; this.setDiff(this.diff); this.rank(); }
  rank() { this.order = [...this.cars].sort((a, b) => (a.fin && b.fin) ? a.fin - b.fin : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog); this.order.forEach((c, i) => c.pos = i + 1); }
  resetCar(c) { const s = c.s; let d = clamp(c.d, -HW + 2.5, HW - 2.5); const keep = { lap: c.lap, prog: c.prog, hold: c.hold };
    let ss = s; for (let q = 0; q < 6; q++) { if (this.cars.some(k => k !== c && Math.abs(((k.s - ss + this.T.L * 1.5) % this.T.L) - this.T.L / 2) < 7 && Math.abs(k.d - d) < 2.4)) d = d > 0 ? d - 4 : d + 4; }
    c.place(this.T, ss, d, 0); Object.assign(c, keep); c.ghost = 1.6; c.wantReset = false; this.ev('reset', { car: c }); }
  ev(type, o) { if (this.events.length < 60) this.events.push(Object.assign({ type }, o)); }
  // Advance by dt; `input` drives car 0 unless auto is set.
  step(dt, input, auto) {
    const T = this.T, cars = this.cars; this.t += this.mode === 'race' && this.phase !== 'go' ? 0 : dt;
    if (this.mode === 'race' && this.phase === 'lights') { this.lt += dt; const n = clamp(Math.floor(this.lt - .6), 0, 5); if (n > this.lights) { this.lights = n; this.ev('light', { n }); } if (this.lt >= this.goAt) { this.phase = 'go'; this.live = true; this.lights = 0; this.t = 0; cars.forEach((c, i) => { c.hold = i > 0; c.react = i ? .14 + Math.random() * (.36 - this.diff * .08) : 0; }); this.ev('go'); } }
    for (const c of cars) { if (c.react > 0 && this.live) { c.react -= dt; if (c.react <= 0) c.hold = false; }
      // slipstream behind another car
      let ss = 0; for (const q of cars) if (q !== c) { let g = q.s - c.s; g = ((g + T.L * 1.5) % T.L) - T.L / 2; if (g > 4 && g < 48) ss = Math.max(ss, (1 - (g - 4) / 44) * sstep(2.6, .8, Math.abs(q.d - c.d)) * sstep(30, 55, c.speed || 0)); } c.slipstream = damp(c.slipstream, ss, 4, dt); }
    for (let i = 0; i < cars.length; i++) { const c = cars[i], human = i === 0 && !auto && this.mode === 'race' && !c.fin; let inp = human ? input : this.drv[i].update(T, cars, dt, this);
      if (this.mode === 'race' && !this.live && !human) inp = { steer: 0, thr: .35 + .3 * Math.sin(this.lt * 5 + i), brk: 0, rev: false };
      if (c.fin && this.mode === 'race') { inp.thr *= .55; if (c.speed > 48) inp.thr = 0; }
      const adv = c.step(T, inp, dt); c.ghost = Math.max(0, c.ghost - dt); if (c.speed > c.maxV) c.maxV = c.speed;
      if (c.wallHit) { if (c.wallHit.v > .6) this.ev('wall', { car: c, h: c.wallHit }); c.wallHit = null; }
      if (c.wantReset) this.resetCar(c);
      if (this.live) this.progress(c, adv, dt); }
    collideCars(cars, (a, b, v, x, z) => this.ev('hit', { a, b, v, x, z }));
    if (this.mode === 'race') this.rank();
  }
  progress(c, adv, dt) {
    const L = this.T.L; c.prog += adv; const o = c.o, along = (Math.sin(c.psi) * o.tx + Math.cos(c.psi) * o.tz); c.wrongT = along < -.3 && (c.vx > 4 ? true : c.wrongT > 0) ? c.wrongT + dt : 0; if (this.mode !== 'race') return;
    if (!c.fin) c.lapT = this.t - c.lapStart;
    const lap = Math.floor(c.prog / L) + 1; if (lap > (c.lap || 0) && !c.fin) {
      // interpolate the exact crossing time
      const over = (c.prog - (lap - 1) * L) / Math.max(5, c.speed), at = this.t - over;
      if (lap > 1) { const t = at - c.lapStart; c.laps.push(t); c.last = t; const pb = !c.best || t < c.best; if (pb) c.best = t; const fast = !this.fastest || t < this.fastest; if (fast) this.fastest = t; this.ev('lap', { car: c, t, fast, pb, lap }); c.lapStart = at; } else c.lapStart = 0;
      c.lap = lap; if (lap > this.laps) { c.lap = this.laps; c.fin = at; this.rank(); this.ev('finish', { car: c, pos: c.pos }); }
      else if (lap === this.laps && c.idx === 0) this.ev('final'); }
  }
  // Leaderboard with estimated times for cars still on the road.
  results() { const L = this.T.L, tot = this.laps * L; return this.order.map(c => { const est = c.fin || this.t + (tot - c.prog) / Math.max(20, c.prog / Math.max(1, this.t)); return { car: c, name: c.name, time: est, done: !!c.fin, best: c.best, pos: c.pos, maxV: c.maxV }; }); }
}
