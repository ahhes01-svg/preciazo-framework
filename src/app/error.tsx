'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { reintentarUnaVez, reportarError } from '@/components/sistema/reporte';
import './sistema.css';

// Algo falló al mostrar una sección: se informa, se reintenta una vez solo y, si sigue, se ofrece
// reintentar o volver al inicio. El menú y la cabecera siguen funcionando.
export default function ErrorSeccion({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; stack?: string; digest?: string };
    reportarError('react', e?.message ?? String(error), (e?.digest ? `digest ${e.digest}\n` : '') + (e?.stack ?? ''));
    if (reintentarUnaVez()) { const t = window.setTimeout(retry, 600); return () => window.clearTimeout(t); }
  }, [error, retry]);
  return (
    <div className="pz-sistema" role="alert">
      <p className="pz-sistema-codigo">Algo salió mal</p>
      <h1 className="titulo">No pudimos mostrar esta página</h1>
      <p className="sub">Puede ser un problema momentáneo de conexión con las tiendas. Intenta de nuevo en unos segundos.</p>
      <div className="pz-sistema-acciones">
        <button type="button" className="pz-sistema-btn" onClick={() => retry()}>Intentar de nuevo</button>
        <Link href="/" className="pz-sistema-link">Ir al inicio</Link>
      </div>
    </div>
  );
}
