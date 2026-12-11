'use client';

import { usePrecargaAlEscribir } from '@/features/comparar/precarga';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSesion } from '@/features/cuenta/Sesion';
import { Icono, ICONOS } from '@/components/marco/iconos';
import './portada.css';

// Encabezado de Comparar: titular, saludo con sesión iniciada y el buscador grande.
// Con una búsqueda se compacta (una línea, sin descripción) para dejar los resultados a la vista.
export function Buscador({ q = '' }: { q?: string }) {
  const router = useRouter();
  const [texto, setTexto] = useState(q);
  useEffect(() => { setTexto(q); }, [q]);
  usePrecargaAlEscribir(texto === q ? '' : texto);
  // Mientras llegan los resultados, el botón gira y dice «Buscando precios…» (como el sitio actual).
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    const f = (e: Event) => setBuscando(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener('pz:buscando', f);
    return () => window.removeEventListener('pz:buscando', f);
  }, []);
  const busqueda = !!q;
  return (
    <section className={`pz-hero${busqueda ? ' is-busqueda' : ''}`} aria-labelledby="pz-hero-t">
      <h1 id="pz-hero-t">Encuentra tu{busqueda ? ' ' : <br />}<span className="pz-grad">preciazo.</span></h1>
      {busqueda ? null : <Saludo />}
      <form className="pz-hero-form" role="search" aria-busy={buscando} action="/" method="get" onSubmit={(e) => {
        e.preventDefault();
        const t = texto.trim();
        if (t.length < 2) { document.getElementById('product-search')?.focus(); return; }
        // Primera búsqueda desde la portada: los resultados bajarán a la vista al aparecer.
        if (!q) { try { sessionStorage.setItem('pz-ir-resultados', '1'); } catch { /* sin almacenamiento */ } }
        router.push(`/?q=${encodeURIComponent(t.slice(0, 120))}`, { scroll: false });
      }}>
        <label htmlFor="product-search" className="pz-sr">¿Qué producto buscas?</label>
        <div className="pz-hero-caja">
          <span className="pz-hero-lupa"><Icono d={ICONOS.buscar} size={20} /></span>
          <input id="product-search" name="q" type="search" autoComplete="off" enterKeyHint="search" maxLength={120}
            placeholder="Ej.: iPhone 16 Pro 256 GB" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button type="submit" className="pz-hero-ir" disabled={buscando}>
            {buscando ? <><span className="pz-hero-giro" aria-hidden="true" />Buscando precios…</> : <><Icono d={ICONOS.paquete} size={18} />Buscar precios</>}
          </button>
        </div>
        <div id="search-feedback" aria-live="polite">
          {buscando ? <p className="pz-sr">Estamos consultando precios en las tiendas disponibles.</p> : null}
        </div>
      </form>
    </section>
  );
}

// Con sesión iniciada, el texto bajo el titular nombra a la persona (uno al azar en cada visita,
// sin repetir el anterior).
const SALUDOS = [
  '¡Hola, {n}! ¿Qué se te antoja hoy? Vamos por tu preciazo.',
  '¡Qué gusto verte, {n}! Hoy pinta para ser un buen día de ahorro.',
  '{n}, tu billetera ya te está dando las gracias. ¿Qué buscamos?',
  '¡De vuelta por aquí, {n}! Tú dinos qué quieres y nosotros buscamos el mejor precio.',
  '¡Hola, {n}! Ese gustito que tienes en mente quizá está más barato de lo que crees.',
  '{n}, ¿regalo, antojo o necesidad? Para todo hay un preciazo.',
  '¡Hey, {n}! Ahorrar se siente bonito. ¿Empezamos?',
  '{n}, comprar bien también es un arte, y hoy vienes con ventaja.',
];
export function primerNombre(u: { name?: string | null; email?: string | null }): string {
  let n = String(u.name || '').trim().split(/\s+/)[0];
  if (!n) n = String(u.email || '').split('@')[0].split(/[._\d-]/)[0];
  return n ? n.charAt(0).toLocaleUpperCase('es-PE') + n.slice(1).toLocaleLowerCase('es-PE') : '';
}
function Saludo() {
  const { sesion } = useSesion();
  const [texto, setTexto] = useState<string | null>(null);
  const nombre = sesion.user ? primerNombre(sesion.user) : '';
  useEffect(() => {
    if (!nombre) { setTexto(null); return; }
    let ultimo = -1;
    try { ultimo = Number(localStorage.getItem('pz-saludo')); } catch { /* sin almacenamiento */ }
    let i = Math.floor(Math.random() * SALUDOS.length);
    if (i === ultimo) i = (i + 1) % SALUDOS.length;
    try { localStorage.setItem('pz-saludo', String(i)); } catch { /* sin almacenamiento */ }
    setTexto(SALUDOS[i].replace('{n}', nombre));
  }, [nombre]);
  return texto
    ? <p className="pz-saludo">{texto}</p>
    : <p className="pz-hero-sub">Buscamos el mismo modelo en las principales tiendas del Perú y te mostramos dónde está más barato hoy.</p>;
}
