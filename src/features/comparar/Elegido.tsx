'use client';

import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { soles } from './logica';

// «El que elegiste»: si el producto elegido en Descuentos no salió en la búsqueda, se muestra arriba
// con los datos que traía Descuentos y se pregunta a la tienda si sigue a la venta.
const GuardadoSchema = z.object({ id: z.string(), url: z.string(), nombre: z.string().nullish(), tienda: z.string().nullish(), precio: z.number(), antes: z.number().nullish(), imagen: z.string().nullish(), at: z.number() });
const DisponibleSchema = z.object({ estado: z.string(), precio: z.number().nullish() }).passthrough();

export function ElegidoFijo({ ver }: { ver: string }) {
  const [d, setD] = useState<z.infer<typeof GuardadoSchema> | null>(null);
  const [estado, setEstado] = useState<z.infer<typeof DisponibleSchema> | null>(null);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    try {
      const x = GuardadoSchema.safeParse(JSON.parse(sessionStorage.getItem('pz-elegido') || 'null'));
      if (x.success && x.data.id === ver && Date.now() - x.data.at < 3600000) setD(x.data);
    } catch { /* sin almacenamiento */ }
  }, [ver]);
  useEffect(() => {
    if (!d) return;
    fetch(`/api/disponible?ref=${encodeURIComponent(ver)}`).then((r) => r.json()).then((x) => { const p = DisponibleSchema.safeParse(x); if (p.success) setEstado(p.data); }).catch(() => {});
    // También se cuenta (en los registros del servidor) que el producto no apareció.
    try { navigator.sendBeacon?.('/api/evento', new Blob([JSON.stringify({ tipo: 'comparar-elegido', encontrado: false, tienda: ver.split(':')[0], q: new URLSearchParams(location.search).get('q') || '' })], { type: 'application/json' })); } catch { /* sin red */ }
    ref.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [d, ver]);
  if (!d) return null;
  const tienda = d.tienda || 'la tienda';
  const retirado = estado?.estado === 'no-existe' || estado?.estado === 'agotado';
  const nota = retirado
    ? `${estado!.estado === 'agotado' ? `Se agotó hoy en ${tienda}` : `${tienda} retiró esta publicación`}. Ya lo quitamos de Descuentos. Abajo tienes las opciones que sí están disponibles.`
    : estado?.estado === 'ok'
      ? `Sigue a la venta en ${tienda}${estado.precio ? ` a ${soles(estado.precio)}` : ''}, aunque su buscador no lo muestra para esta búsqueda. Abajo tienes otras opciones.`
      : `No lo encontramos hoy en ${tienda}: puede que se haya agotado o cambiado de precio desde nuestra revisión de anoche. Abajo tienes otras opciones.`;
  return (
    <section ref={ref} id="pz-elegido-fijo" className={`pz-fijo${retirado ? ' is-retirado' : ''}`} aria-label="Producto que elegiste en Descuentos">
      {d.imagen ? <img src={d.imagen} alt="" width={96} height={96} loading="lazy" /> : null}
      <div className="pz-fijo-body">
        <p className="pz-fijo-tag">{retirado ? (estado!.estado === 'agotado' ? 'Agotado hoy' : 'Ya no está a la venta') : 'El que elegiste'}</p>
        <p className="pz-fijo-tienda">{d.tienda}</p>
        <h3 className="pz-fijo-nombre">{d.nombre}</h3>
        <p className="pz-fijo-precio">{soles(d.precio)}{d.antes && d.antes > d.precio ? <> <s>{soles(d.antes)}</s></> : null}</p>
        <p className="pz-fijo-nota">{nota}</p>
        {!retirado ? <a className="pz-fijo-go" href={d.url} target="_blank" rel="noopener nofollow">Ver oferta</a> : null}
      </div>
    </section>
  );
}
