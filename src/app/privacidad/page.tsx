import type { Metadata } from 'next';
import { PRIVACIDAD } from '@/features/legal/textos';
import '@/features/legal/legal.css';

export const metadata: Metadata = { title: 'Política de privacidad', description: 'Cómo trata Preciazo, el comparador de precios del Perú, los datos de sus visitantes.' };

// Texto fijo y propio (copiado del sitio actual): se inserta tal cual.
export default function Pagina() {
  return <article className="pz-legal" dangerouslySetInnerHTML={{ __html: PRIVACIDAD }} />;
}
