import type { NextConfig } from 'next';

// Sitio actual (preciazo-peru): motor del comparador, base de datos y API. Este frontend lo usa
// mientras dura la migración; las rutas que todavía no existen aquí se sirven desde allá.
const LEGADO = process.env.PRECIAZO_API_ORIGIN || 'https://preciazo-peru.vercel.app';

const config: NextConfig = {
  async rewrites() {
    return {
      // La API siempre viene del sitio actual (mismo origen para el navegador: sin CORS).
      beforeFiles: [{ source: '/api/:path*', destination: `${LEGADO}/api/:path*` }],
      afterFiles: [],
      // Archivos del sitio actual que este frontend reutiliza (logos de tiendas y de la marca).
      // Las páginas que aún no están migradas NO se reenvían: enlazan al sitio actual.
      fallback: [
        { source: '/store-logos/:path*', destination: `${LEGADO}/store-logos/:path*` },
        { source: '/marca/:path*', destination: `${LEGADO}/marca/:path*` },
        // Páginas legales (estáticas) del sitio actual.
        { source: '/privacidad', destination: `${LEGADO}/privacidad` },
        { source: '/terminos', destination: `${LEGADO}/terminos` },
      ],
    };
  },
};

export default config;
