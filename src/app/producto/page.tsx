import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Esqueleto, Ficha, Mensaje } from '@/features/producto/Ficha';

type Props = PageProps<'/producto'>;
const uno = (v: string | string[] | undefined) => ((Array.isArray(v) ? v[0] : v) ?? '').trim();

export async function generateMetadata(props: Props): Promise<Metadata> {
  const q = uno((await props.searchParams).q);
  return { title: q ? `${q} · precios en tiendas del Perú` : 'Producto' };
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
