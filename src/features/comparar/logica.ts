import type { Resultado } from '@/lib/api';

// Reglas del comparador, iguales a las del sitio actual (bundle compilado + public/resultados.js).

// ───────── normalización de títulos y consultas ─────────
const VOCABULARIO = 'acondicionado.adaptador.adidas.aire.altavoz.amd.anker.apple.arrocera.aspiradora.asus.audifonos.auriculares.automatico.automatica.batidora.bose.bosch.brother.cable.cafetera.camara.camisa.canon.carcasa.cargador.cartera.casaca.celular.bluetooth.cocina.computadora.congeladora.consola.crucial.daewoo.dell.digital.disco.electrica.electrico.electrolux.epson.extractor.falda.freidora.frontal.galaxy.grafica.hisense.honor.horno.huawei.hervidor.imaco.impresora.indurama.intel.iphone.jbl.kingston.laptop.lavadora.lavadoras.lavaseca.lenovo.licuadora.logitech.macbook.mabe.memoria.microondas.mochila.modem.gamer.gaming.inalambrico.litros.monitor.motorola.mouse.nintendo.notebook.nvidia.oneplus.oppo.oster.panasonic.pantalon.parlante.perfume.philips.plegable.portatil.pixel.placa.plancha.playstation.polo.procesador.protector.pulgadas.puma.razer.realme.redmi.refrigerador.refrigeradora.reloj.reebok.router.samsung.sandalia.secadora.seagate.smartphone.smartwatch.sony.tablet.tarjeta.superior.teclado.telefono.television.televisor.tostadora.ventilador.vertical.vestido.whirlpool.xiaomi.xbox.zapatilla.zapatillas.zapato'.split('.');
const CONOCIDAS = new Set(VOCABULARIO);

function distancia(a: string, b: string): number {
  const n = a.length + 1, m = b.length + 1;
  const d = Array.from({ length: n }, () => Array<number>(m).fill(0));
  for (let i = 0; i < n; i++) d[i][0] = i;
  for (let j = 0; j < m; j++) d[0][j] = j;
  for (let i = 1; i < n; i++) for (let j = 1; j < m; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
function parecida(a: string, b: string): boolean {
  if (a === b) return true;
  if (/\d/.test(a) || /\d/.test(b) || Math.min(a.length, b.length) < 4) return false;
  const tope = Math.max(a.length, b.length) >= 8 ? 2 : 1;
  if (Math.abs(a.length - b.length) > tope) return false;
  return (a[0] === b[0] || a.slice(1) === b || b.slice(1) === a) && distancia(a, b) <= tope;
}
// Corrige errores de tipeo frente al vocabulario («samsugn» → «samsung»); si hay empate, no toca.
function corregir(w: string): string {
  if (CONOCIDAS.has(w) || /\d/.test(w) || w.length < 4) return w;
  let mejor = w, min = Infinity, empate = false;
  for (const v of VOCABULARIO) {
    if (!parecida(w, v)) continue;
    const d = distancia(w, v);
    if (d < min) { mejor = v; min = d; empate = false; } else if (d === min) empate = true;
  }
  return empate ? w : mejor;
}
export const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();

// Forma canónica de una consulta o título (agrupar el mismo producto, comparar consultas).
export function normalizar(s: string): string {
  let t = sinAcentos(s)
    .replace(/\b(?:pcs?|computadores?|ordenadores?|computers?)\b/g, 'computadora')
    .replace(/\b(samsung|xiaomi|redmi|motorola|honor|huawei|oppo|realme|oneplus|pixel)(?=[a-z]*\d)/g, '$1 ')
    .replace(/\b(mac\s*book|mackbook|mackbok|macbok|mcbook)\b/g, 'macbook')
    .replace(/\b(iphon|iphonee)\b/g, 'iphone')
    .replace(/\biphone\s*(\d{1,2})\b/g, 'iphone $1')
    .replace(/\bipad\s*(\d{1,2})\b/g, 'ipad $1')
    .replace(/\b(rtx|gtx)\s*(\d{3,4})\b/g, '$1 $2')
    .replace(/\bplay\s*station\s*5\b/g, 'ps5')
    .replace(/\bps\s*5\b/g, 'ps5')
    .replace(/\bpro\s*max\b/g, 'pro max')
    .replace(/\b(\d+(?:[.,]\d+)?)\s*(?:kg|kgs|kilos?|kilogramos?|kl)\b/g, '$1kg')
    .replace(/\b(\d+)\s*(gigas?|gb)\b/g, '$1gb')
    .replace(/\b(\d+)\s*(teras?|tb)\b/g, '$1tb')
    .replace(/\s+/g, ' ')
    .trim();
  t = t.split(' ').map(corregir).join(' ');
  if (/^s\d{2}\s+(?:ultra|plus|fe)\b/.test(t)) t = `samsung galaxy ${t}`;
  if (/\b(iphone|ipad|macbook|galaxy|redmi|pixel|laptop|notebook)\b/.test(t)) t = t.replace(/\b(64|128|256|512|1024|2048)\b(?!\s*(?:gb|tb))/g, '$1gb');
  return t;
}

// ───────── orden y límites ─────────
export function orden(a: Resultado, b: Resultado): number {
  return (a.groupRank ?? 0) - (b.groupRank ?? 0) || (a.tierRank ?? 0) - (b.tierRank ?? 0)
    || Number(!!b.priceVerified) - Number(!!a.priceVerified) || Number(!!b.matchVerified) - Number(!!a.matchVerified)
    || (b.matchScore ?? 0) - (a.matchScore ?? 0) || a.price - b.price;
}
// Mientras llegan las tiendas: como máximo `tope` por tipo, repartidos entre tiendas (hasta 3 por
// tienda en la primera pasada) para que una tienda grande no tape a las demás.
function repartir(lista: Resultado[], tope: number): Resultado[] {
  const n = [...lista].sort(orden);
  if (n.length <= tope) return n;
  const porTienda = new Map<string, Resultado[]>();
  for (const r of n) porTienda.set(r.storeId, [...(porTienda.get(r.storeId) ?? []), r]);
  const out: Resultado[] = [], vistos = new Set<string>();
  const vueltas = Math.max(1, Math.min(3, Math.floor(tope / porTienda.size)));
  for (let v = 0; v < vueltas && out.length < tope; v++) {
    for (const l of porTienda.values()) {
      const r = l[v];
      if (!r || vistos.has(r.id)) continue;
      out.push(r); vistos.add(r.id);
      if (out.length === tope) break;
    }
  }
  for (const r of n) { if (out.length === tope) break; if (!vistos.has(r.id)) { out.push(r); vistos.add(r.id); } }
  return out.sort(orden);
}
export function parcial(lista: Resultado[]): Resultado[] {
  const u = [...new Map(lista.map((x) => [x.id, x])).values()];
  return [...repartir(u.filter((r) => r.kind === 'product'), 48), ...repartir(u.filter((r) => r.kind === 'accessory'), 24)];
}
export const sinRepetidos = (lista: Resultado[]) => { const v = new Set<string>(); return lista.filter((r) => !v.has(r.id) && !!v.add(r.id)); };
export const ordenLista = (a: Resultado, b: Resultado) => (a.kind === b.kind ? 0 : a.kind === 'product' ? -1 : 1) || orden(a, b);

// ───────── filtros ─────────
export type Pago = 'all' | 'card' | 'standard';
export type Condicion = 'new' | 'all' | 'refurbished';
export type Filtros = { tienda: string; pago: Pago; condicion: Condicion; min: string; max: string; accesorios: boolean };
export const FILTROS_INICIALES: Filtros = { tienda: 'all', pago: 'all', condicion: 'new', min: '', max: '', accesorios: false };

const USADO = /\b(reacondici[a-z]*|refurbished|renovado|open box|caja abierta|grado [abc]|seminuevo|usado)\b/;
export const textoUsado = (t: string) => USADO.test(sinAcentos(t.toLowerCase()));
export const esUsado = (r: Pick<Resultado, 'condition' | 'title'>) => (r.condition ? r.condition !== 'new' : USADO.test(sinAcentos(r.title)));
export const tituloUsado = (t: string) => USADO.test(sinAcentos(t));
export const precioSegun = (r: Resultado, pago: Pago) => (pago === 'standard' ? r.standardPrice ?? r.price : r.price);

export function filtrar(lista: Resultado[], f: Filtros): Resultado[] {
  return lista.filter((r) => {
    const p = precioSegun(r, f.pago);
    const cond = f.condicion === 'all' || (f.condicion === 'refurbished' ? esUsado(r) : !esUsado(r));
    return (r.kind === 'accessory' ? f.accesorios : r.engine ? true : !!r.priceVerified)
      && (f.tienda === 'all' || r.storeId === f.tienda)
      && cond
      && (f.pago !== 'card' || r.cardPrice != null)
      && (!f.min || p >= Number(f.min))
      && (!f.max || p <= Number(f.max));
  }).sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'product' ? -1 : 1) || orden({ ...a, price: precioSegun(a, f.pago) }, { ...b, price: precioSegun(b, f.pago) }));
}

export function filtrosActivos(f: Filtros, tiendas: [string, string][]) {
  const out: { key: keyof Filtros; label: string }[] = [];
  if (f.condicion !== 'new') out.push({ key: 'condicion', label: f.condicion === 'all' ? 'Cualquier condición' : 'Reacondicionados' });
  if (f.tienda !== 'all') out.push({ key: 'tienda', label: `Tienda: ${tiendas.find(([id]) => id === f.tienda)?.[1] ?? f.tienda}` });
  if (f.pago !== 'all') out.push({ key: 'pago', label: f.pago === 'card' ? 'Con tarjeta de tienda' : 'Sin tarjeta de tienda' });
  if (f.min) out.push({ key: 'min', label: `Desde S/ ${f.min}` });
  if (f.max) out.push({ key: 'max', label: `Hasta S/ ${f.max}` });
  if (f.accesorios) out.push({ key: 'accesorios', label: 'Accesorios incluidos' });
  return out;
}

// ───────── resumen y «el mismo producto en varias tiendas» ─────────
export function mejor(verificados: Resultado[], pago: Pago) {
  if (!verificados.length) return null;
  return { best: Math.min(...verificados.map((r) => precioSegun(r, pago))), stores: new Set(verificados.map((r) => r.storeId)).size };
}
// Solo títulos idénticos (normalizados) en dos o más tiendas; de mayor a menor ahorro.
export function comparaciones(verificados: Resultado[], pago: Pago) {
  const porTitulo = new Map<string, Resultado[]>();
  for (const r of verificados) { const k = normalizar(`${r.title} ${r.variant ?? ''}`); porTitulo.set(k, [...(porTitulo.get(k) ?? []), r]); }
  return [...porTitulo.entries()].map(([identity, l]) => {
    const porTienda = new Map<string, Resultado>();
    for (const r of l) { const k = `${r.storeId}:${r.purchaseMode ?? 'general'}`; const x = porTienda.get(k); if (!x || precioSegun(r, pago) < precioSegun(x, pago)) porTienda.set(k, r); }
    const offers = [...porTienda.values()].sort((a, b) => precioSegun(a, pago) - precioSegun(b, pago));
    if (new Set(offers.map((r) => r.storeId)).size < 2) return null;
    const best = precioSegun(offers[0], pago), highest = precioSegun(offers[offers.length - 1], pago);
    return { identity, title: offers[0].title, offers, best, highest, saving: highest - best };
  }).filter((g): g is NonNullable<typeof g> => g !== null).sort((a, b) => b.saving - a.saving || a.best - b.best);
}

// ───────── capacidad («Capacidad: 256GB · 512GB») ─────────
export function capacidadDe(titulo: string): string {
  let best = 0, label = '';
  const re = /(\d+(?:[.,]\d+)?)\s?(GB|TB)\b/gi;
  for (let m = re.exec(titulo); m; m = re.exec(titulo)) {
    const gb = parseFloat(m[1].replace(',', '.')) * (m[2].toUpperCase() === 'TB' ? 1024 : 1);
    if (gb >= 32 && gb > best) { best = gb; label = m[1].replace(',', '.') + m[2].toUpperCase(); }
  }
  return label;
}
export function capacidades(q: string, titulos: string[]): string[] {
  if (!q || /\d\s?(gb|tb)\b/i.test(q) || titulos.length < 6) return [];
  const n: Record<string, number> = {};
  for (const t of titulos) { const l = capacidadDe(t); if (l) n[l] = (n[l] || 0) + 1; }
  const gb = (x: string) => parseFloat(x) * (/TB/.test(x) ? 1024 : 1);
  const caps = Object.keys(n).filter((k) => n[k] >= 2).sort((a, b) => gb(a) - gb(b));
  return caps.length < 2 ? [] : caps;
}

// ───────── producto elegido desde Descuentos (?ver=tienda:id&verurl=…) ─────────
// Búsqueda para la página de producto. El motor arma `detailQuery` con la marca, la familia y el
// número de modelo, pero pierde las palabras que van ANTES del número («AirPods Pro 3» → «airpods 3»,
// que abre otro producto). Si alguna palabra de la búsqueda está en el título y falta en
// `detailQuery`, se usa la búsqueda de la persona más la capacidad que puso el motor:
// «samsung galaxy s26 ultra» + «256gb».
export function consultaDetalle(detailQuery: string, q: string, titulo: string): string {
  const pal = (t: string) => sinAcentos(t).split(' ').filter((x) => x.length >= 2 || /^\d+$/.test(x));
  const enTitulo = new Set(pal(titulo));
  const enDetalle = new Set(pal(detailQuery));
  const deQ = pal(q);
  const todasEnTitulo = deQ.length > 0 && deQ.every((x) => enTitulo.has(x));
  if (!todasEnTitulo || deQ.every((x) => enDetalle.has(x))) return detailQuery;
  const extra = detailQuery.split(/\s+/).filter((x) => /^\d+(gb|tb)$/i.test(x) && !deQ.includes(x.toLowerCase()));
  return [q.trim(), ...extra].join(' ');
}

export function rutaNormal(u: string | null | undefined): string {
  try { const x = new URL(u || '', 'https://preciazo.pe'); return x.hostname.replace(/^www\./, '') + x.pathname.replace(/\/$/, '').toLowerCase(); } catch { return ''; }
}
export function esElegido(r: Resultado, ver: string, verPath: string): boolean {
  if (verPath && rutaNormal(r.url) === verPath) return true;
  return !!ver && (r.id === ver || r.id.startsWith(`${ver}:`));
}

// «S/ 4,579.00»
export const soles = (n: number | null | undefined, moneda = 'PEN') =>
  n == null ? 'Sin precio' : new Intl.NumberFormat('es-PE', { style: 'currency', currency: moneda || 'PEN', maximumFractionDigits: 2 }).format(n);
