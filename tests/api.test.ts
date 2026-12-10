import { describe, it, expect, vi, afterEach } from 'vitest';
import { getCategorias, ApiError } from '@/lib/api';

const arbol = { arbol: [{ slug: 'tecnologia', nombre: 'Tecnología', sub: [{ slug: 'celulares', nombre: 'Celulares', ofertas: 200, productos: 556 }] }] };

afterEach(() => vi.unstubAllGlobals());

describe('API del sitio actual', () => {
  it('lee el árbol de categorías', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(arbol), { status: 200 })));
    const cats = await getCategorias();
    expect(cats[0].sub[0].nombre).toBe('Celulares');
  });

  it('avisa claro si la API cambia de forma', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ arbol: [{ nombre: 'Sin slug' }] }), { status: 200 })));
    await expect(getCategorias()).rejects.toBeInstanceOf(ApiError);
  });

  it('avisa si la API responde con error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
    await expect(getCategorias()).rejects.toThrow('503');
  });
});
