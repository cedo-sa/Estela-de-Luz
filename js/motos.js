// motos.js — Modelos 3D de motos y pilotos, física, piloto a pie y eliminaciones.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ---------- Modelos: moto, llantas, piloto sentado y piloto a pie ----------
const BODY_PIV = 0.45, RIDER_PIV = 0.8;
const SUIT = [0.11, 0.12, 0.16], ARMOR = [0.22, 0.23, 0.29], VISOR = [0.03, 0.03, 0.05];
function buildBody(c, type) {
  const g = new Geo(30000);
  const dark = [0.1, 0.11, 0.14], metal = [0.55, 0.58, 0.65], body = c.map(v => v * 0.9), glass = [0.1, 0.16, 0.26];
  // Basculante doble y ancho (deja sitio a la llanta trasera ancha)
  for (const s of [-1, 1]) {
    g.beam([-0.52, 0.26, s * 0.14], [-0.22, 0.31, s * 0.14], 0.07, metal);
    g.beam([-0.22, 0.31, s * 0.14], [-0.06, 0.34, s * 0.08], 0.07, metal);
  }
  g.mbox(-0.18, 0.16, -0.13, 0.22, 0.46, 0.13, dark);
  g.mbox(-0.1, 0.25, -0.136, 0.15, 0.275, 0.136, c, 1);
  g.beam([0.36, 0.72, 0], [-0.05, 0.42, 0], 0.08, dark);
  // Escape grueso con silenciador y salida de luz
  g.beam([0.06, 0.22, 0.15], [-0.3, 0.34, 0.17], 0.08, metal);
  g.tube([-0.28, 0.33, 0.17], [-0.68, 0.45, 0.17], 0.062, 0.05, 14, metal);
  g.ellip([-0.68, 0.45, 0.17], 0.02, 0.05, 0.05, c, 1);
  for (const s of [-1, 1]) {   // horquilla invertida gruesa, separada para la llanta delantera ancha
    g.beam([0.54, 0.26, s * 0.1], [0.41, 0.73, s * 0.1], 0.055, metal);
    g.beam([0.5, 0.41, s * 0.1], [0.41, 0.73, s * 0.1], 0.068, [0.2, 0.21, 0.25]);
  }
  g.taper(-0.74, -0.34, 0.555, 0.585, 0.56, 0.6, 0.11, 0.11, dark);   // guardabarros trasero sobre la llanta
  g.taper(0.38, 0.72, 0.53, 0.57, 0.5, 0.53, 0.08, 0.07, body);   // guardabarros delantero
  if (type === 2) {
    g.taper(-0.08, 0.34, 0.5, 0.7, 0.52, 0.76, 0.13, 0.16, body);
    for (const s of [-1, 1]) {
      g.beam([0.36, 0.72, s * 0.06], [0.0, 0.3, s * 0.14], 0.035, c, 0.6);
      g.beam([0.36, 0.72, s * 0.06], [-0.12, 0.55, s * 0.12], 0.035, dark);
    }
    g.taper(0.4, 0.52, 0.6, 0.72, 0.62, 0.7, 0.1, 0.08, dark);
    g.ball([0.54, 0.66, 0], 0.075, [0.95, 0.97, 1], 1);
    g.beam([0.38, 0.84, -0.26], [0.38, 0.84, 0.26], 0.035, dark);
  } else {
    const lo = type === 1 ? -0.05 : 0, nose = type === 1 ? 0.8 : 0.66;
    g.taper(-0.08, 0.34, 0.48, 0.66 + lo, 0.5, 0.74 + lo, 0.12, 0.155, body);
    g.taper(0.3, nose, 0.4, 0.78 + lo, 0.47, type === 1 ? 0.55 : 0.62, 0.17, 0.06, body);
    g.taper(0.36, type === 1 ? 0.62 : 0.58, 0.76 + lo, 0.93 + lo * 1.6, 0.66 + lo, 0.72 + lo, 0.11, 0.05, glass, 0.15);
    g.mbox(nose - 0.02, 0.53, -0.05, nose + 0.02, 0.59, 0.05, WHITE, 1);
    g.beam([0.4, 0.78, -0.21], [0.4, 0.78, 0.21], 0.035, dark);
    if (type === 1) for (const s of [-1, 1]) g.taper(0.46, 0.62, 0.5, 0.53, 0.5, 0.53, s * 0.17, s * 0.24, c, 0.7);
  }
  g.taper(-0.42, -0.06, 0.6, 0.67, 0.56, 0.645, 0.11, 0.12, dark);
  const tail = type === 1 ? -0.92 : -0.8;
  g.taper(tail, -0.4, 0.67, 0.75, 0.56, 0.7, 0.05, 0.12, body);
  g.mbox(tail - 0.02, 0.69, -0.05, tail + 0.02, 0.735, 0.05, [1, 0.15, 0.25], 1);
  for (const s of [-1, 1]) {
    g.mbox(-0.04, 0.585, s > 0 ? 0.14 : -0.15, 0.32, 0.605, s > 0 ? 0.15 : -0.14, c, 1);
    g.beam([0.34, 0.5, s * 0.16], [0.62, 0.56, s * 0.075], 0.02, c, 1);
    g.beam([-0.4, 0.62, s * 0.115], [tail + 0.02, 0.71, s * 0.055], 0.018, c, 1);
  }
  widen(g, 1.25);   // carrocería más ancha y robusta
  g.shift(0, -BODY_PIV, 0);
  return staticVAO(g);
}
// Medio ancho de las llantas (deportivas, anchas, de pista). La trasera es mucho más ancha.
const TIRE_HW_F = 0.08, TIRE_HW_R = 0.125;
function buildWheel(c, front, lo) {
  const g = new Geo(40000); g.lo = !!lo;
  const R = front ? 0.255 : 0.27, hw = front ? TIRE_HW_F : TIRE_HW_R;   // radio y medio ancho de la llanta
  const shR = hw * 0.6, side = R - shR, rimR = side - 0.012;            // hombro redondeado, flanco y aro
  const tire = [0.045, 0.045, 0.055], metal = [0.6, 0.62, 0.7], rimC = [0.08, 0.08, 0.1];
  // Banda de rodadura: centro plano y hombros redondeados (como una llanta de pista), hecha con aros cónicos.
  const rad = z => { const e = Math.abs(z) - (hw - shR); return e <= 0 ? R : side + Math.sqrt(Math.max(0, shR * shR - e * e)); };
  const N = 12;
  for (let i = 0; i < N; i++) {
    const z0 = -hw + 2 * hw * i / N, z1 = -hw + 2 * hw * (i + 1) / N;
    g.tube([0, 0, z0], [0, 0, z1], rad(z0), rad(z1), 32, tire);
  }
  g.tube([0, 0, -0.007], [0, 0, 0.007], R + 0.002, R + 0.002, 32, c, 0.5);   // línea de luz en el centro
  const face = hw * 0.55;                                                     // la cara del aro va un poco hundida
  for (const s of [-1, 1]) {
    const z = s * hw;
    g.ring(0, 0, z, rimR, side, 32, tire, 0, s);                             // flanco
    g.ring(0, 0, z + s * 0.002, side - 0.03, side - 0.012, 32, c, 1, s);     // franja de neón en el flanco
    g.ring(0, 0, z + s * 0.003, rimR - 0.012, rimR, 32, c, 0.8, s);          // borde del aro
    g.tube([0, 0, s * face], [0, 0, z], rimR - 0.006, rimR - 0.006, 28, rimC);   // interior del aro
    g.ring(0, 0, s * face, 0.05, rimR, 20, rimC, 0, s);
    for (let k = 0; k < 3; k++) for (const d of [-0.2, 0.2]) {               // 3 radios dobles (estilo deportivo)
      const a = k / 3 * Math.PI * 2 + d;
      g.beam([Math.cos(a - d) * 0.05, Math.sin(a - d) * 0.05, s * (face + 0.006)], [Math.cos(a) * (rimR - 0.01), Math.sin(a) * (rimR - 0.01), s * (face + 0.006)], 0.026, metal);
    }
    if (front || s > 0) {                                                     // disco de freno (2 delante, 1 detrás)
      g.ring(0, 0, s * (face + 0.016), 0.085, 0.15, 24, [0.5, 0.52, 0.58], 0, s);
      g.ring(0, 0, s * (face + 0.017), 0.14, 0.15, 24, c, 0.6, s);
    }
  }
  g.cyl(0, 0, -hw - 0.04, hw + 0.04, 0.042, 10, metal);   // eje
  return staticVAO(g);
}
// Ensancha un modelo en Z (a lo ancho) para que se vea más robusto.
function widen(g, s) {
  for (let i = 0; i < g.n; i += FLOATS) {
    g.a[i + 2] *= s;
    const nx = g.a[i + 10], ny = g.a[i + 11], nz = g.a[i + 12] / s, l = Math.hypot(nx, ny, nz) || 1;
    g.a[i + 10] = nx / l; g.a[i + 11] = ny / l; g.a[i + 12] = nz / l;
  }
}
function helmet(g, o, c, ch, hc) {
  const P = (dx, dy, dz) => [o[0] + dx, o[1] + dy, o[2] + dz];
  g.ellip(P(0, 0, 0), 0.145, 0.128, 0.118, hc);
  g.ellip(P(0.05, -0.008, 0), 0.1, 0.066, 0.104, VISOR);
  g.ellip(P(0.105, 0.01, 0), 0.022, 0.011, 0.088, c, 1);
  if (ch.helmet === 'round') g.tube(P(0.12, 0.07, 0), P(-0.13, 0.11, 0), 0.014, 0.014, 6, c, 1);
  if (ch.helmet === 'tail') {
    const Q = [[-0.11, 0.04], [-0.23, 0.01], [-0.37, -0.07], [-0.47, -0.15], [-0.53, -0.21]].map(([x, y]) => P(x, y, 0));
    for (let i = 0; i < Q.length - 1; i++) g.tube(Q[i], Q[i + 1], 0.045 - i * 0.009, 0.036 - i * 0.008, 8, i > 1 ? c : hc.map(v => v * 0.6), i > 1 ? 0.8 : 0);
  }
  if (ch.helmet === 'guard') {
    g.ellip(P(0.08, -0.075, 0), 0.07, 0.05, 0.09, ARMOR);
    g.ellip(P(-0.31, -0.11, 0), 0.12, 0.1, 0.15, ARMOR);
    g.mbox(o[0] - 0.45, o[1] - 0.19, o[2] - 0.1, o[0] - 0.31, o[1] - 0.05, o[2] + 0.1, ARMOR);
  }
  if (ch.helmet === 'crest') {
    for (const z of [0.006, -0.006]) g.face([P(0.11, 0.11, z), P(-0.21, 0.18, z), P(-0.29, 0.05, z), P(-0.05, 0.12, z)], c, 1);
  }
  if (ch.helmet === 'eyes') for (const s of [-1, 1]) g.ball(P(0.14, 0.01, s * 0.045), 0.022, c, 1);
}
function buildRider(c, ch, lo) {
  const g = new Geo(80000), k = ch.build; g.lo = !!lo;
  const hc = ch.hc || c.map(v => v * 0.55 + 0.15);
  const off = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
  for (const s of [-1, 1]) {
    // Piernas: abrazan el depósito (más abiertas porque la moto es más ancha)
    const hip = [-0.2, 0.72, s * 0.1 * k], knee = [0.14, 0.6, s * 0.21 * k], ankle = [0.0, 0.37, s * 0.18];
    g.tube(hip, knee, 0.082 * k, 0.06 * k, 12, SUIT);                                   // muslo
    g.ellip(knee, 0.072 * k, 0.064 * k, 0.064 * k, ARMOR);                              // rodillera
    g.ellip(off(knee, [0.0, -0.035, s * 0.055 * k]), 0.045, 0.028, 0.018, c, 1, 5, 9);        // deslizador de rodilla brillante
    g.tube(knee, ankle, 0.06 * k, 0.044, 12, SUIT);                                     // pantorrilla
    g.ellip(off(knee, [0.035, -0.12, 0]), 0.035, 0.08, 0.05 * k, ARMOR, 0, 5, 9);                // protector de espinilla
    g.tube(off(ankle, [0, -0.01, 0]), off(ankle, [-0.02, 0.12, 0]), 0.052, 0.05, 10, ARMOR);   // caña de la bota
    g.ellip([0.05, 0.34, s * 0.18], 0.1, 0.052, 0.05, ARMOR);                           // pie
    g.ellip([0.13, 0.335, s * 0.18], 0.032, 0.022, 0.03, c, 1, 5, 9);                         // puntera brillante
    g.tube(off(hip, [0.02, 0.055, s * 0.05 * k]), off(knee, [0, 0.055, s * 0.05 * k]), 0.011, 0.011, 5, c, 1);
    // Brazos: hombrera, codera, antebrazo y guante con nudillera
    const sh = [0.12, 0.98, s * 0.15 * k], el = [0.28, 0.86, s * 0.22 * k], hand = [0.4, 0.785, s * 0.245];
    g.ellip(sh, 0.092 * k, 0.076 * k, 0.092 * k, ARMOR);
    g.tube(sh, el, 0.054 * k, 0.046 * k, 12, SUIT);
    g.ellip(off(el, [0.0, 0.01, s * 0.01]), 0.05 * k, 0.05 * k, 0.05 * k, ARMOR, 0, 5, 9);      // codera
    g.tube(el, hand, 0.047 * k, 0.036, 12, SUIT);
    g.tube(off(hand, [-0.075, 0.035, 0]), off(hand, [-0.02, 0.01, 0]), 0.046, 0.044, 10, ARMOR);   // puño del guante
    g.ellip(hand, 0.055, 0.04, 0.048, ARMOR);
    g.ellip(off(hand, [0.02, 0.028, 0]), 0.032, 0.014, 0.038, c, 1, 5, 9);                    // nudillera
    g.tube(off(sh, [0, 0.05 * k, s * 0.02]), off(el, [0, 0.045 * k, s * 0.02]), 0.01, 0.01, 5, c, 1);
  }
  // Cadera, cintura estrecha y pecho ancho (inclinado hacia delante)
  g.ellip([-0.17, 0.75, 0], 0.14, 0.1, 0.15 * k, SUIT);
  g.tube([-0.16, 0.77, 0], [-0.02, 0.87, 0], 0.12 * k, 0.125 * k, 16, SUIT);           // abdomen
  g.tube([-0.155, 0.775, 0], [-0.125, 0.795, 0], 0.128 * k, 0.128 * k, 16, c, 0.7);   // cinturón de luz
  g.tube([-0.02, 0.87, 0], [0.1, 0.96, 0], 0.125 * k, 0.16 * k, 16, SUIT);             // pecho
  g.ellip([0.08, 0.94, 0], 0.16 * k, 0.12 * k, 0.18 * k, SUIT);
  g.ellip([0.03, 0.88, 0], 0.13 * k, 0.1 * k, 0.13 * k, ARMOR);                         // peto
  g.ellip([-0.03, 1.04, 0], 0.14, 0.065, 0.085 * k, ARMOR);                             // joroba aerodinámica en la espalda
  g.tube([-0.25, 0.86, 0], [-0.13, 1.03, 0], 0.016, 0.016, 6, c, 1);                    // línea de luz por la columna
  g.tube([-0.13, 1.03, 0], [0.07, 1.1, 0], 0.016, 0.016, 6, c, 1);
  g.tube([0.15, 1.0, 0], [0.21, 1.05, 0], 0.05, 0.05, 10, SUIT);
  helmet(g, [0.25, 1.09, 0], c, ch, hc);
  g.shift(0, -RIDER_PIV, 0);
  return staticVAO(g);
}
function buildWalker(c, ch) {   // piloto de pie (1,8 m), con piernas y brazos articulados
  const k = ch.build, hc = ch.hc || c.map(v => v * 0.55 + 0.15);
  const gt = new Geo(60000), gl1 = new Geo(20000), ga = new Geo(20000);
  gt.ellip([0, 0.95, 0], 0.13, 0.11, 0.17 * k, SUIT);
  gt.tube([0, 0.97, 0], [0.02, 1.36, 0], 0.15 * k, 0.17 * k, 16, SUIT);
  gt.ellip([0.03, 1.33, 0], 0.15 * k, 0.13 * k, 0.2 * k, ARMOR);
  gt.tube([-0.16, 1.0, 0], [-0.17, 1.4, 0], 0.016, 0.016, 6, c, 1);
  gt.tube([0.17, 1.02, 0.08], [0.15, 1.36, 0.12], 0.012, 0.012, 5, c, 1);
  gt.tube([0.17, 1.02, -0.08], [0.15, 1.36, -0.12], 0.012, 0.012, 5, c, 1);
  for (const s of [-1, 1]) gt.ellip([0.0, 1.42, s * 0.2 * k], 0.09 * k, 0.07 * k, 0.09 * k, ARMOR);
  gt.tube([0, 0.985, 0], [0.002, 1.02, 0], 0.157 * k, 0.158 * k, 16, c, 0.7);         // cinturón de luz
  gt.ellip([0.12, 1.15, 0], 0.05, 0.12, 0.11 * k, ARMOR);                               // placa del abdomen
  gt.ellip([-0.15, 1.33, 0], 0.07, 0.13, 0.12 * k, ARMOR);                              // joroba aerodinámica
  gt.tube([0.02, 1.44, 0], [0.03, 1.56, 0], 0.055, 0.055, 10, SUIT);
  helmet(gt, [0.04, 1.66, 0], c, ch, hc);
  gl1.tube([0, 0, 0], [0.02, -0.44, 0], 0.078 * k, 0.06 * k, 12, SUIT);
  gl1.ellip([0.03, -0.44, 0], 0.07 * k, 0.06, 0.065, ARMOR);
  gl1.tube([0.02, -0.44, 0], [0, -0.86, 0], 0.056 * k, 0.045, 12, SUIT);
  gl1.ellip([0.06, -0.9, 0], 0.12, 0.05, 0.058, ARMOR);
  gl1.tube([0.07, -0.05, 0], [0.07, -0.4, 0], 0.01, 0.01, 5, c, 1);
  gl1.ellip([0.09, -0.46, 0], 0.02, 0.04, 0.035, c, 1, 5, 9);                                 // deslizador de rodilla
  gl1.tube([0.005, -0.7, 0], [0, -0.86, 0], 0.055, 0.052, 10, ARMOR);                   // caña de la bota
  gl1.ellip([0.16, -0.9, 0], 0.03, 0.025, 0.04, c, 1, 5, 9);                                  // puntera brillante
  ga.tube([0, 0, 0], [0, -0.3, 0], 0.052 * k, 0.045 * k, 10, SUIT);
  ga.ball([0, -0.3, 0], 0.045 * k, SUIT);
  ga.tube([0, -0.3, 0], [0.04, -0.56, 0], 0.044 * k, 0.037, 10, SUIT);
  ga.ellip([0.05, -0.62, 0], 0.045, 0.055, 0.04, ARMOR);
  ga.tube([0.045, -0.02, 0], [0.045, -0.28, 0], 0.009, 0.009, 5, c, 1);
  ga.ellip([-0.025, -0.3, 0], 0.04, 0.05, 0.048 * k, ARMOR, 0, 5, 9);                            // codera
  ga.tube([0.03, -0.46, 0], [0.045, -0.56, 0], 0.046, 0.044, 10, ARMOR);                // puño del guante
  ga.ellip([0.075, -0.62, 0], 0.022, 0.032, 0.036, c, 1, 5, 9);                               // nudillera
  return { torso: staticVAO(gt), leg: staticVAO(gl1), arm: staticVAO(ga), k };
}
const vaoCache = {};
const cached = (key, fn) => vaoCache[key] || (vaoCache[key] = fn());
const bodyVAO = b => cached(`b${b.idx}_${b.bike}`, () => buildBody(b.col, b.bike));
const wheelVAO = (b, f, lo) => cached(`w${b.idx}${f ? 'f' : 'r'}${lo ? 'L' : ''}`, () => buildWheel(b.col, f, lo));
const riderVAO = (b, lo) => cached(`r${b.idx}_${b.char}${lo ? 'L' : ''}`, () => buildRider(b.col, CHARS[b.char], lo));   // lo = versión ligera para lejos
const walkerVAO = b => cached(`k${b.idx}_${b.char}`, () => buildWalker(b.col, CHARS[b.char]));

// ======================= Geometría 2D =======================
function distPointSeg(px, pz, ax, az, bx, bz) {
  const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
  let t = l2 > 0 ? ((px - ax) * ex + (pz - az) * ez) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + ex * t), pz - (az + ez * t));
}
function segX(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), d2 = (bx - ax) * (dz - az) - (bz - az) * (dx - ax);
  const d3 = (dx - cx) * (az - cz) - (dz - cz) * (ax - cx), d4 = (dx - cx) * (bz - cz) - (dz - cz) * (bx - cx);
  return d1 * d2 < 0 && d3 * d4 < 0;
}
function raySeg(ox, oz, dx, dz, px, pz, qx, qz) {
  const ex = qx - px, ez = qz - pz, den = dx * ez - dz * ex;
  if (Math.abs(den) < 1e-9) return Infinity;
  const wx = px - ox, wz = pz - oz;
  const t = (wx * ez - wz * ex) / den, u = (wx * dz - wz * dx) / den;
  return (t > 0 && u >= 0 && u <= 1) ? t : Infinity;
}
function eachSeg(P, head, fn) {
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], c = i + 1 < n ? P[i + 1] : head;
    if (!c) break;
    if (fn(a, c)) return true;
  }
  return false;
}
function trailLen(P, head) {
  let t = 0;
  for (let i = 0; i + 1 < P.length; i++) t += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]);
  if (head && P.length) t += Math.hypot(head[0] - P[P.length - 1][0], head[1] - P[P.length - 1][1]);
  return t;
}
function trimTrail(P, head, L) {
  if (L <= 0.05) { P.length = 0; return; }
  let total = trailLen(P, head);
  while (P.length >= 2) {
    const s0 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
    if (total - s0 < L) break;
    total -= s0; P.shift();
  }
  if (total > L && P.length) {
    const nx = P.length >= 2 ? P[1] : head;
    if (nx) {
      const s0 = Math.hypot(nx[0] - P[0][0], nx[1] - P[0][1]);
      if (s0 > 1e-6) {
        const k = Math.min(1, (total - L) / s0);
        for (let j = 0; j < 4; j++) P[0][j] += (nx[j] - P[0][j]) * k;
      }
    }
  }
}
function boxOf(P) {
  if (!P.length) return null;
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of P) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < z0) z0 = p[1]; if (p[1] > z1) z1 = p[1]; }
  return [x0 - 3, z0 - 3, x1 + 3, z1 + 3];
}

// ======================= Física =======================
let supKind = '';   // tipo de superficie de la última consulta (para el giro asistido en espirales)
function support(x, z, y) {
  let h = 0; supKind = '';
  if (y + STEP >= H && x * x + z * z < R * R && !inHole(x, z)) h = H;
  for (const r of RAMPS) {
    if (!rampSolid(r) || !nearRamp(r, x, z)) continue;
    const [s, t] = rampLocal(r, x, z);
    if (s < 0 || s > r.L || Math.abs(t) > r.W / 2) continue;
    const rh = rampH(r, s);
    if (rh <= y + STEP && rh >= h) { h = rh; supKind = r.kind; }
  }
  return h;
}

function collideEdges(b, minSp = 12) {
  let hit = 0;
  for (const e of EDGES) {
    if (e.ramp >= 0 && !rampSolid(RAMPS[e.ramp])) continue;
    const dx = b.x - e.mx, dz = b.z - e.mz, rr = e.hl + BR;
    if (dx * dx + dz * dz > rr * rr) continue;
    const ex = e.bx - e.ax, ez = e.bz - e.az, l2 = ex * ex + ez * ez;
    let t = l2 > 0 ? ((b.x - e.ax) * ex + (b.z - e.az) * ez) / l2 : 0;
    t = clamp(t, 0, 1);
    const lo = e.loA + (e.loB - e.loA) * t, hi = e.hiA + (e.hiB - e.hiA) * t;
    if (!(hi > b.y + STEP && lo < b.y + CLEAR)) continue;
    const qx = e.ax + ex * t, qz = e.az + ez * t;
    const d = Math.hypot(b.x - qx, b.z - qz);
    if (d < BR && d > 1e-6) {
      const nx = (b.x - qx) / d, nz = (b.z - qz) / d;
      b.x = qx + nx * BR; b.z = qz + nz * BR;
      const ca = Math.cos(b.a), sa = Math.sin(b.a), dn = ca * nx + sa * nz;
      if (dn < 0) {
        let tx = -nz, tz = nx;
        if (ca * tx + sa * tz < 0) { tx = -tx; tz = -tz; }
        b.a = Math.atan2(tz + nz * 0.08, tx + nx * 0.08);   // se desliza por la pared y se despega un poco
        b.speed = Math.max(minSp, b.speed * (1 - 0.5 * (-dn)));
        hit = Math.max(hit, -dn);
      }
    }
  }
  // red de seguridad: si una moto quedara metida bajo una rampa donde no cabe, se sube a la superficie
  // (ya no se la empuja de lado a lado, que era lo que la dejaba atascada a baja velocidad)
  for (const r of RAMPS) {
    if (r.kind === 'kick' || !rampSolid(r) || !nearRamp(r, b.x, b.z)) continue;
    const [s, t] = rampLocal(r, b.x, b.z);
    if (s < 0 || s > r.L || Math.abs(t) > r.W / 2) continue;
    const h = rampH(r, s);
    if (h > b.y + STEP && h - 0.5 < b.y + CLEAR) { b.y = h; if ('gvy' in b) b.gvy = 0; }
  }
  return hit;
}

function activateTurbo(b) {
  if (!b.alive || b.energy < 1 || b.turboT > 0 || b.air || state !== 'play') return;
  b.turboT = TURBO_S; b.energy = 0;
  if (b.human) { Sound.turbo(); vibrate(40); }
}

// ¿Esta moto usa ahora el giro clásico 90°? (En las espirales siempre se gira libre, si no no se podrían subir.)
const classicTurn = b => cfg.turn === 'clasico' && !b.onSpiral;
// Ordena un giro de 90° (dir = +1 derecha, -1 izquierda). Se pueden encadenar como mucho dos.
function queueTurn(b, dir) { b.turnLeft = clamp(b.turnLeft + dir * Math.PI / 2, -Math.PI, Math.PI); }

function moveBike(b, dt) {
  const bt = BIKES[b.bike];
  b.steer += (b.steerIn - b.steer) * Math.min(1, dt * (b.human ? 6 : 9));
  if (b.turboT > 0) { b.turboT = Math.max(0, b.turboT - dt); }
  else b.energy = Math.min(1, b.energy + dt * bt.turbo / TURBO_RECHARGE);
  const boost = b.turboT > 0 ? TURBO_K : 1;
  const cr = cruise() * bt.spd * boost;
  if (!b.air) {
    const target = b.brake ? BRAKE_SPEED : cr;
    if (b.speed < target) b.speed = Math.min(target, b.speed + (boost > 1 ? 40 : 18) * dt);
    else b.speed = Math.max(target, b.speed - (b.brake ? 40 : 8) * dt);
  }
  const maxOm = Math.min(2.6, A_LAT * bt.turn * (b.onSpiral ? 2.4 : 1) / Math.max(5, b.speed));   // en la espiral se gira más para poder seguirla
  // Derrape: en giros cerrados a alta velocidad la moto "patina" un poco (drift de 0 a 1).
  const driftT = !b.air && b.speed > 38 && Math.abs(b.steer) > 0.65
    ? clamp((Math.abs(b.steer) - 0.65) / 0.3, 0, 1) * clamp((b.speed - 38) / 15, 0, 1) : 0;
  b.drift += (driftT - b.drift) * Math.min(1, dt * (driftT > b.drift ? 4 : 3));
  if (classicTurn(b)) {
    // Giro clásico 90°: la moto gira de golpe el ángulo pendiente (turnLeft), sin girar con el volante.
    const rot = Math.sign(b.turnLeft) * Math.min(Math.abs(b.turnLeft), 18 * dt);
    b.turnLeft -= rot; b.omega = rot / dt;
  } else {
    b.turnLeft = 0;
    // Giro con peso: la velocidad de giro (omega) no cambia de golpe, se acerca poco a poco a la deseada.
    const target = b.steer * maxOm * (b.air ? 0.35 : 1) * (1 + 0.15 * b.drift);
    b.omega += (target - b.omega) * Math.min(1, dt * (b.onSpiral ? 14 : b.human ? 16 : 10));   // jugador: respuesta rápida (el volante ya se suaviza con b.steer)
  }
  if (b.drift > 0.05) b.speed = Math.max(0, b.speed - 5 * b.drift * dt);   // derrapar frena un poco
  b.slip += (Math.sign(b.omega) * 0.38 * b.drift - b.slip) * Math.min(1, dt * 6);   // ángulo visual del derrape
  if (b.drift > 0.4 && Math.random() < 0.35 * b.drift * (quality.low ? 0.4 : 1)) {
    const me = onFoot(player) ? player.foot : player;
    if (Math.abs(b.x - me.x) + Math.abs(b.z - me.z) < 160) {   // chispas solo si se ven
      const r = rear(b), sd = -Math.sign(b.omega);
      const c = Math.random() < 0.5 ? b.col : [1, 0.85, 0.5];
      spark(r[0], r[2] + 0.1, r[1], -Math.sin(b.a) * sd * rand(3, 8) + rand(-2, 2), rand(1, 4), Math.cos(b.a) * sd * rand(3, 8) + rand(-2, 2), c);
    }
  }
  b.a = angWrap(b.a + b.omega * dt);
  b.x += Math.cos(b.a) * b.speed * dt;
  b.z += Math.sin(b.a) * b.speed * dt;
  if (b.air) {
    b.vy -= G * dt; b.y += b.vy * dt;
    const sh = support(b.x, b.z, b.y);
    if (b.y <= sh) {
      const imp = -b.vy; b.y = sh; b.air = false; b.vy = 0; b.gvy = 0;
      b.susV -= clamp(imp * 0.22, 0, 4.5);   // la suspensión se hunde al aterrizar
      if (imp > 5) {
        b.speed *= 1 - clamp((imp - 5) / 60, 0, 0.2);
        for (let i = 0; i < 10; i++) spark(b.x, b.y + 0.1, b.z, rand(-8, 8), rand(1, 5), rand(-8, 8), [1, 0.7, 0.3]);
        if (b.human) { Sound.thud(clamp(imp / 15, 0.3, 1)); camShake = clamp(imp / 14, 0.2, 1); vibrate(25); }
      }
    }
  } else {
    const sh = support(b.x, b.z, b.y);
    b.onSpiral = supKind === 'spiral';
    if (sh < b.y - 0.45) { b.air = true; b.vy = clamp(b.gvy, -5, 20); b.onSpiral = false; }
    else { b.gvy = clamp((sh - b.y) / dt, -30, 20); b.y = sh; }
  }
  const hit = collideEdges(b);
  if (hit > 0.12) {
    for (let i = 0; i < 6; i++) spark(b.x, b.y + 0.4, b.z, rand(-6, 6), rand(2, 6), rand(-6, 6), [1, 0.6, 0.15]);
    if (b.human && b.wallT <= 0) { Sound.bump(); b.wallT = 0.35; hitFlash = Math.max(hitFlash, 0.2); vibrate(30); }
  }
  b.wallT -= dt;
  b.yaw += angWrap(-b.a - b.yaw) * Math.min(1, dt * 18);
  const lean = clamp(Math.atan2(b.speed * b.omega, 40), -0.8, 0.8);   // inclinación en las curvas
  b.roll += (lean - b.roll) * Math.min(1, dt * 5);
  // Suspensión = muelle con amortiguador: vuelve a 0 rebotando un par de veces.
  b.susV += (-170 * b.sus - 13 * b.susV) * dt;
  b.sus = clamp(b.sus + b.susV * dt, -0.32, 0.18);
  const tp = clamp(Math.atan2(b.air ? b.vy : b.gvy, Math.max(5, b.speed)), -0.5, 0.5);
  b.pitch += (tp - b.pitch) * Math.min(1, dt * 10);
  b.spin += b.speed * dt / (0.26 * BIKE_S);
  if (b.immune <= 0) {
    const r = rear(b), lp = b.trail[b.trail.length - 1];
    const corner = Math.abs(b.omega) > 6 && (!lp || Math.hypot(r[0] - lp[0], r[1] - lp[1]) >= 0.4);   // esquina nítida en el giro clásico
    if (!lp || Math.hypot(r[0] - lp[0], r[1] - lp[1]) >= SAMPLE || Math.abs(r[2] - lp[2]) > 0.5 || corner) b.trail.push(r);
  }
}

function trailHit(b) {
  if (b.immune > 0) return null;
  const fx = b.x + Math.cos(b.a) * NOSE, fz = b.z + Math.sin(b.a) * NOSE, px = b.px, pz = b.pz;
  // Filtro rápido: un trozo de estela que no toca el rectángulo del morro (ampliado HIT_R) no puede chocar.
  const mnx = Math.min(px, fx) - HIT_R, mxx = Math.max(px, fx) + HIT_R, mnz = Math.min(pz, fz) - HIT_R, mxz = Math.max(pz, fz) + HIT_R;
  const test = (P, head) => eachSeg(P, head, (a, c) => {
    if ((a[0] < mnx && c[0] < mnx) || (a[0] > mxx && c[0] > mxx) || (a[1] < mnz && c[1] < mnz) || (a[1] > mxz && c[1] > mxz)) return false;
    const ty = (a[2] + c[2]) / 2;
    if (b.y > ty + TRAIL_H + 0.05 || b.y + 1.5 < ty) return false;
    return segX(px, pz, fx, fz, a[0], a[1], c[0], c[1]) || distPointSeg(fx, fz, a[0], a[1], c[0], c[1]) < HIT_R;
  });
  for (const o of bikes) {
    if (o === b || !o.trail.length) continue;
    const bx = o.box;
    if (bx && (fx < bx[0] || fx > bx[2] || fz < bx[1] || fz > bx[3])) continue;
    if (test(o.trail, emitting(o) ? rear(o) : null)) return o;
  }
  for (const g of ghosts) if ((g.ring || g.o !== b) && test(g.P, null)) return g.ring ? RING_KILLER : g.o;
  for (const d of rings) if (d.box && !(fx < d.box[0] || fx > d.box[2] || fz < d.box[1] || fz > d.box[3]) && test(d.trail, ringHead(d))) return RING_KILLER;   // la estela del aro elimina igual que la de una moto
  return null;
}
const RING_KILLER = { ringKiller: true };
const ringHead = d => [d.x, d.z, (d.lv ? H : 0) + 0.05, 0];
function bodyHit(b) {
  if (b.immune > 0) return null;
  const fx = b.x + Math.cos(b.a) * NOSE, fz = b.z + Math.sin(b.a) * NOSE;
  for (const o of bikes) {
    if (o === b || !o.alive || o.immune > 0 || Math.abs(o.y - b.y) > 1.5) continue;
    const ca = Math.cos(o.a) * 1.2, sa = Math.sin(o.a) * 1.2;
    if (distPointSeg(fx, fz, o.x - ca, o.z - sa, o.x + ca, o.z + sa) < 0.7) return o;
  }
  return null;
}

// ---------- Piloto a pie ----------
function doEject(b) {
  if (!b.human || !b.alive || b.ejectUsed || state !== 'play') return;
  b.ejectUsed = true; b.alive = false; b.phase = 'foot';
  if (b.trail.length) ghosts.push({ o: b, P: b.trail, L: trailLen(b.trail, null), col: b.col, h: TRAIL_H });
  b.trail = [];
  loose.push({ owner: { idx: b.idx, bike: b.bike, col: b.col, char: b.char }, x: b.x, z: b.z, y: b.y, a: b.a, speed: b.speed,
    yaw: b.yaw, pitch: b.pitch, roll: b.roll, spin: b.spin, vy: 0, air: b.air, gvy: 0, t: 0 });
  b.foot = { x: b.x, z: b.z, y: b.y + 0.5, a: b.a, speed: Math.min(b.speed * 0.35, 14), vy: 9, air: true, walkT: 0, grace: 1.5 };
  b.coinBike = cfg.bike;
  Sound.eject(); vibrate(40);
  toast('¡SALTASTE! CAMINA HASTA UNA MONEDA DE MOTO', 2600);
  camShake = 0.4;
  updateBoard(true);
}
function updateWalker(b, dt) {
  const w = b.foot;
  w.grace = Math.max(0, w.grace - dt);
  w.a = angWrap(w.a + b.steerIn * 2.8 * dt);
  if (!w.air) { const target = b.brake ? 0 : WALK_V; w.speed += clamp(target - w.speed, -30 * dt, 20 * dt); }
  w.x += Math.cos(w.a) * w.speed * dt; w.z += Math.sin(w.a) * w.speed * dt;
  if (w.air) {
    w.vy -= G * dt; w.y += w.vy * dt;
    const sh = support(w.x, w.z, w.y);
    if (w.y <= sh) { w.y = sh; w.air = false; w.vy = 0; if (b.human) { Sound.thud(0.6); vibrate(20); } }
  } else {
    const sh = support(w.x, w.z, w.y);
    if (sh < w.y - 0.45) { w.air = true; w.vy = 0; } else w.y = sh;
  }
  collideEdges(w, 0);
  w.walkT += w.speed * dt;
  // monedas
  for (const c of COINS) {
    if (c.cd > 0 || w.air || Math.abs(w.y - c.y) > 1.5) continue;
    if (Math.hypot(w.x - c.x, w.z - c.z) < COIN_R) { mountCoin(b, c); return; }
  }
}
function mountCoin(b, c) {
  const w = b.foot, k = b.kills, d = b.deaths, eu = b.ejectUsed, dx = b.deathX, dz = b.deathZ;
  c.cd = 10;
  b.bike = b.coinBike;
  placeBike(b, c.x, c.z, w.a, c.y);
  Object.assign(b, { kills: k, deaths: d, ejectUsed: eu, deathX: dx, deathZ: dz, immune: 2, speed: 22 });
  for (let i = 0; i < 40; i++) spark(c.x, c.y + 1.5, c.z, rand(-6, 6), rand(2, 10), rand(-6, 6), [1, 0.8, 0.3]);
  camYaw = b.a; camY = b.y;
  Sound.respawn(); Sound.chime();
  toast(`¡MOTO NUEVA: ${BIKES[b.bike].name}!`, 1800);
  updateBoard(true);
}
function walkerHazards(b) {
  const w = b.foot;
  if (w.grace > 0) return;
  for (const o of bikes) {
    if (o === b || !o.alive || o.immune > 0 || Math.abs(o.y - w.y) > 1.6) continue;
    const ca = Math.cos(o.a), sa = Math.sin(o.a);
    if (distPointSeg(w.x, w.z, o.x - ca * 1.2, o.z - sa * 1.2, o.x + ca * 1.6, o.z + sa * 1.6) < 1.0) { killWalker(b, o, 'bike'); return; }
  }
  const test = (P, head) => eachSeg(P, head, (a, c) => {
    const ty = (a[2] + c[2]) / 2;
    if (w.y > ty + TRAIL_H || w.y + 1.8 < ty) return false;
    return distPointSeg(w.x, w.z, a[0], a[1], c[0], c[1]) < 0.45;
  });
  for (const o of bikes) {
    if (o === b || !o.trail.length) continue;
    const bx = o.box;
    if (bx && (w.x < bx[0] || w.x > bx[2] || w.z < bx[1] || w.z > bx[3])) continue;
    if (test(o.trail, emitting(o) ? rear(o) : null)) { killWalker(b, o, 'trail'); return; }
  }
  for (const g of ghosts) if ((g.ring || g.o !== b) && test(g.P, null)) { killWalker(b, g.ring ? null : g.o, g.ring ? 'ring' : 'trail'); return; }
  for (const d of rings) if (test(d.trail, ringHead(d))) { killWalker(b, null, 'ring'); return; }
}
function killWalker(b, k, cause) {
  const w = b.foot;
  b.phase = 'dead'; b.deaths++; b.deadT = 0; b.foot = null; b.respDelay = 0;
  b.deathX = w.x; b.deathZ = w.z; b.deathY = w.y;
  if (k && k !== b) k.kills++;
  for (let i = 0; i < 70; i++) spark(w.x, w.y + rand(0.2, 1.8), w.z, rand(-5, 5), rand(1, 9), rand(-5, 5), Math.random() < 0.5 ? b.col : WHITE);
  Sound.crash(0.7); Sound.cheer(1); excite = 1;
  addFeed(k, b, cause);
  castCut('death', 3.4, { x: w.x, y: w.y, z: w.z, k, v: b, cause });
  toast(cause === 'ring' ? 'UN ARO DE LUZ TE ALCANZÓ A PIE' : k ? `${k.name} TE ALCANZÓ A PIE` : 'ELIMINADO', 2200);
  hitFlash = 0.8; vibrate([60, 40, 140]);
  updateBoard(true);
}
function updateLoose(dt) {
  for (const L of loose) {
    L.t += dt;
    L.speed = Math.max(0, L.speed - 9 * dt);
    L.x += Math.cos(L.a) * L.speed * dt; L.z += Math.sin(L.a) * L.speed * dt;
    if (L.air) {
      L.vy -= G * dt; L.y += L.vy * dt;
      const sh = support(L.x, L.z, L.y);
      if (L.y <= sh) { L.y = sh; L.air = false; L.vy = 0; }
    } else {
      const sh = support(L.x, L.z, L.y);
      if (sh < L.y - 0.45) { L.air = true; L.vy = 0; } else L.y = sh;
    }
    collideEdges(L, 0);
    L.yaw += angWrap(-L.a - L.yaw) * Math.min(1, dt * 10);
    L.roll += (0.9 - L.roll) * Math.min(1, dt * 0.8);
    L.spin += L.speed * dt / (0.26 * BIKE_S);
    if (L.t > 2.4) {
      breakBike(L, L.owner, false);
      Sound.crash(clamp(1 - Math.hypot(L.x - player.x, L.z - player.z) / 200, 0.15, 0.6));
      L.dead = true;
    }
  }
  loose = loose.filter(L => !L.dead);
}


// ---------- Eliminación: el piloto salta, solo se destruye la moto ----------
function kill(b, k, cause) {
  if (!b.alive) return;
  b.alive = false; b.deaths++; b.deadT = 0; b.phase = 'dead';
  b.respDelay = rand(0.5, 2.5);
  b.deathX = b.x; b.deathZ = b.z; b.deathY = b.y;
  if (k && k !== b) k.kills++;
  if (b.trail.length) ghosts.push({ o: b, P: b.trail, L: trailLen(b.trail, null), col: b.col, h: TRAIL_H });
  b.trail = [];
  breakBike(b, b, true);
  const dist = Math.hypot(b.x - player.x, b.z - player.z);
  Sound.crash(b.human ? 1 : clamp(1 - dist / 300, 0.1, 0.8));
  Sound.cheer(b.human || (k && k.human) ? 1 : 0.5);
  excite = 1;
  addFeed(k, b, cause);
  castCut('death', 3.4, { x: b.x, y: b.y, z: b.z, k, v: b, cause });
  if (b.human) {
    toast(cause === 'ring' ? 'UN ARO DE LUZ TE ALCANZÓ · ¡SALTASTE A TIEMPO!' : k ? `TE ELIMINÓ ${k.name} · ¡SALTASTE A TIEMPO!` : 'ELIMINADO', 2200);
    hitFlash = 0.8; vibrate([60, 40, 140]);
    brakeHeld = false; steerPtr = null; btnL = btnR = false; showJoy();
  } else if (k && k.human) {
    Sound.kill();
    toast(`¡ELIMINASTE A ${b.name}!`, 1500);
  }
  updateBoard(true);
}

function breakBike(src, owner, withRider) {
  const a = -src.yaw, fx = Math.cos(a), fz = Math.sin(a), rx = -fz, rz = fx, v = src.speed;
  const add = (vao, ox, oy, k, vy, kind, rad, life) => {
    const p = { vao, kind, r: rad, life, life0: life, col: owner.col,
      x: src.x + fx * ox * BIKE_S, y: src.y + oy * BIKE_S, z: src.z + fz * ox * BIKE_S,
      vx: fx * v * k + rx * rand(-5, 5), vy, vz: fz * v * k + rz * rand(-5, 5),
      yaw: src.yaw, pitch: src.pitch, roll: src.roll, wy: rand(-6, 6), wp: rand(-8, 8), wr: rand(-6, 6) };
    pieces.push(p); return p;
  };
  add(wheelVAO(owner, true), 0.54, 0.26, 0.85, rand(4, 8), 'wheel', 0.42, 3);
  add(wheelVAO(owner, false), -0.52, 0.26, 0.7, rand(3, 6), 'wheel', 0.42, 3);
  add(bodyVAO(owner), 0, BODY_PIV, 0.55, rand(3, 5), 'body', 0.5, 3);
  if (withRider) {
    const rp = add(riderVAO(owner), 0, RIDER_PIV, 0.4, 10, 'rider', 0.6, 2.4);
    rp.wp = -7; rp.wy = rand(-1, 1); rp.wr = rand(-1, 1);
  }
  for (let i = 0; i < 90; i++) {
    const an = Math.random() * Math.PI * 2, sp = rand(4, 20);
    spark(src.x + fx, src.y + 0.6, src.z + fz, Math.cos(an) * sp + fx * v * 0.3, rand(2, 12), Math.sin(an) * sp + fz * v * 0.3, Math.random() < 0.3 ? WHITE : Math.random() < 0.5 ? [1, 0.6, 0.2] : owner.col);
  }
}

function updatePieces(dt) {
  for (const p of pieces) {
    p.vy -= G * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.yaw += p.wy * dt; p.pitch += p.wp * dt; p.roll += p.wr * dt;
    const sh = support(p.x, p.z, p.y);
    if (p.y - p.r < sh) {
      p.y = sh + p.r;
      if (p.vy < 0) p.vy *= -0.35;
      const f = Math.pow(0.35, dt);
      p.vx *= f; p.vz *= f; p.wp *= f; p.wr *= f;
      if (p.kind === 'body' && Math.hypot(p.vx, p.vz) > 6 && Math.random() < 0.6)
        spark(p.x, sh + 0.1, p.z, -p.vx * 0.3 + rand(-3, 3), rand(1, 4), -p.vz * 0.3 + rand(-3, 3), [1, 0.65, 0.25]);
      if (p.kind === 'rider' && p.life < p.life0 - 0.5) {
        for (let i = 0; i < 40; i++) spark(p.x, p.y, p.z, rand(-2, 2), rand(3, 14), rand(-2, 2), [0.4, 0.9, 1]);
        p.life = 0;
      }
    }
    const rr = Math.hypot(p.x, p.z);
    if (rr > R - 1) { const nx = p.x / rr, nz = p.z / rr, d = p.vx * nx + p.vz * nz; if (d > 0) { p.vx -= 2 * d * nx; p.vz -= 2 * d * nz; } p.x = nx * (R - 1); p.z = nz * (R - 1); }
    p.life -= dt;
    if (p.life < 0.4 && p.life > 0 && p.kind !== 'rider' && Math.random() < 0.5) spark(p.x, p.y, p.z, rand(-2, 2), rand(1, 5), rand(-2, 2), p.col);
  }
  pieces = pieces.filter(p => p.life > 0);
}

function choosePit(b) {
  let best = PITS[0], bs = -Infinity;
  for (const p of PITS) {
    let od = 600;
    for (const o of bikes) if (o !== b && o.alive) od = Math.min(od, Math.hypot(o.x - p.x, o.z - p.z) + Math.abs(o.y - p.y) * 5);
    const far = b.deathX !== undefined ? Math.min(Math.hypot(p.x - b.deathX, p.z - b.deathZ), 500) : 0;
    const sc = Math.min(od, 300) + far * 0.3 + Math.random() * 80;
    if (sc > bs) { bs = sc; best = p; }
  }
  return best;
}
function respawnAt(b, pit) {
  const k = b.kills, d = b.deaths, dx = b.deathX, dz = b.deathZ;
  placeBike(b, pit.x, pit.z, pit.a, pit.y);
  Object.assign(b, { kills: k, deaths: d, deathX: dx, deathZ: dz, immune: IMMUNE_S, speed: cruise() * 0.6, ejectUsed: false });
  for (let i = 0; i < 30; i++) spark(b.x, b.y + 0.5, b.z, rand(-3, 3), rand(2, 10), rand(-3, 3), b.col);
  if (b.human) { camYaw = b.a; camY = b.y; Sound.respawn(); toast(`REAPARECES CON ${BIKES[b.bike].name} · INMUNE 5 s`, 2200); }
  updateBoard(true);
}
function deadUpdate(b, dt) {
  b.deadT += dt;
  if (b.deadT >= DEAD_S + (b.human ? 0 : b.respDelay)) {
    b.bike = b.human ? cfg.bike : Math.floor(Math.random() * BIKES.length);   // el jugador conserva su moto elegida
    respawnAt(b, choosePit(b));
  }
}

// ---------- Paso de física completo (se llama varias veces por fotograma) ----------
let physN = 0;   // cuenta los pasos de física (la IA lo usa para reutilizar sus listas de obstáculos)
function physicsStep(dt) {
  physN++;
  updateRamps(dt);
  for (const b of bikes) {
    if (!b.alive) {
      if (onFoot(b)) updateWalker(b, dt);
      else if (b.phase === 'dead') deadUpdate(b, dt);
      continue;
    }
    if (b.immune > 0) {
      b.immune -= dt;
      if (b.immune <= 0) { b.immune = 0; b.trail = []; if (b.human) { Sound.chime(); toast('¡ESTELA ACTIVA!', 1200); } }
    }
    if (!b.human) {
      b.think -= dt; b.errT -= dt; b.goalT -= dt;
      if (b.think <= 0) { b.think = (DIFF[cfg.diff] || DIFF.normal).think; aiThink(b); }
    }
    b.px = b.x + Math.cos(b.a) * NOSE; b.pz = b.z + Math.sin(b.a) * NOSE;
    moveBike(b, dt);
  }
  updateRings(dt);
  const deaths = [];
  for (const b of bikes) {
    if (!b.alive) continue;
    const k = trailHit(b) || bodyHit(b);
    if (k) deaths.push([b, k]);
  }
  for (const [b, k] of deaths) k === RING_KILLER ? kill(b, null, 'ring') : kill(b, k, 'trail');
  if (onFoot(player)) walkerHazards(player);
}

