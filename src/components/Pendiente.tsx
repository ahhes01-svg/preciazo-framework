import { LEGADO } from '@/lib/config';

// Sección que todavía no se migró: se explica y se enlaza a la misma ruta del sitio actual.
export function Pendiente({ ruta, nombre }: { ruta: string; nombre: string }) {
  return (
    <p className="aviso">
      {nombre} todavía funciona en el sitio actual. <a href={`${LEGADO}${ruta}`}>Abrir {nombre} en el sitio actual</a>.
    </p>
  );
}
