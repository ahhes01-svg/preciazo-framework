import type { Ficha, OfertaFicha } from '@/lib/api';

// Reglas de la página de producto (las mismas de public/producto.html del sitio actual).

export const money = (n: number) => `S/ ${Number(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const condicion = (c?: string | null) => (c === 'refurbished' ? 'Reacondicionado' : c === 'used' ? 'Usado' : 'Nuevo');
export const dia = (d: string) => { try { return new Date(`${d}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }); } catch { return d; } };
const norm = (t?: string | null) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const plano = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const MIN_DIAS = 7;
export const enlaceProducto = (q: string, from: string) => `/producto?q=${encodeURIComponent(q)}${from ? `&from=${encodeURIComponent(from)}` : ''}`;

type Tono = 'best' | 'off' | 'soft';
// Comparación del mínimo de hoy con el día anterior registrado.
export function notaHistorial(h: Ficha['history'], mejor: number): { texto: string; tono?: Tono } {
  if (h.length < 2) return { texto: 'Historial desde hoy: el precio se registra en cada consulta.' };
  const prev = h[h.length - 2];
  const diff = mejor - prev.min;
  if (Math.abs(diff) < 0.01) return { texto: `Precio más bajo sin cambios vs ${dia(prev.d)}`, tono: 'soft' };
  const pct = Math.abs((diff / prev.min) * 100).toFixed(1);
  return diff < 0
    ? { texto: `Precio más bajo: bajó ${money(-diff)} vs ${dia(prev.d)} (−${pct}%)`, tono: 'best' }
    : { texto: `Precio más bajo: subió ${money(diff)} vs ${dia(prev.d)} (+${pct}%)`, tono: 'off' };
}

// Solo se opina sobre el precio con al menos una semana de registros.
export function veredicto(h: Ficha['history']): { texto: string; tono?: Tono } {
  if (h.length < MIN_DIAS) return { texto: `Con ${h.length} ${h.length === 1 ? 'día' : 'días'} de registros aún no podemos decir si es buen momento para comprar (se necesitan ${MIN_DIAS}).` };
  const v = h.map((x) => x.min);
  const hoy = v[v.length - 1];
  const prom = v.reduce((a, c) => a + c, 0) / v.length;
  const pct = ((hoy - prom) / prom) * 100;
  if (hoy <= Math.min(...v.slice(0, -1))) return { texto: 'Precio más bajo registrado · buen momento para comprar', tono: 'best' };
  if (pct <= -3) return { texto: `Buen momento para comprar · ${Math.abs(pct).toFixed(0)}% bajo su promedio`, tono: 'best' };
  if (pct >= 3) return { texto: `Está por encima de su promedio · +${pct.toFixed(0)}%`, tono: 'off' };
  return { texto: 'En su precio habitual', tono: 'soft' };
}

// Datos útiles antes de comprar, calculados con lo que ya se tiene (sin inventar).
// Cada consejo es una lista de trozos; los que van en negrita se marcan con { b }.
export type Trozo = string | { b: string };
export function consejos(d: Ficha, s: OfertaFicha, b: OfertaFicha, ahorro: number, descuento: number): Trozo[][] {
  const out: Trozo[][] = [];
  const st = d.stats;
  if (st && st.stores > 1 && st.difference > 0) out.push(['Entre la tienda más cara y la más barata hay ', { b: money(st.difference) }, ` de diferencia (${Math.round((st.difference / st.max) * 100)}%).`]);
  if (ahorro) out.push(['Comprando en ', { b: b.store }, ` en lugar de ${s.store} ahorras `, { b: money(ahorro) }, '.']);
  if (s.cardPrice) out.push([`Con ${s.cardLabel || 'la tarjeta de la tienda'} el precio en ${s.store} baja a `, { b: money(s.cardPrice) }, '.']);
  if (descuento && s.listPrice) out.push([`${s.store} muestra un precio regular de ${money(s.listPrice)}: el descuento publicado es de ${descuento}%. Verifica que el precio regular sea real en el historial.`]);
  if (s.conditions?.length) out.push([`Esta oferta tiene condiciones: ${s.conditions.join(' · ')}.`]);
  if (s.condition && s.condition !== 'new') out.push(['El producto es ', { b: condicion(s.condition).toLowerCase() }, ': revisa la garantía que ofrece la tienda.']);
  if (s.seller && norm(s.seller) !== norm(s.store)) out.push(['Lo vende ', { b: s.seller }, ` a través de ${s.store}.`]);
  out.push(['El envío no está incluido en los precios: confírmalo en la tienda antes de pagar.']);
  return out;
}

// Datos clave de la ficha: el primero que coincide de cada tipo.
const CLAVES = [
  { label: 'Pantalla', icon: 'screen', re: /pantalla|display|pulgadas/, not: /tipo|resoluci|tasa|tecnolog|brillo|panel|proteccion/ },
  { label: 'Procesador', icon: 'chip', re: /procesador|chip/, not: /nucleo|velocidad|frecuencia|marca del/ },
  { label: 'Cámara', icon: 'camera', re: /camara/, not: /frontal|selfie|video|cantidad/ },
  { label: 'Batería', icon: 'battery', re: /bateria|mah/, not: /incluye|tiempo|duracion|tipo/ },
  { label: 'Almacenamiento', icon: 'storage', re: /almacenamiento|memoria interna|capacidad$/, not: /expandible|tarjeta|ram/ },
  { label: 'Memoria RAM', icon: 'ram', re: /\bram\b/, not: /tipo|expandible/ },
] as const;
export type Clave = { label: string; value: string; icon: (typeof CLAVES)[number]['icon'] };
export function datosClave(lista: { name: string; value: string }[]): Clave[] {
  const usados = new Set<number>();
  const out: Clave[] = [];
  for (const k of CLAVES) {
    const i = lista.findIndex((x, j) => !usados.has(j) && k.re.test(plano(x.name)) && !k.not.test(plano(x.name)));
    if (i < 0) continue;
    usados.add(i);
    let v = String(lista[i].value);
    if (k.icon === 'battery' && /^\d{3,5}$/.test(v)) v += ' mAh';
    if (k.icon === 'screen' && /^\d+(\.\d+)?$/.test(v)) v += '"';
    out.push({ label: k.label, value: v, icon: k.icon });
  }
  return out;
}
export const SECCIONES = ['Pantalla', 'Rendimiento', 'Cámara', 'Batería', 'Conectividad', 'Diseño', 'Garantía y contenido', 'Otros'];

// Gráfico del historial (mismo dibujo que el sitio actual: 600 × 190, con línea de promedio).
export const G = { W: 600, H: 190, L: 8, R: 10, T: 16, B: 10 };
export function grafico(h: Ficha['history']) {
  const v = h.map((x) => x.min);
  const prom = v.reduce((a, c) => a + c, 0) / v.length;
  const lo = Math.min(...v, prom), hi = Math.max(...v, prom), span = hi - lo || 1;
  const x = (i: number) => G.L + (i * (G.W - G.L - G.R)) / (h.length - 1);
  const y = (n: number) => G.T + (1 - (n - lo) / span) * (G.H - G.T - G.B);
  const pts = v.map((n, i) => [x(i), y(n)] as const);
  const linea = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  return { v, prom, x, y, linea, area: `${linea} L${x(h.length - 1).toFixed(1)} ${G.H - G.B} L${G.L} ${G.H - G.B} Z`, ultimo: pts[pts.length - 1] };
}
