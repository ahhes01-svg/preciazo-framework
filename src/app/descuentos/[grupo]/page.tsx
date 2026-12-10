import { redirect } from 'next/navigation';
import { destinoValido } from '@/features/descuentos/estado';
import { getCategorias } from '@/lib/api';

// /descuentos/<grupo> abre la primera subcategoría del grupo (como el sitio actual).
export default async function Grupo(props: PageProps<'/descuentos/[grupo]'>) {
  const { grupo } = await props.params;
  const arbol = await getCategorias().catch(() => []);
  redirect(`/descuentos/${destinoValido(arbol, grupo)}`);
}
