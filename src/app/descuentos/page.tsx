import { redirect } from 'next/navigation';
import { DEFAULT_CAT } from '@/features/descuentos/estado';

// /descuentos abre Celulares con los mismos filtros de la dirección (como el sitio actual).
export default async function Descuentos(props: PageProps<'/descuentos'>) {
  const sp = await props.searchParams;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (k !== 'cat') for (const x of [v].flat()) if (x != null) q.set(k, x);
  const cat = typeof sp.cat === 'string' && /^[a-z0-9-]+\/[a-z0-9-]+$/.test(sp.cat) ? sp.cat : DEFAULT_CAT;
  const s = q.toString();
  redirect(`/descuentos/${cat}${s ? `?${s}` : ''}`);
}
