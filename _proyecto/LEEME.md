# Fuentes del proyecto Prossima Fermata

Esta carpeta no forma parte de la web (GitHub Pages ignora las carpetas que empiezan por `_`).
Guarda lo necesario para que Claude pueda regenerar la app y los documentos en cualquier conversación.

| Carpeta | Qué hay | Cómo se usa |
|---|---|---|
| `app/app.html` | La app completa (la misma que se publica en Claude). Datos incluidos. | Se publica tal cual en el enlace de Claude. `python3 _proyecto/app/build_index.py <carpeta del repo>` la envuelve en `index.html` para GitHub Pages. |
| `mapa/` | `routes.json` (ciudades, rutas, tramos y textos), límites de regiones y países, `geomap.py` | `geomap.build()` genera el JSON del mapa que va en `<script id="mapdata">` dentro de `app.html`. |
| `logo/` | `pizza.py` genera `pizza-boh.svg` | Los iconos PNG se renderizan desde el SVG. |
| `documentos/` | `build_deck.js` (presentación .pptx), `build_doc.js` (descripción .docx), capturas e imágenes, `online/project` (presentación online de Claude) | `node build_deck.js` y `node build_doc.js` |
| `firenze/` | **Retirada el 2026-12-10** (ya no está en la app). Pestaña provisional Firenze: `dialogues.txt` (10 conversaciones, formato de `build.py`), `extra.py` (mazo, frases, notas, escenas), `firenze.js` (código de la pestaña), `inject.py` | `python3 inject.py` la inserta en `app.html` entre marcadores TEMPORAL FIRENZE; `python3 inject.py --quitar` la elimina sin dejar rastro. |
| `oral/` | Repaso del examen oral A2: `oral_data.py` (11 temas: conversación, ideas, frases, preguntas), `oral.js` (pantallas y reproductor con dos voces) | `python3 _proyecto/oral/inject_oral.py _proyecto/app/app.html` (actualiza sin duplicar) |
| `pruebas/` | `test_sync.js`: 43 comprobaciones del guardado (fusión, dos dispositivos, sin conexión, nube caída, copias…) con una base de datos simulada | `node _proyecto/pruebas/test_sync.js` (Playwright; abre `index.html` del repo) |
| `carpeta/` | `LEEME.txt` con el registro de cambios y los textos de la app | Se copian a `C:\MIS ARCHIVOS\PROYECTOS CLAUDE\Prossima Fermata` |

Enlaces: app en Claude `https://claude.ai/artifact/UrNjTUohVbEdg37QAAJQNg` ·
presentación online `https://claude.ai/artifact/QSKjzdeDKhzxk7m2M8kxGp` ·
web `https://willcoetsss.github.io/Prossima-Fermata/`.

Al cambiar algo: publicar `app.html` en Claude, regenerar `index.html`, subirlo aquí,
actualizar los documentos afectados y añadir una línea al registro de `carpeta/LEEME.txt`
(y a la copia del ordenador).

## Guardado del progreso (desde la versión de diciembre de 2026)
- Fuente de verdad: la cuenta (db del artefacto). Documentos privados `data/users/<id>/p2` (todo menos tarjetas) y `s2` (tarjetas).
- Nunca se reemplaza: `mergeState()` fusiona campo a campo (máximo, unión, «el repaso más reciente gana»). Probado conmutativo, asociativo e idempotente.
- `epoch` solo sube al restaurar una copia o borrar todo: el estado con epoch mayor gana entero.
- Copias diarias `bk-AAAA-MM-DD` + `bks-…` (las 30 últimas). El documento antiguo `progress` se lee y se fusiona, pero no se escribe nunca.
- La versión de GitHub Pages no llega a la cuenta: avisa y ofrece copiar/pegar el progreso (que se suma).
