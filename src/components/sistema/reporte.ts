// Errores del navegador → registro del sitio actual (/api/client-error), igual que errores.js:
// como máximo 6 por página y sin datos personales (solo la ruta).
let enviados = 0;

export function reportarError(kind: string, message: unknown, stack?: unknown) {
  if (typeof window === 'undefined' || enviados >= 6) return;
  enviados++;
  try {
    const body = JSON.stringify({
      kind,
      message: String(message ?? '').slice(0, 400),
      stack: String(stack ?? '').slice(0, 1500),
      page: location.pathname + location.search,
      at: new Date().toISOString(),
    });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/client-error', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/client-error', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true });
  } catch { /* nada */ }
}

// La pantalla de error se recarga sola una vez (como máximo una vez cada 30 s).
export function reintentarUnaVez(): boolean {
  let ultimo = 0;
  try { ultimo = Number(sessionStorage.getItem('pz-reintento') || 0); } catch { /* sin almacenamiento */ }
  if (Date.now() - ultimo <= 30000) return false;
  try { sessionStorage.setItem('pz-reintento', String(Date.now())); } catch { /* sin almacenamiento */ }
  return true;
}
