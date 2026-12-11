'use client';

import type { CSSProperties } from 'react';
import type { Producto } from '@/lib/api';
import { diasMinimo, fecha, fechaDeDetalle, lecturaTarjeta, lista, money, nombreComun } from './formato';
import { textoUsado } from '@/features/comparar/logica';
import { foto } from '@/lib/foto';

type Etiqueta = NonNullable<Producto['etiqueta']>;

// Tarjeta de producto de Descuentos: mismo marcado y clases que el sitio actual (tema-apple.css).
export function Tarjeta({ it, vista, entrada, revisado, hoy, prioridad = 0 }: { it: Producto; vista: string; entrada?: number; revisado?: string | null; hoy?: string; prioridad?: 0 | 1 | 2 }) {
  const { drop, rise, pct, antes, tag } = lecturaTarjeta(it, vista);
  const cambio = it.bajoEl ? cuando(fecha(it.bajoEl), revisado, hoy) : null;
  // Al comparador va el nombre común y el producto, para resaltarlo allá.
  // Un reacondicionado se compara con otros reacondicionados: la búsqueda lleva la palabra (si no,
  // el comparador buscaba el nuevo, ocultaba los usados y el elegido no aparecía).
  const base = it.comun || nombreComun(it);
  const consulta = textoUsado(it.nombre) && !textoUsado(base) ? `${base} reacondicionado` : base;
  const comparar = `/?q=${encodeURIComponent(consulta)}&ver=${encodeURIComponent(it.id)}&verurl=${encodeURIComponent(it.url)}`;
  const estilo = entrada != null ? ({ '--i': String(Math.min(entrada, 11)) } as CSSProperties) : undefined;
  const ext = { target: '_blank', rel: 'noopener nofollow' } as const;
  return (
    <li className={`pz-cp${entrada != null ? ' pz-in' : ''}`} style={estilo}>
      <a className="pz-cp-media" href={it.url} {...ext} tabIndex={-1} aria-hidden="true">
        {/* Las primeras fotos se piden de inmediato (son lo primero que se ve: «LCP»); el resto, al acercarse. */}
        {it.imagen ? <img src={foto(it.imagen)} alt="" loading={prioridad ? 'eager' : 'lazy'} fetchPriority={prioridad === 2 ? 'high' : undefined} decoding="async" width={300} height={300} /> : null}
      </a>
      <div className="pz-cp-body">
        <p className="pz-cp-store">
          <img src={`/store-logos/${it.store}.png`} alt="" width={18} height={18} loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />
          {it.tienda}
        </p>
        {it.estado ? <p className="pz-cp-estado">{it.estado}</p> : null}
        <h3 className="pz-cp-name"><a href={it.url} {...ext} title={it.nombre}>{it.corto || it.nombre}</a></h3>
        <p className="pz-cp-price">
          <span className="pz-cp-now">{money(it.precio)}</span>
          {/* Lo nuestro se dice con palabras; el tachado queda para el «antes» de la tienda. */}
          {!drop && antes && !rise ? (
            <span className="pz-cp-was">
              <span className="pz-sr">Antes </span>
              <s className="pz-nw">{money(antes)}</s>
              {(it.descuento ?? 0) >= 5 ? (
                <span className="pz-cp-store-pct" title="Descuento que anuncia la tienda frente a su precio «antes»">−{it.descuento} % según la tienda</span>
              ) : null}
            </span>
          ) : null}
        </p>
        {tag ? (tag.tipo === 'minimo' ? <SelloMinimo tag={tag} /> : <LineaEtiqueta tag={tag} revisado={revisado} hoy={hoy} />) : null}
        {drop || rise ? (
          <p className={`pz-cp-save${rise ? ' is-rise' : ''}`}>
            {`${drop ? 'Bajó ' : 'Subió '}${money(Math.abs(it.precio - (it.anterior ?? 0)))} (${drop ? '−' : '+'}${pct} %) `}
            <span className="pz-cp-src" title={cambio?.detalle}><span className="pz-nw">según Preciazo</span>{cambio ? <> · <span className="pz-nw">{cambio.texto}</span></> : null}</span>
            {cambio ? <span className="pz-sr">. {cambio.detalle}</span> : null}
            <span className="pz-cp-when"> Antes <span className="pz-nw">{money(it.anterior ?? 0)}</span></span>
          </p>
        ) : null}
        {it.colores && it.colores.length > 1 ? <p className="pz-cp-colors">Colores: {lista(it.colores)}</p> : null}
        {it.tambien && it.tambien.length ? (
          <p className="pz-cp-also">
            También en{' '}
            {it.tambien.map((t, i) => (
              <span key={t.url}>
                {i ? (i === it.tambien!.length - 1 ? ' y ' : ', ') : ''}
                <a href={t.url} {...ext}>{t.tienda}</a>
              </span>
            ))}
          </p>
        ) : null}
        <div className="pz-cp-actions">
          <a className="pz-cp-go" href={it.url} {...ext} aria-label={`Ver oferta en ${it.tienda}`}>Ver oferta</a>
          <a className="pz-cp-compare" href={comparar} onClick={() => recordarElegido(it)} aria-label="Comparar precios de este producto en todas las tiendas" title="Comparar en todas las tiendas">
            <IconoComparar />
            <span className="pz-cp-compare-t">Comparar</span>
          </a>
        </div>
      </div>
    </li>
  );
}

// Cuándo cambió el precio, en pocas palabras (la tarjeta ya tiene bastante texto):
// - en el recorrido de hoy: «hoy»;
// - antes del último recorrido: «desde el 9 dic.» (todo lo que muestra Descuentos se vio en ese
//   recorrido, así que el precio sigue igual desde entonces). El detalle va en el texto para
//   lectores de pantalla y al pasar el mouse.
type Cuando = { texto: string; detalle: string };
function cuando(cambio: string, revisado?: string | null, hoy?: string): Cuando {
  const c = cambio.replace(/\.?$/, '.');
  const r = revisado ? fecha(revisado).replace(/\.?$/, '.') : '';
  const h = hoy ? hoy.replace(/\.?$/, '.') : '';
  if (r && r !== c) return { texto: `desde el ${c}`, detalle: `Cambió el ${c} y sigue igual en el recorrido del ${r}` };
  if (h && c === h) return { texto: 'hoy', detalle: `Cambió en el recorrido de hoy, ${c}` };
  return { texto: c, detalle: `Cambió en el recorrido del ${c}` };
}

// «Bajó S/ 80 según Preciazo · 8 dic.», «Mismo precio hace 16 días según Preciazo».
function LineaEtiqueta({ tag, revisado, hoy }: { tag: Etiqueta; revisado?: string | null; hoy?: string }) {
  const f = fechaDeDetalle(tag.detalle);
  const d = f ? cuando(f, revisado, hoy) : null;
  return (
    <p className={`pz-cp-save is-${tag.tipo}`} title={tag.detalle || ''}>
      {tag.texto}{' '}
      <span className="pz-cp-src" title={d?.detalle}><span className="pz-nw">según Preciazo</span>{d ? <> · <span className="pz-nw">{d.texto}</span></> : null}</span>
      {tag.detalle ? <span className="pz-sr">. {tag.detalle}</span> : null}
    </p>
  );
}

// «Precio más bajo en N días»: sello propio, con flecha al piso.
function SelloMinimo({ tag }: { tag: Etiqueta }) {
  const n = diasMinimo(tag.texto);
  return (
    <p className="pz-cp-min" title={tag.detalle || ''}>
      <span className="pz-cp-min-ico">
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2v8" /><path d="m4.5 6.5 3.5 3.5 3.5-3.5" /><path d="M3 14h10" />
        </svg>
      </span>
      <span className="pz-cp-min-txt"><strong>Precio más bajo{n ? ` en ${n} días` : ''}</strong><span>según Preciazo</span></span>
      {tag.detalle ? <span className="pz-sr">. {tag.detalle}</span> : null}
    </p>
  );
}

function IconoComparar() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 3 4 7l4 4" /><path d="M4 7h16" /><path d="m16 21 4-4-4-4" /><path d="M20 17H4" />
    </svg>
  );
}

// Datos del producto para el comparador: si la búsqueda no lo trae, se muestra igual arriba.
function recordarElegido(it: Producto) {
  try {
    sessionStorage.setItem('pz-elegido', JSON.stringify({ id: it.id, url: it.url, nombre: it.nombre, tienda: it.tienda,
      store: it.store, precio: it.precio, antes: it.antes, imagen: it.imagen, at: Date.now() }));
  } catch { /* sin almacenamiento: el comparador solo no podrá mostrar la tarjeta fija */ }
}
