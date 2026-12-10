import { redirect } from 'next/navigation';
import { LEGADO } from '@/lib/config';

// Mientras el comparador no esté migrado, la búsqueda se hace en el sitio actual.
export default async function Buscar(props: PageProps<'/buscar'>) {
  const { q } = await props.searchParams;
  const texto = (Array.isArray(q) ? q[0] : q || '').slice(0, 120);
  redirect(`${LEGADO}/?q=${encodeURIComponent(texto)}`);
}
