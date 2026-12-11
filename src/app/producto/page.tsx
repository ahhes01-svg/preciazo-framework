import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Esqueleto, Ficha, Mensaje } from '@/features/producto/Ficha';
import { getFichaElegida } from '@/lib/api';

type Props = PageProps<'/producto'>;
const uno = (v: string | string[] | undefined) => ((Array.isArray(v) ? v[0] : v) ?? '').trim();

// Título de la pestaña como el sitio actual: el nombre del producto elegido. La consulta se comparte
// con la de la página (misma dirección: Next la pide una sola vez).
export async function generateMetadata(props: Props): Promise<Metadata> {
  const sp = await props.searchParams;
  const q = uno(sp.q), id = uno(sp.id) || null;
  if (q.length < 2) return { title: 'Producto' };
  const d = await getFichaElegida(q, id, uno(sp.from)).catch(() => null);
  const nombre = d?.selected?.title || d?.title || q;
  return { title: { absolute: `${nombre} · Preciazo Perú` } };
}

// «Detalles» de un resultado: /producto?q=<consulta>&id=<oferta>&from=<búsqueda>. Mientras las
// tiendas responden se ve la silueta; la página llega armada desde el servidor.
export default async function Producto(props: Props) {
  const sp = await props.searchParams;
  const q = uno(sp.q), id = uno(sp.id) || null, from = uno(sp.from);
  if (q.length < 2) return <Mensaje>No se indicó un producto. <a href="/">Volver al buscador</a></Mensaje>;
  return (
    <div className="pa-pagina">
      <Suspense key={`${q}|${id}`} fallback={<Esqueleto />}>
        <Ficha q={q} id={id} from={from} />
      </Suspense>
    </div>
  );
}
