import type { Cupon } from '@/lib/api';

// Textos de la sección Cupones (los mismos del sitio actual).
export const TIPOS: Record<Cupon['kind'], { corto: string; largo: string }> = {
  coupon: { corto: 'Para todos', largo: 'Para todos (cualquier medio de pago)' },
  card: { corto: 'Con tarjeta', largo: 'Con tarjeta o banco' },
  personal: { corto: 'Personal', largo: 'Personal' },
};

// «2026-12-31» → «31 dic. 2026» (sin desfase de zona horaria).
export function fechaCorta(iso?: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

// Opciones de los filtros con su cantidad, solo de lo que hay en la lista.
export function opcionesTienda(cupones: Cupon[]) {
  const n = new Map<string, number>();
  for (const c of cupones) n.set(c.store, (n.get(c.store) || 0) + 1);
  return [...n].sort((a, b) => a[0].localeCompare(b[0], 'es')).map(([tienda, cantidad]) => ({ tienda, cantidad }));
}
export function opcionesTipo(cupones: Cupon[]) {
  return (Object.keys(TIPOS) as Cupon['kind'][])
    .map((k) => ({ tipo: k, etiqueta: TIPOS[k].largo, cantidad: cupones.filter((c) => c.kind === k).length }))
    .filter((o) => o.cantidad > 0);
}
