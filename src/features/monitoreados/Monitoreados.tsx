'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cambiarObjetivo, getMonitoreo, quitarMonitoreo, refrescar, type Monitoreado, type Monitoreo } from '@/lib/api';
import { LogoGoogle, urlEntrar, useSesion } from '@/features/cuenta/Sesion';
import { cambio, diaMes, etiquetasNuevas, fechaHora, grafica, hace, resumen, soles, sugerencias, textoObjetivo, validarObjetivo } from './formato';
import './monitoreados.css';

const VISTAS_KEY = 'pz-alertas-vistas';

// Productos monitoreados: lista de la cuenta, resumen, precio objetivo, historial y avisos.
// Mismo comportamiento que la sección del sitio actual (bundle + public/alertas.js).
export function Monitoreados() {
  const { avisar, faltaSesion, sesion } = useSesion();
  const [datos, setDatos] = useState<Monitoreo | null>(null);
  const [etiquetas, setEtiquetas] = useState<Record<string, string>>({});
  const [objetivo, setObjetivo] = useState<{ p: Monitoreado; nuevo: boolean } | null>(null);
  const [quitar, setQuitar] = useState<Monitoreado | null>(null);
  const vistaAntes = useRef<number | null>(null);

  const cargar = useCallback(async () => {
    try {
      const d = await getMonitoreo();
      setDatos(d);
      if (vistaAntes.current == null) {
        // Avisos nuevos desde la última visita; al abrir la sección quedan vistos.
        try { vistaAntes.current = Number(localStorage.getItem(VISTAS_KEY)) || 0; localStorage.setItem(VISTAS_KEY, String(Date.now())); } catch { vistaAntes.current = 0; }
      }
      setEtiquetas(etiquetasNuevas(d.alerts, vistaAntes.current));
    } catch {
      avisar('No se pudo cargar tu monitoreo.');
      setDatos((x) => x ?? { products: [], alerts: [] });
    }
  }, [avisar]);

  useEffect(() => {
    // Al abrir: se revisan los que ya tocaba revisar y se recarga.
    refrescar({ dueOnly: true }).then(cargar).catch(() => {});
  }, [cargar]);
  // Al iniciar o cerrar sesión cambia la lista.
  useEffect(() => { if (sesion.cargada) cargar(); }, [sesion.cargada, sesion.user, cargar]);

  const actualizar = async (p: Monitoreado) => {
    avisar('Consultando la fuente…');
    try {
      const r = await refrescar({ id: p.id });
      avisar(r.result?.status === 'ok' ? 'Precio actualizado.' : 'La tienda no publicó un precio legible.');
      await cargar();
    } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo actualizar.'); }
  };
  const confirmarQuitar = async (p: Monitoreado) => {
    setQuitar(null);
    try { await quitarMonitoreo(p.id); avisar('Producto eliminado.'); await cargar(); } catch { avisar('No se pudo eliminar.'); }
  };

  const lista = datos?.products ?? [];
  const r = resumen(lista);
  return (
    <div id="pz-content-monitoreo" className="pz-mon">
      <div className="pz-mon-cab">
        <div>
          <h1 className="titulo">Productos monitoreados</h1>
          <p className="sub">Revisamos tus productos 4 veces al día y te avisamos cuando bajan.</p>
        </div>
        <button type="button" className="pz-mon-boton" onClick={() => { refrescar({ dueOnly: false }).then(cargar).catch(() => {}); }}>
          <Icono d={ICONOS.recargar} />Actualizar todos
        </button>
      </div>

      <div className="pz-mon-resumen">
        <Cifra icono={ICONOS.actividad} valor={r.total} label="Productos monitoreados" nota="guardados de forma persistente" />
        <Cifra icono={ICONOS.baja} valor={r.bajaron} label="Bajaron de precio" nota="desde la lectura anterior" acento />
        <Cifra icono={ICONOS.objetivo} valor={r.enObjetivo} label="En precio objetivo" nota="alertas activadas" />
      </div>

      {!datos ? (
        <div className="pz-mon-cargando" role="status"><span className="pz-mon-giro" aria-hidden="true" />Cargando...</div>
      ) : lista.length ? (
        <div className="pz-mon-lista">
          {lista.map((p) => (
            <Tarjeta key={p.id} p={p} etiqueta={etiquetas[p.id]} actualizar={() => actualizar(p)} quitar={() => setQuitar(p)} objetivo={() => setObjetivo({ p, nuevo: false })} />
          ))}
        </div>
      ) : faltaSesion ? (
        <Vacio titulo="Inicia sesión para ver lo que monitoreas" texto="Guarda productos, recibe avisos cuando bajen de precio y míralos en cualquier dispositivo. Solo necesitas tu cuenta de Google.">
          <a className="pz-login pz-mon-entrar" href="/api/auth/google" onClick={(e) => { e.currentTarget.href = urlEntrar(); }}><LogoGoogle /><span>Continuar con Google</span></a>
        </Vacio>
      ) : (
        <Vacio titulo="Aún no monitoreas productos" texto="Busca un producto o agrega el enlace exacto para comenzar a construir su historial.">
          <Link className="pz-mon-ir" href="/">Ir a comparar<Icono d={ICONOS.derecha} /></Link>
        </Vacio>
      )}

      {objetivo ? <Objetivo p={objetivo.p} nuevo={objetivo.nuevo} cerrar={() => setObjetivo(null)} guardado={cargar} /> : null}
      {quitar ? <ConfirmarQuitar p={quitar} cancelar={() => setQuitar(null)} confirmar={() => confirmarQuitar(quitar)} /> : null}
    </div>
  );
}

function Cifra({ icono, valor, label, nota, acento }: { icono: string; valor: number; label: string; nota: string; acento?: boolean }) {
  return (
    <div className="pz-mon-cifra">
      <div className={`pz-mon-cifra-ico${acento ? ' is-acento' : ''}`} aria-hidden="true"><Icono d={icono} size={20} /></div>
      <div>
        <p className="pz-mon-cifra-n">{valor}</p>
        <p className="pz-mon-cifra-l">{label}</p>
        <p className="pz-mon-cifra-nota">{nota}</p>
      </div>
    </div>
  );
}

function Vacio({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <div className="pz-mon-vacio">
      <Icono d={ICONOS.historial} size={32} />
      <h2>{titulo}</h2>
      <p>{texto}</p>
      {children}
    </div>
  );
}

function Tarjeta({ p, etiqueta, actualizar, quitar, objetivo }: { p: Monitoreado; etiqueta?: string; actualizar: () => void; quitar: () => void; objetivo: () => void }) {
  const c = cambio(p);
  const obj = textoObjetivo(p);
  const ok = p.targetPrice !== null && p.currentPrice !== null && p.currentPrice <= p.targetPrice;
  const tienda = p.storeName || p.store || '';
  const masBarato = p.cheaper && p.currentPrice !== null && p.cheaper.price < p.currentPrice ? p.cheaper : null;
  return (
    <article className="pz-mon-card">
      <div className="pz-mon-fila">
        <div className="pz-mon-prod">
          {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" className="pz-mon-img" /> : <div className="pz-mon-img pz-mon-img-vacia" aria-hidden="true">{(tienda || '?').slice(0, 1)}</div>}
          <div className="pz-mon-meta">
            {p.status && p.status !== 'ok' ? <span className={`pz-mon-estado is-${p.status === 'pending' ? 'manual' : 'limitado'}`}>{p.status === 'pending' ? 'Manual' : 'Limitado'}</span> : null}
            <span className="pz-mon-tienda">{p.storeLogo ? <img src={p.storeLogo} alt="" className="pz-mon-tienda-logo" /> : null}{tienda}</span>
            {etiqueta ? <span className="pz-alerta-tag">{etiqueta}</span> : null}
          </div>
          <a className="pz-mon-titulo" href={p.url} target="_blank" rel="noreferrer">{p.title}</a>
          <p className="pz-mon-hace" title={`Actualizado: ${fechaHora(p.updatedAt)}`}>{hace(p.checkedAt || p.updatedAt)}</p>
          <div className={`pz-mon-obj${ok ? ' pz-mon-obj-ok' : ''}`}>
            {obj ? <span>{obj}</span> : null}
            <button type="button" className="pz-mon-obj-btn" onClick={objetivo} aria-label={`${p.targetPrice !== null ? 'Cambiar' : 'Definir'} precio objetivo de ${p.title}`}>
              {p.targetPrice !== null ? 'Cambiar' : '+ Avísame si baja a…'}
            </button>
          </div>
          {masBarato ? (
            <a className="pz-mon-mejor" href={masBarato.url} target="_blank" rel="noopener noreferrer">
              {masBarato.storeLogo ? <img src={masBarato.storeLogo} alt="" className="pz-mon-tienda-logo" /> : null}
              <span>En {masBarato.storeName || masBarato.store} está <strong>{soles((p.currentPrice ?? 0) - masBarato.price, p.currency)} más barato</strong> ({soles(masBarato.price, p.currency)})</span>
              <span aria-hidden="true" className="pz-mon-mejor-ir">Ver</span>
            </a>
          ) : null}
          {p.statusDetail ? <p className="pz-mon-detalle">{p.statusDetail}</p> : null}
        </div>
        <Dato label="Precio actual" valor={soles(p.currentPrice, p.currency)} fuerte />
        {c ? <Dato label="Cambio" valor={c.texto} tono={c.tono} /> : <div className="pz-mon-hueco" />}
        {p.historicalMin !== null && p.currentPrice !== null && p.historicalMin < p.currentPrice ? <Dato label="Mínimo histórico" valor={soles(p.historicalMin, p.currency)} /> : <div className="pz-mon-hueco" />}
        <div className="pz-mon-acciones">
          <button type="button" className="pz-mon-accion" onClick={actualizar} title="Actualizar" aria-label={`Actualizar ${p.title}`}><Icono d={ICONOS.recargar} /></button>
          <button type="button" className="pz-mon-accion is-quitar" onClick={quitar} title="Eliminar" aria-label={`Eliminar ${p.title}`}><Icono d={ICONOS.basura} /></button>
        </div>
      </div>
      <Historial p={p} />
    </article>
  );
}

function Dato({ label, valor, fuerte, tono }: { label: string; valor: string; fuerte?: boolean; tono?: 'good' | 'bad' }) {
  return (
    <div className="pz-mon-dato">
      <p className="pz-mon-dato-l">{label}</p>
      <p className={`pz-mon-dato-v${fuerte ? ' is-fuerte' : ''}${tono ? ` is-${tono}` : ''}`}>{valor}</p>
    </div>
  );
}

function Historial({ p }: { p: Monitoreado }) {
  const [dias, setDias] = useState(30);
  const g = grafica(p.history, dias);
  const periodos = (
    <div className="pz-mon-periodos" role="group" aria-label="Periodo del historial">
      {[30, 90, 180].map((d) => <button key={d} type="button" aria-pressed={dias === d} onClick={() => setDias(d)}>{d} días</button>)}
    </div>
  );
  if (g.tipo !== 'linea') {
    return (
      <div className={`pz-mon-hist ${g.tipo === 'vacio' ? 'pz-hist-vacio' : 'pz-hist-igual'}`}>
        <p><span className="pz-mon-hist-t">Historial:</span> {g.tipo === 'vacio' ? 'se arma con cada revisión.' : `sin cambios desde el ${diaMes(g.primero)}`}</p>
        {periodos}
      </div>
    );
  }
  return (
    <div className="pz-mon-grafica">
      <div className="pz-mon-grafica-cab">
        <div>
          <p className="pz-mon-grafica-t">Historial de precios</p>
          <p className="pz-mon-grafica-s">{g.n} lecturas · mínimo {soles(g.min, p.currency)} · máximo {soles(g.max, p.currency)}</p>
        </div>
        {periodos}
      </div>
      <svg viewBox="0 0 640 170" role="img" aria-label={`Gráfica de ${g.n} precios durante los últimos ${dias} días`}>
        <line x1={58} y1={18} x2={624} y2={18} className="pz-mon-guia" strokeDasharray="4 5" />
        <line x1={58} y1={80} x2={624} y2={80} className="pz-mon-guia" strokeDasharray="4 5" />
        <line x1={58} y1={142} x2={624} y2={142} className="pz-mon-guia" />
        <text x={2} y={22} className="pz-mon-eje">{soles(g.max, p.currency)}</text>
        <text x={2} y={146} className="pz-mon-eje">{soles(g.min, p.currency)}</text>
        <polyline points={g.puntos} fill="none" stroke="#0f9f6e" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={624} cy={g.yFinal} r={5} fill="#0f9f6e" stroke="white" strokeWidth={3} />
        <text x={58} y={165} className="pz-mon-eje">{diaMes(g.primero)}</text>
        <text x={624} y={165} className="pz-mon-eje" textAnchor="end">{diaMes(g.ultimo)}</text>
      </svg>
    </div>
  );
}

// ───────── ventanas ─────────
function useVentana(cerrar: () => void, enfocar: () => HTMLElement | null | undefined) {
  useEffect(() => {
    const volver = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => enfocar()?.focus(), 30);
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } };
    document.addEventListener('keydown', tecla, true);
    return () => { clearTimeout(t); document.removeEventListener('keydown', tecla, true); volver?.focus?.(); };
  }, [cerrar, enfocar]);
}

// Precio objetivo: definirlo, cambiarlo o quitarlo (PATCH /api/products?id=…).
function Objetivo({ p, nuevo, cerrar, guardado }: { p: Monitoreado; nuevo: boolean; cerrar: () => void; guardado: () => void }) {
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

function ConfirmarQuitar({ p, cancelar, confirmar }: { p: Monitoreado; cancelar: () => void; confirmar: () => void }) {
  const boton = useRef<HTMLButtonElement>(null);
  useVentana(cancelar, useCallback(() => boton.current, []));
  return (
    <div className="pz-obj-fondo" onClick={(e) => { if (e.target === e.currentTarget) cancelar(); }}>
      <div className="pz-obj-caja pz-quitar" role="alertdialog" aria-modal="true" aria-labelledby="pz-quitar-titulo" aria-describedby="pz-quitar-texto">
        <div className="pz-quitar-cab">
          {p.imageUrl ? <img src={p.imageUrl} alt="" className="pz-quitar-img" /> : null}
          <div>
            <h2 id="pz-quitar-titulo" className="pz-obj-titulo">¿Dejar de monitorear?</h2>
            <p className="pz-quitar-prod">{p.title}</p>
          </div>
        </div>
        <p id="pz-quitar-texto" className="pz-quitar-texto">Ya no te avisaremos cuando baje y se borrará su historial de precios.</p>
        <div className="pz-obj-acciones">
          <button ref={boton} type="button" className="pz-obj-cancelar" onClick={cancelar}>Cancelar</button>
          <button type="button" className="pz-obj-peligro" onClick={confirmar}>Dejar de monitorear</button>
        </div>
      </div>
    </div>
  );
}

// Íconos de Lucide (mismos trazos que el sitio actual).
const ICONOS = {
  recargar: 'M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8|M21 3v5h-5|M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16|M8 16H3v5',
  basura: 'M3 6h18|M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6|M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2|M10 11v6|M14 11v6',
  actividad: 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2',
  baja: 'M16 17h6v-6|m22 17-8.5-8.5-5 5L2 7',
  objetivo: 'M12 12m-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0|M12 12m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0|M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
  historial: 'M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8|M3 3v5h5|M12 7v5l4 2',
  derecha: 'm9 18 6-6-6-6',
};
function Icono({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.split('|').map((x) => <path key={x} d={x} />)}
    </svg>
  );
}
