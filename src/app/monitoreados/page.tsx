import type { Metadata } from 'next';
import { Cabecera } from '@/components/Cabecera';
import { Pendiente } from '@/components/Pendiente';

export const metadata: Metadata = { title: 'Monitoreados' };

export default function Pagina() {
  return (
    <>
      <Cabecera actual="/monitoreados" />
      <main className="contenedor">
        <h1 className="titulo">Monitoreados</h1>
        <Pendiente ruta="/monitoreados" nombre="Monitoreados" />
      </main>
    </>
  );
}
