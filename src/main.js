// ============================================================================
//  MAIN — input, cameras, effects, game flow
// ============================================================================
const Game = { state: 'load', cam: 2, diff: Store.get('diff', 2), t: 0, acc: 0, tick: 0, keys: {}, inp: { steer: 0, thr: 0, brk: 0, rev: false }, shake: 0, speedK: 0, C: { p: new V3(), yaw: 0, y: 0 }, tv: { t: 0, mode: 0 }, fovK: 0 };
const CAMS = ['ONBOARD', 'COCKPIT', 'CHASE'];
const STEP = 1 / 120;

function readInput() { const k = Game.keys, i = Game.inp; i.steer = clamp((k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) + Pad.steer, -1, 1); i.thr = k.KeyW || k.ArrowUp || Pad.gas ? 1 : 0; i.brk = k.KeyS || k.ArrowDown || Pad.brk ? 1 : 0; i.rev = !!i.brk && !i.thr; return i; }

function startRace() { Snd.init(); Game.state = 'race'; Game.race.setDiff(Game.diff); Game.race.grid(); Game.parts.clear(); Game.skids.clear(); Game.acc = 0; Game.newRec = 0; Game.finT = 0; Game.off = 0; Game.cars.forEach(c => c.prev = null); Gfx.cam.clearViewOffset(); Screens.show(null); Game.C.yaw = Game.race.cars[0].psi; Game.C.init = false; $('toast').classList.remove('show'); HUD.lights(0, true); setLamps(0); canvasFocus(); }
function toMenu() { Game.state = 'menu'; Game.race.demo(); Game.race.setDiff(Game.diff); Game.race.drv[1].pace = .94; Game.race.drv[2].pace = .93; Game.race.cars.forEach(c => c.powerK = 1); Game.parts.clear(); Game.skids.clear(); HUD.lights(0, false); setLamps(0); Game.tv.t = 0; Screens.diff(Game.diff); Screens.show('menu'); Game.cars.forEach(c => c.prev = null); }
function pause(on) { if (on && Game.state === 'race') { Game.state = 'pause'; Screens.show('pause'); } else if (!on && Game.state === 'pause') { Game.state = 'race'; Screens.show(null); canvasFocus(); } }
function nextCam() { if (Game.state !== 'race') return; Game.cam = (Game.cam + 1) % 3; Game.C.init = false; Store.set('cam', Game.cam); HUD.toast(CAMS[Game.cam] + ' CAMERA', INK, 900); }
function resetMe() { if (Game.state === 'race' && Game.race.live) { Game.race.resetCar(Game.race.cars[0]); Game.C.init = false; } }
const canvasFocus = () => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); };
function setDiff(d) { Game.diff = d; Store.set('diff', d); if (Game.state !== 'menu') Game.race.setDiff(d); Screens.diff(d); Snd.ui(1 + d * .1); }
function toggleSound() { const on = Snd.toggle(); for (const id of ['snd', 'snd2']) $(id).lastElementChild.textContent = on ? 'SOUND: ON' : 'SOUND: OFF'; if (Game.state === 'race') HUD.toast(on ? 'SOUND ON' : 'SOUND OFF', INK, 900); document.querySelectorAll('.btn').forEach(b => b._paint && b._paint()); }

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const s = Game.state; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); Game.keys[e.code] = true; if (e.repeat) return; if (Pad.on && !Pad.coarse) Pad.mode(false);
  switch (e.code) {
    case 'Enter': case 'NumpadEnter': e.preventDefault(); if (s === 'menu' || s === 'results') { Snd.init(); Snd.ui(); startRace(); } else if (s === 'pause') pause(false); break;
    case 'Escape': if (s === 'race') pause(true); else if (s === 'pause') pause(false); else if (s === 'results') toMenu(); break;
    case 'KeyC': nextCam(); break;
    case 'KeyT': resetMe(); break;
    case 'KeyR': if (s === 'race' || s === 'pause' || s === 'results') startRace(); break;
    case 'KeyM': toggleSound(); break;
    case 'Digit1': case 'Digit2': case 'Digit3': case 'Numpad1': case 'Numpad2': case 'Numpad3': if (s !== 'race') setDiff(+e.code.slice(-1)); break;
  }
});
addEventListener('keyup', e => { Game.keys[e.code] = false; });
addEventListener('blur', () => { Game.keys = {}; Pad.clear(); if (Game.state === 'race') pause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { Game.keys = {}; Pad.clear(); pause(true); if (Snd.ready) Snd.ac.suspend(); } else if (Snd.ready) Snd.ac.resume(); });

// ---------------------------------------------------------------- effects ----
function wheelPos(c, i, out) { const x = i < 2 ? (i ? -.8 : .8) : (i === 3 ? -.78 : .78), z = i < 2 ? 1.86 : -1.56, s = Math.sin(c.psi), k = Math.cos(c.psi); out.x = c.x + k * x + s * z; out.z = c.z - s * x + k * z; const o = c.o, d = (out.x - o.x) * o.nx + (out.z - o.z) * o.nz, a = (out.x - o.x) * o.tx + (out.z - o.z) * o.tz; out.y = crossY(o, d) + a * o.grade; out.d = d; return out; }
const _w = {};
function effects(dt) {
  const P = Game.parts, race = Game.race, r = Math.random; for (const c of race.cars) {
    const v = c.speed || 0, s = Math.sin(c.psi), k = Math.cos(c.psi), wx = s * c.vx + k * c.vy, wz = k * c.vx - s * c.vy; const near = (c.x - Gfx.cam.position.x) ** 2 + (c.z - Gfx.cam.position.z) ** 2 < 160 * 160;
    for (let i = 0; i < 4; i++) { const rear = i > 1, q = wheelPos(c, i, _w), ad = Math.abs(q.d), road = ad < HW + .5; let sl = Math.max(c.slip * (rear ? 1 : .8), rear ? c.wheelSpin * 1.2 : 0); const a = road && race.live ? clamp((sl - .12) * 1.5, 0, 1) : 0; Game.skids.mark(c.idx * 4 + i, q.x, q.y, q.z, k, -s, rear ? .19 : .15, v > 1.5 ? a : 0); if (!near) continue;
      if (a > .15 && r() < dt * 46 * a) P.add(0, q.x - s * .2, q.y + .22, q.z - k * .2, wx * .25 + (r() - .5) * 2, .7 + r() * .8, wz * .25 + (r() - .5) * 2, .5 + r() * .45, .8 + r() * .7, .90, .90, .93);
      if (!road && v > 7) { const has = q.d > 0 ? c.o.kl : c.o.kr, gv = (q.d > 0 ? c.o.gl : c.o.gr) > .5 && ad > HW + 3; if (ad > HW + (has ? KERB_W : .5) && r() < dt * clamp(v, 0, 45) * (gv ? 1.3 : .7)) { gv ? P.add(1, q.x, q.y + .25, q.z, wx * .3 + (r() - .5) * 3, 1.4 + r() * 1.5, wz * .3 + (r() - .5) * 3, .45 + r() * .5, .7 + r() * .6, .93, .82, .60) : P.add(3, q.x, q.y + .1, q.z, wx * .45 + (r() - .5) * 3, 2 + r() * 2.5, wz * .45 + (r() - .5) * 3, .05, .6, .36, .52, .20); } } }
    if (!near) continue;
    // underbody sparks: bottoming out at speed, over compressions and kerbs
    const heavy = (v > 74 ? .22 : 0) + (v > 50 ? sstep(1.6, 4.5, c.compress - v * v * 2.6e-4) * .9 : 0) + (c.surf === 1 && v > 40 ? .7 : 0); if (heavy > 0 && r() < dt * 60 * heavy * (.4 + .6 * vnoise(Game.t * 3, c.idx * 7))) for (let j = 0; j < 3; j++) P.add(2, c.x - s * 1.6 + k * (r() - .5) * .8, c.y + .09, c.z - k * 1.6 - s * (r() - .5) * .8, wx * .62 + (r() - .5) * 5, 1.2 + r() * 3, wz * .62 + (r() - .5) * 5, .022 + r() * .014, .28 + r() * .4, 1, .72 + r() * .2, .15);
    // exhaust flames on shifts and lift-off
    if (c.shiftEvt) { c.flame = .10; if (c.idx === 0 && Game.state !== 'menu') Snd.shift(c.shiftEvt > 0); c.shiftEvt = 0; } if ((c.pthr || 0) > .8 && c.thr < .6 && c.rpm > 8500) c.flame = .16; c.pthr = c.thr; if (c.flame > 0) { c.flame -= dt; if (r() < .8) P.add(4, c.x - s * 2.55, c.y + .47, c.z - k * 2.55, wx, 0, wz, .15 + r() * .15, .05 + r() * .03, 1, .7, .2); }
  }
  for (const e of race.events) {
    const mine = Game.state === 'race';
    if (e.type === 'light') { Snd.light(); HUD.lights(e.n, true); setLamps(e.n); }
    if (e.type === 'go') { Snd.go(); HUD.lights(0, true); setLamps(0); setTimeout(() => HUD.lights(0, false), 700); HUD.toast('GO!', '#2c8a4b', 1100, true); }
    if (e.type === 'wall') { const h = e.h, n = Math.min(14, 2 + h.v); for (let j = 0; j < n; j++) P.add(2, h.x, h.y, h.z, h.nx * r() * 4 + h.tx * r() * 9, 1 + r() * 4, h.nz * r() * 4 + h.tz * r() * 9, .026, .3 + r() * .4, 1, .75, .2); if (h.v > 5) for (let j = 0; j < 8; j++) P.add(3, h.x, h.y, h.z, h.nx * r() * 5 + (r() - .5) * 6, 2 + r() * 5, h.nz * r() * 5 + (r() - .5) * 6, .09, 1.1, ...LIVERY[e.car.idx].a); if (e.car.idx === 0 && mine) { const now = Game.t; if (h.v > 2) { Snd.crash(h.v); Game.shake = Math.min(1, Game.shake + h.v / 14); } else if (now - (Game.scr || 0) > .12) { Snd.scrape(); Game.scr = now; Game.shake = Math.max(Game.shake, .12); } } }
    if (e.type === 'hit') { const y = e.a.y + .35; for (let j = 0; j < Math.min(12, 3 + e.v * 1.5); j++) P.add(2, e.x, y, e.z, (r() - .5) * 10 + Math.sin(e.a.psi) * e.a.vx * .6, 1 + r() * 4, (r() - .5) * 10 + Math.cos(e.a.psi) * e.a.vx * .6, .026, .3 + r() * .4, 1, .75, .2); if (e.v > 3) for (let j = 0; j < 6; j++) P.add(3, e.x, y, e.z, (r() - .5) * 9 + Math.sin(e.a.psi) * e.a.vx * .6, 2 + r() * 4, (r() - .5) * 9 + Math.cos(e.a.psi) * e.a.vx * .6, .08, 1, ...LIVERY[e.b.idx].a); if ((e.a.idx === 0 || e.b.idx === 0) && mine && e.v > .7 && Game.t - (Game.hitT || 0) > .10) { Game.hitT = Game.t; Snd.crash(Math.max(1.6, e.v)); Game.shake = Math.min(1, Game.shake + e.v / 12); } }
    if (e.type === 'lap' && mine) { if (e.car.idx === 0) { const L = race.laps; HUD.toast(e.lap > L ? fmt(e.t) : e.fast ? `FASTEST LAP  ${fmt(e.t)}` : `LAP ${e.lap - 1}  ${fmt(e.t)}`, e.fast ? '#7b3fb0' : INK, 2400); const rec = Store.get('best' + race.diff, 0); if (!rec || e.t < rec) { Store.set('best' + race.diff, e.t); Game.newRec = e.t; } if (e.fast) Snd.chime(false); } }
    if (e.type === 'final' && mine) setTimeout(() => Game.state === 'race' && HUD.toast('FINAL LAP', REDP, 1800, true), 1500);
    if (e.type === 'finish' && e.car.idx === 0 && mine) { Game.finT = 3.2; Snd.chime(e.pos === 1); HUD.toast(e.pos === 1 ? 'YOU WIN!' : 'FINISH — ' + ORD[e.pos], e.pos === 1 ? '#2c8a4b' : REDP, 3000, true); }
    if (e.type === 'reset') Game.cars[e.car.idx].prev = null;
  } race.events.length = 0;
}

// ---------------------------------------------------------------- cameras ----
const _v = new V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new V3(0, 1, 0);
function placeCars(al, dt) {
  Game.race.cars.forEach((c, i) => { const m = Game.cars[i], p = m.prev && Math.abs(m.prev.x - c.x) < 4 && Math.abs(m.prev.z - c.z) < 4 ? m.prev : c; const x = lerp(p.x, c.x, al), y = lerp(p.y, c.y, al), z = lerp(p.z, c.z, al), psi = p.psi + wrapPi(c.psi - p.psi) * al; m.rx = x; m.ry = y; m.rz = z; m.rpsi = psi; m.root.position.set(x, y, z); m.root.rotation.set(-c.sPitch, psi, c.sRoll, 'YXZ'); m.body.rotation.set(c.pitch, 0, c.roll); m.body.position.y = c.susp; m.root.visible = !(c.ghost > 0 && Math.floor(c.ghost * 14) & 1);
    m.piv[0].rotation.y = m.piv[1].rotation.y = c.delta; m.wh[0].rotation.x = m.wh[1].rotation.x = c.lockup ? m.wh[0].rotation.x : c.spin % TAU; m.wh[2].rotation.x = m.wh[3].rotation.x = (c.spinR || 0) % TAU; m.wheel.rotation.z = -clamp(c.delta * 4.2, -2.2, 2.2); m.wheel.rotation.order = 'XYZ'; });
}
function camera(dt) {
  const G = Game, cam = Gfx.cam, race = G.race, me = race.cars[0], m = G.cars[0], C = G.C, v = me.speed || 0; const live = G.state !== 'menu' && G.state !== 'results' && !me.fin; m.driver.visible = !(live && G.cam === 1); m.pod.visible = !(live && G.cam === 0);
  G.shake = Math.max(0, G.shake - dt * 1.9); const rough = (me.surf === 1 ? .35 : me.surf >= 2 ? .6 : 0) * Math.min(1, v / 30), amp = (G.shake * G.shake * .5 + rough * .05 + sstep(55, 92, v) * .010); const sh = k => (vnoise(G.t * 23 + k * 50, k * 7) - .5) * 2 * amp; cam.up.set(0, 1, 0);
  let fov = 60, vpx = .5, vpy = .5;
  if (G.state === 'menu' || G.state === 'results' || me.fin) { // television cameras
    const tv = G.tv; tv.t -= dt; if (tv.t <= 0) { tv.n = (tv.n || 0) + 1; tv.mode = [0, 1, 0, 2][tv.n % 4]; tv.t = tv.mode === 0 ? 7.5 : 7; tv.who = G.state === 'menu' ? [0, 1, 2, 0][tv.n % 4] : 0; if (tv.mode === 0) { const c = race.cars[tv.who], s = c.s + (c.speed || 40) * 3.4, o = trackAt(G.T, s, {}), sd = Math.abs(o.k) > .002 ? -Math.sign(o.k) : (tv.n & 2 ? 1 : -1), d = sd * ((sd > 0 ? o.bl : o.br) - .7); tv.p = new V3(o.x + o.nx * d, crossY(o, d) + 1.9, o.z + o.nz * d); } tv.a = tv.n * 1.9; tv.init = false; }
    const f = G.cars[tv.who || 0], c = race.cars[tv.who || 0]; if (tv.mode === 0) { cam.position.copy(tv.p); const d = Math.hypot(f.rx - tv.p.x, f.rz - tv.p.z); fov = clamp(1250 / (d + 10), 14, 62); _v.set(f.rx, f.ry + .7, f.rz); } else { tv.a += dt * (tv.mode === 1 ? .16 : .09); const a = f.rpsi + Math.PI + tv.a % TAU, r = tv.mode === 1 ? 7.6 : 27, h = tv.mode === 1 ? 1.9 : 13; const x = f.rx + Math.sin(a) * r, z = f.rz + Math.cos(a) * r; cam.position.set(x, Math.max(f.ry + h, G.T.height(x, z, true) + 1.2), z); _v.set(f.rx, f.ry + .6, f.rz); fov = tv.mode === 1 ? 52 : 46; } cam.lookAt(_v); G.focus = f.root.position; G.speedK = 0;
    if (G.state === 'menu' && innerWidth > 900 && !Pad.on) { const w = innerWidth, h = innerHeight; cam.setViewOffset(w, h, -w * .20, 0, w, h); } else cam.clearViewOffset();
  } else {
    if (cam.view && cam.view.enabled) cam.clearViewOffset();
    if (G.cam === 2) { const sl = v > 6 ? Math.atan2(me.vy, Math.max(6, me.vx)) * .55 : 0, ty = m.rpsi + (me.vx < -2 ? 0 : sl); if (!C.init) { C.yaw = ty; C.y = m.ry; C.d = 6.6; C.sp = me.sPitch; C.init = true; } C.yaw += wrapPi(ty - C.yaw) * (1 - Math.exp(-(5.2 + v * .05) * dt)); C.y = damp(C.y, m.ry, 14, dt); if (Math.abs(C.y - m.ry) > 1.2) C.y = m.ry; C.sp = damp(C.sp, me.sPitch, 5, dt); C.d = damp(C.d, 6.5 + v * .013 - clamp(me.ax, -30, 15) * .022 * -1, 5, dt); const sx = Math.sin(C.yaw), cz = Math.cos(C.yaw), h = 2.15 - Math.sin(C.sp) * C.d; cam.position.set(m.rx - sx * C.d + sh(1), C.y + h + sh(2), m.rz - cz * C.d + sh(3)); _v.set(m.rx + sx * 7, C.y + .95 + Math.sin(C.sp) * 7, m.rz + cz * 7); cam.lookAt(_v); fov = 56 + sstep(25, 92, v) * 15; vpy = .56; }
    else { m.root.updateMatrixWorld(true); const onb = G.cam === 0; _v.set(0, onb ? 1.27 : .925, onb ? -.50 : -.06).applyMatrix4(m.body.matrixWorld); cam.position.copy(_v); cam.position.x += sh(1) * .25; cam.position.y += sh(2) * .25; const lk = clamp(me.delta * 1.0 + me.r * .05, -.20, .20); if (!C.init) { C.lk = 0; C.init = true; } C.lk = damp(C.lk || 0, lk, 6, dt); _v.set(Math.sin(C.lk) * 10, (onb ? 1.27 - 2.0 : .925 - 1.15), Math.cos(C.lk) * 10).applyMatrix4(m.body.matrixWorld); _q.setFromRotationMatrix(m.body.matrixWorld); cam.up.set(0, 1, 0).applyQuaternion(_q); cam.lookAt(_v); cam.rotateZ(sh(4) * .12); fov = (onb ? 62 : 64) + sstep(25, 92, v) * 12; vpy = .55; }
    G.focus = m.root.position; G.speedK = damp(G.speedK, sstep(48, 90, v), 4, dt);
  }
  if (cam.aspect < 1.25) fov = Math.min(100, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * Math.min(1.75, 1.25 / cam.aspect)) * 180 / Math.PI); // upright phone: keep the road in view
  cam.fov = G.state === 'menu' || me.fin ? damp(cam.fov, fov, 9, dt) : damp(cam.fov, fov, 6, dt); const u = Gfx.compMat.uniforms; u.uSpeed.value = G.speedK; u.uVP.value.set(vpx, vpy);
}

// --------------------------------------------------- adaptive resolution ------
// Lowers the drawing resolution when frames run late. Each cut is a trial: if it does not
// make frames meaningfully faster, resolution was not the bottleneck and it is restored.
const Perf = {
  a: 16.7, fps: 60, hold: 2500, trial: null, lock: 0, ceil: 1, ceilT: 0, min: .55,
  set(q, hold) { Gfx.q = clamp(q, this.min, 1); this.hold = hold; resize(); },
  step(ms) {
    if (ms > 250 || ms <= 0) return; this.a = lerp(this.a, ms, .05); this.fps = 1000 / this.a; this.hold -= ms; this.lock -= ms; this.ceilT -= ms; if (this.ceilT < 0) this.ceil = 1; if (this.hold > 0) return;
    const q = Gfx.q, T = this.trial;
    if (T) { this.trial = null; if (this.a > T.a * .93) { this.lock = 30000; this.set(T.q, 1500); return; } this.ceil = Math.max(q, T.q - .05); this.ceilT = 40000; }
    if (this.a > 18.8 && q > this.min + .01 && this.lock <= 0) { this.trial = { a: this.a, q }; this.set(q * (this.a > 25 ? .78 : .88), 1700); }
    else if (this.a < 17.4 && q < this.ceil - .01) this.set(Math.min(this.ceil, q + .06), 3000);
  }
};
function resize() { Gfx.dpr = Math.min(window.devicePixelRatio || 1, 1.5); Gfx.resize(innerWidth, innerHeight); }
// The browser may take the graphics context away (low memory, driver reset, sleep). Pause, then carry on.
function guardContext(canvas) {
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); Gfx.lost = true; Gfx.lite = true; Store.set('lite', Date.now()); pause(true); $('load').classList.remove('gone'); $('load-t').textContent = 'Graphics were interrupted. Redrawing…'; clearTimeout(guardContext.t); guardContext.t = setTimeout(() => { if (Gfx.lost) location.reload(); }, 6000); });
  canvas.addEventListener('webglcontextrestored', () => setTimeout(() => { try { Gfx.lost = false; Gfx.maxTex = Math.min(Gfx.maxTex, 4096); Gfx.restore(); Perf.hold = 3000; HUD.build(); HUD.lamp = null; Screens.lw = 0; Screens.fit(); repaint(document.body); $('load').classList.add('gone'); } catch (err) { console.error(err); location.reload(); } }, 60));
}
let rzT; addEventListener('resize', () => { resize(); clearTimeout(rzT); rzT = setTimeout(() => { Screens.fit(); const c = Screens.cur; repaint(c && $(c) ? $(c) : $('hud')); repaint($('touch')); }, 120); });

// ------------------------------------------------------------------- loop ----
function simulate(dt) { const race = Game.race; Game.acc += dt; let n = 0; const inp = readInput(); while (Game.acc >= STEP && n < 14) { race.cars.forEach((c, i) => { const p = Game.cars[i].prev || (Game.cars[i].prev = {}); p.x = c.x; p.y = c.y; p.z = c.z; p.psi = c.psi; }); race.step(STEP, inp, Game.auto); Game.acc -= STEP; n++; } if (n >= 14) Game.acc = 0; }
function frame(now) {
  requestAnimationFrame(frame); const ms = now - (Game.last || now); Game.last = now; if (document.hidden || Gfx.lost || innerWidth < 2 || innerHeight < 2) return; Perf.step(ms); advance(Math.min(.1, ms / 1000)); 
}
function advance(dt) {
  const G = Game, race = G.race, me = race.cars[0]; const run = G.state !== 'pause'; if (run) { G.t += dt; simulate(dt); effects(dt); G.parts.update(dt); animateEnv(G.t); } placeCars(clamp(G.acc / STEP, 0, 1), dt); camera(run ? dt : 0); G.tick++;
  if (G.state === 'race') { HUD.update(race, G.t, G.tick);
    if (!me.fin) { if (me.wrongT > 1) { if (G.tick % 90 === 0) HUD.toast('WRONG WAY!', REDP, 1300, true); } else if (me.surf >= 2 && me.speed < 6 && race.live) { G.off += dt; if (G.off > 3) { HUD.toast(Pad.on ? 'TAP ↺ TO RESET' : 'PRESS T TO RESET', REDP, 1600); G.off = -4; } } else G.off = Math.min(G.off, 0); }
    if (me.fin && G.finT > 0) { G.finT -= dt; if (G.finT <= 0) { G.state = 'results'; Screens.results(race, G.newRec); Screens.show('results'); } } }
  if (G.state === 'results' && G.tick % 20 === 0) Screens.results(race, G.newRec);
  const cam = Gfx.cam; if (Snd.ready) { cam.getWorldDirection(_v); Snd.update(me, [race.cars[1], race.cars[2]], { x: cam.position.x, z: cam.position.z, yaw: Math.atan2(_v.x, _v.z) }, G.state === 'race' ? G.cam : 2, G.state === 'race' || (G.state === 'results'), dt); Snd.ac.state === 'running' && Snd.set(Snd.game.gain, G.state === 'race' ? 1 : G.state === 'results' ? .35 : 0, .1); }
  updateLOD(cam.position); Gfx.render(G.t, G.focus);
}

async function boot() {
  const say = s => { $('load-t').textContent = s; return new Promise(r => setTimeout(r, 30)); };
  try {
    await Promise.all(['40px "Gochi Hand"', '40px "Patrick Hand"', '40px "Cabin Sketch"'].map(f => document.fonts.load(f, 'ABC'))).catch(() => { });
    await say('Sharpening pencils…'); Gfx.lite = matchMedia('(pointer:coarse)').matches || Date.now() - Store.get('lite', 0) < 864e5; guardContext($('c')); Gfx.init($('c')); const r = Gfx.r; U.tPaper.value = texPaper(); U.tHatch.value = texHatch(); U.tAtlas.value = buildAtlas();
    await say('Sketching mountains and sky…'); U.tHor.value = texHorizon(Gfx.maxTex); U.tCloud.value = texClouds(Gfx.maxTex); U.tSun.value = texSun(); Gfx.dome();
    await say('Tracing the circuit…'); const T = Game.T = buildTrack(); makeTerrain(T); buildTerrain(T); buildRoad(T);
    await say('Drawing grandstands and trees…'); buildScenery(T);
    await say('Colouring the racing cars…'); Game.cars = [0, 1, 2].map(buildCar); Game.race = new Race(T); Game.parts = new Particles(); Game.skids = new Skids(); resize(); Gfx.scene.updateMatrixWorld(true); Gfx.bakeStatic(-60, -350, 960);
    Game.cam = Store.get('cam', 2); HUD.init(T); Screens.init(); Pad.init({ pause: () => pause(true), cam: nextCam, reset: resetMe }); document.querySelectorAll('.dif').forEach(b => b.onclick = () => { Snd.init(); setDiff(+b.dataset.d); canvasFocus(); });
    const on = (id, f) => $(id).onclick = () => { Snd.init(); Snd.ui(); f(); canvasFocus(); }; on('start', () => { Pad.wide(); startRace(); }); on('resume', () => pause(false)); on('restart', startRace); on('tomenu', toMenu); on('again', startRace); on('tomenu2', toMenu); on('snd', toggleSound); on('snd2', toggleSound); on('full', () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => { }); });
    toMenu(); placeCars(1, 0); camera(.016); Gfx.render(0, Game.focus); $('load').classList.add('gone'); try { sessionStorage.removeItem('gp-try'); } catch (x) { } requestAnimationFrame(frame);
  } catch (e) { console.error(e); const gl = /webgl/i.test(e.message + ''); let n = 9; try { n = +sessionStorage.getItem('gp-try') || 0; sessionStorage.setItem('gp-try', n + 1); } catch (x) { }
    if (gl && n < 2) { $('load-t').textContent = 'Waiting for the graphics card… (try ' + (n + 2) + ' of 3)'; setTimeout(() => location.reload(), 1200 + n * 1000); return; }
    try { sessionStorage.removeItem('gp-try'); } catch (x) { } $('retry').hidden = false; $('retry').onclick = () => location.reload();
    if (gl) { $('load-t').textContent = 'This browser has 3D graphics (WebGL) switched off, so the race cannot start.'; $('nogl').hidden = false; const cp = $('copy'); if (navigator.clipboard) { cp.hidden = false; cp.onclick = () => navigator.clipboard.writeText(location.href).then(() => { cp.textContent = 'COPIED!'; }, () => { cp.hidden = true; }); } }
    else $('load-t').textContent = 'Something went wrong while drawing: ' + e.message; }
}
boot();
