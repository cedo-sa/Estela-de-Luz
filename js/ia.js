// ia.js — Inteligencia de los rivales.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ---------- IA ----------
function castRay(b, ang, maxD) {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let best = maxD;
  const lx = -dz * 0.5, lz = dx * 0.5;
  const O = [[b.x, b.z], [b.x + lx, b.z + lz], [b.x - lx, b.z - lz]];
  const test = (ax, az, bx, bz) => { for (const o of O) { const t = raySeg(o[0], o[1], dx, dz, ax, az, bx, bz); if (t < best) best = t; } };
  for (const e of EDGES) {
    if (e.ramp >= 0 && !rampSolid(RAMPS[e.ramp])) continue;
    if (!(Math.max(e.hiA, e.hiB) > b.y + STEP && Math.min(e.loA, e.loB) < b.y + CLEAR)) continue;
    const ddx = e.mx - b.x, ddz = e.mz - b.z, rr = maxD + e.hl;
    if (ddx * ddx + ddz * ddz > rr * rr) continue;
    test(e.ax, e.az, e.bx, e.bz);
  }
  const x0 = Math.min(b.x, b.x + dx * maxD) - 2, x1 = Math.max(b.x, b.x + dx * maxD) + 2;
  const z0 = Math.min(b.z, b.z + dz * maxD) - 2, z1 = Math.max(b.z, b.z + dz * maxD) + 2;
  const seg = (a, c) => {
    const ty = (a[2] + c[2]) / 2;
    if (b.y > ty + TRAIL_H + 0.5 || b.y + 2 < ty) return false;
    if (Math.max(a[0], c[0]) < x0 || Math.min(a[0], c[0]) > x1 || Math.max(a[1], c[1]) < z0 || Math.min(a[1], c[1]) > z1) return false;
    test(a[0], a[1], c[0], c[1]);
    return false;
  };
  const boxHit = bx => bx && !(bx[2] < x0 || bx[0] > x1 || bx[3] < z0 || bx[1] > z1);
  for (const o of bikes) {
    if (o === b) continue;
    if (o.trail.length && boxHit(o.box)) eachSeg(o.trail, emitting(o) ? rear(o) : null, seg);
    if (o.alive && o.immune <= 0 && Math.abs(o.y - b.y) < 1.5) {
      const ca = Math.cos(o.a), sa = Math.sin(o.a), ahead = 1.2 + o.speed * 0.6;
      test(o.x - ca * 1.2, o.z - sa * 1.2, o.x + ca * ahead, o.z + sa * ahead);
    }
  }
  for (const g of ghosts) if ((g.ring || g.o !== b) && boxHit(g.box)) eachSeg(g.P, null, seg);
  for (const d of rings) if (boxHit(d.box)) eachSeg(d.trail, ringHead(d), seg);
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
  if (Math.random() < b.err * D.err) { b.steerIn = Math.random() < 0.5 ? -0.7 : 0.7; b.errT = 0.2; return; }
  let tgt = null, bestD = 420 * D.look;
  for (const o of bikes) {
    if (o === b || !o.alive || o.immune > 0 || Math.abs(o.y - b.y) > 3) continue;
    const d = Math.hypot(o.x - b.x, o.z - b.z);
    if (d < bestD) { bestD = d; tgt = o; }
  }
  let gx, gz;
  if (tgt) {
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
  let best = -Infinity, bestOff = 0, ahead = 90, bestDist = 0;
  for (const off of OFFS) {
    const d = castRay(b, b.a + off, 90);
    if (off === 0) ahead = d;
    let score = d - Math.abs(off) * 9 + Math.random() * 2;
    if (d > 35) score -= Math.abs(angWrap(b.a + off - gAng)) * (tgt ? b.aggr * D.aggr * 30 : 14);
    if (score > best) { best = score; bestOff = off; bestDist = d; }
  }
  b.steerIn = clamp(bestOff * 1.5, -1, 1);
  b.brake = ahead < 18 && bestDist < 30;
  if (D.turbo > 0 && b.energy >= 1 && tgt && bestD < 140 && Math.abs(angWrap(b.a - gAng)) < 0.35 && ahead > 70 && Math.random() < D.turbo * 0.25) activateTurbo(b);
}

