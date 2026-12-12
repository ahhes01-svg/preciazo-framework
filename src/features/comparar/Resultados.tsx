'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { agregarMonitoreo, BusquedaSchema, ProgresoSchema, type Busqueda, type Monitoreado, type Resultado } from '@/lib/api';
import { useSesion } from '@/features/cuenta/Sesion';
import { Objetivo } from '@/features/monitoreados/Objetivo';
import { Icono, ICONOS } from '@/components/marco/iconos';
import {
  capacidades, comparaciones, esElegido, esUsado, filtrar, textoUsado, filtrosActivos, FILTROS_INICIALES, mejor, ordenLista, parcial, precioSegun,
  rutaNormal, sinRepetidos, soles, type Filtros, normalizar } from './logica';
import { Tarjeta } from './Tarjeta';
import { LogoTienda } from './LogoTienda';
import { useReordenar } from './useReordenar';
import { TambienEn } from './TambienEn';
import { cortarPrecarga, guardada, recordarBusqueda } from './precarga';
import { PanelFiltros } from './Filtros';
import { ElegidoFijo } from './Elegido';
import './comparar.css';

type Estado = 'loading' | 'success' | 'no-results' | 'error';
type Resumen = { responded: number; queried: number; updatedAt: string; interpretedQuery?: string | null; engine?: Busqueda['engine'] };
const PASO = 25;

// Resultados de una búsqueda: llegan tienda por tienda (/api/search?stream=1) y se ordenan, se
// filtran y se agrupan igual que en el sitio actual.
export function Resultados({ q }: { q: string }) {
  const sp = useSearchParams();
  const ver = sp.get('ver') || '';
  const verPath = rutaNormal(sp.get('verurl'));
  const { faltaSesion, pedirSesion, avisar } = useSesion();

  const [estado, setEstado] = useState<Estado>('loading');
  const [cargando, setCargando] = useState(true);
  const [items, setItems] = useState<Resultado[]>([]);
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [mensaje, setMensaje] = useState('Consultando tiendas…');
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(null);
  const [titulo, setTitulo] = useState(q);
  // Si la búsqueda pide reacondicionados, los filtros parten mostrándolos.
  const inicial = useMemo<Filtros>(() => (textoUsado(q) ? { ...FILTROS_INICIALES, condicion: 'refurbished' } : FILTROS_INICIALES), [q]);
  const [f, setF] = useState<Filtros>(inicial);
  const [otros, setOtros] = useState(false);
  const [limite, setLimite] = useState(PASO);
  const [panel, setPanel] = useState(false);
  const [nuevo, setNuevo] = useState<Monitoreado | null>(null);
  const [intento, setIntento] = useState(0);

  // ───────── búsqueda ─────────
  useEffect(() => {
    const ctrl = new AbortController();
    let vivo = true;
    const terminar = (fin: Busqueda) => {
      if (!vivo) return;
      const todos = sinRepetidos(fin.results ?? []);
      const verificados = todos.filter((r) => r.kind === 'product' && r.priceVerified);
      setItems(todos);
      setTitulo(fin.interpretedQuery?.trim() || q);
      setResumen({ responded: fin.summary?.storesResponded ?? 0, queried: fin.summary?.storesQueried ?? fin.checks?.length ?? 0, updatedAt: fin.fetchedAt ?? new Date().toISOString(), interpretedQuery: fin.interpretedQuery, engine: fin.engine });
      setMensaje(verificados.length ? (fin.interpretedQuery ? `Resultados para “${fin.interpretedQuery}”.` : 'Comparamos coincidencias del producto y ocultamos los accesorios.') : 'No encontramos ofertas verificadas del producto solicitado.');
      setEstado(verificados.length ? 'success' : 'no-results');
      setProgreso(null);
      recordarBusqueda(normalizar(q));
    };
    (async () => {
      setEstado('loading'); setCargando(true); setItems([]); setResumen(null); setProgreso(null); setMensaje('Consultando tiendas…');
      const incluir = ver && sp.get('q') === q ? `&incluir=${encodeURIComponent(ver)}` : '';
      try {
        // Respuesta ya precargada (mientras se escribía o de las búsquedas populares): al instante.
        const lista = !incluir && intento === 0 ? guardada(q) : null;
        if (lista) { terminar(lista); return; }
        cortarPrecarga(q);
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}&stream=1${incluir}`, { signal: ctrl.signal });
        if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error((e as { error?: string }).error ?? 'No se pudo completar la búsqueda.'); }
        let final: Busqueda | null = null;
        const porTienda = new Map<string, Resultado[]>();
        const estados = new Map<string, string | null | undefined>();
        const linea = (raw: string) => {
          const x = JSON.parse(raw) as { type?: string; error?: string; data?: unknown };
          if (x.type === 'error') throw new Error(x.error || 'No se pudo completar la búsqueda.');
          if (x.type === 'complete') { final = BusquedaSchema.parse(x.data); return; }
          const d = ProgresoSchema.parse(x);
          porTienda.set(d.check.id, sinRepetidos(d.products));
          estados.set(d.check.id, d.check.status);
          if (!vivo) return;
          setItems(parcial([...porTienda.values()].flat().sort(ordenLista)));
          if (d.interpretedQuery?.trim()) setTitulo(d.interpretedQuery.trim());
          setResumen({ responded: [...estados.values()].filter((s) => s !== 'error').length, queried: d.total, updatedAt: new Date().toISOString(), interpretedQuery: d.interpretedQuery });
          setProgreso({ hechas: d.completed, total: d.total });
          setMensaje(`Mostrando resultados mientras consultamos tiendas: ${d.completed} de ${d.total} completadas.`);
        };
        if (!res.body) final = BusquedaSchema.parse(await res.json());
        else {
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = '';
          for (;;) {
            const { done, value } = await reader.read();
            buf += dec.decode(value, { stream: !done });
            const partes = buf.split('\n');
            buf = partes.pop() ?? '';
            for (const l of partes) if (l.trim()) linea(l);
            if (done) break;
          }
          if (buf.trim()) linea(buf);
        }
        const fin = final as Busqueda | null;
        if (!fin) throw new Error('La búsqueda terminó sin una respuesta completa.');
        terminar(fin);
      } catch (e) {
        if ((e instanceof DOMException && e.name === 'AbortError') || !vivo) return;
        // Un error de forma de datos no se muestra tal cual (es técnico): mensaje general.
        const m = e instanceof Error && e.name !== 'ZodError' && !(e instanceof SyntaxError) ? e.message : 'No se pudo completar la búsqueda.';
        setMensaje(m); setEstado('error'); setResumen(null); setItems([]); setProgreso(null);
        avisar(m);
      } finally {
        if (vivo) setCargando(false);
      }
    })();
    return () => { vivo = false; ctrl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, intento]);

  // El botón «Buscar precios» del encabezado muestra que se está buscando.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('pz:buscando', { detail: cargando }));
    return () => { window.dispatchEvent(new CustomEvent('pz:buscando', { detail: false })); };
  }, [cargando]);

  // Primera búsqueda desde la portada: la vista baja a los resultados.
  useEffect(() => {
    let ir = false;
    try { ir = sessionStorage.getItem('pz-ir-resultados') === '1'; sessionStorage.removeItem('pz-ir-resultados'); } catch { /* sin almacenamiento */ }
    if (!ir) return;
    requestAnimationFrame(() => {
      const t = document.getElementById('results-title');
      if (t) window.scrollTo({ top: Math.max(0, t.getBoundingClientRect().top + window.scrollY - 84), behavior: 'smooth' });
    });
  }, []);

  // ───────── derivados ─────────
  const tiendas = useMemo(() => [...new Map(items.map((r) => [r.storeId, r.store])).entries()] as [string, string][], [items]);
  const nAccesorios = useMemo(() => items.filter((r) => r.kind === 'accessory').length, [items]);
  const lista = useMemo(() => filtrar(items, f), [items, f]);
  // Si no hay ese producto nuevo en ninguna tienda pero sí reacondicionados, se pasa directo a
  // ellos (antes quedaba «0 productos · Sin precio» y había que tocar la sugerencia). La
  // dirección cambia a la búsqueda «… reacondicionado», así el título dice lo que se muestra.
  const router = useRouter();
  useEffect(() => {
    if (estado !== 'no-results' || sp.get('ver') || textoUsado(q)) return;
    const sug = resumen?.engine?.suggestions?.find((s) => / (reacondicionado|seminuevo)$/.test(s));
    if (sug) router.replace(`/?q=${encodeURIComponent(sug)}`, { scroll: false });
  }, [estado, resumen, q, sp, router]);
  // Si el producto elegido en Descuentos es reacondicionado, los filtros parten mostrando los
  // reacondicionados (si no, quedaba oculto por «Solo nuevos» y aparecía el aviso «No encontramos
  // … nuevo»). Se hace una sola vez: después manda la persona.
  const ajustado = useRef(false);
  useEffect(() => {
    if (ajustado.current || !(ver || verPath) || f.condicion !== 'new') return;
    const el = items.find((r) => esElegido(r, ver, verPath));
    if (!el) return;
    ajustado.current = true;
    if (esUsado(el)) setF((x) => ({ ...x, condicion: 'refurbished' }));
  }, [items, ver, verPath, f.condicion]);
  const verificados = useMemo(() => lista.filter((r) => r.kind === 'product' && r.priceVerified), [lista]);
  const top = useMemo(() => mejor(verificados, f.pago), [verificados, f.pago]);
  const grupos = useMemo(() => comparaciones(verificados, f.pago), [verificados, f.pago]);
  const ahorro = grupos.find((g) => g.saving > 0) ?? null;
  const activos = filtrosActivos(f, tiendas);
  useReordenar(lista);
  const limpiar = () => setF(inicial);
  useEffect(() => { setLimite(PASO); setOtros(false); }, [q]);

  const monitorear = useCallback(async (r: Resultado) => {
    if (faltaSesion) { pedirSesion('monitor'); return; }
    try {
      const d = await agregarMonitoreo({ title: r.title, url: r.url, currentPrice: r.price, currency: r.currency || 'PEN', imageUrl: r.imageUrl, source: r.source, category: 'Otros' });
      avisar('Producto agregado al monitoreo.');
      if (!d.duplicate && d.product && d.product.targetPrice == null) setNuevo(d.product);
    } catch (e) { avisar(e instanceof Error ? e.message : 'No se pudo agregar.'); }
  }, [faltaSesion, pedirSesion, avisar]);

  // ───────── grilla: principales, grupos, «Ver N otros» y accesorios ─────────
  const productos = lista.filter((r) => r.kind !== 'accessory');
  const accesorios = lista.filter((r) => r.kind === 'accessory');
  const conGrupos = productos.some((r) => r.groupKey);
  const principales = conGrupos ? productos : productos.filter((r) => !r.engine || r.tier === 'exact');
  const resto = conGrupos ? [] : productos.filter((r) => r.engine && r.tier !== 'exact');
  const caps = capacidades(q, principales.map((r) => r.title));
  const idxElegido = (ver || verPath) ? principales.findIndex((r) => esElegido(r, ver, verPath)) : -1;
  // El elegido siempre a la vista, aunque esté más abajo del límite.
  const lim = idxElegido >= limite ? Math.ceil((idxElegido + 1) / PASO) * PASO : limite;

  // El elegido queda a la vista: la vista baja medio segundo después de que aparece y vuelve a bajar
  // si cambió de puesto mientras respondían otras tiendas. Deja de moverla si la persona toca algo.
  const elegidoId = idxElegido >= 0 ? principales[idxElegido].id : null;
  const tocado = useRef(false);
  const contado = useRef(false);
  useEffect(() => {
    if (!ver && !verPath) return;
    const marcar = () => { tocado.current = true; };
    const ev = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    ev.forEach((e) => window.addEventListener(e, marcar, { passive: true, once: true }));
    return () => ev.forEach((e) => window.removeEventListener(e, marcar));
  }, [ver, verPath]);
  useEffect(() => {
    if (!elegidoId || tocado.current) return;
    if (!contado.current) {
      contado.current = true;
      try { navigator.sendBeacon?.('/api/evento', new Blob([JSON.stringify({ tipo: 'comparar-elegido', encontrado: true, tienda: ver.split(':')[0], q })], { type: 'application/json' })); } catch { /* sin red */ }
    }
    const t = setTimeout(() => {
      if (tocado.current) return;
      document.querySelector('.pz-res.pz-elegido')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 500);
    return () => clearTimeout(t);
  }, [elegidoId, idxElegido, ver, q]);

  const tarjeta = (r: Resultado) => (
    <Tarjeta key={r.id} r={r} pago={f.pago} mejor={r.kind === 'product' && top !== null && precioSegun(r, f.pago) === top.best}
      elegido={idxElegido >= 0 && principales[idxElegido]?.id === r.id} monitorear={() => monitorear(r)} q={q} />
  );
  const separador = (k: string, texto: string, n: number, boton?: boolean) => (
    <div key={k} id={`grupo-${k}`} className="pz-res-sep">
      <span className="pz-res-sep-l" />
      {boton
        ? <button type="button" aria-expanded={otros} onClick={() => setOtros((x) => !x)}>{otros ? 'Ocultar ' : 'Ver '}{n} {texto}</button>
        : <span className="pz-res-sep-t">{texto} · {n}</span>}
      <span className="pz-res-sep-l" />
    </div>
  );
  const grilla: React.ReactNode[] = [];
  if (conGrupos) {
    let ultimo: string | null | undefined = null;
    for (const r of productos) {
      if (r.groupKey !== ultimo) { grilla.push(separador(`h-${r.groupKey}`, r.groupLabel || '', productos.filter((x) => x.groupKey === r.groupKey).length)); ultimo = r.groupKey; }
      grilla.push(tarjeta(r));
    }
  } else {
    principales.slice(0, lim).forEach((r) => grilla.push(tarjeta(r)));
    if (principales.length > lim) {
      grilla.push(
        <div key="mas" className="pz-mas">
          <p className="pz-mas-estado" aria-live="polite">Viendo {lim} de {principales.length} resultados</p>
          <button type="button" className="pz-mas-btn" onClick={() => {
            const n = lim;
            setLimite(lim + PASO);
            requestAnimationFrame(() => document.querySelectorAll<HTMLElement>('.pz-res-grid > .pz-res')[n]?.querySelector<HTMLElement>('a[href], button')?.focus({ preventScroll: true }));
          }}>Mostrar {Math.min(PASO, principales.length - lim)} más</button>
        </div>,
      );
    }
    if (resto.length) {
      const etiqueta = resto.every((r) => r.tier === 'related') ? 'productos relacionados' : resto.every((r) => r.tier === 'variant') ? 'variantes' : 'otros modelos y variantes';
      if (principales.length) grilla.push(separador('h-otros', etiqueta, resto.length, true));
      if (otros || !principales.length) resto.forEach((r) => grilla.push(tarjeta(r)));
    }
  }
  if (accesorios.length) { grilla.push(separador('h-acc', 'Accesorios compatibles', accesorios.length)); accesorios.forEach((r) => grilla.push(tarjeta(r))); }

  const motor = resumen?.engine;
  const sinNada = !cargando && !lista.length;
  return (
    <section className="pz-res-caja" aria-labelledby="results-title">
      <div className="pz-res-cab">
        <div className="pz-res-cab-fila">
          <div className="pz-res-cab-txt">
            <h2 id="results-title">
              {cargando && !resumen ? 'Buscando mejores precios…' : <>Resultados para <span className="pz-res-q">«{titulo}»</span></>}
            </h2>
            {!resumen ? <p className="pz-res-msg" aria-live="polite">{mensaje}</p> : null}
            {motor?.clarify ? (
              <div className="pz-res-aclarar" role="group" aria-label={motor.clarify.question}>
                <p className="pz-res-aclarar-t">{motor.clarify.question}</p>
                <p className="pz-res-aclarar-s">Encontramos productos de varios tipos. Elige uno para comparar precios del mismo producto.</p>
                <div className="pz-res-aclarar-op">
                  {motor.clarify.options.map((o) => <a key={o.query} href={`/?q=${encodeURIComponent(o.query)}`} className="pz-res-op">{o.label}<span> ({o.count})</span></a>)}
                  <button type="button" className="pz-res-op is-otro" onClick={() => { const i = document.getElementById('product-search') as HTMLInputElement | null; if (i) { i.value = `${motor.clarify!.original} `; i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }}>Otro: escribir qué necesito</button>
                  <button type="button" className="pz-res-op is-link" onClick={() => document.getElementById('grupo-h-g0')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Ver todas las categorías</button>
                </div>
              </div>
            ) : null}
            {motor?.interpretation ? (
              <p className="pz-res-nota">Interpretación elegida: «{motor.interpretation.original}» → <strong>{motor.interpretation.label}</strong>{' '}
                <a className="pz-res-mini" href={`/?q=${encodeURIComponent(motor.interpretation.original)}`}>Cambiar</a></p>
            ) : null}
            {/* «No encontramos X nuevo… pero hay N reacondicionados… Usa la sugerencia» no se muestra
                (pedido del dueño, 11 dic): la sugerencia «Ver ofertas: … reacondicionado» de abajo
                ya lleva a esos productos. */}
            {motor?.note && !/(reacondicionad|seminuev)/i.test(motor.note) ? <p className="pz-res-nota" role="status">{motor.note}</p> : null}
            {motor?.suggestions?.length ? (
              <p className="pz-res-nota">{motor.suggestions.some((s) => / (reacondicionado|seminuevo)$/.test(s)) ? 'Ver ofertas:' : '¿Quisiste decir?'}{' '}
                {motor.suggestions.map((s) => <a key={s} className="pz-res-mini" href={`/?q=${encodeURIComponent(s)}`}>{s}</a>)}</p>
            ) : null}
          </div>
          <button type="button" className="pz-res-filtros" aria-haspopup="dialog" onClick={() => setPanel(true)}>
            <Icono d={ICONOS.filtros} size={16} />Filtros{activos.length ? <span className="pz-res-badge">{activos.length}</span> : null}
          </button>
        </div>

        {activos.length ? (
          <div className="pz-res-activos" aria-label="Filtros activos">
            <span className="pz-res-activos-t">Filtros activos</span>
            {activos.map((a) => (
              <button key={a.key} type="button" aria-label={`Quitar filtro ${a.label}`} onClick={() => setF({ ...f, [a.key]: FILTROS_INICIALES[a.key] })}>{a.label}<Icono d={ICONOS.cerrar} size={12} /></button>
            ))}
            <button type="button" className="pz-res-limpiar" onClick={limpiar}>Limpiar filtros</button>
          </div>
        ) : null}

        {resumen ? (
          <>
            <div className="pz-res-cifras-m">
              <span>{verificados.length} productos</span><span>{top?.stores ?? 0} tiendas</span>
              {top ? <span className="is-verde">Desde {soles(top.best)}</span> : null}
            </div>
            <div className={`pz-res-cifras${ahorro ? ' is-cuatro' : ''}`}>
              <Cifra label="Productos encontrados" valor={String(verificados.length)} />
              <Cifra label="Tiendas con resultados" valor={String(top?.stores ?? 0)} />
              <Cifra label="Mejor precio disponible" valor={top ? soles(top.best) : 'Sin precio'} acento />
              {ahorro ? <Cifra label="Ahorro en el mismo producto" valor={soles(ahorro.saving)} nota={`Frente a ${soles(ahorro.highest)} para “${ahorro.title}”.`} acento /> : null}
            </div>
          </>
        ) : null}

        {cargando && resumen ? (
          <div className="pz-res-cargando pz-progreso-box" role="status" aria-live="polite">
            <span className="pz-res-giro" aria-hidden="true" />{mensaje}
            {progreso ? <span className="pz-progreso" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, progreso.hechas / (progreso.total || 1)).toFixed(3)})` }} /></span> : null}
          </div>
        ) : null}
      </div>

      {grupos.length ? <Comparacion grupos={grupos.slice(0, 3)} pago={f.pago} /> : null}

      {cargando && !lista.length ? (
        <div className="pz-res-grid" role="status" aria-label="Buscando precios">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="pz-res-sk"><div className="pz-res-sk-img" /><div style={{ width: '45%' }} /><div style={{ width: '92%' }} /><div style={{ width: '70%' }} /><div className="pz-res-sk-precio" /><div className="pz-res-sk-btn" /></div>)}
          <span className="pz-sr">Buscando precios en las tiendas disponibles…</span>
        </div>
      ) : sinNada ? (
        <Vacio estado={estado} mensaje={mensaje} filtros={activos.length > 0} accesorios={nAccesorios} limpiar={limpiar} reintentar={() => setIntento((x) => x + 1)} verAccesorios={() => setF({ ...f, accesorios: true })} />
      ) : (
        <div className="pz-res-grid" data-pz-lista="">
          {idxElegido < 0 && (ver || verPath) && !cargando && sp.get('q') === q ? <ElegidoFijo ver={ver} /> : null}
          {caps.length ? (
            <nav className="pz-caps" aria-label="Elegir capacidad">
              <span className="pz-caps-t">Capacidad:</span>
              {caps.map((c) => <a key={c} className="pz-caps-chip" href={`/?q=${encodeURIComponent(`${q} ${c}`)}`}>{c}</a>)}
            </nav>
          ) : null}
          {grilla}
        </div>
      )}
      {!cargando && estado !== 'error' ? <TambienEn q={q} /> : null}

      {panel ? <PanelFiltros f={f} setF={setF} tiendas={tiendas} nAccesorios={nAccesorios} total={lista.length} cerrar={() => setPanel(false)} limpiar={limpiar} hayActivos={activos.length > 0} /> : null}
      {nuevo ? <Objetivo p={nuevo} nuevo cerrar={() => setNuevo(null)} guardado={() => window.dispatchEvent(new Event('pz:monitoreo'))} /> : null}
    </section>
  );
}

function Cifra({ label, valor, nota, acento }: { label: string; valor: string; nota?: string; acento?: boolean }) {
  return (
    <div className={`pz-res-cifra${acento ? ' is-acento' : ''}`}>
      <p className="pz-res-cifra-l">{label}</p>
      <div className="pz-res-cifra-v"><p>{valor}</p>{nota ? <p className="pz-res-cifra-n">{nota}</p> : null}</div>
    </div>
  );
}

// «Comparar el mismo producto entre tiendas»: títulos idénticos en dos o más tiendas.
function Comparacion({ grupos, pago }: { grupos: ReturnType<typeof comparaciones>; pago: Filtros['pago'] }) {
  return (
    <section className="pz-res-comp" aria-labelledby="exact-offers-title">
      <details>
        <summary>
          <div className="pz-res-comp-izq">
            <span className="pz-res-comp-ico"><Icono d={ICONOS.check} size={18} /></span>
            <div>
              <h3 id="exact-offers-title">Comparar el mismo producto entre tiendas</h3>
              <p>{grupos.length} {grupos.length === 1 ? 'comparación exacta disponible' : 'comparaciones exactas disponibles'}</p>
            </div>
          </div>
          <span className="pz-res-comp-ver"><span className="is-cerrado">Ver comparación</span><span className="is-abierto">Ocultar</span><Icono d={ICONOS.abajo} size={16} /></span>
        </summary>
        <div className="pz-res-comp-cuerpo">
          <p className="pz-res-comp-nota">Agrupamos solo títulos idénticos normalizados. Modelos, capacidades y accesorios diferentes permanecen separados.</p>
          <div className="pz-res-comp-grid">
            {grupos.map((g) => (
              <article key={g.identity}>
                <p className="pz-res-comp-t">{g.title}</p>
                <div className="pz-res-comp-ofertas">
                  {g.offers.map((o, i) => (
                    <a key={`${o.storeId}-${o.purchaseMode ?? 'general'}`} href={o.url} target="_blank" rel="noreferrer" className={i === 0 ? 'is-mejor' : ''}>
                      <LogoTienda storeId={o.storeId} store={o.store} caption={[i === 0 ? 'Mejor precio' : '', o.purchaseModeLabel ?? ''].filter(Boolean).join(' · ') || undefined} />
                      <span className="pz-res-comp-p">{soles(precioSegun(o, pago), o.currency || 'PEN')}</span>
                    </a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </details>
    </section>
  );
}

function Vacio({ estado, mensaje, filtros, accesorios, limpiar, reintentar, verAccesorios }: {
  estado: Estado; mensaje: string; filtros: boolean; accesorios: number; limpiar: () => void; reintentar: () => void; verAccesorios: () => void;
}) {
  const error = estado === 'error';
  const titulo = filtros ? 'No hay resultados con estos filtros' : error ? 'No pudimos consultar las tiendas' : 'No encontramos el producto principal';
  const texto = filtros ? 'Quita uno o más filtros para ampliar la comparación.'
    : error ? `${mensaje || 'La búsqueda no pudo completarse.'} Puedes intentarlo nuevamente.`
      : accesorios > 0 ? `Encontramos ${accesorios} accesorios relacionados, pero permanecen ocultos para priorizar el producto que buscaste.`
        : 'Prueba con la marca, el modelo y una característica clave, o registra el enlace exacto de una tienda.';
  return (
    <div className="pz-res-vacio" role={error ? 'alert' : 'status'}>
      <div className={`pz-res-vacio-ico${error ? ' is-error' : ''}`}><Icono d={ICONOS.alerta} size={24} /></div>
      <p className="pz-res-vacio-t">{titulo}</p>
      <p className="pz-res-vacio-x">{texto}</p>
      <div className="pz-res-vacio-acc">
        {filtros ? <button type="button" className="pz-res-btn" onClick={limpiar}><Icono d={ICONOS.cerrar} size={16} />Limpiar filtros</button> : null}
        {error ? <button type="button" className="pz-res-btn is-oscuro" onClick={reintentar}><Icono d={ICONOS.recargar} size={16} />Intentar de nuevo</button> : null}
        {!filtros && !error && accesorios > 0 ? <button type="button" className="pz-res-btn" onClick={verAccesorios}>Ver accesorios compatibles</button> : null}
      </div>
    </div>
  );
}
