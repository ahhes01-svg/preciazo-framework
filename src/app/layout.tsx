import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Marco } from '@/components/marco/Marco';
import { SCRIPT_TEMA } from '@/components/marco/Tema';
import { ProveedorSesion } from '@/features/cuenta/Sesion';
import { ReporteErrores } from '@/components/sistema/ReporteErrores';
import { SITIO } from '@/lib/sitio';

export const metadata: Metadata = {
  title: { default: 'Preciazo Perú', template: '%s | Preciazo' },
  description: 'Compara y monitorea precios reales en tiendas peruanas.',
  metadataBase: new URL(SITIO),
  icons: {
    icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }, { url: '/marca/icono-32.png', sizes: '32x32', type: 'image/png' }],
    apple: '/marca/apple-touch-icon.png',
  },
  openGraph: {
    type: 'website', locale: 'es_PE', siteName: 'Preciazo',
    title: 'Preciazo Perú', description: 'Compara y monitorea precios reales en tiendas peruanas.',
    images: [{ url: '/marca/icono-512.png', width: 512, height: 512, alt: 'Preciazo' }],
  },
};
export const viewport: Viewport = { themeColor: '#f5f5f7' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // El tema (claro u oscuro) se aplica antes de pintar: la clase de <html> puede no coincidir con
    // la del servidor, por eso suppressHydrationWarning.
    <html lang="es-PE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
        <ReporteErrores />
        <ProveedorSesion>
          <Marco>{children}</Marco>
        </ProveedorSesion>
      </body>
    </html>
  );
}
