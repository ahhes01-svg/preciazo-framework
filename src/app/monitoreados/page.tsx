import type { Metadata } from 'next';
import { Monitoreados } from '@/features/monitoreados/Monitoreados';

export const metadata: Metadata = { title: 'Productos monitoreados' };

// La lista es de cada cuenta: se pide desde el navegador, con la sesión de la persona.
export default function Pagina() {
  return (
    <>
      <div><Monitoreados /></div>
    </>
  );
}
