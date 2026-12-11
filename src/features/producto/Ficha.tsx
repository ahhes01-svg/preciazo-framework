import { getFichaElegida, type OfertaFicha } from '@/lib/api';
import { LogoTienda } from '@/features/comparar/LogoTienda';
import { condicion, consejos, enlaceProducto, MIN_DIAS, money, notaHistorial, veredicto } from './datos';
import { AlertaPrecio, BarraCompra, Compartir, FichaTecnica, Grafico, Pestanas } from './Interactivos';
import './producto.css';
import { foto } from '@/lib/foto';

const Insignia = ({ texto, tono }: { texto: string; tono?: string }) => <span className={`pa-b is-${tono || 'soft'}`}>{texto}</span>;

// Página de producto («Detalles»): el producto elegido, ficha técnica, historial, alerta,
// consejos y la comparación entre tiendas. Llega armada desde el servidor.
export async function Ficha({ q, id, from }: { q: string; id: string | null; from: string }) {
  const volver = from ? `/?q=${encodeURIComponent(from)}` : '/';
  let d;
  try { d = await getFichaElegida(q, id, from); } catch (e) {
    return <Mensaje>No se pudo cargar el producto: {e instanceof Error ? e.message : 'error'}. <a href={volver}>Volver</a></Mensaje>;
  }
  if (!d.found || !d.best) {
    return (
      <Mensaje>
        <p className="pa-h3">No encontramos ofertas disponibles de este producto.</p>
        {d.note ? <p>{d.note}</p> : null}
        <p><a className="pa-btn" href={volver}>Volver a los resultados</a></p>
      </Mensaje>
    );
  }
  const b = d.best;
  const s: OfertaFicha = d.selected || { ...b, title: d.title, priceVerified: true };
  const esMejor = s.id === b.id;
  const h = d.history;
  const v = h.map((x) => x.min);
  const filaMejor = d.offers.find((o) => o.priceVerified) || d.offers[0];
  const revisado = d.fetchedAt ? new Date(d.fetchedAt).toLocaleString('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }) : '';
  const imagen = s.image || d.image;
  const descuento = s.listPrice && s.listPrice > s.price ? Math.round((1 - s.price / s.listPrice) * 100) : 0;
  const ahorro = !esMejor && s.priceVerified && b.price < s.price ? s.price - b.price : 0;
  const prom = v.length ? v.reduce((a, c) => a + c, 0) / v.length : null;
  const st = d.stats;
  const nota = notaHistorial(h, b.price);
  const ver = veredicto(h);
  const tiendas = st?.stores ?? 0;
  return (
    <>
      <nav className="pa-ruta" aria-label="Ruta">
        <a href={volver}>{from ? `Resultados para «${from}»` : 'Inicio'}</a><span>/</span>
        {d.category ? <><span>{d.category}</span><span>/</span></> : null}
        <span className="pa-ruta-t">{d.title}</span>
      </nav>
      <Pestanas secciones={[['resumen', 'Resumen'], ['ficha', 'Ficha'], ['historial', 'Historial'], ['comparar', `Tiendas (${tiendas})`]]} />

      <section id="resumen" className="pa-panel">
        <div className="pa-hero">
          <div className="pa-foto">{imagen ? <img alt={s.title || d.title || ''} src={foto(imagen)} /> : <span>Imagen no disponible</span>}</div>
          <div className="pa-min0">
            <p className="pa-origen"><LogoTienda storeId={s.storeId} store={s.store} soloLogo /><span>{[s.store, d.brand, d.category].filter(Boolean).join(' · ')}</span></p>
            <h1 className="pa-h1">{s.title || d.title}</h1>
            {d.variants.length > 1 ? (
              <nav className="pa-variantes" aria-label="Variantes">
                {d.variants.map((x) => (
                  <a key={x.query} href={enlaceProducto(x.query, from)} aria-current={x.current ? 'true' : undefined} className={`pa-fila${x.current ? ' is-mejor' : ''}`}>
                    <b>{x.label}</b><span className="pa-gris">desde {money(x.min)}</span>
                  </a>
                ))}
              </nav>
            ) : null}
            <div className="pa-precio-caja">
              <div className="pa-precio-cab">
                <p>Precio en {s.store}</p>
                <span className="pa-badges">
                  {esMejor ? <Insignia texto="Mejor precio" tono="best" /> : null}
                  {descuento ? <Insignia texto={`−${descuento}%`} tono="off" /> : null}
                  {s.purchaseModeLabel ? <Insignia texto={s.purchaseModeLabel} /> : null}
                  {s.condition && s.condition !== 'new' ? <Insignia texto={condicion(s.condition)} /> : null}
                </span>
              </div>
              <p className="pa-precio-fila"><span className="pa-precio">{money(s.price)}</span>{descuento && s.listPrice ? <s>{money(s.listPrice)}</s> : null}</p>
              {s.cardPrice ? <p className="pa-precio-extra">{money(s.cardPrice)} con {s.cardLabel || 'tarjeta'}</p> : null}
              {s.conditions?.length ? <p className="pa-precio-extra is-gris">{s.conditions.join(' · ')}</p> : null}
            </div>
            {ahorro ? (
              <a href="#comparar" className="pa-fila is-mejor pa-mas-barato">
                <span><b>Más barato en {b.store}: {money(b.price)}</b><span>Ahorras {money(ahorro)} · ver comparación</span></span><span aria-hidden="true">↓</span>
              </a>
            ) : esMejor && tiendas > 1 ? <p className="pa-es-mejor">Es el precio más bajo entre {tiendas} tiendas.</p> : null}
            {nota.tono ? <div className="pa-mt2"><Insignia texto={nota.texto} tono={nota.tono} /></div> : <p className="pa-gris pa-mt2 pa-xs pa-normal">{nota.texto}</p>}
            <div className="pa-acciones">
              <a id="mainBuy" className="pa-btn is-azul" href={s.url} target="_blank" rel="noopener">Ir a {s.store} ↗</a>
              <a className="pa-btn" href="#alerta">Avísame si baja</a>
              <Compartir />
            </div>
            <p className="pa-letra">Precio publicado por la tienda · revisado {revisado} · No incluye envío.</p>
          </div>
        </div>
      </section>

      <section id="ficha" className="pa-panel pa-pad pa-mt">
        <h2 className="pa-h3">Ficha técnica</h2>
        <FichaTecnica q={q} id={id} specs={d.specs} />
      </section>

      <div className="pa-two pa-mt">
        <section id="historial" className="pa-panel pa-pad">
          <div className="pa-hist-cab">
            <div><h2 className="pa-h3">Historial de precio</h2><p className="pa-sub">Precio mínimo por día entre todas las tiendas.</p></div>
            {h.length >= MIN_DIAS ? <Insignia texto={ver.texto} tono={ver.tono} /> : null}
          </div>
          <div className="pa-mt3">
            {h.length < 2
              ? <p className="pa-gris pa-xs">Aún no hay suficientes registros. Se guarda el precio mínimo de cada día en que se consulta este producto{h[0] ? ` (primer registro: ${new Date(`${h[0].d}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}, ${money(h[0].min)})` : ''}.</p>
              : <Grafico h={h} />}
          </div>
          {h.length < MIN_DIAS ? <p className="pa-letra pa-mt2">{ver.texto}</p> : null}
          {v.length && prom != null ? (
            <div className="pa-celdas is-tres pa-mt3">
              <div><p>Mínimo</p><b>{money(Math.min(...v))}</b></div>
              <div><p>Promedio</p><b>{money(prom)}</b></div>
              <div><p>Máximo</p><b>{money(Math.max(...v))}</b></div>
            </div>
          ) : null}
        </section>
        <div className="pa-col">
          <section id="alerta" className="pa-panel pa-pad">
            <h2 className="pa-h3">Crear alerta de precio</h2>
            <p className="pa-sub">Aparecerá en Monitoreados cuando llegue a tu precio.</p>
            <AlertaPrecio inicial={Math.floor(Math.min(s.price, b.price) * 0.95)} producto={{ title: s.title || d.title || '', url: s.url, store: s.store, imageUrl: imagen, currentPrice: s.price, category: d.category || 'Otros' }} />
          </section>
          <section className="pa-panel pa-pad">
            <h2 className="pa-h3">Antes de comprar</h2>
            <ul className="pa-consejos">
              {consejos(d, s, b, ahorro, descuento).map((c, i) => (
                <li key={i}><span aria-hidden="true">•</span><span>{c.map((t, j) => (typeof t === 'string' ? t : <b key={j}>{t.b}</b>))}</span></li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section id="comparar" className="pa-panel pa-pad pa-mt">
        <h2 className="pa-h3">Compara en {tiendas} {tiendas === 1 ? 'tienda' : 'tiendas'}</h2>
        <p className="pa-sub">Una fila por tienda y modalidad, con su mejor oferta. El envío se confirma en cada tienda.</p>
        {st && st.stores > 1 ? (
          <div className="pa-celdas is-cuatro pa-mt3">
            <div className="is-verde"><p>Precio más bajo</p><b>{money(st.min)}</b></div>
            <div><p>Precio más alto</p><b>{money(st.max)}</b></div>
            <div className="is-verde"><p>Diferencia</p><b>{money(st.difference)}</b></div>
            <div><p>Tiendas con stock</p><b>{st.stores}</b></div>
          </div>
        ) : null}
        <div className="pa-ofertas">
          {d.offers.map((o) => {
            const mejor = o.id === filaMejor?.id;
            const mia = o.id === s.id;
            const notas = [o.purchaseModeLabel, o.condition && o.condition !== 'new' ? condicion(o.condition) : null, o.alsoOffers ? `+${o.alsoOffers} ${o.alsoOffers === 1 ? 'opción' : 'opciones'}` : null].filter(Boolean);
            return (
              <a key={o.id} href={o.url} target="_blank" rel="noopener" className={`pa-fila${mejor ? ' is-mejor' : ''}${mia ? ' is-mia' : ''}`} aria-label={`Ir a ${o.store}: ${money(o.price)}`}>
                <span className="pa-fila-izq">
                  <LogoTienda storeId={o.storeId} store={o.store} soloLogo />
                  <span className="pa-min0">
                    <span className="pa-fila-t">{o.store}{notas.length ? <span className="pa-gris"> · {notas.join(' · ')}</span> : null}</span>
                    {mejor ? <span className="pa-fila-s is-verde">Mejor precio{mia ? ' · la que elegiste' : ''}</span>
                      : !o.priceVerified ? <span className="pa-fila-s">No comparable: precio en cuotas, con plan o sin variante exacta</span>
                        : o.price - (filaMejor?.price ?? o.price) < 0.005
                          ? <span className="pa-fila-s is-verde">Mismo precio que el mejor{mia ? ' · la que elegiste' : ''}</span>
                          : <span className="pa-fila-s">+{money(o.price - (filaMejor?.price ?? o.price))} vs. el mejor{mia ? ' · la que elegiste' : ''}</span>}
                  </span>
                </span>
                <span className="pa-fila-der">
                  <b>{money(o.price)}</b>
                  {o.listPrice ? <s>{money(o.listPrice)}</s> : null}
                  {o.cardPrice ? <span>{money(o.cardPrice)} con {o.cardLabel}</span> : null}
                </span>
              </a>
            );
          })}
        </div>
        <p className="pa-letra pa-mt3">El mejor precio es el menor precio verificado de este mismo producto, con stock. Toca una tienda para ir a su página.</p>
      </section>

      <BarraCompra tienda={s.store} modalidad={s.purchaseModeLabel} precio={s.price} lista={descuento ? s.listPrice : null} url={s.url} imagen={imagen}
        mejor={ahorro ? { tienda: b.store, precio: b.price } : null} />
    </>
  );
}

export function Mensaje({ children }: { children: React.ReactNode }) {
  return <section className="pa-panel"><div className="pa-msg">{children}</div></section>;
}

export function Esqueleto() {
  return (
    <div role="status" aria-label="Consultando tiendas">
      <section className="pa-panel">
        <div className="pa-hero">
          <div className="pa-skel" style={{ aspectRatio: '1', height: 'auto', borderRadius: 14 }} />
          <div>
            <div className="pa-skel" style={{ width: '40%', height: 12 }} />
            <div className="pa-skel" style={{ width: '90%', height: 26, marginTop: 14 }} />
            <div className="pa-skel" style={{ width: '65%', height: 26, marginTop: 8 }} />
            <div className="pa-skel" style={{ height: 96, marginTop: 18, borderRadius: 14 }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}><div className="pa-skel" style={{ width: 170, height: 44 }} /><div className="pa-skel" style={{ width: 140, height: 44 }} /></div>
            <p className="pa-letra" style={{ marginTop: 14 }}>Consultando precios en las tiendas…</p>
          </div>
        </div>
      </section>
    </div>
  );
}
