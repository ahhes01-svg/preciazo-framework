import { Cabecera } from '@/components/Cabecera';
import { Pendiente } from '@/components/Pendiente';

// Listado de una subcategoría: se migra en la etapa de Descuentos (hoy categorias.js).
export default async function Subcategoria(props: PageProps<'/descuentos/[grupo]/[sub]'>) {
  const { grupo, sub } = await props.params;
  return (
    <>
      <Cabecera actual="/descuentos" />
      <main className="contenedor">
        <h1 className="titulo">Descuentos</h1>
        <Pendiente ruta={`/descuentos/${grupo}/${sub}`} nombre="Este listado" />
      </main>
    </>
  );
}
