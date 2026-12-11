import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Marco } from '@/components/marco/Marco';
import { SCRIPT_TEMA } from '@/components/marco/Tema';
import { ProveedorSesion } from '@/features/cuenta/Sesion';

export const metadata: Metadata = {
  title: { default: 'Preciazo Perú', template: '%s | Preciazo' },
  description: 'Compara y monitorea precios reales en tiendas peruanas.',
  icons: { icon: '/icono.png', apple: '/marca/apple-touch-icon.png' },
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
        <ProveedorSesion>
          <Marco>{children}</Marco>
        </ProveedorSesion>
      </body>
    </html>
  );
}
