'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getMonitoreo } from '@/lib/api';
import { useSesion } from '@/features/cuenta/Sesion';

// Número del menú «Monitoreados»: avisos de precio que llegaron después de la última visita a la
// sección (misma clave que alertas.js del sitio actual). Al abrir la sección se limpia.
const VISTAS_KEY = 'pz-alertas-vistas';

export function useAvisosNuevos(): number {
  const { sesion } = useSesion();
  const ruta = usePathname();
  const enSeccion = ruta === '/monitoreados';
  const puede = sesion.cargada && (!!sesion.user || !sesion.enabled);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!puede || enSeccion) { setN(0); return; }
    let vivo = true;
    const contar = () => {
      getMonitoreo().then((d) => {
        if (!vivo) return;
        let vista = 0;
        try { vista = Number(localStorage.getItem(VISTAS_KEY)) || 0; } catch { /* sin almacenamiento */ }
        setN(d.alerts.filter((a) => { const t = Date.parse(a.createdAt ?? ''); return !Number.isNaN(t) && t > vista; }).length);
      }).catch(() => { if (vivo) setN(0); });
    };
    contar();
    window.addEventListener('pz:monitoreo', contar);
    return () => { vivo = false; window.removeEventListener('pz:monitoreo', contar); };
  }, [puede, enSeccion]);
  return n;
}
