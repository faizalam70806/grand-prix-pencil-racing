// ============================================================================
//  GFX — pencil textures, GLSL shaders, G-buffer renderer, shadows, particles
// ============================================================================
THREE.ColorManagement.enabled = false;
const V3 = THREE.Vector3;
const SUN = new V3(-.56, .52, -.64).normalize();
const FAR = 4200;

// Tileable value noise (period p).
function tnoise(x, y, p, seed) { const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const m = (a, b) => hash2(((a % p) + p) % p + seed * 131, ((b % p) + p) % p + seed * 57);
  return lerp(lerp(m(xi, yi), m(xi + 1, yi), fx), lerp(m(xi, yi + 1), m(xi + 1, yi + 1), fx), fy); }
// Release the 2D backing store once the texture lives on the GPU.
function freeCanvas(t) { t.onUpdate = () => { t.onUpdate = null; setTimeout(() => { t.image.width = t.image.height = 1; }, 0); }; return t; }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function texPaper() {
  const S = 512, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    let g = tnoise(u * 256, v * 256, 256, 1) * .34 + tnoise(u * 128, v * 128, 128, 2) * .34 + tnoise(u * 64, v * 48, 512, 3) * .0 + tnoise(u * 170, v * 70, 1e4, 4) * 0 + tnoise(u * 64, v * 64, 64, 3) * .2 + tnoise(u * 32, v * 128, 128, 5) * .12;
    d[i] = clamp((g - .5) * 1.75 + .5, 0, 1) * 255;
    d[i + 1] = (tnoise(u * 8, v * 8, 8, 6) * .6 + tnoise(u * 20, v * 20, 20, 7) * .4) * 255;
    d[i + 2] = (tnoise(u * 9, v * 9, 9, 8) * .62 + tnoise(u * 34, v * 34, 34, 9) * .38) * 255;
    d[i + 3] = (tnoise(u * 9, v * 9, 9, 10) * .62 + tnoise(u * 34, v * 34, 34, 11) * .38) * 255;
  }
  return dataTex(d, S);
}
function dataTex(d, S, aniso) { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso || 1; t.needsUpdate = true; return t; }
// Pencil strokes with priorities: thresholding by tone reveals more and more strokes.
function texHatch() {
  const S = 512, R = RNG(9), out = new Uint8Array(S * S * 4);
  const layer = (n, paint) => { const c = mkCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighten'; g.lineCap = 'round'; for (let i = 0; i < n; i++) paint(g, i / n); return g.getImageData(0, 0, S, S).data; };
  const wrap = (g, f) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { g.save(); g.translate(a * S, b * S); f(); g.restore(); } };
  const strokes = ang => (g, p) => { const x = R() * S, y = R() * S, L = 50 + R() * 130, a = ang + (R() - .5) * .16, v = Math.floor(40 + p * 215), bend = (R() - .5) * 12; const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.1 + R() * 1.5; wrap(g, () => { g.beginPath(); g.moveTo(x - dx, y - dy); g.quadraticCurveTo(x - dy / L * bend * 2, y + dx / L * bend * 2, x + dx, y + dy); g.stroke(); }); };
  const A = layer(1300, strokes(0)), B = layer(1300, strokes(Math.PI / 2 - .25));
  const C = layer(1500, (g, p) => { const v = Math.floor(70 + R() * 185), x = R() * S, y = R() * S, L = 60 + R() * 120, a = (R() - .5) * .2; g.globalCompositeOperation = 'source-over'; g.globalAlpha = .55; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 2 + R() * 3.5; wrap(g, () => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }); });
  const D = layer(520, (g, p) => { const v = Math.floor(40 + p * 215); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1.2 + R() * 1.3; const x = R() * S, y = R() * S, r = 7 + R() * 9, a0 = R() * TAU, dir = R() * TAU, n = 2 + R() * 3; wrap(g, () => { g.beginPath(); for (let q = 0; q <= n * 9; q++) { const t = q / 9 * TAU * .9 + a0, k = q * 1.4; const px = x + Math.cos(t) * r + Math.cos(dir) * k, py = y + Math.sin(t) * r * .8 + Math.sin(dir) * k; q ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }); });
  for (let i = 0; i < S * S; i++) { out[i * 4] = A[i * 4]; out[i * 4 + 1] = B[i * 4]; out[i * 4 + 2] = C[i * 4]; out[i * 4 + 3] = D[i * 4]; }
  return dataTex(out, S, 8);
}

// ---------------------------------------------------------------- atlas ------
// One shared sheet with every hand-lettered sign, number and advert.
const Atlas = {
  S: 2048, x: 4, y: 4, h: 0, map: {}, init() { this.c = mkCanvas(this.S, this.S); this.g = this.c.getContext('2d', { willReadFrequently: true }); },
  add(name, w, h, draw) { if (this.x + w + 4 > this.S) { this.x = 4; this.y += this.h + 6; this.h = 0; } const g = this.g; g.save(); g.translate(this.x, this.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore(); const S = this.S; this.map[name] = [this.x / S, 1 - (this.y + h) / S, (this.x + w) / S, 1 - this.y / S]; this.x += w + 6; this.h = Math.max(this.h, h); },
  tex() { const t = new THREE.CanvasTexture(this.c); t.premultiplyAlpha = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; return t; }
};
function sketchText(g, txt, x, y, size, col, font) { // lettering with doubled, slightly offset strokes
  g.font = `${size}px ${font || '"Cabin Sketch"'}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(txt, x, y); g.globalAlpha = .55; g.lineWidth = Math.max(1, size * .02); g.strokeStyle = col; g.strokeText(txt, x + size * .012, y - size * .01); g.globalAlpha = 1;
}
function buildAtlas() {
  Atlas.init(); const R = RNG(4);
  const board = (bg, fg, txt, stripe) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.globalAlpha = .16; g.strokeStyle = '#222'; g.lineWidth = 2; for (let i = -h; i < w; i += 7) { g.beginPath(); g.moveTo(i + R() * 4, h); g.lineTo(i + h + R() * 4, 0); g.stroke(); } g.globalAlpha = 1; if (stripe) { g.fillStyle = stripe; g.fillRect(0, h * .84, w, h * .16); } sketchText(g, txt, w / 2, h * (stripe ? .46 : .54), h * .72, fg); g.strokeStyle = '#2a2a30'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, h - 6); };
  const ads = [['#f7f4ea', '#c8241f', 'GRAPHITE GP'], ['#e23b2e', '#fff8e6', 'RED PENCIL'], ['#f6c71f', '#26262c', 'HB · 2B · 6B'], ['#2f62c9', '#ffffff', 'INKWELL OIL'], ['#f7f4ea', '#26262c', 'SKETCH TYRES'], ['#2c8a4b', '#fdfbe9', 'PAPER & CO'], ['#26262c', '#f6c71f', 'ERASER FUEL'], ['#f7f4ea', '#2f62c9', 'BLUE LINE']];
  ads.forEach((a, i) => Atlas.add('ad' + i, 500, 66, board(...a)));
  Atlas.add('gantry', 1500, 120, (g, w, h) => { board('#26262c', '#fdfbe9', 'GRAND  PRIX', '#d3291f')(g, w, h); for (let s = 0; s < 2; s++) for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) & 1 ? '#fdfbf0' : '#1d1d22'; g.fillRect(s ? w - 14 - 288 + i * 24 : 14 + i * 24, 8 + j * 23, 24, 23); } });
  Atlas.add('bridge', 1100, 110, board('#f6c71f', '#26262c', 'PENCIL  RACING', '#26262c'));
  Atlas.add('bridge2', 900, 110, board('#d3291f', '#fffaf0', 'HILLTOP CAROUSEL'));
  Atlas.add('pit', 700, 90, board('#f7f4ea', '#26262c', 'PIT LANE', '#d3291f'));
  Atlas.add('tower', 200, 200, (g, w, h) => { board('#f7f4ea', '#26262c', '')(g, w, h); sketchText(g, 'RACE', w / 2, 66, 62, '#d3291f'); sketchText(g, 'CONTROL', w / 2, 132, 44, '#26262c'); });
  [150, 100, 50].forEach(n => Atlas.add('b' + n, 130, 130, (g, w, h) => { g.fillStyle = '#fdfbf0'; g.fillRect(0, 0, w, h); sketchText(g, '' + n, w / 2, h * .54, 70, '#1d1d22'); g.strokeStyle = '#d3291f'; g.lineWidth = 9; g.strokeRect(5, 5, w - 10, h - 10); }));
  const num = (name, n, c) => Atlas.add(name, 150, 150, (g, w, h) => { sketchText(g, n, w / 2, h * .54, 140, c); });
  num('n0', '7', '#fffdf2'); num('n1', '22', '#1f3f9e'); num('n2', '5', '#1b1b20'); num('n0b', '7', '#c21f1b'); num('n1b', '22', '#fdfdfd'); num('n2b', '5', '#f9cf22');
  const word = (name, t, c) => Atlas.add(name, 420, 80, (g, w, h) => sketchText(g, t, w / 2, h * .55, 74, c)); word('w0', 'RED PENCIL', '#fff3c9'); word('w1', 'BLUE LINE', '#1f3f9e'); word('w2', 'ERASER', '#f9cf22'); word('w0b', 'GRAPHITE', '#b51d18'); word('w1b', 'INKWELL', '#fdfdfd'); word('w2b', 'HB·2B·6B', '#1b1b20');
  Atlas.add('tyre', 420, 60, (g, w, h) => sketchText(g, 'SKETCH  TYRES', w / 2, h * .55, 54, '#f3e9c8'));
  Atlas.add('chk', 128, 96, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) & 1 ? '#fdfbf0' : '#1d1d22'; g.fillRect(i * 16, j * 16, 16, 16); } });
  return Atlas.tex();
}

// ------------------------------------------------------------ sky artwork ----
const pstroke = (g, x0, y0, x1, y1, R, j) => { g.beginPath(); g.moveTo(x0 + (R() - .5) * j, y0 + (R() - .5) * j); g.quadraticCurveTo((x0 + x1) / 2 + (R() - .5) * j * 2, (y0 + y1) / 2 + (R() - .5) * j * 2, x1 + (R() - .5) * j, y1 + (R() - .5) * j); g.stroke(); };
function texHorizon(maxW) { // mountains and city skyline panorama
  const W = Math.min(8192, maxW), H = Math.round(W * 30 / 360), c = mkCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }), R = RNG(21), q = W / 8192, base = H * (26 / 30); g.lineCap = 'round'; g.lineJoin = 'round';
  const ridge = (seed, amp, freq, lift) => x => { const u = x / W; let h = 0, a = 1, n = 0, f = freq; for (let o = 0; o < 5; o++) { h += a * (1 - Math.abs(tnoise(u * f, seed, f, seed + o) * 2 - 1)); n += a; a *= .5; f *= 2; } return base - (Math.pow(h / n, 2.1) * amp + lift) * q; };
  const range = (fn, fill, stroke, snow, dens) => {
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 4) g.lineTo(x, fn(x)); g.lineTo(W, H); g.closePath(); g.globalAlpha = 1; g.fillStyle = '#fdfbf4'; g.fill(); g.globalAlpha = .55; g.fillStyle = fill; g.fill();
    // slope hatching follows the fall line
    for (let i = 0; i < dens; i++) { const x = R() * W, y0 = fn(x), sl = fn(x + 8 * q) - fn(x - 8 * q), y = y0 + Math.pow(R(), 1.5) * (base - y0); const L = (14 + R() * 34) * q, dir = sl > 0 ? 1 : -1; if (y < y0 + snow * q && R() < .8) continue; g.globalAlpha = sl > 0 ? .42 : .16; g.strokeStyle = stroke; g.lineWidth = (1.1 + R() * 1.3) * q; pstroke(g, x, y, x + dir * L * .62, y + L, R, 3 * q); }
    if (snow) for (let x = 0; x < W; x += 5 * q) { const y0 = fn(x); if (y0 < base - 150 * q) { g.globalAlpha = .85; g.strokeStyle = '#fffefa'; g.lineWidth = 5 * q; pstroke(g, x, y0 + 4 * q, x + (R() - .5) * 8 * q, y0 + (20 + R() * snow) * q, R, 3 * q); } }
    for (let p = 0; p < 3; p++) { g.globalAlpha = .62 - p * .16; g.strokeStyle = '#33343c'; g.lineWidth = (2.1 - p * .4) * q; g.beginPath(); for (let x = 0; x <= W; x += 6) { const y = fn(x) + (vnoise(x * .05 + p * 99, p) - .5) * 5 * q; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  };
  range(ridge(3, 420, 9, 30), '#c3cfe6', '#6f83b8', 62, 9000);
  range(ridge(5, 250, 14, 20), '#a9bfd8', '#5575a6', 0, 9000);
  // city skyline
  const cx = W * .30, cw = W * .13; for (let L = 0; L < 2; L++) for (let i = 0; i < 46; i++) { const x = cx + (R() - .5) * cw * (1 + L * .25), mid = 1 - Math.abs(x - cx) / cw * 1.6, w = (18 + R() * 34) * q, h = (45 + R() * 90 + Math.max(0, mid) * 190 * Math.pow(R(), 1.4)) * q * (L ? .72 : 1), y = base - h; const col = ['#b9c3d3', '#d9c7b0', '#c9b3b8', '#aebfc6', '#cfd2c2'][Math.floor(R() * 5)];
    g.globalAlpha = 1; g.fillStyle = '#fbf8ef'; g.fillRect(x, y, w, h + 40); g.globalAlpha = .75; g.fillStyle = col; g.fillRect(x, y, w, h + 40); g.strokeStyle = '#4a4d59'; g.globalAlpha = .35; g.lineWidth = 1.2 * q; for (let k = 0; k < h; k += 5 * q) pstroke(g, x + w * .55, y + k + 5 * q, x + w, y + k, R, 1.5 * q); g.globalAlpha = .55; for (let a = 5 * q; a < w - 5 * q; a += 7 * q) for (let b = 8 * q; b < h; b += 10 * q) if (R() < .75) { g.fillStyle = R() < .25 ? '#f1c94a' : '#55617a'; g.fillRect(x + a, y + b, 3 * q, 4.5 * q); }
    g.strokeStyle = '#2d2e36'; g.globalAlpha = .8; g.lineWidth = 1.7 * q; pstroke(g, x, base, x, y, R, 2 * q); pstroke(g, x, y, x + w, y, R, 2 * q); pstroke(g, x + w, y, x + w, base, R, 2 * q); if (R() < .22) pstroke(g, x + w / 2, y, x + w / 2, y - 34 * q, R, 2 * q); }
  // near wooded hills
  range(ridge(8, 120, 22, 18), '#a8c08a', '#5e8450', 0, 11000);
  const nh = ridge(8, 120, 22, 18); g.strokeStyle = '#47663c'; for (let x = 0; x < W; x += 8 * q) { g.globalAlpha = .5; g.lineWidth = 1.5 * q; const y = nh(x), r = (5 + R() * 6) * q; g.beginPath(); g.arc(x, y + 1, r, Math.PI, TAU); g.stroke(); }
  // dissolve into the paper at the bottom edge
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return freeCanvas(t);
}
function texClouds(maxW) {
  const W = Math.min(6144, maxW), H = Math.round(W / 6), c = mkCanvas(W, H), g = c.getContext('2d', { willReadFrequently: true }), R = RNG(5), q = W / 6144; g.lineCap = 'round';
  // loose blue sky strokes
  for (let i = 0; i < 5200; i++) { const y = Math.pow(R(), .8) * H * .93, x = R() * W, L = (70 + R() * 170) * q; g.globalAlpha = .10 + .20 * (1 - y / H); g.strokeStyle = ['#7db4e2', '#8fc2ea', '#6aa5da'][i % 3]; g.lineWidth = (3 + R() * 5) * q; pstroke(g, x, y, x + L, y - L * .22, R, 8 * q); }
  for (let i = 0; i < 26; i++) { const x = (i + R() * .7) / 26 * W, y = H * (.28 + R() * .50), s = (55 + R() * 85) * q * (.6 + .7 * (1 - y / H)), n = 5 + Math.floor(R() * 4), bl = []; for (let k = 0; k < n; k++) { const u = (k / (n - 1) - .5) * 2; bl.push([x + u * s * 1.9, y - (1 - u * u) * s * .62 * (.6 + R() * .6), s * (.42 + .38 * (1 - u * u) + R() * .12)]); }
    for (const o of [-W, 0, W]) { if (x + o < -s * 4 || x + o > W + s * 4) continue; g.save(); g.translate(o, 0);
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1; g.beginPath(); bl.forEach(b => { g.moveTo(b[0] + b[2], b[1]); g.arc(b[0], b[1], b[2], 0, TAU); }); g.rect(x - s * 1.9, y - s * .3, s * 3.8, s * .55); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fffefa'; g.fill();
      g.globalCompositeOperation = 'source-over'; g.save(); g.clip(); g.strokeStyle = '#93a3bd'; for (let k = 0; k < 60; k++) { g.globalAlpha = .28; g.lineWidth = 2.4 * q; const a = x + (R() - .5) * s * 4, b = y + s * .24 - R() * R() * s * .75; pstroke(g, a, b, a + s * .5, b - s * .24, R, 4 * q); } g.restore();
      g.strokeStyle = '#3c3f4a'; for (let p = 0; p < 2; p++) { g.globalAlpha = .75 - p * .3; g.lineWidth = (3 - p) * q; bl.forEach((b, k) => { const e = .18 * (R() - .5); g.beginPath(); g.arc(b[0] + (R() - .5) * 5 * q, b[1] + (R() - .5) * 5 * q, b[2], Math.PI * (k === 0 ? .75 : 1.12) + e, Math.PI * (k === bl.length - 1 ? 2.25 : 1.88) + e); g.stroke(); }); pstroke(g, x - s * 2.0, y + s * .25, x + s * 2.0, y + s * .25, R, 8 * q); }
      g.restore(); } }
  // birds
  g.strokeStyle = '#30323a'; g.lineWidth = 2.6 * q; for (let i = 0; i < 26; i++) { const x = W * (.1 + Math.floor(i / 9) * .33) + R() * 210 * q, y = H * (.62 + R() * .12), s = (8 + R() * 8) * q; g.globalAlpha = .8; g.beginPath(); g.moveTo(x - s, y - s * .5); g.quadraticCurveTo(x - s * .4, y - s * .8, x, y); g.quadraticCurveTo(x + s * .4, y - s * .8, x + s, y - s * .5); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = false; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return freeCanvas(t);
}
function texSun() {
  const S = 512, c = mkCanvas(S, S), g = c.getContext('2d'), R = RNG(3), o = S / 2, r = 92; g.lineCap = 'round';
  g.fillStyle = '#ffd42e'; g.beginPath(); g.arc(o, o, r, 0, TAU); g.fill(); g.save(); g.clip(); g.strokeStyle = '#f39a1c'; for (let i = 0; i < 46; i++) { g.globalAlpha = .4; g.lineWidth = 4; const y = o - r + i * 4.2; pstroke(g, o - r, y + 40, o + r, y - 40, R, 9); } g.restore();
  g.strokeStyle = '#33343c'; for (let p = 0; p < 3; p++) { g.globalAlpha = .6; g.lineWidth = 3; g.beginPath(); for (let a = 0; a <= 40; a++) { const t = a / 38 * TAU + p, rr = r + Math.sin(t * 3 + p * 2) * 3 + (R() - .5) * 2; a ? g.lineTo(o + Math.cos(t) * rr, o + Math.sin(t) * rr) : g.moveTo(o + Math.cos(t) * rr, o + Math.sin(t) * rr); } g.stroke(); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, l = i & 1 ? 48 : 88; for (let p = 0; p < 3; p++) { g.globalAlpha = .85; g.strokeStyle = p === 2 ? '#33343c' : '#f5b021'; g.lineWidth = p === 2 ? 2.4 : 7; const b = a + (R() - .5) * .05; pstroke(g, o + Math.cos(b) * (r + 20), o + Math.sin(b) * (r + 20), o + Math.cos(b) * (r + 20 + l), o + Math.sin(b) * (r + 20 + l), R, 5); } }
  const t = new THREE.CanvasTexture(c); t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// ---------------------------------------------------------------- shaders ----
const U = { tHatch: { value: null }, tPaper: { value: null }, tAtlas: { value: null }, tHor: { value: null }, tCloud: { value: null }, tSun: { value: null }, tS0: { value: null }, tS1: { value: null }, uS0: { value: new THREE.Matrix4() }, uS1: { value: new THREE.Matrix4() }, uSun: { value: SUN }, uPx: { value: .001 }, uTime: { value: 0 }, uCam: { value: new V3() } };
const GLSL_COMMON = `
precision highp float; precision highp sampler2D;
uniform sampler2D tHatch, tPaper, tS0, tS1; uniform mat4 uS0, uS1; uniform vec3 uSun, uCam; uniform float uPx, uTime;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
// Strokes are attached to surfaces; octaves cross-fade so they keep a constant width on paper.
vec4 hatch(vec2 p, float px){
  float l=log2(px*720.), l0=floor(l), f=l-l0; float a=exp2(-l0), b=a*.5; vec2 dx=dFdx(p), dy=dFdy(p);
  return mix(textureGrad(tHatch,p*a,dx*a,dy*a), textureGrad(tHatch,p*b+.37,dx*b,dy*b), smoothstep(.15,.85,f)); }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
vec2 planar(vec3 p, vec3 n){ vec3 a=abs(n); vec2 q = a.y>a.x&&a.y>a.z ? p.xz : (a.x>a.z ? p.zy : p.xy); return rot(q,.62); }
float smap(sampler2D t, vec4 h, float tx, float bias){ vec3 c=h.xyz*.5+.5; if(c.x<.002||c.y<.002||c.x>.998||c.y>.998||c.z>1.) return 1.; c.z-=bias; float s=0.; vec2 o=vec2(tx,tx);
  s+=step(c.z,texture(t,c.xy+o*vec2(-.7,-.35)).r); s+=step(c.z,texture(t,c.xy+o*vec2(.7,.35)).r); s+=step(c.z,texture(t,c.xy+o*vec2(-.35,.7)).r); s+=step(c.z,texture(t,c.xy+o*vec2(.35,-.7)).r); return s*.25; }
float shadowAt(vec3 w, vec3 n){ return min(smap(tS0,uS0*vec4(w+n*.45,1.),1.3/float(textureSize(tS0,0).x),.0006), smap(tS1,uS1*vec4(w+n*.05,1.),1./1024.*1.2,.0012)); }
void pencil(vec3 c, vec3 wn, vec3 wp, vec4 h, float id, float z, float emis, vec3 vn, float str){
  float nl=dot(wn,uSun), sh=nl>0.?shadowAt(wp,wn):0.; float lit=max(nl,0.)*sh;
  float t=clamp(.26+.17*wn.y+.70*lit+.05*dot(wn,normalize(uCam-wp)),0.,1.); t=mix(t,1.,emis);
  float fog=1.-exp(-z/1500.), d=1.-t;
  vec3 col=c*mix(vec3(.60,.62,.74),vec3(1.06,1.04,.98),t);
  float cov=mix(1.05,.80,t); cov*=mix(1.,.58+.62*h.b,.55*str*(1.-emis)); cov*=1.-.42*fog;
  float g1=smoothstep(1.12-d*1.05,1.30-d*1.05,h.r+.12), g2=smoothstep(1.42-d*1.12,1.62-d*1.12,h.g+.12);
  float g=(g1*.62+g2*.55)*str*(1.-.85*fog)*(1.-emis);
  col=mix(col,vec3(.74,.82,.92),fog*.62);
  o0=vec4(clamp(col,0.,1.),clamp(cov,0.,1.)); o1=vec4(vn.xy*.5+.5,id,clamp(g,0.,1.)); }
`;
const VERT = `
precision highp float;
in float aId; out vec3 vP,vN,vW,vWN,vC,vVN; out float vId,vZ,vE; uniform float uTime; 
#ifdef USE_MAP2
out vec2 vUv;
#endif
#ifdef ROAD
in vec4 aRd; in float aLn; out vec4 vRd; out float vLn; out vec2 vUv;
#endif
void main(){
  vec3 p=position; vec3 n=normal; vC=color; vId=aId; vE=0.;
#ifdef FLAG
  { float k=uv.x; float ph=uTime*7.; 
  #ifdef USE_INSTANCING
   ph+=instanceMatrix[3].x*.7+instanceMatrix[3].z*.4;
  #endif
   p.z+=sin(k*7.-ph)*.22*k*FLAG; p.y+=cos(k*5.-ph*.8)*.09*k*FLAG; n=normalize(vec3(-cos(k*7.-ph)*.9*k,0.,1.)); }
#endif
#ifdef USE_INSTANCING
  mat4 im=instanceMatrix;
  #ifdef CROWD
   float ph=fract(sin(dot(im[3].xz,vec2(12.99,78.2)))*4375.5); p.y+=abs(sin(uTime*(3.+ph*3.)+ph*20.))*.16*step(.35,ph); if(p.y>1.02 && abs(p.x)>.2) p.x+=sin(uTime*9.+ph*30.)*.10;
  #endif
  vec4 wp=im*vec4(p,1.); vN=normalize(mat3(im)*n); 
  vId=fract(aId+fract(sin(dot(im[3].xz,vec2(3.17,7.31)))*917.3)*.97);
  #ifdef USE_INSTANCING_COLOR
   if(color.r<0.) vC=instanceColor; else vC=color; 
   #ifdef TINT
    vC=color*instanceColor;
   #endif
  #endif
#else
  vec4 wp=vec4(p,1.); vN=n;
#endif
  vP=wp.xyz; vec4 w=modelMatrix*wp; vW=w.xyz; vWN=normalize(mat3(modelMatrix)*vN); if(vC.r>1.05){ vE=1.; vC-=1.; }
  vVN=normalize(mat3(viewMatrix)*vWN);
#if defined(USE_MAP2)
  vUv=uv;
#endif
#ifdef ROAD
  vRd=aRd; vLn=aLn; vUv=uv;
#endif
  vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v;
}`;
const FRAG = GLSL_COMMON + `
in vec3 vP,vN,vW,vWN,vC,vVN; in float vId,vZ,vE;
#ifdef USE_MAP2
in vec2 vUv; uniform sampler2D tAtlas;
#endif
#ifdef ROAD
in vec4 vRd; in float vLn; in vec2 vUv;
#endif
void main(){
  vec3 n=normalize(vWN), hn=normalize(vN), vn=normalize(vVN); if(!gl_FrontFacing){ n=-n; hn=-hn; vn=-vn; }
  float px=max(vZ,.25)*uPx; vec3 c=vC; float id=vId, str=1.;
#ifdef ROAD
  float d=vUv.x, s=vUv.y, ad=abs(d), k=d>0.?vRd.x:vRd.y, gv=d>0.?vRd.z:vRd.w; vec4 h=hatch(vec2(s,d),px*1.25); float aa=clamp(fwidth(d)*.75,.01,.6);
  float nz=texture(tPaper,vP.xz*.021).g-.5; vec2 cz=vP.xz*.35;
  float e=ad-${HW.toFixed(2)};
  if(e<0.){ c=vec3(.575,.585,.625); id=.10; float rb=exp(-pow((d-vLn)/1.9,2.)); c*=1.-.24*rb; c+=nz*.06; str=.9;
    float ln=smoothstep(.40,.40-aa,-e)*smoothstep(.12-aa,.12,-e); c=mix(c,vec3(1.),ln*.92);
    float s0=s; if(s0<2.4){ float ck=mod(floor(d/.8)+floor(s0/.8),2.); c=mix(vec3(.13),vec3(1.),ck); str=.35; id=.13; }
    float bs=${TRACK_LEN.toFixed(1)}-s; if(bs<34. && bs>2.){ float gi=floor((bs-3.)/9.), gp=mod(bs-3.,9.); float sd=mod(gi,2.)<.5?2.9:-2.9; float lx=abs(d-sd); if(gi<3.&&((gp<.22&&lx<1.5)||(gp<1.6&&lx>1.32&&lx<1.5))) c=vec3(1.); }
    // patched, cracked tarmac pencil marks
    float ptc=step(.66,texture(tPaper,vec2(s*.0065,d*.011)).g); c*=1.-.07*ptc;
  } else if(e<${KERB_W.toFixed(2)} && k>.5){ float st=mod(floor(s/1.75),2.); c=st<.5?vec3(.90,.15,.12):vec3(1.,.99,.96); id=.22; str=.6; }
  else if(e<.42){ c=vec3(.66,.66,.66); id=.10; }
  else if(gv>.42 && e>2.7+nz*2.2){ h=hatch(vP.xz,px); c=vec3(.93,.80,.53)+nz*.10; id=.31; float dt=texture(tPaper,vP.xz*.37).r; h.r=max(h.r*.8,step(.80,dt)*1.1); h.r+=.12*step(.76,dt)/(1.+vZ*.03); }
  else { h=hatch(rot(vP.xz,.5),px); float mw=step(.5,fract(s/22.)); c=mix(vec3(.52,.73,.33),vec3(.60,.79,.38),mw); c+=nz*.12; id=.45; h.r=mix(h.r,h.a,.5); }
  pencil(c,n,vW,h,id,vZ,0.,vn,str);
#else
 #ifdef USE_MAP2
  vec4 m=texture(tAtlas,vUv); if(m.a<.4) discard; c=m.rgb*(vC.r<.99?vC:vec3(1.)); 
 #endif
 #ifdef TERRAIN
  float nz=texture(tPaper,vP.xz*.0021).g-.5, n2=texture(tPaper,vP.xz*.013).g-.5; vec4 h=hatch(rot(vP.xz,.5),px); h.r=mix(h.r,h.a,.45); c+=nz*vec3(.20,.10,.05)+n2*.09; str=.9;
 #else
  vec4 h=hatch(planar(vP,hn),px);
 #endif
 #ifdef FOLIAGE
  h.r=mix(h.r,h.a,.8); str=1.15;
 #endif
 #ifdef USE_MAP2
  str=.45;
 #endif
  pencil(c,n,vW,h,id,vZ,vE,vn,str);
#endif
}`;
const DOME_V = `out vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww*vec4(1.,1.,.9999995,1.); }`;
const DOME_F = `precision highp float; precision highp sampler2D; in vec3 vD; uniform sampler2D tHor,tCloud,tSun,tHatch; uniform vec3 uSun; uniform float uTime; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
vec4 over(vec4 a, vec4 b){ float al=b.a+a.a*(1.-b.a); return vec4(al>0.?(b.rgb*b.a+a.rgb*a.a*(1.-b.a))/al:vec3(1.),al); }
void main(){ vec3 d=normalize(vD); float az=atan(d.x,d.z)/6.2831853, el=degrees(asin(clamp(d.y,-1.,1.))); vec4 c=vec4(.64,.82,.97,mix(.34,.62,smoothstep(4.,50.,el)));
  vec2 g1=vec2(dFdx(az),dFdy(az)); g1-=floor(g1+.5);
  vec2 cu=vec2(az+uTime*.00045,(el-3.)/60.); if(cu.y>0.&&cu.y<1.){ vec4 t=textureGrad(tCloud,cu,vec2(g1.x,dFdx(el)/60.),vec2(g1.y,dFdy(el)/60.)); t.a*=smoothstep(0.,.05,cu.y)*smoothstep(1.,.9,cu.y); c=over(c,t); }
  vec3 sx=normalize(cross(vec3(0,1,0),uSun)), sy=cross(uSun,sx); float dz=dot(d,uSun); if(dz>.5){ vec2 q=vec2(dot(d,sx),dot(d,sy))/dz; float a=sin(uTime*.12)*.10; q=mat2(cos(a),-sin(a),sin(a),cos(a))*q; vec2 su=q/.40+.5; if(all(greaterThan(su,vec2(0.)))&&all(lessThan(su,vec2(1.)))){ vec4 t=texture(tSun,su); c=over(c,t); } }
  vec2 hu=vec2(az,(el+4.)/30.); if(hu.y<1.&&hu.y>-.5){ vec4 t=textureGrad(tHor,vec2(hu.x,clamp(hu.y,.01,1.)),vec2(g1.x,dFdx(el)/30.),vec2(g1.y,dFdy(el)/30.)); t.a*=.86; c=over(c,t); }
  o0=c; o1=vec4(.5,.5,0.,0.); }`;
const PART_V = `precision highp float; in vec3 iPos,iVel; in vec4 iA; in vec3 iCol; out vec2 vQ; out vec4 vA; out vec3 vCol; out float vZ;
void main(){ vQ=position.xy; vA=iA; vCol=iCol; vec4 v=viewMatrix*vec4(iPos,1.); 
 if(iA.y<1.5||iA.y>3.5){ float c=cos(iA.w),s=sin(iA.w); vec2 q=mat2(c,s,-s,c)*position.xy; v.xy+=q*iA.x*(iA.y<1.5?smoothstep(1.6,5.2,-v.z):1.); }
 else { vec3 ve=mat3(viewMatrix)*iVel; vec4 e=viewMatrix*vec4(iPos-iVel*(iA.y<2.5?.022:.035),1.); vec2 a=normalize((v.xy/max(.1,-v.z)-e.xy/max(.1,-e.z))+vec2(1e-6,1e-6)); vec4 b=mix(e,v,position.y*.5+.5); b.xy+=vec2(-a.y,a.x)*position.x*iA.x*max(1.,-v.z*.05); v=b; }
 vZ=-v.z; gl_Position=projectionMatrix*v; if(iA.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }`;
// iA: size, type (0 smoke, 1 dust, 2 spark, 3 debris, 4 flame), life 0..1, rotation
const PART_F = `precision highp float; precision highp sampler2D; uniform sampler2D tHatch,tPaper; in vec2 vQ; in vec4 vA; in vec3 vCol; in float vZ; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
void main(){ float r=length(vQ), id=fract(vA.w*.37+.51); vec3 c=vCol; float cov=.8,g=0.;
 if(vA.y<1.5){ float a=atan(vQ.y,vQ.x); float w=.80+.13*sin(a*5.+vA.w*7.)+.05*sin(a*9.+vA.w*3.); vec4 h=texture(tHatch,vQ*.23+vA.w); float lim=w*(1.-.15*vA.z); if(r>lim) discard; if(h.a<vA.z*1.05-.12) discard; cov=.62*(1.-vA.z*.6); g=smoothstep(.72,.95,h.r)*.45*step(.1,-vQ.y+.3)*(1.-vA.z); if(r>lim-.09) g=max(g,.55*(1.-vA.z)); id=.0; }
 else if(vA.y<3.5){ if(abs(vQ.x)>1.-.8*(1.-(vQ.y*.5+.5))) discard; cov=1.; id=.9; }
 else { float y=vQ.y*.5+.5; float w=sin(3.14*pow(y,.6))*.62*(1.-y*.35); if(abs(vQ.x)>w) discard; c=mix(vec3(1.,.93,.35),vec3(.96,.36,.10),smoothstep(.2,.9,abs(vQ.x)/max(w,.01)*.8+y*.35)); cov=1.; id=.93; }
 o0=vec4(c,cov); o1=vec4(.5,.5,id,g); }`;
const SKID_V = `precision highp float; in float aA; out float vA; out vec3 vW; out float vZ; void main(){ vA=aA; vW=position; vec4 v=viewMatrix*vec4(position,1.); vZ=-v.z; gl_Position=projectionMatrix*v; }`;
const SKID_F = GLSL_COMMON + `in float vA; in vec3 vW; in float vZ; void main(){ vec4 h=hatch(rot(vW.xz,.2),max(vZ,.3)*uPx); if(h.b*.5+h.r*.6<1.-vA*.85) discard; o0=vec4(.26,.26,.29,.85); o1=vec4(.5,.9,.10,.35); }`;
const COMP_F = `precision highp float; precision highp sampler2D;
uniform sampler2D t0,t1,tD,tPaper; uniform vec2 uRes; uniform float uK,uNear,uFar,uBoil,uSpeed,uLines,uFade; uniform vec2 uVP; in vec2 vUv; out vec4 col;
float iz(vec2 u){ return (1.-texture(tD,u).r*(uFar-uNear)/uFar)/uNear; }
float hash(float n){ return fract(sin(n*127.1)*43758.5453); }
float edge(vec2 u, vec2 r, float near){ float c=iz(u); vec4 g=texture(t1,u); vec2 X=vec2(r.x,0.),Y=vec2(0.,r.y); vec2 a=u+X,b=u-X,e=u+Y,f=u-Y; float za=iz(a),zb=iz(b),ze=iz(e),zf=iz(f);
  float m=max(c,max(max(za,zb),max(ze,zf)))+1e-5; float dl=max(abs(za+zb-2.*c),abs(ze+zf-2.*c))/m; float E=smoothstep(.022,.10,dl);
  vec4 ga=texture(t1,a),gb=texture(t1,b),ge=texture(t1,e),gf=texture(t1,f); 
  float nd=max(distance(ga.xy,gb.xy),distance(ge.xy,gf.xy)); E=max(E,smoothstep(.16,.42,nd)*.8);
  float i=step(.006,abs(ga.z-gb.z))+step(.006,abs(ge.z-gf.z)); E=max(E,i*.55*near); return E; }
void main(){
  vec2 pc=gl_FragCoord.xy/uK; // css pixels
  vec2 bo=vec2(hash(uBoil),hash(uBoil+7.3)); vec4 w1=texture(tPaper,pc/760.+floor(bo*3.)*.21), w2=texture(tPaper,pc/540.+.4+bo*.35), pg=texture(tPaper,pc/420.);
  vec2 j1=(w1.ba-.5)*5.4+(w2.ab-.5)*1.3, j2=(w2.ba-.5)*8.6; vec2 q=uK/uRes; vec2 u1=vUv+j1*q, u2=vUv+j2*q, uc=vUv+(j1*.35+(w2.ab-.5)*3.)*q;
  float z=1./max(iz(u1),1e-5), nr=1.-.72*smoothstep(50.,520.,z);
  float press=.62+.75*(w1.g-.2);
  float e1=edge(u1,q*1.05,nr)*mix(1.,.55,smoothstep(150.,1500.,z)); float e2=edge(u2,q*.8,nr*.6)*.42*(1.-smoothstep(60.,420.,z));
  vec4 a=texture(t0,uc); float g=texture(t1,uc).a; float grain=pg.r;
  // squared notebook paper
  vec3 paper=vec3(.985,.972,.935)-(grain-.5)*.055-(pg.g-.5)*.03; vec2 gp=(pc+(w1.ba-.5)*2.2)/30.; vec2 gd=abs(fract(gp)-.5); float gl=smoothstep(.5-.034,.5-.008,max(gd.x,gd.y)); vec3 grid=vec3(.60,.76,.93);
  // the drawing is left unfinished around the page border
  vec2 b=min(vUv,1.-vUv)*uRes/uK; float bd=min(b.x,b.y)+ (w1.b-.5)*34.+(w2.g-.5)*22.; float page=smoothstep(2.,20.,bd);
  float cov=a.a*mix(.0,1.,page); float pig=smoothstep(grain*.80-.40,grain*.80+.30,cov*1.18-.10)*min(1.,cov*1.25);
  vec3 c=paper; c=mix(c,mix(c*grid,grid,.25),gl*(.62-.34*pig)); c*=mix(vec3(1.),a.rgb,pig);
  float gh=g*page*smoothstep(.95,.30,grain-.18*g); vec3 lead=vec3(.19,.19,.225); c=mix(c,lead,gh*.60);
  float l=clamp(max(e1*press*1.12,e2*press),0.,1.)*page; l*=smoothstep(1.12,.42,grain+(1.-l)*.45); c=mix(c,lead*.85,l*uLines*.96);
  // speed lines
  if(uSpeed>.01){ vec2 d=(vUv-uVP)*vec2(uRes.x/uRes.y,1.); float r=length(d), an=atan(d.y,d.x)*42.; float k=floor(an), h1=hash(k+uBoil*13.7), h2=hash(k*3.1+uBoil*5.9), h3=hash(k*7.7+uBoil*2.3); float st=.34+h2*.42, ln=.18+h3*.42; float t=(r-st)/ln; float wd=abs(fract(an)-.5-(h3-.5)*.6)*r/42.*uRes.y/uK; float on=step(1.-uSpeed*.52,h1)*step(0.,t)*step(t,1.); float ink=on*smoothstep(2.5*(1.-t*.4)+.3,.5,wd)*sin(3.14*clamp(t,0.,1.)); c=mix(c,mix(lead,vec3(1.),step(.62,h2)),ink*.85*smoothstep(1.1,.35,grain)*page); }
  c=mix(c,paper,uFade); col=vec4(c,1.); }`;

// --------------------------------------------------------------- renderer ----
const Gfx = {
  init(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    if (!r.capabilities.isWebGL2 && r.capabilities.isWebGL2 !== undefined) throw new Error('WebGL2 required');
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false; r.info.autoReset = false; this.maxTex = Math.min(r.capabilities.maxTextureSize, this.lite ? 4096 : 8192);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = true; this.cam = new THREE.PerspectiveCamera(60, 1, .12, FAR);
    this.q = 1; this.dpr = 1; this.mats = {};
    this.compMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, vertexShader: 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: COMP_F, uniforms: { t0: { value: null }, t1: { value: null }, tD: { value: null }, tPaper: U.tPaper, uRes: { value: new THREE.Vector2() }, uK: { value: 1 }, uNear: { value: .12 }, uFar: { value: FAR }, uBoil: { value: 0 }, uSpeed: { value: 0 }, uLines: { value: 1 }, uFade: { value: 0 }, uVP: { value: new THREE.Vector2(.5, .5) } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.compScene = new THREE.Scene(); const tri = new THREE.Mesh(g, this.compMat); tri.frustumCulled = false; this.compScene.add(tri); this.compCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.depthMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main(){ vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\n p=instanceMatrix*p;\n#endif\n gl_Position=projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'precision mediump float; out vec4 c; void main(){ c=vec4(1.); }' });
    const sm = S => { const t = new THREE.WebGLRenderTarget(S, S, { depthTexture: new THREE.DepthTexture(S, S, 1012 /* UnsignedShort */), generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat }); return t; };
    this.sm0 = sm(Math.min(this.lite ? 2048 : 4096, this.maxTex)); this.sm1 = sm(1024); U.tS0.value = this.sm0.depthTexture; U.tS1.value = this.sm1.depthTexture;
  },
  mat(defs = {}, opt = {}) { const key = JSON.stringify([defs, opt]); if (this.mats[key]) return this.mats[key]; return this.mats[key] = new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexColors: true, defines: defs, uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.FrontSide }, opt)); },
  dome() { const n = 24, m = 12, pos = [], idx = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = i / n * TAU, e = lerp(-.5, Math.PI / 2, j / m); pos.push(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); if (i < n && j < m) { const q = j * (n + 1) + i; idx.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); const me = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: DOME_V, fragmentShader: DOME_F, side: THREE.DoubleSide, depthWrite: false })); me.frustumCulled = false; me.renderOrder = 100; this.scene.add(me); },
  // After the browser drops the WebGL context: three.js re-uploads geometry, we redraw what was freed.
  restore() { U.tHor.value = texHorizon(this.maxTex); U.tCloud.value = texClouds(this.maxTex); this.bakeStatic(...this.baked); this.resize(innerWidth, innerHeight, true); },
  resize(w, h, force) {
    if (!this.r || this.lost || w < 2 || h < 2) return;
    const k = this.dpr * this.q, W = Math.max(320, Math.round(w * k)), H = Math.max(180, Math.round(h * k)); if (!force && this.W === W && this.H === H) return; this.W = W; this.H = H; this.cssW = w; this.cssH = h; this.k = W / w;
    const cw = Math.round(w * this.dpr), ch = Math.round(h * this.dpr); this.r.setPixelRatio(1); if (this.cw !== cw || this.ch !== ch || force) { this.cw = cw; this.ch = ch; this.r.setSize(cw, ch, false); } if (this.rt) { this.rt.depthTexture.dispose(); this.rt.dispose(); }
    this.rt = new THREE.WebGLRenderTarget(W, H, { count: 2, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter; const u = this.compMat.uniforms; u.t0.value = this.rt.textures[0]; u.t1.value = this.rt.textures[1]; u.tD.value = this.rt.depthTexture; u.uRes.value.set(cw, ch); u.uK.value = cw / w; this.cam.aspect = w / h;
  },
  shadowPass(rt, cam, layer, uni) { const r = this.r, s = this.scene; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.updateProjectionMatrix(); cam.layers.set(layer); uni.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); s.overrideMaterial = this.depthMat; r.setRenderTarget(rt); r.setClearColor(0xffffff, 1); r.clear(true, true, false); r.render(s, cam); s.overrideMaterial = null; },
  bakeStatic(cx, cz, half) { this.baked = [cx, cz, half]; const c = new THREE.OrthographicCamera(-half, half, half * .72, -half * .72, 10, 3000); c.position.set(cx, 30, cz).addScaledVector(SUN, 1500); c.lookAt(cx, 30, cz); this.shadowPass(this.sm0, c, 1, U.uS0); },
  dynShadow(p) { const c = this.sc1 = this.sc1 || new THREE.OrthographicCamera(-38, 38, 38, -38, 1, 160); const t = .16; const x = Math.round(p.x / t) * t, z = Math.round(p.z / t) * t; c.position.set(x, p.y, z).addScaledVector(SUN, 80); c.lookAt(x, p.y, z); this.shadowPass(this.sm1, c, 2, U.uS1); },
  render(t, focus) {
    if (this.lost || !this.rt) return;
    const r = this.r, cam = this.cam; r.info.reset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.scene.updateMatrixWorld(); U.uTime.value = t; U.uCam.value.copy(cam.position); U.uPx.value = 2 * Math.tan(cam.fov * Math.PI / 360) / this.cssH;
    this.scene.matrixWorldAutoUpdate = false; this.dynShadow(focus);
    r.setRenderTarget(this.rt); r.setClearColor(0xffffff, 0); r.clear(true, true, false); r.render(this.scene, cam); this.scene.matrixWorldAutoUpdate = true;
    const u = this.compMat.uniforms; u.uNear.value = cam.near; u.uFar.value = cam.far; u.uBoil.value = Math.floor(t * 9) % 64; r.setRenderTarget(null); r.render(this.compScene, this.compCam);
  }
};

// -------------------------------------------------------------- particles ----
class Particles {
  constructor(n = 460) {
    this.n = n; this.i = 0; this.P = []; for (let i = 0; i < n; i++) this.P.push({ life: 0 }); const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, c) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * c), c); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.pos = at('iPos', 3); this.vel = at('iVel', 3); this.a = at('iA', 4); this.col = at('iCol', 3); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: PART_V, fragmentShader: PART_F, side: THREE.DoubleSide })); this.mesh.frustumCulled = false; Gfx.scene.add(this.mesh);
  }
  add(type, x, y, z, vx, vy, vz, size, life, r, g, b) { const p = this.P[this.i]; this.i = (this.i + 1) % this.n; p.type = type; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.size = size; p.life = p.max = life; p.r = r; p.g = g; p.b = b; p.rot = Math.random() * TAU; p.y0 = y; }
  update(dt) {
    let n = 0; const P = this.pos.array, V = this.vel.array, A = this.a.array, C = this.col.array;
    for (const p of this.P) { if (p.life <= 0) continue; p.life -= dt; if (p.life <= 0) continue; const f = 1 - p.life / p.max; const puff = p.type < 2, dr = Math.exp(-(puff ? 2.6 : .7) * dt); p.vx *= dr; p.vz *= dr; p.vy = puff ? p.vy * dr + .5 * dt : p.type === 4 ? p.vy : p.vy - 9.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (!puff && p.type < 4 && p.vy < 0 && p.y < p.y0 - .25) { p.vy *= -.4; p.y = p.y0 - .25; }
      P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; V[n * 3] = p.vx; V[n * 3 + 1] = p.vy; V[n * 3 + 2] = p.vz; A[n * 4] = puff ? p.size * (.45 + 1.5 * Math.sqrt(f)) : p.size * (1 - f * .5); A[n * 4 + 1] = p.type; A[n * 4 + 2] = f; A[n * 4 + 3] = p.rot + (puff ? f * .8 : 0); C[n * 3] = p.r; C[n * 3 + 1] = p.g; C[n * 3 + 2] = p.b; n++; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; for (const a of [this.pos, this.vel, this.a, this.col]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
  clear() { for (const p of this.P) p.life = 0; }
}
class Skids {
  constructor(n = 1800) { this.n = n; this.i = 0; const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < n; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); this.p = new THREE.BufferAttribute(new Float32Array(n * 12), 3); this.a = new THREE.BufferAttribute(new Float32Array(n * 4), 1); this.p.setUsage(THREE.DynamicDrawUsage); this.a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('aA', this.a); g.setIndex(idx); this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: U, vertexShader: SKID_V, fragmentShader: SKID_F, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); this.mesh.frustumCulled = false; Gfx.scene.add(this.mesh); this.last = {}; }
  // Continue the mark of one tyre (key) at a world position.
  mark(key, x, y, z, rx, rz, w, a) { const L = this.last[key]; if (a <= .02) { this.last[key] = null; return; } const c = { x, y: y + .025, z, rx: rx * w, rz: rz * w, a }; if (!L) { this.last[key] = c; return; } const d = Math.hypot(x - L.x, z - L.z); if (d < .55) return; if (d > 5) { this.last[key] = c; return; } const i = this.i; this.i = (i + 1) % this.n; this.p.array.set([L.x - L.rx, L.y, L.z - L.rz, L.x + L.rx, L.y, L.z + L.rz, c.x - c.rx, c.y, c.z - c.rz, c.x + c.rx, c.y, c.z + c.rz], i * 12); this.a.array.set([L.a, L.a, a, a], i * 4); this.p.addUpdateRange(i * 12, 12); this.a.addUpdateRange(i * 4, 4); this.p.needsUpdate = this.a.needsUpdate = true; this.last[key] = c; }
  clear() { this.a.array.fill(0); this.p.array.fill(0); this.p.clearUpdateRanges(); this.a.clearUpdateRanges(); this.a.needsUpdate = this.p.needsUpdate = true; this.last = {}; }
}
