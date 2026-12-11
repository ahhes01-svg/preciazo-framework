import type { Metadata } from 'next';
import { TERMINOS } from '@/features/legal/textos';
import '@/features/legal/legal.css';

export const metadata: Metadata = { title: 'Términos y condiciones', description: 'Condiciones de uso de Preciazo, el comparador de precios del Perú.' };

// Texto fijo y propio (copiado del sitio actual): se inserta tal cual.
export default function Pagina() {
  return <article className="pz-legal" dangerouslySetInnerHTML={{ __html: TERMINOS }} />;
}
