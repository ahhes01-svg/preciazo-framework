import type { NextConfig } from 'next';

// Sitio actual (preciazo-peru): motor del comparador, base de datos y API. Este frontend lo usa
// mientras dura la migración; las rutas que todavía no existen aquí se sirven desde allá.
const LEGADO = process.env.PRECIAZO_API_ORIGIN || 'https://preciazo-peru.vercel.app';

// Cabeceras de seguridad básicas para todas las páginas.
const SEGURIDAD = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const config: NextConfig = {
  poweredByHeader: false,
  // Direcciones viejas del sitio actual (enlaces guardados o compartidos) → las de ahora.
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/producto.html', destination: '/producto', permanent: true },
      { source: '/privacidad.html', destination: '/privacidad', permanent: true },
      { source: '/terminos.html', destination: '/terminos', permanent: true },
      { source: '/404.html', destination: '/', permanent: false },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: SEGURIDAD },
      // Íconos y logos cambian muy poco.
      { source: '/marca/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] },
    ];
  },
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
