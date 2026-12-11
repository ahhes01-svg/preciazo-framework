import { describe, it, expect } from 'vitest';
import { consejos, datosClave, notaHistorial, veredicto } from '@/features/producto/datos';
import type { Ficha, OfertaFicha } from '@/lib/api';

const h = (mins: number[]) => mins.map((min, i) => ({ d: `2026-12-${String(i + 1).padStart(2, '0')}`, min }));
const nb = (s: string) => s.replace(/ /g, ' ');

describe('página de producto (mismas reglas que producto.html)', () => {
  it('no opina con menos de 7 días; después compara con el promedio', () => {
    expect(veredicto(h([100, 90])).tono).toBeUndefined();
    expect(veredicto(h([100, 100, 100, 100, 100, 100, 90])).texto).toMatch(/más bajo registrado/);
    expect(veredicto(h([100, 80, 100, 100, 100, 100, 110])).texto).toBe('Está por encima de su promedio · +12%');
  });
  it('nota de historial frente al día anterior', () => {
    expect(notaHistorial(h([100]), 100).tono).toBeUndefined();
    expect(nb(notaHistorial(h([100, 95]), 90).texto)).toMatch(/bajó S\/ 10.00 vs .* \(−10.0%\)/);
  });
  it('datos clave de la ficha', () => {
    const c = datosClave([{ name: 'Tamaño de la pantalla', value: '6.3' }, { name: 'Tipo de pantalla', value: 'OLED' }, { name: 'Batería', value: '3988' }, { name: 'Memoria RAM', value: '8GB' }]);
    expect(c.map((x) => `${x.label}=${x.value}`)).toEqual(['Pantalla=6.3"', 'Batería=3988 mAh', 'Memoria RAM=8GB']);
  });
  it('consejos antes de comprar', () => {
    const s = { id: 'a', store: 'Oechsle', storeId: 'o', url: 'u', price: 4799, listPrice: 6501, cardPrice: 4500, cardLabel: 'Tarjeta Oh', seller: 'Otro SAC' } as OfertaFicha;
    const b = { id: 'b', store: 'Falabella', storeId: 'f', url: 'u', price: 4579 } as OfertaFicha;
    const d = { stats: { min: 4579, max: 5999, difference: 1420, stores: 11 } } as Ficha;
    const t = consejos(d, s, b, 220, 26).map((c) => nb(c.map((x) => (typeof x === 'string' ? x : x.b)).join('')));
    expect(t[0]).toBe('Entre la tienda más cara y la más barata hay S/ 1,420.00 de diferencia (24%).');
    expect(t).toContain('Comprando en Falabella en lugar de Oechsle ahorras S/ 220.00.');
    expect(t.at(-1)).toMatch(/envío no está incluido/);
  });
});
