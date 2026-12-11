'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { getSesion, type Sesion } from '@/lib/api';
import './cuenta.css';

// Sesión de la persona (cuenta de Google), avisos cortos («toasts») y la ventana que pide iniciar
// sesión. Mismo comportamiento que public/cuenta.js del sitio actual.

type Estado = Sesion & { cargada: boolean };
type Contexto = {
  sesion: Estado;
  avisar: (texto: string) => void;
  pedirSesion: (motivo: 'lista' | 'cupones' | 'monitor') => void;
  // true cuando el inicio de sesión está disponible y la persona no entró.
  faltaSesion: boolean;
};
const Ctx = createContext<Contexto | null>(null);

export function useSesion(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSesion necesita <ProveedorSesion>');
  return c;
}

// Vuelta de Google (o de cerrar sesión): ?cuenta=… se convierte en un aviso y se quita.
const MENSAJES: Record<string, string> = {
  ok: 'Sesión iniciada. Tus productos monitoreados ahora se guardan en tu cuenta.',
  cancelado: 'No se inició sesión.',
  error: 'No se pudo iniciar sesión. Intenta de nuevo.',
  'no-disponible': 'El inicio de sesión no está disponible en este momento.',
  'correo-sin-verificar': 'Tu cuenta de Google no tiene el correo verificado.',
  salida: 'Cerraste sesión.',
  eliminada: 'Tu cuenta y tu lista de monitoreo se eliminaron.',
};

export const urlEntrar = () => `/api/auth/google?next=${encodeURIComponent(location.pathname + location.search)}`;

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Estado>({ enabled: false, user: null, cargada: false });
  const [avisos, setAvisos] = useState<{ id: number; texto: string; dentro: boolean }[]>([]);
  const [pedido, setPedido] = useState<'lista' | 'cupones' | 'monitor' | null>(null);
  const n = useRef(0);

  const avisar = useCallback((texto: string) => {
    const id = ++n.current;
    setAvisos((a) => [...a, { id, texto, dentro: false }]);
    requestAnimationFrame(() => setAvisos((a) => a.map((x) => (x.id === id ? { ...x, dentro: true } : x))));
    setTimeout(() => setAvisos((a) => a.map((x) => (x.id === id ? { ...x, dentro: false } : x))), 4200);
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 4500);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const msg = params.get('cuenta');
    if (msg) {
      params.delete('cuenta');
      const s = params.toString();
      history.replaceState(history.state, '', location.pathname + (s ? `?${s}` : '') + location.hash);
      if (MENSAJES[msg]) setTimeout(() => avisar(MENSAJES[msg]), 400);
    }
    getSesion().then((d) => setSesion({ ...d, cargada: true })).catch(() => setSesion((s) => ({ ...s, cargada: true })));
  }, [avisar]);

  const faltaSesion = sesion.cargada && sesion.enabled && !sesion.user;
  useEffect(() => { document.documentElement.classList.toggle('pz-con-cuenta', !!(sesion.enabled && sesion.user)); }, [sesion.enabled, sesion.user]);
  return (
    <Ctx.Provider value={{ sesion, avisar, pedirSesion: setPedido, faltaSesion }}>
      {children}
      {pedido ? <PedirSesion motivo={pedido} cerrar={() => setPedido(null)} /> : null}
      <div aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`pz-toast${a.dentro ? ' is-in' : ''}`} role="status">{a.texto}</div>)}
      </div>
    </Ctx.Provider>
  );
}

// Logotipo «G» de Google, en sus colores oficiales.
export function LogoGoogle() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z" />
      <path fill="#FBBC05" d="M3.97 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.29-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3.01-2.33z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" />
    </svg>
  );
}

const TITULOS = { lista: 'Inicia sesión para ver lo que monitoreas', cupones: 'Inicia sesión para ver los cupones', monitor: 'Inicia sesión para monitorear' };
const TEXTOS = {
  cupones: 'Los cupones y descuentos de las tiendas son para usuarios con cuenta. Solo necesitas tu cuenta de Google.',
  otro: 'Guarda productos, recibe avisos cuando bajen de precio y míralos en cualquier dispositivo. Solo necesitas tu cuenta de Google.',
};

function PedirSesion({ motivo, cerrar }: { motivo: keyof typeof TITULOS; cerrar: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const volver = useRef<Element | null>(null);
  useEffect(() => {
    volver.current = document.activeElement;
    caja.current?.querySelector<HTMLElement>('a')?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); cerrar(); return; }
      if (e.key === 'Tab' && caja.current) {
        const f = caja.current.querySelectorAll<HTMLElement>('a[href], button');
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', tecla, true);
    return () => { document.removeEventListener('keydown', tecla, true); (volver.current as HTMLElement | null)?.focus?.(); };
  }, [cerrar]);
  return (
    <div className="pz-login-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <div ref={caja} className="pz-login-card" role="dialog" aria-modal="true" aria-labelledby="pz-login-title" aria-describedby="pz-login-text">
        <h2 id="pz-login-title" className="pz-login-title">{TITULOS[motivo]}</h2>
        <p id="pz-login-text" className="pz-login-text">{motivo === 'cupones' ? TEXTOS.cupones : TEXTOS.otro}</p>
        <a className="pz-login pz-login-big" href={urlEntrar()}><LogoGoogle /><span>Continuar con Google</span></a>
        <button type="button" className="pz-login-later" onClick={cerrar}>Ahora no</button>
      </div>
    </div>
  );
}
