import Link from 'next/link';
import { Cuenta, EnlaceSeccion } from '@/features/cuenta/Cuenta';

const SECCIONES = [
  { href: '/', texto: 'Comparar' },
  { href: '/descuentos', texto: 'Descuentos' },
  { href: '/monitoreados', texto: 'Monitoreados' },
  { href: '/cupones', texto: 'Cupones' },
] as const;

export function Cabecera({ actual }: { actual?: string }) {
  return (
    <header className="cabecera">
      <div className="contenedor cabecera-in">
        <Link href="/" aria-label="Preciazo, inicio">
          <img src="/nombre.svg" alt="Preciazo" width={110} height={24} />
        </Link>
        <nav aria-label="Secciones">
          {SECCIONES.map((s) => <EnlaceSeccion key={s.href} href={s.href} texto={s.texto} actual={actual === s.href} />)}
        </nav>
        <div className="cabecera-cuenta"><Cuenta /></div>
      </div>
    </header>
  );
}
