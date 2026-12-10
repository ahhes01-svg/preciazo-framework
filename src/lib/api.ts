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

export const _test = { getJson };
