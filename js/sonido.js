// sonido.js — Motor de sonido (Web Audio), voz del locutor y carteles.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ======================= Sonido =======================
const Sound = (() => {
  let ctx = null, master, music, sfx, delayIn, echoIn, noiseBuf, engGain, eng, engF, crowdG, humGain, humOsc;
  const rivals = [];   // voces de motor 3D reutilizables (máx. 3)
  let muted = store.get('ml_muted', '0') === '1';
  let intense = false;
  const BPM = 120, ST = 60 / BPM / 4;
  let nextT = 0, stepI = 0;
  const prog = [[45, [0, 3, 7]], [41, [0, 4, 7]], [48, [0, 4, 7]], [43, [0, 4, 7]]];
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function unlock() {
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); build(); }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function build() {
    master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    music = ctx.createGain(); music.gain.value = cfg.music ? 0.22 : 0; music.connect(master);
    sfx = ctx.createGain(); sfx.gain.value = 0.75; sfx.connect(master);
    const d = ctx.createDelay(1); d.delayTime.value = ST * 3;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    const wet = ctx.createGain(); wet.gain.value = 0.35;
    delayIn = ctx.createGain();
    delayIn.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(music);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    // --- Eco para efectos (lo usa el turbo) ---
    echoIn = ctx.createGain();
    const ed = ctx.createDelay(1); ed.delayTime.value = 0.16;
    const efb = ctx.createGain(); efb.gain.value = 0.35;
    const elp = ctx.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 3000;
    const ewet = ctx.createGain(); ewet.gain.value = 0.5;
    echoIn.connect(ed); ed.connect(elp); elp.connect(efb); efb.connect(ed); elp.connect(ewet); ewet.connect(sfx);
    // --- Motor eléctrico del jugador ---
    engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 700; engF.Q.value = 2;
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engF.connect(engGain); engGain.connect(sfx);
    eng = makeEngineVoice(engF, true);
    // Vibrato lento (LFO): da un ligero "temblor" eléctrico al tono.
    const lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
    const lfoG = ctx.createGain(); lfoG.gain.value = 9;   // en cents
    lfo.connect(lfoG); lfoG.connect(eng.base.detune); lfoG.connect(eng.car.detune); lfo.start();
    // --- Voces para las 3 motos rivales más cercanas (sonido 3D) ---
    for (let i = 0; i < 3; i++) {
      const pan = ctx.createPanner();
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse';
      pan.refDistance = 6; pan.rolloffFactor = 1.5; pan.maxDistance = 300;
      const g = ctx.createGain(); g.gain.value = 0;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1500; f.Q.value = 1;
      f.connect(g); g.connect(pan); pan.connect(sfx);
      rivals.push(Object.assign(makeEngineVoice(f, false), { f, g, pan, id: null }));
    }
    const cs = ctx.createBufferSource(); cs.buffer = noiseBuf; cs.loop = true;
    const cbp = ctx.createBiquadFilter(); cbp.type = 'bandpass'; cbp.frequency.value = 650; cbp.Q.value = 0.6;
    crowdG = ctx.createGain(); crowdG.gain.value = 0;
    cs.connect(cbp); cbp.connect(crowdG); crowdG.connect(sfx); cs.start();
    humOsc = ctx.createOscillator(); humOsc.type = 'sawtooth'; humOsc.frequency.value = 70;
    const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 420; hf.Q.value = 8;
    humGain = ctx.createGain(); humGain.gain.value = 0;
    humOsc.connect(hf); hf.connect(humGain); humGain.connect(sfx); humOsc.start();
    nextT = ctx.currentTime + 0.1;
    setInterval(tick, 25);
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (nextT < now - 0.25) nextT = now + 0.05;
    while (nextT < now + 0.15) { playStep(stepI, nextT); nextT += ST; stepI = (stepI + 1) % 64; }
  }
  // Una "voz" de motor eléctrico: tono base suave + capa FM (+ silbido de turbina en el jugador).
  // FM = un oscilador (mod) hace vibrar muy rápido la frecuencia de otro (car): suena metálico/eléctrico.
  function makeEngineVoice(dest, withWhine) {
    const v = {};
    v.base = ctx.createOscillator(); v.base.type = 'sine';
    v.tri = ctx.createOscillator(); v.tri.type = 'triangle';
    const triG = ctx.createGain(); triG.gain.value = 0.3;
    v.car = ctx.createOscillator(); v.car.type = 'sine';
    v.mod = ctx.createOscillator(); v.mod.type = 'sine';
    v.modG = ctx.createGain(); v.modG.gain.value = 0;    // profundidad de la FM (en Hz)
    const carG = ctx.createGain(); carG.gain.value = 0.32;
    v.mod.connect(v.modG); v.modG.connect(v.car.frequency);
    v.base.connect(dest); v.tri.connect(triG); triG.connect(dest); v.car.connect(carG); carG.connect(dest);
    const oscs = [v.base, v.tri, v.car, v.mod];
    if (withWhine) {
      v.whine = ctx.createOscillator(); v.whine.type = 'sine';
      v.whineG = ctx.createGain(); v.whineG.gain.value = 0;
      v.whine.connect(v.whineG); v.whineG.connect(dest); oscs.push(v.whine);
    }
    setEngineVoice(v, 0.5, 1);
    oscs.forEach(o => o.start());
    return v;
  }
  // f = velocidad relativa (0 parado, 1 crucero, ~1.8 turbo). k = multiplicador de tono (Doppler, variación por moto).
  function setEngineVoice(v, f, k) {
    const t = ctx.currentTime, f0 = (48 + 42 * f) * k, tc = 0.08;
    v.base.frequency.setTargetAtTime(f0, t, tc);
    v.tri.frequency.setTargetAtTime(f0 * 2, t, tc);
    v.car.frequency.setTargetAtTime(f0 * 3, t, tc);
    v.mod.frequency.setTargetAtTime(f0 * 4.5, t, tc);              // relación 1.5: timbre metálico
    v.modG.gain.setTargetAtTime(f0 * 3 * (0.5 + 0.9 * f), t, tc);  // más velocidad = más "eléctrico"
    if (v.whine) {
      v.whine.frequency.setTargetAtTime(f0 * 8, t, tc);
      v.whineG.gain.setTargetAtTime(0.012 + 0.03 * clamp(f, 0, 2), t, tc);
    }
  }
  // Coloca un nodo (panner o listener) en el espacio. Los navegadores antiguos solo tienen setPosition.
  function setPos(n, x, y, z) {
    if (n.positionX) { const t = ctx.currentTime; n.positionX.setTargetAtTime(x, t, 0.02); n.positionY.setTargetAtTime(y, t, 0.02); n.positionZ.setTargetAtTime(z, t, 0.02); }
    else n.setPosition(x, y, z);
  }
  function setListener(x, y, z, fx, fz) {
    const L = ctx.listener;
    setPos(L, x, y, z);
    if (L.forwardX) { const t = ctx.currentTime; L.forwardX.setTargetAtTime(fx, t, 0.02); L.forwardY.setTargetAtTime(0, t, 0.02); L.forwardZ.setTargetAtTime(fz, t, 0.02); L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else L.setOrientation(fx, 0, fz, 0, 1, 0);
  }
  // Chirrido eléctrico: un "zap" FM corto que baja/sube de tono, con chasquidos.
  function zapAt(t, dur, f1, f2, vol) {
    const c = ctx.createOscillator(); c.type = 'sine';
    c.frequency.setValueAtTime(f1, t); c.frequency.exponentialRampToValueAtTime(f2, t + dur);
    const m = ctx.createOscillator(); m.type = 'square'; m.frequency.value = 97;
    const mg = ctx.createGain(); mg.gain.value = f1 * 0.6;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (f1 + f2) / 2; bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    m.connect(mg); mg.connect(c.frequency); c.connect(bp); bp.connect(g); g.connect(sfx);
    c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
    for (let i = 0; i < 4; i++) noise(t + Math.random() * dur * 0.8, 0.025, vol * 0.8, 'highpass', 5000, sfx);
  }
  function tone(freq, t, dur, type, vol, dest, cutoff, slideTo) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
    node.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  function noise(t, dur, vol, ftype, freq, dest, freqEnd, q, attack) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = ftype; f.frequency.setValueAtTime(freq, t);
    if (q) f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    if (attack) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); }
    else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  function kick(t) {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); g.connect(music); o.start(t); o.stop(t + 0.4);
  }
  function snare(t) { noise(t, 0.16, 0.28, 'bandpass', 1800, music); tone(190, t, 0.1, 'triangle', 0.15, music); }
  function hat(t, v) { noise(t, 0.04, v, 'highpass', 7000, music); }
  function pad(freq, t, dur) {
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freq; o.detune.value = det;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + 0.5);
      g.gain.setValueAtTime(0.022, t + dur - 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + dur + 0.05);
    }
  }
  function playStep(i, t) {
    const bar = Math.floor(i / 16) % 4, s = i % 16;
    const [root, ch] = prog[bar];
    if (s === 0) for (const iv of ch) pad(mtof(root + 24 + iv), t, ST * 16);
    const pat = [0, 1, 2, 3, 2, 1, 2, 3];
    const arp = [root + 24 + ch[0], root + 24 + ch[1], root + 24 + ch[2], root + 36 + ch[0]];
    tone(mtof(arp[pat[s % 8]]), t, ST * 0.9, 'square', intense ? 0.05 : 0.035, music, 2400).connect(delayIn);
    if (!intense) { if (s % 4 === 2) hat(t, 0.015); return; }
    if (s % 2 === 0) tone(mtof(root + (s % 4 === 2 ? 12 : 0)), t, ST * 1.8, 'sawtooth', 0.16, music, 520);
    if (s % 4 === 0) kick(t);
    if (s === 4 || s === 12) snare(t);
    if (s % 2 === 1) hat(t, 0.03);
  }
  const now = () => ctx.currentTime;
  return {
    unlock,
    isMuted: () => muted,
    toggleMute() { muted = !muted; store.set('ml_muted', muted ? '1' : '0'); if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.9, now(), 0.05); return muted; },
    setMusic(on) { if (ctx) music.gain.setTargetAtTime(on ? 0.22 : 0, now(), 0.1); },
    duck(sec) { if (!ctx) return; music.gain.setTargetAtTime(0.03, now(), 0.05); music.gain.setTargetAtTime(cfg.music ? 0.22 : 0, now() + sec, 0.4); },
    setIntense(b) { intense = b; },
    setEngine(on) { if (ctx) engGain.gain.setTargetAtTime(on ? 0.085 : 0, now(), 0.12); },
    // Apaga de una vez todos los sonidos continuos de la partida (motor, rivales y zumbido de aros).
    stopMotors() {
      if (!ctx) return;
      engGain.gain.setTargetAtTime(0, now(), 0.12); humGain.gain.setTargetAtTime(0, now(), 0.1);
      for (const v of rivals) { v.g.gain.setTargetAtTime(0, now(), 0.12); v.id = null; }
    },
    // f = velocidad relativa: el tono y el brillo (filtro) suben como una turbina que acelera.
    setSpeed(f) {
      if (!ctx) return;
      setEngineVoice(eng, f, 1);
      engF.frequency.setTargetAtTime(500 + 1800 * clamp(f, 0, 2), now(), 0.1);
    },
    // Motos rivales cercanas. srcs: [{ id, x, y, z, vx, vz, f }] (máx. 3), lis: { x, y, z, fx, fz, vx, vz } (el jugador).
    setRivals(srcs, lis) {
      if (!ctx) return;
      const t = now(), C = 343;   // velocidad del sonido (m/s)
      setListener(lis.x, lis.y, lis.z, lis.fx, lis.fz);
      // Libera las voces cuya moto ya no está entre las cercanas.
      for (const v of rivals) if (v.id !== null && !srcs.some(s => s.id === v.id)) { v.g.gain.setTargetAtTime(0, t, 0.15); v.id = null; }
      for (const s of srcs) {
        let v = rivals.find(r => r.id === s.id);
        if (!v) { v = rivals.find(r => r.id === null); if (!v) continue; v.id = s.id; }
        setPos(v.pan, s.x, s.y, s.z);
        // Doppler: si la moto y el jugador se acercan, el tono sube; si se alejan, baja.
        let dx = lis.x - s.x, dz = lis.z - s.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
        const vSrc = s.vx * dx + s.vz * dz;          // velocidad de la moto hacia el jugador
        const vLis = -(lis.vx * dx + lis.vz * dz);   // velocidad del jugador hacia la moto
        const dop = clamp((C + vLis) / (C - vSrc), 0.65, 1.5);
        setEngineVoice(v, s.f, dop * (1 + (s.id % 5) * 0.035));
        v.f.frequency.setTargetAtTime(700 + 1200 * clamp(s.f, 0, 2), t, 0.1);
        v.g.gain.setTargetAtTime(0.07, t, 0.15);
      }
    },
    // Chirrido eléctrico corto al girar fuerte o derrapar (v = intensidad 0..1).
    zap(v = 1) { if (ctx) zapAt(now(), 0.16 + 0.1 * v, 2400, 900, 0.07 + 0.08 * v); },
    setCrowd(v) { if (ctx) crowdG.gain.setTargetAtTime(v * 0.05, now(), 0.3); },
    setHum(v, f) { if (ctx) { humGain.gain.setTargetAtTime(v * 0.14, now(), 0.1); humOsc.frequency.setTargetAtTime(f, now(), 0.1); } },
    count(go) { if (ctx) tone(go ? 880 : 440, now(), go ? 0.4 : 0.15, 'sine', 0.3, sfx); },
    tickSec() { if (ctx) tone(1320, now(), 0.06, 'square', 0.06, sfx, 4000); },
    screech() { if (ctx) zapAt(now(), 0.38, 1900, 500, 0.12); },   // frenazo: zap eléctrico descendente
    bump() { if (ctx) { tone(95, now(), 0.18, 'sine', 0.35, sfx, 0, 50); noise(now(), 0.15, 0.25, 'bandpass', 3000, sfx, 1200, 3); } },
    thud(v = 1) { if (ctx) { tone(75, now(), 0.3, 'sine', 0.45 * v, sfx, 0, 38); noise(now(), 0.25, 0.25 * v, 'lowpass', 700, sfx); } },
    kill() { if (ctx) [79, 84, 91].forEach((n, i) => tone(mtof(n), now() + i * 0.06, 0.25, 'square', 0.09, sfx, 4000)); },
    cheer(v = 1) {
      if (!ctx) return;
      noise(now(), 2.2, 0.2 * v, 'bandpass', 900, sfx, 1300, 0.7, 0.25); noise(now() + 0.1, 1.8, 0.1 * v, 'bandpass', 2400, sfx, 1800, 1.2, 0.2);
      if (v > 0.7) for (let i = 0; i < 3; i++) tone(rand(1700, 2300), now() + 0.15 + i * 0.25 + Math.random() * 0.1, 0.35, 'sine', 0.035 * v, sfx, 0, rand(2400, 3000));   // silbidos del público
    },
    // Turbo: barrido ascendente (tono base + octava) con eco, más un soplido suave.
    turbo() {
      if (!ctx) return;
      const t = now();
      tone(160, t, 0.75, 'triangle', 0.16, sfx, 0, 1300).connect(echoIn);
      tone(320, t + 0.03, 0.7, 'sine', 0.08, sfx, 0, 2600).connect(echoIn);
      noise(t, 0.8, 0.12, 'bandpass', 400, sfx, 3000, 2, 0.1);
    },
    alarm() { if (ctx) for (let i = 0; i < 3; i++) { tone(660, now() + i * 0.5, 0.22, 'square', 0.12, sfx, 3000); tone(880, now() + i * 0.5 + 0.24, 0.22, 'square', 0.12, sfx, 3000); } },
    robot(sec) {   // zumbido robótico bajo la voz
      if (!ctx) return;
      const t = now();
      for (let i = 0; i < sec / 0.11; i++) tone(i % 3 ? 92 : 123, t + 0.35 + i * 0.11, 0.09, 'sawtooth', 0.05, sfx, 900);
    },
    ringShot(v = 1) {   // disparo de aro: golpe + zumbido ascendente + tintineo metálico
      if (!ctx) return;
      const t = now();
      tone(150, t, 0.35, 'sine', 0.55 * v, sfx, 0, 40);
      tone(240, t, 0.45, 'square', 0.13 * v, sfx, 2400, 1900);
      tone(2400, t + 0.04, 1.0, 'sine', 0.1 * v, sfx); tone(3610, t + 0.04, 0.8, 'sine', 0.06 * v, sfx);
      noise(t, 0.7, 0.32 * v, 'bandpass', 500, sfx, 5500, 3);
    },
    shatter(v = 1) { if (ctx) { noise(now(), 1.0, 0.45 * v, 'highpass', 2500, sfx, 6000); for (let i = 0; i < 6; i++) tone(rand(1800, 4200), now() + i * 0.05, 0.3, 'sine', 0.06 * v, sfx); } },
    eject() { if (ctx) { noise(now(), 0.45, 0.35, 'highpass', 1500, sfx, 6000); tone(300, now(), 0.35, 'triangle', 0.22, sfx, 0, 760); } },
    respawn() { if (ctx) { tone(220, now(), 0.6, 'sine', 0.2, sfx, 0, 880); noise(now(), 0.5, 0.12, 'bandpass', 800, sfx, 4000, 2); } },
    chime() { if (ctx) [76, 83].forEach((n, i) => tone(mtof(n), now() + i * 0.08, 0.3, 'sine', 0.18, sfx)); },
    pop(v = 1) { if (ctx) { noise(now(), 0.6, 0.45 * v, 'lowpass', 2500, sfx, 150); for (let i = 0; i < 6; i++) noise(now() + 0.12 + i * 0.06, 0.05, 0.1 * v, 'highpass', 5000, sfx); } },
    fanfare() { if (ctx) [[60, 0], [64, 0.15], [67, 0.3], [72, 0.45], [67, 0.75], [72, 0.9], [76, 1.05]].forEach(([n, d]) => tone(mtof(n + 12), now() + d, 0.4, 'square', 0.1, sfx, 3500)); },
    crash(vol = 1) {
      if (!ctx) return;
      noise(now(), 0.9, 0.7 * vol, 'lowpass', 4500, sfx, 100);
      tone(160, now(), 0.6, 'sawtooth', 0.3 * vol, sfx, 1200, 35);
      noise(now() + 0.05, 0.6, 0.25 * vol, 'highpass', 3000, sfx, 8000);
    },
    lose() { if (ctx) [64, 60, 57, 52].forEach((n, i) => tone(mtof(n), now() + 0.2 + i * 0.14, 0.3, 'triangle', 0.18, sfx)); },
  };
})();
// Sonidos de motor durante la partida: se llama en cada fotograma desde loop() (solo en estado 'play').
// Usa variables del juego (player, bikes, camYaw) que se definen en archivos posteriores: se puede,
// porque esta función solo se ejecuta cuando el juego ya está cargado.
let zapCd = 0, wasHardTurn = false;
function updateEngineSounds(dt) {
  Sound.setSpeed(player.alive ? player.speed / 45 : 0.5);
  Sound.setEngine(player.alive);
  // Chirrido eléctrico al empezar a derrapar, o al hacer un giro clásico de 90° a alta velocidad.
  zapCd = Math.max(0, zapCd - dt);
  const hard = player.alive && !player.air && (player.drift > 0.45 || (player.speed > 35 && Math.abs(player.turnLeft) > 0.5));
  if (hard && !wasHardTurn && zapCd <= 0) { Sound.zap(clamp(Math.max(player.drift, Math.abs(player.turnLeft) / 1.6), 0.3, 1)); zapCd = 0.35; }
  wasHardTurn = hard;
  // Las 3 motos rivales vivas más cercanas (a menos de 200 m) suenan en 3D.
  const me = onFoot(player) ? player.foot : player;
  const near = [];
  for (const b of bikes) {
    if (b.human || !b.alive) continue;
    const d = Math.hypot(b.x - me.x, b.z - me.z);
    if (d < 200) near.push({ b, d });
  }
  near.sort((p, q) => p.d - q.d);
  const srcs = near.slice(0, 3).map(({ b }) => ({
    id: b.idx, x: b.x, y: b.y + 0.6, z: b.z,
    vx: Math.cos(b.a) * b.speed, vz: Math.sin(b.a) * b.speed, f: b.speed / 45,
  }));
  const ps = player.alive ? player.speed : 0;
  Sound.setRivals(srcs, {
    x: me.x, y: me.y + 1, z: me.z, fx: Math.cos(camYaw), fz: Math.sin(camYaw),
    vx: player.alive ? Math.cos(player.a) * ps : 0, vz: player.alive ? Math.sin(player.a) * ps : 0,
  });
}

try { if (window.speechSynthesis) speechSynthesis.getVoices(); } catch (e) {}
let bannerT = null;
function banner(txt, ms) {
  clearTimeout(bannerT);
  elBanner.textContent = txt; elBanner.style.opacity = 1;
  bannerT = setTimeout(() => { elBanner.style.opacity = 0; }, ms || 3000);
}
function speak(text) {   // advertencia con voz robótica, por encima del sonido ambiente
  Sound.duck(4); Sound.robot(2.4);
  banner(text, 3500);
  try {
    if (!Sound.isMuted() && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const u = new SpeechSynthesisUtterance(text);
      const vs = speechSynthesis.getVoices() || [];
      const v = vs.find(x => /^es[-_]/i.test(x.lang)) || vs.find(x => /^es/i.test(x.lang));
      if (v) u.voice = v;
      u.lang = v ? v.lang : 'es-ES'; u.pitch = 0.05; u.rate = 0.82; u.volume = 1;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }
  } catch (e) {}
}
