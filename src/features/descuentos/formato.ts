import type { Producto } from '@/lib/api';

// «S/ 1,399» y «S/ 1,865.50»: los decimales solo cuando existen.
export function money(n: number): string {
  const v = Number(n);
  const entero = Math.abs(v - Math.round(v)) < 0.005;
  return 'S/ ' + v.toLocaleString('en-US', { minimumFractionDigits: entero ? 0 : 2, maximumFractionDigits: entero ? 0 : 2 });
}
export const int = (n: number) => Number(n).toLocaleString('en-US');

// «8 dic» en hora de Lima.
export function fecha(iso: string): string {
  try { return new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' }); } catch { return ''; }
}

export const lista = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}` : a[0] ?? '');

// «el 8 dic, según nuestro registro» → «8 dic.»
export function fechaDeDetalle(detalle?: string | null): string | null {
  const d = /\bel (\d{1,2} [a-zé]+\.?)/i.exec(detalle || '');
  return d ? d[1].replace(/\.?$/, '.') : null;
}
// «Precio más bajo en 30 días» → 30
export function diasMinimo(texto?: string | null): number | null {
  const m = /(\d+)\s*d[ií]as?/.exec(texto || '');
  return m ? Number(m[1]) : null;
}

// Lo que muestra la tarjeta (mismas reglas que el sitio actual).
export function lecturaTarjeta(it: Producto, vista: string) {
  // «Bajaron»: la bajada medida por nosotros (precio del recorrido anterior).
  const drop = !!(it.anterior && it.anterior > it.precio);
  const rise = vista === 'subieron' && (it.subio ?? 0) > 0 && (it.anterior ?? 0) > 0;
  const pct = drop ? it.bajo : rise ? it.subio : it.descuento;
  const antes = drop ? it.anterior : it.antes;
  let tag = it.etiqueta ?? null;
  // Si ya va en la línea «según Preciazo», no se repite.
  if (tag && ((drop && tag.tipo === 'bajo') || (rise && tag.tipo === 'subio'))) tag = null;
  return { drop, rise, pct: pct ?? 0, antes: antes ?? null, tag };
}

// Nombre común para buscar en el comparador: tipo + marca + lo que lo distingue (respaldo cuando
// la API no trae `comun`). «Televisor SAMSUNG Mini LED 55" UHD 4K» → «Televisor Samsung 55"».
export function nombreComun(it: Pick<Producto, 'nombre' | 'marca'>): string {
  const name = String(it.nombre || '').replace(/[″”“]|''/g, '"').replace(/\s+/g, ' ').trim();
  const t = name.split(' ');
  const cap = (w: string) => (w.length > 3 && w === w.toUpperCase() && /[A-Z]/.test(w) ? w.charAt(0) + w.slice(1).toLowerCase() : w);
  const brand = String(it.marca || '').toLowerCase().split(' ')[0];
  const bi = brand ? t.findIndex((w, i) => i < 8 && w.toLowerCase() === brand) : -1;
  const head = bi > 1 ? [t[0], cap(t[bi])] : t.slice(0, bi + 1).map((w, i) => (i === bi ? cap(w) : w));
  const rest = t.slice(bi + 1);
  if (/^(televisor|tv|smart|monitor)/i.test(name)) {
    let size: RegExpExecArray | null | undefined = rest.map((w) => /^(\d{2,3}(?:[.,]\d)?)(?:"|pulgadas|pulg\.?)$/i.exec(w)).find(Boolean);
    if (!size) size = /\b(\d{2,3})\s*(?:"|pulgadas|pulg)/i.exec(name);
    if (size) return head.concat(`${size[1]}"`).join(' ');
  }
  let out: string[] = [];
  for (let i = 0; i < rest.length && out.length < 3; i++) {
    if (/^\d+-[a-z0-9]{4,}$/i.test(rest[i])) break;
    if (/^(de|del|para|con|y|e|la|el|los|las|en|a)$/i.test(rest[i])) continue;
    out.push(rest[i]);
    if (/\d/.test(rest[i])) break;
  }
  if (!out.some((w) => /\d/.test(w))) out = out.slice(0, 2);
  const q = head.concat(out).join(' ').replace(/[,;:(]+$/, '');
  return q.length >= 4 ? q.slice(0, 80) : name.slice(0, 80);
}
