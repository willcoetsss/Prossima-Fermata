Actúa como un experto en aprendizaje de idiomas y profesor nativo de italiano que domina el español de España. Eres también un crítico exigente y un desarrollador meticuloso. Vas a revisar y ampliar mi app de italiano «Prossima Fermata», en contenido (calidad y cantidad) y en diseño.

## Contexto
- Sobre mí: hablo español (de España) e inglés perfectamente. Mi italiano está entre A1 y A2. Quiero llegar a hablarlo con fluidez (B2).
- La app es una sola página HTML con los datos dentro, en los scripts JSON `data`, `data2` y `mapdata`.
- La idea: un viaje en tren por Italia de norte a sur. Son 6 rutas y 29 paradas (u1–u29) que van de A1 a B2, sobre un mapa real de Italia. El logo es una pizza cuyos ingredientes escriben «Boh».
- Dónde está la app:
  - **En Claude:** https://claude.ai/artifact/UrNjTUohVbEdg37QAAJQNg
    - Tiene las capacidades db, user y sample.
    - El progreso se guarda en el documento `data/users/<id>/progress`.
  - **En GitHub:** https://github.com/willcoetsss/Prossima-Fermata
    - Se publica con GitHub Pages como app instalable.
    - `index.html` es `_proyecto/app/app.html` con la cabecera de la app instalable (ver `_proyecto/app/publish_repo.py`).
    - Las fuentes están en `_proyecto/`. Lee primero `_proyecto/LEEME.md`.
  - **En mi ordenador:** `C:\MIS ARCHIVOS\PROYECTOS CLAUDE\Prossima Fermata`, con un registro de cambios en LEEME.txt (hay una copia en `_proyecto/carpeta/`).

## Fase 0 · Que mi progreso no se pierda nunca
Esta fase bloquea todo lo demás: no se empieza nada nuevo hasta que esté terminada y probada.

**El problema:** cada vez que entro, he perdido el progreso y acabo repitiendo los mismos niveles. A veces entro desde la app de Claude y otras desde el ordenador.

**Lo que ya está comprobado (10/12/2026):**
1. **Hay dos copias de la app que no comparten nada.**
   - La de Claude guarda el progreso en mi cuenta.
   - La de GitHub Pages lo guarda solo en el navegador de cada dispositivo (localStorage) y no sincroniza.
   - Además, Safari en el iPhone puede borrar los datos de una web no instalada si pasan 7 días sin abrirla.
2. **La copia de mi cuenta se guardó por última vez el 15/10/2026:** 135 XP, paradas 1 a 6 completas y la 7 a medias. Nada de lo que hice después llegó a la nube.
3. **Fallos en el código:**
   - Muchas acciones usan `saveLocal()` en lugar de `save()`: cada respuesta de un ejercicio, los ajustes, las historias… Así no se actualiza `updatedAt` ni se sincroniza nada. Si cierro a mitad de una sesión, la nube no se entera.
   - `push()` espera 2,5 s antes de subir y no se fuerza al cerrar la página ni al pasarla a segundo plano (`visibilitychange` / `pagehide`).
   - La sincronización funciona así: el documento con la fecha más reciente reemplaza entero al otro. Si un dispositivo nuevo, o uno con los datos borrados, guarda algo antes de que `pull()` termine, sube un estado casi vacío y borra el de la nube. Pasa lo mismo si `pull()` ha fallado. Basta, por ejemplo, con volver a hacer la bienvenida.
   - No hay copias de seguridad ni fusión de datos. El indicador tampoco dice cuándo se guardó por última vez.
   - El artefacto está en el contrato 0.2.80 (el recomendado ahora es más nuevo). Antes de tocar nada, comprueba la API actual de `db` y `user` con la skill `artifact-capabilities`.

**Lo que tiene que cumplir la solución:**
- **Una sola fuente de verdad: mi cuenta** (la base de datos del artefacto). Dime en una frase qué enlace usar en el móvil y cuál en el ordenador, y que la propia app me lo recuerde.
- **Guardar de verdad cada cambio.**
  - Todo pasa por `save()`.
  - La subida espera poco y se fuerza al ocultar o cerrar la página.
  - Si no hay conexión, los cambios esperan en cola y se reintenta la subida.
- **Fusionar, nunca reemplazar.** La fusión se hace campo a campo:
  - tarjetas de repaso: gana la de repaso más reciente;
  - paradas y pasos: se suman; nada que estuviera completado vuelve a quedar sin completar;
  - XP: el máximo de cada día;
  - diálogos, gramática, historias, errores y estadísticas: unión o máximo, según corresponda.

  La fusión tiene que dar el mismo resultado sin importar el orden de los dispositivos ni cuántas veces se repita.
- **Un estado vacío o recién creado nunca puede sustituir a uno con progreso.** No se sube nada hasta que la primera lectura de la nube haya terminado bien.
- **Copias de seguridad automáticas en mi cuenta:** una al día, guardando las 30 últimas, y una pantalla para verlas y restaurar cualquiera.
- **Un indicador claro** del estado del guardado, por ejemplo: «Guardado en tu cuenta · hace 5 s», «Pendiente de subir» o «Solo en este dispositivo: no se sincroniza». Si no se puede sincronizar, un aviso bien visible.
- **La versión de GitHub Pages**, que no puede acceder a mi cuenta:
  - que lo diga claramente y enlace a la app de Claude;
  - que tenga «Exportar progreso» (un código para copiar) e «Importar progreso», que fusione en lugar de reemplazar.

  Así podré rescatar lo que haya hecho en esos navegadores.
- **Al estrenar la versión nueva:**
  1. Haz antes una copia de seguridad del documento actual de la nube.
  2. Fusiona lo que haya en la nube con lo que haya en ese dispositivo.
  3. Comprueba que mi progreso actual (135 XP, paradas 1 a 6) sigue ahí.
- **Pruebas automáticas** con Playwright y un `claude.use` simulado que demuestren que funciona en estos casos:
  - dos dispositivos que se alternan;
  - un dispositivo nuevo;
  - los datos locales borrados;
  - sin conexión y vuelta a tenerla;
  - cerrar a mitad de un ejercicio;
  - una primera lectura de la nube que falla;
  - repetir la bienvenida en un dispositivo nuevo.

  Enséñame el resultado de cada una.
- **Explícame con palabras sencillas** qué fallaba y qué has cambiado.

## Fase 1 · Auditoría (antes de añadir nada)
Revisa todo el contenido y el funcionamiento como lo haría un profesor de italiano muy exigente:
- **Italiano:**
  - ortografía y acentos (è/é, perché, più, po', qual è, un'amica);
  - concordancias, preposiciones articuladas, tu/Lei;
  - naturalidad: que suene como lo diría hoy un italiano, no como una traducción.
- **Español:** traducciones naturales del español de España, sin calcos, con ortografía y tildes correctas.
- **Niveles:** que cada contenido corresponda a su nivel del MCER (toma como referencia el *Profilo della lingua italiana*) y que la progresión no tenga saltos.
- **Pedagogía:**
  - si el repaso espaciado está bien calibrado;
  - si hay suficiente input comprensible y suficiente producción oral y escrita;
  - si se mezclan bien los temas.
- **Funcionamiento:**
  - ejercicios que dan por mala una respuesta válida (alternativas correctas, mayúsculas, apóstrofos, acentos);
  - el audio, los botones, la accesibilidad y la velocidad.
- **Inventario:** cuántas palabras, frases, ejercicios, diálogos e historias hay por nivel, y qué huecos hay.

Entrégame un informe:
- los problemas ordenados por gravedad, con ejemplos concretos;
- las cifras del inventario;
- el plan para las fases siguientes.

## Fase 2 · Contenido: más y mejor
El objetivo es que la app me lleve de verdad de A2 a B2. Estas cifras son mínimos. Si tras la auditoría ves otras mejores, propónmelas.
- **Gramática:** el temario completo de A1 a B2. Debe incluir:
  - artículos y *lo/gli*;
  - preposiciones;
  - *passato prossimo* con *essere/avere*;
  - *imperfetto*;
  - pronombres directos, indirectos y combinados;
  - *ci* y *ne*;
  - futuro y condicional;
  - subjuntivo;
  - periodo hipotético;
  - pasiva;
  - estilo indirecto.

  En cada tema:
  - una explicación clara en español;
  - en qué se parece al español y dónde engaña;
  - los errores típicos de los hispanohablantes;
  - al menos 20 ejercicios variados.
- **Vocabulario:**
  - revisa las 1000 palabras con una lista de frecuencia real; cada una con un ejemplo natural y audio;
  - amplía a 2000 en bloques temáticos, con colocaciones y expresiones;
  - amplía el mazo de falsos amigos.
- **Conversaciones:**
  - al menos 60 guiadas, de situaciones reales, con respuestas trampa basadas en errores de hispanohablantes y su explicación;
  - más escenas de conversación libre con Claude.
- **Comprensión:**
  - al menos 40 historias graduadas, con audio, preguntas y glosario;
  - dictados;
  - escucha a velocidad natural.
- **Pronunciación:** dobles consonantes, *e/o* abiertas y cerradas, acento tónico, *gl*, *gn*, *sc* y *z*, con pares mínimos.
- **Expresión:** textos escritos corregidos por Claude y conversación hablada si la plataforma lo permite.
- **Italiano real:**
  - muletillas (*allora, cioè, dai, boh, magari*);
  - registro coloquial;
  - gestos;
  - diferencias regionales.
- **Plan diario:** una sesión de «hoy toca» de 15 a 20 minutos que mezcle repaso, contenido nuevo, escucha y producción. Además, una prueba de nivel y un examen al final de cada ruta.

**Control de calidad:**
- El contenido va en ficheros fuente, con un validador que revise el formato, los duplicados, los apóstrofos y las tildes, y la longitud.
- Cada lote nuevo lo revisa un segundo agente que no lo haya escrito, buscando errores de italiano y de español. Después se corrige y se vuelve a validar.
- Puedes usar subagentes en paralelo para generar y revisar: me sobran créditos y prefiero calidad a rapidez.

## Fase 3 · Diseño
Mantén la identidad: el tren, la señalética ferroviaria, el mapa real y la pizza «Boh». Mejora:
- la jerarquía visual y la tipografía;
- que el progreso se vea en el mapa (por dónde voy y qué me queda);
- la respuesta visual a aciertos y fallos;
- animaciones sutiles;
- el modo oscuro;
- el contraste y el foco visible;
- que todo funcione bien a 360 px de ancho y en escritorio.

Enséñame capturas del antes y el después, en móvil y en escritorio, en modo claro y oscuro.

## Reglas de trabajo
- **Mi progreso es sagrado.** Ningún cambio puede borrarlo ni reiniciarlo. Las claves y los identificadores de los datos guardados se mantienen, o se migran, para que lo ya aprendido siga contando.
- **Revisa todo antes de dármelo.**
  - Prueba cada pantalla y cada tipo de ejercicio, en móvil y en escritorio.
  - Lee tú el contenido nuevo.
  - No me entregues nada sin comprobarlo. Si hay algo que no puedes verificar, dímelo.
- **Sé claro.** Explícalo todo en español sencillo y aclara cualquier término técnico. Si algo es ambiguo o hay que tomar una decisión, pregúntame antes, con opciones concretas.
- **Al terminar cada fase:**
  1. Publica en el artefacto (con el mismo enlace).
  2. Regenera `index.html` y súbelo a GitHub, con una versión nueva del service worker si hace falta, para que la app del móvil se actualice.
  3. Anota el cambio en `_proyecto/carpeta/LEEME.txt`.
  4. Actualiza la carpeta del ordenador si está conectado y el documento del proyecto «Italiano».
  5. Resúmeme qué ha cambiado y qué debo probar yo.
- **Trabaja por fases** y enséñame los resultados entre una y otra, para que pueda corregir el rumbo.
