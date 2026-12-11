import { redirect } from 'next/navigation';
import { Buscador } from '@/features/portada/Buscador';
import { Portada } from '@/features/portada/Portada';
import { Resultados } from '@/features/comparar/Resultados';

// Comparar: sin búsqueda, la portada; con ?q=…, el buscador compacto y los resultados.
export default async function Inicio(props: PageProps<'/'>) {
  const sp = await props.searchParams;
  const uno = (k: string) => { const v = sp[k]; return (Array.isArray(v) ? v[0] : v) ?? ''; };
  // Direcciones antiguas (?seccion=descuentos&cat=…) pasan a la forma nueva, como en el sitio actual.
  const seccion = uno('seccion'), cat = uno('cat');
  if (seccion || cat) {
    if (seccion === 'descuentos' || seccion === 'categorias' || cat) redirect(`/descuentos${/^[a-z0-9-]+\/[a-z0-9-]+$/.test(cat) ? `/${cat}` : ''}`);
    if (seccion === 'monitoreados' || seccion === 'monitoreo') redirect('/monitoreados');
    if (seccion === 'cupones') redirect('/cupones');
  }
  const q = uno('q').trim().slice(0, 120);
  return (
    <>
      <Buscador q={q} />
      {q ? <Resultados key={q} q={q} /> : <Portada />}
    </>
  );
}
