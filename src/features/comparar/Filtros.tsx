'use client';

import { useEffect, useRef } from 'react';
import { Icono, ICONOS } from '@/components/marco/iconos';
import type { Filtros } from './logica';

// Panel «Filtrar resultados»: tienda, condición y, plegado, precio, tipo de precio y accesorios.
export function PanelFiltros({ f, setF, tiendas, nAccesorios, total, cerrar, limpiar, hayActivos }: {
  f: Filtros; setF: (f: Filtros) => void; tiendas: [string, string][]; nAccesorios: number; total: number; cerrar: () => void; limpiar: () => void; hayActivos: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  const campo = <K extends keyof Filtros>(k: K) => (v: Filtros[K]) => setF({ ...f, [k]: v });
  return (
    <dialog ref={ref} className="pz-res-panel" aria-labelledby="pz-res-panel-t" onClose={cerrar} onClick={(e) => { if (e.target === e.currentTarget) ref.current?.close(); }}>
      <div className="pz-res-panel-in">
        <div className="pz-res-panel-cab">
          <div>
            <h2 id="pz-res-panel-t">Filtrar resultados</h2>
            <p>Elige los criterios que necesites.</p>
          </div>
          <button type="button" className="pz-res-panel-x" aria-label="Cerrar" onClick={() => ref.current?.close()}><Icono d={ICONOS.cerrar} size={16} /></button>
        </div>
        <div className="pz-res-panel-cuerpo">
          <label className="pz-res-campo">
            <span>Tienda</span>
            <select value={f.tienda} onChange={(e) => campo('tienda')(e.target.value)}>
              <option value="all">Todas las tiendas ({tiendas.length})</option>
              {tiendas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </select>
          </label>
          <label className="pz-res-campo">
            <span>Condición</span>
            <select value={f.condicion} onChange={(e) => campo('condicion')(e.target.value as Filtros['condicion'])}>
              <option value="new">Productos nuevos</option>
              <option value="all">Cualquier condición</option>
              <option value="refurbished">Reacondicionados</option>
            </select>
          </label>
          <details className="pz-res-mas-op">
            <summary>Más opciones: precio y accesorios</summary>
            <div className="pz-res-mas-op-in">
              <fieldset className="pz-res-campo">
                <legend>Rango de precios</legend>
                <div className="pz-res-rango">
                  <label><span className="pz-sr">Precio mínimo</span><span aria-hidden="true">S/</span><input type="number" min="0" placeholder="Mínimo" value={f.min} onChange={(e) => campo('min')(e.target.value)} /></label>
                  <label><span className="pz-sr">Precio máximo</span><span aria-hidden="true">S/</span><input type="number" min="0" placeholder="Máximo" value={f.max} onChange={(e) => campo('max')(e.target.value)} /></label>
                </div>
              </fieldset>
              <label className="pz-res-campo">
                <span>Precio que deseas comparar</span>
                <select value={f.pago} onChange={(e) => campo('pago')(e.target.value as Filtros['pago'])}>
                  <option value="all">Mejor precio aplicable</option>
                  <option value="card">Solo con tarjeta de tienda</option>
                  <option value="standard">Sin tarjeta de tienda</option>
                </select>
              </label>
              <label className={`pz-res-check${f.accesorios ? ' is-on' : ''}`}>
                <input type="checkbox" checked={f.accesorios} onChange={(e) => campo('accesorios')(e.target.checked)} />
                Incluir accesorios compatibles{nAccesorios > 0 ? <span className="pz-res-check-n">{nAccesorios}</span> : null}
              </label>
            </div>
          </details>
        </div>
        <div className="pz-res-panel-pie">
          <button type="button" className="pz-res-btn" disabled={!hayActivos} onClick={limpiar}><Icono d={ICONOS.cerrar} size={16} />Limpiar filtros</button>
          <button type="button" className="pz-res-btn is-oscuro" onClick={() => ref.current?.close()}>Ver {total} resultados</button>
        </div>
      </div>
    </dialog>
  );
}
