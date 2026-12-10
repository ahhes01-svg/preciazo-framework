import type { Metadata } from 'next';
import { Cabecera } from '@/components/Cabecera';
import { Monitoreados } from '@/features/monitoreados/Monitoreados';

export const metadata: Metadata = { title: 'Monitoreados' };

// La lista es de cada cuenta: se pide desde el navegador, con la sesión de la persona.
export default function Pagina() {
  return (
    <>
      <Cabecera actual="/monitoreados" />
      <main className="contenedor"><Monitoreados /></main>
    </>
  );
}
