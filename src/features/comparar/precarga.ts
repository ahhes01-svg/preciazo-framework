'use client';

import { useEffect } from 'react';
import { BusquedaSchema, getMonitoreo, type Busqueda } from '@/lib/api';
import { useSesion } from '@/features/cuenta/Sesion';
import { normalizar } from './logica';

// Precarga en segundo plano, con las mismas reglas que el comparador del sitio actual:
// - Mientras la persona escribe (pausa de 220 ms, 3+ letras) se pide la búsqueda por adelantado;
//   la respuesta vale 10 minutos.
// - Una vez por hora, cuando el navegador está libre, se consultan las búsquedas más comunes
//   (fijas + 3 de una lista de alta demanda + 5 de una lista que rota), las 3 últimas búsquedas de
//   la persona y 2 productos que monitorea; de a 2 con 400 ms de pausa. Valen 3 horas. Usan
//   `warm=popular`, que el servidor guarda en la red de Vercel, así también se calientan para
//   los demás visitantes.
// - No se precarga nada con «ahorro de datos» ni en conexiones 2G/3G.
// Si al buscar ya hay una respuesta válida guardada, se muestra al instante.

const CLAVE_RECIENTES = 'precioalerta:recent-searches:v1';
const CLAVE_CALENTAR = 'precioalerta:popular-warm:v4';
const MS_ESCRITURA = 10 * 60 * 1000;
const MS_POPULAR = 3 * 60 * 60 * 1000;
const CADA = 60 * 60 * 1000;
const ALTA_POR_VEZ = 3;
const ROTAN_POR_VEZ = 5;

export const FIJAS = ['Apple Watch', 'iPhone 17 Pro Max', 'MacBook Air M5', 'RTX 5070', 'PlayStation 5 Slim Digital', 'Smart TV TCL C6K'];
export const ALTA = ['iPhone 17 Pro Max', 'iPhone 17 Pro', 'iPhone 16 Pro Max', 'iPhone 16 Pro', 'iPhone 16 Plus', 'Samsung Galaxy S26 Ultra', 'Samsung Galaxy S25 Ultra', 'Samsung Galaxy A57', 'Samsung Galaxy A56', 'Xiaomi Note 15', 'Xiaomi 15T Pro', 'AirPods Pro 3', 'Apple Watch', 'iPad 11 A16', 'iPad Air M4'];
export const ROTAN = 'MacBook Air M5.MacBook Air M4.MacBook Neo A16 Pro.Laptop HP Ryzen 7.Lenovo LOQ RTX 3050.HP Victus RTX 4050.ASUS TUF Gaming RTX 4050.Lenovo Legion RTX 5060.ASUS ROG Strix G16.Laptop ASUS Core i5.Laptop Lenovo IdeaPad Ryzen 7.Laptop gamer RTX 4050.RTX 5070.RTX 5060 Ti.RTX 5060.RTX 4060.Ryzen 7 5700X.Ryzen 5 5600G.Intel Core i5 14400F.SSD NVMe.Memoria RAM DDR5.Monitor gamer.PlayStation 5 Slim Digital.PlayStation 5 con lectora.Nintendo Switch 2.Nintendo Switch 2 Mario Kart.Xbox Series S.Steam Deck OLED.Control DualSense PS5.Meta Quest 3.Smart TV TCL C6K.Smart TV TCL P6K.Smart TV Samsung U8000F.Smart TV LG NanoCell 2026.Smart TV Hisense QLED.Freidora de aire Oster.Aspiradora vertical Electrolux STK13.Licuadora Oster vaso de vidrio.Lavadora LG.Refrigeradora Electrolux No Frost'.split('.');

// Las operadoras (Movistar, Claro…) suelen fallar un rato; si fallaron, la respuesta no se guarda.
const OPERADORAS = new Set(['movistar', 'claro', 'entel', 'bitel']);
export const sirve = (d: Busqueda) => !(d.checks ?? []).some((c) => OPERADORAS.has(c.id) && c.status === 'error');

const cache = new Map<string, { data: Busqueda; hasta: number }>();
let enCurso: { clave: string; ctrl: AbortController } | null = null;

export function guardada(q: string): Busqueda | null {
  const k = normalizar(q);
  const c = cache.get(k);
  if (c && c.hasta > Date.now() && sirve(c.data)) return c.data;
  if (c) cache.delete(k);
  return null;
}

// La búsqueda de verdad empieza: si había una precarga de lo mismo, se corta (la búsqueda por
// partes muestra el avance; la precarga no).
export function cortarPrecarga(q: string) {
  if (enCurso?.clave === normalizar(q)) { enCurso.ctrl.abort(); enCurso = null; }
}

export function recordarBusqueda(q: string) {
  try {
    const prev = JSON.parse(localStorage.getItem(CLAVE_RECIENTES) ?? '[]');
    const lista = Array.isArray(prev) ? prev.filter((x): x is string => typeof x === 'string') : [];
    localStorage.setItem(CLAVE_RECIENTES, JSON.stringify([q, ...lista.filter((x) => x !== q)].slice(0, 3)));
  } catch { /* sin almacenamiento */ }
}

function recientes(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE_RECIENTES) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 3) : [];
  } catch { return []; }
}

function conexionLenta(): boolean {
  try {
    const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    return !!c && (!!c.saveData || /2g|3g/.test(c.effectiveType || ''));
  } catch { return false; }
}

async function pedir(q: string, clave: string, extra: string, ms: number, signal: AbortSignal) {
  const r = await fetch(`/api/search?q=${encodeURIComponent(q)}${extra}`, { signal });
  if (!r.ok) return;
  const d = BusquedaSchema.safeParse(await r.json());
  if (d.success && sirve(d.data)) cache.set(clave, { data: d.data, hasta: Date.now() + ms });
}

// Mientras se escribe en un buscador.
export function usePrecargaAlEscribir(texto: string) {
  useEffect(() => {
    const t = texto.trim();
    const k = normalizar(t);
    if (enCurso && enCurso.clave !== k) { enCurso.ctrl.abort(); enCurso = null; }
    if (t.length < 3 || k.length < 3 || guardada(t) || conexionLenta()) return;
    const id = window.setTimeout(() => {
      const ctrl = new AbortController();
      enCurso = { clave: k, ctrl };
      pedir(t, k, '', MS_ESCRITURA, ctrl.signal).catch(() => {}).finally(() => { if (enCurso?.ctrl === ctrl) enCurso = null; });
    }, 220);
    return () => window.clearTimeout(id);
  }, [texto]);
}

const tramo = (lista: string[], desde: number, n: number) =>
  Array.from({ length: Math.min(n, lista.length) }, (_, i) => lista[(desde + i) % lista.length]);

// Una vez por hora, en todo el sitio.
export function useCalentarPopulares() {
  const { sesion } = useSesion();
  const puedeMonitoreo = sesion.cargada && (!!sesion.user || !sesion.enabled);
  useEffect(() => {
    if (conexionLenta()) return;
    let fin = false;
    let reloj: number | undefined;
    let ocio: number | undefined;
    let ctrl: AbortController | null = null;
    let estado = { lastWarm: 0, highCursor: 0, rotatingCursor: 0 };
    try {
      const e = JSON.parse(localStorage.getItem(CLAVE_CALENTAR) ?? '{}');
      estado = { lastWarm: Number(e.lastWarm) || 0, highCursor: Number(e.highCursor) || 0, rotatingCursor: Number(e.rotatingCursor) || 0 };
    } catch { /* sin almacenamiento */ }

    const programar = () => {
      if (fin) return;
      reloj = window.setTimeout(() => {
        if ('requestIdleCallback' in window) ocio = window.requestIdleCallback(() => void correr(), { timeout: 2500 });
        else void correr();
      }, Math.max(0, CADA - (Date.now() - estado.lastWarm)));
    };
    const correr = async () => {
      if (fin) return;
      ctrl = new AbortController();
      let monitoreados: string[] = [];
      if (puedeMonitoreo) { try { monitoreados = (await getMonitoreo()).products.slice(0, 2).map((p) => p.title); } catch { /* sin lista */ } }
      const lista = [...new Set([...FIJAS, ...tramo(ALTA, estado.highCursor, ALTA_POR_VEZ), ...tramo(ROTAN, estado.rotatingCursor, ROTAN_POR_VEZ), ...recientes(), ...monitoreados]
        .map(normalizar).filter((x) => x.length >= 2).map((x) => x.slice(0, 120)))];
      const uno = async (q: string) => {
        if (fin || ctrl?.signal.aborted || guardada(q)) return;
        try { await pedir(q, q, '&warm=popular', MS_POPULAR, ctrl!.signal); } catch { /* sigue con la próxima */ }
      };
      for (let i = 0; i < lista.length && !fin; i += 2) {
        await Promise.all(lista.slice(i, i + 2).map(uno));
        if (i + 2 < lista.length) await new Promise((r) => window.setTimeout(r, 400));
      }
      if (fin) return;
      estado = { lastWarm: Date.now(), highCursor: (estado.highCursor + ALTA_POR_VEZ) % ALTA.length, rotatingCursor: (estado.rotatingCursor + ROTAN_POR_VEZ) % ROTAN.length };
      try { localStorage.setItem(CLAVE_CALENTAR, JSON.stringify(estado)); } catch { /* sin almacenamiento */ }
      programar();
    };
    programar();
    return () => {
      fin = true; ctrl?.abort();
      if (reloj !== undefined) window.clearTimeout(reloj);
      if (ocio !== undefined && 'cancelIdleCallback' in window) window.cancelIdleCallback(ocio);
    };
  }, [puedeMonitoreo]);
}
