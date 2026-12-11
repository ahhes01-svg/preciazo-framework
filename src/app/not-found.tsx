import type { Metadata } from 'next';
import Link from 'next/link';
import './sistema.css';

export const metadata: Metadata = { title: 'Página no encontrada', robots: { index: false } };

// Mismo contenido que 404.html del sitio actual, dentro del marco común.
export default function NoEncontrada() {
  return (
    <div className="pz-sistema">
      <p className="pz-sistema-codigo">Error 404</p>
      <h1 className="titulo">No encontramos esta página</h1>
      <p className="sub">Puede que el enlace esté incompleto o que la página ya no exista. Busca el producto que querías comparar:</p>
      <form action="/" method="get" role="search" className="pz-sistema-buscar">
        <label htmlFor="pz-404-q" className="pz-sr">Producto a buscar</label>
        <input id="pz-404-q" name="q" type="search" placeholder="Ej.: iPhone 17 Pro 256 GB" autoComplete="off" required maxLength={120} />
        <button type="submit" className="pz-sistema-btn">Buscar precios</button>
      </form>
      <Link href="/" className="pz-sistema-link">Ir al inicio</Link>
    </div>
  );
}
