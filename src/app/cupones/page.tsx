import type { Metadata } from 'next';
import { Cupones } from '@/features/cupones/Cupones';
import { getCupones } from '@/lib/api';

export const metadata: Metadata = {
  title: 'Cupones de descuento en tiendas del Perú',
  description: 'Códigos publicados por las tiendas y los bancos en sus términos oficiales, vigentes hoy.',
};

export default async function Pagina() {
  let datos;
  try { datos = await getCupones(); } catch { datos = null; }
  return (
    <>
      <div>
        <h1 className="titulo">Cupones y beneficios</h1>
        <p className="sub">Códigos publicados por las tiendas y los bancos en sus términos oficiales. Revisa las condiciones antes de pagar.</p>
        {datos ? <Cupones cupones={datos.cupones} actualizado={datos.actualizado} /> : <p className="aviso">No se pudieron cargar los cupones. Intenta de nuevo en unos minutos.</p>}
      </div>
    </>
  );
}
