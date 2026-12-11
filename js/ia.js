// ia.js — Inteligencia de los rivales.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ---------- IA ----------
// Un rival lanza muchos rayos seguidos desde el mismo sitio (aiThink). Para no recorrer todas las
// estelas en cada rayo (con 40 motos eran millones de pruebas por segundo), el primer rayo de cada
// paso de física junta en una lista los bordes y trozos de estela cercanos, y los demás la reutilizan.
const rayC = { b: null, n: -1, maxD: 0, edges: [], segs: [] };
function rayPrep(b, maxD) {
  rayC.b = b; rayC.n = physN; rayC.maxD = maxD;
  const E = rayC.edges, S = rayC.segs;
  E.length = 0; S.length = 0;
  for (const e of EDGES) {
    if (e.ramp >= 0 && !rampSolid(RAMPS[e.ramp])) continue;
    if (!(Math.max(e.hiA, e.hiB) > b.y + STEP && Math.min(e.loA, e.loB) < b.y + CLEAR)) continue;
    const ddx = e.mx - b.x, ddz = e.mz - b.z, rr = maxD + e.hl;
    if (ddx * ddx + ddz * ddz > rr * rr) continue;
    E.push(e);
  }
  const R = maxD + 2, x0 = b.x - R, x1 = b.x + R, z0 = b.z - R, z1 = b.z + R;
  const seg = (a, c) => {
    const ty = (a[2] + c[2]) / 2;
    if (b.y > ty + TRAIL_H + 0.5 || b.y + 2 < ty) return false;
    if (Math.max(a[0], c[0]) < x0 || Math.min(a[0], c[0]) > x1 || Math.max(a[1], c[1]) < z0 || Math.min(a[1], c[1]) > z1) return false;
    S.push(a[0], a[1], c[0], c[1]);
    return false;
  };
  const boxHit = bx => bx && !(bx[2] < x0 || bx[0] > x1 || bx[3] < z0 || bx[1] > z1);
  for (const o of bikes) if (o !== b && o.trail.length && boxHit(o.box)) eachSeg(o.trail, emitting(o) ? rear(o) : null, seg);
  for (const g of ghosts) if ((g.ring || g.o !== b) && boxHit(g.box)) eachSeg(g.P, null, seg);
  for (const d of rings) if (boxHit(d.box)) eachSeg(d.trail, ringHead(d), seg);
}
function castRay(b, ang, maxD) {
  if (rayC.b !== b || rayC.n !== physN || rayC.maxD < maxD) rayPrep(b, maxD);
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let best = maxD;
  const lx = -dz * 0.5, lz = dx * 0.5;
  const O = [[b.x, b.z], [b.x + lx, b.z + lz], [b.x - lx, b.z - lz]];
  const test = (ax, az, bx, bz) => { for (const o of O) { const t = raySeg(o[0], o[1], dx, dz, ax, az, bx, bz); if (t < best) best = t; } };
  for (const e of rayC.edges) test(e.ax, e.az, e.bx, e.bz);
  const x0 = Math.min(b.x, b.x + dx * maxD) - 2, x1 = Math.max(b.x, b.x + dx * maxD) + 2;
  const z0 = Math.min(b.z, b.z + dz * maxD) - 2, z1 = Math.max(b.z, b.z + dz * maxD) + 2;
  const S = rayC.segs;
  for (let i = 0; i < S.length; i += 4) {
    const ax = S[i], az = S[i + 1], cx = S[i + 2], cz = S[i + 3];
    if (Math.max(ax, cx) < x0 || Math.min(ax, cx) > x1 || Math.max(az, cz) < z0 || Math.min(az, cz) > z1) continue;
    test(ax, az, cx, cz);
  }
  for (const o of bikes) {
    if (o === b) continue;
    if (o.alive && o.immune <= 0 && Math.abs(o.y - b.y) < 1.5) {
      const ca = Math.cos(o.a), sa = Math.sin(o.a), ahead = 1.2 + o.speed * 0.6;
      test(o.x - ca * 1.2, o.z - sa * 1.2, o.x + ca * ahead, o.z + sa * ahead);
    }
  }
  for (const d of rings) {
    if (Math.abs((d.lv ? H : 0) - b.y) > 3) continue;
    const vl = Math.hypot(d.vx, d.vz) || 1, nx = -d.vz / vl * (RING_R + 2), nz = d.vx / vl * (RING_R + 2);
    test(d.x, d.z, d.x + d.vx * 1.4, d.z + d.vz * 1.4);
    test(d.x - nx, d.z - nz, d.x + nx, d.z + nz);
  }
  return best;
}

function pickGoal(b) {
  const onDeck = b.y > H - 3;
  if (Math.random() < 0.55) {
    const mains = RAMPS.filter(r => r.kind === 'main' && rampSolid(r));
    if (mains.length) {
      const r = mains[Math.floor(Math.random() * mains.length)];
      b.goal = onDeck ? rampPt(r, r.L + 16, 0) : rampPt(r, -16, 0);
      b.goalNext = onDeck ? rampPt(r, r.L * 0.15, 0) : rampPt(r, r.L * 0.85, 0);
      b.goalT = 16; return;
    }
  }
  const th = Math.random() * Math.PI * 2, rr = rand(60, 440);
  b.goal = [Math.cos(th) * rr, Math.sin(th) * rr]; b.goalNext = null; b.goalT = 10;
}

const OFFS = [-1.2, -0.85, -0.55, -0.3, -0.12, 0, 0.12, 0.3, 0.55, 0.85, 1.2];
function aiThink(b) {
  const D = DIFF[cfg.diff] || DIFF.normal;
  if (b.errT > 0) return;
  const classic = classicTurn(b);
  if (!classic && Math.random() < b.err * D.err) { b.steerIn = Math.random() < 0.5 ? -0.7 : 0.7; b.errT = 0.2; return; }
  // Cada pocos segundos, cada rival decide si "caza" al jugador (más probable en dificultades altas).
  b.huntT -= D.think;
  if (b.huntT <= 0) { b.huntT = rand(4, 8); b.hunt = Math.random() < D.cut; }
  let tgt = null, bestD = 420 * D.look, cutting = false, behind = false;
  const pl = player;
  const plOk = pl.alive && pl.immune <= 0 && Math.abs(pl.y - b.y) < 3;
  const dPl = plOk ? Math.hypot(pl.x - b.x, pl.z - b.z) : Infinity;
  if (b.hunt && dPl < 110) { tgt = pl; bestD = dPl; }
  else for (const o of bikes) {
    if (o === b || !o.alive || o.immune > 0 || Math.abs(o.y - b.y) > 3) continue;
    const d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d < bestD) { bestD = d; tgt = o; }
  }
  let gx, gz;
  if (tgt && tgt === pl && b.hunt) {
    // Encerrar: si voy a su lado o delante, apunto a un punto POR DELANTE del jugador para cruzarme
    // y dejarle mi estela en el camino. Si voy detrás, lo persigo (y uso turbo para adelantarlo).
    const fx = Math.cos(pl.a), fz = Math.sin(pl.a);
    const along = (b.x - pl.x) * fx + (b.z - pl.z) * fz;   // >0: voy por delante de él
    if (along > -6) {
      cutting = true;
      const lead = clamp(bestD * 0.6, 12, 40) + Math.max(0, along) * 0.5;
      gx = pl.x + fx * lead; gz = pl.z + fz * lead;
    } else {
      behind = true;
      gx = pl.x + fx * pl.speed * 0.8; gz = pl.z + fz * pl.speed * 0.8;
    }
  } else if (tgt) {
    const lead = Math.min(1.0, bestD / 60);
    gx = tgt.x + Math.cos(tgt.a) * tgt.speed * lead; gz = tgt.z + Math.sin(tgt.a) * tgt.speed * lead;
  } else {
    if (!b.goal || b.goalT <= 0) pickGoal(b);
    if (Math.hypot(b.goal[0] - b.x, b.goal[1] - b.z) < 18) {
      if (b.goalNext) { b.goal = b.goalNext; b.goalNext = null; b.goalT = 6; } else pickGoal(b);
    }
    gx = b.goal[0]; gz = b.goal[1];
  }
  const gAng = Math.atan2(gz - b.z, gx - b.x);
  if (classic) { aiThinkClassic(b, D, gAng, tgt, cutting || behind); return; }
  let best = -Infinity, bestOff = 0, ahead = 90, bestDist = 0;
  const pull = tgt ? b.aggr * D.aggr * (cutting ? 42 : 30) : 14;   // al encerrar, se esfuerza más por llegar
  for (const off of OFFS) {
    const d = castRay(b, b.a + off, 90);
    if (off === 0) ahead = d;
    let score = d - Math.abs(off) * 9 + Math.random() * 2;
    if (d > 35) score -= Math.abs(angWrap(b.a + off - gAng)) * pull;
    if (score > best) { best = score; bestOff = off; bestDist = d; }
  }
  b.steerIn = clamp(bestOff * 1.5, -1, 1);
  b.brake = ahead < 18 && bestDist < 30;
  aiTurbo(b, D, tgt, bestD, gAng, ahead, Math.abs(bestOff) <= 0.12, cutting || behind);
}

// Cuándo usa el turbo un rival: persiguiendo/encerrando con el camino libre, o en rectas despejadas.
function aiTurbo(b, D, tgt, dTgt, gAng, ahead, straight, hunting) {
  if (D.turbo <= 0 || b.energy < 1 || b.air) return;
  const aligned = Math.abs(angWrap(b.a - gAng)) < 0.35;
  if (tgt && dTgt < 140 && aligned && ahead > 70 && Math.random() < D.turbo * (hunting ? 0.45 : 0.25)) activateTurbo(b);
  else if (straight && ahead >= 89 && Math.random() < D.turbo * 0.06) activateTurbo(b);   // recta despejada
}

// IA para el giro clásico 90°: solo puede seguir recto, girar a la izquierda o a la derecha.
function aiThinkClassic(b, D, gAng, tgt, hunting) {
  b.steerIn = 0;
  if (b.turnLeft !== 0) return;   // ya está girando
  const ahead = castRay(b, b.a, 90), right = castRay(b, b.a + Math.PI / 2, 90), left = castRay(b, b.a - Math.PI / 2, 90);
  const react = Math.max(14, b.speed * 0.45) * (1.25 - 0.25 * D.aggr / 1.7);
  b.brake = ahead < 10;
  const turn = dir => { queueTurn(b, dir); b.lastTurn = time; };
  if (ahead < react) {   // obstáculo delante: gira hacia el lado más libre
    if (Math.random() < b.err * D.err * 20) return;   // a veces reacciona tarde (más en fácil)
    turn(right >= left ? 1 : -1); return;
  }
  // Gira hacia el objetivo si está claramente a un lado y ese lado está libre.
  const diff = angWrap(gAng - b.a), cool = (hunting ? 0.7 : 1.4) / D.aggr;
  if (time - b.lastTurn > cool && Math.abs(diff) > Math.PI / 4) {
    const dir = diff > 0 ? 1 : -1;
    if ((dir > 0 ? right : left) > 30) { turn(dir); return; }
  }
  aiTurbo(b, D, tgt, tgt ? Math.hypot(tgt.x - b.x, tgt.z - b.z) : Infinity, gAng, ahead, true, hunting);
}

