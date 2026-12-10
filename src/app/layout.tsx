import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Preciazo Perú', template: '%s | Preciazo' },
  description: 'Compara y monitorea precios reales en tiendas peruanas.',
  icons: { icon: '/icono.png' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE">
      <body>{children}</body>
    </html>
  );
}
