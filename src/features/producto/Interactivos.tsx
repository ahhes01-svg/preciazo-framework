'use client';

import { useEffect, useRef, useState } from 'react';
import { agregarMonitoreo, ApiError, getDetalles, type Detalles, type Ficha } from '@/lib/api';
import { urlEntrar } from '@/features/cuenta/Sesion';
import { datosClave, dia, G, grafico, money, SECCIONES, type Clave } from './datos';
import { foto } from '@/lib/foto';

// Partes de la página de producto que responden a la persona.

// Índice de secciones fijo bajo la cabecera; marca la que se está viendo.
export function Pestanas({ secciones }: { secciones: [string, string][] }) {
  const [actual, setActual] = useState(secciones[0][0]);
  useEffect(() => {
    const ids = secciones.map(([id]) => id);
    const f = () => {
      let cur = ids[0];
      for (const id of ids) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 140) cur = id; }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = ids[ids.length - 1];
      setActual(cur);
    };
    window.addEventListener('scroll', f, { passive: true });
    f();
    return () => window.removeEventListener('scroll', f);
  }, [secciones]);
  return (
    <nav className="pa-tabs" aria-label="Secciones de la ficha">
      <div>{secciones.map(([id, t]) => <a key={id} className="pa-tab" href={`#${id}`} aria-current={actual === id ? 'true' : undefined}>{t}</a>)}</div>
    </nav>
  );
}

// Historial: línea del mínimo diario con su promedio; al pasar el mouse o el dedo, el precio del día.
export function Grafico({ h }: { h: Ficha['history'] }) {
  const g = grafico(h);
  const svg = useRef<SVGSVGElement>(null);
  const [punto, setPunto] = useState<{ k: number; px: number; py: number } | null>(null);
  const mostrar = (clientX: number) => {
    const el = svg.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const rel = Math.min(Math.max((clientX - r.left) / r.width, 0), 1);
    const k = Math.min(Math.max(Math.round(((rel * G.W - G.L) / (G.W - G.L - G.R)) * (h.length - 1)), 0), h.length - 1);
    setPunto({ k, px: g.x(k) / G.W, py: g.y(g.v[k]) * (r.height / G.H) });
  };
  return (
    <>
      <div className="pa-chartbox">
        <svg ref={svg} className="pa-chart" viewBox={`0 0 ${G.W} ${G.H}`} preserveAspectRatio="none" role="img"
          aria-label={`Precio mínimo diario: de ${money(g.v[0])} a ${money(g.v[g.v.length - 1])}; promedio ${money(g.prom)}`}
          onPointerMove={(e) => mostrar(e.clientX)} onPointerDown={(e) => mostrar(e.clientX)} onPointerLeave={() => setPunto(null)}>
          <defs><linearGradient id="paFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--ap-blue)" stopOpacity=".16" /><stop offset="1" stopColor="var(--ap-blue)" stopOpacity="0" /></linearGradient></defs>
          <path d={g.area} fill="url(#paFill)" />
          <line x1={G.L} x2={G.W - G.R} y1={g.y(g.prom).toFixed(1)} y2={g.y(g.prom).toFixed(1)} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />
          <path d={g.linea} fill="none" stroke="var(--ap-blue)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {punto ? <line x1={punto.px * G.W} x2={punto.px * G.W} y1={G.T} y2={G.H - G.B} stroke="#94a3b8" strokeWidth="1" vectorEffect="non-scaling-stroke" /> : null}
        </svg>
        <span className="pa-dot" style={{ left: `${(g.ultimo[0] / G.W) * 100}%`, top: g.ultimo[1] }} aria-hidden="true" />
        {punto ? <span className="pa-dot pa-dot-sm" style={{ left: `${punto.px * 100}%`, top: punto.py }} aria-hidden="true" /> : null}
        <div className={`pa-tip${punto ? ' on' : ''}`} role="status" style={punto ? { left: `${Math.min(Math.max(punto.px * 100, 12), 88)}%` } : undefined}>
          {punto ? <><b>{money(g.v[punto.k])}</b><br /><span>{dia(h[punto.k].d)}{punto.k === h.length - 1 ? ' · hoy' : ''}</span></> : null}
        </div>
      </div>
      <div className="pa-chart-pie">
        <span>{dia(h[0].d)}</span>
        <span className="pa-prom"><svg width="18" height="4" aria-hidden="true"><line x1="0" x2="18" y1="2" y2="2" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 3" /></svg>Promedio {money(g.prom)}</span>
        <span>Hoy</span>
      </div>
    </>
  );
}

// Alerta de precio: guarda el producto en Monitoreados con ese precio objetivo.
export function AlertaPrecio({ inicial, producto }: { inicial: number; producto: { title: string; url: string; store: string; imageUrl?: string | null; currentPrice: number; category: string } }) {
  const [valor, setValor] = useState(String(inicial));
  const [msg, setMsg] = useState<{ tipo: 'ok' | 'error' | 'info' | 'login'; texto: string } | null>(null);
  return (
    <form className="pa-alerta" onSubmit={async (e) => {
      e.preventDefault();
      const target = Number(valor.replace(',', '.'));
      if (!Number.isFinite(target) || target <= 0) { setMsg({ tipo: 'error', texto: 'Escribe un precio válido.' }); return; }
      setMsg({ tipo: 'info', texto: 'Guardando…' });
      try {
        await agregarMonitoreo({ ...producto, targetPrice: target, currency: 'PEN', source: 'product-page' });
        setMsg({ tipo: 'ok', texto: `Alerta activada por ${money(target)}.` });
        window.dispatchEvent(new Event('pz:monitoreo'));
      } catch (err) {
        // Monitorear exige cuenta: se ofrece entrar con Google y volver a esta misma ficha.
        if (err instanceof ApiError && err.status === 401) setMsg({ tipo: 'login', texto: 'Inicia sesión para crear alertas. ' });
        else setMsg({ tipo: 'error', texto: err instanceof Error ? err.message : 'No se pudo guardar.' });
      }
    }}>
      <label htmlFor="target">Precio objetivo</label>
      <div className="pa-alerta-in"><span>S/</span><input id="target" inputMode="decimal" required value={valor} onChange={(e) => setValor(e.target.value)} /></div>
      <button className="pa-btn is-azul is-ancho" type="submit">Activar alerta</button>
      <p className={`pa-alerta-msg is-${msg?.tipo ?? 'info'}`} role="status">
        {msg?.texto}
        {msg?.tipo === 'ok' ? <> La verás en <a href="/monitoreados">Monitoreados</a>.</> : null}
        {msg?.tipo === 'login' ? <a href="/api/auth/google" onClick={(e) => { e.currentTarget.href = urlEntrar(); }}>Continuar con Google</a> : null}
      </p>
    </form>
  );
}

export function Compartir() {
  const [t, setT] = useState('Copiar enlace');
  return (
    <button type="button" className="pa-btn" onClick={async () => {
      try { await navigator.clipboard.writeText(location.href); setT('Enlace copiado'); } catch { setT('No se pudo copiar'); }
      setTimeout(() => setT('Copiar enlace'), 2000);
    }}>{t}</button>
  );
}

// Barra fija con precio y botón de compra cuando el botón principal sale de la pantalla.
export function BarraCompra({ tienda, modalidad, precio, lista, url, imagen, mejor }: {
  tienda: string; modalidad?: string | null; precio: number; lista?: number | null; url: string; imagen?: string | null; mejor: { tienda: string; precio: number } | null;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const f = () => { const m = document.getElementById('mainBuy'); setOn(m ? m.getBoundingClientRect().bottom < 68 : true); };
    window.addEventListener('scroll', f, { passive: true });
    window.addEventListener('resize', f);
    f();
    return () => { window.removeEventListener('scroll', f); window.removeEventListener('resize', f); };
  }, []);
  return (
    <div className={`pa-buy${on ? ' on' : ''}`} role="region" aria-label="Comprar" aria-hidden={!on}>
      <div className="pa-buy-in">
        {imagen ? <img src={foto(imagen)} alt="" /> : null}
        <div className="pa-buy-txt">
          <p>{tienda}{modalidad ? ` · ${modalidad}` : ''}{mejor ? <> · <a href="#comparar" tabIndex={on ? 0 : -1}>{mejor.tienda} a {money(mejor.precio)}</a></> : null}</p>
          <p><b>{money(precio)}</b>{lista ? <s>{money(lista)}</s> : null}</p>
        </div>
        <a className="pa-btn is-azul" href={url} target="_blank" rel="noopener" tabIndex={on ? 0 : -1}>Ir a {tienda} ↗</a>
      </div>
    </div>
  );
}

// Ficha técnica real (páginas de las tiendas); si no llega, la que sale de los títulos.
const ICONOS_FICHA: Record<Clave['icon'], string> = {
  screen: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5" rx="1"/><path d="M9 2.5v3M15 2.5v3M9 18.5v3M15 18.5v3M2.5 9h3M2.5 15h3M18.5 9h3M18.5 15h3"/>',
  camera: '<path d="M3 8.5h3.5L8.5 5.5h7l2 3H21v11H3z"/><circle cx="12" cy="13.5" r="3.6"/>',
  battery: '<rect x="2.5" y="7" width="17" height="10" rx="2"/><path d="M21.5 10.5v3M6 10v4M9.5 10v4M13 10v4"/>',
  storage: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  ram: '<rect x="2.5" y="7" width="19" height="9" rx="1.5"/><path d="M6 16v3M10 16v3M14 16v3M18 16v3M7 10h2v3H7zM11 10h2v3h-2zM15 10h2v3h-2z"/>',
};
const LIMITE = 12;
export function FichaTecnica({ q, id, specs }: { q: string; id: string | null; specs: [string, string][] }) {
  const [det, setDet] = useState<Detalles | null | 'error'>(null);
  const [todo, setTodo] = useState(false);
  useEffect(() => { getDetalles(q, id).then((x) => setDet(x.specs.length || x.description ? x : 'error')).catch(() => setDet('error')); }, [q, id]);
  if (det === null) {
    return (
      <>
        <p className="pa-sub">Leyendo la ficha publicada por las tiendas…</p>
        <div className="pa-tiles n6 pa-mt3">{[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="pa-skel" style={{ height: 86, borderRadius: 14 }} />)}</div>
        <div className="pa-mt3" style={{ display: 'grid', gap: 8 }}>{[1, 2, 3, 4].map((i) => <div key={i} className="pa-skel" />)}</div>
      </>
    );
  }
  if (det === 'error') {
    return specs.length ? (
      <>
        <p className="pa-sub">Según los títulos publicados por las tiendas (no se pudo leer la ficha completa).</p>
        <dl className="pa-specs pa-mt3">{specs.map(([k, v]) => <Fila key={k} k={k} v={v} />)}</dl>
      </>
    ) : <p className="pa-sub">Las tiendas no publican una ficha técnica legible para este producto.</p>;
  }
  // Une los datos de los títulos que la ficha de la tienda no trae.
  const tiene = new Set(det.specs.map((s) => s.name.toLowerCase()));
  const todas = [...det.specs, ...specs.filter(([k]) => !tiene.has(k.toLowerCase())).map(([name, value]) => ({ name, value, section: 'Otros', store: 'títulos' }))];
  const claves = datosClave(todas);
  let n = 0;
  const grupos = SECCIONES.map((nombre) => [nombre, todas.filter((s) => (s.section || 'Otros') === nombre).map((s) => ({ ...s, oculto: n++ >= LIMITE }))] as const).filter(([, l]) => l.length);
  return (
    <>
      <p className="pa-sub">{det.sources?.length ? `Datos publicados por ${det.sources.join(', ')}. Verifica en la tienda antes de comprar.` : 'Datos publicados por las tiendas.'}</p>
      {claves.length >= 2 ? (
        <div className={`pa-tiles pa-mt3 ${claves.length >= 5 ? 'n6' : 'n4'}`}>
          {claves.map((t) => (
            <div key={t.label} className="pa-tile">
              <span className="pa-tile-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONOS_FICHA[t.icon] }} /></span>
              <p>{t.label}</p><b>{t.value}</b>
            </div>
          ))}
        </div>
      ) : null}
      <div className="pa-mt3">
        {grupos.map(([nombre, l]) => {
          const vis = todo ? l : l.filter((s) => !s.oculto);
          if (!vis.length) return null;
          return <div key={nombre} className="pa-grupo"><h3>{nombre}</h3><dl className="pa-specs">{vis.map((s, i) => <Fila key={`${s.name}-${i}`} k={s.name} v={s.value} />)}</dl></div>;
        })}
        {n > LIMITE && !todo ? <button type="button" className="pa-btn" onClick={() => setTodo(true)}>Ver ficha completa ({n})</button> : null}
        {det.description ? (
          <details className="pa-desc">
            <summary>Descripción{det.descriptionSource ? <span className="pa-gris"> · {det.descriptionSource}</span> : null}</summary>
            <p>{det.description}</p>
          </details>
        ) : null}
      </div>
    </>
  );
}
const Fila = ({ k, v }: { k: string; v: string }) => <div className="pa-spec"><dt>{k}</dt><dd>{v}</dd></div>;
