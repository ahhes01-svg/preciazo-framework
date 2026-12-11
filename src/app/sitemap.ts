import type { MetadataRoute } from 'next';
import { getCategorias } from '@/lib/api';
import { SITIO } from '@/lib/sitio';

// Mismas páginas que sitemap.xml del sitio actual; las categorías salen del árbol de Descuentos,
// así una categoría nueva entra sola. Se rehace cada día.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fijas = ['/', '/descuentos', '/cupones'];
  let categorias: string[] = [];
  try {
    categorias = (await getCategorias()).flatMap((g) => g.sub.map((s) => `/descuentos/${g.slug}/${s.slug}`));
  } catch { /* sin API: solo las fijas */ }
  return [...fijas, ...categorias].map((p) => ({ url: `${SITIO}${p === '/' ? '/' : p}`, changeFrequency: 'daily' }));
}
