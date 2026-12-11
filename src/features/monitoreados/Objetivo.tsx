'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { cambiarObjetivo, type Monitoreado } from '@/lib/api';
import { soles, sugerencias, validarObjetivo } from './formato';
import './monitoreados.css';

// ───────── ventanas ─────────
export function useVentana(cerrar: () => void, enfocar: () => HTMLElement | null | undefined) {
  useEffect(() => {
    const volver = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => enfocar()?.focus(), 30);
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } };
    document.addEventListener('keydown', tecla, true);
    return () => { clearTimeout(t); document.removeEventListener('keydown', tecla, true); volver?.focus?.(); };
  }, [cerrar, enfocar]);
}

// Precio objetivo: definirlo, cambiarlo o quitarlo (PATCH /api/products?id=…).
export function Objetivo({ p, nuevo, cerrar, guardado }: { p: Monitoreado; nuevo: boolean; cerrar: () => void; guardado: () => void }) {
  const actual = p.currentPrice;
  const [valor, setValor] = useState(p.targetPrice != null ? String(p.targetPrice) : '');
  const [elegido, setElegido] = useState<number | 'cualquiera' | null>(nuevo ? 'cualquiera' : null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const primero = useRef<HTMLButtonElement>(null);
  useVentana(cerrar, useCallback(() => (nuevo && primero.current ? primero.current : input.current), [nuevo]));
  const enviar = async (v: number | null) => {
    setError(''); setEnviando(true);
    try { await cambiarObjetivo(p.id, v); cerrar(); guardado(); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar. Intenta de nuevo.'); setEnviando(false); }
  };
  const chips = sugerencias(actual, nuevo);
  const min = p.historicalMin;
  return (
    <div className="pz-obj-fondo" onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}>
      <form className="pz-obj-caja" role="dialog" aria-modal="true" aria-labelledby="pz-obj-titulo" onSubmit={(e) => {
        e.preventDefault();
        if (nuevo && !valor) { cerrar(); return; }
        const err = validarObjetivo(valor, actual);
        if (err) { setError(err); input.current?.focus(); return; }
        enviar(Number(valor.replace(',', '.')));
      }}>
        {nuevo ? <p className="pz-obj-listo">✓ Guardado en Monitoreados</p> : null}
        <h2 id="pz-obj-titulo" className="pz-obj-titulo">{nuevo ? '¿A qué precio quieres que te avisemos?' : 'Avísame cuando baje'}</h2>
        <p className="pz-obj-prod">{p.title}{actual ? ` · hoy ${soles(actual)}` : ''}</p>
        {nuevo || chips.length ? (
          <div className="pz-obj-chips" role="group" aria-label="Sugerencias">
            {nuevo ? <button ref={primero} type="button" className="pz-obj-chip" aria-pressed={elegido === 'cualquiera'} onClick={() => { setValor(''); setElegido('cualquiera'); }}>Cualquier bajada</button> : null}
            {chips.map((c) => (
              <button key={c.pct} type="button" className="pz-obj-chip" aria-pressed={elegido === c.pct} onClick={() => { setValor(String(c.valor)); setElegido(c.pct); if (!nuevo) input.current?.focus(); }}>
                −{c.pct} % · {soles(c.valor)}
              </button>
            ))}
          </div>
        ) : null}
        <label htmlFor="pz-obj-precio" className="pz-obj-label">{nuevo ? 'O escribe tu precio (S/)' : 'Tu precio objetivo (S/)'}</label>
        <input ref={input} type="number" inputMode="decimal" min="1" step="0.01" id="pz-obj-precio" className="pz-obj-input" placeholder={actual ? String(Math.round(actual * 0.9)) : 'Ej.: 999'}
          value={valor} onChange={(e) => { setValor(e.target.value); setElegido(null); }} />
        {min != null && actual && min < actual ? <p className="pz-obj-pista">El más bajo que vimos: {soles(min)}</p> : null}
        <p className="pz-obj-error" role="alert">{error}</p>
        <div className="pz-obj-acciones">
          {p.targetPrice != null ? <button type="button" className="pz-obj-quitar" onClick={() => enviar(null)}>Quitar objetivo</button> : null}
          <button type="button" className="pz-obj-cancelar" onClick={cerrar}>{nuevo ? 'Ahora no' : 'Cancelar'}</button>
          <button type="submit" className="pz-obj-guardar" disabled={enviando}>{nuevo ? 'Listo' : 'Guardar'}</button>
        </div>
      </form>
    </div>
  );
}

