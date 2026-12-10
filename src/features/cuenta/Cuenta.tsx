'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { cerrarSesion, eliminarCuenta } from '@/lib/api';
import { LogoGoogle, urlEntrar, useSesion } from './Sesion';

// Cabecera: «Iniciar sesión» con Google o el menú de la cuenta (cerrar sesión, eliminar cuenta).
export function Cuenta() {
  const { sesion, avisar } = useSesion();
  const [abierto, setAbierto] = useState(false);
  const [href, setHref] = useState('/api/auth/google');
  const raiz = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => { setHref(urlEntrar()); }, []);
  useEffect(() => {
    if (!abierto) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const fuera = (e: globalThis.MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('click', fuera);
    return () => document.removeEventListener('click', fuera);
  }, [abierto]);

  if (!sesion.cargada || !sesion.enabled) return <div className="pz-cuenta" />;
  if (!sesion.user) {
    return (
      <div className="pz-cuenta">
        <a className="pz-login" href={href} onClick={(e) => { e.currentTarget.href = urlEntrar(); }}>
          <LogoGoogle /><span className="pz-login-long">Iniciar sesión</span><span className="pz-login-short">Entrar</span>
        </a>
      </div>
    );
  }

  const u = sesion.user;
  const inicial = (u.name || u.email || '?').trim().charAt(0).toUpperCase();
  const salir = () => { cerrarSesion().catch(() => {}).finally(() => { location.href = `${location.pathname}?cuenta=salida`; }); };
  const eliminar = () => {
    if (!window.confirm('¿Eliminar tu cuenta de Preciazo? Se borrarán tu cuenta y tu lista de productos monitoreados. Esto no se puede deshacer.')) return;
    eliminarCuenta().then(() => { location.href = `${location.pathname}?cuenta=eliminada`; }).catch(() => avisar('No se pudo eliminar la cuenta. Intenta de nuevo.'));
  };
  const teclas = (e: React.KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { setAbierto(false); boton.current?.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); items[(i + items.length - 1) % items.length]?.focus(); }
  };
  return (
    <div className="pz-cuenta" ref={raiz}>
      <button ref={boton} type="button" className="pz-avatar" aria-haspopup="menu" aria-expanded={abierto} aria-label={`Tu cuenta: ${u.name || u.email || ''}`}
        onClick={(e: MouseEvent) => { e.stopPropagation(); setAbierto((v) => !v); }}>
        {u.picture ? <img src={u.picture} alt="" width={32} height={32} referrerPolicy="no-referrer" /> : <span className="pz-avatar-letter">{inicial}</span>}
      </button>
      <div ref={menu} className="pz-menu" role="menu" hidden={!abierto} onKeyDown={teclas}>
        <div className="pz-menu-head">
          <p className="pz-menu-name">{u.name || 'Tu cuenta'}</p>
          {u.email ? <p className="pz-menu-email">{u.email}</p> : null}
        </div>
        <p className="pz-menu-note">Tus productos monitoreados se guardan en tu cuenta y los ves en cualquier dispositivo.</p>
        <div className="pz-menu-sep" role="separator" />
        <button type="button" role="menuitem" className="pz-menu-item" onClick={salir}>Cerrar sesión</button>
        <button type="button" role="menuitem" className="pz-menu-item is-danger" onClick={eliminar}>Eliminar mi cuenta</button>
      </div>
    </div>
  );
}

// Enlaces del menú principal. Sin sesión, Monitoreados y Cupones piden entrar con Google
// (como el sitio actual); al volver, la persona queda en la misma página.
export function EnlaceSeccion({ href, texto, actual }: { href: string; texto: string; actual: boolean }) {
  const { faltaSesion, pedirSesion } = useSesion();
  const motivo = href === '/monitoreados' ? 'lista' : href === '/cupones' ? 'cupones' : null;
  return (
    <Link href={href} aria-current={actual ? 'page' : undefined}
      onClick={(e) => { if (motivo && faltaSesion && !actual) { e.preventDefault(); pedirSesion(motivo); } }}>
      {texto}
    </Link>
  );
}
