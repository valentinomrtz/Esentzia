# Modo estudio: recorte del frasco y fondo uniforme (investigación)

> **Estado: descartado (01/12/2026).** El propietario decidió no implementarlo: demasiado esfuerzo para el resultado. Las imágenes siguen por subida, cámara, URL o foto propuesta.

Investigación del 1 de diciembre de 2026 en la rama `modo-estudio`. Las licencias, los tamaños y los límites se han comprobado ese día en sus páginas, en la API de Hugging Face, en la de GitHub y en el registro de npm. Las pruebas prácticas se han hecho con Node 26 en un i7-9750H (6 núcleos, 12 hilos) sobre Windows. No se ha añadido ninguna dependencia al repositorio. Los scripts y los resultados están en el scratchpad de la sesión (ver «Archivos de la prueba»).

**Objetivo.** El usuario fotografía su frasco, o elige una foto propuesta de Open Beauty Facts u Openverse. La app quita el fondo y compone el frasco centrado sobre un fondo uniforme a juego con la app (marfil `#faf7f2` en tema claro, negro cálido `#0f0d0b` en oscuro), con una sombra suave. El resultado debe dar un aspecto de catálogo homogéneo.

## Resumen de la recomendación

| Decisión | Elección |
|---|---|
| Modelo | **BiRefNet_lite** (MIT en código y pesos), exportación ONNX fp16 de `onnx-community/BiRefNet_lite-ONNX`, de 114,5 MB, con revisión fijada y sha256 verificado |
| Dónde se ejecuta | **En el servidor**: función de Vercel con `onnxruntime-node` en una ruta propia y asíncrona. No en el navegador del iPhone |
| Composición | sharp. Se recorta al bounding box del alfa, se filtra al objeto principal, se descontamina el borde, se centra en un lienzo de 1200 px con un 10 % de margen y se hornea una sombra suave |
| Formato guardado | **WebP con transparencia** (44–62 KB a 1200 px), con la sombra incluida como negro semitransparente. **El fondo lo pone la UI** según el tema, así que basta un solo archivo para los dos temas |
| UX | Opcional y reversible. Se conserva la imagen actual y se añade la versión estudio, con un conmutador «Modo estudio» por perfume. Siempre hay vista previa antes de aceptar |
| Respaldo | Si el modelo falla, tarda demasiado o la máscara sale vacía, se queda la imagen original. El modo estudio nunca bloquea el alta |

## 1. Modelos de recorte

«Vidrio» resume lo observado en la prueba práctica (punto 3) o lo que declara cada fuente. **Ningún modelo probado genera alfa parcial en el vidrio**: todos devuelven una máscara prácticamente binaria. El frasco sale opaco y conserva dentro lo que se veía a través del cristal (la mesa, por ejemplo). Para un catálogo es aceptable e incluso preferible, porque un vidrio con alfa parcial dejaría ver el marfil o el negro «a través» del frasco sin la refracción real. La propia página de BiRefNet avisa de que RMBG-2.0 «is not aware of transparency».

| Modelo | Licencia del código | Licencia de los pesos | Tamaño ONNX | Vidrio y objetos | ONNX | Veredicto |
|---|---|---|---|---|---|---|
| **U²-Netp** (u2netp) | Apache-2.0 (`xuebinqin/U-2-Net`) | No se declara aparte; el repositorio es Apache-2.0 | 4,6 MB fp32 (copia de rembg) | Bordes toscos y halos. Recorta el objeto correcto en 4/5 fotos | Sí (releases de rembg) | Respaldo ligero, posible en el navegador |
| U²-Net (completo) | Apache-2.0 | Igual que el anterior | 176 MB fp32 | No probado. Misma familia que u2netp, más preciso | Sí (rembg) | No compensa frente a BiRefNet_lite |
| **ISNet / DIS** (isnet-general-use) | Apache-2.0 (`xuebinqin/DIS`) | La página no declara licencia para los pesos. El dataset DIS5K tiene términos propios. La copia `onnx-community/ISNet-ONNX` está etiquetada **AGPL-3.0** (deriva de IMG.LY) | 176 MB fp32 · 88 MB fp16 · 44 MB int8 | **Fallo grave** en 1/5 fotos: de la caja de La Vie Est Belle solo recortó una letra «e». Bien en el resto | Sí (rembg, Apache; onnx-community, AGPL) | Descartado: no es fiable y la licencia de los pesos no está clara |
| **BiRefNet_lite** (Swin-T, 44 M parámetros) | MIT (`ZhengPeng7/BiRefNet`) | MIT (tarjeta de HF) | 224 MB fp32 · **114,5 MB fp16** | **El mejor junto con BEN2**: bordes limpios y siluetas exactas. Marca todos los objetos salientes, así que hay que filtrar (ver punto 4). Incluye el pulgar si una mano sujeta la caja | Sí (`onnx-community/BiRefNet_lite-ONNX`, MIT) | **Recomendado** |
| BiRefNet (Swin-L) / HR / dynamic / matting | MIT | MIT | 973 MB fp32 · 490 MB fp16 (general) | Mejor según el autor, pero demasiado grande | Sí | Demasiado grande para Vercel y para el móvil |
| **BEN2** (PramaLLC) | MIT | MIT | 223 MB (oficial) · 219 MB fp16 (onnx-community) | Calidad parecida a BiRefNet_lite y borde algo más suave. Incluye más parte de la mano. Es un 35 % más lento | Sí | Alternativa: no mejora y pesa el doble |
| RMBG-1.4 (BRIA, basado en IS-Net) | — | **No comercial**: «for non-commercial use», y el uso comercial exige acuerdo con BRIA | 176 MB · 88 MB fp16 · 44 MB int8 | No probado | Sí | Descartado por la licencia (mismo criterio que con las fotos NC) |
| RMBG-2.0 (BRIA, basado en BiRefNet) | — | **CC BY-NC 4.0**, acceso con formulario (gated) | 1.024 MB fp32 · 514 MB fp16 · 234 MB q4f16 | No probado. BRIA reconoce que no gestiona transparencias | Sí | Descartado por la licencia, el acceso y el tamaño |
| MODNet | Apache-2.0 | Apache-2.0 (`Xenova/modnet`) | 26 MB · 13 MB fp16 · 6,6 MB q8 | Es *portrait matting*: solo personas | Sí (transformers.js) | No sirve para frascos |
| InSPyReNet / transparent-background | MIT | No se declara aparte | No hay ONNX oficial. Los modelos están en un `model_zoo` y son de clase Swin-B | Buena reputación en DIS, no probado | No (habría que exportarlo) | Descartado por el coste de exportarlo y mantenerlo |
| SAM / SAM 2.1 | Apache-2.0 | Apache-2.0 | SAM 2.1 tiny y otros en onnx-community (datos externos) | Segmentación por clic, no automática. Máscara de baja resolución (256²) reescalada y bordes peores | Sí | Útil solo para «toca el frasco», no como recortador |
| MobileSAM · EfficientSAM · SlimSAM | Apache-2.0 | Apache-2.0 | SlimSAM: 23 MB + 17 MB fp32 (8,9 + 4,9 MB q8) | Igual que SAM | Sí (`Xenova/slimsam-77-uniform`) | Igual que SAM. No hace falta: el filtro de componentes del punto 4 resuelve la elección sin modelo extra |
| SAM 3 | Licencia propia (GitHub la marca NOASSERTION) | Propia | — | — | — | No evaluado |

## 2. Dónde ejecutarlo

### a) En el navegador (transformers.js 4.3.2 u onnxruntime-web 1.31.1)

- **WebGPU en iOS.** Viene activado por defecto desde Safari 26 (iOS, iPadOS, macOS y visionOS), según la tabla de implementación de gpuweb y web.dev. Chrome para iOS usa WebKit, así que hereda lo mismo. Los iPhone con iOS anterior a 26 no tienen WebGPU y caen a WASM.
- **BiRefNet en WebGPU.** La exportación ONNX estándar **no funciona bien** en el backend WebGPU de onnxruntime-web. Los `Concat` de hasta 1.024 entradas superan el límite de *storage buffers* por shader, el `Sum` variádico no tiene kernel WebGPU y su respaldo en CPU crea tensores de unos 784 MB que agotan el heap WASM de 4 GB (`std::bad_alloc`). Hay reexportaciones parcheadas de terceros (`runes/birefnet-lite-webgpu`, MIT): unos 700 ms por imagen en una RTX 4090 con Chrome. No hay datos en iOS.
- **WebKit en iOS** tiene incidencias abiertas con cargas largas de WebGPU: el bug 311598 (abierto) describe cuelgues en la cola en iOS 26.3.1 y crecimiento de memoria con transformers.js hasta cerrarse.
- **Memoria.** En CPU, BiRefNet_lite llegó a **8,2 GB de RSS** con el *arena* de memoria activado (punto 3). En WASM (máximo 4 GB) y con los límites de memoria de una pestaña de Safari en iPhone, el riesgo de que la pestaña se recargue a mitad del proceso es alto.
- **Descarga.** Son 114,5 MB la primera vez (BiRefNet_lite fp16). Se puede guardar en la Cache API (transformers.js lo hace por defecto), pero iOS puede vaciar el almacenamiento de una PWA que no se usa.
- **Resultado.** Solo u2netp (4,6 MB) es razonable en un iPhone, y su calidad no basta para un catálogo. BiRefNet_lite en el móvil exige una exportación parcheada sin garantías y una prueba en el dispositivo real. **No se recomienda.**

### b) En el servidor de Vercel (onnxruntime-node 1.31.1, MIT)

- **Plan Hobby:** 2 GB y 1 vCPU por función (fijo), 300 s de duración máxima, 250 MB descomprimidos por función, 4,5 MB de cuerpo y **4 h de Active CPU al mes** incluidas. Si se superan, el despliegue se pausa hasta 30 días.
- **Tamaño.** `onnxruntime-node` instala **294 MB** porque trae binarios de todas las plataformas: linux x64 son 46 MB (`libonnxruntime.so.1` de 47,5 MB más el *binding*), y win32 trae además DirectML. Hay que excluir de la traza todo lo que no sea `bin/napi-v6/linux/x64` con `outputFileTracingExcludes` y meter el modelo con `outputFileTracingIncludes` **solo en la ruta del estudio**. Estimación: 46 MB (ORT) + 114,5 MB (modelo) + unos 25 MB (sharp y libvips) + el runtime de Next ≈ **200–230 MB**. Cabe, pero justo, y hay que confirmarlo con `VERCEL_ANALYZE_BUILD_OUTPUT=1`. Plan B: descargar el modelo en el arranque en frío a `/tmp` desde Hugging Face, con la revisión fijada y el sha256 verificado. Vercel también ofrece *Large functions* (beta, hasta 5 GB), pero no conviene depender de una beta.
- **El modelo no puede ir en el repositorio:** 114,5 MB supera el límite de 100 MB por archivo de GitHub. Se descarga en `prebuild` con revisión y hash fijados:
  - repositorio `onnx-community/BiRefNet_lite-ONNX`, revisión `de15b22ba131738a16dff04aab8bdf8dc32e3ac1`, archivo `onnx/model_fp16.onnx`;
  - sha256 `d39b897ceb16ae654c1731f3dba0cf9b368d9cae74b5a57459b455cc8bfec402`, verificado sobre la descarga;
  - se ignora en git.
- **Memoria. Hay que desactivar el arena:** `enableCpuMemArena: false` y `enableMemPattern: false`. Con 1 hilo y el arena activado, BiRefNet_lite llegó a 8,2 GB de RSS, lo que superaría los 2 GB de Vercel. Desactivado, se quedó en unos 350–400 MB. RSS medido por muestreo cada 50 ms.
- **Tiempo.** Simulando 1 vCPU (`intraOpNumThreads: 1`): unos 9 s de carga del modelo en frío y unos **23 s de inferencia**, más alrededor de 0,5 s de composición. Una vCPU de Vercel puede ser más lenta que un núcleo de este i7: la estimación es de **30–60 s por foto**, dentro del límite de 300 s.
- **Coste.** Con unos 35–60 s de Active CPU por foto, las 4 h al mes alcanzan para **unas 240–400 fotos**. Sobra para un solo usuario, pero un «aplicar a toda la colección» necesita tope y cola.
- **Cuerpo de 4,5 MB.** No afecta: la función lee el original de Storage por su ruta, no lo recibe en la petición.
- **npm.** El `postinstall` de `onnxruntime-node` se bloquea con la configuración actual de npm (`install-scripts`), pero los binarios de CPU vienen dentro del paquete y funcionan sin él (comprobado).

### c) Librerías empaquetadas: @imgly/background-removal

- `@imgly/background-removal` 1.7.0 y `-node` 1.4.5: **AGPL-3.0** («free for use under the AGPL License»; para otras licencias hay que escribir a IMG.LY). Usa ISNet en tres variantes: `isnet` (unos 168 MB), `isnet_fp16` (unos 80 MB, la de por defecto) e `isnet_quint8` (unos 40 MB). Por defecto descarga el modelo y el WASM del CDN `staticimgly.com`. La versión `-node` ocupa 132 MB desempaquetada.
- **Qué implica la AGPL aquí.** El código cliente se *distribuye* a cada navegador, así que la AGPL obliga a ofrecer el código fuente de la obra combinada bajo AGPL. El repositorio es público pero **no tiene archivo LICENSE**, así que hoy está «todos los derechos reservados». Usar la librería obligaría a licenciar Esentzia (o al menos ese módulo y lo que lo enlaza) como AGPL-3.0. En el servidor, la AGPL exige además ofrecer el código a quien use el servicio por red. Para una app personal es manejable, pero obliga a cambiar la licencia del repositorio sin motivo. Además, su modelo es ISNet, que en la prueba falló de forma grave en 1 de 5 fotos. **Descartada.**
- rembg (MIT) es Python. No encaja en una función Node, aunque sus *releases* sirven como fuente de u2netp.

### d) APIs externas

- **remove.bg:** la URL de su API (`remove.bg/api`) redirige ahora a la documentación de Leonardo.AI con `utm_campaign=remove_bg_sunsetting`. El servicio se está retirando. La ayuda antigua hablaba de 50 previsualizaciones al mes por API a 0,25 MP. **No sirve.**
- **Photoroom:** clave sin tarjeta, «Test for free» y después 0,02 $ por imagen. La página de la API no dice si las imágenes se guardan o se usan para entrenar.
- **Clipdrop, PixelAPI y otras:** solo hay cifras de terceros que se contradicen. No se han verificado.
- **Problemas comunes:** se envía la foto del usuario a un tercero (privacidad, y habría que actualizar los textos legales), hace falta otra clave en el servidor, las cuotas gratuitas son pequeñas e inestables y se depende de un proveedor. **Descartadas** como camino principal.

### e) Complemento sin coste: el recorte nativo de iOS

iOS permite mantener pulsado el sujeto de una foto y elegir «Copiar» o «Compartir», lo que da un PNG con transparencia. El pipeline actual acepta PNG y sharp conserva el alfa al pasarlo a WebP. Basta con detectar que la imagen subida **ya trae transparencia** (`metadata().hasAlpha` y alfa no trivial) y pasarla directamente a la composición del estudio, sin modelo. Es el camino más barato y el de mejor calidad para quien lo conozca. Se recomienda añadirlo como atajo y explicarlo en una línea de ayuda.

## 3. Prueba práctica

**Fotos usadas** (las descargas respetan las licencias de las fuentes; las copias viven solo en el scratchpad y no se redistribuyen):

| Clave | Fuente | Licencia | Contenido |
|---|---|---|---|
| `sauvage` | Open Beauty Facts, EAN 3348901292276 (`front_en.3.full.jpg`) | CC BY-SA 3.0 | Caja negra sobre un escritorio desordenado |
| `lavieestbelle` | Open Beauty Facts, EAN 3605532612768 (`front_en.6.full.jpg`) | CC BY-SA 3.0 | Caja sujeta con la mano, 2765×3687 |
| `santal33` | Wikimedia Commons, «Le Labo Santal 33 in a 50 milliliter bottle.jpg» (vía Openverse) | CC BY 3.0 | **Frasco de vidrio** entre otros dos productos |
| `aventus` | Flickr 35154608906 (vía Openverse) | CC BY 2.0 | Frasco, caja y tarjeta juntos |
| `vidrio_museo` | Museums Victoria 249990 (vía Openverse) | CC BY | **Frasco de vidrio transparente** sobre un fondo liso |

Las tres fotos de OBF que salían en `docs/imagenes-fuentes.md` (Sauvage, BR540 y La Vie Est Belle) son **cajas**, no frascos. Por eso se añadieron tres fotos de vidrio de Openverse. BR540 se descargó pero no se usó.

**Tiempos de inferencia por foto** (sin contar el preprocesado ni el posprocesado, de 20 a 300 ms):

| Modelo | Archivo | Carga | 12 hilos | 1 hilo, arena activado | 1 hilo, arena desactivado |
|---|---|---|---|---|---|
| u2netp (320²) | 4,6 MB | 0,2 s | 0,23–0,30 s | 0,55 s · RSS 575 MB | — |
| ISNet general (1024²) | 179 MB | 0,6 s | 1,5–1,6 s | 3,4 s · RSS **1,77 GB** | 4,4–4,7 s · RSS 521 MB |
| BiRefNet_lite fp32 (1024²) | 224 MB | 5,6 s | 11–19 s | 18–20 s · RSS **8,25 GB** | 22–24 s · RSS 397 MB |
| BiRefNet_lite fp16 (1024²) | 114,5 MB | 8–9 s | 12,5–20,6 s | — | **23 s · RSS 347 MB** |
| BEN2 fp16 (1024²) | 219 MB | 1,6–2 s | 15,5–16,8 s | 26–27 s · RSS 4,56 GB | 32–33 s · RSS 546 MB |

- En CPU, BiRefNet_lite fp16 da **la misma máscara** que fp32 (error absoluto medio de 0,00–0,03 sobre 255, ningún píxel con más de un 25 % de diferencia) y ocupa la mitad. Va igual de rápido porque ORT convierte a fp32 internamente.
- **Composición** con sharp (recorte, filtro, descontaminación, sombra y WebP): 0,36–0,67 s por foto, y unos 2 s en la foto de 10 MP. En la implementación conviene reducir la entrada a 2048 px como máximo antes de empezar.

**Calidad observada** (hojas comparativas `_hoja_*.jpg`):

| Foto | u2netp | ISNet | BiRefNet_lite | BEN2 |
|---|---|---|---|---|
| sauvage | Bien, halo en la tapa | Bien | **Muy bien** | **Muy bien** |
| lavieestbelle | Aceptable, con el dedo | **Falla** (solo una «e») | Bien, incluye el pulgar | Bien, incluye más mano |
| santal33 (vidrio) | Bien, borde tosco | Bien, aísla el frasco central | **Muy bien**, marca los tres objetos | **Muy bien**, marca los tres objetos |
| aventus | Elige la caja | Elige la caja | Elige la caja (la mayor) | Elige la caja |
| vidrio_museo (vidrio) | Bien | Bien | **Muy bien** | **Muy bien** |

Conclusiones:

1. BiRefNet_lite y BEN2 son claramente mejores, y BiRefNet_lite pesa la mitad.
2. Ningún modelo decide qué objeto es «el frasco» cuando hay varios. Hace falta el filtro de componentes y, si hay ambigüedad, que el usuario elija (punto 5).
3. Las manos que sujetan el frasco se cuelan. Conviene un consejo en la UI: «apoya el frasco sobre una superficie lisa».

## 4. Composición «estudio» con sharp

Implementada y probada en `scripts/studio.mjs` (scratchpad). Pasos:

1. **Alfa limpio:** se reescala la máscara al tamaño de la foto, se aplican niveles (`linear`) que llevan por debajo del 15 % a 0 y por encima del 90 % a 255, y se desenfoca 0,6 px como antialias del borde. Sin los niveles, el velo de baja confianza del modelo aparecía como un rectángulo gris dentro del bounding box.
2. **Objeto principal:** componentes conexas sobre la máscara reducida a 256 px. Se queda la de mayor «área × centralidad», se dilata un poco (desenfoque y umbral) y se usa como puerta multiplicada por el alfa. Elimina los frascos vecinos de `santal33`.
3. **Descontaminación del borde:** donde el alfa es menor que 1, el color se sustituye por `blur(rgb·α) / blur(α)`. Así no se arrastra el color del fondo original al marfil.
4. **Recorte al bounding box** del alfa (umbral de 128).
5. **Lienzo cuadrado transparente** de 1200 px (igual que `MAIN_SIZE`), con un margen del 10 % por lado. El objeto se centra y se escala para ocupar el 80 % del lado mayor, sin ampliar nunca más de 2×.
6. **Sombra suave** horneada en negro:
   - (a) el alfa del objeto desenfocado (σ ≈ 1,8 % del lado), al 22 % de opacidad y desplazado un 1,2 % hacia abajo;
   - (b) una sombra de contacto elíptica bajo la base, al 28 %.
7. **Salida:** WebP con `quality: 82` y `alphaQuality: 90`, de 44 a 62 KB. Las vistas sobre marfil y negro se obtienen con `flatten({ background })`, igual que hará la UI con CSS.

Detalles útiles para la implementación:

- En sharp 0.35, una imagen *raw* de un canal sale con **3 canales** tras `blur` o `linear`. Hay que añadir `.toColourspace("b-w")` o `.extractChannel(0)` antes de `.raw()`. Este error producía la sombra rectangular.
- En tema oscuro la sombra negra casi no se ve. Es aceptable: el frasco destaca por contraste. Si se quiere relieve, la UI puede añadir un degradado radial sutil detrás de la tarjeta.
- La sombra de contacto deja una banda algo recta. Habría que ajustar su `stdDeviation` y el tamaño del SVG en la implementación.

**Por qué un WebP con transparencia y no un fondo neutro horneado:** con un solo archivo sirve para los dos temas y no hay que reprocesar si cambia la paleta. Ocupa lo mismo o menos (el fondo plano no cuesta bits, pero la versión doble sí), y `next/image` y Safari 14 o posterior muestran WebP con alfa sin problemas. Lo único que cambia en la UI: la tarjeta pone `bg-[var(--fondo)]` detrás de la imagen y el placeholder *blur* también se genera con alfa.

## 5. Recomendación y flujo

### Modelo y ejecución

- BiRefNet_lite fp16 en `onnxruntime-node`, dentro de un *route handler* o *server action* propio (`runtime = "nodejs"`, `maxDuration = 120`), con `serverExternalPackages: ["onnxruntime-node"]`. La traza de archivos debe ir acotada a esa ruta.
- La sesión ORT se crea una vez por instancia (memoizada) con `intraOpNumThreads: 1`, `enableCpuMemArena: false` y `enableMemPattern: false`.
- Variable `STUDIO_ENABLED`, desactivada por defecto en `.env.example`. Sin ella, la UI oculta el conmutador. Mismo criterio que `AI_PROVIDER = reglas`: lo gratis y sin riesgo primero.
- Atajo sin modelo: si la imagen subida ya trae alfa (recorte nativo de iOS), se compone directamente.

### Datos (migración)

- En `fragrances` y `wishlist`: `imagen_estudio_path`, `imagen_estudio_thumb_path` (ambas con `check` de carpeta `user_id/…` como las actuales), `imagen_estudio_blur` y `imagen_modo text check (imagen_modo in ('original','estudio')) default 'original'`.
- La RLS ya existente cubre las columnas nuevas, pero hay que **añadir una prueba**.
- Al borrar o sustituir la imagen se borran también los archivos de estudio. Hay que extender `lib/images/cleanup.ts`.
- La entrada del estudio es la imagen principal actual, ya recortada a cuadrado. Si el recorte cuadrado corta el frasco, conviene guardar también el original sin recortar (máximo 2048 px). Se puede dejar para más adelante.

### Flujo de UX

1. En la ficha o en el editor de imagen: botón «Modo estudio» con un indicador de progreso que tarda 30–60 s. La llamada no bloquea, así que el usuario puede seguir navegando.
2. **Vista previa antes y después** sobre el fondo del tema actual, con «Usar» o «Descartar».
3. Si el filtro encuentra **varios objetos grandes** (score del segundo de más del 40 % del primero), se muestran contornos y el usuario **toca el frasco**. El punto elige la componente, sin SAM.
4. Conmutador por perfume, original o estudio, reversible al instante porque ambos archivos se conservan.
5. Opcional más adelante: «Aplicar a toda la colección», en cola y con un tope mensual para no agotar las 4 h de Active CPU.
6. **Atribución:** con OBF y Openverse, la versión de estudio es una obra derivada. Hay que añadir «(fondo eliminado)» al texto de atribución, porque CC BY y BY-SA exigen indicar los cambios. Si se muestra en la **lista de deseos compartida** (pública), BY-SA exige que la derivada mantenga la misma licencia, cosa que ya se cumple si se muestran la licencia y el enlace.

### Riesgos

| Riesgo | Mitigación |
|---|---|
| La vCPU de Vercel es más lenta de lo medido (más de 60 s) | Hacer primero una prueba (tarea E0). Si supera los 120 s, usar u2netp en el servidor (0,5 s) como «modo rápido» o mover la inferencia a un *job* |
| La función supera los 250 MB | `outputFileTracingExcludes` para los binarios de otras plataformas. Si aun así no cabe, descargar el modelo a `/tmp` en frío (revisión y sha256 fijados) |
| Memoria por encima de 2 GB si alguien quita las opciones del arena | Fijarlas en el módulo, con un test que compruebe las opciones y un comentario que cite esta medición (8,2 GB) |
| Agotar las 4 h de Active CPU, con lo que Hobby se pausa 30 días | Rate limit por usuario y día, sin procesado automático en lote y con un contador visible |
| Selección del objeto equivocado (cajas, manos) | Filtro de componentes, elección por toque, vista previa obligatoria y consejo de encuadre |
| El vidrio conserva el fondo que se veía a través | Asumido. Es el comportamiento de todos los modelos probados. El matting (BiRefNet-matting, MIT) queda como mejora futura y no es prioritario |
| Términos del dataset DIS5K (los pesos de BiRefNet_lite se entrenaron con DIS-TR) | Los pesos se publican con licencia MIT y el uso es personal. Se documenta en el README |
| Hugging Face cambia o retira el archivo | Revisión fijada, sha256 verificado en `prebuild` y fallo explícito si no coincide |
| Licencia BY-SA en las derivadas compartidas | Texto de atribución con «(fondo eliminado)», más licencia y enlace visibles |

### Estimación para el plan

| Id | Tarea | Depende de | Agente | Tamaño |
|---|---|---|---|---|
| E0 | Prueba en Vercel Preview: ruta temporal con ORT y el modelo, que mida el tamaño de la función (`VERCEL_ANALYZE_BUILD_OUTPUT`), el arranque en frío, la inferencia y la memoria. Decide si el modelo va empaquetado o a `/tmp` | — | architect | S |
| E1 | Migración con las columnas de estudio y `imagen_modo`, más prueba de RLS. Tipos y esquemas Zod | E0 | architect | S |
| E2 | `lib/images/segment.ts`: sesión ORT memoizada, pre y posprocesado, descarga del modelo en `prebuild` con sha256 y `next.config` (traza, `serverExternalPackages`) | E0 | architect | M |
| E3 | `lib/images/studio.ts`: composición (adaptar `studio.mjs`), detección de alfa propio y tests con una máscara de prueba | — | feature-dev | M |
| E4 | Server action `generarEstudio`: Zod, sesión, propiedad, lectura de Storage, guardado, limpieza, rate limit y `maxDuration` | E1, E2, E3 | architect | M |
| E5 | UI: conmutador, progreso, vista previa antes y después, elección por toque con varios objetos, fondo por tema en tarjetas y ficha | E4 | feature-dev | M |
| E6 | Atribución «(fondo eliminado)», `cleanup.ts`, `.env.example` (`STUDIO_ENABLED`), README con la decisión y la licencia del modelo | E4 | boilerplate | S |
| E7 | Revisión de la fase | E5, E6 | reviewer | S |

Dependencia nueva: solo `onnxruntime-node` (MIT). Se justifica porque es el runtime oficial de ONNX y no hay alternativa en JS puro con este rendimiento. El modelo no es una dependencia de npm: es un artefacto descargado y verificado.

## Archivos de la prueba (scratchpad, fuera del repositorio)

Carpeta base: `C:\Users\MSI_020\AppData\Local\Temp\claude\054d74fc7f0eb1e1\b762765c-2476-4a9d-aec1-01016cabf505\scratchpad\estudio\`

- `scripts\segment.mjs`: inferencia de los 5 modelos y máscaras.
- `scripts\studio.mjs`: composición estudio y hojas comparativas.
- `scripts\bench1.mjs` y `scripts\bench1_noarena.mjs`: medidas con 1 hilo y RSS.
- `out\_galeria_birefnet_lite.jpg`: las 5 fotos en estudio, sobre marfil y sobre negro.
- `out\_hoja_<foto>.jpg`: comparativa original | máscara | marfil | negro por modelo.
- `out\<modelo>\<foto>_estudio.webp`, `_marfil.png`, `_negro.png` y `_mask.png`.
- `out\_detalle_santal33_borde.png`: detalle del borde y la sombra.

## Fuentes

- BiRefNet: https://github.com/ZhengPeng7/BiRefNet · https://huggingface.co/ZhengPeng7/BiRefNet_lite · https://huggingface.co/onnx-community/BiRefNet_lite-ONNX
- Problemas de BiRefNet en WebGPU: https://huggingface.co/runes/birefnet-lite-webgpu
- BEN2: https://huggingface.co/PramaLLC/BEN2
- U²-Net: https://github.com/xuebinqin/U-2-Net · DIS/ISNet: https://github.com/xuebinqin/DIS · rembg: https://github.com/danielgatis/rembg
- RMBG: https://huggingface.co/briaai/RMBG-1.4 · https://huggingface.co/briaai/RMBG-2.0
- MODNet: https://github.com/ZHKKKe/MODNet · InSPyReNet: https://github.com/plemeri/InSPyReNet
- SAM, MobileSAM, EfficientSAM y SAM 2: repositorios de GitHub (licencias consultadas por la API) · SlimSAM: https://huggingface.co/Xenova/slimsam-77-uniform
- IMG.LY: https://github.com/imgly/background-removal-js (README y licencia en unpkg, `@imgly/background-removal@1.7.0`)
- WebGPU en Safari 26: https://github.com/gpuweb/gpuweb/wiki/Implementation-Status · https://web.dev/blog/webgpu-supported-major-browsers · WebKit bug 311598: https://bugs.webkit.org/show_bug.cgi?id=311598
- transformers.js WebGPU: https://huggingface.co/docs/transformers.js/en/guides/webgpu
- Vercel: https://vercel.com/docs/functions/limitations · https://vercel.com/docs/functions/usage-and-pricing · https://vercel.com/docs/limits
- Photoroom: https://www.photoroom.com/api/remove-background · remove.bg (redirección a Leonardo.AI): https://www.remove.bg/api
