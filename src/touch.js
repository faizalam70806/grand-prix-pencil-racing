// ============================================================================
//  TOUCH — on-screen steering, pedals and buttons for phones and tablets
// ============================================================================
const Pad = {
  on: false, steer: 0, gas: 0, brk: 0, own: new Map(),
  init(act) {
    const ink = (g, w, h, R, fill, dark) => { const r = Math.min(w, h) * .22; const edge = () => { const o = () => (R() - .5) * 2.4; g.beginPath(); g.moveTo(r, 5); g.lineTo(w - r + o(), 4 + o()); g.quadraticCurveTo(w - 4, 5, w - 5, r); g.lineTo(w - 4 + o(), h - r + o()); g.quadraticCurveTo(w - 5, h - 4, w - r, h - 5); g.lineTo(r + o(), h - 4 + o()); g.quadraticCurveTo(5, h - 5, 4, h - r); g.lineTo(5, r); g.quadraticCurveTo(4, 5, r + o(), 5 + o()); g.closePath(); }; edge(); g.fillStyle = fill; g.globalAlpha = .62; g.fill(); g.save(); g.clip(); Sk.hatch(g, 0, 0, w, h, dark, R, 7, 3, .38, -.7); g.restore(); g.strokeStyle = INK; for (let p = 0; p < 2; p++) { g.globalAlpha = .85 - p * .3; g.lineWidth = 2.4 - p * .7; edge(); g.stroke(); } g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'; };
    const tri = (g, x, y, s) => { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s * .7, y - Math.abs(s) * .95); g.lineTo(x + s * .7, y + Math.abs(s) * .95); g.closePath(); g.fillStyle = INK; g.globalAlpha = .85; g.fill(); g.globalAlpha = 1; };
    drawnBG($('tc-steer'), (g, w, h, R) => { ink(g, w, h, R, '#fbf7ea', '#cfc8b2'); tri(g, w * .2, h / 2, h * .2); tri(g, w * .8, h / 2, -h * .2); g.strokeStyle = INK; g.globalAlpha = .4; g.lineWidth = 2; Sk.line(g, w / 2, h * .24, w / 2, h * .76, R, 2); g.globalAlpha = 1; });
    drawnBG($('tc-gas'), (g, w, h, R) => ink(g, w, h, R, '#8fd06a', '#3f8f35')); drawnBG($('tc-brk'), (g, w, h, R) => ink(g, w, h, R, '#f0786c', '#b81d14'));
    const icon = (id, f) => drawnBG($(id), (g, w, h, R) => { ink(g, w, h, R, '#fbf7ea', '#dcd5bf'); g.strokeStyle = g.fillStyle = INK; g.lineWidth = 3; f(g, w, h, R); });
    icon('tc-pause', (g, w, h, R) => { g.lineWidth = 5; Sk.line(g, w * .39, h * .31, w * .39, h * .69, R, 1); Sk.line(g, w * .61, h * .31, w * .61, h * .69, R, 1); });
    icon('tc-cam', (g, w, h, R) => { Sk.rect(g, w * .25, h * .38, w * .5, h * .32, R, 1.5, 2); Sk.circle(g, w * .5, h * .54, w * .1, R, .6); Sk.line(g, w * .42, h * .3, w * .58, h * .3, R, 1); });
    icon('tc-reset', (g, w, h, R) => { Sk.circle(g, w / 2, h / 2, w * .2, R, .6, -.5, 4.3); g.beginPath(); const x = w / 2 + Math.cos(-.5) * w * .2, y = h / 2 + Math.sin(-.5) * w * .2; g.moveTo(x - w * .13, y); g.lineTo(x + w * .08, y + h * .02); g.lineTo(x + w * .05, y - h * .18); g.closePath(); g.fill(); });
    $('tc-pause').onclick = act.pause; $('tc-cam').onclick = act.cam; $('tc-reset').onclick = act.reset;
    const de = document.documentElement; if (!(de.requestFullscreen || de.webkitRequestFullscreen)) $('full').style.display = 'none';
    this.coarse = matchMedia('(pointer:coarse)').matches; this.mode(this.coarse);
    // Each finger belongs to the control it landed on, so sliding off a button never drops it.
    const zone = t => { const e = t.target; return e.closest && (e.closest('#tc-steer') ? 's' : e.closest('#tc-ped') ? 'p' : null); };
    addEventListener('touchstart', e => { this.mode(true); for (const t of e.changedTouches) { const z = zone(t); if (z) this.own.set(t.identifier, z); } this.read(e); }, { passive: false });
    addEventListener('touchmove', e => this.read(e), { passive: false });
    for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { for (const t of e.changedTouches) this.own.delete(t.identifier); this.read(e); }, { passive: false });
    addEventListener('gesturestart', e => e.preventDefault()); addEventListener('contextmenu', e => this.on && e.preventDefault());
  },
  mode(on) { if (this.on === on) return; this.on = on; document.body.classList.toggle('touch', on); this.clear(); Screens.fit(); repaint(document.body); },
  clear() { this.own.clear(); this.steer = this.gas = this.brk = 0; this.show(); },
  read(e) {
    let st = 0, gas = 0, brk = 0, held = e.type === 'touchmove' && !e.target.closest('.scroll');
    for (const t of e.touches) { const z = this.own.get(t.identifier); if (!z) continue; held = true;
      if (z === 's') { const r = $('tc-steer').getBoundingClientRect(), k = (t.clientX - r.left - r.width / 2) / (r.width * .30); st = -clamp(Math.abs(k) < .12 ? 0 : k, -1, 1); }
      else { const a = $('tc-gas').getBoundingClientRect(), b = $('tc-brk').getBoundingClientRect(); t.clientX > (b.right + a.left) / 2 ? gas = 1 : brk = 1; } }
    if (held && e.cancelable) e.preventDefault(); this.steer = st; this.gas = gas; this.brk = brk; this.show();
  },
  show() { $('tc-steer').classList.toggle('down', this.steer !== 0); $('tc-gas').classList.toggle('down', !!this.gas); $('tc-brk').classList.toggle('down', !!this.brk); },
  // Phones: fill the screen and turn sideways where the browser allows it (iPhone does not).
  wide() { const de = document.documentElement; if (!this.on || document.fullscreenElement || !de.requestFullscreen) return; de.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { }); }
};
