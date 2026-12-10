import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecera } from '@/components/Cabecera';
import { getCategorias } from '@/lib/api';

export const metadata: Metadata = { title: 'Descuentos' };

// Primer uso real de la API del sitio actual: el árbol de categorías de Descuentos.
export default async function Descuentos() {
  let categorias;
  try {
    categorias = await getCategorias();
  } catch {
    categorias = null;
  }
  return (
    <>
      <Cabecera actual="/descuentos" />
      <main className="contenedor">
        <h1 className="titulo">Descuentos</h1>
        <p className="sub">En verde, lo que comprobamos. En gris, lo que dice la tienda.</p>
        {!categorias ? (
          <p className="aviso">No se pudieron cargar las categorías. Intenta de nuevo en unos minutos.</p>
        ) : (
          <div className="grilla">
            {categorias.map((c) => (
              <section key={c.slug} className="tarjeta" aria-labelledby={`cat-${c.slug}`}>
                <h2 id={`cat-${c.slug}`} style={{ margin: '0 0 10px', fontSize: '1.125rem' }}>{c.nombre}</h2>
                <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
                  {c.sub.filter((s) => (s.ofertas ?? 0) > 0).map((s) => (
                    <li key={s.slug}>
                      <Link href={`/descuentos/${c.slug}/${s.slug}`}>{s.nombre}</Link>
                      {s.ofertas ? <span style={{ color: 'var(--ap-ink-2)' }}> · {s.ofertas.toLocaleString('es-PE')}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
