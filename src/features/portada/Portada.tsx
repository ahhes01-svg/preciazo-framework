import { getPortada } from '@/lib/api';
import { anchoBarra, DESTACADOS, nombreCompleto, pctAhorro, POPULARES, resumir, soles, urlBusqueda, type Destacado, type Resumen } from './datos';
import { AvisoEvento, CarruselTiendas } from './Piezas';
import './portada.css';

// Portada (sin búsqueda): lo más buscado, tiendas, aviso de fechas y «Dónde se ahorra más hoy».
// A diferencia del sitio actual, el ranking llega ya armado desde el servidor (sin esperar en el
// navegador).
export async function Portada() {
  return (
    <div id="pz-portada">
      <div className="pz-hero-extra">
        <nav className="pz-popular" aria-label="Lo más buscado">
          <span className="pz-popular-label">Lo más buscado</span>
          {POPULARES.map((q) => <a key={q} className="pz-chip" href={urlBusqueda(q)}>{q}</a>)}
        </nav>
        <CarruselTiendas />
      </div>
      <AvisoEvento />
      <Ahorro />
    </div>
  );
}

async function Ahorro() {
  let lista: { d: Destacado; s: Resumen }[] = [];
  let hora = '';
  try {
    const p = await getPortada(DESTACADOS.map((d) => d.q));
    lista = DESTACADOS.map((d) => ({ d: d as Destacado, s: resumir(p.items.find((i) => i.q === d.q)?.results, (d as Destacado).imageFrom) }))
      .filter((x): x is { d: Destacado; s: Resumen } => !!x.s && x.s.saving > 0)
      .sort((a, b) => b.s.saving - a.s.saving)
      .slice(0, 7);
    const t = p.generated ? new Date(p.generated) : new Date();
    hora = `Actualizado ${new Intl.DateTimeFormat('es-PE', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Lima' }).format(t)}`;
  } catch { /* sin datos: la sección no se muestra */ }
  if (!lista.length) return null;
  return (
    <section className="pz-deals is-in" aria-labelledby="pz-deals-title">
      <div className="pz-deals-head">
        <div><h2 className="pz-deals-title" id="pz-deals-title">Dónde se ahorra más hoy</h2></div>
        <span className="pz-deals-time">{hora}</span>
      </div>
      <div className="pz-deals-grid">
        {lista.map((x, n) => (n === 0 ? <Destacada key={x.d.q} {...x} /> : <Tarjeta key={x.d.q} {...x} n={n} />))}
      </div>
    </section>
  );
}

// N.º 1: foto grande y escalera de precios por tienda.
function Destacada({ d, s }: { d: Destacado; s: Resumen }) {
  const shown = s.perStore.slice(0, 4);
  const min = shown[0].price, max = shown[shown.length - 1].price;
  return (
    <article className="pz-deal-hero">
      <div className="pz-deal-hero-media">{s.image ? <img src={s.image} alt={nombreCompleto(d)} loading="eager" decoding="async" width={320} height={320} /> : null}</div>
      <div className="pz-deal-hero-body">
        <p className="pz-deal-rank"><span>N.º 1</span> en ahorro hoy</p>
        <h3 className="pz-deal-hero-name">{nombreCompleto(d)}</h3>
        <p className="pz-deal-save">
          <span className="pz-deal-save-label">Ahorras</span>
          <span className="pz-deal-save-amount">{soles(s.saving)}</span>
          <span className="pz-deal-save-pct">−{pctAhorro(s)}%</span>
        </p>
        <p className="pz-deal-best">Mejor precio {soles(s.best.price)} en {s.best.store} · precio típico {soles(s.best.price + s.saving)}</p>
        <ol className="pz-ladder" aria-label="Mejores precios por tienda">
          {shown.map((r, i) => (
            <li key={r.storeId || r.store} className={`pz-ladder-row${i === 0 ? ' is-best' : ''}`}>
              <span className="pz-ladder-store">{r.store}</span>
              <span className="pz-ladder-bar" aria-hidden="true"><span style={{ '--w': anchoBarra(r.price, min, max).toFixed(3) } as React.CSSProperties} /></span>
              <span className="pz-ladder-price">{soles(r.price)}</span>
            </li>
          ))}
        </ol>
        <a className="pz-deal-cta" href={urlBusqueda(d.q)}>Ver las {s.stores} tiendas</a>
      </div>
    </article>
  );
}

function Tarjeta({ d, s, n }: { d: Destacado; s: Resumen; n: number }) {
  return (
    <a className="pz-deal" href={urlBusqueda(d.q)} aria-label={`${nombreCompleto(d)}: ahorras ${soles(s.saving)}, desde ${soles(s.best.price)} en ${s.best.store}`}>
      <span className="pz-deal-num" aria-hidden="true">{n + 1}</span>
      <div className="pz-deal-media">{s.image ? <img src={s.image} alt="" loading="lazy" decoding="async" width={320} height={320} /> : null}</div>
      <span className="pz-deal-pill" aria-hidden="true">Ahorras {soles(s.saving)} · −{pctAhorro(s)}%</span>
      <span className="pz-deal-name" aria-hidden="true">{nombreCompleto(d)}</span>
      <span className="pz-deal-price" aria-hidden="true"><strong>{soles(s.best.price)}</strong> en {s.best.store}</span>
      <span className="pz-deal-meta" aria-hidden="true">{s.stores} tiendas comparadas</span>
    </a>
  );
}
