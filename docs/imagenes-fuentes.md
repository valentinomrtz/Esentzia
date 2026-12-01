# Fuentes de imágenes de perfumes (tarea B0)

Investigación del 1 de diciembre de 2026. Los términos se han leído en sus páginas actuales y las búsquedas de cobertura se han hecho contra las APIs reales ese mismo día. No se ha hecho scraping de ningún sitio.

**Objetivo.** Al añadir un perfume, proponer automáticamente una foto del frasco que el usuario acepta o cambia. La foto aceptada pasa por el pipeline actual (`lib/images/**`: validación, recorte cuadrado con sharp, WebP, Storage privado `fragrance-images/{user_id}/…`) y se guarda su atribución en `imagen_atribucion` (300 caracteres como máximo, ya existe en `fragrances` y `wishlist`).

**Condición previa.** Solo vale una fuente cuyos términos permitan **guardar** la imagen, porque el pipeline la recorta y la guarda en Storage. Una fuente que solo permita hotlink obligaría a crear otro camino (guardar la URL y mostrarla desde el dominio ajeno), y esa URL caducaría.

**Nota sobre el recorte.** `lib/images/process.ts` hace un recorte cuadrado centrado (`fit: "cover"`). Eso cuenta como modificación, así que se descartan las licencias **ND** (sin obras derivadas). Las licencias **NC** (no comercial) serían compatibles con un uso personal, pero se descartan también para no depender de esa interpretación.

## Pruebas de cobertura (5 perfumes)

| Fuente | Sauvage (Dior) | Baccarat Rouge 540 | Santal 33 | La Vie Est Belle | Aventus (Creed) | Total |
|---|---|---|---|---|---|---|
| Wikidata, propiedad P18 | ficha sin P18 | ficha Q132891076, sin P18 | ficha Q104876384, sin P18 | ficha Q65151692, sin P18 | ficha Q24886336, sin P18 | **0/5** |
| Wikimedia Commons (búsqueda de archivos) | solo la caja: «Dior Sauvage Verpackung.jpg», CC BY-SA 4.0 | no | sí: «Le Labo Santal 33 in a 50 milliliter bottle.jpg», CC BY 3.0 | no | no | **1/5** (2/5 si vale la caja) |
| Openverse (Commons, Flickr y otros), solo CC0, PDM, BY y BY-SA | no (solo fotos de eventos) | no | sí (la misma foto de Commons) | dudoso (foto de Galeries Lafayette) | sí: Flickr, CC BY 2.0 y PDM | **2/5** |
| Open Beauty Facts | sí: EAN 3348901292276, foto frontal | sí: EAN 3700559603116 | no | sí: EAN 3605532612768 y otros | no | **3/5** |
| Open Products Facts | no | no | no | no | no | **0/5** |
| **Open Beauty Facts + Openverse** | OBF | OBF | Openverse | OBF | Openverse | **5/5** |

Otros datos medidos:
- Wikidata tiene 409 elementos de tipo «perfume» (Q131746) y solo 21 con imagen P18.
- Open Beauty Facts tiene 459 productos en la categoría `en:perfumes`, aunque hay más perfumes sin categorizar (la búsqueda de texto los encuentra). Cubre bien las marcas de gran distribución, que tienen código de barras y fotos de usuarios. Las marcas nicho (Le Labo, Creed) no aparecen.
- Amazon, Awin, Fragella y los buscadores no se han podido probar: piden credenciales o aprobación, o ya no admiten clientes nuevos. Sus estimaciones de cobertura figuran en cada sección y no se han medido.

## Candidatas

### 1. Open Beauty Facts (OBF)

- **Coste:** gratis y sin clave.
- **Cobertura:** 3/5. Es buena para perfumes de perfumería comercial (Dior, Lancôme, MFK) y mala para los nicho. La API también permite buscar por código de barras (EAN), lo que abre la opción de escanear la caja.
- **Guardar o hotlink:** se puede guardar. Las imágenes son CC BY-SA, se pueden descargar del servidor y la propia OBF lo documenta.
- **Atribución exigida:** hay que mencionar la licencia y atribuir a Open Beauty Facts con un enlace, a la página del producto cuando se trate de un producto concreto: «mention the licence and to attribute the authorship to Open Food Facts with a link». También hay que mostrarla en la interfaz: «Clearly attribute Open Beauty Facts in your app or website UI».
- **Licencia:** base de datos ODbL, contenidos DbCL e imágenes «Creative Commons Attribution ShareAlike» (enlaza a la versión 3.0). Las obras derivadas «must be shared under the same conditions».
- **Límites de uso:** son los publicados para la API de Open Food Facts, que comparte servidor con OBF: 15 peticiones por minuto e IP para leer productos y 10 por minuto para búsquedas. Pasarse puede acabar en un bloqueo de IP. Exige un User-Agent propio con el formato `AppName/Version (contacto)` y desaconseja usar la búsqueda para «search-as-you-type». En `/data` también pide «1 API call = 1 real scan by a user» y avisa de que el scraping se bloquea.
- **Riesgo legal: bajo.** La licencia cubre la foto, pero OBF advierte que el envase puede tener «graphical elements subject to copyright or other rights» y marcas. En una app privada de un solo usuario, que muestra el frasco de un perfume que el usuario posee, el riesgo es mínimo. El ShareAlike solo obliga si la imagen recortada se redistribuye, y aquí vive en un bucket privado.
- **Riesgo de calidad:** las fotos las hacen los usuarios (a veces es la caja o sale torcida) y hay duplicados por tamaño (50 ml, 100 ml).
- **Términos:** https://world.openbeautyfacts.org/terms-of-use · https://world.openbeautyfacts.org/data · límites de la API: https://openfoodfacts.github.io/openfoodfacts-server/api/

### 2. Open Products Facts

- La misma licencia y API que OBF, pero no ha dado ningún resultado de perfume (0/5). Las búsquedas devuelven suavizantes y detergentes. **Se descarta.**

### 3. Wikimedia Commons y Wikidata (P18)

- **Coste:** gratis y sin clave.
- **Cobertura:** P18 da 0/5, y casi ningún perfume en Wikidata tiene imagen. La búsqueda directa en Commons da 1/5, más la caja de Sauvage.
- **Guardar o hotlink:** se puede guardar. Cada archivo tiene su licencia (CC0, CC BY, CC BY-SA…) y no hace falta pedir permiso. El hotlink es posible, pero Commons lo desaconseja: «is not recommended».
- **Atribución exigida:** depende del archivo. Hay que citar al autor real («it is the content creator who must be credited»), la licencia con su enlace y, en BY-SA, mantener la misma licencia en las derivadas. La API (`prop=imageinfo&iiprop=extmetadata`) devuelve `Artist`, `LicenseShortName`, `LicenseUrl` y `AttributionRequired`, así que la atribución se puede generar sola.
- **Límites:** User-Agent descriptivo con contacto obligatorio. Sin él la petición puede fallar con un 403.
- **Riesgo legal: bajo.** Commons avisa de que la licencia no cubre marcas ni derechos de imagen: «Other restrictions may apply». La Fundación tampoco garantiza que la licencia sea correcta.
- **Términos:** https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia · https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy

### 4. Openverse (agregador de imágenes con licencia CC: Commons, Flickr y otros)

- **Coste:** gratis. Sin registro tiene un límite de 100 peticiones por minuto y 1.000 al día (medido en las cabeceras `x-ratelimit-*`). Con registro OAuth los límites son mayores.
- **Cobertura:** 2/5 con licencias reutilizables (Santal 33 y Aventus). Añade Flickr, que tiene más fotos de frascos que Commons, pero también más ruido: con «Dior Sauvage» salen fotos de eventos de la campaña.
- **Guardar o hotlink:** se puede guardar si la licencia lo permite. Se puede filtrar con `license=cc0,pdm,by,by-sa`.
- **Atribución exigida:** la de cada licencia. La API devuelve un campo `attribution` ya redactado, además de `creator`, `license_url` y `foreign_landing_url`.
- **Riesgo legal: bajo a medio.** Openverse «does not verify its licensing status», y el usuario es «responsible for independently verifying» sus derechos. En Flickr existe el riesgo de que alguien publique como CC una foto ajena (por ejemplo, una foto de prensa). Este riesgo se reduce porque el usuario aprueba cada imagen y se guarda el enlace a la página de origen.
- **Términos:** https://docs.openverse.org/terms_of_service.html (vigentes desde el 5 de mayo de 2022).

### 5. Amazon (Creators API, sucesora de PA-API)

- **Coste:** gratis, pero exige ser Amazon Associate y tener credenciales de la Creators API.
- **Cobertura estimada:** muy alta (5/5 probable), aunque no se ha podido probar.
- **Guardar o hotlink:** **solo hotlink.** «You will not store or cache Product Advertising Content consisting of an image, but you may store a link … for up to 24 hours». La documentación de la API fija un TTL de 1 día para Images.
- **Condiciones:** cada uso debe enlazar a la ficha de Amazon con el enlace de afiliado. La app debe tener «the principal purpose of advertising» y servir «solely to send end users and sales to an Amazon Site». Si no, Amazon bloquea el acceso: «will be blocked from accessing Creators API». Una app diseñada para móvil necesita «express prior written approval». También prohíbe usar el contenido para entrenar modelos.
- **Riesgo legal: alto** para este proyecto. Esentzia es una app privada de colección, no un sitio publicitario, así que incumpliría la finalidad exigida, y además el pipeline guarda las imágenes.
- **Términos:** https://affiliate-program.amazon.com/help/operating/policies · https://affiliate-program.amazon.com/creatorsapi/docs/en-us/concepts/best-programming-practices
- **Se descarta.**

### 6. Redes de afiliados (Awin: Douglas, Sephora UK; CJ: Notino; Rakuten: Sephora US)

- **Coste:** registrarse es gratis, pero cada tienda tiene que aprobar al afiliado, y para eso hace falta un sitio web promocional real.
- **Cobertura estimada:** alta en los feeds de producto de Douglas y Notino, con imagen y EAN. No se ha podido probar sin cuenta aprobada.
- **Guardar o hotlink:** los términos de editor de Awin clasifican las imágenes como «Advertiser Materials» con licencia para promocionar al anunciante. Awin ofrece su propio servicio de redimensionado y caché (`awin_image_url`, `awin_thumb_url`), lo que apunta al hotlink. Por ejemplo, el programa de Sephora en Awin limita el uso a «the materials and promotions made available through the Awin platform». No se ha encontrado ninguna cláusula que permita re-alojar las imágenes fuera de un uso promocional, y los términos concretos de cada tienda solo se ven con cuenta aprobada.
- **Riesgo legal: medio a alto.** Usar el feed para ilustrar una colección privada, sin enlaces de afiliado que promocionen la tienda, se sale del propósito del programa.
- **Términos:** https://www.awin.com/docs.awin.com/Legal/Publisher+Terms/2025/EN-(UK)_Awin-Ltd-Publisher-terms_August-2025.pdf · https://help.awin.com/developers/docs/product-feed-publisher
- **Se descarta.**

### 7. APIs de perfumes

- **Fragella.** Planes: Free de 0 $ (20 peticiones al mes), Basic de 12 $ al mes (5.000), Pro de 49 $ al mes (20.000) y pago por uso a 0,005 $ por petición más 2 $ al mes. Sirve las imágenes de frascos desde su CDN. Sus términos (actualizados el 4 de mayo de 2026) incluyen las «images» en su propiedad intelectual protegida, solo conceden una licencia «limited, non-exclusive, non-transferable, non-sublicensable, revocable» para operar aplicaciones y prohíben «Cache or store large portions of the API data». No mencionan ni el hotlink ni la atribución, y no hay ninguna cláusula que permita re-alojar las imágenes. **Se mantiene el criterio actual: no se guardan.** El hotlink no está prohibido de forma expresa, pero tampoco autorizado, gastaría cuota y la URL quedaría fuera de nuestro control. Riesgo: medio. Términos: https://api.fragella.com/terms-of-use.html · https://api.fragella.com/
- **Scento:** no da imágenes. Es lo que ya se usa.
- **Parfumo:** no tiene API pública ni términos para desarrolladores.
- **ParfumDB, FragDB, Fraganty y Fragrance API (RapidAPI):** sus datos se declaran derivados de Fragrantica o Parfumo. FragDB publica su dataset bajo CC BY-NC 4.0 sin aclarar los derechos de las imágenes, y tiene un aviso DMCA abierto en Hugging Face. Fragrantica solo permite el acceso programático con un acuerdo escrito. Estas APIs heredan el problema de origen que CLAUDE.md prohíbe. **Riesgo alto. Se descartan.** La comparativa de Scento (https://www.scento.com/developers/perfume-apis-compared.md) no indica la licencia de imágenes de ninguna.

### 8. Buscadores de imágenes con API

- **Bing Search API:** retirada el 11 de agosto de 2025 (https://learn.microsoft.com/en-us/lifecycle/announcements/bing-search-api-retirement).
- **Google Custom Search JSON API:** no admite clientes nuevos y se cierra el 1 de enero de 2027 (https://developers.google.com/custom-search/v1/overview).
- **Brave Search API:** su sección 3(b)(i) prohíbe «store, cache, or create a database of Search Results», salvo el almacenamiento transitorio, y las imágenes son «Third-Party Content» con derechos de sus dueños (https://api-dashboard.search.brave.com/terms-of-service).
- En todos los casos el buscador no concede derechos sobre la imagen encontrada. **Se descartan como fuente automática.** El botón actual «Buscar imagen» (`lib/config/image-search.ts`) sigue siendo válido: abre el buscador en el navegador y el usuario decide qué subir.

### 9. Otras opciones valoradas

- **Webs y kits de prensa de las marcas:** no tienen API, y extraer sus imágenes sería scraping. Se descartan.
- **Flickr API directa:** pide clave y su cobertura ya llega a través de Openverse, así que no aporta nada.
- **Foto del usuario:** ya existe (cámara o galería), no tiene riesgo y es la opción final siempre disponible.

## Resumen comparativo

| Fuente | Coste | Cobertura (5 pruebas) | Guardar en Storage | Atribución | Riesgo |
|---|---|---|---|---|---|
| **Open Beauty Facts** | gratis | 3/5 (comercial) | **sí** (CC BY-SA) | OBF + licencia + enlace | bajo |
| **Openverse** | gratis | 2/5 (nicho) | **sí** (con filtro de licencia) | autor + licencia + enlace | bajo a medio |
| Commons / Wikidata | gratis | 0–1/5 | sí | autor + licencia | bajo |
| Open Products Facts | gratis | 0/5 | sí | OPF + licencia | bajo |
| Amazon Creators API | gratis con condiciones | ~5/5 (estimada) | **no**, hotlink de 24 h | enlace de afiliado obligatorio | alto |
| Awin, CJ y Rakuten | aprobación | alta (estimada) | no consta | uso promocional | medio a alto |
| Fragella | 0–49 $ al mes | alta (estimada) | **no** | — | medio |
| APIs derivadas de Fragrantica o Parfumo | variable | alta | no | — | alto |
| Bing, Google y Brave | retirados o prohibido guardar | — | no | — | alto |

## Recomendación

- **Principal: Open Beauty Facts.** Es gratis, no pide clave, su licencia permite guardar las imágenes y es la que más acierta con perfumes comerciales. También permite buscar por EAN, lo que abre la puerta a escanear la caja más adelante.
- **Respaldo: Openverse**, filtrado a `cc0,pdm,by,by-sa`. Cubre perfumes nicho con fotos de Commons y Flickr y devuelve la atribución ya redactada.
- **Juntas cubren 5/5** de las pruebas. Si ninguna encuentra nada, se mantienen la subida manual y el botón «Buscar imagen».
- **Fragella** sigue solo como fuente de datos, nunca de imágenes.

## Cómo encajaría en el flujo actual (para B1)

1. **Proveedor nuevo `lib/providers/images/`** (solo servidor), con la interfaz `buscarImagen({ marca, nombre, ean? }) → Propuesta[]`. Cada propuesta lleva `{ fuente: "openbeautyfacts" | "openverse", url, miniatura, ancho, alto, licencia, licenciaUrl, autor, paginaOrigen, atribucion }` y se valida con Zod, tanto lo que devuelven las APIs como lo que se envía al cliente.
   - **OBF:** primero `GET /api/v2/product/{ean}` si hay EAN. Si no, `GET /cgi/search.pl?search_terms=<marca nombre>&json=1&fields=code,product_name,brands,image_front_url`, con un filtro de relevancia que exija que la marca coincida.
   - **Openverse:** `GET /v1/images/?q=<marca nombre>&license=cc0,pdm,by,by-sa`. Se descartan los resultados con `mature`, los menores de 200 px (`MIN_IMAGE_SIDE`) y los que no incluyan la marca o el nombre en el título o las etiquetas.
   - **Comunes a ambas:** User-Agent propio con contacto (`Esentzia/x.y (url-del-repo)`), sin datos personales; caché de las respuestas para no repetir búsquedas; tiempo de espera corto; y respeto de los límites (OBF 10 búsquedas por minuto, Openverse 1.000 al día).
   - **Variable `IMAGE_PROVIDER`:** valores `obf,openverse` (por defecto) o `none`, en `.env.example`. No necesita claves.
2. **En el formulario de alta** (`components/fragrance/ImagePicker.tsx`), después de elegir el perfume en Scento o Fragella se llama a una server action que devuelve una o varias propuestas. La interfaz muestra la miniatura con su atribución y los botones «Usar esta foto», «Ver otra» y «Subir la mía». No se guarda nada hasta que el usuario acepta.
3. **Al aceptar**, el servidor vuelve a pedir la propuesta por su id (no fía la URL que mande el cliente, y comprueba que el dominio está en la lista blanca: `images.openbeautyfacts.org`, `upload.wikimedia.org`, `live.staticflickr.com`…). Después usa el pipeline actual, `fetchRemoteImage`, que ya incluye la protección SSRF, seguido de `assignImage`, con `imagen_origen = 'proveedor'` e `imagen_atribucion` con un texto breve. Ejemplos: «Foto: Open Beauty Facts (CC BY-SA 3.0)» o «Foto: alan abdulkadir Sae'd, Flickr (CC BY 2.0)».
4. **Atribución visible:** el pie de la imagen en la ficha y la página `/creditos` muestran el texto con enlaces a la licencia y a la página de origen. Hará falta guardar esa URL: o una columna nueva `imagen_fuente_url`, o un formato estructurado en `imagen_atribucion`. Es una migración pequeña. Como el recorte es una obra derivada, se mantiene la licencia original (BY-SA si procede), y la imagen no sale del bucket privado.
5. **Si la API falla o no hay resultados,** no se muestra ninguna propuesta y el flujo sigue como hoy: subir, pegar URL o «Buscar imagen».

## Riesgos pendientes

- **Calidad variable:** en OBF puede salir la caja en vez del frasco, y Openverse trae ruido. Se mitiga porque el usuario siempre acepta la foto, y con el filtro de relevancia.
- **Licencias mal declaradas** por terceros, sobre todo en Flickr. Se mitiga guardando el enlace de origen y quitando la imagen si alguien la reclama.
- **Marcas y diseño del envase:** las licencias CC no los cubren. El riesgo es aceptable en una app privada de un solo usuario y aumentaría si la app se hiciera pública o se compartieran fichas (B3).
- **Límites de OBF** (10 búsquedas por minuto): no permiten buscar mientras se escribe. Solo se busca al confirmar el perfume.
- **ShareAlike y la función de compartir (B3):** si una ficha compartida incluye una imagen BY-SA, hay que mostrar la atribución y la licencia también en la vista compartida.
