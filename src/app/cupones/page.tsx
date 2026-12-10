import type { Metadata } from 'next';
import { Cabecera } from '@/components/Cabecera';
import { Pendiente } from '@/components/Pendiente';

export const metadata: Metadata = { title: 'Cupones' };

export default function Pagina() {
  return (
    <>
      <Cabecera actual="/cupones" />
      <main className="contenedor">
        <h1 className="titulo">Cupones</h1>
        <Pendiente ruta="/cupones" nombre="Cupones" />
      </main>
    </>
  );
}
