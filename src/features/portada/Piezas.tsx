'use client';

import { useEffect, useRef, useState } from 'react';
import { eventoDeHoy, hoyLima, iniciales, TIENDAS } from './datos';

// Carrusel de tiendas: se detiene con el botón, al pasar el mouse y fuera de pantalla. Con
// «reducir movimiento» queda quieto (tema-apple.css).
export function CarruselTiendas() {
  const [pausa, setPausa] = useState(false);
  const [fuera, setFuera] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((e) => setFuera(!e.some((x) => x.isIntersecting)));
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  const lista = (copia: boolean) => (
    <ul className="pz-mq-list" aria-label={copia ? undefined : 'Tiendas que comparamos'} aria-hidden={copia || undefined}>
      {TIENDAS.map(([id, nombre, ext]) => <Tienda key={id} id={id} nombre={nombre} ext={ext} />)}
    </ul>
  );
  return (
    <div ref={ref} className={`pz-mq pz-hero-stores${pausa ? ' is-paused' : ''}${fuera ? ' is-offscreen' : ''}`}>
      <div className="pz-hero-stores-row">
        <div className="pz-mq-viewport"><div className="pz-mq-track">{lista(false)}{lista(true)}</div></div>
        <button type="button" className="pz-mq-toggle" aria-pressed={pausa} aria-label={pausa ? 'Reanudar el carrusel de tiendas' : 'Pausar el carrusel de tiendas'} onClick={() => setPausa((v) => !v)}>
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor">
            <rect className="pz-mq-i-pause" x="6" y="5" width="4" height="14" rx="1" /><rect className="pz-mq-i-pause" x="14" y="5" width="4" height="14" rx="1" />
            <path className="pz-mq-i-play" d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
function Tienda({ id, nombre, ext }: { id: string; nombre: string; ext?: string }) {
  const [sinLogo, setSinLogo] = useState(ext === '');
  return (
    <li className="pz-mq-item">
      <span className={`pz-mq-logo${sinLogo ? ' is-text' : ''}`}>
        {sinLogo ? iniciales(nombre) : <img src={`/store-logos/${id}.${ext || 'png'}`} alt="" width={28} height={28} loading="lazy" decoding="async" onError={() => setSinLogo(true)} />}
      </span>
      <span className="pz-mq-name">{nombre}</span>
    </li>
  );
}

// Aviso de la próxima fecha de compras, con cuenta regresiva en hora de Lima. Se puede cerrar y no
// vuelve a salir para ese evento en ese navegador.
const CLAVE = 'pz-evento-cerrado';
export function AvisoEvento() {
  const [aviso, setAviso] = useState<ReturnType<typeof eventoDeHoy>>(null);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cerrado: string | null = null;
    try { cerrado = localStorage.getItem(CLAVE); } catch { /* sin almacenamiento */ }
    setAviso(eventoDeHoy(hoyLima(), cerrado));
  }, []);
  if (!aviso) return null;
  const cerrar = () => {
    try { localStorage.setItem(CLAVE, aviso.ev.id); } catch { /* sin almacenamiento */ }
    const box = caja.current;
    const quitar = () => setAviso(null);
    if (!box?.animate) return quitar();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(quitar, quitar);
      return;
    }
    // Primero se desvanece y luego se pliega, para que lo de abajo suba sin saltar.
    const h = box.offsetHeight, mt = parseFloat(getComputedStyle(box).marginTop) || 0;
    box.style.overflow = 'hidden';
    box.animate([
      { opacity: 1, transform: 'scale(1)', height: `${h}px`, marginTop: `${mt}px`, offset: 0 },
      { opacity: 0, transform: 'scale(0.98)', height: `${h}px`, marginTop: `${mt}px`, offset: 0.4, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
      { opacity: 0, transform: 'scale(0.98)', height: '0px', marginTop: '0px', paddingTop: '0px', paddingBottom: '0px', borderWidth: '0px', offset: 1 },
    ], { duration: 380, fill: 'forwards' }).finished.then(quitar, quitar);
  };
  const buscar = () => {
    const input = document.getElementById('product-search');
    if (!input) return;
    input.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    input.focus({ preventScroll: true });
  };
  return (
    <div ref={caja} className="pz-evento" role="note" aria-label="Próxima fecha de compras">
      <span className="pz-evento-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
      </span>
      <div className="pz-evento-text">
        <p className="pz-evento-title">{aviso.titulo}</p>
        <p className="pz-evento-sub">{aviso.texto}</p>
      </div>
      <button type="button" className="pz-evento-cta" onClick={buscar}>{aviso.ev.cta}</button>
      <button type="button" className="pz-evento-close" aria-label="Cerrar aviso" onClick={cerrar}>
        <span className="pz-evento-x" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg></span>
      </button>
    </div>
  );
}
