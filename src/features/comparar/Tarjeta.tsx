'use client';

import { useState } from 'react';
import type { Resultado } from '@/lib/api';
import { LEGADO } from '@/lib/config';
import { Icono, ICONOS } from '@/components/marco/iconos';
import { LogoTienda } from './Resultados';
import { precioSegun, soles, tituloUsado, type Pago } from './logica';

// Tarjeta de un resultado: tienda, etiquetas, foto, nombre, precio aplicable y acciones.
export function Tarjeta({ r, pago, mejor, elegido, monitorear, q }: { r: Resultado; pago: Pago; mejor: boolean; elegido: boolean; monitorear: () => void; q: string }) {
  const precio = precioSegun(r, pago);
  const conTarjeta = pago !== 'standard' && r.cardPrice != null && precio === r.cardPrice;
  const pct = r.listPrice && r.listPrice > precio ? Math.round((1 - precio / r.listPrice) * 100) : null;
  const condicion = r.condition === 'refurbished' ? 'Reacondicionado' : r.condition === 'used' || tituloUsado(r.title) ? 'Usado o reacondicionado' : 'Nuevo';
  const tarjeta = r.cardLabel ?? 'tarjeta de tienda';
  const mensual = r.planPrice && r.priceVerified ? (r.conditions || []).find((c) => /al mes$/.test(c)) : undefined;
  const contexto = mensual ? `Precio con ${mensual}`
    : !r.priceVerified && r.kind === 'product' ? 'Precio no incluido en la comparación'
      : r.priceContextLabel ? `${r.priceContextLabel}${r.purchaseModeLabel ? ` · ${r.purchaseModeLabel}` : ''}`
        : r.purchaseModeLabel ? `Precio para ${r.purchaseModeLabel.toLowerCase()}` : 'Precio aplicable';
  const tono = r.kind === 'accessory' ? 'is-azul' : r.matchVerified ? ((r.matchScore ?? 0) >= 0.86 ? 'is-verde' : (r.matchScore ?? 0) >= 0.62 ? 'is-azul' : '') : '';
  const etiqueta = r.engine ? r.tierLabel : r.kind === 'accessory' ? 'Relacionado' : r.matchVerified ? `${Math.round((r.matchScore ?? 0) * 100)}%` : 'Por confirmar';
  const coincidencia = r.engine ? (r.matchLabel === 'Coincidencia exacta' ? null : r.matchLabel) : r.kind === 'accessory' ? 'Complemento del producto' : r.matchVerified ? r.matchLabel : 'Identidad sin confirmar';
  // «Detalles» sigue en el sitio actual hasta migrar la página de producto.
  const detalles = r.engine && r.detailQuery ? `${LEGADO}/producto?q=${encodeURIComponent(r.detailQuery)}&id=${encodeURIComponent(r.id)}&from=${encodeURIComponent(q)}` : null;
  return (
    <article className={`pz-res${mejor ? ' is-mejor' : ''}${r.kind === 'accessory' ? ' is-accesorio' : ''}${elegido ? ' pz-elegido' : ''}`}>
      <div className="pz-res-top">
        <div className="pz-res-top-izq">
          <LogoTienda storeId={r.storeId} store={r.store} />
        </div>
        <span className={`pz-res-tier ${tono}`}>{etiqueta}</span>
      </div>
      <Foto src={r.imageUrl} alt={r.title}>
        <div className="pz-res-badges">
          {r.engine && r.available === false ? <span className="pz-b is-rojo">Sin stock</span> : null}
          {r.engine && r.operatorName && r.channel === 'retail-operator' ? <span className="pz-b is-celeste" title={`Según ${r.operatorEvidence}`}>Operadora: {r.operatorName}</span> : null}
          {r.engine && r.unlocked ? <span className="pz-b is-turquesa">Equipo liberado</span> : null}
          {r.engine && r.channel === 'operator-plan' ? <span className="pz-b is-violeta" title={(r.conditions || []).join(' · ')}>Con condiciones</span> : null}
          {r.purchaseModeLabel ? <span className={`pz-b ${r.purchaseMode === 'unspecified' ? 'is-gris' : 'is-violeta2'}`}>Modalidad: {r.purchaseModeLabel}</span> : null}
          {r.kind === 'accessory' ? <span className="pz-b is-azul">{r.engine && r.compatibility !== 'confirmed' ? 'Accesorio · compatibilidad por confirmar' : 'Accesorio compatible'}</span> : null}
          {r.kind === 'product' && !r.priceVerified && !r.engine ? <span className="pz-b is-ambar">Precio sin verificar</span> : null}
          {mejor ? <span className="pz-b is-mejor">Mejor precio</span> : null}
          {pct ? <span className="pz-b is-pct">-{pct}%</span> : null}
        </div>
      </Foto>
      <div className="pz-res-info">
        <h3 title={r.title}>{r.title}</h3>
        <div className="pz-res-meta">
          {r.brand ? <span className="pz-res-marca">{r.brand}</span> : null}
          <span className="pz-res-cond"><Icono d={ICONOS.check} size={14} /> {condicion}</span>
          {coincidencia ? <span className="pz-res-coinc">{coincidencia}</span> : null}
        </div>
      </div>
      <div className={`pz-res-precio${conTarjeta ? ' is-tarjeta' : ''}`}>
        <div className="pz-res-precio-cab">
          <p className="pz-res-ctx">{r.priceOutlier && !mensual ? <span className="pz-sospechoso">Precio sospechoso</span> : contexto}</p>
          {conTarjeta ? <p className="pz-res-contarjeta"><Icono d={ICONOS.tarjeta} size={14} /> Con {tarjeta}</p> : null}
        </div>
        <div className="pz-res-montos">
          <p className="pz-res-monto">{soles(precio, r.currency || 'PEN')}</p>
          {r.listPrice ? <p className="pz-res-lista">{soles(r.listPrice, r.currency || 'PEN')}</p> : null}
        </div>
        {r.cardPrice != null ? (
          <div className="pz-res-otro">
            <span>{pago === 'standard' ? `Con ${tarjeta}` : 'Sin tarjeta de tienda'}</span>
            <span className="pz-res-otro-p">{soles(pago === 'standard' ? r.cardPrice : r.standardPrice ?? r.price, r.currency || 'PEN')}</span>
          </div>
        ) : null}
      </div>
      <div className="pz-acciones">
        <a className="pz-ir" href={r.url} target="_blank" rel="noreferrer" aria-label={`Ir a ${r.store} para ver ${r.title} (abre otra pestaña)`}>Ir<Icono d={ICONOS.externo} size={14} /></a>
        {detalles ? <a className="pz-detalles" href={detalles} aria-label={`Detalles y comparación de ${r.title}`}>Detalles</a> : null}
        <button type="button" className="pz-monitorear" onClick={monitorear}><Icono d={ICONOS.campana} size={14} /><span>Monitorear</span></button>
      </div>
    </article>
  );
}

// Foto: mientras carga, recuadro gris claro; al llegar, aparece con un fundido.
function Foto({ src, alt, children }: { src?: string | null; alt: string; children?: React.ReactNode }) {
  const [error, setError] = useState(false);
  const [lista, setLista] = useState(false);
  return (
    <div className={`pz-res-foto${!lista && src && !error ? ' is-cargando' : ''}`}>
      {src && !error
        ? <img src={src} alt={alt} loading="lazy" onLoad={() => setLista(true)} onError={() => setError(true)} />
        : <div className="pz-res-foto-no"><Icono d={ICONOS.imagen} size={28} /><span>Imagen no disponible</span></div>}
      {children}
    </div>
  );
}
