import type { OfertaPortada } from '@/lib/api';

// Contenido de la portada (el mismo de public/portada.js del sitio actual).

// Comparaciones destacadas: búsquedas con capacidad, para comparar el mismo producto entre tiendas.
export const DESTACADOS = [
  { q: 'iphone 17 pro max 256gb', name: 'iPhone 17 Pro Max', detail: '256 GB' },
  { q: 'nintendo switch 2', name: 'Nintendo Switch 2', detail: 'Consola' },
  { q: 'airpods pro 3', name: 'AirPods Pro 3', detail: 'Audífonos' },
  { q: 'galaxy s25 ultra', name: 'Galaxy S25 Ultra', detail: 'Samsung', imageFrom: ['falabella', 'sodimac'] },
  { q: 'ps5 slim', name: 'PlayStation 5 Slim', detail: 'Consola' },
  { q: 'iphone 17 256gb', name: 'iPhone 17', detail: '256 GB' },
  { q: 'televisor lg 55', name: 'Televisor LG 55"', detail: 'Smart TV 4K' },
  { q: 'galaxy a56', name: 'Galaxy A56', detail: 'Samsung' },
  { q: 'macbook air m4', name: 'MacBook Air M4', detail: 'Apple' },
] as const;
export type Destacado = (typeof DESTACADOS)[number] & { imageFrom?: readonly string[] };

// Distintos de los de «Dónde se ahorra más hoy», para no repetir.
export const POPULARES = ['PS5', 'GTA 6', 'iPhone 17', 'Parlante JBL', 'Laptop Victus 16GB RAM', 'Panetón'];

// Carrusel de tiendas: [id, nombre, extensión del logo ('' = sin logo, se muestran iniciales)].
export const TIENDAS: [string, string, string?][] = [
  ['falabella', 'Falabella'], ['plaza-vea', 'Plaza Vea'], ['oechsle', 'Oechsle'], ['promart', 'Promart'], ['mercadolibre', 'Mercado Libre'], ['sodimac', 'Sodimac'], ['tottus', 'Tottus'], ['wong', 'Wong'], ['metro', 'Metro'], ['shopstar', 'Shopstar'], ['topitop', 'Topitop'],
  ['hiraoka', 'Hiraoka'], ['coolbox', 'Coolbox'], ['efe', 'Tiendas EFE', ''], ['lacuracao', 'La Curacao', ''], ['carsa', 'Carsa'], ['mac-center', 'Mac Center'], ['ishop', 'iShop'], ['claro', 'Claro', 'svg'], ['entel', 'Entel'], ['bitel', 'Bitel'], ['estilos', 'Estilos', 'ico'],
];
export function iniciales(nombre: string): string {
  const w = nombre.replace(/^Tiendas /, '').split(' ');
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 3)).toUpperCase();
}

// Fechas de compra en Perú: el aviso sale 21 días antes de «inicio» y se va al terminar «fin».
export const EVENTOS = [
  { id: 'navidad-2026', nombre: 'Navidad', inicio: '2026-12-25', fin: '2026-12-24', antes: 'Monitorea los regalos que quieres comprar y compra cuando bajen.', cta: 'Buscar un regalo' },
  { id: 'madre-2027', nombre: 'el Día de la Madre', inicio: '2027-05-09', fin: '2027-05-08', antes: 'Monitorea el regalo que tienes en mente y compra cuando baje.', cta: 'Buscar un regalo' },
  { id: 'padre-2027', nombre: 'el Día del Padre', inicio: '2027-06-20', fin: '2027-06-19', antes: 'Monitorea el regalo que tienes en mente y compra cuando baje.', cta: 'Buscar un regalo' },
  { id: 'fiestas-patrias-2027', nombre: 'Fiestas Patrias', inicio: '2027-07-28', fin: '2027-07-27', antes: 'Monitorea lo que quieres comprar y compra cuando baje.', cta: 'Buscar un producto' },
  { id: 'black-friday-2027', nombre: 'Black Friday', inicio: '2027-11-26', fin: '2027-11-29', oferta: true, antes: 'Monitorea lo que quieres comprar desde ya: así sabrás si el descuento es real.', durante: 'Compara antes de comprar: no todos los descuentos son reales.', cta: 'Buscar un producto' },
];
export const hoyLima = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);
const dias = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 864e5);
export function eventoDeHoy(hoy: string, cerrado: string | null) {
  const ev = EVENTOS.find((e) => dias(hoy, e.inicio) <= 21 && hoy <= e.fin && e.id !== cerrado);
  if (!ev) return null;
  const faltan = dias(hoy, ev.inicio);
  const Nombre = ev.nombre.charAt(0).toUpperCase() + ev.nombre.slice(1);
  if (faltan > 1) return { ev, titulo: `Faltan ${faltan} días para ${ev.nombre}`, texto: ev.antes };
  if (faltan === 1) return { ev, titulo: ev.oferta ? `${Nombre} empieza mañana` : `Mañana es ${ev.nombre}`, texto: ev.antes };
  return { ev, titulo: ev.oferta ? `${Nombre} es hoy` : `Hoy es ${ev.nombre}`, texto: ev.durante || ev.antes };
}

// Tiendas con fotos de producto limpias (sin banners): se prefieren para las imágenes.
const FOTOS_LIMPIAS = ['ishop', 'mac-center', 'coolbox', 'falabella', 'sodimac', 'oechsle', 'promart', 'plaza-vea', 'hiraoka'];

export type Resumen = { best: OfertaPortada & { price: number; store: string }; perStore: (OfertaPortada & { price: number; store: string })[]; stores: number; saving: number; image: string | null };

// Resumen honesto: mejor precio por tienda; ahorro frente al precio típico (mediana del mejor
// precio de cada tienda), no frente al extremo más caro.
export function resumir(results: OfertaPortada[] | null | undefined, preferir: readonly string[] = []): Resumen | null {
  const ofertas = (results || []).filter((r) => r.kind === 'product' && r.tier === 'exact' && r.priceVerified && (r.price ?? 0) > 0) as Resumen['perStore'];
  if (!ofertas.length) return null;
  const porTienda: Record<string, Resumen['perStore'][number]> = {};
  for (const r of ofertas) { const k = r.storeId || r.store; if (!porTienda[k] || r.price < porTienda[k].price) porTienda[k] = r; }
  const perStore = Object.values(porTienda).sort((a, b) => a.price - b.price);
  if (perStore.length < 2) return null;
  const mid = Math.floor(perStore.length / 2);
  const mediana = perStore.length % 2 ? perStore[mid].price : (perStore[mid - 1].price + perStore[mid].price) / 2;
  let image: string | null = null;
  for (const id of [...preferir, ...FOTOS_LIMPIAS]) { const hit = ofertas.find((r) => r.storeId === id && r.imageUrl); if (hit) { image = hit.imageUrl!; break; } }
  return { best: perStore[0], perStore, stores: perStore.length, saving: Math.max(0, Math.round(mediana - perStore[0].price)), image: image || perStore[0].imageUrl || null };
}
export const pctAhorro = (s: Resumen) => { const t = s.best.price + s.saving; return t > 0 ? Math.round((s.saving / t) * 100) : 0; };
export const nombreCompleto = (d: Destacado) => d.name + (/GB|TB/.test(d.detail) ? ` ${d.detail}` : '');
// «S/ 1,565» o «S/ 1,865.50»
export const soles = (n: number) => `S/ ${Number(n).toLocaleString('es-PE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
// Barra de la escalera de precios, relativa al rango mostrado (mínimo visible para el más barato).
export const anchoBarra = (precio: number, min: number, max: number) => (max > min ? 0.18 + 0.82 * ((precio - min) / (max - min)) : 1);

// Las imágenes de /api/img son del sitio actual; aquí pasan por el mismo /api.
export const urlBusqueda = (q: string) => `/?q=${encodeURIComponent(q)}`;
