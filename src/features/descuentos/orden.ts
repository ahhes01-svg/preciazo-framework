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

export async function listadoDescuentos(e: Estado): Promise<Listado> {
  if (!ordenaPorDia(e)) return getListado(aConsulta(e));
  const primera = await getListado(aConsulta(e, 0, POR_PAGINA));
  const hasta = Math.min(primera.total, TOPE);
  const resto = await Promise.all(
    Array.from({ length: Math.max(0, Math.ceil(hasta / POR_PAGINA) - 1) }, (_, k) =>
      getListado(aConsulta(e, (k + 1) * POR_PAGINA, POR_PAGINA)).then((d) => d.items).catch(() => [] as Producto[])),
  );
  const vistos = new Set<string>();
  const todos = [...primera.items, ...resto.flat()].filter((it) => (vistos.has(it.id) ? false : (vistos.add(it.id), true)));
  return { ...primera, desde: 0, items: ordenarPorDia(todos) };
}
