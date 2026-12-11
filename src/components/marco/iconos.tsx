// Íconos de Lucide usados en el marco (mismos trazos que el sitio actual). Varios trazos van
// separados por «|».
export const ICONOS = {
  buscar: 'm21 21-4.34-4.34|M11 11m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0',
  descuento: 'M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z|m15 9-6 6|M9 9h.01|M15 15h.01',
  actividad: 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
  cupon: 'M2 9a3 3 0 1 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 1 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z|M9 9h.01|m15 9-6 6|M15 15h.01',
  menu: 'M4 6h16|M4 12h16|M4 18h16',
  cerrar: 'M18 6 6 18|m6 6 12 12',
  mas: 'M5 12h14|M12 5v14',
  luna: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  sol: 'M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0|M12 2v2|M12 20v2|m4.93 4.93 1.41 1.41|m17.66 17.66 1.41 1.41|M2 12h2|M20 12h2|m6.34 17.66-1.41 1.41|m19.07 4.93-1.41 1.41',
  paquete: 'M12 22V12|M20.27 18.27 22 20|M21 10.498V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.729l7 4a2 2 0 0 0 2 .001l.98-.559|M3.29 7 12 12l8.71-5|m7.5 4.27 8.997 5.148|M18.5 16.5m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0',
  filtros: 'M10 5H3|M12 19H3|M14 3v4|M16 17v4|M21 12h-9|M21 19h-5|M21 5h-7|M8 10v4|M8 12H3',
  check: 'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0|m9 12 2 2 4-4',
  abajo: 'm6 9 6 6 6-6',
  alerta: 'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0|M12 8v4|M12 16h.01',
  recargar: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8|M21 3v5h-5|M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16|M8 16H3v5',
  externo: 'M15 3h6v6|M10 14 21 3|M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
  campana: 'M10.268 21a2 2 0 0 0 3.464 0|M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326',
  tarjeta: 'M2 5h20v14H2z|M2 10h20',
  imagen: 'M3 3h18v18H3z|M9 9m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0|m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21',
  escudo: 'M12 2.8 4.5 5.6v5.6c0 4.6 3.1 8.3 7.5 10 4.4-1.7 7.5-5.4 7.5-10V5.6Z|m8.8 12 2.2 2.2 4.2-4.4',
};

export function Icono({ d, size = 16, strokeWidth = 2 }: { d: string; size?: number; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.split('|').map((x) => <path key={x} d={x} />)}
    </svg>
  );
}
