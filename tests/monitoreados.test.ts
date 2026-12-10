import { describe, it, expect } from 'vitest';
// Intl separa «S/» del número con un espacio duro; aquí se compara con uno normal.
const t = (x: unknown) => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, ' '));
import { cambio, etiquetasNuevas, grafica, hace, resumen, soles, sugerencias, textoObjetivo, validarObjetivo } from '@/features/monitoreados/formato';
import type { Monitoreado } from '@/lib/api';

const p = (x: Partial<Monitoreado>): Monitoreado => ({ id: '1', title: 't', url: 'u', currency: 'PEN', currentPrice: 1000, previousPrice: null, targetPrice: null, historicalMin: null, history: [], ...x } as Monitoreado);
const AHORA = Date.parse('2026-12-10T23:00:00Z');

describe('Monitoreados (mismos textos que el sitio actual)', () => {
  it('formato en soles', () => {
    expect(t(soles(1899))).toBe('S/ 1,899.00');
    expect(t(soles(null))).toBe('Sin precio');
  });
  it('«Revisado hace …»', () => {
    expect(hace('2026-12-10T22:59:30Z', AHORA)).toBe('Revisado recién');
    expect(hace('2026-12-10T22:30:00Z', AHORA)).toBe('Revisado hace 30 min');
    expect(hace('2026-12-10T20:00:00Z', AHORA)).toBe('Revisado hace 3 h');
    expect(hace('2026-12-09T22:00:00Z', AHORA)).toBe('Revisado ayer');
  });
  it('resumen y cambio', () => {
    const lista = [p({ currentPrice: 900, previousPrice: 1000 }), p({ currentPrice: 500, targetPrice: 600 }), p({})];
    expect(resumen(lista)).toEqual({ total: 3, bajaron: 1, enObjetivo: 1 });
    expect(t(cambio(lista[0]))).toEqual({ texto: '↓ S/ 100.00 (10 %)', tono: 'good' });
    expect(cambio(p({ previousPrice: 1000 }))).toBeNull();
  });
  it('precio objetivo', () => {
    expect(t(textoObjetivo(p({ targetPrice: 900 })))).toBe('Tu objetivo: S/ 900.00 · faltan S/ 100.00');
    expect(t(textoObjetivo(p({ targetPrice: 1200 })))).toBe('Tu objetivo: S/ 1,200.00 · alcanzado');
    expect(sugerencias(1000, false).map((s) => s.valor)).toEqual([950, 900, 850, 800]);
    expect(sugerencias(1000, true).map((s) => s.pct)).toEqual([5, 10, 20]);
    expect(validarObjetivo('', 1000)).toBe('Escribe un precio mayor que cero.');
    expect(t(validarObjetivo('1000', 1000))).toMatch(/menor al actual/);
    expect(validarObjetivo('899,5', 1000)).toBeNull();
  });
  it('avisos nuevos desde la última visita', () => {
    const a = [{ productId: '1', type: 'target', createdAt: '2026-12-10T10:00:00Z' }, { productId: '2', type: 'drop', createdAt: '2026-12-01T10:00:00Z' }];
    expect(etiquetasNuevas(a, Date.parse('2026-12-05T00:00:00Z'))).toEqual({ '1': 'Llegó a tu precio objetivo' });
  });
  it('gráfica: vacía, sin cambios o línea', () => {
    const h = (d: number, price: number) => ({ price, capturedAt: new Date(AHORA - d * 86400000).toISOString() });
    expect(grafica([h(1, 10)], 30, AHORA).tipo).toBe('vacio');
    expect(grafica([h(5, 10), h(1, 10)], 30, AHORA).tipo).toBe('igual');
    const g = grafica([h(40, 5), h(20, 20), h(1, 10)], 30, AHORA);
    expect(g.tipo === 'linea' && [g.n, g.min, g.max]).toEqual([2, 10, 20]);
  });
});
