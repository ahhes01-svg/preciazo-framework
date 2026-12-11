import type { MetadataRoute } from 'next';
import { SITIO } from '@/lib/sitio';

// Igual que robots.txt del sitio actual.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', disallow: ['/api/', '/monitoreados'] },
    sitemap: `${SITIO}/sitemap.xml`,
  };
}
