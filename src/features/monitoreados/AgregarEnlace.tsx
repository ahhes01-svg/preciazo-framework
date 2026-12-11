'use client';

import { useCallback, useRef, useState } from 'react';
import { agregarMonitoreo, type Monitoreado } from '@/lib/api';
import { useSesion } from '@/features/cuenta/Sesion';
import { Objetivo, useVentana } from './Objetivo';
import './monitoreados.css';

// «Agregar enlace»: monitorear un producto pegando su enlace (y su precio, si la tienda no lo da).
// Igual que el sitio actual; al guardar se ofrece elegir el precio objetivo.
const CATEGORIAS = ['Computadoras y laptops', 'Componentes PC', 'Celulares', 'Apple', 'Televisores', 'Consolas', 'Moda', 'Calzado', 'Niños', 'Otros'];
const VACIO = { url: '', title: '', price: '', target: '', category: 'Otros' };

export function AgregarEnlace({ cerrar }: { cerrar: () => void }) {
  const { avisar } = useSesion();
  const [f, setF] = useState(VACIO);
  const [enviando, setEnviando] = useState(false);
  const [nuevo, setNuevo] = useState<Monitoreado | null>(null);
  const url = useRef<HTMLInputElement>(null);
  useVentana(cerrar, useCallback(() => url.current, []));

  if (nuevo) return <Objetivo p={nuevo} nuevo cerrar={cerrar} guardado={() => window.dispatchEvent(new Event('pz:monitoreo'))} />;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviando(true);
    try {
      const r = await agregarMonitoreo({
        title: f.title, url: f.url, currentPrice: f.price ? Number(f.price) : null, targetPrice: f.target ? Number(f.target) : null,
        currency: 'PEN', source: 'manual', category: f.category,
      });
      avisar('Producto agregado al monitoreo.');
      window.dispatchEvent(new Event('pz:monitoreo'));
      if (!r.duplicate && r.product && r.product.targetPrice == null) setNuevo(r.product); else cerrar();
    } catch (err) {
      avisar(err instanceof Error ? err.message : 'No se pudo agregar.');
      setEnviando(false);
    }
  };
  const campo = (k: keyof typeof VACIO) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value }) });
  return (
    <div className="pz-obj-fondo" onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <form className="pz-obj-caja pz-agregar" role="dialog" aria-modal="true" aria-labelledby="pz-agregar-t" aria-describedby="pz-agregar-d" onSubmit={guardar}>
        <div className="pz-agregar-cab">
          <h2 id="pz-agregar-t" className="pz-obj-titulo">Monitorear un producto</h2>
          <button type="button" className="pz-agregar-x" aria-label="Cerrar" onClick={cerrar}>×</button>
        </div>
        <p id="pz-agregar-d" className="pz-obj-prod">Pega un enlace permitido. Si la tienda no ofrece acceso automático, registra el precio manualmente.</p>
        <label className="pz-obj-label" htmlFor="url">Enlace del producto</label>
        <input ref={url} id="url" className="pz-agregar-in" placeholder="https://..." inputMode="url" required {...campo('url')} />
        <label className="pz-obj-label" htmlFor="title">Nombre exacto</label>
        <input id="title" className="pz-agregar-in" placeholder="Ej. MacBook Air M4 16 GB" required {...campo('title')} />
        <div className="pz-agregar-dos">
          <div>
            <label className="pz-obj-label" htmlFor="price">Precio actual (S/)</label>
            <input id="price" className="pz-agregar-in" type="number" min="0" step="0.01" placeholder="Opcional" {...campo('price')} />
          </div>
          <div>
            <label className="pz-obj-label" htmlFor="target">Precio objetivo (S/)</label>
            <input id="target" className="pz-agregar-in" type="number" min="0" step="0.01" placeholder="Opcional" {...campo('target')} />
          </div>
        </div>
        <label className="pz-obj-label" htmlFor="manual-category">Categoría</label>
        <select id="manual-category" className="pz-agregar-in" {...campo('category')}>
          {CATEGORIAS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button type="submit" className="pz-agregar-guardar" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar producto'}</button>
      </form>
    </div>
  );
}
