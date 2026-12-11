'use client';

import { useEffect, useState } from 'react';
import { Icono, ICONOS } from './iconos';

// Modo claro u oscuro, elegido con un botón (como el sitio actual). Se guarda con la misma clave
// que el sitio actual, así la preferencia se conserva al pasar el dominio a este proyecto.
export const CLAVE_TEMA = 'precioalerta:theme';
// Se ejecuta antes de pintar la página (ver layout.tsx), para que no parpadee.
export const SCRIPT_TEMA = `try{var t=localStorage.getItem('${CLAVE_TEMA}');var d=t==='dark';document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}`;

export function useTema() {
  const [oscuro, setOscuro] = useState(false);
  useEffect(() => { setOscuro(document.documentElement.classList.contains('dark')); }, []);
  const cambiar = () => {
    const d = !document.documentElement.classList.contains('dark');
    const aplicar = () => {
      document.documentElement.classList.toggle('dark', d);
      document.documentElement.style.colorScheme = d ? 'dark' : 'light';
    };
    // Fundido corto entre temas (si el navegador lo permite y no se pidió reducir movimiento).
    const vt = (document as Document & { startViewTransition?: (f: () => void) => unknown }).startViewTransition;
    if (vt && !matchMedia('(prefers-reduced-motion: reduce)').matches) vt.call(document, aplicar); else aplicar();
    try { localStorage.setItem(CLAVE_TEMA, d ? 'dark' : 'light'); } catch { /* sin almacenamiento */ }
    setOscuro(d);
  };
  return { oscuro, cambiar };
}

export function BotonTema() {
  const { oscuro, cambiar } = useTema();
  return (
    <button type="button" className="pz-tema" onClick={cambiar} aria-label={oscuro ? 'Activar modo claro' : 'Activar modo oscuro'} title={oscuro ? 'Modo claro' : 'Modo oscuro'}>
      <Icono d={oscuro ? ICONOS.sol : ICONOS.luna} size={18} />
    </button>
  );
}
