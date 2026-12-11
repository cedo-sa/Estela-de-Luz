// interfaz.js — HUD, minimapa, menú, opciones y controles (teclado y táctil).
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ======================= Indicadores (HUD) =======================
function updateTags(cam) {   // sin nombres flotantes en juego: solo en el podio
  const vp = cam.vp;
  for (const b of PILOTS) {
    const i = state === 'over' ? podium.indexOf(b) : -1;
    if (i < 0) { b.tag.style.display = 'none'; continue; }
    const x = PODIUM[i][0], y = TOWER_TOP + PODIUM[i][1] + 2.35, z = 0;
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.1) { b.tag.style.display = 'none'; continue; }
    const sx = (cx / cw * 0.5 + 0.5) * W, sy = (1 - (cy / cw * 0.5 + 0.5)) * Hpx;
    b.tag.textContent = `${i + 1}º ${b.name} · ${b.kills} K`;
    b.tag.style.display = 'block';
    b.tag.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
  }
}

let boardT = 0;
function updateBoard(force) {
  boardT -= 1;
  if (!force && boardT > 0) return;
  boardT = 15;
  const sorted = [...bikes].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  // Con muchos competidores solo se ven los 9 primeros y tu fila (con el puesto delante).
  const many = bikes.length > 12;
  sorted.forEach((b, i) => {
    b.row.style.order = i;
    b.row.style.display = !many || i < 9 || b.human ? '' : 'none';
    b.row.querySelector('span').textContent = many ? `${i + 1}. ${b.name}` : b.name;
    b.row.querySelector('b').textContent = b.kills;
    b.row.classList.toggle('dead', !b.alive && !onFoot(b) && state !== 'menu');
  });
  const act = state === 'play' || state === 'countdown';
  const ride = act && player.alive, foot = act && onFoot(player);
  brakeBtn.classList.toggle('show', ride || foot);
  brakeBtn.textContent = foot ? 'Parar' : 'Freno';
  turboBtn.classList.toggle('show', ride);
  ejectBtn.classList.toggle('show', ride);
  ejectBtn.classList.toggle('used', !!player.ejectUsed);
  leftBtn.classList.toggle('show', (ride || foot) && cfg.ctrl === 'buttons');
  rightBtn.classList.toggle('show', (ride || foot) && cfg.ctrl === 'buttons');
  elLb.style.display = state === 'menu' || (state === 'paused' && prevState === 'menu') ? 'none' : '';
}

function nearestCoin(w) {
  let best = null, bd = Infinity;
  for (const c of COINS) {
    if (c.cd > 0) continue;
    const d = Math.hypot(c.x - w.x, c.z - w.z) + (levelOf(w.y) !== c.lv ? 120 : 0);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function updateHUD() {
  const secs = Math.max(0, Math.ceil(matchT));
  elTimer.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  elTimer.classList.toggle('hot', state === 'play' && secs <= 10);
  const inMenu = state === 'menu' || state === 'over' || (state === 'paused' && (prevState === 'menu' || prevState === 'over'));
  const foot = onFoot(player);
  const sp = foot ? player.foot.speed : player.alive ? player.speed : 0;
  elSpd.textContent = inMenu ? 0 : Math.round(sp * KMH);
  elSpdBar.style.width = (inMenu ? 0 : clamp(sp / (SPEED_MAX * 1.08 * TURBO_K), 0, 1) * 100) + '%';
  const ln = levelName(player);
  elFloor.textContent = inMenu || (!player.alive && !foot) ? '—' : foot ? (levelOf(player.foot.y) ? 'A PIE · P2' : 'A PIE · P1') : ln === 'P1' ? 'PISO 1' : ln === 'P2' ? 'PISO 2' : ln === 'AIRE' ? 'EN EL AIRE' : 'RAMPA';
  turboBtn.style.setProperty('--e', player.turboT > 0 ? player.turboT / TURBO_S : player.energy);
  turboBtn.classList.toggle('ready', player.energy >= 1 && player.turboT <= 0);
  turboBtn.classList.toggle('on', player.turboT > 0);
  if (player.alive && player.immune > 0 && state === 'play') {
    elImm.style.display = 'block';
    elImmTxt.textContent = `INMUNE ${player.immune.toFixed(1)} s`;
    elImmBar.style.width = (player.immune / IMMUNE_S * 100) + '%';
  } else if (!player.alive && player.phase === 'dead' && state === 'play') {
    elImm.style.display = 'block';
    elImmTxt.textContent = 'PILOTO A SALVO · REAPARECES EN LOS PITS';
    elImmBar.style.width = (100 - player.deadT / DEAD_S * 100) + '%';
  } else elImm.style.display = 'none';
  // a pie: flecha hacia la moneda más cercana y selector de moto
  let pick = false;
  if (foot && state === 'play') {
    const w = player.foot, c = nearestCoin(w);
    if (c) {
      const d = Math.hypot(c.x - w.x, c.z - w.z), rel = angWrap(Math.atan2(c.z - w.z, c.x - w.x) - w.a);
      elCoinNav.style.display = 'block';
      $('coinArrow').style.transform = `rotate(${rel}rad)`;
      $('coinTxt').textContent = `MONEDA DE MOTO · ${Math.round(d)} m${levelOf(w.y) !== c.lv ? (c.lv ? ' · PISO 2' : ' · PISO 1') : ''}`;
      pick = d < 30 && levelOf(w.y) === c.lv;
    } else elCoinNav.style.display = 'none';
  } else elCoinNav.style.display = 'none';
  if (pick !== (elCoinPick.style.display === 'block')) {
    elCoinPick.style.display = pick ? 'block' : 'none';
    if (pick) renderCoinSeg();
  }
  updateBoard(false);
}
function renderCoinSeg() {
  $('coinSeg').innerHTML = BIKES.map((b, i) => `<button type="button" class="${i === player.coinBike ? 'on' : ''}" data-i="${i}">${i + 1} · ${b.name}</button>`).join('');
}
$('coinSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; player.coinBike = +b.dataset.i; renderCoinSeg(); });

function addFeedRaw(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  elFeed.prepend(d);
  while (elFeed.children.length > 4) elFeed.lastChild.remove();
  setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 500); }, 4500);
}
function addFeed(k, v, cause) {
  const vs = `<span style="color:${v.css}">${esc(v.name)}</span>`;
  addFeedRaw(cause === 'ring' ? `<span style="color:#ff6a4d">◎ ARO</span> ⚡ ${vs}` : k && k !== v ? `<span style="color:${k.css}">${esc(k.name)}</span> ⚡ ${vs}` : `${vs} cayó`);
}

function drawMinimap() {
  const c = mctx, SZ = 170, Rpx = SZ / 2;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, SZ, SZ);
  c.save();
  c.beginPath(); c.arc(Rpx, Rpx, Rpx - 1, 0, Math.PI * 2); c.clip();
  c.translate(Rpx, Rpx);
  const st = state === 'paused' ? prevState : state;
  const view = st === 'play' || st === 'countdown';
  const foot = onFoot(player);
  const ref = !view ? { x: 0, z: 0, a: -Math.PI / 2, y: 0 } : foot ? { x: player.foot.x, z: player.foot.z, a: player.foot.a, y: player.foot.y }
    : player.alive ? { x: player.x, z: player.z, a: visA(player), y: player.y } : { x: player.deathX || 0, z: player.deathZ || 0, a: camYaw, y: player.deathY || 0 };
  const myLv = levelOf(ref.y);
  const scale = view ? (Rpx - 3) / 260 : (Rpx - 3) / 520;
  c.rotate(-(ref.a + Math.PI / 2));
  c.scale(scale, scale);
  c.translate(-ref.x, -ref.z);
  const lw = px => px / scale;
  c.lineWidth = lw(2);
  c.strokeStyle = 'rgba(160,120,255,.9)';
  c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.stroke();
  const poly = (pts, fill, stroke) => {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw(1); c.stroke(); }
  };
  for (const h of HOLES) {
    if (h.hw < 0) continue;
    poly([holePt(h, -h.hl, -h.hw), holePt(h, h.hl, -h.hw), holePt(h, h.hl, h.hw), holePt(h, -h.hl, h.hw)], 'rgba(0,0,0,.55)', 'rgba(255,80,160,.7)');
  }
  for (const r of RAMPS) {
    if (r.broken > 0 || r.kind === 'spiral') continue;
    poly([rampPt(r, 0, -r.W / 2), rampPt(r, r.L, -r.W / 2), rampPt(r, r.L, r.W / 2), rampPt(r, 0, r.W / 2)], r.kind === 'main' ? 'rgba(0,255,170,.45)' : r.kind === 'kick' ? 'rgba(255,150,30,.55)' : 'rgba(80,160,255,.55)');
  }
  for (const s of SPIRALS) {
    c.strokeStyle = 'rgba(80,160,255,.7)'; c.lineWidth = lw(5);
    c.beginPath(); c.arc(s.x, s.z, s.rc, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = 'rgba(140,150,190,.55)';
  for (const b of BASES) { c.globalAlpha = b.lv === myLv ? 1 : 0.35; c.beginPath(); c.arc(b.x, b.z, b.r, 0, Math.PI * 2); c.fill(); }
  c.globalAlpha = 1;
  for (const k of COINS) {
    if (k.cd > 0) continue;
    c.globalAlpha = k.lv === myLv ? 1 : 0.35;
    c.fillStyle = '#ffd23d'; c.beginPath(); c.arc(k.x, k.z, lw(foot ? 4 : 2.5), 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  for (const L of LAUNCH) {
    const on = L.charge > 0 && Math.floor(time * 6) % 2 === 0;
    c.fillStyle = on ? '#ff3b55' : 'rgba(255,80,100,.6)';
    c.fillRect(L.x - lw(3.5), L.z - lw(3.5), lw(7), lw(7));
    if (L.charge > 0) {
      c.strokeStyle = 'rgba(255,60,90,.8)'; c.lineWidth = lw(1.5); c.setLineDash([lw(5), lw(4)]);
      c.beginPath(); c.moveTo(L.x, L.z); c.lineTo(L.x + Math.cos(L.target) * 220, L.z + Math.sin(L.target) * 220); c.stroke();
      c.setLineDash([]);
    }
  }
  c.lineWidth = lw(2.2); c.lineCap = 'round'; c.lineJoin = 'round';
  const line = (P, head, css, alpha, wdt) => {
    if (!P.length) return;
    c.globalAlpha = alpha; c.strokeStyle = css; c.lineWidth = lw(wdt || 2.2);
    c.beginPath(); c.moveTo(P[0][0], P[0][1]);
    for (const p of P) c.lineTo(p[0], p[1]);
    if (head) c.lineTo(head[0], head[1]);
    c.stroke();
  };
  for (const b of bikes) line(b.trail, emitting(b) ? rear(b) : null, b.css, levelOf(b.y) === myLv ? 1 : 0.4);
  for (const g of ghosts) line(g.P, null, g.ring ? '#ff4a3d' : g.o.css, 0.3, 2.2);
  for (const d of rings) line(d.trail, [d.x, d.z], '#ff4a3d', d.lv === myLv ? 0.9 : 0.35, 2.2);
  c.globalAlpha = 1;
  // aros: círculo blanco con halo pulsante y vector de dirección (distinto de los jugadores)
  for (const d of rings) {
    const al = d.lv === myLv ? 1 : 0.4, vl = Math.hypot(d.vx, d.vz) || 1;
    c.globalAlpha = al;
    c.strokeStyle = '#ffffff'; c.lineWidth = lw(2);
    c.beginPath(); c.arc(d.x, d.z, lw(5), 0, Math.PI * 2); c.stroke();
    c.strokeStyle = `rgba(255,70,50,${0.4 + 0.4 * Math.sin(time * 10)})`; c.lineWidth = lw(3);
    c.beginPath(); c.arc(d.x, d.z, lw(9), 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#ff6a4d'; c.lineWidth = lw(1.5);
    c.beginPath(); c.moveTo(d.x, d.z); c.lineTo(d.x + d.vx / vl * lw(18), d.z + d.vz / vl * lw(18)); c.stroke();
  }
  c.globalAlpha = 1;
  // rivales: flechas de color con su rumbo; borde blanco = piso 2; transparente = otro piso
  for (const b of bikes) {
    if (!view || b.human) continue;
    if (!b.alive) continue;
    const lv = levelOf(b.y), a = visA(b), s = lw(b.air ? 7 : 6);
    c.globalAlpha = lv === myLv ? 1 : 0.4;
    c.save(); c.translate(b.x, b.z); c.rotate(a);
    c.beginPath(); c.moveTo(s * 1.3, 0); c.lineTo(-s * 0.8, s * 0.75); c.lineTo(-s * 0.4, 0); c.lineTo(-s * 0.8, -s * 0.75); c.closePath();
    c.fillStyle = b.css; c.fill();
    if (lv === 1) { c.strokeStyle = '#fff'; c.lineWidth = lw(1.3); c.stroke(); }
    c.restore();
  }
  c.globalAlpha = 1;
  c.restore();
  if (view && (player.alive || foot)) {
    c.fillStyle = foot ? '#ffd23d' : '#00f0ff'; c.strokeStyle = '#fff'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(Rpx, Rpx - 8); c.lineTo(Rpx + 6, Rpx + 6); c.lineTo(Rpx, Rpx + 2); c.lineTo(Rpx - 6, Rpx + 6); c.closePath(); c.fill(); c.stroke();
  }
  if (view) {
    c.font = '800 9px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,.75)'; c.textAlign = 'center';
    c.fillText(myLv ? 'PISO 2' : 'PISO 1', Rpx, SZ - 10);
  }
}

// ======================= Interfaz: menú y opciones =======================
let toastTimer = null;
function toast(txt, ms, warn) {
  clearTimeout(toastTimer);
  elToast.textContent = txt;
  elToast.classList.toggle('warn', !!warn);
  elToast.style.opacity = txt ? 1 : 0;
  if (txt && ms) toastTimer = setTimeout(() => { elToast.style.opacity = 0; }, ms);
}
function refreshSndBtn() { $('sndBtn').textContent = Sound.isMuted() ? '♪✕' : '♪'; }
function renderMenu() {
  const ch = CHARS[cfg.char] || CHARS[0];
  $('chName').querySelector('b').textContent = ch.name;
  $('chName').querySelector('small').textContent = ch.desc;
  $('bikeSeg').innerHTML = BIKES.map((b, i) => `<button type="button" class="${i === cfg.bike ? 'on' : ''}" data-i="${i}" title="${b.desc}">${b.name}</button>`).join('');
  document.querySelectorAll('#ctrlSeg button').forEach(bt => bt.classList.toggle('on', bt.dataset.v === cfg.ctrl));
  player.char = cfg.char; player.bike = cfg.bike;
}
$('chPrev').addEventListener('click', () => { cfg.char = (cfg.char + CHARS.length - 1) % CHARS.length; saveCfg(); renderMenu(); });
$('chNext').addEventListener('click', () => { cfg.char = (cfg.char + 1) % CHARS.length; saveCfg(); renderMenu(); });
$('bikeSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cfg.bike = +b.dataset.i; saveCfg(); renderMenu(); });
$('ctrlSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; cfg.ctrl = b.dataset.v; saveCfg(); renderMenu(); });

function renderCfg() {
  $('cfgRows').innerHTML = CFG_SCHEMA.map(s =>
    `<div><div class="lbl">${s.label}</div><div class="seg" data-k="${s.k}">${s.opts.map(([v, l]) =>
      `<button type="button" data-v="${v}" class="${String(cfg[s.k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div></div>`).join('');
}
$('cfgRows').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const k = b.parentElement.dataset.k, sch = CFG_SCHEMA.find(s => s.k === k);
  const v = sch.opts.find(o => String(o[0]) === b.dataset.v)[0];
  cfg[k] = v; saveCfg(); renderCfg(); renderMenu();
  if (k === 'music') Sound.setMusic(!!v);
  if (k === 'quality') { quality.low = v === 'baja'; quality.fx = v === 'baja' ? 0 : v === 'auto' ? 1 : 2; resize(); }
  if (k === 'ctrl') updateBoard(true);
  if (k === 'n' || k === 'dur' || k === 'rings') {
    if ((state === 'paused' ? prevState : state) === 'menu') setupMatch();
    else $('cfgNote').textContent = 'Competidores, duración y lanzadores se aplican en la próxima partida.';
  }
});
function openCfg() {
  if (state === 'play' || state === 'countdown') { prevState = state; state = 'paused'; Sound.stopMotors(); }
  else if (state !== 'paused') prevState = state;
  $('cfgNote').textContent = '';
  renderCfg();
  cfgModal.classList.remove('hidden');
}
function closeCfg() {
  cfgModal.classList.add('hidden');
  if (state === 'paused') { state = prevState; if (state === 'play') Sound.setEngine(true); }
  last = 0;
}
// Si el jugador cambia de pestaña o minimiza en plena partida, pausamos (y así se apaga el motor).
document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'countdown')) openCfg(); });
$('cfgBtn').addEventListener('click', e => { e.currentTarget.blur(); openCfg(); });
$('cfgBtn2').addEventListener('click', openCfg);
$('cfgClose').addEventListener('click', closeCfg);

function newMatch() {
  const n = nameIn.value.trim().toUpperCase().slice(0, 12);
  player.name = n || 'JUGADOR';
  store.set('ml_name', n);
  nameIn.blur();
  cfgModal.classList.add('hidden');
  setupMatch();
  cd = CD_MS; lastCdNum = 0;
  state = 'countdown'; prevState = 'countdown';
  overlay.classList.add('hidden'); overlay.classList.remove('end');
  toast('');
  elFeed.innerHTML = '';
  elCoinPick.style.display = 'none';
  updateBoard(true);
  Sound.setIntense(true);
  castCut('chase', 5, player);
}
function toMenu() {
  state = 'menu'; prevState = 'menu';
  Sound.stopMotors(); Sound.setIntense(false);
  elTitle.textContent = 'ARENA DE LUZ';
  $('menuPanel').style.display = ''; $('endPanel').style.display = 'none';
  overlay.classList.remove('hidden', 'end');
  setupMatch(); renderMenu();
}
$('playBtn').addEventListener('click', () => { Sound.unlock(); newMatch(); });
$('againBtn').addEventListener('click', () => { Sound.unlock(); newMatch(); });
$('menuBtn').addEventListener('click', toMenu);
$('restart').addEventListener('click', e => { e.currentTarget.blur(); if (state === 'menu') return; newMatch(); });
$('sndBtn').addEventListener('click', e => { e.currentTarget.blur(); Sound.unlock(); Sound.toggleMute(); refreshSndBtn(); });

// ======================= Controles =======================
const keys = { left: false, right: false, brake: false };
let brakeHeld = false, steerPtr = null, btnL = false, btnR = false;
const playing = () => (state === 'play' || state === 'countdown') && (player.alive || onFoot(player));

let lastTurnDir = 0;   // última dirección pulsada (para detectar pulsaciones nuevas en el giro clásico)
function controlPlayer() {
  let s = 0;
  if (keys.left || keys.right) s = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  else if (btnL || btnR) s = (btnR ? 1 : 0) - (btnL ? 1 : 0);
  else if (steerPtr) {
    const dx = steerPtr.x - steerPtr.x0;
    s = steerPtr.moved ? clamp(dx / 80, -1, 1) : (steerPtr.x0 < window.innerWidth / 2 ? -0.7 : 0.7);
  }
  if (player.alive && classicTurn(player)) {
    // Giro clásico: cada nueva pulsación (o deslizamiento) = un giro de 90°. Mantener pulsado no gira más.
    const dir = s > 0.5 ? 1 : s < -0.5 ? -1 : 0;
    if (dir && dir !== lastTurnDir) {
      queueTurn(player, dir);
      if (steerPtr && steerPtr.moved) { steerPtr.x0 = steerPtr.x; }   // permite encadenar otro deslizamiento sin soltar
    }
    lastTurnDir = dir;
    player.steerIn = 0;
  } else player.steerIn = s;
  const was = player.brake;
  player.brake = keys.brake || brakeHeld;
  if (player.alive && player.brake && !was && player.speed > 25 && !player.air) Sound.screech();
}
function setKey(e, down) {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = down;
  else if (k === 'arrowright' || k === 'd') keys.right = down;
  else if (k === 'arrowdown' || k === 's' || k === ' ') keys.brake = down;
  else if (k === 'arrowup' || k === 'w' || k === 'shift') { if (down) activateTurbo(player); }
  else if (k === 'e') { if (down) doEject(player); }
  else return false;
  return true;
}
window.addEventListener('keydown', e => {
  Sound.unlock();
  if (e.target === nameIn) { if (e.key === 'Enter') { e.preventDefault(); newMatch(); } return; }
  const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { e.preventDefault(); if (cfgModal.classList.contains('hidden')) openCfg(); else closeCfg(); return; }
  if (onFoot(player) && ['1', '2', '3'].includes(k)) { player.coinBike = +k - 1; renderCoinSeg(); return; }
  if (state === 'menu' && k === 'enter') { newMatch(); return; }
  if (state === 'over' && (k === 'enter' || k === ' ') && performance.now() - overAt > 1500) { newMatch(); return; }
  if (setKey(e, true)) { e.preventDefault(); return; }
  if (k === 'r' && state !== 'menu') newMatch();
  else if (k === 'm') { Sound.toggleMute(); refreshSndBtn(); }
});
window.addEventListener('keyup', e => { setKey(e, false); });
window.addEventListener('blur', () => { keys.left = keys.right = keys.brake = false; brakeHeld = btnL = btnR = false; });

function showJoy() {
  if (!steerPtr) { joy.style.display = 'none'; return; }
  const r = wrap.getBoundingClientRect();
  joy.style.display = 'block';
  joy.style.left = (steerPtr.x0 - r.left) + 'px';
  joy.style.top = (steerPtr.y0 - r.top) + 'px';
  knob.style.transform = `translate(${clamp(steerPtr.x - steerPtr.x0, -40, 40)}px, 0px)`;
}
document.addEventListener('pointerdown', e => {
  Sound.unlock();
  if (e.target.closest && e.target.closest('button, input, .panel, summary, #coinPick')) return;
  if (document.activeElement === nameIn) nameIn.blur();
  if (playing() && cfg.ctrl === 'swipe' && !steerPtr) {
    steerPtr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false }; showJoy();
  }
});
document.addEventListener('pointermove', e => {
  if (steerPtr && e.pointerId === steerPtr.id) {
    steerPtr.x = e.clientX; steerPtr.y = e.clientY;
    if (Math.abs(steerPtr.x - steerPtr.x0) > 10) steerPtr.moved = true;
    showJoy();
  }
});
const endPtr = e => { if (steerPtr && e.pointerId === steerPtr.id) { steerPtr = null; showJoy(); } };
document.addEventListener('pointerup', endPtr);
document.addEventListener('pointercancel', endPtr);
document.addEventListener('touchend', () => Sound.unlock());
document.addEventListener('touchmove', e => { if (e.target !== nameIn && !e.target.closest('.layer')) e.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', e => e.preventDefault());

function holdBtn(el, on, off) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); on(); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (_) {} });
  const up = () => { off(); el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
holdBtn(brakeBtn, () => { brakeHeld = true; }, () => { brakeHeld = false; });
holdBtn(leftBtn, () => { btnL = true; }, () => { btnL = false; });
holdBtn(rightBtn, () => { btnR = true; }, () => { btnR = false; });
turboBtn.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); activateTurbo(player); });
ejectBtn.addEventListener('pointerdown', e => { e.preventDefault(); Sound.unlock(); doEject(player); });

let rt = null;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });

