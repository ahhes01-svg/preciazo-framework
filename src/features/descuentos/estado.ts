import type { Categoria, Subcategoria } from '@/lib/api';

// Estado de la sección Descuentos y su dirección (/descuentos/<grupo>/<sub>?vista=…&orden=…).
// Mismas reglas que public/categorias.js del sitio actual, para que un enlace abra la misma vista
// en los dos sitios.

export const STEP = 25;
export const DEFAULT_CAT = 'tecnologia/celulares';
export const DESCUENTOS = [0, 30, 50, 70] as const;
export const VISTAS = ['descuento', 'bajaron', 'subieron'] as const;
export const ORDENES = ['descuento', 'precio-asc', 'precio-desc'] as const;

export type Vista = (typeof VISTAS)[number];
export type Orden = (typeof ORDENES)[number];
export type Estado = {
  cat: string;
  vista: Vista;
  orden: Orden;
  dmin: number;
  tiendas: string[];
  marcas: string[];
  pmin: number | null;
  pmax: number | null;
  q: string;
};
export type Parametros = Record<string, string | string[] | undefined>;

// Pestaña por defecto: «Ofertas de las tiendas» hasta tener 10 días de registro propio (17 dic,
// medianoche de Lima); desde entonces, «Bajaron de precio».
export function vistaDef(ahora = Date.now()): Vista {
  return ahora >= Date.UTC(2026, 11, 17, 5) ? 'bajaron' : 'descuento';
}

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export function leerEstado(cat: string, sp: Parametros, ahora = Date.now()): Estado {
  const lista = (k: string) => uno(sp[k]).split(',').filter(Boolean);
  const num = (k: string) => { const v = uno(sp[k]); return v !== '' && Number.isFinite(+v) ? +v : null; };
  const vista = uno(sp.vista);
  const orden = uno(sp.orden);
  const dmin = num('dmin');
  return {
    cat,
    vista: (VISTAS as readonly string[]).includes(vista) ? (vista as Vista) : vistaDef(ahora),
    orden: (ORDENES as readonly string[]).includes(orden) ? (orden as Orden) : 'descuento',
    dmin: dmin != null && (DESCUENTOS as readonly number[]).includes(dmin) ? dmin : 0,
    tiendas: lista('tiendas'),
    marcas: lista('marcas'),
    pmin: num('pmin'),
    pmax: num('pmax'),
    q: uno(sp.buscar).slice(0, 60),
  };
}

// Al cambiar de categoría se empiezan de cero tienda, marca, precio y búsqueda; al cambiar de
// pestaña se conservan.
export function cambiar(e: Estado, next: Partial<Estado>): Estado {
  const r = { ...e, ...next };
  if (next.cat !== undefined && next.cat !== e.cat) {
    Object.assign(r, { tiendas: [], marcas: [], pmin: null, pmax: null, dmin: next.dmin ?? 0, q: '' });
  }
  return r;
}

const limpia = (q: URLSearchParams) => q.toString().replace(/%2F/g, '/').replace(/%2C/g, ',');

export function aDireccion(e: Estado, ahora = Date.now()): string {
  const q = new URLSearchParams();
  if (e.vista !== vistaDef(ahora)) q.set('vista', e.vista);
  if (e.orden !== 'descuento') q.set('orden', e.orden);
  if (e.dmin) q.set('dmin', String(e.dmin));
  if (e.tiendas.length) q.set('tiendas', e.tiendas.join(','));
  if (e.marcas.length) q.set('marcas', e.marcas.join(','));
  if (e.pmin != null) q.set('pmin', String(e.pmin));
  if (e.pmax != null) q.set('pmax', String(e.pmax));
  if (e.q) q.set('buscar', e.q);
  const s = limpia(q);
  return `/descuentos/${e.cat}${s ? `?${s}` : ''}`;
}

// Parámetros de /api/categoria (la API entiende «descuento» sin parámetro).
export function aConsulta(e: Estado, desde = 0, n = STEP): string {
  const q = new URLSearchParams();
  q.set('cat', e.cat);
  if (e.vista !== 'descuento') q.set('vista', e.vista);
  q.set('orden', e.orden);
  if (e.dmin) q.set('dmin', String(e.dmin));
  if (e.tiendas.length) q.set('tiendas', e.tiendas.join(','));
  if (e.marcas.length) q.set('marcas', e.marcas.join(','));
  if (e.pmin != null) q.set('pmin', String(e.pmin));
  if (e.pmax != null) q.set('pmax', String(e.pmax));
  if (e.q) q.set('q', e.q);
  q.set('desde', String(desde));
  q.set('n', String(n));
  return limpia(q);
}

export const filtrosActivos = (e: Estado) =>
  (e.dmin ? 1 : 0) + e.tiendas.length + e.marcas.length + (e.pmin != null || e.pmax != null ? 1 : 0);

// ───────── árbol ─────────
export const cuenta = (s: Subcategoria) => s.descuentos ?? s.productos ?? 0;
export const gruposConProductos = (arbol: Categoria[]) => arbol.filter((g) => g.sub.some((s) => cuenta(s) > 0));
export const primeraSub = (g: Categoria) => `${g.slug}/${(g.sub.find((s) => cuenta(s) > 0) ?? g.sub[0]).slug}`;

// Grupo y subcategoría de «grupo/sub»; null si no existe.
export function buscarCat(arbol: Categoria[], cat: string) {
  const [gs, ss] = cat.split('/');
  const grupo = arbol.find((g) => g.slug === gs);
  const sub = grupo?.sub.find((s) => s.slug === ss);
  return grupo && sub ? { grupo, sub } : null;
}

// Adónde llevar una dirección que no es una subcategoría válida (como hace el sitio actual):
// un grupo sin subcategoría abre su primera subcategoría; lo demás, Celulares.
export function destinoValido(arbol: Categoria[], grupo: string, sub?: string): string {
  if (sub && buscarCat(arbol, `${grupo}/${sub}`)) return `${grupo}/${sub}`;
  const g = arbol.find((x) => x.slug === grupo);
  return g && g.sub.length ? primeraSub(g) : DEFAULT_CAT;
}
