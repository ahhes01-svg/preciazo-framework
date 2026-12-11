import { getListado, type Listado, type Producto } from '@/lib/api';
import { aConsulta, type Estado } from './estado';

// «Bajaron de precio»: primero lo que bajó en el recorrido más reciente, luego lo del día anterior,
// etc. Dentro de cada día se respeta el orden del sitio actual (marcas y productos llamativos
// primero). La API ordena por porcentaje sin mirar la fecha, así que se trae la lista entera (las
// bajadas duran 3 días: suelen ser decenas o pocos cientos) y se ordena aquí. Si pasara de TOPE,
// el resto se sigue pidiendo a la API con «Mostrar más», en su orden.
const POR_PAGINA = 60;   // máximo que acepta /api/categoria
const TOPE = 300;

const diaLima = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
};

export function ordenarPorDia(items: Producto[]): Producto[] {
  return items
    .map((it, i) => ({ it, i, dia: diaLima(it.bajoEl) }))
    .sort((a, b) => (a.dia === b.dia ? a.i - b.i : a.dia < b.dia ? 1 : -1))
    .map((x) => x.it);
}

export const ordenaPorDia = (e: Estado) => e.vista === 'bajaron' && e.orden === 'descuento';

// Las primeras páginas se piden a la vez (sin esperar a saber el total): casi todas las listas
// caben en ellas y así la espera es la de una sola consulta. Solo si hay más se piden las demás.
const DE_UNA = 3;

export async function listadoDescuentos(e: Estado): Promise<Listado> {
  if (!ordenaPorDia(e)) return getListado(aConsulta(e));
  const pagina = (k: number) => getListado(aConsulta(e, k * POR_PAGINA, POR_PAGINA));
  const [primera, ...otras] = await Promise.all(
    Array.from({ length: DE_UNA }, (_, k) => (k === 0 ? pagina(0) : pagina(k).catch(() => null))),
  ) as [Listado, ...(Listado | null)[]];
  const hasta = Math.min(primera.total, TOPE);
  const faltan = Math.max(0, Math.ceil(hasta / POR_PAGINA) - DE_UNA);
  const resto = await Promise.all(Array.from({ length: faltan }, (_, k) => pagina(DE_UNA + k).catch(() => null)));
  const vistos = new Set<string>();
  const todos = [primera, ...otras, ...resto].flatMap((d) => d?.items ?? [])
    .filter((it) => (vistos.has(it.id) ? false : (vistos.add(it.id), true)));
  return { ...primera, desde: 0, items: ordenarPorDia(todos) };
}
