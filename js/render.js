// render.js — WebGL: shaders, post-proceso, geometría, cámaras, partículas y dibujo de cada fotograma.
// Se carga con <script src> desde index.html (ver CLAUDE.md para el orden de carga).
'use strict';

// ======================= WebGL =======================
const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) {
  elTitle.textContent = 'SIN 3D';
  $('menuPanel').innerHTML = '<div>Tu navegador no soporta WebGL2. Prueba con Chrome, Safari o Firefox actualizados.</div>';
  throw new Error('WebGL2 no disponible');
}

const VS = `#version 300 es
in vec3 aPos; in vec3 aCol; in vec2 aUV; in vec2 aSize; in vec3 aNrm;
uniform mat4 uVP; uniform mat4 uModel; uniform mat4 uMirror;
uniform float uTime; uniform vec3 uCam; uniform float uMoteBox;
out vec3 vCol; out vec2 vUV; out vec2 vSize; out vec3 vWorld; out vec3 vNrm; out float vClipY;
void main(){
  if (uMoteBox > 0.0) {
    // Motas de luz flotantes: viven en una caja de uMoteBox m que sigue a la cámara (parecen infinitas).
    float B = uMoteBox;
    vec3 s = aPos;   // número aleatorio 0..1 por mota
    vec3 p = s * vec3(B, 40.0, B) + vec3(sin(uTime * 0.13 + s.y * 40.0) * 6.0, uTime * (0.4 + s.x * 0.8), cos(uTime * 0.11 + s.z * 40.0) * 6.0);
    vec2 c0 = uCam.xz - B * 0.5;
    p.xz = c0 + mod(p.xz - c0, B);
    p.y = mod(p.y, 40.0) + 0.5;
    vec3 d = normalize(p - uCam), r = normalize(cross(d, vec3(0.0, 1.0, 0.0))), u = cross(r, d);
    p += (r * (aUV.x - 0.5) + u * (aUV.y - 0.5)) * aSize.x;   // siempre de cara a la cámara
    vCol = aCol; vUV = aUV; vSize = aSize; vWorld = p; vNrm = vec3(0.0, 1.0, 0.0); vClipY = p.y;
    gl_Position = uVP * vec4(p, 1.0);
    return;
  }
  vec4 w = uModel * vec4(aPos, 1.0);
  vClipY = w.y;
  w = uMirror * w;
  vCol = aCol; vUV = aUV; vSize = aSize; vWorld = w.xyz; vNrm = mat3(uMirror) * (mat3(uModel) * aNrm);
  gl_Position = uVP * w;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vCol; in vec2 vUV; in vec2 vSize; in vec3 vWorld; in vec3 vNrm; in float vClipY;
uniform int uMode; uniform vec3 uCam; uniform float uFog; uniform float uTime; uniform vec3 uTint;
uniform float uDim; uniform float uAlpha; uniform float uClip; uniform float uExcite;
uniform sampler2D uTex; uniform sampler2D uLabel;
uniform int uHoleN; uniform vec4 uHA[24]; uniform vec2 uHB[24];
uniform float uFx;                       // nivel de efectos: 2 = todo, 1 = reducido, 0 = mínimo
uniform vec4 uSpot[6]; uniform vec3 uSpotC[6]; uniform int uSpotN;   // reflectores: x, z, radio, intensidad
uniform float uKillT;                    // momento de la última eliminación (pulso rosa en el piso)
uniform float uMoteBox;
out vec4 o;
const vec3 FOGC = vec3(0.03, 0.018, 0.06);
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float gridLine(float v, float w){ float d = abs(fract(v - 0.5) - 0.5) / max(fwidth(v), 1e-4); return 1.0 - min(d / w, 1.0); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
vec3 pal(float t){ return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }   // color vivo a partir de un número
// cuánto salta la persona del asiento id (más con la emoción y cuando pasa la ola)
float jumpOf(vec2 id, float wave){
  float h = hash(id);
  float on = step(0.6 - 0.5 * uExcite, hash(id + 1.7));
  return max(0.0, sin(uTime * (5.0 + h * 4.0 + uExcite * 3.0) + h * 40.0)) * (0.1 + 0.14 * uExcite) * on + wave * 0.2;
}
void main(){
  if (vClipY < uClip) discard;
  if (uHoleN > 0) {
    for (int i = 0; i < 24; i++) {
      if (i >= uHoleN) break;
      vec2 d = vWorld.xz - uHA[i].xy;
      if (uHB[i].y < 0.0) { if (dot(d, d) < uHB[i].x * uHB[i].x) discard; continue; }
      vec2 u = uHA[i].zw;
      if (abs(dot(d, u)) < uHB[i].x && abs(dot(d, vec2(-u.y, u.x))) < uHB[i].y) discard;
    }
  }
  if (uMode == 4) {   // cielo
    vec3 d = vWorld - uCam;
    float e = d.y / max(length(d.xz), 1.0);
    float a = atan(d.z, d.x);
    vec3 col = mix(FOGC, vec3(0.004, 0.006, 0.025), smoothstep(0.0, 0.6, e));
    col += vec3(0.25, 0.04, 0.3) * exp(-max(e, 0.0) * 8.0) * 0.6;
    vec2 g = vec2(a * 120.0, e * 120.0); vec2 id = floor(g); float h = hash(id);
    if (h > 0.986 && e > 0.12) col += vec3(0.85, 0.9, 1.0) * smoothstep(0.15, 0.0, length(fract(g) - 0.5)) * (0.6 + 0.4 * sin(uTime * 3.0 + h * 50.0));
    float m = 0.05 + 0.03 * sin(a * 5.0 + 0.5) + 0.015 * sin(a * 11.0 + 2.0) + 0.01 * sin(a * 27.0);
    if (e < m) col = vec3(0.02, 0.01, 0.04) + vec3(0.06, 0.02, 0.12) * clamp(e / m, 0.0, 1.0);
    col += vec3(0.0, 0.7, 1.0) * exp(-abs(e - m) * 400.0) * 0.35;
    o = vec4(col * uDim, 1.0);
    return;
  }
  float dist = length(vWorld - uCam);
  float fog = 1.0 - exp(-dist * uFog);
  vec3 col; float alpha = 1.0;
  if (uMode == 0) {          // pisos de cristal: 0 = piso 1, 1 = piso 2 (transparente)
    vec2 p = vWorld.xz;
    float r = length(p);
    vec3 V = normalize(uCam - vWorld);
    float fres = pow(1.0 - abs(V.y), 3.0);
    if (vCol.x < 0.5) {
      float seam = max(gridLine(p.x / 8.0, 0.8), gridLine(p.y / 8.0, 0.8));
      float major = max(gridLine(p.x / 40.0, 1.2), gridLine(p.y / 40.0, 1.2));
      float lr = gridLine(r / 50.0, 1.4);
      float pulse = 0.7 + 0.3 * sin(uTime * 1.5 - r * 0.02);
      col = vec3(0.006, 0.01, 0.018) + vec3(0.05, 0.25, 0.35) * seam * 0.22 + vec3(0.0, 0.55, 0.75) * major * 0.2 + vec3(0.0, 0.6, 0.9) * lr * 0.2 * pulse;
      col += vec3(0.02, 0.04, 0.07) * fres;
      // pulso de luz que sale del centro cada ~9 s, y otro rosa más fuerte tras cada eliminación
      float rp = mod(uTime * 70.0, 620.0);
      float ring = exp(-pow((r - rp) / 7.0, 2.0)) * (1.0 - rp / 620.0);
      float kr = (uTime - uKillT) * 140.0;
      float kring = exp(-pow((r - kr) / 10.0, 2.0)) * clamp(1.0 - kr / 600.0, 0.0, 1.0);
      col += (vec3(0.0, 0.7, 1.0) * ring * 0.35 + vec3(1.0, 0.25, 0.8) * kring * 0.6) * (seam * 1.5 + major * 2.0 + 0.35);
      // círculos de luz de los reflectores
      for (int i = 0; i < 6; i++) {
        if (i >= uSpotN) break;
        float sd = length(p - uSpot[i].xy);
        col += uSpotC[i] * (1.0 - smoothstep(uSpot[i].z * 0.55, uSpot[i].z, sd)) * uSpot[i].w * (0.18 + seam * 0.25 + major * 0.3);
      }
      if (r > 500.5) col = vec3(0.005, 0.006, 0.012);
      alpha = uAlpha;
    } else {
      vec2 g1 = p / 10.0; vec2 fp = abs(fract(g1) - 0.5);
      float pe = 0.5 - max(fp.x, fp.y);
      float sw = fwidth(g1.x) * 1.2 + 0.008;
      float seam = 1.0 - smoothstep(0.0, sw, pe);
      float bevel = (1.0 - smoothstep(0.0, 0.07, pe)) * 0.5;
      float major = max(gridLine(p.x / 50.0, 1.3), gridLine(p.y / 50.0, 1.3));
      float lr = gridLine(r / 60.0, 1.5);
      float above = step(vWorld.y, uCam.y);
      float pulse = 0.7 + 0.3 * sin(uTime * 1.8 + r * 0.02);
      col = mix(vec3(0.01, 0.012, 0.03), vec3(0.03, 0.035, 0.08), above)
          + vec3(0.45, 0.35, 1.0) * seam * 0.22 + vec3(0.3, 0.25, 0.8) * bevel * 0.12
          + vec3(0.7, 0.35, 1.0) * major * 0.28 + vec3(0.2, 0.6, 1.0) * lr * 0.22 * pulse
          + vec3(0.12, 0.14, 0.28) * fres * above;
      col += vec3(0.05, 0.08, 0.15) * pow(max(0.0, sin((p.x + p.y) * 0.05 + uTime * 0.4)), 8.0) * fres;
      float rp2 = mod(uTime * 70.0 + 310.0, 620.0);   // el piso 2 también tiene su pulso (desfasado)
      float ring2 = exp(-pow((r - rp2) / 8.0, 2.0)) * (1.0 - rp2 / 620.0);
      col += vec3(0.6, 0.35, 1.0) * ring2 * (0.25 + seam * 0.8 + major);
      alpha = clamp(0.2 + 0.62 * fres + seam * 0.3 + bevel * 0.2 + major * 0.35 + ring2 * 0.3, 0.0, 0.9);
    }
  } else if (uMode == 1) {   // estructuras con bordes de neón
    vec2 d = min(vUV, 1.0 - vUV) * vSize;
    float edge = exp(-min(d.x, d.y) * 10.0);
    col = vCol * (0.35 + 0.3 * vUV.y) + vCol * edge * 1.3 + vec3(1.0) * edge * edge * 0.3 * length(vCol);
  } else if (uMode == 3) {   // modelos iluminados (motos, pilotos, lanzadores, aros, monedas)
    vec3 n = normalize(vNrm);
    vec3 L = normalize(vec3(0.35, 0.9, 0.25));
    vec3 V = normalize(uCam - vWorld);
    float diff = max(dot(n, L), 0.0);
    float hemi = 0.5 + 0.5 * n.y;
    float spec = pow(max(dot(reflect(-L, n), V), 0.0), 40.0);
    float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    vec3 R = reflect(-V, n);
    vec3 env = mix(vec3(0.02, 0.02, 0.06), vec3(0.35, 0.12, 0.45), clamp(R.y * 0.5 + 0.5, 0.0, 1.0));
    col = vCol * (0.16 + 0.6 * diff + 0.25 * hemi + 0.3 * max(dot(n, V), 0.0)) + vec3(0.9) * spec + uTint * rim * 0.9 + env * 0.4;
    col = mix(col, vCol * 1.8 + 0.2, vUV.x);
  } else if (uMode == 5) {   // pantallas gigantes (transmisión en vivo)
    vec2 uv = vUV;
    vec3 t = texture(uTex, uv).rgb;
    float scan = 0.88 + 0.12 * sin(uv.y * 600.0);
    vec2 d = min(uv, 1.0 - uv);
    float bez = exp(-min(d.x * 1.8, d.y) * 140.0);
    col = t * scan * 1.05;
    if (uv.y > 0.04 && uv.y < 0.16 && uv.x > 0.03 && uv.x < 0.63) {
      vec4 lb = texture(uLabel, vec2((uv.x - 0.03) / 0.6, 1.0 - (uv.y - 0.04) / 0.12));
      col = mix(col, lb.rgb * 1.1, lb.a);
    }
    col += vec3(0.0, 0.7, 1.0) * bez * 0.7;
    fog *= 0.5;
  } else if (uMode == 6) {   // público en las gradas
    vec2 q = vUV * vSize / vec2(0.85, 1.1);   // cada celda = un asiento de 0.85 x 1.1 m
    vec2 id = floor(q); vec2 f = fract(q);
    float h = hash(id);
    float px = length(fwidth(q));
    float lod = smoothstep(0.25, 0.6, px);    // 0 = cerca (con detalle), 1 = lejos (solo bloques de color)
    float ang = atan(vWorld.z, vWorld.x);
    // la ola: una banda que da la vuelta a las tribunas (~9 s); con emoción aparecen más olas
    float wave = max(smoothstep(0.82, 1.0, cos(ang - uTime * 0.7)), smoothstep(0.9, 1.0, cos(ang * 3.0 + uTime * 1.1)) * uExcite);
    vec3 base = vec3(0.02, 0.016, 0.04) + vec3(0.05, 0.03, 0.1) * step(0.9, f.y);
    col = base;
    if (lod < 0.99) {
      float hk0 = hash(id + 13.0);                   // > 0.9: sostiene bandera o cartel
      vec2 pp = f - vec2(0.5, 0.06 + jumpOf(id, wave));
      // cabeza (arriba pelo), cuello, torso con hombros
      vec2 hc = pp - vec2(0.0, 0.7);
      float head = length(hc * vec2(1.0, 0.92)) - 0.12;
      float hair = step(0.02 + (hash(id + 6.0) - 0.5) * 0.06, hc.y);
      float neck = sdSeg(pp, vec2(0.0, 0.52), vec2(0.0, 0.62)) - 0.04;
      float tw = mix(0.1, 0.17, smoothstep(0.1, 0.5, pp.y));
      vec2 bq = vec2(abs(pp.x) - tw, abs(pp.y - 0.33) - 0.2);
      float body = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.05;
      // brazos hombro → codo → mano; arriba con emoción, con la ola o si sostiene algo
      float up = max(max(step(0.62 - 0.55 * uExcite, hash(id + 4.2)), step(0.5, wave)), step(0.9, hk0));
      float sw = sin(uTime * (6.0 + 4.0 * uExcite) + h * 20.0) * 0.08;
      vec2 el = mix(vec2(-0.3, 0.3), vec2(-0.33 + sw * 0.5, 0.72), up), er = mix(vec2(0.3, 0.3), vec2(0.33 - sw * 0.5, 0.72), up);
      vec2 hl = mix(vec2(-0.2, 0.18), vec2(-0.27 + sw, 0.97), up), hr = mix(vec2(0.2, 0.18), vec2(0.27 - sw, 0.97), up);
      float arm = min(min(sdSeg(pp, vec2(-0.19, 0.5), el), sdSeg(pp, el, hl)), min(sdSeg(pp, vec2(0.19, 0.5), er), sdSeg(pp, er, hr))) - 0.04;
      float hand = min(length(pp - hl), length(pp - hr)) - 0.05;
      float dd = min(min(min(head, neck), body), min(arm, hand));
      float sil = (1.0 - smoothstep(-0.015, 0.015, dd)) * step(0.1, h);   // ~10% de asientos vacíos
      vec3 skin = mix(vec3(0.95, 0.75, 0.6), vec3(0.32, 0.2, 0.13), hash(id + 7.0)) * 0.42;
      vec3 hairc = mix(vec3(0.04, 0.03, 0.03), vec3(0.45, 0.3, 0.12), step(0.8, hash(id + 9.0)));
      vec3 shirt = mix(vec3(0.06, 0.05, 0.1), pal(hash(id + 5.0)), 0.2 + 0.35 * hash(id + 8.0));
      vec3 pc = shirt;
      if (min(neck, hand) < min(body, arm)) pc = skin;
      if (head < 0.01) pc = mix(skin, hairc, hair);
      vec3 rimc = mix(vec3(0.0, 0.75, 1.0), vec3(1.0, 0.25, 0.8), hash(id + 2.0));
      float rimA = smoothstep(-0.05, 0.0, dd) * sil;
      col = mix(base, pc + rimc * rimA * 0.6 + vec3(0.25, 0.3, 0.6) * wave * 0.25, sil);
      // banderas y carteles: los sostiene la persona de esta celda o la de abajo/izquierda (sobresalen de su celda)
      if (uFx > 0.5 && lod < 0.5) {   // solo de cerca, donde se distinguen (ahorra trabajo a la tarjeta gráfica)
        for (int k = 0; k < 4; k++) {
          vec2 o2 = vec2(float(k % 2), float(k / 2));
          vec2 hid = id - o2;
          float hk = hash(hid + 13.0);
          if (hk < 0.9 || hash(hid) < 0.1) continue;
          vec2 lp = f + o2;                          // posición del píxel respecto a la celda del que sostiene
          float hh = hash(hid), hj = jumpOf(hid, wave);
          vec3 fc = pal(hash(hid + 21.0));
          if (hk > 0.955) {                          // bandera en un mástil, ondeando
            float sway = sin(uTime * (2.0 + uExcite * 3.0) + hh * 30.0) * 0.12;
            vec2 pt = vec2(0.77 + sway, 1.65 + hj);
            if (sdSeg(lp, vec2(0.77, 0.45 + hj), pt) < 0.018) col = vec3(0.55, 0.55, 0.6);
            vec2 cl = lp - pt;
            float ph = cl.x * 9.0 - uTime * (7.0 + 5.0 * uExcite) + hh * 20.0;
            float wv = uFx > 1.5 ? sin(ph) * 0.09 * (cl.x / 0.75) : 0.0;
            float cy = cl.y - wv;
            if (cl.x > 0.0 && cl.x < 0.75 && cy > -0.42 && cy < 0.0) {
              float shade = uFx > 1.5 ? 0.75 + 0.3 * cos(ph) : 0.9;
              float stripe = step(0.5, fract(-cy * 4.8)) * step(0.5, hash(hid + 41.0));
              col = mix(fc, pal(hash(hid + 31.0)), stripe) * shade * 0.85;
            }
          } else if (o2.x < 0.5) {                   // cartel sobre la cabeza, con "letras"
            float bob = sin(uTime * (3.0 + 4.0 * uExcite) + hh * 25.0) * 0.05;
            vec2 sc = lp - vec2(0.5, 1.22 + hj + bob);
            vec2 sb = abs(sc) - vec2(0.42, 0.24);
            float sd = max(sb.x, sb.y);
            if (sd < 0.0) {
              vec2 tg = (sc + vec2(0.42, 0.24)) / vec2(0.84, 0.48);
              float row = floor(tg.y * 3.0), fy = fract(tg.y * 3.0);
              float letter = step(0.25, fy) * step(fy, 0.8) * step(0.35, hash(vec2(floor(tg.x * 7.0), row) + hid)) * step(0.08, tg.x) * step(tg.x, 0.92);
              col = mix(fc * 0.9 + 0.08, vec3(0.03, 0.02, 0.05), letter) + fc * 0.4 * smoothstep(-0.04, 0.0, sd);
            }
          }
        }
      }
    }
    // de lejos: textura de multitud por bloques, filas iluminadas y ola
    vec2 cb = floor(q / vec2(3.0, 2.0));
    float hb = hash(cb + 3.3);
    vec3 tint = mix(vec3(0.0, 0.5, 0.8), vec3(0.8, 0.15, 0.6), hash(cb + 1.1));
    float shim = 0.5 + 0.5 * sin(uTime * (2.0 + hb * 5.0) + hb * 30.0);
    vec3 avg = vec3(0.07, 0.055, 0.13) + tint * (0.12 + 0.2 * shim) * hb + vec3(0.45, 0.4, 0.8) * wave * 0.3
             + vec3(0.5, 0.6, 0.8) * step(0.93 - 0.08 * uExcite, hash(cb + floor(uTime * 6.0) * 0.37)) * 0.35;
    col = mix(col, avg, lod);
    col += vec3(0.0, 0.55, 1.0) * gridLine(q.y / 8.0, 1.0) * 0.16;
    // luces del público (barras de luz y celulares), visibles a cualquier distancia
    vec2 q2 = q / 3.0; vec2 id2 = floor(q2);
    vec2 f2 = fract(q2) - 0.5 + (vec2(hash(id2 + 2.0), hash(id2 + 5.0)) - 0.5) * 0.6;
    float h2 = hash(id2 + 11.0);
    float rad = max(0.07, length(fwidth(q2)) * 0.8);
    float dotv = 1.0 - smoothstep(rad * 0.5, rad, length(f2));
    float on = step(0.45 - 0.3 * uExcite, h2) * (0.55 + 0.45 * sin(uTime * (1.5 + h2 * 6.0) + h2 * 40.0));
    float flash = step(0.982 - uExcite * 0.035, hash(id2 + floor(uTime * 8.0) * 0.13));   // flashes de cámaras
    vec3 lc = h2 > 0.85 ? vec3(1.0) : mix(vec3(0.0, 1.0, 0.85), vec3(1.0, 0.3, 0.9), hash(id2 + 9.0));
    float energy = min(1.0, 0.012 / (rad * rad));
    col += (lc * on * 1.1 + vec3(1.6) * flash) * dotv * energy;
    if (uFx > 1.5 && flash > 0.5) {   // destello en cruz del flash
      vec2 a2 = abs(f2) / max(rad, 0.02);
      col += vec3(1.4, 1.4, 1.6) * (exp(-a2.x * 3.0) * exp(-a2.y * 0.35) + exp(-a2.y * 3.0) * exp(-a2.x * 0.35)) * 0.5 * energy;
    }
    fog *= 0.6;
  } else if (uMode == 7) {   // ciudad
    vec3 n = normalize(vNrm);
    if (n.y > 0.5) {
      vec2 d = min(vUV, 1.0 - vUV) * vSize;
      col = vec3(0.01, 0.01, 0.02) + vCol * exp(-min(d.x, d.y) * 1.5) * 1.0;
    } else {
      vec2 q = vUV * vSize / vec2(3.0, 4.0);
      vec2 id = floor(q); vec2 f = fract(q);
      float win = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.8);
      float lit = step(0.6, hash(id + vCol.xy * 31.0 + vWorld.xz * 0.01));
      col = vec3(0.01, 0.012, 0.025) + win * lit * mix(vec3(1.0, 0.72, 0.4), vec3(0.4, 0.8, 1.0), hash(id + 3.1)) * 0.6;
      col += vCol * exp(-(1.0 - vUV.y) * vSize.y * 0.6) * 1.0;
    }
  } else if (uMode == 8) {   // haces de luz (tenues)
    float x = (vUV.y - 0.5) * 2.0;
    float g = exp(-x * x * 3.0) * pow(1.0 - vUV.x, 1.4);
    o = vec4(vCol * g * 0.1 * uDim, 1.0);
    return;
  } else if (uMode == 16) {  // haces de los reflectores móviles y faros de la torre (aditivo)
    float x = (vUV.y - 0.5) * 2.0;
    float g = exp(-x * x * 4.0) * (0.25 + 0.75 * pow(1.0 - vUV.x, 0.7));
    o = vec4(vCol * g * 0.16 * (1.0 - fog * 0.7) * uDim, 1.0);
    return;
  } else if (uMode == 17) {  // motas de luz flotantes (aditivo)
    vec2 c = vUV - 0.5;
    float g = exp(-dot(c, c) * 28.0);
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + vSize.y * 3.0) + vSize.y * 40.0);
    float fade = 1.0 - smoothstep(uMoteBox * 0.3, uMoteBox * 0.5, length(vWorld.xz - uCam.xz));
    o = vec4(vCol * g * tw * fade * (1.0 - fog) * uDim * 0.9, 1.0);
    return;
  } else if (uMode == 9) {   // torre central
    vec2 d = min(vUV, 1.0 - vUV) * vSize;
    float edge = exp(-min(d.x, d.y) * 3.0);
    float ta = atan(vWorld.z, vWorld.x);
    float band = smoothstep(0.92, 1.0, fract(vWorld.y * 0.05 - uTime * 0.3));            // bandas que suben
    float band2 = smoothstep(0.95, 1.0, fract(-vWorld.y * 0.035 - uTime * 0.45));        // bandas que bajan
    float spiral = smoothstep(0.88, 1.0, fract(ta * 0.9549 + vWorld.y * 0.04 - uTime * 0.25));   // 6 espirales que giran
    float rib = gridLine(ta * 3.8197, 1.0);
    float pulse = 0.8 + 0.25 * sin(uTime * 2.4) + 0.7 * uExcite;                         // late más fuerte con la emoción
    vec3 c2 = vec3(1.0, 0.3, 0.8);
    col = vec3(0.03, 0.035, 0.07) + vCol * band * 1.25 * pulse + c2 * band2 * 0.8 + mix(vCol, c2, 0.5) * spiral * 0.5 * pulse
        + vCol * edge * 1.3 + vCol * rib * 0.3;
    float cell = hash(floor(vec2(ta * 15.0, vWorld.y * 0.5)));                           // paneles que destellan
    col += vCol * step(0.97, fract(cell * 13.0 + uTime * 0.5)) * 0.45;
  } else if (uMode == 10) {  // estela: cinta firme, nítida, con borde superior brillante
    float v = vUV.y, f = vSize.x;
    vec3 c = vCol;
    float top = smoothstep(0.88, 0.985, v);
    float bot = 1.0 - smoothstep(0.0, 0.07, v);
    float lines = 0.86 + 0.14 * step(0.5, fract(v * 5.0));
    col = (c * 0.5 + c * 0.25 * v) * lines;
    col = mix(col, mix(c, vec3(1.0), 0.55) * 1.3, top);
    col = mix(col, c * 1.05, bot * 0.6);
    float a = (0.55 + 0.45 * top + 0.25 * bot) * f;
    o = vec4(mix(col, FOGC, fog * 0.7) * uDim, clamp(a, 0.0, 1.0));
    return;
  } else if (uMode == 13) {  // rampas de cristal transparente con flechas de subida/bajada
    vec2 d = min(vUV, 1.0 - vUV) * vSize;
    float side = exp(-d.y * 2.5);
    float lat = abs(vUV.y - 0.5) * vSize.y;                       // distancia al eje de la rampa (m)
    float along = vUV.x * vSize.x;                                 // metros recorridos (hacia arriba)
    float aw = min(vSize.y * 0.32, 6.0);                           // medio ancho de cada flecha
    float k = fract((along - lat * 0.9) / 9.0 - uTime * 0.35);     // flecha en forma de «^» apuntando hacia arriba
    float arrow = smoothstep(0.0, 0.04, k) * (1.0 - smoothstep(0.16, 0.2, k)) * (1.0 - smoothstep(aw - 0.4, aw, lat));
    float glow = exp(-abs(k - 0.1) * 30.0) * step(lat, aw) * 0.3;
    vec3 V = normalize(uCam - vWorld);
    float fres = pow(1.0 - abs(V.y), 3.0);
    col = vec3(0.02, 0.04, 0.07) + vec3(0.08, 0.12, 0.2) * fres + vCol * (side * 1.3 + arrow * 1.1 + glow);
    alpha = clamp(0.16 + 0.45 * fres + side * 0.7 + arrow * 0.75, 0.0, 0.92);
  } else if (uMode == 14) {  // sombra suave
    vec2 q = vUV * 2.0 - 1.0;
    o = vec4(0.0, 0.0, 0.0, (1.0 - smoothstep(0.25, 1.0, length(q))) * 0.62 * uAlpha);
    return;
  } else if (uMode == 15) {  // agujero negro (premultiplicado)
    vec2 q = vUV * 2.0 - 1.0;
    float r = length(q);
    float a = atan(q.y, q.x);
    float core = 1.0 - smoothstep(0.36, 0.40, r);
    float ring = exp(-pow((r - 0.45) / 0.045, 2.0));
    float sw = 0.5 + 0.5 * sin(a * 3.0 - uTime * 4.0 + r * 18.0);
    float acc = smoothstep(0.38, 0.5, r) * (1.0 - smoothstep(0.52, 1.0, r)) * (0.35 + 0.65 * sw);
    vec3 c = vec3(0.75, 0.9, 1.0) * ring * 1.6 + mix(vec3(0.45, 0.15, 1.0), vec3(0.2, 0.7, 1.0), sw) * acc * 0.8;
    c += vec3(0.35, 0.25, 0.9) * exp(-max(r - 0.4, 0.0) * 7.0) * 0.25 * (1.0 - smoothstep(0.9, 1.0, r));
    o = vec4(c * (1.0 - core) * uDim, core);
    return;
  } else {                   // resplandor sobre el piso (aditivo)
    float x = (vUV.y - 0.5) * 2.0;
    float g = exp(-x * x * 5.0);
    o = vec4(vCol * g * 0.5 * (1.0 - fog) * uDim, 1.0);
    return;
  }
  o = vec4(mix(col, FOGC, fog) * uDim, alpha);
}`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function program(vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}
const prog = program(VS, FS);
const U = {};
for (const n of ['uVP', 'uModel', 'uMirror', 'uMode', 'uCam', 'uFog', 'uTime', 'uTint', 'uDim', 'uAlpha', 'uClip', 'uExcite', 'uTex', 'uLabel', 'uHoleN', 'uHA', 'uHB', 'uFx', 'uSpot', 'uSpotC', 'uSpotN', 'uKillT', 'uMoteBox'])
  U[n] = gl.getUniformLocation(prog, n);
const IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mirrorMat = P => [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * P, 0, 1];

// ---------- Post-proceso ----------
const VSP = `#version 300 es
out vec2 vUv;
void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FS_BRIGHT = `#version 300 es
precision highp float; uniform sampler2D uTex; in vec2 vUv; out vec4 o;
void main(){
  vec2 tx = 1.0 / vec2(textureSize(uTex, 0));
  vec3 c = (texture(uTex, vUv + tx * vec2(-1.0, -1.0)).rgb + texture(uTex, vUv + tx * vec2(1.0, -1.0)).rgb +
            texture(uTex, vUv + tx * vec2(-1.0, 1.0)).rgb + texture(uTex, vUv + tx * vec2(1.0, 1.0)).rgb) * 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(c * smoothstep(0.6, 1.15, l), 1.0);
}`;
const FS_BLUR = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uDir; in vec2 vUv; out vec4 o;
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.227;
  c += (texture(uTex, vUv + uDir * 1.385).rgb + texture(uTex, vUv - uDir * 1.385).rgb) * 0.316;
  c += (texture(uTex, vUv + uDir * 3.231).rgb + texture(uTex, vUv - uDir * 3.231).rgb) * 0.07;
  o = vec4(c, 1.0);
}`;
const FS_COMP = `#version 300 es
precision highp float; uniform sampler2D uScene; uniform sampler2D uB1; uniform sampler2D uB2;
uniform float uHit; uniform float uBoost; uniform vec4 uBH; uniform float uAsp; in vec2 vUv; out vec4 o;
void main(){
  vec2 uv = vUv;
  if (uBH.w > 0.0) {   // distorsión gravitacional alrededor del agujero negro
    vec2 d = (vUv - uBH.xy) * vec2(uAsp, 1.0);
    float L = length(d), Rr = uBH.z;
    if (L < Rr * 5.0) {
      float k = min(0.85, Rr * Rr * 0.45 / (L * L + Rr * Rr * 0.3)) * uBH.w * smoothstep(Rr * 5.0, Rr * 1.3, L);
      uv = vUv - (vUv - uBH.xy) * k;
    }
  }
  vec2 q = vUv - 0.5;
  vec3 c = texture(uScene, uv).rgb;
  if (uBoost > 0.01) {
    vec3 acc = c;
    for (int i = 1; i < 5; i++) acc += texture(uScene, uv - q * float(i) * 0.012 * uBoost).rgb;
    c = mix(c, acc / 5.0, smoothstep(0.05, 0.4, length(q)));
  }
  c += texture(uB1, uv).rgb * 0.7 + texture(uB2, uv).rgb * 0.8;
  c = vec3(1.0) - exp(-c * 1.5);
  c *= 1.0 - dot(q, q) * 0.8;
  c = mix(c, vec3(1.0, 0.15, 0.25), uHit * smoothstep(0.2, 0.75, length(q)));
  o = vec4(c, 1.0);
}`;
const pBright = program(VSP, FS_BRIGHT), pBlur = program(VSP, FS_BLUR), pComp = program(VSP, FS_COMP);
const emptyVAO = gl.createVertexArray();

function makeTex(w, h) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}
function makeRB(fmt, w, h, ms) {
  const r = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, r);
  if (ms) gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, fmt, w, h);
  else gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h);
  return r;
}
function makeFB(tex, depth, attach) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  if (depth) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, attach || gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  return f;
}
let samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
let T = null;
function setupTargets() {
  if (T) for (const k in T) {
    const v = T[k];
    if (v instanceof WebGLTexture) gl.deleteTexture(v);
    else if (v instanceof WebGLFramebuffer) gl.deleteFramebuffer(v);
    else if (v instanceof WebGLRenderbuffer) gl.deleteRenderbuffer(v);
  }
  const w = cv.width, h = cv.height;
  T = { w, h };
  T.texScene = makeTex(w, h);
  if (samples > 0) {
    T.rbC = makeRB(gl.RGBA8, w, h, samples);
    T.rbD = makeRB(gl.DEPTH24_STENCIL8, w, h, samples);
    T.fbMS = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbMS);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, T.rbC);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, T.rbD);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { samples = 0; setupTargets(); return; }
    T.fbScene = makeFB(T.texScene, null);
  } else {
    T.rbD = makeRB(gl.DEPTH24_STENCIL8, w, h, 0);
    T.fbScene = makeFB(T.texScene, T.rbD, gl.DEPTH_STENCIL_ATTACHMENT);
  }
  T.bw = Math.max(1, w >> 2); T.bh = Math.max(1, h >> 2);
  T.texA = makeTex(T.bw, T.bh); T.fbA = makeFB(T.texA);
  T.texB = makeTex(T.bw, T.bh); T.fbB = makeFB(T.texB);
  T.cw = Math.max(1, w >> 3); T.ch = Math.max(1, h >> 3);
  T.texC = makeTex(T.cw, T.ch); T.fbC = makeFB(T.texC);
  T.texD = makeTex(T.cw, T.ch); T.fbD = makeFB(T.texD);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}
const CAST_W = 512, CAST_H = 288;
const texCast = makeTex(CAST_W, CAST_H);
const fbCast = makeFB(texCast, makeRB(gl.DEPTH_COMPONENT24, CAST_W, CAST_H, 0));
const texDummy = makeTex(1, 1);
const texLabel = makeTex(512, 64);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
const lblCv = document.createElement('canvas'); lblCv.width = 512; lblCv.height = 64;
const lctx = lblCv.getContext('2d');
function setLabel(text, css) {
  lctx.clearRect(0, 0, 512, 64);
  lctx.fillStyle = 'rgba(6,6,18,0.82)';
  lctx.fillRect(0, 6, 512, 52);
  lctx.fillStyle = css || '#00f0ff'; lctx.fillRect(0, 6, 8, 52);
  lctx.fillStyle = '#ff2b45'; lctx.beginPath(); lctx.arc(30, 32, 8, 0, Math.PI * 2); lctx.fill();
  lctx.fillStyle = '#fff'; lctx.font = '800 16px system-ui, sans-serif'; lctx.textBaseline = 'middle';
  lctx.fillText('EN VIVO', 46, 32);
  lctx.font = '800 25px system-ui, sans-serif'; lctx.fillStyle = css || '#fff';
  lctx.fillText(text, 132, 33, 370);
  gl.bindTexture(gl.TEXTURE_2D, texLabel);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lblCv);
}

// ---------- Geometría ----------
const FLOATS = 13;
function makeVAO() {
  const vao = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  [['aPos', 3, 0], ['aCol', 3, 12], ['aUV', 2, 24], ['aSize', 2, 32], ['aNrm', 3, 40]].forEach(([name, size, off]) => {
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, FLOATS * 4, off);
  });
  gl.bindVertexArray(null);
  return { vao, buf, count: 0 };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

class Geo {
  constructor(n = 60000) { this.a = new Float32Array(n); this.n = 0; this.lo = false; }   // lo = versión con menos polígonos (para lejos)
  reset() { this.n = 0; }
  v(x, y, z, c, u, w, sw, sh, nx, ny, nz) {
    if (this.n + FLOATS > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const a = this.a; let n = this.n;
    a[n++] = x; a[n++] = y; a[n++] = z; a[n++] = c[0]; a[n++] = c[1]; a[n++] = c[2];
    a[n++] = u; a[n++] = w; a[n++] = sw; a[n++] = sh; a[n++] = nx; a[n++] = ny; a[n++] = nz;
    this.n = n;
  }
  vn(p, n, col, em) { this.v(p[0], p[1], p[2], col, em, 0, 0, 0, n[0], n[1], n[2]); }
  quad(p0, p1, p2, p3, c, sw, sh, nn) { this.quadC(p0, p1, p2, p3, c, c, c, c, sw, sh, nn); }
  quadC(p0, p1, p2, p3, c0, c1, c2, c3, sw, sh, nn) {
    const n = nn || [0, 1, 0];
    const V = (p, c, u, w) => this.v(p[0], p[1], p[2], c, u, w, sw, sh, n[0], n[1], n[2]);
    V(p0, c0, 0, 0); V(p1, c1, 1, 0); V(p2, c2, 1, 1); V(p0, c0, 0, 0); V(p2, c2, 1, 1); V(p3, c3, 0, 1);
  }
  box(x0, y0, z0, x1, y1, z1, c) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], c, dx, dz, [0, 1, 0]);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, dx, dy, [0, 0, 1]);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, dx, dy, [0, 0, -1]);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, dz, dy, [-1, 0, 0]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, dz, dy, [1, 0, 0]);
  }
  vquad(ax, az, bx, bz, ya0, ya1, yb0, yb1, c, sw, sh) {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    this.quad([ax, ya0, az], [bx, yb0, bz], [bx, yb1, bz], [ax, ya1, az], c, sw === undefined ? l : sw,
      sh === undefined ? Math.max(ya1 - ya0, yb1 - yb0) : sh, [-dz / l, 0, dx / l]);
  }
  slab(ax, az, bx, bz, th, y0, y1, c) {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * th / 2, nz = dx / l * th / 2, h = y1 - y0;
    const A1 = [ax + nx, az + nz], A2 = [ax - nx, az - nz], B1 = [bx + nx, bz + nz], B2 = [bx - nx, bz - nz];
    this.quad([A1[0], y0, A1[1]], [B1[0], y0, B1[1]], [B1[0], y1, B1[1]], [A1[0], y1, A1[1]], c, l, h, [nx, 0, nz]);
    this.quad([B2[0], y0, B2[1]], [A2[0], y0, A2[1]], [A2[0], y1, A2[1]], [B2[0], y1, B2[1]], c, l, h, [-nx, 0, -nz]);
    this.quad([A2[0], y0, A2[1]], [A1[0], y0, A1[1]], [A1[0], y1, A1[1]], [A2[0], y1, A2[1]], c, th, h, [-dx, 0, -dz]);
    this.quad([B1[0], y0, B1[1]], [B2[0], y0, B2[1]], [B2[0], y1, B2[1]], [B1[0], y1, B1[1]], c, th, h, [dx, 0, dz]);
    this.quad([A2[0], y1, A2[1]], [B2[0], y1, B2[1]], [B1[0], y1, B1[1]], [A1[0], y1, A1[1]], c, l, th, [0, 1, 0]);
  }
  tri(a, b, c, n, col, em) { for (const p of [a, b, c]) this.v(p[0], p[1], p[2], col, em, 0, 0, 0, n[0], n[1], n[2]); }
  face(pts, col, em, center) {
    let n = norm(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0])));
    if (center) {
      const m = [0, 0, 0]; for (const p of pts) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; }
      const k = 1 / pts.length;
      if (dot3(n, sub([m[0] * k, m[1] * k, m[2] * k], center)) < 0) n = [-n[0], -n[1], -n[2]];
    }
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], n, col, em);
  }
  hexa(P, col, em = 0) {
    const c = [0, 0, 0]; for (const p of P) { c[0] += p[0] / 8; c[1] += p[1] / 8; c[2] += p[2] / 8; }
    const [b0, b1, b2, b3, t0, t1, t2, t3] = P;
    for (const f of [[b0, b1, b2, b3], [t0, t1, t2, t3], [b0, b1, t1, t0], [b1, b2, t2, t1], [b2, b3, t3, t2], [b3, b0, t0, t3]]) this.face(f, col, em, c);
  }
  mbox(x0, y0, z0, x1, y1, z1, col, em = 0) {
    this.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], col, em);
  }
  taper(x0, x1, yb0, yt0, yb1, yt1, w0, w1, col, em = 0) {
    this.hexa([[x0, yb0, -w0], [x1, yb1, -w1], [x1, yb1, w1], [x0, yb0, w0], [x0, yt0, -w0], [x1, yt1, -w1], [x1, yt1, w1], [x0, yt0, w0]], col, em);
  }
  beam(p0, p1, w, col, em = 0) {
    const d = norm(sub(p1, p0));
    const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = norm(cross(d, ref)), u = norm(cross(s, d)), h = w / 2;
    const P = (p, a, b) => [p[0] + (s[0] * a + u[0] * b) * h, p[1] + (s[1] * a + u[1] * b) * h, p[2] + (s[2] * a + u[2] * b) * h];
    this.hexa([P(p0, -1, -1), P(p0, 1, -1), P(p1, 1, -1), P(p1, -1, -1), P(p0, -1, 1), P(p0, 1, 1), P(p1, 1, 1), P(p1, -1, 1)], col, em);
  }
  tube(p0, p1, r0, r1, seg, col, em = 0) {
    if (this.lo) seg = Math.max(4, seg >> 1);
    const d = norm(sub(p1, p0));
    const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = norm(cross(d, ref)), u = cross(s, d);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const N = a => [s[0] * Math.cos(a) + u[0] * Math.sin(a), s[1] * Math.cos(a) + u[1] * Math.sin(a), s[2] * Math.cos(a) + u[2] * Math.sin(a)];
      const n0 = N(a0), n1 = N(a1);
      const P = (p, n, r) => [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r];
      const A = P(p0, n0, r0), B = P(p1, n0, r1), C = P(p1, n1, r1), D = P(p0, n1, r0);
      this.vn(A, n0, col, em); this.vn(B, n0, col, em); this.vn(C, n1, col, em);
      this.vn(A, n0, col, em); this.vn(C, n1, col, em); this.vn(D, n1, col, em);
    }
  }
  ellip(c, rx, ry, rz, col, em = 0, lat = 8, lon = 14) {
    if (this.lo) { lat = Math.max(4, lat >> 1); lon = Math.max(6, lon >> 1); }
    const P = (i, j) => {
      const th = i / lat * Math.PI, ph = j / lon * Math.PI * 2;
      const n = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
      return { p: [c[0] + n[0] * rx, c[1] + n[1] * ry, c[2] + n[2] * rz], n: norm([n[0] / rx, n[1] / ry, n[2] / rz]) };
    };
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
      const a = P(i, j), b = P(i + 1, j), d = P(i + 1, j + 1), e = P(i, j + 1);
      this.vn(a.p, a.n, col, em); this.vn(b.p, b.n, col, em); this.vn(d.p, d.n, col, em);
      this.vn(a.p, a.n, col, em); this.vn(d.p, d.n, col, em); this.vn(e.p, e.n, col, em);
    }
  }
  ball(c, r, col, em = 0) { this.ellip(c, r, r, r, col, em, 7, 12); }
  cyl(cx, cy, z0, z1, r, seg, col, em = 0) {
    if (this.lo) seg = Math.max(6, seg >> 1);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const p = a => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      const n0 = [Math.cos(a0), Math.sin(a0), 0], n1 = [Math.cos(a1), Math.sin(a1), 0];
      this.vn([x0, y0, z0], n0, col, em); this.vn([x1, y1, z0], n1, col, em); this.vn([x1, y1, z1], n1, col, em);
      this.vn([x0, y0, z0], n0, col, em); this.vn([x1, y1, z1], n1, col, em); this.vn([x0, y0, z1], n0, col, em);
      this.tri([cx, cy, z0], [x1, y1, z0], [x0, y0, z0], [0, 0, -1], col, em);
      this.tri([cx, cy, z1], [x0, y0, z1], [x1, y1, z1], [0, 0, 1], col, em);
    }
  }
  vcyl(cx, cz, y0, y1, r, seg, col, em = 0, cap = true) {   // cilindro vertical
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const A = [cx + c0 * r, y0, cz + s0 * r], B = [cx + c1 * r, y0, cz + s1 * r], C = [cx + c1 * r, y1, cz + s1 * r], D = [cx + c0 * r, y1, cz + s0 * r];
      this.vn(A, [c0, 0, s0], col, em); this.vn(B, [c1, 0, s1], col, em); this.vn(C, [c1, 0, s1], col, em);
      this.vn(A, [c0, 0, s0], col, em); this.vn(C, [c1, 0, s1], col, em); this.vn(D, [c0, 0, s0], col, em);
      if (cap) this.tri([cx, y1, cz], C, D, [0, 1, 0], col, em);
    }
  }
  torusX(Rm, rt, su, sv, colFn) {   // anillo en el plano YZ (su eje mira hacia +X)
    for (let i = 0; i < su; i++) for (let j = 0; j < sv; j++) {
      const P = (ii, jj) => {
        const u = ii / su * Math.PI * 2, v = jj / sv * Math.PI * 2;
        const e = [0, Math.cos(u), Math.sin(u)];
        const n = [Math.sin(v), e[1] * Math.cos(v), e[2] * Math.cos(v)];
        return { p: [n[0] * rt, e[1] * Rm + n[1] * rt, e[2] * Rm + n[2] * rt], n };
      };
      const [col, em] = colFn(i);
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
      this.vn(a.p, a.n, col, em); this.vn(b.p, b.n, col, em); this.vn(c.p, c.n, col, em);
      this.vn(a.p, a.n, col, em); this.vn(c.p, c.n, col, em); this.vn(d.p, d.n, col, em);
    }
  }
  ring(cx, cy, z, r0, r1, seg, col, em, nz) {
    if (this.lo) seg = Math.max(6, seg >> 1);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const P = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
      this.tri(P(a0, r0), P(a1, r0), P(a1, r1), [0, 0, nz], col, em);
      this.tri(P(a0, r0), P(a1, r1), P(a0, r1), [0, 0, nz], col, em);
    }
  }
  shift(dx, dy, dz) { for (let i = 0; i < this.n; i += FLOATS) { this.a[i] += dx; this.a[i + 1] += dy; this.a[i + 2] += dz; } }
  get count() { return this.n / FLOATS; }
}
function upload(v, g, usage = gl.DYNAMIC_DRAW) {
  gl.bindBuffer(gl.ARRAY_BUFFER, v.buf);
  gl.bufferData(gl.ARRAY_BUFFER, g.a.subarray(0, g.n), usage);
  v.count = g.count;
}
function staticVAO(g) { const v = makeVAO(); upload(v, g, gl.STATIC_DRAW); return v; }


// ======================= Partículas =======================
function spark(x, y, z, vx, vy, vz, col) {
  particles.push({ kind: 'spark', x, y, z, vx, vy, vz, life: 1, decay: rand(0.8, 1.8), col });
}
function updateParticles(dt) {
  const born = [];
  for (const p of particles) {
    p.vy -= (p.g || G) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.kind === 'rocket') {
      if (Math.random() < 0.8) born.push({ kind: 'spark', x: p.x, y: p.y, z: p.z, vx: rand(-1, 1), vy: rand(-3, 0), vz: rand(-1, 1), life: 0.6, decay: 1.5, col: [1, 0.8, 0.5], g: 4 });
      if (p.vy < 4) { burst(p); p.life = 0; }
      continue;
    }
    if (p.vy < 0 && !p.g && (p.y < 0.05 || (p.y < H + 0.5 && p.y > H - 0.6))) {
      const f = support(p.x, p.z, p.y + 0.5);
      if (p.y < f) { p.y = f; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
    }
    p.life -= p.decay * dt;
  }
  for (const b of born) particles.push(b);
  particles = particles.filter(p => p.life > 0);
  if (particles.length > 1800) particles.splice(0, particles.length - 1800);
}

// ======================= Dibujo dinámico =======================
const rv = (g, p, c, v, f) => g.v(p[0], p[1], p[2], c, 0, v, f, 0, 0, 1, 0);
function drawRibbon(P0, head, c, dim, hgt, gw) {
  if (!P0.length) return;
  const P = head ? P0.concat([head]) : P0;
  const n = P.length;
  if (n < 2) return;
  const s = new Float32Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  if (s[n - 1] < 0.01) return;
  const N = new Array(n), TOP = new Array(n), BOT = new Array(n), F = new Array(n), GC = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    N[i] = [-dz / l, dx / l];
    const fr = Math.min(1, s[i] / FADE_LEN);
    F[i] = fr * dim;
    const h = Math.max(0.04, hgt * Math.pow(fr, 0.5));
    const ro = P[i][3] || 0;
    BOT[i] = [P[i][0], P[i][2], P[i][1]];
    TOP[i] = [P[i][0] + N[i][0] * Math.sin(ro) * h, P[i][2] + Math.cos(ro) * h, P[i][1] + N[i][1] * Math.sin(ro) * h];
    GC[i] = [c[0] * F[i] * 0.35, c[1] * F[i] * 0.35, c[2] * F[i] * 0.35];
  }
  for (let i = 0; i < n - 1; i++) {
    if (s[i + 1] - s[i] < 1e-5) continue;
    rv(gTrail, BOT[i], c, 0, F[i]); rv(gTrail, BOT[i + 1], c, 0, F[i + 1]); rv(gTrail, TOP[i + 1], c, 1, F[i + 1]);
    rv(gTrail, BOT[i], c, 0, F[i]); rv(gTrail, TOP[i + 1], c, 1, F[i + 1]); rv(gTrail, TOP[i], c, 1, F[i]);
    const a = P[i], e = P[i + 1], na = N[i], ne = N[i + 1];
    gGlow.quadC([a[0] - na[0] * gw, a[2] + 0.02, a[1] - na[1] * gw], [e[0] - ne[0] * gw, e[2] + 0.02, e[1] - ne[1] * gw],
      [e[0] + ne[0] * gw, e[2] + 0.02, e[1] + ne[1] * gw], [a[0] + na[0] * gw, a[2] + 0.02, a[1] + na[1] * gw], GC[i], GC[i + 1], GC[i + 1], GC[i], 1, 1);
  }
}
function floorQuad(g, cx, y, cz, fx, fz, len0, len1, w0, w1, col) {
  const rx = -fz, rz = fx;
  const A = [cx + fx * len0, cz + fz * len0], B = [cx + fx * len1, cz + fz * len1];
  g.quad([A[0] - rx * w0, y, A[1] - rz * w0], [B[0] - rx * w1, y, B[1] - rz * w1], [B[0] + rx * w1, y, B[1] + rz * w1], [A[0] + rx * w0, y, A[1] + rz * w0], col, 1, 1);
}
function buildRamps() {
  gRamp.reset(); gRampB.reset();
  const dark = [0.04, 0.05, 0.1];
  for (const r of RAMPS) {
    if (r.broken > 0) continue;
    const frac = r.build, L = r.L * frac;
    const pulse = r.build < 1 ? 0.6 + 0.4 * Math.sin(time * 20) : 1;
    const base = r.kind === 'main' ? [0.1, 0.9, 0.65] : r.kind === 'kick' ? [1, 0.5, 0.12] : [0.3, 0.65, 1.0];
    const col = base.map(v => v * pulse);
    const hE = r.h0 + (r.h1 - r.h0) * frac;
    const A = rampPt(r, 0, -r.W / 2), B = rampPt(r, L, -r.W / 2), C = rampPt(r, L, r.W / 2), D = rampPt(r, 0, r.W / 2);
    {   // superficie de cristal: u = metros recorridos (continuo entre tramos de la espiral) para que las flechas no se corten
      const s0 = r.ov || 0, s1 = Math.max(s0, L - (r.ov || 0)), g = r.g0 || 0;
      const P0 = rampPt(r, s0, -r.W / 2), P1 = rampPt(r, s1, -r.W / 2), P2 = rampPt(r, s1, r.W / 2), P3 = rampPt(r, s0, r.W / 2);
      const y0 = rampH(r, s0) + 0.03, y1 = Math.min(rampH(r, s1), hE) + 0.03;
      const V = (p, y, u, w) => gRamp.v(p[0], y, p[1], col, u, w, 1, r.W, 0, 1, 0);
      V(P0, y0, g, 0); V(P1, y1, g + s1 - s0, 0); V(P2, y1, g + s1 - s0, 1);
      V(P0, y0, g, 0); V(P2, y1, g + s1 - s0, 1); V(P3, y0, g, 1);
    }
    const lip = col.map(v => v * 0.55);
    if (r.kind === 'kick') {
      for (const [P, Q] of [[A, B], [D, C]]) gRampB.vquad(P[0], P[1], Q[0], Q[1], H, r.h0 + 0.02, H, hE + 0.02, [0.12, 0.08, 0.25], L, r.h1 - H);
      gRampB.vquad(B[0], B[1], C[0], C[1], H, hE, H, hE, col.map(v => v * 0.5), r.W, hE - H);
      continue;
    }
    // canto luminoso fino al ras (sin barrera): se puede salir por los costados; el resto es cristal transparente
    for (const [P, Q] of [[A, B], [D, C]]) gRampB.vquad(P[0], P[1], Q[0], Q[1], r.h0 - 0.12, r.h0 + 0.05, hE - 0.12, hE + 0.05, lip, L, 0.17);
  }
  upload(vRamp, gRamp); upload(vRampB, gRampB);
}
function buildDynamic(cam) {
  gDyn.reset(); gGlow.reset(); gTrail.reset(); gShadow.reset();
  for (const b of bikes) drawRibbon(b.trail, emitting(b) ? rear(b) : null, b.col, 1, TRAIL_H, 0.25);
  for (const g of ghosts) drawRibbon(g.P, null, g.col, 0.6, g.h, 0.25);
  for (const d of rings) drawRibbon(d.trail, ringHead(d), RING_COL, 1, TRAIL_H, 0.25);   // estela del aro: igual que la de una moto
  const st = state === 'paused' ? prevState : state;
  const showBikes = st === 'menu' ? [] : bikes;
  for (const b of showBikes) {
    if (onFoot(b)) {
      const w = b.foot, sh = support(w.x, w.z, w.y);
      floorQuad(gShadow, w.x, sh + 0.03, w.z, 1, 0, -0.6, 0.6, 0.6, 0.6, WHITE);
      continue;
    }
    if (!b.alive) continue;
    const fx = Math.cos(visA(b)), fz = Math.sin(visA(b));
    const sh = support(b.x, b.z, b.y), y = sh + 0.03;
    const k = clamp(1 - (b.y - sh) / 12, 0.2, 1);
    floorQuad(gShadow, b.x, y, b.z, fx, fz, -1.5, 1.5, 0.9 * (2 - k), 0.9 * (2 - k), WHITE);
    floorQuad(gGlow, b.x, y + 0.01, b.z, fx, fz, -2.2, 2.2, 1.4, 1.4, b.col.map(v => v * 0.5 * k));
    if (!b.air) floorQuad(gGlow, b.x, y + 0.015, b.z, fx, fz, 1.5, 18, 0.8, 5, [0.2, 0.22, 0.28]);
    if (b.brake && !b.air) floorQuad(gGlow, b.x, y + 0.02, b.z, fx, fz, -1.4, -4.5, 0.6, 1.4, [1, 0.08, 0.15]);
    if (b.turboT > 0) {
      const ex = b.x - fx * 1.25, ez = b.z - fz * 1.25, ey = b.y + 0.65;
      gGlow.quad([ex - fz * 0.2, ey, ez + fx * 0.2], [ex - fx * 2.5 - fz * 0.05, ey + 0.05, ez - fz * 2.5 + fx * 0.05],
        [ex - fx * 2.5 + fz * 0.05, ey + 0.05, ez - fz * 2.5 - fx * 0.05], [ex + fz * 0.2, ey, ez - fx * 0.2], [0.5, 0.8, 1.0].map(v => v * (0.8 + 0.4 * Math.random())), 1, 1);
    }
    if (b.immune > 0) floorQuad(gGlow, b.x, y + 0.02, b.z, fx, fz, -2.8, 2.8, 2.8, 2.8, [0.5, 0.5, 0.5].map(v => v * (0.5 + 0.5 * Math.sin(time * 12))));
  }
  for (const d of rings) {
    const vl = Math.hypot(d.vx, d.vz) || 1, ly = (d.lv ? H : 0) + 0.04;
    floorQuad(gGlow, d.x, ly, d.z, d.vx / vl, d.vz / vl, -3, 3, RING_R * 1.4, RING_R * 1.4, [0.9, 0.12, 0.06]);
  }
  for (const L of LAUNCH) if (L.charge > 0) {
    const v = (0.5 + 0.5 * Math.sin(time * 18)) * 1.2;
    floorQuad(gGlow, L.x, L.y0 + 0.05, L.z, Math.cos(L.target), Math.sin(L.target), 2, 60, 1.5, 4, [v, 0.12 * v, 0.2 * v]);
    if (Math.random() < 0.5) spark(L.x + Math.cos(L.aim) * 2.2, L.y0 + RING_Y + rand(-0.4, 0.4), L.z + Math.sin(L.aim) * 2.2, rand(-1, 1), rand(0, 2), rand(-1, 1), RING_COL);
  }
  for (const c of COINS) {
    if (c.cd > 0) continue;
    floorQuad(gGlow, c.x, c.y + 0.04, c.z, 1, 0, -2.6, 2.6, 2.6, 2.6, [0.8, 0.55, 0.1].map(v => v * (0.6 + 0.3 * Math.sin(time * 3 + c.i))));
  }
  const cp = cam.pos;
  for (const p of particles) {
    if (p.kind === 'chunk') {
      const s = p.s * Math.min(1, p.life + 0.2);
      gDyn.box(p.x - s, p.y, p.z - s, p.x + s, p.y + s * 0.4, p.z + s, p.col);
      continue;
    }
    const vl = Math.hypot(p.vx, p.vy, p.vz) || 1;
    const len = clamp(vl * 0.03, 0.08, 0.9);
    const d = [p.vx / vl, p.vy / vl, p.vz / vl];
    const toC = norm([cp[0] - p.x, cp[1] - p.y, cp[2] - p.z]);
    const sd = norm(cross(d, toC)), w = p.g ? 0.12 : 0.07;
    const A = [p.x, p.y, p.z], B = [p.x - d[0] * len, p.y - d[1] * len, p.z - d[2] * len];
    const c = p.col.map(v => v * Math.min(1, p.life * 1.5) * 2.2);
    gGlow.quad([A[0] - sd[0] * w, A[1] - sd[1] * w, A[2] - sd[2] * w], [B[0] - sd[0] * w, B[1] - sd[1] * w, B[2] - sd[2] * w],
      [B[0] + sd[0] * w, B[1] + sd[1] * w, B[2] + sd[2] * w], [A[0] + sd[0] * w, A[1] + sd[1] * w, A[2] + sd[2] * w], c, 1, 1);
  }
  upload(vDyn, gDyn); upload(vGlow, gGlow); upload(vTrail, gTrail); upload(vShadow, gShadow);
  buildRamps();
}

// ======================= Matrices y cámaras =======================
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
function lookAt(e, c, up) {
  const z = norm(sub(e, c)), x = norm(cross(up, z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot3(x, e), -dot3(y, e), -dot3(z, e), 1];
}
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
const Tm = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const RzM = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const RxM = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
function modelMat(x, y, z, yaw, pitch, roll, s) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1];
  const Rz = [cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const Rx = [1, 0, 0, 0, 0, cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1];
  const Sm = [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
  return mul(Tm(x, y, z), mul(Ry, mul(Rz, mul(Rx, Sm))));
}
function makeCam(pos, tgt, up, fov, aspect, fog) {
  const z = norm(sub(pos, tgt)), x = norm(cross(up, z)), y = cross(z, x);
  return { pos, tgt, fog, right: x, up: y, f: 1 / Math.tan(fov / 2), vp: mul(perspective(fov, aspect, 0.3, 9000), lookAt(pos, tgt, up)) };
}

let camYaw = 0, camY = 0, camRoll = 0, camShake = 0, camBoost = 0, lastCamPos = [0, 3, 0];
function mainCam(dt, aspect) {
  const vfOf = hdeg => clamp(2 * Math.atan(Math.tan(hdeg * DEG / 2) / aspect), 0.9, 1.9);
  const st = state === 'paused' ? prevState : state;
  if (st === 'menu') {
    const a = time * 0.3;
    return makeCam([SHOW.x + Math.cos(a) * 4.8, SHOW.y + 1.7, SHOW.z + Math.sin(a) * 4.8], [SHOW.x, SHOW.y + 0.9, SHOW.z], [0, 1, 0], vfOf(70), aspect, FOG);
  }
  if (st === 'over') {
    const sw = Math.sin(time * 0.25) * 0.35;
    return makeCam([Math.sin(sw) * 19, TOWER_TOP + 6.5, Math.cos(sw) * 19], [0, TOWER_TOP + 3.4, 0], [0, 1, 0], clamp(2 * Math.atan(Math.tan(32 * DEG) / Math.min(aspect, 1.2)), 0.7, 1.6), aspect, FOG);
  }
  const p = player;
  if (onFoot(p)) {
    const w = p.foot;
    camYaw += angWrap(w.a - camYaw) * Math.min(1, dt * 5);
    camY += (w.y - camY) * Math.min(1, dt * 8);
    camShake = Math.max(0, camShake - dt * 2.5);
    const fx = Math.cos(camYaw), fz = Math.sin(camYaw), back = 4.4;
    const pos = [w.x - fx * back, camY + 2.3 + (Math.random() - 0.5) * camShake * 0.3, w.z - fz * back];
    const rr = Math.hypot(pos[0], pos[2]);
    if (rr > R - 1) { pos[0] *= (R - 1) / rr; pos[2] *= (R - 1) / rr; }
    lastCamPos = pos.slice();
    return makeCam(pos, [w.x + fx * 10, camY + 1.3, w.z + fz * 10], [0, 1, 0], vfOf(cfg.fov), aspect, FOG);
  }
  if (!p.alive) {
    lastCamPos[1] += dt * 2.5;
    return makeCam(lastCamPos.slice(), [p.deathX, p.deathY + 1, p.deathZ], [0, 1, 0], vfOf(cfg.fov), aspect, FOG);
  }
  const spK = clamp((p.speed - 25) / (SPEED_MAX * TURBO_K - 25), 0, 1);
  camBoost += ((p.turboT > 0 ? 1 : 0) - camBoost) * Math.min(1, dt * 4);
  const vf = vfOf(cfg.fov + spK * 12 + camBoost * 10);
  camYaw += angWrap(visA(p) - camYaw) * Math.min(1, dt * 7);
  camY += (p.y + p.sus * 0.6 - camY) * Math.min(1, dt * (p.air ? 6 : 10));   // la cámara acompaña la suspensión
  camRoll += (p.roll * 0.3 - camRoll) * Math.min(1, dt * 5);
  camShake = Math.max(0, camShake - dt * 2.5);
  const back = 5.4 + spK * 1.0 + camBoost * 0.8, fx = Math.cos(camYaw), fz = Math.sin(camYaw);
  const sh = (Math.random() - 0.5) * (0.04 * spK + camShake * 0.4);
  const pos = [p.x - fx * back, camY + 2.4 + sh, p.z - fz * back];
  const rr = Math.hypot(pos[0], pos[2]);
  if (rr > R - 1) { pos[0] *= (R - 1) / rr; pos[2] *= (R - 1) / rr; }
  const tgt = [p.x + fx * 16, camY + 1.0, p.z + fz * 16];
  const rx = -fz, rz = fx;
  const up = norm([rx * Math.sin(camRoll), Math.cos(camRoll), rz * Math.sin(camRoll)]);
  lastCamPos = pos.slice();
  return makeCam(pos, tgt, up, vf, aspect, FOG);
}

// ---------- Transmisión en las pantallas ----------
const cast = { mode: 'wide', t: 0, data: null, a0: 0 };
function castCut(mode, dur, data) {
  if (cast.mode === 'death' && cast.t > 1.2 && mode !== 'death') return;
  cast.mode = mode; cast.t = dur; cast.data = data; cast.a0 = Math.random() * Math.PI * 2;
  if (mode === 'chase') setLabel(`${data.name} · ${data.kills} K · ${Math.round(data.speed * KMH)} km/h`, data.css);
  else if (mode === 'death') setLabel(data.cause === 'ring' ? `¡UN ARO ELIMINA A ${data.v.name}!` : data.k ? `¡${data.k.name} ELIMINA A ${data.v.name}!` : `${data.v.name} FUERA`, (data.k || data.v).css);
  else if (mode === 'crowd') { setLabel('EL PÚBLICO ENLOQUECE', '#ff8ad8'); cast.a0 = ((Math.floor(Math.random() * 4) * 90) + rand(12, 33)) * DEG; }
  else if (mode === 'ring') setLabel('¡ARO DE LUZ EN JUEGO!', '#ff6a4d');
  else setLabel('ARENA DE LUZ · VISTA AÉREA', '#c7a8ff');
}
function castNext() {
  const st = state === 'paused' ? prevState : state;
  if (st !== 'play' && st !== 'countdown') { castCut(Math.random() < 0.6 ? 'wide' : 'crowd', 6); return; }
  const r = Math.random(), alive = bikes.filter(b => b.alive);
  if (r < 0.4 && player.alive) castCut('chase', 6, player);
  else if (r < 0.72 && alive.length) castCut('chase', 5, alive[Math.floor(Math.random() * alive.length)]);
  else if (r < 0.86) castCut('crowd', 3.5);
  else if (rings.length && r < 0.95) castCut('ring', 4, rings[Math.floor(Math.random() * rings.length)]);
  else castCut('wide', 4);
}
function castCam(dt) {
  cast.t -= dt;
  if (cast.t <= 0 || (cast.mode === 'chase' && !cast.data.alive) || (cast.mode === 'ring' && cast.data && cast.data.dead)) castNext();
  const A = CAST_W / CAST_H, d = cast.data;
  let pos, tgt, fov = 55;
  if (cast.mode === 'chase') {
    const ang = visA(d) + Math.PI + Math.sin(time * 0.5) * 1.0;
    pos = [d.x + Math.cos(ang) * 9, d.y + 3.2, d.z + Math.sin(ang) * 9];
    tgt = [d.x + Math.cos(visA(d)) * 3, d.y + 0.9, d.z + Math.sin(visA(d)) * 3];
  } else if (cast.mode === 'death') {
    const ang = cast.a0 + time * 0.2;
    pos = [d.x + Math.cos(ang) * 15, d.y + 5, d.z + Math.sin(ang) * 15];
    tgt = [d.x, d.y + 1, d.z]; fov = 50;
  } else if (cast.mode === 'crowd') {
    const ang = cast.a0 + (3.5 - cast.t) * 0.01;
    pos = [Math.cos(ang) * 494, 36, Math.sin(ang) * 494];
    tgt = [Math.cos(ang + 0.05) * 570, 62, Math.sin(ang + 0.05) * 570]; fov = 30;
  } else if (cast.mode === 'ring' && d) {
    const vl = Math.hypot(d.vx, d.vz) || 1;
    pos = [d.x - d.vx / vl * 14 + d.vz / vl * 6, d.y + 4, d.z - d.vz / vl * 14 - d.vx / vl * 6];
    tgt = [d.x, d.y, d.z];
  } else {
    const a = cast.a0 + time * 0.04;
    pos = [Math.cos(a) * 460, 120, Math.sin(a) * 460]; tgt = [0, H, 0]; fov = 62;
  }
  return makeCam(pos, tgt, [0, 1, 0], fov * DEG, A, 0.0011);
}

// ======================= Render =======================
function drawS(v, mode) {
  if (!v.count) return;
  gl.uniform1i(U.uMode, mode);
  gl.bindVertexArray(v.vao);
  gl.drawArrays(gl.TRIANGLES, 0, v.count);
}
function drawPart(vao, M, col) {
  gl.uniformMatrix4fv(U.uModel, false, M);
  gl.uniform3fv(U.uTint, col);
  drawS(vao, 3);
}
// sus = hundimiento de la suspensión (negativo = comprimida): baja carrocería y piloto, no las ruedas.
let drawEye = [0, 0, 0];   // posición de la cámara que está dibujando (la pone drawWorld)
const LOD_DIST = 45;       // más lejos que esto, la moto y el piloto se dibujan con menos polígonos
function drawBikeModel(b, x, y, z, yaw, pitch, roll, spin, noRider, sus = 0) {
  const M = modelMat(x, y, z, yaw, pitch, roll, BIKE_S);
  const lo = Math.hypot(x - drawEye[0], y - drawEye[1], z - drawEye[2]) > LOD_DIST;
  drawPart(bodyVAO(b), mul(M, Tm(0, BODY_PIV + sus / BIKE_S, 0)), b.col);
  drawPart(wheelVAO(b, true, lo), mul(M, mul(Tm(0.54, 0.26, 0), RzM(-spin))), b.col);
  drawPart(wheelVAO(b, false, lo), mul(M, mul(Tm(-0.52, 0.26, 0), RzM(-spin))), b.col);
  if (!noRider) drawPart(riderVAO(b, lo), mul(M, Tm(0, RIDER_PIV + sus * 1.2 / BIKE_S, 0)), b.col);
}
function drawWalker(b, x, y, z, a, swing, armsUp) {
  const P = walkerVAO(b), M = modelMat(x, y, z, -a, 0, 0, 1);
  drawPart(P.torso, M, b.col);
  for (const s of [-1, 1]) {
    drawPart(P.leg, mul(M, mul(Tm(0, 0.93, s * 0.1), RzM(s * swing))), b.col);
    const arm = armsUp ? RxM(Math.PI + s * 0.45 + Math.sin(time * 6 + s) * 0.12) : RzM(-s * swing * 0.8);
    drawPart(P.arm, mul(M, mul(Tm(0.02, 1.42, s * 0.22 * P.k), arm)), b.col);
  }
}
function drawActors() {
  const st = state === 'paused' ? prevState : state;
  if (st === 'menu') drawBikeModel(player, SHOW.x, SHOW.y, SHOW.z, 0.6, 0, 0, 0);
  else {
    for (const b of bikes) {
      if (onFoot(b)) {
        const w = b.foot;
        drawWalker(b, w.x, w.y, w.z, w.a, w.air ? 0.5 : Math.sin(w.walkT * 1.6) * 0.65 * clamp(w.speed / 4, 0, 1), w.air);
        continue;
      }
      if (!b.alive) continue;
      if (b.immune > 0 && Math.floor(time * 10) % 2 === 0) continue;
      drawBikeModel(b, b.x, b.y, b.z, b.yaw - b.slip, b.pitch, b.roll, b.spin, false, b.sus);   // slip = giro visual del derrape
    }
    for (const L of loose) drawBikeModel(L.owner, L.x, L.y, L.z, L.yaw, L.pitch, L.roll, L.spin, true);
    for (const p of pieces) {
      const sc = p.kind === 'rider' ? 1 : clamp(p.life / 0.4, 0, 1);
      drawPart(p.vao, modelMat(p.x, p.y, p.z, p.yaw, p.pitch, p.roll, BIKE_S * sc), p.col);
    }
    for (const d of rings) {
      const vl = Math.hypot(d.vx, d.vz) || 1, sc = Math.min(1, 0.35 + d.t * 3) * RING_R;
      drawPart(M_RING, modelMat(d.x, d.y, d.z, -d.t * 14, 0, 0, sc), RING_COL);   // frisbee acostado, girando firme
    }
    if (st === 'over') {
      gl.uniformMatrix4fv(U.uModel, false, IDENT);
      drawS(S.podium, 1);
      podium.forEach((b, i) => drawWalker(b, PODIUM[i][0], TOWER_TOP + PODIUM[i][1], 0, Math.PI / 2, 0, i === 0 || Math.sin(time * 2 + i) > 0.6));
    }
  }
  for (const L of LAUNCH) {
    const col = L.charge > 0 ? [1, 0.7, 0.3] : [1, 0.25, 0.15];
    drawPart(M_LBASE, modelMat(L.x, L.y0, L.z, -L.base, 0, 0, 1.6), col);   // lanzador bajo: dispara a la altura de las motos
    const rc = L.recoil * 0.35;
    drawPart(M_LTUR, modelMat(L.x - Math.cos(L.aim) * rc, L.y0 + RING_Y, L.z - Math.sin(L.aim) * rc, -L.aim, 0, 0, 1.3), col);
  }
  for (const c of COINS) {
    if (c.cd > 0) continue;
    drawPart(M_COIN, modelMat(c.x, c.y + 1.9 + Math.sin(time * 2 + c.i) * 0.25, c.z, time * 2 + c.i, 0, 0, 1.3), [1, 0.8, 0.3]);
  }
  gl.uniformMatrix4fv(U.uModel, false, IDENT);
  gl.uniform3fv(U.uTint, [0.3, 0.6, 1]);
  drawS(S.bases, 3);
}

function drawWorld(cam, opt) {
  gl.useProgram(prog);
  gl.uniformMatrix4fv(U.uVP, false, cam.vp);
  gl.uniform3fv(U.uCam, cam.pos); drawEye = cam.pos;
  gl.uniform1f(U.uFog, cam.fog);
  gl.uniform1f(U.uTime, time);
  gl.uniform1f(U.uDim, 1); gl.uniform1f(U.uAlpha, 1); gl.uniform1f(U.uClip, -1e9); gl.uniform1f(U.uExcite, excite);
  gl.uniformMatrix4fv(U.uMirror, false, IDENT); gl.uniformMatrix4fv(U.uModel, false, IDENT);
  setStageUniforms();   // reflectores, nivel de efectos y pulso de eliminación (mundo.js)
  holes(false);
  gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uLabel, 1);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texLabel);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, opt.screens ? texCast : texDummy);
  gl.clearColor(0.03, 0.018, 0.06, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
  drawS(S.sky, 4);
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  if (opt.reflect) {   // reflejo real en el cristal del piso 1
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.colorMask(false, false, false, false); gl.depthMask(false);
    drawS(S.ground, 0);
    gl.colorMask(true, true, true, true); gl.depthMask(true);
    gl.stencilFunc(gl.EQUAL, 1, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.uniformMatrix4fv(U.uMirror, false, mirrorMat(0)); gl.uniform1f(U.uClip, -0.05); gl.uniform1f(U.uDim, 0.45);
    drawS(S.walls, 1); drawS(vRampB, 1);
    drawActors(); drawS(vDyn, 1);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    drawS(vTrail, 10);
    gl.depthMask(false); drawS(vRamp, 13); gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.uniformMatrix4fv(U.uMirror, false, IDENT); gl.uniform1f(U.uClip, -1e9); gl.uniform1f(U.uDim, 1);
    gl.disable(gl.STENCIL_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  if (opt.reflect) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(U.uAlpha, 0.8); }
  drawS(S.ground, 0);
  gl.disable(gl.BLEND); gl.uniform1f(U.uAlpha, 1);
  drawS(S.walls, 1);
  drawS(S.tower, 9);
  drawS(vRampB, 1);
  drawS(S.stands, 6);
  if (opt.city) drawS(S.city, 7);
  if (opt.screens) drawS(S.screens, 5);
  drawActors();
  drawS(vDyn, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  drawS(vTrail, 10);                         // estelas firmes (escriben profundidad)
  gl.depthMask(false);
  drawS(vRamp, 13);                          // rampas de cristal transparente con flechas
  holes(true); drawS(S.deck, 0); holes(false); // piso 2 de cristal transparente
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  drawS(vShadow, 14);
  gl.blendFunc(gl.ONE, gl.ONE);
  drawS(vGlow, 2);
  if (opt.beams) { drawS(S.beams, 8); drawStageFx(); }   // haces fijos + reflectores móviles y motas
  gl.depthMask(true); gl.disable(gl.BLEND);
  gl.bindVertexArray(null);
}
function fullTri() { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function blurPass(srcTex, dstFB, w, h, dx, dy) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, dstFB); gl.viewport(0, 0, w, h);
  gl.useProgram(pBlur);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.uniform1i(gl.getUniformLocation(pBlur, 'uTex'), 0);
  gl.uniform2f(gl.getUniformLocation(pBlur, 'uDir'), dx, dy);
  fullTri();
}

function render(dt) {
  const aspect = W / Math.max(1, Hpx);
  const cam = mainCam(dt, aspect);
  buildDynamic(cam);
  gl.disable(gl.SCISSOR_TEST);
  const castEvery = quality.low ? 4 : 2;
  if (frameN % castEvery === 0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbCast);
    gl.viewport(0, 0, CAST_W, CAST_H);
    drawWorld(castCam(dt * castEvery), { reflect: false, screens: false, city: true, beams: false, bh: true });
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbMS || T.fbScene);
  gl.viewport(0, 0, T.w, T.h);
  drawWorld(cam, { reflect: !quality.low, screens: true, city: true, beams: true, bh: true });
  if (T.fbMS) {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.fbMS);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.fbScene);
    gl.blitFramebuffer(0, 0, T.w, T.h, 0, 0, T.w, T.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, T.fbA); gl.viewport(0, 0, T.bw, T.bh);
  gl.useProgram(pBright);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.texScene);
  gl.uniform1i(gl.getUniformLocation(pBright, 'uTex'), 0);
  fullTri();
  blurPass(T.texA, T.fbB, T.bw, T.bh, 1.5 / T.bw, 0);
  blurPass(T.texB, T.fbA, T.bw, T.bh, 0, 1.5 / T.bh);
  if (!quality.low) {
    blurPass(T.texA, T.fbC, T.cw, T.ch, 2 / T.cw, 0);
    blurPass(T.texC, T.fbD, T.cw, T.ch, 0, 2 / T.ch);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.useProgram(pComp);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.texScene);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.texA);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, quality.low ? T.texA : T.texD);
  gl.uniform1i(gl.getUniformLocation(pComp, 'uScene'), 0);
  gl.uniform1i(gl.getUniformLocation(pComp, 'uB1'), 1);
  gl.uniform1i(gl.getUniformLocation(pComp, 'uB2'), 2);
  gl.uniform1f(gl.getUniformLocation(pComp, 'uHit'), clamp(hitFlash, 0, 0.6));
  gl.uniform1f(gl.getUniformLocation(pComp, 'uBoost'), player.alive && state === 'play' ? camBoost : 0);
  gl.uniform4fv(gl.getUniformLocation(pComp, 'uBH'), [0, 0, 0, 0]);
  gl.uniform1f(gl.getUniformLocation(pComp, 'uAsp'), aspect);
  fullTri();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindVertexArray(null);
  updateTags(cam);
}

