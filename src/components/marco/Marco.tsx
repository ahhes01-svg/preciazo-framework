'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { Cuenta } from '@/features/cuenta/Cuenta';
import { useSesion } from '@/features/cuenta/Sesion';
import { useCalentarPopulares } from '@/features/comparar/precarga';
import { useAvisosNuevos } from '@/features/monitoreados/avisos';
import { AgregarEnlace } from '@/features/monitoreados/AgregarEnlace';
import { BotonTema } from './Tema';
import { Icono, ICONOS } from './iconos';
import './marco.css';

// Marco del sitio, igual al actual: cabecera (logo, buscador fuera de Comparar, modo oscuro,
// «Agregar enlace», cuenta), menú lateral (en celular, un cajón) y pie.
const SECCIONES = [
  { href: '/', id: 'comparar', texto: 'Comparar', icono: ICONOS.buscar },
  { href: '/descuentos', id: 'descuentos', texto: 'Descuentos', icono: ICONOS.descuento },
  { href: '/monitoreados', id: 'monitoreados', texto: 'Monitoreados', icono: ICONOS.actividad },
  { href: '/cupones', id: 'cupones', texto: 'Cupones', icono: ICONOS.cupon },
] as const;

export function seccionDe(ruta: string): (typeof SECCIONES)[number]['id'] {
  if (ruta === '/descuentos' || ruta.startsWith('/descuentos/')) return 'descuentos';
  if (ruta.startsWith('/monitoreados')) return 'monitoreados';
  if (ruta.startsWith('/cupones')) return 'cupones';
  return 'comparar';
}

export function Marco({ children }: { children: ReactNode }) {
  const ruta = usePathname();
  const actual = seccionDe(ruta);
  const [menu, setMenu] = useState(false);
  const [agregar, setAgregar] = useState(false);
  const { faltaSesion, pedirSesion } = useSesion();
  useCalentarPopulares();
  const avisos = useAvisosNuevos();

  // El cajón se cierra al cambiar de página o con Escape.
  useEffect(() => { setMenu(false); }, [ruta]);
  useEffect(() => {
    if (!menu) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [menu]);
  // En Descuentos el menú lateral se repliega a íconos (más espacio para las categorías).
  useEffect(() => { document.documentElement.setAttribute('data-seccion', actual); }, [actual]);

  return (
    <div className="pz-app">
      <header className="pz-cab">
        <div className="pz-cab-fila">
          <button type="button" className="pz-cab-menu" aria-label={menu ? 'Cerrar menú' : 'Abrir menú'} aria-controls="main-navigation" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <Icono d={menu ? ICONOS.cerrar : ICONOS.menu} size={24} />
          </button>
          <Link href="/" className="pz-cab-logo" aria-label="Preciazo, ir al inicio">
            <img src="/marca/icono.svg" alt="" width={40} height={40} className="pz-cab-icono" />
            <img src="/marca/nombre.svg" alt="Preciazo" width={112} height={26} className="pz-nombre" />
            <img src="/marca/nombre-oscuro.svg" alt="" width={112} height={26} className="pz-nombre-oscuro" />
          </Link>
          {actual !== 'comparar' ? <BuscadorCabecera className="is-ancho" /> : null}
          <div className="pz-cab-acciones">
            <BotonTema />
            <button type="button" className="pz-cab-agregar" aria-label="Agregar enlace" title="Agregar enlace"
              onClick={() => (faltaSesion ? pedirSesion('monitor') : setAgregar(true))}>
              <Icono d={ICONOS.mas} size={18} /><span>Agregar enlace</span>
            </button>
            <Cuenta />
          </div>
        </div>
        {actual !== 'comparar' ? <BuscadorCabecera className="is-celular" /> : null}
      </header>

      <div className="pz-cuerpo">
        {menu ? <button type="button" className="pz-velo" aria-label="Cerrar menú" onClick={() => setMenu(false)} /> : null}
        <aside id="main-navigation" className={`pz-lateral${menu ? ' is-abierto' : ''}`}>
          <nav aria-label="Navegación principal">
            {SECCIONES.map((s) => (
              <EnlaceMenu key={s.id} {...s} actual={actual === s.id} cuenta={s.id === 'monitoreados' ? avisos : 0} />
            ))}
          </nav>
        </aside>
        <main className="pz-main" id="contenido">
          {children}
          <Pie />
        </main>
      </div>
      {agregar ? <AgregarEnlace cerrar={() => setAgregar(false)} /> : null}
    </div>
  );
}

// Sin sesión, Monitoreados y Cupones piden entrar con Google (como el sitio actual).
function EnlaceMenu({ href, id, texto, icono, actual, cuenta }: { href: string; id: string; texto: string; icono: string; actual: boolean; cuenta: number }) {
  const { faltaSesion, pedirSesion } = useSesion();
  const motivo = id === 'monitoreados' ? 'lista' : id === 'cupones' ? 'cupones' : null;
  return (
    <Link href={href} data-nav={id} aria-current={actual ? 'page' : undefined}
      onClick={(e) => { if (motivo && faltaSesion && !actual) { e.preventDefault(); pedirSesion(motivo); } }}>
      <Icono d={icono} size={18} /><span>{texto}</span>
      {cuenta > 0 ? <span className="pz-nav-cuenta" aria-label={`${cuenta} ${cuenta === 1 ? 'aviso nuevo' : 'avisos nuevos'}`}>{cuenta}</span> : null}
    </Link>
  );
}

// Buscador de la barra superior, fuera de Comparar: abre Comparar con la búsqueda.
function BuscadorCabecera({ className }: { className: string }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const id = `pz-nav-q-${className}`;
  return (
    <form className={`pz-navq ${className}`} role="search" action="/" method="get"
      onSubmit={(e) => { e.preventDefault(); const t = q.trim(); if (!t) return; router.push(`/?q=${encodeURIComponent(t.slice(0, 120))}`); }}>
      <label htmlFor={id} className="pz-sr">Buscar un producto en todas las tiendas</label>
      <Icono d={ICONOS.buscar} size={18} />
      <input type="search" id={id} name="q" autoComplete="off" enterKeyHint="search" maxLength={120} placeholder="Ej.: iPhone 17 Pro 256 GB" value={q} onChange={(e) => setQ(e.target.value)} />
      <button type="submit" className="pz-navq-go">Buscar</button>
    </form>
  );
}

function Pie() {
  return (
    <footer className="pz-footer">
      <div className="pz-footer-trust">
        <span className="pz-footer-icon"><Icono d={ICONOS.escudo} size={20} strokeWidth={1.6} /></span>
        <div>
          <p className="pz-footer-title">Sin precios inventados</p>
          <p className="pz-footer-text">Mostramos la fuente y avisamos cuando una tienda requiere registro manual.</p>
        </div>
      </div>
      <div className="pz-footer-meta">
        <nav className="pz-footer-links" aria-label="Información legal">
          <a href="/privacidad">Política de privacidad</a>
          <a href="/terminos">Términos y condiciones</a>
        </nav>
        <p className="pz-footer-copy">© {new Date().getFullYear()} Preciazo Perú</p>
      </div>
    </footer>
  );
}
