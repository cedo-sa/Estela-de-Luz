// main.js — Estado de la partida, fin de partida (podio), bucle principal e inicio. Se carga el último.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ======================= Estado del juego =======================
let W = 0, Hpx = 0, dpr = 1;
let state = 'menu';
let prevState = 'menu';
let last = 0, cd = 0, lastCdNum = 0, time = 0, matchT = 180, matchDur = 180, lastSec = 999, overAt = 0;
let particles = [], ghosts = [], pieces = [], rings = [], loose = [], ringSched = null, podium = [], fwT = 0;
// low = resolución reducida; fx = nivel de efectos del escenario (2 todo, 1 reducido, 0 mínimo).
// En 'auto' empieza con efectos reducidos (fx 1) y sube a 2 si el equipo va fluido: así no arranca a tirones.
const quality = { low: cfg.quality === 'baja', fx: cfg.quality === 'baja' ? 0 : cfg.quality === 'auto' ? 1 : 2, ema: 16, slowT: 0, fastT: 0, lockT: 0 };
let frameN = 0, hitFlash = 0, excite = 0;
let bikes = [];
const player = PILOTS[0];

const vDyn = makeVAO(), vGlow = makeVAO(), vTrail = makeVAO(), vShadow = makeVAO(), vRamp = makeVAO(), vRampB = makeVAO();
const gDyn = new Geo(200000), gGlow = new Geo(200000), gTrail = new Geo(400000), gShadow = new Geo(20000), gRamp = new Geo(60000), gRampB = new Geo(120000);

PILOTS.forEach(p => {
  p.row = document.createElement('div');
  p.row.className = 'lbr' + (p.human ? ' me' : '');
  p.row.innerHTML = `<i style="background:${p.css};box-shadow:0 0 6px ${p.css}"></i><span></span><b>0</b>`;
  elLb.appendChild(p.row);
  p.tag = document.createElement('div');
  p.tag.className = 'tag';
  p.tag.style.color = p.css;
  elTags.appendChild(p.tag);
});
player.name = (store.get('ml_name', '') || 'JUGADOR').toUpperCase();
nameIn.value = player.name === 'JUGADOR' ? '' : player.name;
nameIn.placeholder = 'JUGADOR';

const elapsed = () => matchDur - matchT;
const cruise = () => SPEED0 + (SPEED_MAX - SPEED0) * clamp(elapsed() / matchDur, 0, 1);
const emitting = b => b.alive && b.immune <= 0;
const visA = b => -b.yaw;
// La estela sale de la rueda trasera tal como se dibuja (incluye el giro visual del derrape, b.slip).
const rear = b => { const a = visA(b) + (b.slip || 0); return [b.x - Math.cos(a) * 0.52 * BIKE_S, b.z - Math.sin(a) * 0.52 * BIKE_S, b.y, b.roll]; };
const onFoot = b => b.phase === 'foot' && b.foot;
const levelOf = y => (y > H - 3 ? 1 : 0);
function levelName(b) {
  if (onFoot(b)) return b.foot.air ? 'AIRE' : 'PIE';
  return b.air ? 'AIRE' : b.y < 0.5 ? 'P1' : Math.abs(b.y - H) < 0.5 ? 'P2' : 'RAMPA';
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, quality.low ? 1 : 1.5);
  const r = wrap.getBoundingClientRect();
  W = r.width; Hpx = r.height;
  cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(Hpx * dpr));
  setupTargets();
}

function placeBike(b, x, z, a, y) {
  Object.assign(b, {
    x, z, a, y, yaw: -a, pitch: 0, roll: 0, spin: 0, speed: 0, steer: 0, steerIn: 0, omega: 0, brake: false,
    trail: [], alive: true, immune: 0, air: false, vy: 0, gvy: 0, energy: 1, turboT: 0, foot: null,
    think: Math.random() * 0.08, errT: 0, wallT: 0, phase: 'ride', deadT: 0, goal: null, goalT: 0, px: x, pz: z,
    drift: 0, slip: 0, sus: 0, susV: 0, turnLeft: 0, lastTurn: -99, hunt: false, huntT: 0,
  });
}

function setupMatch() {
  bikes = PILOTS.slice(0, clamp(cfg.n, 2, MAX_PLAYERS));
  PILOTS.forEach(p => { p.row.style.display = bikes.includes(p) ? '' : 'none'; p.tag.style.display = 'none'; });
  player.char = cfg.char; player.bike = cfg.bike; player.coinBike = cfg.bike;
  bikes.forEach((b, i) => {
    if (!b.human) { b.char = Math.floor(Math.random() * CHARS.length); b.bike = Math.floor(Math.random() * BIKES.length); }
    const th = i / bikes.length * Math.PI * 2, deck = i % 2 === 1, rad = deck ? 330 : 150;
    placeBike(b, Math.cos(th) * rad, Math.sin(th) * rad, angWrap(th + Math.PI / 2), deck ? H : 0);
    b.kills = 0; b.deaths = 0; b.deathX = undefined; b.ejectUsed = false;
  });
  for (const r of RAMPS) { r.broken = 0; r.build = 1; }
  for (const c of COINS) c.cd = 0;
  ghosts = []; particles = []; pieces = []; rings = []; loose = []; podium = [];
  matchDur = cfg.dur; matchT = matchDur; lastSec = 999;
  for (const L of LAUNCH) { L.aim = L.target = L.base; L.charge = 0; L.recoil = 0; }
  if (cfg.rings) {
    const act = matchDur > RING_START ? matchDur - RING_START : matchDur * 0.5;
    ringSched = { act, announced: false, next: act + 3, prepped: false, prev: [null, null], prevL: [-1, -1], sel: [null, null] };
  } else ringSched = null;
  camYaw = player.a; camY = player.y;
  // Construye ya los modelos 3D de todos (moto, ruedas, piloto, piloto a pie) para que no se
  // creen de golpe en los primeros segundos de la carrera (eso daba tirones al empezar).
  // Con muchos competidores solo se preparan las versiones ligeras (las detalladas, al acercarse).
  for (const b of bikes) {
    bodyVAO(b); wheelVAO(b, true, true); wheelVAO(b, false, true); riderVAO(b, true);
    if (bikes.length <= 12 || b.human) { wheelVAO(b, true); wheelVAO(b, false); riderVAO(b); walkerVAO(b); }
  }
  updateBoard(true);
}

// ---------- Fin de partida: podio en la cima de la torre ----------
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function endMatch() {
  state = 'over'; prevState = 'over'; overAt = performance.now();
  Sound.stopMotors(); Sound.setIntense(false);
  brakeHeld = false; steerPtr = null; btnL = btnR = false; showJoy();
  const sorted = [...bikes].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  podium = sorted.slice(0, 3);
  const tie = sorted[1] && sorted[1].kills === sorted[0].kills && sorted[1].deaths === sorted[0].deaths;
  if (podium.some(b => b.human)) Sound.fanfare(); else Sound.lose();
  Sound.cheer(1); excite = 1; fwT = 0.3;
  const rows = sorted.map((b, i) =>
    `<span>${i + 1}º</span><span style="color:${b.css};text-shadow:0 0 6px ${b.css}">${esc(b.name)}</span><b>${b.kills} K</b><span class="small">${b.deaths} D</span>`).join('');
  elTitle.textContent = tie ? 'EMPATE EN LA CIMA' : sorted[0].human ? '¡GANASTE!' : `GANA ${sorted[0].name}`;
  $('endRank').innerHTML = `<details><summary>CLASIFICACIÓN COMPLETA</summary><div class="rank"><span class="h">#</span><span class="h">PILOTO</span><span class="h">ELIMINÓ</span><span class="h">CAYÓ</span>${rows}</div></details>`;
  $('menuPanel').style.display = 'none'; $('endPanel').style.display = '';
  overlay.classList.add('end');
  overlay.classList.remove('hidden');
  elCoinPick.style.display = 'none';
  clearTimeout(bannerT); elBanner.style.opacity = 0;
  try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  updateBoard(true);
}
function launchRocket() {
  const a = Math.random() * Math.PI * 2, r = rand(4, TOWER_R);
  const pal = [[1, 0.85, 0.3], [0.3, 0.9, 1], [1, 0.3, 0.8], [0.6, 1, 0.4], [1, 1, 1]];
  const col = podium.length && Math.random() < 0.5 ? podium[Math.floor(Math.random() * podium.length)].col : pal[Math.floor(Math.random() * pal.length)];
  particles.push({ kind: 'rocket', x: Math.cos(a) * r, y: TOWER_TOP + 1, z: Math.sin(a) * r, vx: rand(-4, 4), vy: rand(30, 42), vz: rand(-4, 4), life: 1, decay: 0.5, col, g: 14 });
}
function burst(p) {
  for (let i = 0; i < 90; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u), sp = rand(12, 18);
    particles.push({ kind: 'spark', x: p.x, y: p.y, z: p.z, vx: s * Math.cos(t) * sp, vy: u * sp, vz: s * Math.sin(t) * sp, life: 1, decay: rand(0.45, 0.7), col: Math.random() < 0.2 ? WHITE : p.col, g: 5 });
  }
  Sound.pop(0.8);
}

// ======================= Bucle =======================
function loop(ts) {
  const dtMs = Math.min(100, ts - (last || ts));
  last = ts;
  const dt = dtMs / 1000;
  time += dt; frameN++;
  hitFlash = Math.max(0, hitFlash - dt * 1.5);
  excite = Math.max(0, excite - dt * 0.35);
  quality.ema = quality.ema * 0.95 + dtMs * 0.05;
  // Calidad automática: si va lento (< ~33 FPS durante 1.5 s) baja primero los efectos y, al final,
  // la resolución. Si va fluido (> ~52 FPS durante 4 s) devuelve los efectos poco a poco.
  if (cfg.quality === 'auto' && state === 'play') {
    quality.lockT = Math.max(0, quality.lockT - dt);
    if (quality.ema > 30) {
      quality.fastT = 0; quality.slowT += dt;
      if (quality.slowT > 1.5) {
        quality.slowT = 0; quality.lockT = 20;   // durante 20 s no vuelve a subir (evita subir y bajar sin parar)
        if (quality.fx > 0) quality.fx--;
        else if (!quality.low) { quality.low = true; resize(); }
      }
    } else {
      quality.slowT = 0;
      if (quality.ema < 19 && !quality.low && quality.fx < 2 && quality.lockT <= 0) {
        quality.fastT += dt;
        if (quality.fastT > 4) { quality.fastT = 0; quality.fx++; quality.lockT = 20; }
      } else quality.fastT = 0;
    }
  }
  updateStage(dt);   // reflectores, faros y pulso de eliminación (mundo.js)

  if (state === 'countdown') {
    cd -= dtMs;
    const n = Math.ceil(cd / (CD_MS / 3));
    if (n !== lastCdNum && n > 0) { lastCdNum = n; Sound.count(false); }
    if (cd <= 0) {
      state = 'play'; prevState = 'play';
      for (const b of bikes) b.speed = cruise() * 0.5;
      Sound.count(true); Sound.setEngine(true); Sound.cheer(0.8);
      elCd.textContent = '¡YA!'; elCd.style.opacity = 1;
      setTimeout(() => { if (elCd.textContent === '¡YA!') elCd.style.opacity = 0; }, 450);
      updateBoard(true);
    } else {
      elCd.textContent = n;
      elCd.style.opacity = (0.3 + 0.7 * ((cd % (CD_MS / 3)) / (CD_MS / 3))).toFixed(2);
    }
  } else if (state === 'play') {
    controlPlayer();
    for (const b of bikes) b.box = boxOf(b.trail);
    for (const g of ghosts) g.box = boxOf(g.P);
    for (const d of rings) d.box = boxOf(d.trail);
    const subs = Math.ceil(dt / (1 / 120)), h = dt / subs;
    for (let i = 0; i < subs && state === 'play'; i++) physicsStep(h);
    for (const c of COINS) c.cd = Math.max(0, c.cd - dt);
    updateLaunchers(dt);
    updateLoose(dt);
    matchT -= dt;
    const el = elapsed(), s = ringSched;
    if (s) {
      if (!s.announced && el >= s.act) {
        s.announced = true;
        Sound.alarm();
        speak('¡Lanzador de aro de luz activado!');
        addFeedRaw('<span style="color:#ff5a7a">⚠ LANZADORES DE AROS ACTIVADOS</span>');
      }
      if (s.announced && !s.prepped && el >= s.next - 2 && s.next < matchDur) prepWave();
      if (s.prepped && el >= s.next) fireWave();
      if (!s.prepped && el > s.next + 1) s.next += RING_EVERY * Math.ceil((el - s.next) / RING_EVERY);   // nunca dispara en ráfaga tras una pausa larga
    }
    const sec = Math.ceil(matchT);
    if (sec !== lastSec) { lastSec = sec; if (sec <= 10 && sec > 0) Sound.tickSec(); }
    if (matchT <= 0) { matchT = 0; endMatch(); }
    // Solo actualizamos motor y zumbido si la partida sigue en juego:
    // si endMatch() acaba de ejecutarse, ya los apagó y no deben volver a encenderse.
    if (state === 'play') {
      const pl = onFoot(player) ? player.foot : player;
      updateEngineSounds(dt);   // motor del jugador, chirridos y motos rivales cercanas (sonido.js)
      let hum = 0;
      for (const d of rings) hum = Math.max(hum, clamp(1 - Math.hypot(d.x - pl.x, d.z - pl.z) / 220, 0, 1));
      Sound.setHum(hum, 70 + hum * 50);
    }
  } else if (state === 'over') {
    fwT -= dt;
    if (fwT <= 0) { launchRocket(); fwT = performance.now() - overAt < 15000 ? rand(0.25, 0.7) : rand(1.2, 2.2); }
  }
  if (state === 'play' || state === 'over') {
    for (const b of bikes) if (b.alive && b.trail.length) trimTrail(b.trail, emitting(b) ? rear(b) : null, TRAIL_LEN);
    for (const d of rings) trimTrail(d.trail, ringHead(d), RING_TRAIL);
    for (const g of ghosts) { g.L -= 110 * dt; trimTrail(g.P, null, g.L); }
    ghosts = ghosts.filter(g => g.P.length > 1);
    if (state === 'play') updatePieces(dt);
  }
  Sound.setCrowd(state === 'menu' ? 0.4 : 0.6 + excite * 0.8);
  updateParticles(dt);
  render(dt);
  updateHUD();
  drawMinimap();
  requestAnimationFrame(loop);
}

// Ganchos de prueba (solo lectura/ajuste de tiempo, útiles para probar)
window.__ml = {
  get state() { return state; }, get matchT() { return matchT; }, set matchT(v) { matchT = v; },
  player, get rings() { return rings; }, get podium() { return podium.map(b => b.name); }, LAUNCH, COINS, RAMPS,
  eject: () => doEject(player), kill: () => kill(player, bikes[1], 'trail'),
  tick: (n, ms = 16) => { for (let i = 0; i < n; i++) loop((last || performance.now()) + ms); },
  coin: i => { const c = COINS[i]; if (onFoot(player)) { player.foot.x = c.x; player.foot.z = c.z; player.foot.y = c.y; player.foot.air = false; } },
  tp: (x, z, y, a) => { Object.assign(player, { x, z, y, a, yaw: -a, air: false, vy: 0 }); player.trail = []; },
};

// ======================= Inicio =======================
resize();
setupMatch();
renderMenu();
refreshSndBtn();
castCut('wide', 6);
updateBoard(true);
requestAnimationFrame(loop);
