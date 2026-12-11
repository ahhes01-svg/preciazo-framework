// Dirección pública del sitio (para sitemap, robots y enlaces absolutos). Se fija con
// NEXT_PUBLIC_SITIO al cambiar de dominio; si no, la de producción de Vercel.
export const SITIO = (process.env.NEXT_PUBLIC_SITIO
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://preciazo-framework.vercel.app')
).replace(/\/$/, '');
