import { z } from 'zod';
import { LEGADO } from './config';

// Cliente de la API del sitio actual. Cada respuesta se valida con un esquema: si la API cambia de
// forma, falla aquí con un mensaje claro y no más adelante en la interfaz.

export const SubcategoriaSchema = z.object({
  slug: z.string(),
  nombre: z.string(),
  ofertas: z.number().optional(),
  productos: z.number().optional(),
  descuentos: z.number().optional(),
});
export const CategoriaSchema = z.object({
  slug: z.string(),
  nombre: z.string(),
  sub: z.array(SubcategoriaSchema),
}).passthrough();
export const ArbolSchema = z.object({ arbol: z.array(CategoriaSchema) }).passthrough();

export type Categoria = z.infer<typeof CategoriaSchema>;
export type Subcategoria = z.infer<typeof SubcategoriaSchema>;

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ApiError'; }
}

// En el servidor se llama directo al sitio actual; en el navegador, a /api (reescrito en next.config).
const base = () => (typeof window === 'undefined' ? LEGADO : '');

// Precios, listas y cupones se piden siempre al momento (cache: 'no-store'): con la caché de datos
// de Next, la primera visita después de mucho tiempo recibía la copia vieja (p. ej. de ayer) y
// recién la siguiente la nueva. La API del sitio actual ya responde rápido.
async function getJson<T>(path: string, schema: z.ZodType<T>, init?: RequestInit & { next?: { revalidate?: number } }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${base()}${path}`, init);
  } catch (e) {
    throw new ApiError(`No se pudo conectar con ${path}`);
  }
  if (!res.ok) throw new ApiError(`${path} respondió ${res.status}`, res.status);
  const data = schema.safeParse(await res.json());
  if (!data.success) throw new ApiError(`${path} devolvió datos con otra forma: ${data.error.issues[0]?.message ?? ''}`);
  return data.data;
}

// Árbol de categorías de Descuentos (cambia una vez al día: 10 min de caché basta).
export async function getCategorias(): Promise<Categoria[]> {
  const r = await getJson('/api/categorias', ArbolSchema, { next: { revalidate: 600 } });
  return r.arbol;
}

// Último recorrido del catálogo: todo lo que muestra Descuentos se vio en él.
export const EstadoCatalogoSchema = z.object({ run: z.string().nullish(), finished: z.string().nullish() }).passthrough();
export async function getRevisado(): Promise<string | null> {
  const r = await getJson('/api/catalogo/estado', EstadoCatalogoSchema, { cache: 'no-store' });
  return r.finished ?? null;
}

// ───────── Cupones ─────────
export const CuponSchema = z.object({
  id: z.string(),
  store: z.string(),
  title: z.string(),
  description: z.string().optional().default(''),
  code: z.string().nullish(),
  kind: z.enum(['coupon', 'card', 'personal']),
  benefit: z.string(),
  conditions: z.string().optional().default(''),
  sourceUrl: z.string().url(),
  validFrom: z.string().nullish(),
  validUntil: z.string().nullish(),
  verifiedAt: z.string().nullish(),
});
export const CuponesSchema = z.object({ actualizado: z.string(), cupones: z.array(CuponSchema) });
export type Cupon = z.infer<typeof CuponSchema>;
export type Cupones = z.infer<typeof CuponesSchema>;

const hoyLima = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

// Cupones vigentes hoy. Usa /api/cupones; si el sitio actual todavía no la tiene publicada, lee la
// misma lista del archivo /cupones.js (transición: se puede quitar cuando /api/cupones esté en
// producción).
export async function getCupones(): Promise<Cupones> {
  try {
    return await getJson('/api/cupones', CuponesSchema, { cache: 'no-store' });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
  }
  const res = await fetch(`${LEGADO}/cupones.js`, { cache: 'no-store' });
  if (!res.ok) throw new ApiError(`/cupones.js respondió ${res.status}`, res.status);
  const m = /var todos = (\[[\s\S]*?\]);\n/.exec(await res.text());
  if (!m) throw new ApiError('/cupones.js tiene otra forma');
  const todos = z.array(CuponSchema.passthrough()).parse(JSON.parse(m[1]));
  const hoy = hoyLima();
  const cupones = todos.filter((c) => (!c.validFrom || c.validFrom <= hoy) && (!c.validUntil || c.validUntil >= hoy));
  const actualizado = cupones.map((c) => c.verifiedAt || '').sort().at(-1) || hoy;
  return { actualizado, cupones };
}

// ───────── Descuentos: listado de una subcategoría ─────────
const num = z.number().nullish();
export const ProductoSchema = z.object({
  store: z.string(),
  tienda: z.string(),
  id: z.string(),
  nombre: z.string(),
  marca: z.string().nullish(),
  imagen: z.string().nullish(),
  url: z.string(),
  precio: z.number(),
  antes: num,
  descuento: num,
  anterior: num,
  bajo: num,
  bajoEl: z.string().nullish(),
  subio: num,
  etiqueta: z.object({ tipo: z.string(), texto: z.string(), detalle: z.string().nullish() }).nullish(),
  corto: z.string().nullish(),
  estado: z.string().nullish(),
  colores: z.array(z.string()).nullish(),
  tambien: z.array(z.object({ tienda: z.string(), url: z.string() }).passthrough()).nullish(),
  comun: z.string().nullish(),
}).passthrough();
const FacetaSchema = z.object({ id: z.string(), nombre: z.string(), n: z.number() });
export const ListadoSchema = z.object({
  cat: z.string(),
  vista: z.string(),
  total: z.number(),
  desde: z.number(),
  items: z.array(ProductoSchema),
  facetas: z.object({
    tiendas: z.array(FacetaSchema),
    marcas: z.array(FacetaSchema),
    precio: z.object({ min: z.number(), max: z.number() }),
  }),
}).passthrough();
export type Producto = z.infer<typeof ProductoSchema>;
export type Listado = z.infer<typeof ListadoSchema>;
export type Faceta = z.infer<typeof FacetaSchema>;

// `consulta` es la parte después de «?» (ver features/descuentos/estado.ts: aConsulta).
export function getListado(consulta: string, init?: { signal?: AbortSignal }): Promise<Listado> {
  return getJson(`/api/categoria?${consulta}`, ListadoSchema, { cache: 'no-store', signal: init?.signal });
}

// ───────── Comparar: resultados de búsqueda ─────────
const txt = z.string().nullish();
const nro = z.number().nullish();
export const ResultadoSchema = z.object({
  id: z.string(), title: z.string(), url: z.string(), store: z.string(), storeId: z.string(),
  price: z.number(), standardPrice: nro, cardPrice: nro, cardLabel: txt, listPrice: nro, currency: txt, imageUrl: txt,
  kind: txt, tier: txt, tierLabel: txt, tierRank: nro, groupRank: nro, groupKey: txt, groupLabel: txt,
  matchScore: nro, matchVerified: z.boolean().nullish(), matchLabel: txt, priceVerified: z.boolean().nullish(),
  available: z.boolean().nullish(), condition: txt, brand: txt, engine: z.union([z.string(), z.boolean()]).nullish(),
  operatorName: txt, operatorEvidence: txt, unlocked: z.boolean().nullish(), channel: txt, conditions: z.array(z.string()).nullish(),
  purchaseMode: txt, purchaseModeLabel: txt, priceContextLabel: txt, planPrice: z.unknown().optional(), priceOutlier: z.unknown().optional(),
  compatibility: txt, detailQuery: txt, variant: txt, source: txt,
}).passthrough();
export type Resultado = z.infer<typeof ResultadoSchema>;
// Lista de resultados validada uno por uno: un resultado con otra forma se deja fuera en vez de
// tumbar toda la búsqueda.
const ListaResultados = z.array(z.unknown()).transform((l) => l.flatMap((x) => { const r = ResultadoSchema.safeParse(x); return r.success ? [r.data] : []; }));
const OpcionSchema = z.object({ label: z.string(), query: z.string(), count: z.number().nullish() }).passthrough();
export const MotorSchema = z.object({
  clarify: z.object({ question: z.string(), original: z.string(), options: z.array(OpcionSchema) }).passthrough().nullish(),
  interpretation: z.object({ original: z.string(), label: z.string() }).passthrough().nullish(),
  note: txt,
  suggestions: z.array(z.string()).nullish(),
}).passthrough();
export const BusquedaSchema = z.object({
  results: ListaResultados.nullish(),
  interpretedQuery: txt,
  fetchedAt: txt,
  summary: z.object({ storesResponded: nro, storesQueried: nro }).passthrough().nullish(),
  checks: z.array(z.object({ id: z.string(), status: txt }).passthrough()).nullish(),
  engine: MotorSchema.nullish(),
}).passthrough();
export type Busqueda = z.infer<typeof BusquedaSchema>;
export type Motor = z.infer<typeof MotorSchema>;
// Cada línea de /api/search?stream=1 es una tienda que respondió ({check, products, …}), el final
// ({type: 'complete', data}) o un error ({type: 'error', error}).
export const ProgresoSchema = z.object({
  check: z.object({ id: z.string(), status: txt }).passthrough(),
  products: ListaResultados,
  completed: z.number(), total: z.number(), interpretedQuery: txt,
}).passthrough();

// ───────── Página de producto (/producto) ─────────
const OfertaFichaSchema = z.object({
  id: z.string(), title: txt, store: z.string(), storeId: z.string(), url: z.string(), price: z.number(),
  listPrice: nro, cardPrice: nro, cardLabel: txt, priceVerified: z.boolean().nullish(), condition: txt,
  purchaseModeLabel: txt, conditions: z.array(z.string()).nullish(), seller: txt, alsoOffers: nro, image: txt,
}).passthrough();
export const FichaSchema = z.object({
  found: z.boolean(), title: txt, brand: txt, category: txt, image: txt, note: txt, fetchedAt: txt,
  best: OfertaFichaSchema.nullish(), selected: OfertaFichaSchema.nullish(),
  stats: z.object({ min: z.number(), max: z.number(), difference: z.number(), stores: z.number() }).passthrough().nullish(),
  offers: z.array(OfertaFichaSchema).nullish().transform((v) => v ?? []),
  variants: z.array(z.object({ label: z.string(), query: z.string(), min: z.number(), current: z.boolean().nullish() }).passthrough()).nullish().transform((v) => v ?? []),
  history: z.array(z.object({ d: z.string(), min: z.number() }).passthrough()).nullish().transform((v) => v ?? []),
  specs: z.array(z.tuple([z.string(), z.union([z.string(), z.number()]).transform(String)])).nullish().transform((v) => v ?? []),
}).passthrough();
export type Ficha = z.infer<typeof FichaSchema>;
export type OfertaFicha = z.infer<typeof OfertaFichaSchema>;
export const DetallesSchema = z.object({
  specs: z.array(z.object({ name: z.string(), value: z.union([z.string(), z.number()]).transform(String), section: txt, store: txt })).nullish().transform((v) => v ?? []),
  description: txt, descriptionSource: txt, sources: z.array(z.string()).nullish(),
}).passthrough();
export type Detalles = z.infer<typeof DetallesSchema>;
const consultaFicha = (q: string, id?: string | null) => `q=${encodeURIComponent(q)}${id ? `&id=${encodeURIComponent(id)}` : ''}`;
export const getFicha = (q: string, id?: string | null) => getJson(`/api/product?${consultaFicha(q, id)}`, FichaSchema, { cache: 'no-store' });
export const getDetalles = (q: string, id?: string | null) => getJson(`/api/product-details?${consultaFicha(q, id)}`, DetallesSchema);

// Ficha del producto que la persona eligió. Si la búsqueda de detalle no lo trae entre las ofertas
// exactas (pasa con algunos modelos: la búsqueda del motor es más corta que el título), se vuelve a
// pedir con la búsqueda original, que sí lo traía. Así la página muestra el producto que se tocó y
// no otro parecido.
export async function getFichaElegida(q: string, id: string | null, from?: string | null): Promise<Ficha> {
  const d = await getFicha(q, id);
  const otra = (from || '').trim();
  if (!id || d.selected || !otra || otra.toLowerCase() === q.trim().toLowerCase()) return d;
  const r = await getFicha(otra, id).catch(() => null);
  return r?.found && r.selected ? r : d;
}

// ───────── Portada: «Dónde se ahorra más hoy» ─────────
export const OfertaPortadaSchema = z.object({
  kind: z.string().nullish(), tier: z.string().nullish(), priceVerified: z.boolean().nullish(),
  price: z.number().nullish(), storeId: z.string().nullish(), store: z.string().nullish(), imageUrl: z.string().nullish(),
}).passthrough();
export const PortadaSchema = z.object({
  items: z.array(z.object({ q: z.string(), results: z.array(OfertaPortadaSchema).nullish() }).passthrough()),
  generated: z.union([z.string(), z.number()]).nullish(),
}).passthrough();
export type OfertaPortada = z.infer<typeof OfertaPortadaSchema>;
export const getPortada = (qs: string[]) =>
  getJson(`/api/portada?${qs.map((q) => `q=${encodeURIComponent(q)}`).join('&')}`, PortadaSchema, { cache: 'no-store' });

// ───────── Cuenta (sesión con Google) ─────────
// Las cookies de sesión las pone el sitio actual; como /api pasa por este mismo dominio, quedan
// guardadas aquí y viajan solas en cada pedido.
export const SesionSchema = z.object({
  enabled: z.boolean(),
  user: z.object({ name: z.string().nullish(), email: z.string().nullish(), picture: z.string().nullish() }).nullable(),
});
export type Sesion = z.infer<typeof SesionSchema>;
export const getSesion = () => getJson('/api/auth/me', SesionSchema, { cache: 'no-store' });

// ───────── Monitoreados ─────────
const precio = z.number().nullable().optional().transform((v) => v ?? null);
export const MonitoreadoSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  store: z.string().nullish(),
  storeName: z.string().nullish(),
  storeLogo: z.string().nullish(),
  imageUrl: z.string().nullish(),
  currency: z.string().nullish().transform((v) => v || 'PEN'),
  currentPrice: precio,
  previousPrice: precio,
  targetPrice: precio,
  historicalMin: precio,
  status: z.string().nullish(),
  statusDetail: z.string().nullish(),
  history: z.array(z.object({ price: z.number(), capturedAt: z.string() }).passthrough()).nullish().transform((v) => v ?? []),
  checkedAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
  cheaper: z.object({ price: z.number(), url: z.string(), store: z.string().nullish(), storeName: z.string().nullish(), storeLogo: z.string().nullish() }).passthrough().nullish(),
}).passthrough();
export const AlertaSchema = z.object({ productId: z.string().nullish(), type: z.string().nullish(), createdAt: z.string().nullish() }).passthrough();
export const MonitoreoSchema = z.object({ products: z.array(MonitoreadoSchema), alerts: z.array(AlertaSchema).nullish().transform((v) => v ?? []) });
export type Monitoreado = z.infer<typeof MonitoreadoSchema>;
export type Alerta = z.infer<typeof AlertaSchema>;
export type Monitoreo = z.infer<typeof MonitoreoSchema>;

// Pedidos que cambian algo: el mensaje de error del servidor se muestra tal cual a la persona.
async function enviar(path: string, method: string, body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(path, { method, headers: body === undefined ? undefined : { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError('No hay conexión. Revisa tu internet e intenta de nuevo.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError((data as { error?: string }).error || 'No se pudo completar. Intenta de nuevo.', res.status);
  return data;
}
export const getMonitoreo = () => getJson('/api/products', MonitoreoSchema, { cache: 'no-store' });
// dueOnly: solo los que ya tocaba revisar (al abrir la sección); id: uno solo; {} : todos.
export const refrescar = (b: { dueOnly?: boolean; id?: string }) => enviar('/api/refresh', 'POST', b) as Promise<{ result?: { status?: string } }>;
export const quitarMonitoreo = (id: string) => enviar(`/api/products?id=${encodeURIComponent(id)}`, 'DELETE');
export const cambiarObjetivo = (id: string, targetPrice: number | null) => enviar(`/api/products?id=${encodeURIComponent(id)}`, 'PATCH', { targetPrice });
export const agregarMonitoreo = (b: Record<string, unknown>) =>
  enviar('/api/products', 'POST', b).then((d) => z.object({ product: MonitoreadoSchema.nullish(), duplicate: z.boolean().optional() }).passthrough().parse(d));
export const cerrarSesion = () => enviar('/api/auth/logout', 'POST');
export const eliminarCuenta = () => enviar('/api/auth/delete', 'POST');

export const _test = { getJson };
