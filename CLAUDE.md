# Estela de Luz — guía del proyecto

Juego 3D de motos de luz en el navegador (WebGL2 + Web Audio), sin dependencias.

## Regla principal
El juego debe abrirse con **doble clic en `index.html`** (protocolo `file://`):
- Sin servidor, sin npm, sin herramientas de compilación.
- **No usar módulos ES** (`import`/`export`, `<script type="module">`): no funcionan con `file://`.
- El código se reparte en archivos `.js` clásicos cargados con `<script src="...">`.

## Estructura
```
index.html      HTML + CSS + las etiquetas <script> (en orden)
js/config.js    Constantes, pilotos, motos, dificultad, opciones guardadas (localStorage),
                referencias a elementos del HTML ($, elTimer…) y utilidades (clamp, rand…)
js/sonido.js    Objeto Sound (Web Audio): motor, música, público, efectos; voz (speak) y carteles
js/render.js    WebGL: contexto, shaders, post-proceso (bloom), clase Geo, cámaras, transmisión
                en pantallas, partículas, dibujo dinámico (estelas, rampas) y render() por fotograma
js/motos.js     Modelos 3D de moto y piloto, geometría 2D, física (moveBike, colisiones, turbo),
                piloto a pie, eliminaciones/reaparición y physicsStep()
js/mundo.js     Estadio, rampas, huecos, espirales, monedas, lanzadores de aros y sus modelos;
                al final, reflectores, faros de la torre y motas de luz (updateStage)
js/ia.js        Rivales: castRay, pickGoal, aiThink
js/interfaz.js  HUD, marcador, minimapa, menú, opciones (openCfg/closeCfg, newMatch, toMenu)
                y controles de teclado/táctiles
js/main.js      Estado de la partida (state, bikes, player…), setupMatch, endMatch (podio),
                loop() y el arranque del juego. Se carga el ÚLTIMO.
```

## Cómo se comparten las variables entre archivos
Todos los archivos son scripts clásicos con `'use strict'`. Lo que se declara en el nivel
superior (`const`, `let`, `function`, `class`) es **global** y lo ven los demás archivos.
Consecuencias:
- **El orden de carga importa** (el de `index.html`). El código que se *ejecuta al cargar*
  (p. ej. `buildStatic()` en mundo.js, `const M_RING = buildRing()`) solo puede usar cosas
  de su propio archivo o de archivos anteriores. Dentro de funciones que se llaman más tarde
  (durante el juego) se puede usar cualquier cosa.
- No repetir un nombre de nivel superior en dos archivos (da error de "ya declarado").
- No usar nombres reservados del navegador como `top`, `location`, `document`, `window`.

## Estados del juego (`state` en main.js)
`menu` → `countdown` → `play` → `over` (podio). `paused` guarda el anterior en `prevState`.

## Sonido
Motor eléctrico de ciencia ficción (sin osciladores sawtooth/square de "gasolina"):
`makeEngineVoice` = tono base sine + triangle + capa FM (+ silbido de turbina en el jugador);
`setEngineVoice(v, f, k)` sube tono, profundidad FM y brillo con la velocidad `f` (= speed/45).
- Rivales: 3 voces con `PannerNode` para las 3 motos más cercanas (`Sound.setRivals`), con
  Doppler calculado a mano (los navegadores ya no lo hacen en el PannerNode).
- `updateEngineSounds(dt)` (al final de sonido.js) lo coordina todo cada fotograma en `play`.
- `Sound.turbo()` barrido con eco (`echoIn`); `Sound.zap()` / `screech()` chirridos eléctricos.

`Sound.stopMotors()` apaga motor, rivales y zumbido de aros; se llama en `endMatch`, al pausar
y en `toMenu`. En `loop()`, el motor solo se actualiza si `state === 'play'` *después* de
comprobar el fin de partida.

## Manejo (motos.js → moveBike)
- Giro con peso: `b.omega` se acerca poco a poco al giro deseado; inclinación `b.roll`.
- Derrape: `b.drift` (0..1) en giros cerrados a alta velocidad → chispas, frena un poco,
  `b.slip` gira la moto solo visualmente; `rear(b)` (main.js) lo incluye para que la estela
  salga siempre de la rueda trasera que se ve. El giro del jugador responde rápido (omega ×16).
- Suspensión: muelle `b.sus`/`b.susV`; se hunde al aterrizar (solo carrocería y piloto).
- Giro clásico 90° (`cfg.turn === 'clasico'`): `queueTurn(b, ±1)` suma ±90° a `b.turnLeft`;
  en espirales se gira libre (`classicTurn(b)`). Los campos nuevos se inician en `placeBike`.

## IA (ia.js)
`DIFF[x].cut` = probabilidad de que un rival "cace" al jugador (`b.hunt`): si va a su lado o
delante apunta por delante de él para cortarle el paso. `aiTurbo` usa turbo al cazar y en
rectas despejadas. `aiThinkClassic` para el giro de 90° (recto / izquierda / derecha).

## Espectáculo (escenario y público)
- Público: todo en el shader (`uMode == 6` en render.js): cabeza, pelo, cuello, torso, brazos;
  banderas y carteles (los sostiene ~10% de la gente), flashes de cámaras, la "ola".
  `jumpOf()` hace saltar más con `uExcite` (= `excite`, que vale 1 tras cada eliminación).
- mundo.js (al final): `updateStage(dt)` mueve reflectores y faros de la torre y detecta
  eliminaciones (pulso rosa en el piso, `killT`); `setStageUniforms()` y `drawStageFx()`
  (haces `uMode 16`, motas de luz flotantes `uMode 17`, se colocan en el vertex shader).
- Piso: pulso de luz desde el centro y círculos de los reflectores. Torre: `uMode == 9`.
- Calidad: `quality.fx` (2 todo, 1 reducido, 0 mínimo). "Automática" empieza en 1; si va lento baja
  primero `fx` y al final la resolución (`quality.low`); si va fluido, sube `fx` poco a poco.

## Pruebas
`window.__ml` (al final de main.js) expone ganchos para probar desde la consola:
`__ml.state`, `__ml.matchT = 1` (terminar pronto), `__ml.tick(n)` (avanzar n cuadros),
`__ml.kill()`, `__ml.eject()`.

## Forma de trabajar con el usuario
Principiante: explicar en español sencillo. Trabajar por fases, parar al final de cada una
y hacer commit (mensaje en español) cuando el usuario confirme que funciona.

## Modelos (motos.js)
Moto: `buildBody` (se ensancha con `widen(g, 1.25)`), `buildWheel` (llantas deportivas anchas con
perfil redondeado; medio ancho `TIRE_HW_F` / `TIRE_HW_R`: si se cambian, revisar que horquilla,
basculante y escape no las atraviesen). Piloto: `buildRider` (sentado) y `buildWalker` (a pie).
`setupMatch` construye todos los modelos antes de empezar para evitar tirones.

## Hasta 40 competidores
- `PILOTS` (config.js) tiene 40 pilotos (12 con color elegido a mano + 28 con `hslHex`); `MAX_PLAYERS = 40`.
- Marcador: con más de 12, solo los 9 primeros y tu fila, con el puesto delante (`updateBoard`).
- Rendimiento con muchas motos:
  - IA: `rayPrep` (ia.js) junta una vez por paso de física (`physN`) los obstáculos cercanos;
    los 11 rayos de `aiThink` reutilizan esa lista.
  - `trailHit`: filtro rápido por rectángulo antes de las pruebas exactas.
  - Nivel de detalle: a más de `LOD_DIST` (45 m) ruedas y piloto usan la versión ligera
    (`Geo.lo = true` reduce los segmentos de tube/ellip/cyl/ring). `setupMatch` prepara las
    ligeras de todos; con más de 12, las detalladas se crean al acercarse.
