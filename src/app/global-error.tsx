'use client';

import { useEffect } from 'react';
import { reintentarUnaVez, reportarError } from '@/components/sistema/reporte';
import { SCRIPT_TEMA } from '@/components/marco/Tema';
import './globals.css';
import './sistema.css';

// Último recurso: falló el marco del sitio. Documento propio (sin cabecera ni menú).
export default function ErrorGlobal({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; stack?: string };
    reportarError('error-page', e?.message ?? String(error), e?.stack);
    if (reintentarUnaVez()) { const t = window.setTimeout(() => location.reload(), 600); return () => window.clearTimeout(t); }
  }, [error]);
  return (
    <html lang="es-PE" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} /></head>
      <body>
        <title>Algo salió mal · Preciazo</title>
        <main className="pz-sistema" role="alert">
          <p className="pz-sistema-codigo">Algo salió mal</p>
          <h1 className="titulo">No pudimos cargar Preciazo</h1>
          <p className="sub">Puede ser un problema momentáneo. Intenta de nuevo en unos segundos.</p>
          <div className="pz-sistema-acciones">
            <button type="button" className="pz-sistema-btn" onClick={() => retry()}>Intentar de nuevo</button>
            <a href="/" className="pz-sistema-link">Ir al inicio</a>
          </div>
        </main>
      </body>
    </html>
  );
}
