// config.js — Constantes del juego, opciones guardadas, referencias al HTML y utilidades.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

const DEG = Math.PI / 180;
const R = 500, H = 16, STEP = 0.7, CLEAR = 2.2, G = 22;          // estadio de 1000 m, piso 2 a 16 m
const TOWER_R = 22, TOWER_BOT = H + 9, TOWER_TOP = H + 70;        // torre circular flotante sobre el hueco central
const CENTER_HOLE = 27;                                           // hueco redondo central para bajar al piso 1
const SPEED0 = 50, SPEED_MAX = 58, BRAKE_SPEED = 16, A_LAT = 60;
const TURBO_K = 1.4, TURBO_S = 3, TURBO_RECHARGE = 9;
const TRAIL_H = 1.0, TRAIL_LEN = 120, FADE_LEN = 8, SAMPLE = 2, HIT_R = 0.35;
const BIKE_S = 1.6, BR = 1.0, NOSE = 1.3, KMH = 3.6;
const IMMUNE_S = 5, DEAD_S = 2.2, CD_MS = 2400;
const RING_COL = [1.0, 0.13, 0.07];
const RING_R = 1.5, RING_Y = 0.75, RING_V = 85, RING_TRAIL = 150, RING_LIFE = 45, RING_EVERY = 15, RING_START = 90;
const RAMP_DOWN = 12, WALK_V = 8, COIN_R = 2.6;
const FOG = 0.0007;
const WHITE = [1, 1, 1];
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
// Color HSL (tono 0..360, saturación y luz 0..1) → '#rrggbb'
function hslHex(h, s, l) {
  const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255); };
  return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('');
}
const MAX_PLAYERS = 40;

const PILOTS = [
  ['JUGADOR', '#00f0ff'], ['NOVA', '#ff2bd6'], ['PULSAR', '#7dff2a'], ['VÓRTICE', '#ffa00d'],
  ['ÓRBITA', '#ffe62a'], ['TITÁN', '#ff3b3b'], ['CÉFIRO', '#9b6bff'], ['QUÁSAR', '#2affc0'],
  ['LUMEN', '#e8f0ff'], ['ÍGNEA', '#ff7a3d'], ['ZAFIRO', '#3d7bff'], ['ECO', '#ff8ad8'],
  // Pilotos 13 a 40: colores repartidos por todo el círculo de colores (máximo 40 competidores).
  ...['ASTRA', 'BÓLIDO', 'CIRRO', 'DELTA', 'ÉTER', 'FÉNIX', 'GAMMA', 'HALO', 'IÓN', 'JADE', 'KRIPTÓN', 'LÁSER', 'METEORO', 'NÉBULA',
    'ÓNIX', 'PLASMA', 'RADAR', 'SIRIO', 'TORNADO', 'ULTRA', 'VEGA', 'XENÓN', 'ZENIT', 'COMETA', 'AURORA', 'BRISA', 'CRÁTER', 'RELÁMPAGO']
    .map((name, i) => [name, hslHex((i * 137.5 + 20) % 360, i % 3 === 2 ? 0.7 : 1, i % 2 ? 0.62 : 0.55)]),
].map(([name, css], i) => ({ name, css, col: hexRgb(css), idx: i, human: i === 0,
  aggr: 0.35 + Math.random() * 0.3, err: 0.003 + Math.random() * 0.006, kills: 0, deaths: 0, alive: false, trail: [], char: 0, bike: 0 }));

const CHARS = [
  { name: 'KAEL', desc: 'Piloto de élite · casco clásico', build: 1.0, helmet: 'round', hc: [0.86, 0.88, 0.94] },
  { name: 'LYRA', desc: 'Ágil y ligera · coleta de luz', build: 0.88, helmet: 'tail', hc: null },
  { name: 'TORK', desc: 'Blindaje pesado · mentonera', build: 1.17, helmet: 'guard', hc: [0.32, 0.34, 0.4] },
  { name: 'ZEPH', desc: 'Cazador · casco con cresta', build: 0.95, helmet: 'crest', hc: [0.12, 0.12, 0.16] },
  { name: 'NIX', desc: 'Androide · visor de ojos brillantes', build: 1.0, helmet: 'eyes', hc: [0.05, 0.05, 0.07] },
];
const BIKES = [
  { name: 'EQUILIBRIO', desc: 'Velocidad y giro parejos', spd: 1.0, turn: 1.0, turbo: 1.0 },
  { name: 'RAYO', desc: 'Más velocidad, curva más abierta', spd: 1.08, turn: 0.88, turbo: 1.0 },
  { name: 'GARRA', desc: 'Curva cerrada, turbo rápido', spd: 0.95, turn: 1.18, turbo: 1.35 },
];
const DIFF = {
  facil:   { aggr: 0.5, err: 2.2, think: 0.12, turbo: 0, look: 0.7, cut: 0 },
  normal:  { aggr: 1.0, err: 1.0, think: 0.08, turbo: 0.5, look: 1.0, cut: 0.3 },
  dificil: { aggr: 1.35, err: 0.5, think: 0.06, turbo: 1, look: 1.15, cut: 0.6 },
  experto: { aggr: 1.7, err: 0.2, think: 0.045, turbo: 1, look: 1.3, cut: 0.9 },
};

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
const CFG_DEF = { diff: 'normal', n: 8, dur: 180, ctrl: 'swipe', turn: 'libre', rings: 1, fov: 105, quality: 'auto', music: 1, vib: 1, char: 0, bike: 0 };
let cfg = Object.assign({}, CFG_DEF);
try { Object.assign(cfg, JSON.parse(store.get('ml_cfg', '{}'))); } catch (e) {}
const saveCfg = () => store.set('ml_cfg', JSON.stringify(cfg));
const CFG_SCHEMA = [
  { k: 'diff', label: 'DIFICULTAD', opts: [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil'], ['experto', 'Experto']] },
  { k: 'n', label: 'COMPETIDORES (contándote)', opts: [[4, '4'], [8, '8'], [12, '12'], [20, '20'], [30, '30'], [40, '40']] },
  { k: 'dur', label: 'DURACIÓN DE LA PARTIDA', opts: [[60, '1 min'], [180, '3 min'], [300, '5 min']] },
  { k: 'ctrl', label: 'CONTROL EN CELULAR', opts: [['swipe', 'Deslizar'], ['buttons', 'Botones']] },
  { k: 'turn', label: 'TIPO DE GIRO', opts: [['libre', 'Giro libre'], ['clasico', 'Giro clásico 90°']] },
  { k: 'rings', label: 'LANZADORES DE AROS DE LUZ', opts: [[1, 'Activados'], [0, 'Desactivados']] },
  { k: 'fov', label: 'CAMPO DE VISIÓN', opts: [[90, 'Normal'], [105, 'Amplio'], [120, 'Muy amplio']] },
  { k: 'quality', label: 'CALIDAD GRÁFICA', opts: [['auto', 'Automática'], ['alta', 'Alta'], ['baja', 'Baja']] },
  { k: 'music', label: 'MÚSICA', opts: [[1, 'Sí'], [0, 'No']] },
  { k: 'vib', label: 'VIBRACIÓN', opts: [[1, 'Sí'], [0, 'No']] },
];

const $ = id => document.getElementById(id);
const wrap = $('wrap'), cv = $('game'), mm = $('minimap'), mctx = mm.getContext('2d');
const overlay = $('overlay'), elTitle = $('title'), elCd = $('cd'), elToast = $('toast'), elFeed = $('feed'), elLb = $('lb'), elTags = $('tags');
const elTimer = $('timer'), elSpd = $('spdVal'), elSpdBar = document.querySelector('#spdBar i'), elFloor = $('floorInd');
const elImm = $('imm'), elImmTxt = $('immTxt'), elImmBar = $('immBar'), elCoinNav = $('coinNav'), elBanner = $('banner'), elCoinPick = $('coinPick');
const nameIn = $('nameIn'), joy = $('joy'), knob = $('knob');
const brakeBtn = $('brakeBtn'), turboBtn = $('turboBtn'), leftBtn = $('leftBtn'), rightBtn = $('rightBtn'), ejectBtn = $('ejectBtn');
const cfgModal = $('cfgModal');

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angWrap = a => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
const rand = (a, b) => a + Math.random() * (b - a);
const vibrate = p => { if (cfg.vib && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(p); } catch (e) {} } };

