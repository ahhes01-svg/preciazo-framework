'use client';

import { useEffect } from 'react';
import { reportarError } from './reporte';

// Escucha los errores que no atrapa nadie (los de React los informa error.tsx).
export function ReporteErrores() {
  useEffect(() => {
    const error = (e: ErrorEvent) => reportarError('error', e.message || e.error?.message, e.error?.stack);
    const promesa = (e: PromiseRejectionEvent) => {
      const r = (e.reason ?? {}) as { message?: string; stack?: string };
      reportarError('promise', r.message || String(e.reason), r.stack);
    };
    window.addEventListener('error', error);
    window.addEventListener('unhandledrejection', promesa);
    return () => { window.removeEventListener('error', error); window.removeEventListener('unhandledrejection', promesa); };
  }, []);
  return null;
}
