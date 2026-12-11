import { describe, it, expect, vi, afterEach } from 'vitest';
import { getCupones, type Cupon } from '@/lib/api';
import { fechaCorta, fechaCupon, fechaHora, opcionesTienda, opcionesTipo } from '@/features/cupones/formato';

const c = (id: string, store: string, kind: Cupon['kind'], validUntil = '2099-12-31'): Cupon => ({
  id, store, kind, title: 't', description: '', code: 'X', benefit: '10%', conditions: '', sourceUrl: 'https://x.pe', validFrom: '2020-01-01', validUntil, verifiedAt: '2026-12-09',
});

afterEach(() => vi.unstubAllGlobals());

describe('Cupones', () => {
  it('formatea la fecha sin desfase de zona horaria', () => {
    expect(fechaCorta('2026-12-31')).toMatch(/31/);
    expect(fechaCorta('2026-12-31')).toMatch(/2026/);
  });
  it('arma los filtros con cantidades', () => {
    const lista = [c('a', 'Promart', 'coupon'), c('b', 'Promart', 'card'), c('d', 'Efe', 'card')];
    expect(opcionesTienda(lista)).toEqual([{ tienda: 'Efe', cantidad: 1 }, { tienda: 'Promart', cantidad: 2 }]);
    expect(opcionesTipo(lista).map((o) => [o.tipo, o.cantidad])).toEqual([['coupon', 1], ['card', 2]]);
  });
  it('usa /api/cupones cuando existe', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ actualizado: '2026-12-09', cupones: [c('a', 'Promart', 'coupon')] }))));
    const r = await getCupones();
    expect(r.cupones).toHaveLength(1);
  });
  it('si /api/cupones aún no existe, lee /cupones.js y deja solo los vigentes', async () => {
    const js = `(function () {\n  var todos = ${JSON.stringify([c('a', 'Promart', 'coupon'), c('vencido', 'Efe', 'card', '2020-06-30')])};\n  window.x = 1;\n})();\n`;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (String(url).endsWith('/api/cupones') ? new Response('{}', { status: 404 }) : new Response(js))));
    const r = await getCupones();
    expect(r.cupones.map((x) => x.id)).toEqual(['a']);
  });
});

describe('fechas de cupones (como el sitio actual)', () => {
  it('vence y última comprobación', () => {
    expect(fechaCupon('2026-12-31').replace(/ /g, ' ')).toBe('31 dic. 2026');
    expect(fechaHora('2026-12-09T12:00:00-05:00').replace(/[  ]/g, ' ')).toMatch(/^9 dic. 2026, 12:00 p\. ?m\.$/);
  });
});
