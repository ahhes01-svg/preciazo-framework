import type { Metadata } from 'next';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { Descuentos } from '@/features/descuentos/Descuentos';
import { buscarCat, destinoValido, leerEstado, type Estado } from '@/features/descuentos/estado';
import { getCategorias, getRevisado, type Categoria, type Listado } from '@/lib/api';
import { listadoDescuentos } from '@/features/descuentos/orden';

type Props = PageProps<'/descuentos/[grupo]/[sub]'>;

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { grupo, sub } = await props.params;
  const found = buscarCat(await getCategorias().catch(() => []), `${grupo}/${sub}`);
  return { title: found ? `Ofertas en ${found.sub.nombre}` : 'Descuentos' };
}

// Listado de una subcategoría. Todo el estado (pestaña, filtros, orden) va en la dirección, así un
// enlace abre la misma vista; la lista llega ya armada desde el servidor.
export default async function Subcategoria(props: Props) {
  const [{ grupo, sub }, sp] = await Promise.all([props.params, props.searchParams]);
  const ahora = Date.now();
  let arbol;
  try { arbol = await getCategorias(); } catch { arbol = null; }
  if (!arbol) {
    return (
      <>
        <div>
          <h1 className="titulo">Descuentos</h1>
          <p className="aviso">No se pudieron cargar las categorías. Intenta de nuevo en unos minutos.</p>
        </div>
      </>
    );
  }
  const cat = destinoValido(arbol, grupo, sub);
  if (cat !== `${grupo}/${sub}`) redirect(`/descuentos/${cat}`);
  const estado = leerEstado(cat, sp, ahora);
  // La lista se pide sin esperarla: el menú, las pestañas y la silueta de las tarjetas se ven al
  // instante y los productos llegan apenas responde la API.
  const datos = listadoDescuentos(estado).catch((): Listado | null => null);
  const revisado = getRevisado().catch(() => null);
  return (
    <>
      <div>
        <h1 className="titulo">Descuentos</h1>
        <p className="sub">En verde, lo que comprobamos. En gris, lo que dice la tienda.</p>
        <Suspense fallback={<Descuentos arbol={arbol} estado={estado} datos={null} cargando ahora={ahora} revisado={null} />}>
          <ConDatos arbol={arbol} estado={estado} datos={datos} ahora={ahora} revisado={revisado} />
        </Suspense>
      </div>
    </>
  );
}

async function ConDatos({ datos, revisado, ...resto }: { arbol: Categoria[]; estado: Estado; datos: Promise<Listado | null>; ahora: number; revisado: Promise<string | null> }) {
  const [d, r] = await Promise.all([datos, revisado]);
  return <Descuentos {...resto} datos={d} revisado={r} />;
}
