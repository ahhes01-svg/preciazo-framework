import { describe, it, expect } from 'vitest';
import { capacidades, comparaciones, esElegido, esUsado, filtrar, filtrosActivos, FILTROS_INICIALES, normalizar, parcial, rutaNormal } from '@/features/comparar/logica';
import { primerNombre } from '@/features/portada/Buscador';
import { anchoBarra, eventoDeHoy, iniciales, resumir } from '@/features/portada/datos';
import type { Resultado } from '@/lib/api';

const r = (x: Partial<Resultado>): Resultado => ({ id: x.id || Math.random().toString(36), title: 't', url: 'https://x.pe/p', store: 'S', storeId: 's', price: 100, kind: 'product', engine: 'local-v1', tier: 'exact', priceVerified: true, ...x } as Resultado);

describe('comparador (mismas reglas que el sitio actual)', () => {
  it('normaliza consultas y títulos', () => {
    expect(normalizar('iPhone17 Pro Max 256 GB')).toBe('iphone 17 pro max 256gb');
    expect(normalizar('PlayStation 5 Slim')).toBe('ps5 slim');
    expect(normalizar('samsugn galaxy s25')).toBe('samsung galaxy s25');
    expect(normalizar('iphone 16 128')).toBe('iphone 16 128gb');
  });
  it('mientras llegan las tiendas reparte los primeros puestos entre tiendas', () => {
    const muchos = [...Array.from({ length: 60 }, (_, i) => r({ id: `a${i}`, storeId: 'a', price: 10 + i })), ...Array.from({ length: 5 }, (_, i) => r({ id: `b${i}`, storeId: 'b', price: 500 + i }))];
    const p = parcial(muchos);
    expect(p).toHaveLength(48);
    expect(p.filter((x) => x.storeId === 'b')).toHaveLength(3); // 3 por tienda en la primera pasada
  });
  it('filtra por tienda, condición, pago y precio; los accesorios solo si se piden', () => {
    const l = [r({ id: '1', storeId: 'a' }), r({ id: '2', storeId: 'b', title: 'iPhone reacondicionado' }), r({ id: '3', kind: 'accessory' }), r({ id: '4', storeId: 'a', price: 900, cardPrice: 850 })];
    expect(filtrar(l, FILTROS_INICIALES).map((x) => x.id)).toEqual(['1', '4']);
    expect(filtrar(l, { ...FILTROS_INICIALES, condicion: 'refurbished' }).map((x) => x.id)).toEqual(['2']);
    expect(filtrar(l, { ...FILTROS_INICIALES, pago: 'card' }).map((x) => x.id)).toEqual(['4']);
    expect(filtrar(l, { ...FILTROS_INICIALES, accesorios: true, max: '500' }).map((x) => x.id)).toEqual(['1', '3']);
    expect(filtrosActivos({ ...FILTROS_INICIALES, tienda: 'a', min: '10' }, [['a', 'Coolbox']]).map((x) => x.label)).toEqual(['Tienda: Coolbox', 'Desde S/ 10']);
    expect(esUsado({ title: 'Celular Open Box', condition: null })).toBe(true);
  });
  it('compara el mismo título en dos o más tiendas', () => {
    const g = comparaciones([r({ id: '1', title: 'AirPods Pro 3', storeId: 'a', price: 800 }), r({ id: '2', title: 'Airpods  PRO 3', storeId: 'b', price: 700 }), r({ id: '3', title: 'Otro', storeId: 'a' })], 'all');
    expect(g).toHaveLength(1);
    expect([g[0].best, g[0].saving]).toEqual([700, 100]);
  });
  it('chips de capacidad solo si la búsqueda no la dice', () => {
    const t = ['iPhone 17 Pro 256GB', 'iPhone 17 Pro 256 GB', 'iPhone 17 Pro 512GB', 'iPhone 17 Pro 512GB azul', 'iPhone 17 Pro 1TB', 'x'];
    expect(capacidades('iphone 17 pro', t)).toEqual(['256GB', '512GB']);
    expect(capacidades('iphone 17 pro 256gb', t)).toEqual([]);
  });
  it('reconoce el producto elegido en Descuentos', () => {
    expect(esElegido(r({ id: 'oechsle:123:9' }), 'oechsle:123', '')).toBe(true);
    expect(esElegido(r({ url: 'https://www.oechsle.pe/x/p/' }), 'otro:1', rutaNormal('https://oechsle.pe/X/p'))).toBe(true);
  });
});

describe('portada', () => {
  it('resumen: mejor precio por tienda y ahorro frente a la mediana', () => {
    const s = resumir([
      { kind: 'product', tier: 'exact', priceVerified: true, price: 100, storeId: 'a', store: 'A' },
      { kind: 'product', tier: 'exact', priceVerified: true, price: 90, storeId: 'a', store: 'A' },
      { kind: 'product', tier: 'exact', priceVerified: true, price: 130, storeId: 'b', store: 'B' },
      { kind: 'product', tier: 'exact', priceVerified: true, price: 150, storeId: 'c', store: 'C' },
      { kind: 'accessory', tier: 'exact', priceVerified: true, price: 5, storeId: 'd', store: 'D' },
    ]);
    expect([s?.best.price, s?.stores, s?.saving]).toEqual([90, 3, 40]);
    expect(resumir([{ kind: 'product', tier: 'exact', priceVerified: true, price: 1, storeId: 'a', store: 'A' }])).toBeNull();
    expect(anchoBarra(100, 100, 200)).toBeCloseTo(0.18);
  });
  it('aviso de fechas', () => {
    expect(eventoDeHoy('2026-12-10', null)?.titulo).toBe('Faltan 15 días para Navidad');
    expect(eventoDeHoy('2026-12-24', null)?.titulo).toBe('Mañana es Navidad');
    expect(eventoDeHoy('2026-12-10', 'navidad-2026')).toBeNull();
  });
  it('nombres', () => {
    expect(primerNombre({ name: 'MARÍA José Pérez' })).toBe('María');
    expect(primerNombre({ email: 'juan.perez@x.pe' })).toBe('Juan');
    expect(iniciales('Tiendas EFE')).toBe('EFE');
    expect(iniciales('La Curacao')).toBe('LC');
  });
});

describe('precarga de búsquedas (mismas listas que el sitio actual)', async () => {
  const { ALTA, FIJAS, ROTAN, sirve } = await import('@/features/comparar/precarga');
  it('listas', () => {
    expect(FIJAS).toHaveLength(6); expect(ALTA).toHaveLength(15); expect(ROTAN).toHaveLength(40);
  });
  it('no guarda respuestas con operadoras caídas', () => {
    expect(sirve({ checks: [{ id: 'movistar', status: 'error' }] } as never)).toBe(false);
    expect(sirve({ checks: [{ id: 'falabella', status: 'error' }, { id: 'claro', status: 'ok' }] } as never)).toBe(true);
  });
});

describe('búsqueda de «Detalles»', async () => {
  const { consultaDetalle } = await import('@/features/comparar/logica');
  it('no pierde «Pro» antes del número de modelo', () => {
    expect(consultaDetalle('airpods 3', 'airpods pro 3', 'Audífonos Airpods Pro 3')).toBe('airpods pro 3');
  });
  it('con una búsqueda amplia usa la del motor', () => {
    expect(consultaDetalle('iphone 17 pro 256gb', 'iphone', 'iPhone 17 Pro 256GB Naranja')).toBe('iphone 17 pro 256gb');
    expect(consultaDetalle('galaxy s26 ultra 256gb', 'samsung galaxy s26 ultra', 'Samsung Galaxy S26 Ultra 256GB')).toBe('samsung galaxy s26 ultra 256gb');
  });
});
