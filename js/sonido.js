// sonido.js — Motor de sonido (Web Audio), voz del locutor y carteles.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ======================= Sonido =======================
const Sound = (() => {
  let ctx = null, master, music, sfx, delayIn, noiseBuf, engGain, engOsc, engOsc2, engF, crowdG, humGain, humOsc;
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
    engGain = ctx.createGain(); engGain.gain.value = 0;
    engF = ctx.createBiquadFilter(); engF.type = 'lowpass'; engF.frequency.value = 380; engF.Q.value = 5;
    engOsc = ctx.createOscillator(); engOsc.type = 'sawtooth'; engOsc.frequency.value = 52;
    engOsc2 = ctx.createOscillator(); engOsc2.type = 'square'; engOsc2.frequency.value = 104.6;
    const g2 = ctx.createGain(); g2.gain.value = 0.4;
    engOsc.connect(engF); engOsc2.connect(g2); g2.connect(engF); engF.connect(engGain); engGain.connect(sfx);
    engOsc.start(); engOsc2.start();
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
    setEngine(on) { if (ctx) engGain.gain.setTargetAtTime(on ? 0.055 : 0, now(), 0.12); },
    // Apaga de una vez todos los sonidos continuos de la partida (motor y zumbido de aros).
    stopMotors() { if (!ctx) return; engGain.gain.setTargetAtTime(0, now(), 0.12); humGain.gain.setTargetAtTime(0, now(), 0.1); },
    setSpeed(f) {
      if (!ctx) return;
      engOsc.frequency.setTargetAtTime(40 * f, now(), 0.08); engOsc2.frequency.setTargetAtTime(80.6 * f, now(), 0.08);
      engF.frequency.setTargetAtTime(250 + 260 * f, now(), 0.1);
    },
    setCrowd(v) { if (ctx) crowdG.gain.setTargetAtTime(v * 0.05, now(), 0.3); },
    setHum(v, f) { if (ctx) { humGain.gain.setTargetAtTime(v * 0.14, now(), 0.1); humOsc.frequency.setTargetAtTime(f, now(), 0.1); } },
    count(go) { if (ctx) tone(go ? 880 : 440, now(), go ? 0.4 : 0.15, 'sine', 0.3, sfx); },
    tickSec() { if (ctx) tone(1320, now(), 0.06, 'square', 0.06, sfx, 4000); },
    screech() { if (ctx) noise(now(), 0.45, 0.16, 'bandpass', 2600, sfx, 1500, 6); },
    bump() { if (ctx) { tone(95, now(), 0.18, 'sine', 0.35, sfx, 0, 50); noise(now(), 0.15, 0.25, 'bandpass', 3000, sfx, 1200, 3); } },
    thud(v = 1) { if (ctx) { tone(75, now(), 0.3, 'sine', 0.45 * v, sfx, 0, 38); noise(now(), 0.25, 0.25 * v, 'lowpass', 700, sfx); } },
    kill() { if (ctx) [79, 84, 91].forEach((n, i) => tone(mtof(n), now() + i * 0.06, 0.25, 'square', 0.09, sfx, 4000)); },
    cheer(v = 1) { if (ctx) { noise(now(), 2.2, 0.2 * v, 'bandpass', 900, sfx, 1300, 0.7, 0.25); noise(now() + 0.1, 1.8, 0.1 * v, 'bandpass', 2400, sfx, 1800, 1.2, 0.2); } },
    turbo() { if (ctx) { noise(now(), 0.9, 0.3, 'bandpass', 500, sfx, 3500, 2); tone(110, now(), 0.9, 'sawtooth', 0.12, sfx, 1600, 330); } },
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
