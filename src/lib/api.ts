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
    return await getJson('/api/cupones', CuponesSchema, { next: { revalidate: 300 } });
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
  }
  const res = await fetch(`${LEGADO}/cupones.js`, { next: { revalidate: 300 } });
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
  return getJson(`/api/categoria?${consulta}`, ListadoSchema, { next: { revalidate: 120 }, signal: init?.signal });
}

export const _test = { getJson };
