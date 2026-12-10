import type { Alerta, Monitoreado } from '@/lib/api';

// Mismos formatos y textos que la sección del sitio actual.

// «S/ 1,899.00»; sin precio, «Sin precio».
export const soles = (n: number | null, moneda = 'PEN') =>
  n === null ? 'Sin precio' : new Intl.NumberFormat('es-PE', { style: 'currency', currency: moneda, maximumFractionDigits: 2 }).format(n);

// «Revisado hace 2 h»: más corto que la fecha completa (que va en el title).
export function hace(iso: string | null | undefined, ahora = Date.now()): string {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const min = Math.round((ahora - t) / 60000);
  if (min < 2) return 'Revisado recién';
  if (min < 60) return `Revisado hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `Revisado hace ${h} h`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Revisado ayer' : `Revisado hace ${d} días`;
}
export const fechaHora = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) : '';
export const diaMes = (d: Date) => new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'America/Lima' }).format(d);

// Resumen de arriba: cuántos bajaron desde la lectura anterior y cuántos llegaron al objetivo.
export function resumen(lista: Monitoreado[]) {
  return {
    total: lista.length,
    bajaron: lista.filter((p) => p.currentPrice !== null && p.previousPrice !== null && p.currentPrice < p.previousPrice).length,
    enObjetivo: lista.filter((p) => p.currentPrice !== null && p.targetPrice !== null && p.currentPrice <= p.targetPrice).length,
  };
}

// «↓ S/ 100.00 (5 %)»; null cuando no hay lectura previa o no cambió.
export function cambio(p: Monitoreado): { texto: string; tono: 'good' | 'bad' } | null {
  if (p.currentPrice === null || p.previousPrice === null) return null;
  const r = p.currentPrice - p.previousPrice;
  if (r === 0) return null;
  const pct = p.previousPrice ? ` (${Math.round((Math.abs(r) / p.previousPrice) * 100)} %)` : '';
  return { texto: `${r < 0 ? '↓' : '↑'} ${soles(Math.abs(r), p.currency)}${pct}`, tono: r < 0 ? 'good' : 'bad' };
}

export function textoObjetivo(p: Monitoreado): string | null {
  if (p.targetPrice === null) return null;
  if (p.currentPrice !== null && p.currentPrice <= p.targetPrice) return `Tu objetivo: ${soles(p.targetPrice, p.currency)} · alcanzado`;
  return `Tu objetivo: ${soles(p.targetPrice, p.currency)}${p.currentPrice !== null ? ` · faltan ${soles(p.currentPrice - p.targetPrice, p.currency)}` : ''}`;
}

// Sugerencias del precio objetivo: −5/10/(15)/20 % del precio actual, redondeado hacia abajo.
export function sugerencias(actual: number | null, nuevo: boolean): { pct: number; valor: number }[] {
  if (!actual) return [];
  return [5, 10, 20].concat(nuevo ? [] : [15]).sort((a, b) => a - b).map((pct) => ({ pct, valor: Math.floor(actual * (1 - pct / 100)) }));
}

// Error del precio objetivo escrito; null si es válido.
export function validarObjetivo(texto: string, actual: number | null): string | null {
  const v = Number(String(texto).replace(',', '.'));
  if (!texto || !(v > 0)) return 'Escribe un precio mayor que cero.';
  if (actual && v >= actual) return `Elige un precio menor al actual (${soles(actual)}) para que el aviso tenga sentido.`;
  return null;
}

// Avisos nuevos desde la última visita: etiqueta por producto («Bajó de precio»).
const hora = (a: Alerta) => { const t = Date.parse(a.createdAt || ''); return Number.isNaN(t) ? 0 : t; };
export function etiquetasNuevas(alertas: Alerta[], vistaAntes: number): Record<string, string> {
  const out: Record<string, string> = {};
  for (const a of alertas) {
    if (hora(a) <= vistaAntes || !a.productId || out[a.productId]) continue;
    out[a.productId] = a.type === 'target' ? 'Llegó a tu precio objetivo' : 'Bajó de precio';
  }
  return out;
}

// Puntos de la gráfica (mismo dibujo que el sitio actual: 640 × 170).
export function grafica(historial: Monitoreado['history'], dias: number, ahora = Date.now()) {
  const desde = ahora - dias * 86400000;
  const a = historial.filter((h) => new Date(h.capturedAt).getTime() >= desde && Number.isFinite(h.price));
  if (a.length < 2) return { tipo: 'vacio' as const };
  const precios = a.map((h) => h.price);
  const min = Math.min(...precios), max = Math.max(...precios);
  const primero = new Date(a[0].capturedAt), ultimo = new Date(a[a.length - 1].capturedAt);
  if (min === max) return { tipo: 'igual' as const, primero };
  const u = max - min || 1;
  const y = (p: number) => 18 + (1 - (p - min) / u) * 124;
  const puntos = a.map((h, i) => `${58 + (i / (a.length - 1)) * 566},${y(h.price)}`).join(' ');
  return { tipo: 'linea' as const, n: a.length, min, max, puntos, yFinal: y(precios[precios.length - 1]), primero, ultimo };
}
