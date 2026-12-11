import { describe, it, expect } from 'vitest';
import { aConsulta, aDireccion, cambiar, destinoValido, filtrosActivos, leerEstado, vistaDef } from '@/features/descuentos/estado';
import { fechaDeDetalle, diasMinimo, lecturaTarjeta, money, nombreComun } from '@/features/descuentos/formato';
import type { Categoria, Producto } from '@/lib/api';

const ANTES = Date.UTC(2026, 11, 10, 12);   // 10 dic: pestaña por defecto «descuento»
const DESPUES = Date.UTC(2026, 11, 18, 12); // 18 dic: «bajaron»

describe('estado de Descuentos (mismas reglas que categorias.js)', () => {
  it('pestaña por defecto según la fecha', () => {
    expect(vistaDef(ANTES)).toBe('descuento');
    expect(vistaDef(DESPUES)).toBe('bajaron');
  });
  it('lee la dirección y descarta valores no válidos', () => {
    const e = leerEstado('tecnologia/celulares', { vista: 'bajaron', orden: 'x', dmin: '40', tiendas: 'oechsle,carsa', pmin: '100', buscar: 'a'.repeat(80) }, ANTES);
    expect(e).toMatchObject({ vista: 'bajaron', orden: 'descuento', dmin: 0, tiendas: ['oechsle', 'carsa'], marcas: [], pmin: 100, pmax: null });
    expect(e.q).toHaveLength(60);
  });
  it('arma la dirección con comas y barras legibles, sin lo que es por defecto', () => {
    const e = leerEstado('tecnologia/celulares', { tiendas: 'oechsle,carsa', dmin: '30' }, ANTES);
    expect(aDireccion(e, ANTES)).toBe('/descuentos/tecnologia/celulares?dmin=30&tiendas=oechsle,carsa');
    expect(aDireccion({ ...e, vista: 'descuento' }, DESPUES)).toContain('vista=descuento');
  });
  it('la consulta a la API no manda «vista=descuento»', () => {
    const e = leerEstado('tecnologia/celulares', {}, ANTES);
    expect(aConsulta(e)).toBe('cat=tecnologia/celulares&orden=descuento&desde=0&n=25');
    expect(aConsulta({ ...e, vista: 'bajaron' }, 25)).toBe('cat=tecnologia/celulares&vista=bajaron&orden=descuento&desde=25&n=25');
  });
  it('al cambiar de categoría se limpian los filtros; al cambiar de pestaña, no', () => {
    const e = leerEstado('tecnologia/celulares', { tiendas: 'carsa', pmax: '900', dmin: '50' }, ANTES);
    expect(filtrosActivos(e)).toBe(3);
    expect(cambiar(e, { cat: 'tecnologia/tablets' })).toMatchObject({ tiendas: [], pmax: null, dmin: 0 });
    expect(cambiar(e, { vista: 'bajaron' })).toMatchObject({ tiendas: ['carsa'], pmax: 900 });
  });
  it('direcciones no válidas van a una subcategoría que existe', () => {
    const arbol = [{ slug: 'tecnologia', nombre: 'T', sub: [{ slug: 'vacia', nombre: 'V', descuentos: 0 }, { slug: 'celulares', nombre: 'C', descuentos: 5 }] }] as Categoria[];
    expect(destinoValido(arbol, 'tecnologia', 'celulares')).toBe('tecnologia/celulares');
    expect(destinoValido(arbol, 'tecnologia', 'nada')).toBe('tecnologia/celulares');
    expect(destinoValido(arbol, 'otra')).toBe('tecnologia/celulares');
  });
});

const p = (x: Partial<Producto>): Producto => ({ store: 's', tienda: 'S', id: 's:1', nombre: 'n', url: 'https://x.pe', precio: 100, ...x });

describe('formato de la tarjeta', () => {
  it('precios sin .00', () => {
    expect(money(1399)).toBe('S/ 1,399');
    expect(money(1865.5)).toBe('S/ 1,865.50');
  });
  it('bajada propia: no repite la etiqueta «bajó»', () => {
    const r = lecturaTarjeta(p({ precio: 90, anterior: 100, bajo: 10, antes: 200, etiqueta: { tipo: 'bajo', texto: 'Bajó S/ 10' } }), 'bajaron');
    expect(r).toMatchObject({ drop: true, pct: 10, antes: 100, tag: null });
  });
  it('oferta de la tienda: «antes» de la tienda y etiqueta propia aparte', () => {
    const r = lecturaTarjeta(p({ precio: 90, antes: 200, descuento: 55, etiqueta: { tipo: 'minimo', texto: 'Precio más bajo en 30 días' } }), 'descuento');
    expect(r).toMatchObject({ drop: false, rise: false, pct: 55, antes: 200 });
    expect(diasMinimo(r.tag?.texto)).toBe(30);
  });
  it('fecha corta del detalle', () => {
    expect(fechaDeDetalle('el 8 dic, según nuestro registro')).toBe('8 dic.');
    expect(fechaDeDetalle('sin fecha')).toBeNull();
  });
  it('nombre común de respaldo', () => {
    expect(nombreComun({ nombre: 'Televisor SAMSUNG Mini LED 55" UHD 4K', marca: 'Samsung' })).toBe('Televisor Samsung 55"');
    expect(nombreComun({ nombre: 'Celular Samsung Galaxy S25 Ultra 256GB', marca: 'Samsung' })).toBe('Celular Samsung Galaxy S25');
  });
});

describe('«Bajaron de precio»: primero lo más reciente', async () => {
  const { ordenarPorDia } = await import('@/features/descuentos/orden');
  it('ordena por día (hora de Lima) y respeta el orden dentro del día', () => {
    const it = (id: string, bajoEl: string | null) => ({ id, bajoEl }) as never;
    const r = ordenarPorDia([it('a', '2026-12-09T07:00:00Z'), it('b', '2026-12-11T07:00:00Z'), it('c', '2026-12-10T07:00:00Z'), it('d', '2026-12-11T08:00:00Z'), it('e', '2026-12-11T04:30:00Z')]);
    // 04:30 UTC del 11 = 23:30 del 10 en Lima.
    expect(r.map((x: { id: string }) => x.id)).toEqual(['b', 'd', 'c', 'e', 'a']);
  });
});

describe('Comparar desde Descuentos', async () => {
  const { textoUsado } = await import('@/features/comparar/logica');
  it('reconoce reacondicionados', () => {
    expect(textoUsado('iPhone 13 Pro 128GB Oro - Reacondicionado')).toBe(true);
    expect(textoUsado('IPHONE 13 PRO MAX 128GB APPLE PLATA REACONDICIONADO')).toBe(true);
    expect(textoUsado('Apple Iphone 13 128GB - Negro')).toBe(false);
  });
});
