// mundo.js — Estadio, rampas, huecos, lanzadores de aros y monedas.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ---------- Modelos del escenario: lanzadores, aro y moneda ----------
function buildLauncherBase() {
  const g = new Geo(20000);
  const gray = [0.5, 0.48, 0.5], dark = [0.08, 0.06, 0.07], red = [1.0, 0.18, 0.12];
  g.mbox(-1.0, 0, -1.0, 1.0, 0.1, 1.0, dark);
  g.taper(-0.75, 0.75, 0.1, 0.22, 0.1, 0.22, 0.9, 0.9, gray);
  g.mbox(-0.8, 0.14, -0.95, 0.8, 0.18, 0.95, red, 1);
  return staticVAO(g);
}
function buildLauncherTurret() {
  const g = new Geo(40000);
  const gray = [0.55, 0.5, 0.52], dark = [0.08, 0.06, 0.07], blue = [1.0, 0.2, 0.12];
  g.tube([-0.9, 0, 0], [0.95, 0, 0], 0.42, 0.42, 20, gray);
  g.ellip([-0.9, 0, 0], 0.08, 0.42, 0.42, dark);
  g.tube([0.58, 0, 0], [0.7, 0, 0], 0.46, 0.46, 20, blue, 1);
  g.tube([0.8, 0, 0], [0.95, 0, 0], 0.475, 0.475, 20, blue, 1);
  g.ellip([0.955, 0, 0], 0.02, 0.36, 0.36, [1.0, 0.6, 0.45], 1);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.mbox(0.2, Math.cos(a) * 0.4 - 0.05, Math.sin(a) * 0.4 - 0.05, 0.45, Math.cos(a) * 0.4 + 0.05, Math.sin(a) * 0.4 + 0.05, blue, 1); }
  g.mbox(-0.95, -0.34, -0.38, -0.2, 0.4, 0.38, gray);
  g.mbox(-0.85, -0.06, 0.385, -0.3, 0.26, 0.4, [0.55, 0.06, 0.04], 1);
  g.mbox(-0.85, -0.06, -0.4, -0.3, 0.26, -0.385, [0.55, 0.06, 0.04], 1);
  g.mbox(-0.55, 0.4, -0.08, -0.25, 0.48, 0.08, [1, 0.85, 0.3], 1);
  g.mbox(-0.3, -0.45, -0.3, 0.3, 0, 0.3, dark);
  return staticVAO(g);
}
function buildRing() {   // aro tipo frisbee, acostado (plano XZ, radio 1)
  const g = new Geo(60000), N = 48;
  const red = [1.0, 0.16, 0.08], hot = [1.0, 0.75, 0.55], dark = [0.22, 0.02, 0.02];
  const tor = (Rm, rt, sv, colFn) => {
    for (let i = 0; i < N; i++) for (let j = 0; j < sv; j++) {
      const P = (ii, jj) => {
        const u = ii / N * Math.PI * 2, v = jj / sv * Math.PI * 2;
        const e = [Math.cos(u), 0, Math.sin(u)];
        const n = [e[0] * Math.cos(v), Math.sin(v), e[2] * Math.cos(v)];
        return { p: [e[0] * Rm + n[0] * rt, n[1] * rt, e[2] * Rm + n[2] * rt], n };
      };
      const [col, em] = colFn(i);
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      g.vn(a.p, a.n, col, em); g.vn(b.p, b.n, col, em); g.vn(c.p, c.n, col, em);
      g.vn(a.p, a.n, col, em); g.vn(c.p, c.n, col, em); g.vn(d.p, d.n, col, em);
    }
  };
  tor(1, 0.09, 8, i => [(i % 12) < 2 ? hot : red, 1]);
  tor(0.62, 0.035, 6, () => [red, 1]);
  for (let i = 0; i < N; i++) {   // cubierta del disco (arriba y abajo)
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    const P = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    g.tri([0, 0.06, 0], P(a1, 0.95, 0.02), P(a0, 0.95, 0.02), [0, 1, 0], i % 8 < 1 ? red : dark, i % 8 < 1 ? 1 : 0.3);
    g.tri([0, -0.04, 0], P(a0, 0.95, -0.02), P(a1, 0.95, -0.02), [0, -1, 0], dark, 0.3);
  }
  g.ball([0, 0.07, 0], 0.16, hot, 1);
  return staticVAO(g);
}
function buildCoin() {
  const g = new Geo(30000), gold = [1.0, 0.72, 0.15];
  g.cyl(0, 0, -0.07, 0.07, 1.0, 36, [0.12, 0.09, 0.03]);
  for (const s of [-1, 1]) {
    const z = s * 0.075;
    g.ring(0, 0, z, 0.86, 1.0, 36, gold, 1, s);
    g.ring(0, 0, z + s * 0.005, 0.22, 0.31, 20, [1, 0.95, 0.7], 1, s);
    g.ring(0, 0, z + s * 0.005, 0.22, 0.31, 20, [1, 0.95, 0.7], 1, s);
    // figura de moto: dos llantas y el cuerpo
    const Z = z + s * 0.008;
    g.ring(-0.42, -0.25, Z, 0.13, 0.2, 16, [1, 0.95, 0.7], 1, s);
    g.ring(0.42, -0.25, Z, 0.13, 0.2, 16, [1, 0.95, 0.7], 1, s);
    g.face([[-0.55, -0.1, Z], [-0.1, 0.2, Z], [0.35, 0.18, Z], [0.62, -0.05, Z], [0.3, -0.18, Z], [-0.3, -0.18, Z]], [1, 0.95, 0.7], 1);
    g.face([[-0.12, 0.2, Z], [0.0, 0.42, Z], [0.14, 0.4, Z], [0.1, 0.18, Z]], [1, 0.95, 0.7], 1);
  }
  return staticVAO(g);
}
const M_LBASE = buildLauncherBase(), M_LTUR = buildLauncherTurret(), M_RING = buildRing(), M_COIN = buildCoin();

// ======================= Mundo: estadio de 2 pisos de cristal =======================
const RAMPS = [], HOLES = [], EDGES = [], PITS = [], LAUNCH = [], BASES = [], COINS = [], SPIRALS = [];
function addRamp(cx, cz, ux, uz, L, Wd, h0, h1, kind) {
  const r = { id: RAMPS.length, cx, cz, ux, uz, vx: -uz, vz: ux, L, W: Wd, h0, h1, kind, broken: 0, build: 1, br: Math.hypot(L / 2, Wd / 2) + 1.5, inner: 0 };
  RAMPS.push(r); return r;
}
const addHole = (cx, cz, ux, uz, hl, hw, kind) => HOLES.push({ cx, cz, ux, uz, hl, hw, kind });
const rampPt = (r, s, t) => [r.cx + r.ux * (s - r.L / 2) + r.vx * t, r.cz + r.uz * (s - r.L / 2) + r.vz * t];
const holePt = (h, s, t) => [h.cx + h.ux * s - h.uz * t, h.cz + h.uz * s + h.ux * t];
const rampLocal = (r, x, z) => { const dx = x - r.cx, dz = z - r.cz; return [dx * r.ux + dz * r.uz + r.L / 2, dx * r.vx + dz * r.vz]; };
const rampH = (r, s) => r.h0 + (r.h1 - r.h0) * clamp(s / r.L, 0, 1);
const breakable = r => r.kind === 'main' || r.kind === 'kick';
const rampSolid = r => r.broken <= 0 && r.build >= 1;
const nearRamp = (r, x, z) => { const dx = x - r.cx, dz = z - r.cz; return dx * dx + dz * dz < r.br * r.br; };
function inHole(x, z) {
  for (const h of HOLES) {
    const dx = x - h.cx, dz = z - h.cz;
    if (h.hw < 0) { if (dx * dx + dz * dz < h.hl * h.hl) return true; continue; }
    if (Math.abs(dx * h.ux + dz * h.uz) < h.hl && Math.abs(-dx * h.uz + dz * h.ux) < h.hw) return true;
  }
  return false;
}
function addEdge(A, B, loA, hiA, loB, hiB, ramp = -1) {
  EDGES.push({ ax: A[0], az: A[1], bx: B[0], bz: B[1], loA, hiA, loB, hiB, ramp,
    mx: (A[0] + B[0]) / 2, mz: (A[1] + B[1]) / 2, hl: Math.hypot(B[0] - A[0], B[1] - A[1]) / 2 });
}
function addPoly(cx, cz, r, n, lo, hi) {
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    addEdge([cx + Math.cos(a0) * r, cz + Math.sin(a0) * r], [cx + Math.cos(a1) * r, cz + Math.sin(a1) * r], lo, hi, lo, hi);
  }
}
(function buildWorld() {
  // 8 rampas anchas entre pisos
  for (let k = 0; k < 8; k++) {
    const th = k * 45 * DEG, rad = k % 2 ? 380 : 200, sg = k % 4 < 2 ? 1 : -1;
    const ux = -Math.sin(th) * sg, uz = Math.cos(th) * sg, cx = Math.cos(th) * rad, cz = Math.sin(th) * rad;
    addRamp(cx, cz, ux, uz, 100, 26, 0, H, 'main');
    addHole(cx, cz, ux, uz, 50, 13.5, 'ramp');
  }
  // huecos de salto con trampolines a ambos lados
  for (const [rad, base] of [[300, 22.5], [440, 67.5]]) for (let k = 0; k < 4; k++) {
    const th = (base + k * 90) * DEG, ux = -Math.sin(th), uz = Math.cos(th), cx = Math.cos(th) * rad, cz = Math.sin(th) * rad;
    addHole(cx, cz, ux, uz, 20, 16, 'jump');
    for (const sg of [-1, 1]) addRamp(cx + ux * 28 * sg, cz + uz * 28 * sg, -ux * sg, -uz * sg, 16, 24, H, H + 2.4, 'kick');
  }
  // huecos amplios para caer al piso 1
  for (let k = 0; k < 4; k++) {
    const th = (45 + k * 90) * DEG;
    addHole(Math.cos(th) * 120, Math.sin(th) * 120, Math.cos(th), Math.sin(th), 14, 14, 'drop');
  }
  // hueco redondo central, bajo la torre flotante
  addHole(0, 0, 1, 0, CENTER_HOLE, -1, 'center');
  // dos rampas en espiral de UNA vuelta en los extremos del estadio
  for (const th of [0, Math.PI]) {
    const e1 = [Math.cos(th), Math.sin(th)], e2 = [-Math.sin(th), Math.cos(th)], C = [e1[0] * 420, e1[1] * 420];
    const rc = 45, Wd = 18, PH = Math.PI * 2, N = 40, OV = 1.4;
    const P = f => [C[0] + rc * (Math.cos(f) * e1[0] + Math.sin(f) * e2[0]), C[1] + rc * (Math.cos(f) * e1[1] + Math.sin(f) * e2[1])];
    let arc = 0;
    for (let i = 0; i < N; i++) {
      const f0 = i / N * PH, f1 = (i + 1) / N * PH, A = P(f0), B = P(f1);
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / L, uz = (B[1] - A[1]) / L;
      // los tramos se solapan OV m en cada punta (sin huecos al pisar); la pendiente se ajusta para que la altura sea continua
      const r = addRamp((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, ux, uz, L + 2 * OV, Wd, 0, 0, 'spiral');
      const sl = H / (PH * rc);
      r.h0 = H * f0 / PH - sl * OV; r.h1 = H * f1 / PH + sl * OV;
      r.inner = Math.sign((C[0] - r.cx) * r.vx + (C[1] - r.cz) * r.vz) || 1;
      r.ov = OV; r.g0 = arc; arc += L;
    }
    const tg = [-Math.sin(PH) * e1[0] + Math.cos(PH) * e2[0], -Math.sin(PH) * e1[1] + Math.cos(PH) * e2[1]];
    const end = P(PH), dir = tg;
    addRamp(end[0] + dir[0] * 20, end[1] + dir[1] * 20, dir[0], dir[1], 40, Wd, H, H, 'bridge');
    addHole(C[0], C[1], 1, 0, 56, -1, 'spiral');
    SPIRALS.push({ x: C[0], z: C[1], r: 56, rc });
  }
  // obstáculos físicos (deslizan, no eliminan)
  const N = 160;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    addEdge([Math.cos(a0) * R, Math.sin(a0) * R], [Math.cos(a1) * R, Math.sin(a1) * R], -1e3, 1e3, -1e3, 1e3);
  }
  for (const r of RAMPS) {
    const A = rampPt(r, 0, -r.W / 2), B = rampPt(r, r.L, -r.W / 2), C = rampPt(r, r.L, r.W / 2), D = rampPt(r, 0, r.W / 2);
    // rampas, espirales y puentes sin barreras laterales: quien va ENCIMA sale libremente por los costados.
    // Solo el canto (de h-0.5 a h) frena a quien va por el piso de abajo y no cabe debajo de la rampa.
    if (r.kind === 'main' || r.kind === 'spiral') {
      addEdge(A, B, r.h0 - 0.5, r.h0, r.h1 - 0.5, r.h1, r.id);
      addEdge(D, C, r.h0 - 0.5, r.h0, r.h1 - 0.5, r.h1, r.id);
    }
    if (r.kind === 'main') {
      addEdge(B, C, r.h1 - 0.5, r.h1, r.h1 - 0.5, r.h1, r.id);
      const sc = (CLEAR + 0.5 - r.h0) / (r.h1 - r.h0) * r.L;   // línea donde la moto ya cabe debajo
      addEdge(rampPt(r, sc, -r.W / 2), rampPt(r, sc, r.W / 2), -1, 1.5, -1, 1.5, r.id);
    }
    if (r.kind === 'spiral') {
      const s = (CLEAR + 0.5 - r.h0) / (r.h1 - r.h0) * r.L;
      if (s > 0 && s < r.L) addEdge(rampPt(r, s, -r.W / 2), rampPt(r, s, r.W / 2), -1, 1.5, -1, 1.5, r.id);
    }
    else if (r.kind === 'kick') {
      addEdge(A, B, H, H, H, r.h1, r.id);
      addEdge(D, C, H, H, H, r.h1, r.id);
      addEdge(B, C, H, r.h1, H, r.h1, r.id);
    }
  }
  for (const h of HOLES) {
    if (h.hw < 0) { addPoly(h.cx, h.cz, h.hl, 32, H - 0.6, H); continue; }
    const c = [holePt(h, -h.hl, -h.hw), holePt(h, h.hl, -h.hw), holePt(h, h.hl, h.hw), holePt(h, -h.hl, h.hw)];
    for (let i = 0; i < 4; i++) addEdge(c[i], c[(i + 1) % 4], H - 0.6, H, H - 0.6, H);
  }
  // bases de rebote (círculos): rebotan los aros y las motos se deslizan alrededor
  for (let k = 0; k < 6; k++) {
    const a0 = (15 + k * 60) * DEG, a1 = (45 + k * 60) * DEG;
    BASES.push({ lv: 0, x: Math.cos(a0) * 290, z: Math.sin(a0) * 290, r: 5 });
    BASES.push({ lv: 1, x: Math.cos(a1) * 250, z: Math.sin(a1) * 250, r: 5 });
  }
  for (const b of BASES) { b.y = b.lv ? H : 0; addPoly(b.x, b.z, b.r, 14, b.y - 0.6, b.y + 3.5); }
  // pits (reaparición)
  for (let k = 0; k < 4; k++) for (const lv of [0, 1]) {
    const th = ((lv ? 75 : 30) + k * 90) * DEG, rr = R - 12;
    PITS.push({ th, lv, x: Math.cos(th) * rr, z: Math.sin(th) * rr, y: lv ? H : 0, a: angWrap(th + Math.PI / 2 + 0.35) });
  }
  // lanzadores de aros: 4 por piso, junto a la pared
  for (const [lv, base] of [[0, 60], [1, 15]]) for (let k = 0; k < 4; k++) {
    const th = (base + k * 90) * DEG, rr = R - 4;
    const L = { i: LAUNCH.length, lv, th, x: Math.cos(th) * rr, z: Math.sin(th) * rr, y0: lv ? H : 0, base: angWrap(th + Math.PI), aim: 0, target: 0, charge: 0, recoil: 0 };
    L.aim = L.target = L.base;
    LAUNCH.push(L);
    // bloque pegado a la pared (sin rendija donde la moto pueda quedar atrapada) y con costados en cuña
    // para que quien viene pegado a la pared se desvíe suavemente
    const ca = Math.cos(th), sa = Math.sin(th), Pl = (rad, t) => [ca * rad - sa * t, sa * rad + ca * t];
    const c = [Pl(rr - 1.8, -1.8), Pl(R + 1, -6), Pl(R + 1, 6), Pl(rr - 1.8, 1.8)];
    for (let i = 0; i < 4; i++) addEdge(c[i], c[(i + 1) % 4], L.y0 - 0.6, L.y0 + 3, L.y0 - 0.6, L.y0 + 3);
  }
  // monedas giratorias para tomar moto nueva
  const cp = [[0, 150, 67.5], [0, 330, 22.5], [1, 340, 0], [1, 170, 20]];
  for (const [lv, rr, base] of cp) for (let k = 0; k < 4; k++) {
    const th = (base + k * 90) * DEG;
    COINS.push({ i: COINS.length, lv, x: Math.cos(th) * rr, z: Math.sin(th) * rr, y: lv ? H : 0, cd: 0 });
  }
})();
const SHOW = { x: Math.cos(200 * DEG) * 250, y: H, z: Math.sin(200 * DEG) * 250 };

const S = {};
function ringWall(g, rad, n, y0, y1, col, sh, sw) {
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    g.vquad(Math.cos(a0) * rad, Math.sin(a0) * rad, Math.cos(a1) * rad, Math.sin(a1) * rad, y0, y1, y0, y1, col, sw === undefined ? rad * (a1 - a0) : sw, sh === undefined ? y1 - y0 : sh);
  }
}
function ringFloor(g, r0, r1, y, n, col) {
  for (let i = 0; i < n; i++) {
    const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
    const P = (r, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
    g.quad(P(r0, a0), P(r0, a1), P(r1, a1), P(r1, a0), col, 1000, 1000, [0, 1, 0]);
  }
}
const TOWER_SCREENS = [];
function buildStatic() {
  const C_WALL = [0.3, 0.24, 0.75], C_CYAN = [0.0, 0.7, 0.9];
  const gSky = new Geo();
  for (let i = 0; i < 64; i++) {
    const a0 = i / 64 * Math.PI * 2, a1 = (i + 1) / 64 * Math.PI * 2;
    const p = (a, y) => [Math.cos(a) * 3000, y, Math.sin(a) * 3000];
    gSky.quad(p(a0, -300), p(a1, -300), p(a1, 2600), p(a0, 2600), [0, 0, 0], 1, 1);
  }
  S.sky = staticVAO(gSky);
  const gG = new Geo(), m = 3500;
  gG.quad([-m, 0, -m], [m, 0, -m], [m, 0, m], [-m, 0, m], [0, 0, 0], 1, 1);
  S.ground = staticVAO(gG);
  const gT = new Geo(), N = 180;
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    gT.v(0, H, 0, [1, 0, 0], 0, 0, 1, 1, 0, 1, 0);
    gT.v(Math.cos(a0) * R, H, Math.sin(a0) * R, [1, 0, 0], 0, 0, 1, 1, 0, 1, 0);
    gT.v(Math.cos(a1) * R, H, Math.sin(a1) * R, [1, 0, 0], 0, 0, 1, 1, 0, 1, 0);
  }
  S.deck = staticVAO(gT);
  const gW = new Geo(500000);
  ringWall(gW, R, 160, 0, H + 10, C_WALL);
  ringWall(gW, R - 0.03, 160, H - 0.6, H + 0.1, C_CYAN, 0.05);
  ringWall(gW, R - 0.03, 160, 4.0, 4.3, [0.5, 0.25, 0.8], 0.05);
  ringWall(gW, R - 0.03, 160, H + 9.6, H + 10, [0.8, 0.25, 0.65], 0.05);
  // borde del piso de cristal junto a la pared (canto luminoso)
  ringFloor(gW, R - 1.2, R, H - 0.6, 160, [0.12, 0.1, 0.3]);
  for (const h of HOLES) {
    const col = h.kind === 'ramp' ? [0.1, 0.75, 0.55] : h.kind === 'jump' ? [0.85, 0.45, 0.1] : (h.kind === 'drop' || h.kind === 'center') ? [0.85, 0.2, 0.5] : [0.25, 0.6, 1.0];
    if (h.hw < 0) {
      for (let i = 0; i < 48; i++) {
        const a0 = i / 48 * Math.PI * 2, a1 = (i + 1) / 48 * Math.PI * 2;
        gW.slab(h.cx + Math.cos(a0) * h.hl, h.cz + Math.sin(a0) * h.hl, h.cx + Math.cos(a1) * h.hl, h.cz + Math.sin(a1) * h.hl, 0.4, H - 0.6, H + 0.04, col);
      }
      continue;
    }
    const c = [holePt(h, -h.hl, -h.hw), holePt(h, h.hl, -h.hw), holePt(h, h.hl, h.hw), holePt(h, -h.hl, h.hw)];
    for (let i = 0; i < 4; i++) { const A = c[i], B = c[(i + 1) % 4]; gW.slab(A[0], A[1], B[0], B[1], 0.4, H - 0.6, H + 0.04, col); }
  }
  for (const L of LAUNCH) {   // cuña visible de cada lanzador hasta la pared
    const ca = Math.cos(L.th), sa = Math.sin(L.th), Pl = (rad, t) => [ca * rad - sa * t, sa * rad + ca * t];
    const c = [Pl(R - 5.8, -1.8), Pl(R - 0.1, -6), Pl(R - 0.1, 6), Pl(R - 5.8, 1.8)];
    for (let i = 0; i < 3; i++) gW.slab(c[i][0], c[i][1], c[i + 1][0], c[i + 1][1], 0.3, L.y0, L.y0 + 0.5, [0.9, 0.15, 0.1]);
  }
  for (const p of PITS) {
    const tx = -Math.sin(p.th), tz = Math.cos(p.th), cx = Math.cos(p.th) * (R - 0.5), cz = Math.sin(p.th) * (R - 0.5), y = p.y;
    gW.slab(cx - tx * 7.5, cz - tz * 7.5, cx + tx * 7.5, cz + tz * 7.5, 0.8, y + 6, y + 7, [0.8, 0.85, 0.95]);
    for (const s of [-1, 1]) gW.slab(cx + tx * s * 7.1, cz + tz * s * 7.1, cx + tx * s * 7.9, cz + tz * s * 7.9, 0.8, y, y + 7, [0.8, 0.85, 0.95]);
    const ix = Math.cos(p.th) * (R - 0.2), iz = Math.sin(p.th) * (R - 0.2);
    gW.vquad(ix - tx * 7, iz - tz * 7, ix + tx * 7, iz + tz * 7, y, y + 6, y, y + 6, [0.25, 0.6, 0.8]);
  }
  // pantallas: 4 en la torre circular y 4 gigantes frente a las gradas
  const screens = [];
  for (let k = 0; k < 4; k++) {
    const th = k * Math.PI / 2 + Math.PI / 4, nx = Math.cos(th), nz = Math.sin(th);
    screens.push({ c: [nx * (TOWER_R + 0.8), H + 44, nz * (TOWER_R + 0.8)], f: [nx, 0, nz], w: 24, h: 13.5 });
  }
  for (let k = 0; k < 4; k++) {
    const th = (k + 0.5) * Math.PI / 2, r = 503;
    screens.push({ c: [Math.cos(th) * r, 64, Math.sin(th) * r], f: [-Math.cos(th), 0, -Math.sin(th)], w: 72, h: 40.5, frame: true });
  }
  const gScr = new Geo();
  for (const s of screens) {
    const rx = s.f[2], rz = -s.f[0];
    const hw = s.w / 2, y0 = s.c[1] - s.h / 2, y1 = s.c[1] + s.h / 2;
    const L = [s.c[0] - rx * hw, s.c[2] - rz * hw], Rr = [s.c[0] + rx * hw, s.c[2] + rz * hw];
    gScr.quad([L[0], y0, L[1]], [Rr[0], y0, Rr[1]], [Rr[0], y1, Rr[1]], [L[0], y1, L[1]], WHITE, 1, 1, s.f);
    const bx = -s.f[0] * 1.0, bz = -s.f[2] * 1.0;
    gW.slab(L[0] + bx - rx * 1.2, L[1] + bz - rz * 1.2, Rr[0] + bx + rx * 1.2, Rr[1] + bz + rz * 1.2, 1.4, y0 - 1.2, y1 + 1.2, [0.12, 0.1, 0.3]);
    if (s.frame) for (const P of [L, Rr]) gW.slab(P[0] + bx, P[1] + bz, P[0] + bx + 0.01, P[1] + bz + 0.01, 2, 0, y0 - 1.5, [0.1, 0.08, 0.25]);
  }
  S.screens = staticVAO(gScr);
  const gBeam = new Geo();
  for (let k = 0; k < 8; k++) {
    const th = (k + 0.5) * Math.PI / 4, r = 680, x = Math.cos(th) * r, z = Math.sin(th) * r;
    gW.box(x - 3, 0, z - 3, x + 3, 180, z + 3, [0.08, 0.08, 0.18]);
    gW.box(x - 10, 180, z - 10, x + 10, 190, z + 10, [0.8, 0.85, 0.95]);
    const Hh = [x * 0.98, 185, z * 0.98], Tt = [Math.cos(th) * 330, H, Math.sin(th) * 330];
    const dir = norm(sub(Tt, Hh));
    const s1 = norm(cross(dir, [0, 1, 0])), s2 = norm(cross(dir, s1));
    for (const sv of [s1, s2]) {
      const a = 4, b = 40;
      gBeam.quad([Hh[0] - sv[0] * a, Hh[1] - sv[1] * a, Hh[2] - sv[2] * a], [Tt[0] - sv[0] * b, Tt[1] - sv[1] * b, Tt[2] - sv[2] * b],
        [Tt[0] + sv[0] * b, Tt[1] + sv[1] * b, Tt[2] + sv[2] * b], [Hh[0] + sv[0] * a, Hh[1] + sv[1] * a, Hh[2] + sv[2] * a], [0.28, 0.32, 0.5], 1, 1);
    }
  }
  S.beams = staticVAO(gBeam);
  // estructura de gradas: 3 niveles con pasillos y barandas de luz
  const TIERS = [[508, 28, 540, 48], [546, 50, 578, 72], [584, 74, 614, 96]];
  ringWall(gW, 505, 120, 0, 28, [0.08, 0.06, 0.2]);
  ringWall(gW, 504.97, 120, 27.6, 28, [0.8, 0.25, 0.65], 0.05);
  ringFloor(gW, 505, 508, 28, 120, [0.06, 0.05, 0.14]);
  for (let t = 0; t < TIERS.length; t++) {
    const [r0, , r1, y1] = TIERS[t];
    if (t < 2) {
      const nr = TIERS[t + 1][0], ny = TIERS[t + 1][1];
      ringFloor(gW, r1, nr, y1, 120, [0.05, 0.04, 0.12]);
      ringWall(gW, r1 + 0.2, 120, y1, y1 + 1.0, [0.0, 0.5, 0.8], 0.05);
      ringWall(gW, nr, 120, y1, ny, [0.06, 0.05, 0.14]);
    }
    void r0;
  }
  ringWall(gW, 614, 120, 96, 118, [0.07, 0.05, 0.18]);
  ringFloor(gW, 590, 650, 118, 120, [0.04, 0.03, 0.09]);
  ringWall(gW, 590, 120, 117.4, 118, C_CYAN, 0.05);
  // torre circular flotante (empieza por encima del piso 2: se pasa por debajo)
  const gTw = new Geo(80000), TC = [0.0, 0.65, 1.0], TN = 48;
  ringWall(gTw, TOWER_R, TN, TOWER_BOT + 6, TOWER_TOP, TC, undefined, 1000);
  for (let i = 0; i < TN; i++) {
    const a0 = i / TN * Math.PI * 2, a1 = (i + 1) / TN * Math.PI * 2;
    const P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    gTw.quad(P(12, a0, TOWER_BOT), P(12, a1, TOWER_BOT), P(TOWER_R, a1, TOWER_BOT + 6), P(TOWER_R, a0, TOWER_BOT + 6), [0.6, 0.3, 1.0], 1000, 6.6);
  }
  S.tower = staticVAO(gTw);
  for (let i = 0; i < TN; i++) {
    const a0 = i / TN * Math.PI * 2, a1 = (i + 1) / TN * Math.PI * 2;
    gW.v(0, TOWER_BOT, 0, [0.05, 0.04, 0.12], 0.5, 0.5, 1, 1, 0, -1, 0);
    gW.v(Math.cos(a0) * 12, TOWER_BOT, Math.sin(a0) * 12, [0.05, 0.04, 0.12], 0.5, 0.5, 1, 1, 0, -1, 0);
    gW.v(Math.cos(a1) * 12, TOWER_BOT, Math.sin(a1) * 12, [0.05, 0.04, 0.12], 0.5, 0.5, 1, 1, 0, -1, 0);
  }
  // anillos de luz alrededor de la torre para que se distinga desde toda la arena
  for (const y of [TOWER_BOT + 6, TOWER_BOT + 20, TOWER_BOT + 47, TOWER_TOP - 6]) ringWall(gW, TOWER_R + 0.15, TN, y - 0.5, y + 0.5, [0.2, 0.85, 1.0], 1.0);
  ringFloor(gW, 6, 11.9, TOWER_BOT - 0.05, TN, [0.7, 0.35, 1.0]);
  ringFloor(gW, 0.01, TOWER_R + 3, TOWER_TOP, TN, [0.06, 0.06, 0.14]);
  ringWall(gW, TOWER_R + 3, TN, TOWER_TOP - 1.2, TOWER_TOP, [1.0, 0.3, 0.8], 1.2);
  ringWall(gW, TOWER_R + 3, TN, TOWER_TOP, TOWER_TOP + 0.9, [0.6, 0.85, 1.0], 0.9);
  ringWall(gW, 12.05, TN, TOWER_BOT - 0.4, TOWER_BOT, [0.7, 0.4, 1.0], 0.4);
  S.walls = staticVAO(gW);
  const gS = new Geo(100000);
  for (const [r0, y0, r1, y1] of TIERS) for (let i = 0; i < 120; i++) {
    const a0 = i / 120 * Math.PI * 2, a1 = (i + 1) / 120 * Math.PI * 2;
    const P = (r, a, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    gS.quad(P(r0, a0, y0), P(r0, a1, y0), P(r1, a1, y1), P(r1, a0, y1), [0, 0, 0], r0 * (a1 - a0), Math.hypot(r1 - r0, y1 - y0), [0, 1, 0]);
  }
  S.stands = staticVAO(gS);
  const gC = new Geo(200000);
  const pal = [[0.0, 0.8, 1.0], [1.0, 0.2, 0.7], [0.5, 0.3, 1.0], [1.0, 0.5, 0.1]];
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 220; i++) {
    const th = rnd() * Math.PI * 2, r = 800 + rnd() * 1100;
    const w = 30 + rnd() * 50, d = 30 + rnd() * 50, h = 70 + Math.pow(rnd(), 1.6) * 380;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    gC.box(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, pal[i % 4]);
  }
  S.city = staticVAO(gC);
  // bases de rebote
  const gB = new Geo(60000);
  for (const b of BASES) {
    gB.vcyl(b.x, b.z, b.y - 0.6, b.y + 3.5, b.r, 32, [0.08, 0.1, 0.18]);
    gB.vcyl(b.x, b.z, b.y + 3.1, b.y + 3.5, b.r + 0.06, 32, [0.4, 0.8, 1.0], 1, false);
    gB.vcyl(b.x, b.z, b.y + 0.05, b.y + 0.35, b.r + 0.06, 32, [0.7, 0.4, 1.0], 1, false);
    gB.vcyl(b.x, b.z, b.y + 3.5, b.y + 3.6, b.r * 0.55, 24, [0.6, 0.9, 1.0], 1);
  }
  S.bases = staticVAO(gB);
  const gP = new Geo();
  gP.box(-1.8, TOWER_TOP, -1.8, 1.8, TOWER_TOP + 3, 1.8, [1.0, 0.8, 0.2]);
  gP.box(-6.5, TOWER_TOP, -1.8, -2.6, TOWER_TOP + 2, 1.8, [0.75, 0.85, 1.0]);
  gP.box(2.6, TOWER_TOP, -1.8, 6.5, TOWER_TOP + 1.3, 1.8, [1.0, 0.5, 0.25]);
  S.podium = staticVAO(gP);
}
buildStatic();
const PODIUM = [[0, 3], [-4.55, 2], [4.55, 1.3]];

// Envía al shader la lista de huecos del piso (para no dibujar suelo encima).
const HA = new Float32Array(24 * 4), HB = new Float32Array(24 * 2);
HOLES.forEach((h, i) => { HA.set([h.cx, h.cz, h.ux, h.uz], i * 4); HB.set([h.hl, h.hw], i * 2); });
gl.useProgram(prog);
gl.uniform4fv(U.uHA, HA); gl.uniform2fv(U.uHB, HB);
const holes = on => gl.uniform1i(U.uHoleN, on ? HOLES.length : 0);

// ---------- Lanzadores de aros de luz ----------
function prepWave() {
  const s = ringSched, angs = [];
  for (const lv of [0, 1]) {
    const cands = LAUNCH.filter(L => L.lv === lv && L.i !== s.prevL[lv]);
    const L = cands[Math.floor(Math.random() * cands.length)];
    let a = L.base;
    for (let t = 0; t < 40; t++) {
      a = angWrap(L.base + rand(-0.95, 0.95));
      const okPrev = s.prev[lv] === null || Math.abs(angWrap(a - s.prev[lv])) > 0.45;
      const okOther = lv === 0 || Math.abs(angWrap(a - angs[0])) > 0.7;
      if (okPrev && okOther) break;
    }
    L.target = a; L.charge = 0.001;
    s.sel[lv] = L; angs[lv] = a; s.prev[lv] = a; s.prevL[lv] = L.i;
  }
  s.prepped = true;
}
function fireWave() {
  const s = ringSched;
  for (const lv of [0, 1]) {
    const L = s.sel[lv];
    if (!L) continue;
    L.aim = L.target;
    const ca = Math.cos(L.aim), sa = Math.sin(L.aim), mx = L.x + ca * 2.9, mz = L.z + sa * 2.9;
    rings.push({ x: mx, z: mz, lv, y: L.y0 + RING_Y, vx: ca * RING_V, vz: sa * RING_V, t: 0, trail: [[mx, mz, L.y0 + 0.05, 0]] });
    L.charge = 0; L.recoil = 1;
    for (let i = 0; i < 40; i++) spark(mx, L.y0 + RING_Y, mz, ca * rand(5, 25) + rand(-4, 4), rand(-2, 6), sa * rand(5, 25) + rand(-4, 4), RING_COL);
    const pl = onFoot(player) ? player.foot : player;
    const dist = Math.hypot(L.x - pl.x, L.z - pl.z);
    if (lv === 0) Sound.ringShot(clamp(1.2 - dist / 900, 0.5, 1));
    castCut('ring', 4, rings[rings.length - 1]);
  }
  addFeedRaw('<span style="color:#ff6a4d">◎ AROS DE LUZ</span> disparados en los 2 pisos');
  s.prepped = false; s.next += RING_EVERY;
}
function breakRamp(r) {
  r.broken = RAMP_DOWN; r.build = 0;
  const col = r.kind === 'main' ? [0.1, 1, 0.7] : [1, 0.55, 0.12];
  for (let i = 0; i < 70; i++) {
    const s = Math.random() * r.L, t = rand(-r.W / 2, r.W / 2), p = rampPt(r, s, t);
    particles.push({ kind: 'chunk', x: p[0], y: rampH(r, s), z: p[1], vx: rand(-6, 6), vy: rand(2, 9), vz: rand(-6, 6), life: 1.6, decay: 0.5, col, s: rand(0.15, 0.4) });
  }
  const dist = Math.hypot(r.cx - player.x, r.cz - player.z);
  Sound.shatter(clamp(1 - dist / 350, 0.15, 1));
  addFeedRaw(`<span style="color:#ff6a4d">◎ ARO</span> rompió una ${r.kind === 'main' ? 'rampa' : 'plataforma de salto'}`);
  if (dist < 150) toast(`¡RAMPA DESTRUIDA! SE RECONSTRUYE EN ${RAMP_DOWN} s`, 1800);
}
function updateRamps(dt) {
  for (const r of RAMPS) {
    if (r.broken > 0) { r.broken -= dt; if (r.broken <= 0) { r.broken = 0; r.build = 0.001; } }
    else if (r.build < 1) r.build = Math.min(1, r.build + dt / 1.5);
  }
}
function bounceCircle(d, cx, cz, rad) {
  const dx = d.x - cx, dz = d.z - cz, dd = Math.hypot(dx, dz);
  if (dd >= rad || dd < 1e-6) return false;
  const nx = dx / dd, nz = dz / dd, vn = d.vx * nx + d.vz * nz;
  d.x = cx + nx * rad; d.z = cz + nz * rad;
  if (vn < 0) { d.vx -= 2 * vn * nx; d.vz -= 2 * vn * nz; }
  for (let i = 0; i < 25; i++) spark(d.x - nx * 1, d.y, d.z - nz * 1, nx * rand(3, 14) + rand(-5, 5), rand(1, 8), nz * rand(3, 14) + rand(-5, 5), RING_COL);
  const pl = onFoot(player) ? player.foot : player;
  if (Math.hypot(d.x - pl.x, d.z - pl.z) < 220) Sound.bump();
  return true;
}
function ringHits(d, x, z) {
  const vl = Math.hypot(d.vx, d.vz) || 1, dx = x - d.x, dz = z - d.z;
  const along = (dx * d.vx + dz * d.vz) / vl, lat = Math.abs((-dx * d.vz + dz * d.vx) / vl);
  return Math.abs(along) < RING_R + 0.6 && lat < RING_R + 0.6 && dx * dx + dz * dz < (RING_R + 0.7) * (RING_R + 0.7);
}
function updateRings(dt) {
  for (const d of rings) {
    d.t += dt;
    d.x += d.vx * dt; d.z += d.vz * dt;
    const rr = Math.hypot(d.x, d.z), lim = R - RING_R - 0.4;
    if (rr > lim) {
      const nx = d.x / rr, nz = d.z / rr, dd = d.vx * nx + d.vz * nz;
      if (dd > 0) {
        d.vx -= 2 * dd * nx; d.vz -= 2 * dd * nz;
        for (let i = 0; i < 25; i++) spark(d.x + nx * RING_R, d.y, d.z + nz * RING_R, rand(-10, 10) - nx * 8, rand(1, 8), rand(-10, 10) - nz * 8, RING_COL);
        const pl = onFoot(player) ? player.foot : player;
        if (Math.hypot(d.x - pl.x, d.z - pl.z) < 250) Sound.bump();
      }
      d.x = nx * lim; d.z = nz * lim;
    }
    for (const b of BASES) if (b.lv === d.lv) bounceCircle(d, b.x, b.z, b.r + 1.0);
    for (const sp of SPIRALS) bounceCircle(d, sp.x, sp.z, sp.r + 1.0);
    const yb = d.y - 0.5, yt = d.y + 0.5;
    for (const r of RAMPS) {
      if (!breakable(r) || !rampSolid(r) || !nearRamp(r, d.x, d.z)) continue;
      const [s, t] = rampLocal(r, d.x, d.z);
      if (s < -1.5 || s > r.L + 1.5 || Math.abs(t) > r.W / 2 + 1.5) continue;
      const h = rampH(r, s);
      if (h > yb + 0.3 && h - 0.6 < yt) breakRamp(r);
    }
    const ly = d.lv ? H : 0;
    for (const b of bikes) {
      if (!b.alive || b.immune > 0 || Math.abs(b.y - ly) > 1.6) continue;
      if (ringHits(d, b.x, b.z) || ringHits(d, b.x + Math.cos(b.a) * NOSE, b.z + Math.sin(b.a) * NOSE)) kill(b, null, 'ring');
    }
    if (onFoot(player) && player.foot.grace <= 0 && Math.abs(player.foot.y - ly) < 1.6 && ringHits(d, player.foot.x, player.foot.z)) killWalker(player, null, 'ring');
    const lp = d.trail[d.trail.length - 1];
    if (!lp || Math.hypot(d.x - lp[0], d.z - lp[1]) >= SAMPLE) d.trail.push([d.x, d.z, ly + 0.05, 0]);
    if (d.t > RING_LIFE) {
      d.dead = true;
      ghosts.push({ o: null, ring: true, P: d.trail, L: trailLen(d.trail, null), col: RING_COL, h: TRAIL_H });
      for (let i = 0; i < 50; i++) spark(d.x, d.y, d.z, rand(-8, 8), rand(-2, 8), rand(-8, 8), RING_COL);
    }
  }
  if (rings.some(d => d.dead)) rings = rings.filter(d => !d.dead);
}

// Gira suavemente las torretas de los lanzadores hacia su objetivo.
function updateLaunchers(dt) {
  for (const L of LAUNCH) {
    L.aim += angWrap(L.target - L.aim) * Math.min(1, dt * 2.5);
    L.recoil = Math.max(0, L.recoil - dt * 3);
    if (L.charge > 0) L.charge += dt;
  }
}

// ======================= Espectáculo: reflectores, faros de la torre y motas de luz =======================
// La cantidad de efectos depende de quality.fx (2 = todo, 1 = reducido, 0 = mínimo); ver main.js.
const SPOT_COLS = [[0.4, 0.9, 1], [1, 0.4, 0.9], [0.9, 0.9, 1], [0.6, 0.4, 1], [0.3, 1, 0.7], [1, 0.6, 0.3]];
const gSpot = new Geo(4000), vSpot = makeVAO();
const spotU = new Float32Array(24), spotC = new Float32Array(18);   // datos de los círculos de luz para el shader del piso
let spotN = 0, stageT = 0, killT = -100, lastExcite = 0;
const MOTE_N = 900, MOTE_BOX = 140;
// Motas: cada una es un cuadradito con un número aleatorio; el shader las mueve y las pone de cara a la cámara.
const vMotes = (() => {
  const g = new Geo(MOTE_N * 6 * FLOATS);
  const cols = [[0.5, 0.9, 1], [1, 0.5, 0.9], [0.8, 0.7, 1], [1, 0.85, 0.5]];
  for (let i = 0; i < MOTE_N; i++) {
    const s = [Math.random(), Math.random(), Math.random()], c = cols[i % 4], size = rand(0.18, 0.5), ph = Math.random();
    const V = (u, w) => g.v(s[0], s[1], s[2], c, u, w, size, ph, 0, 1, 0);
    V(0, 0); V(1, 0); V(1, 1); V(0, 0); V(1, 1); V(0, 1);
  }
  return staticVAO(g);
})();

// Haz de luz como dos rectángulos cruzados, de ancho a en el origen a ancho b en el destino.
function beamQuads(g, O, T, a, b, c) {
  const dir = norm(sub(T, O));
  let s1 = cross(dir, [0, 1, 0]);
  s1 = Math.hypot(s1[0], s1[1], s1[2]) < 1e-3 ? [1, 0, 0] : norm(s1);
  const s2 = norm(cross(dir, s1));
  for (const s of [s1, s2]) {
    g.quad([O[0] - s[0] * a, O[1] - s[1] * a, O[2] - s[2] * a], [T[0] - s[0] * b, T[1] - s[1] * b, T[2] - s[2] * b],
      [T[0] + s[0] * b, T[1] + s[1] * b, T[2] + s[2] * b], [O[0] + s[0] * a, O[1] + s[1] * a, O[2] + s[2] * a], c, 1, 1);
  }
}

// Se llama en cada fotograma desde loop(): mueve los reflectores y detecta eliminaciones (pulso en el piso).
function updateStage(dt) {
  stageT += dt * (1 + excite * 1.5);                  // con emoción, los reflectores barren más rápido
  if (excite > lastExcite + 0.3) killT = time;       // acaba de haber una eliminación
  lastExcite = excite;
  gSpot.reset();
  spotN = quality.fx >= 2 ? 6 : quality.fx >= 1 ? 3 : 0;
  for (let k = 0; k < spotN; k++) {
    const kk = k * (6 / spotN);                       // con 3 reflectores, se reparten alrededor igual
    const th0 = (kk + 0.5) * Math.PI / 3;
    const O = [Math.cos(th0) * 600, 118, Math.sin(th0) * 600];   // colgados del borde alto de las gradas
    const tA = th0 + Math.sin(stageT * 0.19 + kk * 1.1) * 0.8;
    const tr = 120 + 220 * (0.5 + 0.5 * Math.sin(stageT * 0.23 + kk * 1.7));
    const T = [Math.cos(tA) * tr, 0, Math.sin(tA) * tr];
    beamQuads(gSpot, O, T, 1.5, 14, SPOT_COLS[kk]);
    spotU.set([T[0], T[2], 18, 1], k * 4); spotC.set(SPOT_COLS[kk], k * 3);
  }
  if (quality.fx >= 1) for (let k = 0; k < 3; k++) {   // 3 faros girando en la cima de la torre
    const ph = time * 0.4 + k * Math.PI * 2 / 3, el = 55 * DEG, L = 260, y0 = TOWER_TOP + 1;
    beamQuads(gSpot, [0, y0, 0], [Math.cos(ph) * Math.cos(el) * L, y0 + Math.sin(el) * L, Math.sin(ph) * Math.cos(el) * L], 0.8, 20,
      k % 2 ? [1, 0.3, 0.8] : [0.2, 0.85, 1]);
  }
  upload(vSpot, gSpot);
}
// Datos de reflectores y efectos para el shader (se llama al empezar a dibujar cada vista).
function setStageUniforms() {
  gl.uniform1f(U.uFx, quality.fx); gl.uniform1f(U.uKillT, killT);
  gl.uniform1i(U.uSpotN, spotN); gl.uniform4fv(U.uSpot, spotU); gl.uniform3fv(U.uSpotC, spotC);
}
// Dibuja haces y motas (con mezcla aditiva, ya activada por drawWorld).
function drawStageFx() {
  drawS(vSpot, 16);
  const n = quality.fx >= 2 ? MOTE_N : quality.fx >= 1 ? 350 : 0;
  if (n) {
    gl.uniform1f(U.uMoteBox, MOTE_BOX); gl.uniform1i(U.uMode, 17);
    gl.bindVertexArray(vMotes.vao); gl.drawArrays(gl.TRIANGLES, 0, n * 6);
    gl.uniform1f(U.uMoteBox, 0);
  }
}
