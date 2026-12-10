import { Cabecera } from '@/components/Cabecera';

// Comparar (portada + buscador). Es la parte más grande del sitio actual (unos 40 parches): se
// migra al final. Por ahora, el buscador lleva a /buscar, que usa el sitio actual.
export default function Inicio() {
  return (
    <>
      <Cabecera actual="/" />
      <main className="contenedor">
        <h1 className="titulo">Encuentra tu preciazo.</h1>
        <p className="sub">Buscamos el mismo modelo en las principales tiendas del Perú y te mostramos dónde está más barato hoy.</p>
        <form action="/buscar" role="search" className="tarjeta" style={{ display: 'flex', gap: 12 }}>
          <label htmlFor="q" style={{ position: 'absolute', left: -9999 }}>Producto o modelo</label>
          <input id="q" name="q" placeholder="Ej.: iPhone 17 Pro 256 GB" required maxLength={120}
            style={{ flex: 1, minHeight: 44, border: '1px solid var(--ap-line)', borderRadius: 999, padding: '0 16px', font: 'inherit', background: 'var(--ap-surface)', color: 'var(--ap-ink)' }} />
          <button type="submit" style={{ minHeight: 44, padding: '0 20px', border: 0, borderRadius: 999, background: 'var(--ap-blue)', color: '#fff', font: 'inherit', fontWeight: 600, cursor: 'pointer' }}>Buscar precios</button>
        </form>
      </main>
    </>
  );
}
