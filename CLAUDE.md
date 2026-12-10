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
js/mundo.js     Estadio, rampas, huecos, espirales, monedas, lanzadores de aros y sus modelos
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
`Sound.stopMotors()` apaga motor y zumbido de aros; se llama en `endMatch`, al pausar y en
`toMenu`. En `loop()`, el motor solo se actualiza si `state === 'play'` *después* de comprobar
el fin de partida.

## Pruebas
`window.__ml` (al final de main.js) expone ganchos para probar desde la consola:
`__ml.state`, `__ml.matchT = 1` (terminar pronto), `__ml.tick(n)` (avanzar n cuadros),
`__ml.kill()`, `__ml.eject()`.

## Forma de trabajar con el usuario
Principiante: explicar en español sencillo. Trabajar por fases, parar al final de cada una
y hacer commit (mensaje en español) cuando el usuario confirme que funciona.
