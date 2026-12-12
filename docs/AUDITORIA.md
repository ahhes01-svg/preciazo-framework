# Auditoría del frontend actual y plan de migración

Fecha: 10 dic 2026. Sitio actual: repositorio `preciazo-peru` (https://preciazo-peru.vercel.app).

## 1. Cómo está hecho hoy

| Capa | Qué es | Dónde |
|---|---|---|
| Página base | Aplicación React **ya compilada** (sin código fuente) | `public/_next/static/chunks/page-Lc7aEB_D.js` |
| Parches | 79 reemplazos de texto sobre ese archivo compilado (71 con nombre + bloques) | `scripts/patch-frontend.js` |
| Scripts propios | 9 archivos JS sin framework, unas 2,600 líneas, que se montan encima de React | `public/*.js` |
| Estilos | Un CSS propio con tokens estilo Apple, que también pisa clases del compilado | `public/tema-apple.css` |
| HTML inicial | Debe coincidir con lo que dibuja React, o aparece el error #418 | `public/index.html` |
| Servidor y API | Node sin dependencias; motor del comparador; Neon Postgres | `server.js`, `engine/` |

**Problema de fondo:** cada cambio en el buscador o en los resultados es un reemplazo de texto en
código minificado. Es frágil (un cambio de forma rompe el parche), difícil de probar y causa
desajustes con el HTML inicial (#418).

## 2. Parches por sección (`scripts/patch-frontend.js`)

| Sección | Parches | Ejemplos |
|---|---|---|
| Buscador y resultados | ~40 | orden por coincidencia, grupos de resultados, insignias, tarjeta («Ir», «Detalles», «Monitorear»), siluetas de carga, búsqueda desde la URL, incluir el producto elegido, precio sospechoso |
| Monitoreados | 16 | foto, precio objetivo, historial, cambio con flecha, «más barato en otra tienda», confirmar al quitar, avisos dentro de la tarjeta |
| Cupones | 9 | estado vigente, vencimiento, filtros por tienda y tipo, «Para todos», botón actualizar |
| Cabecera y navegación | ~8 | marca, enlaces, sección Descuentos en el menú, ícono, data-nav |
| Portada | ~2 | titular y descripción (también en el HTML inicial) |

## 3. Scripts propios (`public/*.js`)

| Archivo | Líneas | Qué hace | Se reemplaza en |
|---|---|---|---|
| `cupones.js` | 6 | Datos de cupones generados desde `config/cupones.json` | Etapa 1 (Cupones) |
| `categorias.js` | 849 | Toda la sección Descuentos: árbol, filtros, pestañas, tarjetas, rutas `/descuentos/…` | Etapa 2 (Descuentos) |
| `alertas.js` | 203 | Avisos de Monitoreados, precio objetivo, confirmación al quitar, `__pzIncluir` | Etapa 3 (Monitoreados) |
| `cuenta.js` | 263 | Inicio de sesión con Google y menú de la cuenta | Etapa 3 |
| `portada.js` | 622 | Sugerencias, «Dónde se ahorra más hoy», categorías de la portada | Etapa 4 (Comparar) |
| `resultados.js` | 412 | Animación de resultados, límite de 25, producto elegido, tarjeta fija, botones de capacidad | Etapa 4 |
| `buscador-nav.js` | 72 | Buscador en la barra superior | Etapa 4 |
| `rutas.js` | 100 | Una dirección por sección sin recargar | Desaparece: Next.js tiene rutas propias |
| `errores.js` | 77 | Envía errores del navegador a `/api/client-error` | Etapa 0 (base) |

## 4. API que usa el frontend (todas se mantienen)

| Ruta | Para qué | Nota |
|---|---|---|
| `GET /api/search?q=&stream=1` | Resultados que llegan tienda por tienda (NDJSON) | Con `&incluir=tienda:id` desde «Comparar» |
| `GET /api/search?q=&warm=popular` | Precarga de búsquedas populares | Caché compartida |
| `GET /api/categorias`, `GET /api/categoria` | Árbol y listado de Descuentos | Ya se usa en este repo (`src/lib/api.ts`) |
| `GET /api/disponible?ref=` | ¿El producto elegido sigue a la venta? | |
| `GET /api/portada` | «Dónde se ahorra más hoy» | |
| `GET/POST /api/products`, `/api/refresh` | Monitoreados (listar, agregar, quitar, actualizar) | Necesita la cookie de la cuenta |
| `/api/auth/*` | Inicio de sesión con Google | Cookie de sesión: ver «Riesgos» |
| `GET /api/cupones` | Lista de cupones | Publicada (PR #67 de preciazo-peru) |
| `GET /api/coupons` | Estado por fechas de cada cupón | No se usa (ver Cupones) |
| `POST /api/client-error`, `/api/evento` | Registro de errores y eventos | |

## 5. Orden de migración (de menor a mayor riesgo)

0. **Base** (este commit): Next.js + TypeScript, cabecera, rutas iguales al sitio actual, cliente
   tipado de la API, pruebas y CI. Las secciones no migradas enlazan al sitio actual.
1. **Cupones** — ✅ migrado (10 dic; medidas, etiquetas con ícono y botón «Actualizar» como el
   actual, 11 dic). Diferencia a propósito: el actual muestra «Verificando…» y una «Última
   comprobación» a las «12:00 p. m.», pero `/api/coupons` solo compara las fechas de vigencia de
   `config/cupones.json` (la revisión de cada cupón es manual) y la hora es fija. Aquí cada cupón
   sale «Vigente» de entrada (la API ya filtra los vencidos), se muestra «Lista revisada el …» sin
   hora inventada y «Actualizar» vuelve a pedir la lista: misma lista (38 cupones), filtros por tienda y tipo con
   cantidades, copiar código, vencimiento y fuente. Usa `/api/cupones` del sitio actual (PR #67 de
   preciazo-peru); mientras no esté publicada, lee la misma lista de `/cupones.js`. Comparado con
   el sitio actual en escritorio y móvil.
2. **Descuentos** — ✅ migrado (10 dic): `/descuentos/<grupo>/<sub>` con menú de categorías,
   pestañas (Bajaron / De las tiendas / Subieron), filtros de descuento, precio, tienda y marca,
   filtros activos, «Mostrar más», hojas de Categoría y Filtros en celular y la misma tarjeta
   (según la tienda / según Preciazo, sello de precio más bajo, colores, «También en», Comparar).
   Cambios pedidos por el dueño (11 dic): «Bajaron de precio» muestra primero lo que bajó en el
   último recorrido, luego lo del día anterior, etc. (dentro de cada día, el orden del sitio
   actual; la lista se pide entera —hasta 300— y se ordena aquí, porque la API no ordena por
   fecha; las 3 primeras páginas se piden a la vez y la página se ve al instante con la silueta de
   las tarjetas mientras llega la lista). La fecha de la tarjeta es corta: «hoy» o «desde el 9 dic.» (sigue igual desde entonces;
   el detalle va al pasar el mouse y para lectores de pantalla). «Comparar» muestra su texto solo
   si la tarjeta tiene ancho (antes se cortaba entre 1024 y 1300 px, también en el actual).
   Misma dirección y mismas reglas que `categorias.js` (incluida la pestaña por defecto desde el
   17 dic); la lista llega armada desde el servidor. Estilos copiados de `tema-apple.css` con
   postcss a `src/features/descuentos/descuentos.css`. `/descuentos` y
   `/descuentos/<grupo>` redirigen como en el sitio actual. Comparado en escritorio y móvil: mismos
   totales que `/api/categoria` (542; bajaron 93; 50 % 45; + Oechsle 30; + S/ 500–1000 14).
   «Comparar» abre el comparador de este sitio con el producto elegido resaltado y la tarjeta fija
   «El que elegiste».
3. **Monitoreados y cuenta** — ✅ migrado (10 dic): lista de la cuenta con resumen, precio objetivo
   (sugerencias −5/10/15/20 %, quitar), actualizar uno o todos, quitar con confirmación propia,
   historial con gráfica (30/90/180 días), «más barato en otra tienda» y avisos nuevos desde la
   última visita. Cuenta en la cabecera (Iniciar sesión / menú con cerrar sesión y eliminar
   cuenta) y la ventana que pide entrar al abrir Monitoreados o Cupones sin sesión, como hoy.
   **Sesión:** las cookies (`pz_session`, `pz_uid`) las pone el sitio actual, pero como `/api`
   pasa por este dominio quedan guardadas aquí; no hace falta compartir cookies entre dominios.
   Para que Google acepte el inicio de sesión hay que registrar en Google Cloud la dirección de
   vuelta `https://preciazo-framework.vercel.app/api/auth/google/callback` (y la del dominio
   final cuando se compre). Diferencia: sin sesión se muestra «Inicia sesión para ver lo que
   monitoreas» en vez de una lista vacía. Comparado en local contra el sitio actual (mismos datos).
   «Monitorear» y «Agregar enlace» funcionan desde el comparador. El menú muestra el número de
   avisos nuevos junto a «Monitoreados» (como `alertas.js`) y se limpia al abrir la sección.
4. **Comparar** — ✅ migrado (10 dic):
   - **Marco del sitio** igual al actual: cabecera (logo, buscador fuera de Comparar, modo oscuro
     con la misma clave `precioalerta:theme`, «Agregar enlace», cuenta), menú lateral (cajón en
     celular; replegado a íconos en Descuentos) y pie.
   - **Portada**: titular, saludo con sesión, buscador, lo más buscado, carrusel de tiendas, aviso
     de fechas y «Dónde se ahorra más hoy». El ranking llega armado desde el servidor (antes se
     calculaba en el navegador).
   - **Resultados**: búsqueda por partes (`/api/search?stream=1`) con barra de avance, cifras,
     «Comparar el mismo producto entre tiendas», filtros (tienda, condición, precio, tipo de
     precio, accesorios), grupos y «Ver N otros», «Mostrar más» de 25 en 25, chips de capacidad,
     aclaración/interpretación/sugerencias del motor, estados vacíos, Monitorear (con precio
     objetivo) y producto elegido desde Descuentos (resaltado, la vista baja hasta él o tarjeta
     fija «El que elegiste»). Comparado con el sitio actual: mismas cifras, mismo orden, mismo
     «Mostrar más» y grupos en tres búsquedas.
   - **Página de producto** (`/producto`, «Detalles») — ✅ migrada (10 dic): resumen con variantes,
     precio y «más barato en…», ficha técnica (datos clave, secciones, descripción), historial con
     gráfico interactivo, alerta de precio, «Antes de comprar», comparación por tienda, índice fijo
     y barra de compra. Ahora va dentro del marco común (la del sitio actual tenía un menú propio
     desactualizado) y llega armada desde el servidor; la ficha técnica se lee después. Mismos datos
     que el sitio actual (11 tiendas, 15 filas, 55 datos de ficha en la prueba).
   - **Animaciones**: entrada de tarjetas, deslizamiento al reordenarse cuando responde otra tienda
     (fundido si el salto es largo), botón «Buscando precios…». Como en el sitio actual, las animaciones se ven igual para todos aunque
     el sistema pida reducir movimiento (decisión del dueño, 11 dic).
   - **Medidas en pantallas grandes** (11 dic): el sitio se centra con 1500 px de ancho máximo
     (1760 px desde 1680 px) y los resultados pasan a 5 columnas desde 1680 px, como el actual. La
     tarjeta de resultado reparte el alto igual: «Precio aplicable» y «Con tarjeta …» en una fila,
     y el precio pegado a los botones. Medido contra el sitio actual en 1366, 1600, 1700 y 1920 px:
     mismas columnas y mismo alto de tarjeta (±1 px).
   - **Precarga** (10 dic), mismas reglas que el sitio actual: al hacer una pausa escribiendo en el
     buscador de la portada se pide la búsqueda por adelantado (vale 10 min) y al buscar aparece al
     instante; una vez por hora, con el navegador libre, se calientan las búsquedas populares (fijas,
     3 de alta demanda y 5 que rotan), las 3 últimas de la persona y 2 que monitorea, de a 2 (valen
     3 h). Nada con ahorro de datos ni en 2G/3G. Mismas claves de `localStorage`.
   - Con esto el comparador queda completo.
   - **Listo para el cambio de dominio** (10 dic): página «No encontramos esta página» (como
     `404.html`), pantalla de error con un reintento automático, reporte de errores del navegador
     a `/api/client-error` (máx. 6 por página, como `errores.js`), `robots.txt` y `sitemap.xml`
     (las mismas 63 direcciones; las categorías salen del árbol de Descuentos), íconos y vista
     previa al compartir, direcciones viejas (`/producto.html`, `/index.html`, `/privacidad.html`,
     `/terminos.html`) que redirigen a las nuevas, y cabeceras de seguridad básicas. La dirección
     pública se fija con `NEXT_PUBLIC_SITIO` al cambiar de dominio.
   - **Privacidad y términos** (11 dic): ahora son páginas de este sitio, dentro del marco común
     (antes se pedían al sitio actual). El texto se copió tal cual y desde ahora se edita en
     `src/features/legal/textos.ts`. Los términos todavía nombran `preciazo-peru.vercel.app`:
     cambiarlo cuando se defina el dominio final.
   - Con esto ya no queda ninguna página que dependa del sitio actual; solo la API (`/api/*`) y
     los logos de tiendas.
5. **Cambio de dominio**: cuando todo esté probado, el dominio pasa a este proyecto en Vercel. Si
   algo falla, se devuelve al sitio actual en un minuto.

Cada etapa se compara contra el sitio actual (mismas búsquedas, mismos datos) antes de darla por
terminada.

## 6. Diferencias que se dejan a propósito (11 dic)

- Producto, privacidad y términos van dentro del marco común (el actual usa cabeceras propias).
- Monitoreados sin sesión invita a entrar en vez de mostrar la lista vacía.
- El logo en celular se ve en su proporción (en el actual sale achatado: 91×28).
- Precios, listas y cupones se piden siempre al momento (antes la primera visita podía ver una
  copia vieja de horas antes).
- Empates de precio pueden salir en otro orden según qué tienda responda primero.

## 6 ter. Comparar un reacondicionado desde Descuentos (11 dic)

En el sitio actual, «Comparar» en un reacondicionado busca el nombre sin esa palabra: el motor
busca el nuevo, no compara los usados y el elegido queda oculto («No encontramos … nuevo» y
«aunque su buscador no lo muestra»). Aquí el enlace agrega «reacondicionado», el filtro parte en
«Reacondicionados» si el elegido lo es, y no se muestran esas explicaciones: el aviso «No
encontramos … nuevo» se omite (queda la sugerencia «Ver ofertas: …») y la tarjeta fija dice solo
«Disponible en <tienda> a S/ …». Si alguien busca a mano un modelo que solo existe reacondicionado,
se pasa directo a «… reacondicionado» con el filtro en «Reacondicionados» (antes: «0 productos»).

## 6 quinquies. «Detalles» abre el producto tocado (11 dic)

En 60 tarjetas de 12 búsquedas populares, 15 abrían la ficha de otro producto (también en el
actual): «AirPods Pro 3» abría «AirPods 3 reacondicionados», una laptop Ryzen 7 abría una Ryzen 3,
etc. Causas: la búsqueda de detalle del motor pierde palabras antes del número de modelo («pro»)
y a veces no trae ese producto entre las ofertas exactas. Ahora la búsqueda conserva las palabras
de la persona que están en el título, y si la ficha no trae el producto elegido se vuelve a pedir
con la búsqueda original. Resultado: 60 de 60 coinciden.

## 6 sexies. Barrido de errores (11 dic)

- Celulares de 320 px: la cabecera se salía de la pantalla («Entrar» cortado y desplazamiento
  lateral en todas las páginas). El nombre del logo se achica en su proporción y los botones se
  juntan. Cupones también desbordaba a 360 px (columnas sin `minmax(0, 1fr)`). Revisado en 320,
  360, 375 y 414 px: sin desbordes. El enlace del logo tiene 44 px de alto para tocarlo.
- Ficha: un empate con el mejor precio decía «+S/ 0.00 vs. el mejor»; ahora «Mismo precio que el
  mejor» (en el actual sigue el «+S/ 0.00»).
- 180 páginas de Descuentos y 36 fichas revisadas: sin errores ni textos rotos.

## 6 septies. Fotos por el servidor de imágenes (11 dic)

La política de privacidad dice que las fotos pasan por nuestro servidor. En Descuentos (y en el
actual) la mitad se pedía directo a las tiendas. Ahora toda foto de producto o logo que llegue
como dirección externa se pide a `/api/img` (`src/lib/foto.ts`), en todas las secciones.
Comprobado: ninguna foto se pide a otro dominio y ninguna queda rota.

## 6 quater. Rendimiento (11 dic, Lighthouse en celular)

Portada 81–93, Descuentos 68, Cupones 93 (el actual: portada 87, Descuentos 71). Accesibilidad,
buenas prácticas y SEO: 100. Ajustes: en Descuentos las 6 primeras fotos se piden de inmediato
(las 2 primeras con prioridad alta; la foto principal estaba en carga diferida) y las tarjetas de
ahorro de la portada usan su texto visible como nombre accesible.

## 6 bis. Accesibilidad (11 dic)

Revisión automática (axe, WCAG 2 AA) de todas las secciones en escritorio, celular y oscuro: sin
problemas. Se corrigió el contraste de botones azules en oscuro (#0071e3 en vez de #0a84ff), de
las pestañas y etiquetas grises de Descuentos, del número de la categoría elegida y de las cifras
verdes en oscuro; y las variantes de producto ya no usan un rol de lista inválido.

## 7. Riesgos y decisiones pendientes

- **Sesión de usuario:** resuelto. `/api` pasa por este dominio, así que las cookies quedan aquí.
  Falta registrar en Google Cloud la dirección de vuelta de este dominio (y la del final).
- **El motor se queda en `preciazo-peru`** hasta terminar el frontend. Mover el motor es una
  decisión aparte (servicio propio o dentro de este repo).
- **Seguridad:** mantener Next.js y React al día (avisos de dependencias). Hubo vulnerabilidades
  graves en componentes de servidor de React/Next.js (CVE-2025-55182).
- **Plan de Vercel:** Hobby es solo para uso no comercial.
- **Mientras dura la migración**, las funciones nuevas de interfaz conviene hacerlas aquí y no en
  el sitio actual, para no hacerlas dos veces. Los arreglos del motor siguen en `preciazo-peru`.

## 6 octies. Tiendas EFE y La Curacao: enlace a su buscador (11 dic 2026)

- No se consultan automáticamente: bloquean consultas de programas (HTTP 426 en `config/sources.json`) y su robots.txt prohíbe `/catalogsearch/`. No se extraen precios.
- Al terminar cada comparación (con o sin resultados, salvo error) aparece «Búscalo también en» con dos botones que abren el buscador de cada tienda con la misma búsqueda, en otra pestaña (`rel="noopener noreferrer nofollow"`). Solo los abre la persona con un clic.
- Usan Magento: el patrón correcto es `/catalogsearch/result/?q=`. El patrón VTEX (`/{término}?_q=…&map=ft`) da 404.
- Comprobado en escritorio (1440) y celular (375): sin errores de consola, botones de 40px con foco visible, texto «(se abre en otra pestaña)» para lectores de pantalla.
