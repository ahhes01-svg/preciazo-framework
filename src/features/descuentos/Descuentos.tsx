'use client';

import { useCallback, useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Categoria, Faceta, Listado } from '@/lib/api';
import { getListado } from '@/lib/api';
import { LEGADO } from '@/lib/config';
import {
  DESCUENTOS, STEP, type Estado, aConsulta, aDireccion, buscarCat, cambiar, cuenta, filtrosActivos, gruposConProductos,
} from './estado';
import { fecha, int, money } from './formato';
import { Tarjeta } from './Tarjeta';
import './descuentos.css';

type Ir = (next: Partial<Estado>) => void;

// Sección Descuentos: menú de categorías, filtros y listado. Todo el estado vive en la dirección;
// cada cambio pide la página al servidor y, mientras llega, lo anterior queda atenuado.
export function Descuentos({ arbol, estado, datos, ahora, revisado, cargando = false }: { arbol: Categoria[]; estado: Estado; datos: Listado | null; ahora: number; revisado: string | null; cargando?: boolean }) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [e, setE] = useOptimistic(estado);
  const raiz = useRef<HTMLDivElement>(null);
  const animar = useRef(false);

  const ir: Ir = useCallback((next) => {
    const nuevo = cambiar(e, next);
    const href = aDireccion(nuevo, ahora);
    const paso = (next.cat !== undefined && next.cat !== e.cat) || (next.vista !== undefined && next.vista !== e.vista);
    animar.current = true;
    iniciar(() => {
      setE(nuevo);
      // Cambiar de categoría o de pestaña crea un paso en el historial; los filtros solo reemplazan.
      if (paso) router.push(href, { scroll: false }); else router.replace(href, { scroll: false });
    });
    // Si la lista quedó arriba de la pantalla, se sube sin animación.
    if (next.cat !== undefined && next.cat !== e.cat && raiz.current) {
      const top = raiz.current.getBoundingClientRect().top + window.scrollY - 80;
      if (window.scrollY > top) window.scrollTo(0, top);
    }
  }, [e, ahora, router, setE]);
  const precargar = useCallback((cat: string) => router.prefetch(aDireccion(cambiar(e, { cat }), ahora), { kind: 'full' }), [e, ahora, router]);

  const found = buscarCat(arbol, e.cat);
  if (!found) return null;
  return (
    <div className="pz-catl" ref={raiz}>
      <aside className="pz-cat-side" aria-label="Categorías y filtros">
        <Menu arbol={arbol} actual={e.cat} ir={ir} precargar={precargar} ahora={ahora} e={e} />
        <div className="pz-cat-side-filters"><FiltrosLaterales e={e} datos={datos} ir={ir} /></div>
      </aside>
      <div className="pz-cat-main">
        <div className={`pz-cat-list${pendiente ? ' is-loading' : ''}`}>
          <div className="pz-cat-head">
            <h2 className="pz-cat-title">{found.sub.nombre}</h2>
            <p className="pz-cat-sub-count" aria-live="polite">{datos && !pendiente ? `${int(datos.total)} ${datos.total === 1 ? 'producto' : 'productos'}` : ''}</p>
          </div>
          <Pestanas vista={e.vista} ir={ir} />
          <BarraMovil e={e} nombre={found.sub.nombre} arbol={arbol} datos={datos} ir={ir} precargar={precargar} />
          <ChipsActivos e={e} datos={datos} ir={ir} />
          {pendiente ? <div className="pz-cat-progress" role="status" aria-label="Cargando productos" /> : null}
          {cargando ? <Esqueleto /> : !datos ? (
            <div className="pz-cat-empty" role="alert">
              <p>No se pudieron cargar los productos. Revisa tu conexión e inténtalo otra vez.</p>
              <button type="button" className="pz-cat-btn" onClick={() => iniciar(() => router.refresh())}>Reintentar</button>
            </div>
          ) : (
            <Productos key={aConsulta(estado)} e={estado} datos={datos} ir={ir} animar={animar.current} revisado={revisado} hoy={fecha(new Date(ahora).toISOString())} />
          )}
        </div>
      </div>
    </div>
  );
}

// Silueta de las tarjetas mientras llega la lista (como el sitio actual).
function Esqueleto() {
  return (
    <>
      <p className="pz-sr" role="status">Cargando productos…</p>
      <ul className="pz-cat-grid" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i} className="pz-cp is-skeleton"><div className="pz-cp-media" /><div className="pz-cp-body"><span className="pz-sk-line" /><span className="pz-sk-line is-short" /></div></li>
        ))}
      </ul>
    </>
  );
}

// ───────── listado ─────────
function Productos({ e, datos, ir, animar, revisado, hoy }: { e: Estado; datos: Listado; ir: Ir; animar: boolean; revisado: string | null; hoy: string }) {
  // items: todo lo que ya llegó (en «Bajaron» puede ser la lista entera, ordenada por día);
  // mostrados: cuántas tarjetas se ven. «Mostrar más» primero muestra lo que ya está y recién
  // después pide más a la API.
  const [items, setItems] = useState(datos.items);
  const [mostrados, setMostrados] = useState(Math.min(STEP, datos.items.length));
  const [total, setTotal] = useState(datos.total);
  const [desde, setDesde] = useState(animar ? 0 : -1);   // desde qué tarjeta entran animadas
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const lista = useRef<HTMLUListElement>(null);
  const enfocar = useRef<number | null>(null);

  useEffect(() => {
    if (enfocar.current == null) return;
    const a = lista.current?.children[enfocar.current]?.querySelector<HTMLAnchorElement>('h3 a');
    a?.focus({ preventScroll: true });
    enfocar.current = null;
  }, [items, mostrados]);

  const sinFiltros = !e.tiendas.length && !e.marcas.length && e.pmin == null && e.pmax == null;
  if (!items.length && e.vista !== 'descuento' && sinFiltros) {
    const sube = e.vista === 'subieron';
    return (
      <div className="pz-cat-empty">
        <p className="pz-cat-empty-title">{sube ? 'Ningún producto de esta categoría subió de precio estos días.' : 'Todavía no hay bajadas de precio que mostrar.'}</p>
        <p>Cada madrugada comparamos el precio de cada producto con el de la noche anterior. Los cambios aparecen aquí al día siguiente y se quedan 3 días.</p>
        <button type="button" className="pz-cat-btn" onClick={() => ir({ vista: 'descuento', orden: 'descuento' })}>Ver todos los descuentos</button>
      </div>
    );
  }
  if (!items.length) {
    return (
      <div className="pz-cat-empty">
        <p>Ningún producto coincide con estos filtros.</p>
        <div className="pz-cat-empty-actions">
          {e.q ? <a className="pz-cat-btn is-primary" href={`${LEGADO}/?q=${encodeURIComponent(e.q)}`}>Buscar en todas las tiendas</a> : null}
          <button type="button" className="pz-cat-btn" onClick={() => ir({ dmin: 0, tiendas: [], marcas: [], pmin: null, pmax: null, q: '' })}>Quitar filtros</button>
        </div>
      </div>
    );
  }

  const mas = async () => {
    if (mostrados < items.length) {
      enfocar.current = mostrados;
      setDesde(mostrados);
      setMostrados(Math.min(mostrados + STEP, items.length));
      return;
    }
    setCargando(true); setError(false);
    try {
      const d = await getListado(aConsulta(e, items.length));
      enfocar.current = items.length;
      setDesde(items.length);
      const ya = new Set(items.map((it) => it.id));
      const nuevos = d.items.filter((it) => !ya.has(it.id));
      setItems(items.concat(nuevos));
      setMostrados(items.length + nuevos.length);
      setTotal(d.total);
    } catch { setError(true); }
    setCargando(false);
  };
  const siguiente = Math.min(STEP, total - mostrados);
  return (
    <>
      <ul className="pz-cat-grid" aria-label="Productos" ref={lista}>
        {items.slice(0, mostrados).map((it, i) => <Tarjeta key={it.id} it={it} vista={e.vista} revisado={revisado} hoy={hoy} prioridad={i < 2 ? 2 : i < 6 ? 1 : 0} entrada={desde >= 0 && i >= desde ? i - desde : undefined} />)}
      </ul>
      {mostrados < total ? (
        <div className="pz-mas">
          <p className="pz-mas-estado" aria-live="polite">{error ? 'No se pudieron cargar más productos. Inténtalo otra vez.' : `Viendo ${int(mostrados)} de ${int(total)} productos`}</p>
          <button type="button" className="pz-mas-btn" disabled={cargando} onClick={mas}>{cargando ? 'Cargando…' : `Mostrar ${siguiente} más`}</button>
        </div>
      ) : null}
    </>
  );
}

// ───────── pestañas: lo que medimos nosotros y lo que anuncian las tiendas ─────────
const VISTAS_UI = [['bajaron', 'Bajaron de precio', 'Bajaron'], ['descuento', 'Ofertas de las tiendas', 'De las tiendas'], ['subieron', 'Subieron', 'Subieron']] as const;
function Pestanas({ vista, ir }: { vista: Estado['vista']; ir: Ir }) {
  const caja = useRef<HTMLDivElement>(null);
  const pos = useRef<{ x: number; w: number } | null>(null);
  // El fondo blanco del botón elegido se desliza al otro (parte de donde estaba).
  useLayoutEffect(() => {
    const thumb = caja.current?.querySelector<HTMLElement>('.pz-cat-views-thumb');
    const on = caja.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!thumb || !on) return;
    const to = { x: on.offsetLeft, w: on.offsetWidth };
    const from = pos.current;
    if (from && (from.x !== to.x || from.w !== to.w)) {
      thumb.style.transition = 'none';
      thumb.style.transform = `translateX(${from.x}px)`; thumb.style.width = `${from.w}px`;
      thumb.getBoundingClientRect();
      thumb.style.transition = '';
    }
    thumb.style.transform = `translateX(${to.x}px)`; thumb.style.width = `${to.w}px`;
    pos.current = to;
  }, [vista]);
  return (
    <div className="pz-cat-views" role="group" aria-label="Tipo de oferta" ref={caja}>
      <span className="pz-cat-views-thumb" aria-hidden="true" />
      {VISTAS_UI.map(([id, largo, corto]) => (
        <button key={id} type="button" className="pz-cat-view" aria-label={largo} data-k={`v-${id}`} aria-pressed={vista === id}
          onClick={() => { if (vista !== id) ir({ vista: id, dmin: 0, orden: 'descuento' }); }}>
          <span className="pz-v-largo">{largo}</span><span className="pz-v-corto">{corto}</span>
        </button>
      ))}
    </div>
  );
}

// ───────── menú lateral (computadora) ─────────
function Menu({ arbol, actual, ir, precargar, ahora, e }: { arbol: Categoria[]; actual: string; ir: Ir; precargar: (c: string) => void; ahora: number; e: Estado }) {
  const grupoActual = actual.split('/')[0];
  // Acordeón: queda abierto el grupo de la categoría elegida; si la persona abre otro, se respeta.
  const [abierto, setAbierto] = useState<string | null>(grupoActual);
  const [sync, setSync] = useState(grupoActual);
  if (sync !== grupoActual) { setSync(grupoActual); setAbierto(grupoActual); }
  return (
    <nav className="pz-cat-tree" aria-label="Categorías">
      {gruposConProductos(arbol).map((g) => {
        const open = abierto === g.slug;
        const total = g.sub.reduce((a, s) => a + cuenta(s), 0);
        return (
          <div className="pz-cat-block" data-g={g.slug} key={g.slug}>
            <button type="button" className="pz-cat-group" aria-expanded={open} aria-controls={`pz-cat-g-${g.slug}`} onClick={() => setAbierto(open ? null : g.slug)}>
              <span>{g.nombre}</span><span className="pz-cat-count">{int(total)}</span><span className="pz-cat-chev" aria-hidden="true" />
            </button>
            <ul id={`pz-cat-g-${g.slug}`} className="pz-cat-subs" hidden={!open}>
              {g.sub.filter((s) => cuenta(s) > 0).map((s) => {
                const key = `${g.slug}/${s.slug}`;
                return (
                  <li key={key}>
                    <a href={aDireccion(cambiar(e, { cat: key }), ahora)} className="pz-cat-sub" data-c={key} aria-current={key === actual ? 'page' : undefined}
                      onClick={(ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button) return; ev.preventDefault(); if (key !== actual) ir({ cat: key }); }}
                      onPointerEnter={() => precargar(key)} onFocus={() => precargar(key)}>
                      <span>{s.nombre}</span><span className="pz-cat-count">{int(cuenta(s))}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

// ───────── filtros en la columna lateral (computadora) ─────────
function OpcionesDescuento({ e, ir, cls }: { e: Estado; ir: Ir; cls: string }) {
  if (e.vista !== 'descuento') return null;
  return (
    <>
      {DESCUENTOS.map((d) => (
        <button key={d} type="button" className={cls} aria-pressed={e.dmin === d} onClick={() => { if (e.dmin !== d) ir({ vista: 'descuento', dmin: d, orden: 'descuento' }); }}>
          {d ? `${d} % o más` : 'Todos'}
        </button>
      ))}
    </>
  );
}

function FiltrosLaterales({ e, datos, ir }: { e: Estado; datos: Listado | null; ir: Ir }) {
  const [abierta, setAbierta] = useState<Record<string, boolean>>({});
  const [todas, setTodas] = useState<Record<string, boolean>>({});
  const activo = filtrosActivos(e) > 0;
  const f = datos?.facetas;
  const hayPrecio = e.pmin != null || e.pmax != null;
  const abre = (k: string, def: boolean) => abierta[k] ?? def;
  const toggle = (k: string) => (ev: React.SyntheticEvent<HTMLDetailsElement>) => { const o = ev.currentTarget.open; setAbierta((a) => (a[k] === o ? a : { ...a, [k]: o })); };

  const faceta = (name: 'tiendas' | 'marcas', titulo: string, list: Faceta[], sel: string[]) => {
    if (!list.length) return null;
    const max = 6;
    let shown = todas[name] ? list : list.slice(0, max);
    // Lo elegido siempre a la vista, aunque esté más abajo de la lista.
    sel.forEach((id) => { if (!shown.some((x) => x.id === id)) { const it = list.find((x) => x.id === id); if (it) shown = shown.concat([it]); } });
    return (
      <details className="pz-sf-det" open={abre(name, sel.length > 0)} onToggle={toggle(name)}>
        <summary className="pz-sf-sum"><span>{titulo}</span>{sel.length ? <span className="pz-sf-badge">{sel.length}</span> : null}<span className="pz-sf-chev" aria-hidden="true" /></summary>
        <div className="pz-sf-det-body">
          <ul className="pz-sf-list">
            {shown.map((x) => {
              const id = `pz-sf-${name}-${x.id.replace(/[^a-z0-9]/gi, '')}`;
              return (
                <li key={x.id}>
                  <label className="pz-sf-opt" htmlFor={id}>
                    <input type="checkbox" id={id} value={x.id} checked={sel.includes(x.id)}
                      onChange={(ev) => { const next = sel.filter((y) => y !== x.id); if (ev.target.checked) next.push(x.id); ir({ [name]: next }); }} />
                    <span className="pz-sf-box" aria-hidden="true" /><span className="pz-sf-name">{x.nombre}</span><span className="pz-cat-count">{int(x.n)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {list.length > max ? (
            <button type="button" className="pz-sf-more" aria-expanded={!!todas[name]} onClick={() => setTodas((t) => ({ ...t, [name]: !t[name] }))}>
              {todas[name] ? 'Ver menos' : `Ver todas (${list.length})`}
            </button>
          ) : null}
        </div>
      </details>
    );
  };

  return (
    <>
      <div className="pz-sf-head">
        <h2 className="pz-sf-title">Filtros</h2>
        {activo ? <button type="button" className="pz-sf-clear" onClick={() => ir({ dmin: 0, tiendas: [], marcas: [], pmin: null, pmax: null, orden: 'descuento' })}>Quitar todos</button> : null}
      </div>
      {e.vista === 'descuento' ? (
        <fieldset className="pz-sf-set">
          <legend className="pz-sf-legend">Descuento que anuncia la tienda</legend>
          <div className="pz-sf-pills" role="group" aria-label="Descuento que anuncia la tienda"><OpcionesDescuento e={e} ir={ir} cls="pz-sf-pill" /></div>
        </fieldset>
      ) : null}
      <details className="pz-sf-det" open={abre('precio', hayPrecio)} onToggle={toggle('precio')}>
        <summary className="pz-sf-sum"><span>Precio</span>{hayPrecio ? <span className="pz-sf-badge">1</span> : null}<span className="pz-sf-chev" aria-hidden="true" /></summary>
        <div className="pz-sf-det-body">
          <RangoPrecio key={`${e.pmin}-${e.pmax}`} e={e} f={f} ir={ir} />
        </div>
      </details>
      {f ? faceta('tiendas', 'Tienda', f.tiendas, e.tiendas) : null}
      {f ? faceta('marcas', 'Marca', f.marcas, e.marcas) : null}
    </>
  );
}

const leerRango = (a: string, b: string): [number | null, number | null] => {
  let x = a === '' ? null : +a, y = b === '' ? null : +b;
  if (x != null && y != null && x > y) [x, y] = [y, x];
  return [x, y];
};

function RangoPrecio({ e, f, ir }: { e: Estado; f?: Listado['facetas']; ir: Ir }) {
  const [a, setA] = useState(e.pmin != null ? String(e.pmin) : '');
  const [b, setB] = useState(e.pmax != null ? String(e.pmax) : '');
  return (
    <form className="pz-sf-range" onSubmit={(ev) => { ev.preventDefault(); const [pmin, pmax] = leerRango(a, b); ir({ pmin, pmax }); }}>
      <label className="pz-sr" htmlFor="pz-sf-pmin">Precio mínimo</label>
      <input type="number" inputMode="decimal" min="0" className="pz-sf-num" id="pz-sf-pmin" placeholder={f ? String(Math.floor(f.precio.min)) : 'Mín.'} value={a} onChange={(ev) => setA(ev.target.value)} />
      <span className="pz-sf-dash" aria-hidden="true">–</span>
      <label className="pz-sr" htmlFor="pz-sf-pmax">Precio máximo</label>
      <input type="number" inputMode="decimal" min="0" className="pz-sf-num" id="pz-sf-pmax" placeholder={f ? String(Math.ceil(f.precio.max)) : 'Máx.'} value={b} onChange={(ev) => setB(ev.target.value)} />
      <button type="submit" className="pz-sf-go" aria-label="Aplicar precio">OK</button>
    </form>
  );
}

// ───────── filtros activos ─────────
function ChipsActivos({ e, datos, ir }: { e: Estado; datos: Listado | null; ir: Ir }) {
  const nombre = (list: Faceta[] | undefined, id: string) => list?.find((x) => x.id === id)?.nombre ?? id;
  const chips: { text: string; rm: () => void }[] = [];
  e.tiendas.forEach((t) => chips.push({ text: nombre(datos?.facetas.tiendas, t), rm: () => ir({ tiendas: e.tiendas.filter((x) => x !== t) }) }));
  e.marcas.forEach((m) => chips.push({ text: nombre(datos?.facetas.marcas, m), rm: () => ir({ marcas: e.marcas.filter((x) => x !== m) }) }));
  if (e.pmin != null || e.pmax != null) chips.push({ text: `${e.pmin != null ? money(e.pmin) : 'S/ 0'} – ${e.pmax != null ? money(e.pmax) : 'más'}`, rm: () => ir({ pmin: null, pmax: null }) });
  if (!chips.length) return null;
  return (
    <div className="pz-cat-active">
      {chips.map((c) => (
        <button key={c.text} type="button" className="pz-cat-active-chip" aria-label={`Quitar filtro ${c.text}`} onClick={c.rm}>{c.text}<span aria-hidden="true" className="pz-cat-x" /></button>
      ))}
      <button type="button" className="pz-cat-clear" onClick={() => ir({ tiendas: [], marcas: [], pmin: null, pmax: null })}>Quitar todos</button>
    </div>
  );
}

// ───────── celular y tablet: «Categoría» y «Filtros», cada uno abre una hoja ─────────
function BarraMovil({ e, nombre, arbol, datos, ir, precargar }: { e: Estado; nombre: string; arbol: Categoria[]; datos: Listado | null; ir: Ir; precargar: (c: string) => void }) {
  const [hoja, setHoja] = useState<'cat' | 'filtros' | null>(null);
  const bCat = useRef<HTMLButtonElement>(null);
  const bFil = useRef<HTMLButtonElement>(null);
  const n = filtrosActivos(e);
  const cerrar = () => { const b = hoja === 'cat' ? bCat.current : bFil.current; setHoja(null); b?.focus(); };
  return (
    <div className="pz-mb">
      <button ref={bCat} type="button" className="pz-mb-btn pz-mb-cat" aria-haspopup="dialog" onClick={() => setHoja('cat')}>
        <span className="pz-mb-label">Categoría</span><span className="pz-mb-value">{nombre}</span><span className="pz-mb-chev" aria-hidden="true" />
      </button>
      <button ref={bFil} type="button" className="pz-mb-btn pz-cat-filter-btn" aria-haspopup="dialog" onClick={() => { if (datos) setHoja('filtros'); }}>
        <span className="pz-mb-label">Filtros</span>
        <span className="pz-mb-value">{n ? `${n} ${n === 1 ? 'activo' : 'activos'}` : 'Ninguno'}</span>
        {n ? <span className="pz-cat-badge">{n}</span> : <span className="pz-mb-icon" aria-hidden="true" />}
      </button>
      {hoja === 'cat' ? <HojaCategorias arbol={arbol} actual={e.cat} ir={ir} precargar={precargar} cerrar={cerrar} /> : null}
      {hoja === 'filtros' && datos ? <HojaFiltros e={e} datos={datos} ir={ir} cerrar={cerrar} /> : null}
    </div>
  );
}

function useHoja(cerrar: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const props = {
    ref,
    onClose: cerrar,
    onClick: (ev: React.MouseEvent<HTMLDialogElement>) => { if (ev.target === ev.currentTarget) ref.current?.close(); },
  };
  return { props, close: () => ref.current?.close() };
}

function HojaCategorias({ arbol, actual, ir, precargar, cerrar }: { arbol: Categoria[]; actual: string; ir: Ir; precargar: (c: string) => void; cerrar: () => void }) {
  const { props, close } = useHoja(cerrar);
  const cuerpo = useRef<HTMLDivElement>(null);
  // La categoría actual a la vista dentro de la hoja (sin scrollIntoView: en iPhone mueve la página).
  useEffect(() => {
    const body = cuerpo.current;
    const cur = body?.querySelector<HTMLElement>('[aria-current="true"]');
    if (body && cur) requestAnimationFrame(() => {
      const top = cur.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
      body.scrollTop = Math.max(0, top - body.clientHeight / 2 + cur.offsetHeight / 2);
    });
  }, []);
  return (
    <dialog className="pz-cat-dialog" aria-labelledby="pz-cat-dlg-c" {...props}>
      <div className="pz-f-form">
        <div className="pz-f-head"><h2 id="pz-cat-dlg-c">Categorías</h2><button type="button" className="pz-f-close" aria-label="Cerrar" onClick={close} /></div>
        <div className="pz-f-body" ref={cuerpo}>
          {gruposConProductos(arbol).map((g) => (
            <section className="pz-cs-group" key={g.slug}>
              <h3 className="pz-cs-title">{g.nombre}</h3>
              <ul className="pz-cs-list">
                {g.sub.filter((s) => cuenta(s) > 0).map((s) => {
                  const key = `${g.slug}/${s.slug}`;
                  const cur = key === actual;
                  return (
                    <li key={key}>
                      <button type="button" className="pz-cs-item" aria-current={cur ? 'true' : undefined} onTouchStart={() => precargar(key)}
                        onClick={() => { close(); if (!cur) ir({ cat: key }); }}>
                        <span className="pz-cs-name">{s.nombre}</span><span className="pz-cat-count">{int(cuenta(s))}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </dialog>
  );
}

function HojaFiltros({ e, datos, ir, cerrar }: { e: Estado; datos: Listado; ir: Ir; cerrar: () => void }) {
  const { props, close } = useHoja(cerrar);
  const [dmin, setDmin] = useState(e.dmin);
  const [tiendas, setTiendas] = useState(e.tiendas);
  const [marcas, setMarcas] = useState(e.marcas);
  const [a, setA] = useState(e.pmin != null ? String(e.pmin) : '');
  const [b, setB] = useState(e.pmax != null ? String(e.pmax) : '');
  const [buscarMarca, setBuscarMarca] = useState('');
  const marca = (set: React.Dispatch<React.SetStateAction<string[]>>, id: string, on: boolean) => set((l) => (on ? [...l.filter((x) => x !== id), id] : l.filter((x) => x !== id)));
  const check = (list: string[], set: React.Dispatch<React.SetStateAction<string[]>>, f: Faceta, name: string, hidden = false) => {
    const id = `pz-f-${name}-${f.id.replace(/[^a-z0-9]/gi, '')}`;
    return (
      <li key={f.id} hidden={hidden}>
        <label htmlFor={id} className="pz-f-check">
          <input type="checkbox" id={id} value={f.id} checked={list.includes(f.id)} onChange={(ev) => marca(set, f.id, ev.target.checked)} />
          <span>{f.nombre}</span><span className="pz-cat-count">{int(f.n)}</span>
        </label>
      </li>
    );
  };
  const t = buscarMarca.trim().toLowerCase();
  return (
    <dialog className="pz-cat-dialog" aria-labelledby="pz-cat-dlg-t" {...props}>
      <form method="dialog" className="pz-f-form" onSubmit={(ev) => {
        ev.preventDefault();
        const [pmin, pmax] = leerRango(a, b);
        close();
        ir({ dmin, tiendas, marcas, pmin, pmax });
      }}>
        <div className="pz-f-head"><h2 id="pz-cat-dlg-t">Filtros</h2><button type="button" className="pz-f-close" aria-label="Cerrar" onClick={close} /></div>
        <div className="pz-f-body">
          {e.vista === 'descuento' ? (
            <fieldset className="pz-f-set">
              <legend>Descuento que anuncia la tienda</legend>
              <div className="pz-sf-pills" role="radiogroup" aria-label="Descuento">
                {DESCUENTOS.map((d) => (
                  <button key={d} type="button" role="radio" className="pz-sf-pill pz-f-pill" aria-checked={dmin === d} onClick={() => setDmin(d)}>{d ? `${d} % o más` : 'Todos'}</button>
                ))}
              </div>
            </fieldset>
          ) : null}
          <fieldset className="pz-f-set">
            <legend>Precio</legend>
            <div className="pz-f-range">
              <label htmlFor="pz-f-pmin">Desde (S/)<input type="number" inputMode="decimal" min="0" id="pz-f-pmin" className="pz-f-num" placeholder={String(Math.floor(datos.facetas.precio.min))} value={a} onChange={(ev) => setA(ev.target.value)} /></label>
              <label htmlFor="pz-f-pmax">Hasta (S/)<input type="number" inputMode="decimal" min="0" id="pz-f-pmax" className="pz-f-num" placeholder={String(Math.ceil(datos.facetas.precio.max))} value={b} onChange={(ev) => setB(ev.target.value)} /></label>
            </div>
          </fieldset>
          <fieldset className="pz-f-set">
            <legend>Tienda</legend>
            <ul className="pz-f-list">{datos.facetas.tiendas.map((f) => check(tiendas, setTiendas, f, 't'))}</ul>
          </fieldset>
          {datos.facetas.marcas.length ? (
            <fieldset className="pz-f-set">
              <legend>Marca</legend>
              <input type="search" className="pz-f-search" placeholder="Buscar marca" aria-label="Buscar marca" value={buscarMarca} onChange={(ev) => setBuscarMarca(ev.target.value)} />
              <ul className="pz-f-list">{datos.facetas.marcas.map((f) => check(marcas, setMarcas, f, 'm', !!t && !f.nombre.toLowerCase().includes(t)))}</ul>
            </fieldset>
          ) : null}
        </div>
        <div className="pz-f-foot">
          <button type="button" className="pz-cat-btn" onClick={() => { close(); ir({ dmin: 0, tiendas: [], marcas: [], pmin: null, pmax: null }); }}>Limpiar</button>
          <button type="submit" className="pz-cat-btn is-primary">Aplicar filtros</button>
        </div>
      </form>
    </dialog>
  );
}
